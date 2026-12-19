// Raw-value check: every design value in the coded layer's CSS comes from a token.
//
// Fails on, in any .css file under the React target's scan folder (targets.react.css in foundry.config.json; the
// generated token CSS, css.tokens, and the files in css.skip excepted):
//   • a color that isn't a token: hex, rgb(), hsl(), and other color functions
//   • a length or time with a fixed unit: px, rem, em, pt, ms, s (0 needs no unit)
//   • a number where a design value belongs: font-weight, font-size, line-height, z-index, opacity other than 0 / 1
//   • var(--<prefix>-…) that names no token and isn't a custom property defined in the same file or set from a
//     component or story (style={{ "--<prefix>-…": … }}); the prefix is tokens.prefix (stl for Sterling)
//   • var(--…) without the prefix, except a custom property of an example's own (targets.react.examples.folder)
//     defined in the same file
// and on a raw color or px value in an inline style in a .tsx file.
// Sterling skips src/styles/fonts.css: its @font-face rules describe font files, not design values.
//
// Allowed: tokens, 0, percentages, viewport and fr units, unitless multipliers inside calc(), and keywords
// (transparent, currentColor, inherit, none, …). Those size things relative to their container; they aren't
// design values. The rules for a stylesheet are shared with the other targets (../css-rules.mjs).
// With css.containerQueries, every length in an @container condition must be a container token's width in px.
//
// Usage: foundry check:css   (it runs this for a design system whose code target is of kind "react"; needs the token
// CSS: run foundry tokens:css with the target's css.tokens first)

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { reactTarget } from "./target.mjs";
import { commandLine } from "../../config/load.mjs";
import { containerCount, containerWidths, customPropertyStart, definedProperties, inExamples, ownProperties, stylesheetProblems, withoutComments } from "../css-rules.mjs";

const { config, target, folder: ui, path, fromFolder } = reactTarget();
const src = path(target.css.scan);
const tokensFile = path(target.css.tokens);
if (!existsSync(tokensFile)) {
  // From the target's folder, as the checks run: "foundry tokens:css src/tokens.css" unless `commands` gives a line.
  console.error(`${fromFolder(target.css.tokens)} is missing. Run \`${commandLine(config, "tokens:css", `foundry tokens:css ${fromFolder(target.css.tokens)}`)}\` first.`);
  process.exit(1);
}
/** The start of every token's custom property ("--stl-"), as a pattern. */
const VAR = customPropertyStart(config.tokens.prefix);
const tokens = definedProperties(readFileSync(tokensFile, "utf8"), VAR);
const skipped = new Set([tokensFile, ...(target.css.skip ?? []).map(path)]);

function files(dir, ext) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name), ext) : entry.name.endsWith(ext) ? [join(dir, entry.name)] : []
  );
}

// Custom properties that components and stories set themselves, e.g. style={{ "--stl-variant-columns": 6 }}.
const setInCode = new Set(files(src, ".tsx").flatMap((file) => [...readFileSync(file, "utf8").matchAll(new RegExp(`["'\`](${VAR}[a-z0-9-]+)["'\`]\\s*:`, "g"))].map((m) => m[1])));

const isExample = inExamples(target.examples ? path(target.examples.folder) : undefined);

// With css.containerQueries: the container tokens' widths, which every @container condition's lengths must match.
const containerSpec = config.css.containerQueries;
const containerSetup = containerSpec ? containerWidths(JSON.parse(readFileSync(path(config.tokens.file), "utf8")), containerSpec) : undefined;
const containers = containerSetup?.widths;

const problems = [...(containerSetup?.problems ?? [])];
let declarations = 0;
let queries = 0;
for (const file of files(src, ".css")) {
  if (skipped.has(file)) continue;
  const name = relative(ui, file).replace(/\\/g, "/");
  const css = readFileSync(file, "utf8");
  const own = isExample(file) ? ownProperties(withoutComments(css), VAR) : undefined;
  const found = stylesheetProblems(css, { name, VAR, tokens, setInCode, own, containers });
  problems.push(...found.problems);
  declarations += found.declarations;
  queries += found.queries;
}

for (const file of files(src, ".tsx")) {
  const name = relative(ui, file).replace(/\\/g, "/");
  readFileSync(file, "utf8").split("\n").forEach((line, index) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    // Only where a style is being written: style={{ … }} or a CSS property with a quoted value.
    if (!/style\s*=|(?:width|height|padding|margin|gap|color|background|border|fontSize|top|left|right|bottom)\w*\s*:\s*["'`]/.test(line)) return;
    const found = /["'`](?:#[0-9a-fA-F]{3,8}|\d*\.?\d+(?:px|rem|em|pt))["'`]/.exec(line);
    if (found) problems.push(`${name}:${index + 1}  ${line.trim()}  — ${found[0]} is a raw value in an inline style`);
  });
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
console.log(`${declarations} CSS declarations${containerCount(containers, queries)} checked against ${tokens.size} tokens — ${problems.length} raw value(s).`);
process.exit(problems.length ? 1 : 0);
