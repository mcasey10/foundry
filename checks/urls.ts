// Address check: the design system's public addresses are written once, in its addresses module (foundry.config.json
// addresses.module; for Sterling, definitions/site.ts, or for the ones the Figma plugin uses, addresses.pluginModule,
// definitions/pluginAddresses.ts, which site.ts re-exports). Fails if:
//   • source code (a .ts, .tsx, .mjs, or .js file) writes one of its addresses itself instead of importing it
//     from the addresses module;
//   • the view-only Figma file (addresses.viewOnly) is linked anywhere but the addresses module and the maintainer
//     documents (addresses.maintainerDocs): everyone else gets the Figma Community page (addresses.community);
//   • a document or generated file links one of its addresses that the module doesn't name as a page
//     (addresses.pages): a page of the website that doesn't exist, or an old address such as the token reference at
//     the site's root path.
// Its own addresses: the website (addresses.website), the repository (addresses.repository) and its raw files
// (addresses.raw), and any Figma file or Community page on the Community page's host.
// With site.family (the strip that links a family of sites), each constant it names must be an https address in the
// module, and the site it marks as this one must name the website's constant (addresses.website, when named).
// Each of the five is optional: an address the config doesn't name isn't looked for, and the summary says which. The
// view-only file's id is the path segment after /design/, /file/ or /proto/ in its address; the raw files' address must
// be under the repository's path when both are named; the repository's address may end in a slash.
// The files come from `git ls-files`, so the design system must be a Git working tree (nothing needs committing).
//
// Usage: foundry check:urls

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadConfig } from "../config/load.mjs";
import type { FoundryConfig } from "../config/types";

const loaded = loadConfig();
const root: string = loaded.root;
const config = loaded.config as FoundryConfig;
const A = config.addresses;
if (!A) {
  console.error("foundry.config.json has no addresses: there is no addresses module to check against.");
  process.exit(1);
}
const module_: Record<string, unknown> = await import(pathToFileURL(resolve(root, A.module)).href);
/** An address constant of the module, by the name the config gives. */
const address = (name: string) => {
  const value = module_[name];
  if (typeof value !== "string") {
    console.error(`check:urls: ${A.module} has no address named ${name}, which foundry.config.json's addresses names.`);
    process.exit(1);
  }
  return value;
};
/** The address of one kind, or null when the config names none. */
const named = (name: string | undefined) => (name ? address(name) : null);
const WEBSITE_URL = named(A.website);
/** The repository's address, without a closing slash. */
const REPOSITORY_URL = named(A.repository)?.replace(/\/$/, "") ?? null;
const RAW_URL = named(A.raw);
const FIGMA_COMMUNITY_URL = named(A.community);
const FIGMA_FILE_URL = named(A.viewOnly);
/** The kinds of address the config names none of: not looked for. */
const unnamed = (["website", "repository", "raw", "community", "viewOnly"] as const).filter((kind) => !A[kind]);

let listed: string;
try {
  listed = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch {
  console.error(`check:urls: ${root} isn't a Git working tree. The check lists the design system's files with git ls-files: run git init there (nothing needs committing).`);
  process.exit(1);
}
const files = listed
  .split("\n")
  .filter((f) => f && !/package-lock\.json$|\.(png|svg|jpg|woff2?|tgz|ico)$/i.test(f));

const SITE_FILE = A.module;
const PLUGIN_ADDRESSES = A.pluginModule;
const THIS_FILE = relative(root, fileURLToPath(import.meta.url)).split("\\").join("/");
const MAINTAINER_DOCS = new Set([...(A.maintainerDocs ?? []), SITE_FILE]);
/** The view-only file's id: the path segment after /design/, /file/ or /proto/ in its address. */
const FIGMA_FILE_ID = FIGMA_FILE_URL ? (/\/(?:design|file|proto)\/([^/?#]+)/.exec(new URL(FIGMA_FILE_URL).pathname)?.[1] ?? null) : null;
if (FIGMA_FILE_URL && !FIGMA_FILE_ID) {
  console.error(`check:urls: ${A.viewOnly} (${FIGMA_FILE_URL}) has no file id: a Figma file's address has /design/<id>, /file/<id> or /proto/<id> in its path.`);
  process.exit(1);
}

/** The start of each of its own addresses, without the scheme or a closing slash. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const bare = (url: string) => url.replace(/^https:\/\//, "").replace(/\/$/, "");
const repositoryPath = REPOSITORY_URL ? new URL(REPOSITORY_URL).pathname : null;
if (RAW_URL && repositoryPath && !new URL(RAW_URL).pathname.startsWith(`${repositoryPath}/`)) {
  console.error(`check:urls: ${A.raw} (${RAW_URL}) isn't under the repository's path, ${repositoryPath} (${A.repository}): the raw files' address is the repository's.`);
  process.exit(1);
}
const OWN = [
  ...(WEBSITE_URL ? [bare(WEBSITE_URL)] : []),
  ...(REPOSITORY_URL ? [bare(REPOSITORY_URL)] : []),
  ...(RAW_URL ? [repositoryPath ? `${new URL(RAW_URL).host}${repositoryPath}` : bare(RAW_URL)] : []),
].map(escape);
/** Figma addresses on the Community page's host (or the view-only file's, when only that is named). */
const figmaHost = FIGMA_COMMUNITY_URL ?? FIGMA_FILE_URL;
const FIGMA = figmaHost ? [`${escape(new URL(figmaHost).host)}\\/(?:design|file|community\\/file)\\/[A-Za-z0-9]+`] : [];
/** Every address of its own: the website, the repository and its raw files, and the Figma file and page. */
const OWN_ADDRESS = OWN.length + FIGMA.length ? new RegExp(`https:\\/\\/(?:${[...OWN, ...FIGMA].join("|")})[^\\s"'\`)<>\\]]*`, "g") : null;
/** The addresses a document may link: each named in the addresses module, as a whole address or the start of one. */
const PAGES = (A.pages ?? []).map(address);
const allowed = (url: string, file: string) => {
  const clean = url.replace(/[.,;:]+$/, "");
  if (FIGMA_FILE_URL && FIGMA_FILE_ID && (clean.startsWith(FIGMA_FILE_URL) || clean.includes(FIGMA_FILE_ID))) return MAINTAINER_DOCS.has(file);
  if (FIGMA_COMMUNITY_URL && clean.startsWith(FIGMA_COMMUNITY_URL)) return true;
  if ((RAW_URL && clean.startsWith(RAW_URL)) || (REPOSITORY_URL && clean.startsWith(REPOSITORY_URL))) return true;
  // The website: its home page (with or without an anchor), or one of its pages.
  if (WEBSITE_URL && (clean === WEBSITE_URL || clean.startsWith(`${WEBSITE_URL}#`))) return true;
  return PAGES.some((page) => clean.startsWith(page));
};

const problems: string[] = [];
let checked = 0;

/** The family strip's constants (site.family): each an https address in the module; this site's, the website's. */
const FAMILY = config.site?.family;
const familyNames = FAMILY ? [...FAMILY.sites.map((s) => s.address), ...(FAMILY.builtWith ? [FAMILY.builtWith.address] : [])] : [];
for (const name of familyNames) {
  if (!/^https:\/\/[^\s/]+/.test(address(name))) problems.push(`site.family: ${name} in ${SITE_FILE} isn't an https address`);
}
const familyHere = FAMILY ? FAMILY.sites.find((s) => s.label === FAMILY.current) : undefined;
if (FAMILY && !familyHere) problems.push(`site.family.current is "${FAMILY.current}", which isn't one of its sites' labels`);
if (familyHere && A.website && familyHere.address !== A.website) problems.push(`site.family marks ${familyHere.label} as this site, with ${familyHere.address}; the website is addresses.website, ${A.website}`);
for (const file of files) {
  if (file === SITE_FILE || file === PLUGIN_ADDRESSES || file === THIS_FILE) continue;
  let text: string;
  try {
    text = readFileSync(resolve(root, file), "utf8");
  } catch {
    continue;
  }
  const code = /\.(ts|tsx|mjs|js)$/.test(file);
  const matches = OWN_ADDRESS ? [...text.matchAll(OWN_ADDRESS)] : [];
  for (const match of matches) {
    checked++;
    const url = match[0];
    const line = text.slice(0, match.index).split("\n").length;
    if (code) problems.push(`${file}:${line}: writes ${url} itself; import it from ${SITE_FILE}`);
    else if (!allowed(url, file)) {
      problems.push(
        FIGMA_FILE_ID && url.includes(FIGMA_FILE_ID)
          ? `${file}:${line}: links the view-only Figma file; link the Figma Community page${A.community ? ` (${A.community})` : ""}`
          : `${file}:${line}: ${url} isn't an address named in ${SITE_FILE}`
      );
    }
  }
  if (FIGMA_FILE_ID && !code && text.includes(FIGMA_FILE_ID) && !MAINTAINER_DOCS.has(file) && !matches.some((m) => m[0].includes(FIGMA_FILE_ID))) {
    problems.push(`${file}: names the view-only Figma file; link the Figma Community page`);
  }
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
const notLookedFor = unnamed.length ? ` (not looked for, as the config names none: ${unnamed.map((kind) => `addresses.${kind}`).join(", ")})` : "";
const familyNote = FAMILY ? `; the family strip's ${new Set(familyNames).size} address constant(s) read` : "";
console.log(`${checked} ${config.designSystem.name} addresses checked in ${files.length} files against ${SITE_FILE}${notLookedFor}${familyNote} — ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
