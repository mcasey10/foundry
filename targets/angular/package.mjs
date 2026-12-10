#!/usr/bin/env node
// Builds the Angular target's package (targets.<id>.package of the target of kind "angular") in its folder
// (package.out) and packs it into a tarball an application can install (npm install ./<name>-<version>.tgz). Nothing is
// published: the package is marked private.
//   fesm2022/, types   Every component the entry exports, compiled by the target's own ng-packagr (a devDependency of
//                      the target's folder, in the version that matches its Angular; never Foundry's) from the
//                      ng-package.json that package.ngPackage names, each component's template and CSS inlined
//   styles.css         The stylesheets in package.styles, in order (the token CSS: custom properties and text classes)
//   fonts.css          The web fonts (package.fonts), with the font files and their license in fonts/; a package on
//                      system fonts has neither, and no "./fonts.css" export
// The ng-package.json's dest must be package.out. The target's own scripts (package.prepare) run first, with npm, in its
// folder; then ng-packagr, with package.tsconfig when it names one. package.json's version and license are the
// target's own.
//
// Usage: foundry package

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { angularTarget } from "./target.mjs";

const { root, target, folder, path } = angularTarget();
const PACKAGE = target.package;
const out = path(PACKAGE.out);
/** A path as the config writes it: from the config's folder, with forward slashes. */
const shown = (file) => relative(root, file).split("\\").join("/");
/** Stops the command with one line, before anything is deleted or built. */
function fail(message) {
  console.error(`foundry package: ${message}.`);
  process.exit(1);
}
const read = (file) => readFileSync(path(file), "utf8");

// The ng-package.json, and the dest it builds into.
const ngPackageFile = path(PACKAGE.ngPackage);
if (!existsSync(ngPackageFile)) fail(`${PACKAGE.ngPackage} (package.ngPackage) isn't there`);
const ngPackage = JSON.parse(readFileSync(ngPackageFile, "utf8"));
const dest = resolve(dirname(ngPackageFile), ngPackage.dest ?? "dist");
if (dest.toLowerCase() !== out.toLowerCase()) {
  fail(`${PACKAGE.ngPackage} builds into ${shown(dest)}, not package.out (${PACKAGE.out}): set its dest to "${relative(dirname(ngPackageFile), out).split("\\").join("/")}"`);
}

/** The bin of a package installed for the target's folder (node_modules in it or above it), or null. */
function installedBin(name) {
  for (let dir = folder; ; dir = dirname(dir)) {
    const manifest = join(dir, "node_modules", name, "package.json");
    if (existsSync(manifest)) {
      const { bin } = JSON.parse(readFileSync(manifest, "utf8"));
      const file = typeof bin === "string" ? bin : bin?.[name];
      return file ? join(dirname(manifest), file) : null;
    }
    if (dirname(dir) === dir) return null;
  }
}
const ngPackagr = installedBin("ng-packagr");
if (!ngPackagr) fail(`ng-packagr isn't installed for ${target.folder}: add it to that folder's devDependencies, in the version that matches its Angular, and run npm install there`);
for (const script of PACKAGE.prepare ?? []) {
  if (!/^[\w:.-]+$/.test(script)) fail(`package.prepare names "${script}", which isn't an npm script name`);
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: folder, stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
/** A command line run by the shell, as one string (npm is a script on Windows, which only a shell runs). */
function runLine(line, cwd) {
  const result = spawnSync(line, { cwd, stdio: "inherit", shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

rmSync(out, { recursive: true, force: true });
for (const script of PACKAGE.prepare ?? []) runLine(`npm run ${script}`, folder);
// ng-packagr's own script, run by Node: no shell, so a path with a space works.
run(process.execPath, [ngPackagr, "-p", ngPackageFile, ...(PACKAGE.tsconfig ? ["-c", path(PACKAGE.tsconfig)] : [])]);
const builtFile = join(out, "package.json");
if (!existsSync(builtFile)) fail(`ng-packagr wrote no package.json in ${PACKAGE.out}`);
const built = JSON.parse(readFileSync(builtFile, "utf8"));

// One stylesheet: the listed ones, in order (the tokens first, so everything after them can use them).
writeFileSync(join(out, "styles.css"), PACKAGE.styles.map(read).join("\n"));

// The fonts, beside a stylesheet that points at them (when the package has web fonts: package.fonts).
const fonts = PACKAGE.fonts;
if (fonts) {
  mkdirSync(join(out, "fonts"), { recursive: true });
  const fontsCss = read(fonts.css).replace(/url\("[^"]*\/([^"/]+\.woff2)"\)/g, (_, file) => {
    copyFileSync(resolve(path(fonts.from), file), join(out, "fonts", file));
    return `url("./fonts/${file}")`;
  });
  if (/node_modules/.test(fontsCss)) throw new Error(`${basename(fonts.css)} still points into node_modules`);
  writeFileSync(join(out, "fonts.css"), fontsCss);
  copyFileSync(path(fonts.license), join(out, "fonts", basename(fonts.license)));
}

// package.json, its fields in this order: the name, version, license and description, then ng-packagr's entry fields
// (type, module, typings, exports) with the stylesheets added to exports, then the peer and runtime dependencies.
const source = JSON.parse(readFileSync(join(folder, "package.json"), "utf8"));
const entryFields = Object.fromEntries(["type", "module", "typings", "types"].filter((key) => key in built).map((key) => [key, built[key]]));
const pkg = {
  name: PACKAGE.name,
  version: source.version,
  // Not on a package registry: installed from the tarball.
  private: true,
  license: source.license,
  description: PACKAGE.description,
  ...entryFields,
  exports: { ...built.exports, "./styles.css": "./styles.css", ...(fonts ? { "./fonts.css": "./fonts.css" } : {}) },
  sideEffects: ["*.css"],
  ...(PACKAGE.peerDependencies ? { peerDependencies: PACKAGE.peerDependencies } : {}),
  ...(built.dependencies && Object.keys(built.dependencies).length ? { dependencies: built.dependencies } : {}),
};
writeFileSync(builtFile, JSON.stringify(pkg, null, 2) + "\n");
copyFileSync(path(PACKAGE.license), join(out, "LICENSE"));
copyFileSync(path(PACKAGE.readme), join(out, "README.md"));

const pack = spawnSync("npm pack --silent", { cwd: out, encoding: "utf8", shell: true });
if (pack.status !== 0) {
  console.error(pack.stderr);
  process.exit(pack.status ?? 1);
}
const tarball = pack.stdout.trim().split("\n").pop().trim();
console.log(`Built ${PACKAGE.out}/${tarball}: ${readdirSync(out).filter((name) => name !== tarball).sort().join(", ")}.`);
