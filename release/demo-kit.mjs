#!/usr/bin/env node
// Builds the demo kit (release.demoKit in foundry.config.json; for Sterling, demo/kit/): everything a team outside
// the design system would have, and nothing else. A fresh AI session in a copy of that folder builds a screen from
// it (for Sterling, demo/README.md has the steps).
//   <package tarball>       The code package, named like release.assets.package, from demoKit.package
//   mcp/server.js           The MCP server (<mcp.folder>/dist/server.js)
//   data/<file>             The example's data (demoKit.data)
//   <demoKit.imageAs>       The designer's screen (demoKit.image)
//   <files[].to>            Anything else the session is given (demoKit.files: a file, or a folder copied whole)
//   the template            The app scaffold and the session's settings (demoKit.template)
// First it runs demoKit.prepare (npm scripts, in order), so the kit can't carry a stale package, server, or data
// file. The template's settings deny what the session may not use. The folders the session must not read are this
// machine's own, so they come from demoKit.localSettings, which is never committed, and exist only in the built kit.
// The same local file may also give files from outside the repository (`files`, absolute paths: private pictures, for
// example), and a kit folder outside the repository (`out`, an absolute path), which replaces demoKit.out. A kit with
// files from outside the repository is always built outside it, so they never sit in the repository's folder.
//
// Usage: foundry demo:kit

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, relative, resolve } from "node:path";
import { loadConfig } from "../config/load.mjs";

const { root, config } = loadConfig();
if (!config.release?.demoKit) {
  console.error("foundry.config.json has no release.demoKit: there is no demo kit to build.");
  process.exit(1);
}
const K = config.release.demoKit;
const at = (...parts) => resolve(root, ...parts);
/** Whether a path is inside the repository (the config's folder). */
const insideRepository = (path) => {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
};
const stop = (message) => {
  console.error(message);
  process.exit(1);
};

// The local setting, read first: it may move the kit outside the repository and add files from outside it.
const localPath = at(K.localSettings);
const local = existsSync(localPath) ? JSON.parse(readFileSync(localPath, "utf8")) : null;
const localFiles = local?.files ?? [];
for (const { from } of localFiles) {
  if (!isAbsolute(from)) stop(`${K.localSettings}: files: "${from}" must be an absolute path (a file outside the repository).`);
  if (insideRepository(from)) stop(`${K.localSettings}: files: "${from}" is inside the repository: list it in release.demoKit.files instead.`);
}
if (local?.out !== undefined && (!isAbsolute(local.out) || insideRepository(local.out))) stop(`${K.localSettings}: out must be an absolute path outside the repository.`);
const kit = local?.out !== undefined ? resolve(local.out) : at(K.out);
const outside = !insideRepository(kit);
if (localFiles.length && !outside) stop(`${K.localSettings} gives files from outside the repository, so the kit must be built outside it too: give out, an absolute path outside the repository.`);
/** A kit outside the repository carries this file, so a later build only ever deletes a folder it made. */
const MARK = ".foundry-demo-kit";
if (outside && existsSync(kit) && readdirSync(kit).length && !existsSync(resolve(kit, MARK))) {
  stop(`${kit} isn't empty and wasn't built by demo:kit (it has no ${MARK}): choose another folder, or empty it.`);
}
/** Where a file goes in the kit: a relative path that stays inside it. */
const into = (to, what) => {
  const target = resolve(kit, to);
  const rel = relative(kit, target);
  if (isAbsolute(to) || rel === "" || rel.startsWith("..") || isAbsolute(rel)) stop(`${what}: "${to}" must be a path inside the kit.`);
  return target;
};
function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd: at(cwd), stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The parts, built fresh so the kit can't carry a stale package, server, or data file.
for (const { folder, script } of K.prepare ?? []) run("npm", ["run", script], folder);

rmSync(kit, { recursive: true, force: true });
cpSync(at(K.template), kit, { recursive: true });
if (outside) writeFileSync(resolve(kit, MARK), "Built by foundry demo:kit. The next build deletes this folder and builds it again.\n");

// The package tarball: the file in demoKit.package named like release.assets.package ("<name>-{version}.tgz"),
// whatever its version.
const [before, after] = config.release.assets.package.split("{version}");
const packageName = before.replace(/-$/, "");
const tarballName = new RegExp(`^${escapeRegExp(before)}.*${escapeRegExp(after)}$`);
const tarball = readdirSync(at(K.package)).find((file) => tarballName.test(file));
if (!tarball) throw new Error(`${K.package} has no ${packageName} tarball`);
copyFileSync(at(K.package, tarball), resolve(kit, tarball));
const pkgPath = resolve(kit, "package.json");
const pkgText = readFileSync(pkgPath, "utf8");
if (!pkgText.includes(K.tarballPlaceholder)) throw new Error(`${K.template}/package.json has no ${K.tarballPlaceholder} placeholder`);
writeFileSync(pkgPath, pkgText.replace(K.tarballPlaceholder, tarball));

// The template's lockfile, so every copy of the kit installs the same versions with `npm ci`. It records the
// tarball's hash: if the package has changed, regenerate the lockfile (demoKit.readme says how).
const lockPath = resolve(kit, "package-lock.json");
if (existsSync(lockPath)) {
  const lockText = readFileSync(lockPath, "utf8").replaceAll(K.tarballPlaceholder, tarball);
  writeFileSync(lockPath, lockText);
  const locked = JSON.parse(lockText).packages?.[`node_modules/${packageName}`]?.integrity;
  const actual = "sha512-" + createHash("sha512").update(readFileSync(resolve(kit, tarball))).digest("base64");
  if (locked !== actual) throw new Error(`${K.template}/package-lock.json doesn't match ${tarball} (it records ${locked}). Regenerate it: see ${K.readme}.`);
}

mkdirSync(resolve(kit, "mcp"), { recursive: true });
copyFileSync(at(config.mcp.folder, "dist/server.js"), resolve(kit, "mcp/server.js"));
if (K.data) {
  mkdirSync(resolve(kit, "data"), { recursive: true });
  copyFileSync(at(K.data), resolve(kit, "data", basename(K.data)));
}
if (K.image) {
  mkdirSync(dirname(into(K.imageAs, "release.demoKit.imageAs")), { recursive: true });
  copyFileSync(at(K.image), resolve(kit, K.imageAs));
}
// Anything else the session is given: the config's files (in the repository), then the local setting's (outside it).
// A folder is copied whole.
const copied = [];
for (const [list, from, what] of [[K.files ?? [], at, "release.demoKit.files"], [localFiles, (path) => resolve(path), `${K.localSettings}: files`]]) {
  for (const entry of list) {
    const source = from(entry.from);
    if (!existsSync(source)) stop(`${what}: "${entry.from}" doesn't exist.`);
    const target = into(entry.to, what);
    mkdirSync(dirname(target), { recursive: true });
    if (statSync(source).isDirectory()) cpSync(source, target, { recursive: true });
    else copyFileSync(source, target);
    copied.push(entry.to);
  }
}
writeFileSync(resolve(kit, ".gitignore"), "node_modules/\ndist/\n");

// This machine's folders the session must not read, from the local setting.
const settingsPath = resolve(kit, ".claude/settings.json");
const settings = JSON.parse(readFileSync(settingsPath, "utf8"));
let denied = [];
if (local) {
  const absolute = (path) => {
    if (!/^\/\/[^/]/.test(path)) throw new Error(`${K.localSettings}: "${path}" must be an absolute path with a leading double slash, e.g. //c/Users/name/project`);
    return path.replace(/\/+$/, "");
  };
  // A folder: everything inside it. A file: that file (a folder rule, path/**, never matches a file).
  for (const path of local.denyPaths ?? []) settings.permissions.deny.push(`Read(${absolute(path)}/**)`, `Edit(${absolute(path)}/**)`);
  for (const path of local.denyFiles ?? []) settings.permissions.deny.push(`Read(${absolute(path)})`, `Edit(${absolute(path)})`);
  denied = [...(local.denyPaths ?? []), ...(local.denyFiles ?? [])];
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
}

const parts = [tarball, "mcp/server.js", ...(K.data ? ["the data"] : []), ...(K.image ? ["the design"] : []), ...(copied.length ? [`${copied.length} more file(s) and folder(s)`] : [])];
const listed = parts.length > 2 ? `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}` : parts.join(" and ");
console.log(`\nBuilt ${outside ? kit : `${K.out}/`} with ${listed}.`);
if (localFiles.length) console.log(`${localFiles.length} of them from ${K.localSettings}, from outside the repository; the kit is outside it too.`);
console.log(
  denied.length
    ? `Its settings deny reading ${denied.length} local folder(s) and file(s) from ${K.localSettings}, the web, the Figma servers, and Claude in Chrome.`
    : `WARNING: ${K.localSettings} is missing, so the kit denies the web and the Figma servers but NO local folders.\n` +
        `Copy ${K.localExample} to ${K.localSettings}, list this repository's path, and build again.`
);
