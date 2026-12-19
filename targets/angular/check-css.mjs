// Raw-value check for the Angular target: every design value in the components' styles comes from a token.
//
// Under the target's scan folder (targets.<id>.css of the target of kind "angular"; the generated token CSS,
// css.tokens, and the files in css.skip excepted), it applies the stylesheet rules (../css-rules.mjs) to:
//   • every .css file;
//   • every inline style in a .ts file: each string of a component's `styles` (a string or an array of them);
//   • every template, a .html file or a `template` string in a .ts file (stories' templates too): each static
//     style="…" attribute.
// In templates it also fails on a raw value in a style binding: [style.width.px]="…" and other bindings with a fixed
// unit (px, rem, em, pt, ms, s), and a quoted hex color, color function or fixed length in [style.…], [style],
// [ngStyle] or [attr.style]. Custom properties set from code ([style.--cu-…] in a template, or a quoted "--cu-…"
// key or name in a .ts file) count as defined, as in React. In an example (targets.<id>.examples.folder), a custom
// property of its own, without the prefix, counts as defined when the same file defines it: in its stylesheet, its
// inline styles or template, or its code. With css.containerQueries, every length in an @container
// condition (in a .css file or an inline style) must be a container token's width in px.
//
// Usage: foundry check:css   (it runs this for a design system whose code target is of kind "angular"; needs the
// token CSS: run foundry tokens:css with the target's css.tokens first)

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { angularTarget } from "./target.mjs";
import { commandLine } from "../../config/load.mjs";
import { containerCount, containerWidths, customPropertyStart, definedProperties, inExamples, ownProperties, stylesheetProblems, withoutComments } from "../css-rules.mjs";

const { config, target, folder, path, fromFolder } = angularTarget();
const src = path(target.css.scan);
const tokensFile = path(target.css.tokens);
if (!existsSync(tokensFile)) {
  console.error(`${fromFolder(target.css.tokens)} is missing. Run \`${commandLine(config, "tokens:css", `foundry tokens:css ${fromFolder(target.css.tokens)}`)}\` first.`);
  process.exit(1);
}
const VAR = customPropertyStart(config.tokens.prefix);
const tokens = definedProperties(readFileSync(tokensFile, "utf8"), VAR);
const skipped = new Set([tokensFile, ...(target.css.skip ?? []).map(path)]);

/** @returns {string[]} */
function files(dir, ext) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name), ext) : entry.name.endsWith(ext) ? [join(dir, entry.name)] : []
  );
}
const scanned = (ext) => files(src, ext).filter((file) => !skipped.has(file));
const nameOf = (file) => relative(folder, file).replace(/\\/g, "/");
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

/** Every string literal in a piece of code, with where its text starts. */
function strings(code, offset) {
  const out = [];
  for (let i = 0; i < code.length; i++) {
    const quote = code[i];
    if (quote !== '"' && quote !== "'" && quote !== "`") continue;
    let j = i + 1;
    while (j < code.length && code[j] !== quote) j += code[j] === "\\" ? 2 : 1;
    out.push({ text: code.slice(i + 1, j), at: offset + i + 1 });
    i = j;
  }
  return out;
}

/** The value of `key:` in a .ts file: the code up to the end of its string or array, with where it starts. */
function propertyValues(code, key) {
  const out = [];
  for (const match of code.matchAll(new RegExp(`\\b${key}\\s*:\\s*`, "g"))) {
    const start = match.index + match[0].length;
    const open = code[start];
    if (open === "[") {
      let depth = 0;
      let end = start;
      for (; end < code.length; end++) {
        const c = code[end];
        if (c === '"' || c === "'" || c === "`") {
          let j = end + 1;
          while (j < code.length && code[j] !== c) j += code[j] === "\\" ? 2 : 1;
          end = j;
        } else if (c === "[") depth++;
        else if (c === "]" && --depth === 0) break;
      }
      out.push({ code: code.slice(start, end + 1), at: start });
    } else if (open === '"' || open === "'" || open === "`") {
      let j = start + 1;
      while (j < code.length && code[j] !== open) j += code[j] === "\\" ? 2 : 1;
      out.push({ code: code.slice(start, j + 1), at: start });
    }
  }
  return out;
}

// Custom properties set from code: [style.--cu-x] in templates, "--cu-x": … or setProperty("--cu-x", …) in .ts files.
const setInCode = new Set([
  ...[...scanned(".html"), ...scanned(".ts")].flatMap((file) => [...readFileSync(file, "utf8").matchAll(new RegExp(`\\[style\\.(${VAR}[a-z0-9-]+)\\]`, "g"))].map((m) => m[1])),
  ...scanned(".ts").flatMap((file) => [...readFileSync(file, "utf8").matchAll(new RegExp(`["'\`](${VAR}[a-z0-9-]+)["'\`]\\s*[:,]`, "g"))].map((m) => m[1])),
]);

// With css.containerQueries: the container tokens' widths, which every @container condition's lengths must match.
const containerSpec = config.css.containerQueries;
const containerSetup = containerSpec ? containerWidths(JSON.parse(readFileSync(path(config.tokens.file), "utf8")), containerSpec) : undefined;
const containers = containerSetup?.widths;

const problems = [...(containerSetup?.problems ?? [])];
let declarations = 0;
let templates = 0;
let queries = 0;
const isExample = inExamples(target.examples ? path(target.examples.folder) : undefined);
/** An example file's own custom properties, from its text without comments; none for a component's file. */
const ownOf = (file, text) => (isExample(file) ? ownProperties(text, VAR) : undefined);
const withoutHtmlComments = (text) => text.replace(/<!--[\s\S]*?-->/g, (comment) => comment.replace(/[^\n]/g, " "));
const check = (css, name, firstLine, own) => {
  const found = stylesheetProblems(css, { name, VAR, tokens, setInCode, own, firstLine, containers });
  problems.push(...found.problems);
  declarations += found.declarations;
  queries += found.queries;
};

/** A quoted raw value inside a binding's expression: a hex color, a color function, or a fixed length or time. */
const RAW_IN_EXPRESSION = /["'`][^"'`]*?(#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(|(?<![\w.-])\d*\.?\d+(?:px|rem|em|pt|ms|s)\b)/;

/** Checks one template's text; `firstLine` is the line it starts on in its file, `own` the file's own properties. */
function checkTemplate(text, name, firstLine, own) {
  templates++;
  const html = withoutHtmlComments(text);
  const where = (index) => `${name}:${lineAt(html, index) + firstLine - 1}`;
  for (const match of html.matchAll(/(?<=[\s<])style\s*=\s*(["'])([\s\S]*?)\1/g)) {
    // A static style attribute is a stylesheet's one rule.
    check(`{${match[2]}}`, name, lineAt(html, match.index) + firstLine - 1, own);
  }
  for (const match of html.matchAll(/\[(style(?:\.[\w-]+)*|ngStyle|attr\.style)\]\s*=\s*(["'])([\s\S]*?)\2/g)) {
    const [binding, target, , expression] = match;
    const unit = /^style\.[\w-]+\.(px|rem|em|pt|ms|s)$/.exec(target)?.[1];
    if (unit) problems.push(`${where(match.index)}  ${binding.replace(/\s+/g, " ")}  — the unit ".${unit}" is a fixed length or time in a style binding, not a token`);
    const raw = RAW_IN_EXPRESSION.exec(expression);
    if (raw) problems.push(`${where(match.index)}  ${binding.replace(/\s+/g, " ")}  — "${raw[1]}" is a raw value in a style binding, not a token`);
  }
}

for (const file of scanned(".css")) {
  const css = readFileSync(file, "utf8");
  check(css, nameOf(file), 1, ownOf(file, withoutComments(css)));
}
for (const file of scanned(".html")) {
  const html = readFileSync(file, "utf8");
  checkTemplate(html, nameOf(file), 1, ownOf(file, withoutHtmlComments(html)));
}
for (const file of scanned(".ts")) {
  const name = nameOf(file);
  const text = readFileSync(file, "utf8");
  // Comments blanked out, keeping line breaks and positions.
  const code = text.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`\\])\/\/[^\n]*/g, (comment) => comment.replace(/[^\n]/g, " "));
  const own = ownOf(file, withoutHtmlComments(code));
  for (const value of propertyValues(code, "styles")) {
    for (const s of strings(value.code, value.at)) check(s.text, name, lineAt(code, s.at), own);
  }
  for (const value of propertyValues(code, "template")) {
    for (const s of strings(value.code, value.at)) checkTemplate(s.text, name, lineAt(code, s.at), own);
  }
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
const counted = containers ? `${declarations} CSS declarations, ${templates} template(s)${containerCount(containers, queries)}` : `${declarations} CSS declarations and ${templates} template(s)`;
console.log(`${counted} checked against ${tokens.size} tokens — ${problems.length} raw value(s).`);
process.exit(problems.length ? 1 : 0);
