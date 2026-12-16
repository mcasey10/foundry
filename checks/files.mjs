// What the term and path checks read, and where their lists come from.
//
// The files: every text file of the design system's repository (tracked, and new files git doesn't ignore), then the
// built site (`site.out`, when it has been built), without its Storybook (`site.storybook.path`): the pages, text,
// JSON, CSS and scripts a browser reads. A file that isn't UTF-8 text is skipped; decks are check:decks's job.
// Opt-in, with `site.storybook.scan`: the built Storybook too (its pages, scripts, styles, JSON and source maps), each
// such file marked `storybook`, since a bundler can write the build folder's path into it (a module's path as a name,
// a source map's generated entry).
//
// The lists stay outside the repository: each comes from the argument the config names, else its environment
// variable. A list file has one entry per line; blank lines and lines starting with "#" are skipped.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Never read as text: pictures, fonts, archives, decks. */
const BINARY = /\.(png|jpe?g|gif|ico|woff2?|ttf|tgz|zip|pptx|pdf)$/i;
/** In the built site, the files a browser reads as text. */
const SITE_TEXT = /\.(html|txt|json|css|js)$/;
const utf8 = new TextDecoder("utf-8", { fatal: true });

/** Every file under a folder, as paths relative to `root` with forward slashes, in a stable order. */
function walk(root, folder, skip) {
  const out = [];
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) {
      if (`${path}/` !== skip) out.push(...walk(root, path, skip));
    } else out.push(path);
  }
  return out;
}

/**
 * The design system's files, as `git ls-files` lists them (tracked, and new files git doesn't ignore). Outside a Git
 * working tree, the command (named for the message) stops with one line.
 */
export function gitFiles(root, command) {
  try {
    return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    console.error(`${command}: ${root} isn't a Git working tree. The check lists the design system's files with git ls-files: run git init there (nothing needs committing).`);
    process.exit(1);
  }
}

/** In the built Storybook (when it is read), the files a browser reads as text, and the source maps beside them. */
const STORYBOOK_TEXT = /\.(html|txt|json|css|js|mjs|map)$/;

/**
 * The files to read: { files: [{ file, text, storybook? }], site, storybook } (`site`: whether the built site was
 * read; `storybook`: how many files of its Storybook were, with site.storybook.scan). Paths are relative to the design
 * system's root, with forward slashes. `command` names the check in the message when there's no Git working tree.
 */
export function textFiles(root, config, command) {
  const tracked = gitFiles(root, command)
    .split("\n")
    .filter((file) => file && !BINARY.test(file));
  const out = config.site?.out;
  const site = Boolean(out && existsSync(join(root, out)));
  const skip = site && config.site.storybook?.path ? `${out}/${config.site.storybook.path.replace(/\/?$/, "/")}` : null;
  const built = site ? walk(root, out, skip).filter((file) => SITE_TEXT.test(file)) : [];
  const scanStorybook = Boolean(skip && config.site.storybook.scan && existsSync(join(root, skip)));
  const storybookFiles = scanStorybook ? walk(root, skip.replace(/\/$/, ""), null).filter((file) => STORYBOOK_TEXT.test(file)) : [];
  const inStorybook = new Set(storybookFiles);
  const seen = new Set();
  const files = [];
  let storybook = 0;
  for (const file of [...tracked, ...built, ...storybookFiles]) {
    if (seen.has(file)) continue;
    seen.add(file);
    let text;
    try {
      text = utf8.decode(readFileSync(join(root, file)));
    } catch {
      continue;
    }
    if (inStorybook.has(file)) {
      files.push({ file, text, storybook: true });
      storybook++;
    } else files.push({ file, text });
  }
  return { files, site, storybook };
}

/** The summary's words for what was read: "the repository and the built site" (", with its Storybook: N files"). */
export const readWhat = (site, storybook) =>
  `the repository${site ? " and the built site" : "; the site isn't built"}${storybook ? `, with its Storybook (${storybook} files)` : ""}`;

/**
 * A text's lines, split where Python's str.splitlines splits (so line numbers agree with the scans these checks
 * replaced): \n, \r\n, \r, and the other line and paragraph separators.
 */
export const lines = (text) => text.split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/);

/** The file a list comes from: the argument the source names (followed by the file), else its environment variable. */
export function listFile(source, args) {
  if (!source) return null;
  const at = source.argument ? args.indexOf(source.argument) : -1;
  if (at !== -1) return args[at + 1] ?? null;
  return (source.environment && process.env[source.environment]) || null;
}

/** A list file's entries: { value, line }, trimmed; blank lines and "#" lines skipped. */
export function readList(file) {
  return readFileSync(file, "utf8")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((text, i) => ({ value: text.trim(), line: i + 1 }))
    .filter((entry) => entry.value && !entry.value.startsWith("#"));
}

/** How to pass a list, for a message: "--banned <file>", or the environment variable. */
export const howToPass = (source, what = "file") =>
  [source?.argument && `${source.argument} <${what}>`, source?.environment].filter(Boolean).join(" or ") || "the config names no argument or environment variable";

/** A list's source with its default argument ("--banned"), which the config's own argument replaces. */
export const withDefault = (source, argument) => ({ argument, ...source });
