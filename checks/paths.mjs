// Path check: no local path in any text file of the repository or the built site (files.mjs says which).
//
// Reported: every Windows drive path (with backslashes or slashes, doubled or not), a network share, a home folder on
// macOS or Linux, a Windows user folder in the Git Bash or WSL form, and the user name, when one is given.
// Allowed, as the maintainer's own scan allows them:
//   • a drive root alone (it names no folder);
//   • a path inside a standard install folder (Program Files, Program Files (x86), on the C drive);
//   • a path inside an allowed folder: the list stays outside the repository (it names folders on one computer), and
//     comes from the argument foundry.config.json names, else its environment variable (checks.terms.paths
//     .allowedFolders); one folder per line;
//   • a user folder written as a placeholder: an ellipsis, "...", <you>, <name>, name, or you.
// Folders the config marks notChecked are skipped. (There is no list of files allowed to hold paths: the rules above
// allow every path such a file held. checks.terms.paths.allowedIn is gone from the config since 0.1.0-pre.5.)
// Any other user folder is reported whether or not a user name is given. The user name comes from the argument or
// environment variable the config names (checks.terms.paths.userName); without one it isn't looked for, and the
// summary says so. A path is never printed: a finding names the file, the line, and what was found.
// In the built Storybook (read with site.storybook.scan), a bundler names a module by its path with every separator an
// underscore (C_Users_<name>_…, Users_<name>_…), so those forms are user folders too. And some things in its
// third-party code aren't paths: a drive letter after a backslash (a regular expression's class, then a colon); the
// fakepath folder on the C drive, the name browsers give a chosen file; and, in its scripts and JSON (source maps
// included), a single backslash after the colon, which there is a string's escape (a case label's colon before an
// escaped newline): a path in a string has its backslashes doubled, a network share's at least four, and a share's
// server is no regular expression's escape (a \u code, say).
//
// Usage: foundry check:paths [--allowed-folders <file>] [--user-name <name>] [--list]
//        (--list prints every match, allowed or not, with the reason)

import { loadConfig } from "../config/load.mjs";
import { howToPass, lines, listFile, readList, readWhat, textFiles, withDefault } from "./files.mjs";

const { root, config } = loadConfig();
const args = process.argv.slice(2);
const listAll = args.includes("--list");
const configured = config.checks?.terms?.paths ?? {};
/** Where the folder list and the user name come from: the config's sources, else --allowed-folders and --user-name. */
const P = { ...configured, allowedFolders: withDefault(configured.allowedFolders, "--allowed-folders"), userName: withDefault(configured.userName, "--user-name") };

const BS = "\\";
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** A user folder written as a placeholder. */
const PLACEHOLDERS = ["\u2026", "...", "<you>", "<name>", "name", "you"];
/** Standard install folders, on the C drive. */
const STANDARD = ["Program Files", "Program Files (x86)"].map((name) => `C:${BS}${name}`);
const foldersFile = listFile(P.allowedFolders, args);
const ALLOWED = foldersFile ? readList(foldersFile).map(({ value }) => value) : [];
const userName = listFile(P.userName, args);

/** A drive path: a letter, a colon, slashes or backslashes, then everything up to a space, quote or bracket. */
const DRIVE = /(?<![A-Za-z0-9])[A-Za-z]:[\\/]+[^\s`'"|<>,;*(){}[\]]*/g;
const placeholder = `(?!(?:${PLACEHOLDERS.map(escape).join("|")})/)`;
/** Found once per line each. */
const OTHER = [
  // two backslashes, a server name, a backslash, a folder (not a JSON-escaped drive path or regex text)
  [/(?<![A-Za-z0-9:\\])\\\\[A-Za-z][A-Za-z0-9._$-]+\\[A-Za-z]/, "a network share"],
  [new RegExp(`(?<![A-Za-z0-9.])/(?:Users|home)/${placeholder}[A-Za-z0-9._-]+/`), "a home folder"],
  [new RegExp(`(?<![A-Za-z0-9.])/(?:mnt/)?[A-Za-z]/[Uu]sers/${placeholder}[A-Za-z0-9._-]+/`), "a user folder (Git Bash or WSL form)"],
  ...(userName ? [[new RegExp(`(?<![A-Za-z0-9])${escape(userName)}(?![A-Za-z0-9])`), "the user name"]] : []),
];
/** In the built Storybook: a user folder as a bundler's module name, C_Users_<name>_ or Users_<name>_. */
const IDENTIFIER_PLACEHOLDER = `(?!(?:${PLACEHOLDERS.filter((p) => /^\w+$/.test(p)).join("|")})_)`;
const STORYBOOK_OTHER = [[new RegExp(`(?<![A-Za-z0-9])(?:[A-Za-z]_)?Users_${IDENTIFIER_PLACEHOLDER}[A-Za-z0-9.-]+_`), "a user folder (a bundled module's name)"]];
/** The browsers' fake path for a chosen file: the C drive's fakepath folder (built from parts, so it reads as no path). */
const FAKEPATH = new RegExp(`^C:${BS + BS}+fakepath${BS + BS}`, "i");
/**
 * In the built Storybook, a drive path that isn't one: after a backslash (a regular expression), the browsers' fake
 * path, or, in a script or JSON file (`escaped`), a single backslash after the colon (a string's escape, \n).
 */
const notAPath = (line, index, path, escaped) =>
  line[index - 1] === BS || FAKEPATH.test(path) || (escaped && /^[A-Za-z]:\\(?!\\)/.test(path));
/**
 * In the built Storybook's scripts and JSON, a network share is written with its backslashes doubled at least, and its
 * server's name is no escape of a regular expression's (\u001B, \x7F, \p{…}).
 */
const ESCAPED_SHARE = [/(?<![A-Za-z0-9:\\])\\{4,}(?!u[0-9A-Fa-f]{4}|u\{|x[0-9A-Fa-f]{2}|[pP]\{)[A-Za-z][A-Za-z0-9._$-]+\\{2,}[A-Za-z]/, "a network share"];
/** The Storybook's files where text sits in strings: scripts and JSON, source maps included. */
const SCRIPT = /\.(js|mjs|json|map)$/;

/** Backslashes for slashes, and no doubled backslashes. */
const single = (text) => {
  let out = text.split("/").join(BS);
  while (out.includes(BS + BS)) out = out.split(BS + BS).join(BS);
  return out;
};
/** Why a drive path is allowed, or null. `tail` is the rest of the line from it (a path may hold a space). */
function allowedBecause(path, tail) {
  let p = single(path);
  while (p && `${BS}.:)]`.includes(p[p.length - 1])) p = p.slice(0, -1);
  if (!/[A-Za-z0-9]/.test(p.slice(2))) return "a drive root alone";
  const low = single(tail).toLowerCase();
  const inside = (folder) => low.startsWith(folder.toLowerCase()) && !/[A-Za-z0-9_(-]/.test(low[folder.length] ?? "");
  if (ALLOWED.some(inside)) return "inside an allowed folder";
  if (STANDARD.some(inside)) return "inside a standard install folder";
  const parts = low.split(BS);
  if (parts.length > 3 && parts[1] === "users" && PLACEHOLDERS.includes(parts[2])) return "a placeholder user folder";
  return null;
}

const problems = [];
const skipped = (file) => (P.notChecked ?? []).some((folder) => file.startsWith(folder));
const { files, site, storybook } = textFiles(root, config, "check:paths");
const reasons = {};
const matches = [];
let checked = 0;
for (const { file, text, storybook: bundled } of files) {
  if (skipped(file)) continue;
  checked++;
  const escaped = bundled && SCRIPT.test(file);
  const other = !bundled ? OTHER : [...(escaped ? OTHER.map((rule) => (rule[1] === "a network share" ? ESCAPED_SHARE : rule)) : OTHER), ...STORYBOOK_OTHER];
  lines(text).forEach((line, i) => {
    const where = `${file}:${i + 1}`;
    const found = [];
    for (const m of line.matchAll(DRIVE)) {
      if (bundled && notAPath(line, m.index, m[0], escaped)) continue;
      found.push(["a Windows path", allowedBecause(m[0], line.slice(m.index))]);
    }
    for (const [pattern, what] of other) if (pattern.test(line)) found.push([what, null]);
    for (const [what, reason] of found) {
      if (reason) reasons[reason] = (reasons[reason] ?? 0) + 1;
      else problems.push(`${where}: ${what}`);
      matches.push(`${where}: ${what}, ${reason ? `allowed (${reason})` : "NOT allowed"}`);
    }
  });
}

if (listAll) for (const match of matches) console.log(`  ${match}`);
for (const problem of problems) console.error(`  ✗ ${problem}`);
const allowedCount = Object.values(reasons).reduce((a, b) => a + b, 0);
const breakdown = Object.entries(reasons).map(([reason, n]) => `${reason}: ${n}`).join(", ");
const notes = [
  foldersFile ? `${ALLOWED.length} allowed folders` : `no allowed folders (pass ${howToPass(P.allowedFolders)})`,
  userName ? "the user name looked for" : `the user name NOT looked for (pass ${howToPass(P.userName, "name")})`,
  ...((P.notChecked ?? []).length ? [`not checked: ${P.notChecked.join(", ")}`] : []),
];
console.log(
  `check:paths: ${checked} files (${readWhat(site, storybook)}); ${notes.join("; ")} — ${matches.length} local path(s) found, ${allowedCount} allowed${breakdown ? ` (${breakdown})` : ""} — ${problems.length} problem(s).`
);
process.exit(problems.length ? 1 : 0);
