// The raw-value rules check:css applies to a stylesheet, for every code target (React: react/check-css.mjs; Angular:
// angular/check-css.mjs, which also applies them to inline `styles` and to style attributes in templates).
//
// A declaration fails on:
//   • a color that isn't a token: hex, rgb(), hsl(), and other color functions
//   • a length or time with a fixed unit: px, rem, em, pt, ms, s (0 needs no unit)
//   • a number where a design value belongs: font-weight, font-size, line-height, z-index, letter-spacing; an opacity
//     other than 0 / 1
//   • var(--<prefix>-…) that names no token and isn't a custom property defined in the same stylesheet or set from code
//   • var(--…) without the prefix, except, in an example (the target's examples folder), a custom property of the
//     example's own that the same file defines. Its value is checked like any other: it is made of tokens
// Allowed: tokens, 0, percentages, viewport and fr units, unitless multipliers inside calc(), and keywords
// (transparent, currentColor, inherit, none, …). Those size things relative to their container; they aren't design
// values.
//
// Opt-in, with css.containerQueries ({ group, match }): every length in an @container condition (`width < 480px`,
// `min-width: 30rem`, a named container's) must be the value, in px, of a token in that group whose name matches. A
// custom property can't stand in a container condition, so the value is matched; a comment beside it can name the
// token. Without the key, container conditions aren't read.

import { isAbsolute, relative } from "node:path";

/** @param {string} text */
export const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The start of every token's custom property ("--stl-"), as a pattern.
 * @param {string} prefix tokens.prefix
 */
export const customPropertyStart = (prefix) => `--${escapeRegExp(prefix)}-`;

/**
 * The custom properties a stylesheet defines (`--stl-…: …`).
 * @param {string} css
 * @param {string} VAR customPropertyStart(prefix)
 * @returns {Set<string>}
 */
export const definedProperties = (css, VAR) => new Set([...css.matchAll(new RegExp(`(${VAR}[a-z0-9-]+)\\s*:`, "g"))].map((m) => m[1]));

/**
 * The custom properties a file defines that are its own: named without the design system's prefix, so none can be taken
 * for a token. Defined in a stylesheet (`--cards: 3`), in a template's style binding (`[style.--cards]`), or quoted in
 * code (`"--cards": n`, `setProperty("--cards", n)`). An example, written as an application outside the design system
 * would be, may use one in the file that defines it; a component may not (stylesheetProblems' `own`).
 * @param {string} text the file's text, its comments taken out
 * @param {string} VAR customPropertyStart(prefix)
 * @returns {Set<string>}
 */
export function ownProperties(text, VAR) {
  const name = `(?!${VAR})--[a-z0-9-]+`;
  const forms = [`(?<![\\w-])(${name})\\s*:`, `\\[style\\.(${name})\\]`, `["'\`](${name})["'\`]\\s*[:,]`];
  return new Set(forms.flatMap((form) => [...text.matchAll(new RegExp(form, "g"))].map((m) => m[1])));
}

/**
 * Whether a file is in the target's examples folder (targets.<id>.examples.folder), or never without one.
 * @param {string | undefined} folder the examples folder's full path
 */
export const inExamples = (folder) => (/** @type {string} */ file) => {
  if (!folder) return false;
  const from = relative(folder, file);
  return from !== "" && !from.startsWith("..") && !isAbsolute(from);
};

/** @type {[RegExp, string][]} */
export const RULES = [
  [/#[0-9a-fA-F]{3,8}\b/, "a hex color"],
  [/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/, "a color function"],
  [/(?<![\w.-])\d*\.?\d+(?:px|rem|em|pt|ms|s)\b/, "a fixed length or time"],
];
/** Properties whose plain numbers are design values. */
export const NUMERIC = /^(font-weight|font-size|line-height|z-index|letter-spacing)$/;

/** @typedef {{ name: string, px: number }} ContainerWidth a container token and its value in px */

/**
 * A stylesheet with its comments blanked out, keeping line breaks so line numbers stay right.
 * @param {string} css
 */
export const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));

/**
 * The container widths css.containerQueries names: every token of `group` whose name matches `match`, with its value
 * (each mode's, for a token with modes). Problems: no such group, a value that isn't a number, no token matching.
 * @param {Record<string, any>} tokens the token file
 * @param {{ group: string, match: string }} spec css.containerQueries
 * @returns {{ widths: ContainerWidth[], problems: string[] }}
 */
export function containerWidths(tokens, { group, match }) {
  const holder = tokens[group];
  if (!holder || typeof holder !== "object") return { widths: [], problems: [`css.containerQueries: the token file has no group "${group}"`] };
  const pattern = new RegExp(match);
  /** @type {ContainerWidth[]} */
  const widths = [];
  const problems = [];
  for (const [name, value] of Object.entries(holder)) {
    if (name.startsWith("$") || !pattern.test(name)) continue;
    for (const v of typeof value === "object" && value !== null ? Object.values(value) : [value]) {
      if (typeof v === "number") widths.push({ name, px: v });
      else problems.push(`css.containerQueries: ${group}/${name} is ${JSON.stringify(v)}, not a width in px`);
    }
  }
  if (!widths.length && !problems.length) problems.push(`css.containerQueries: no token in "${group}" matches "${match}"`);
  return { widths, problems };
}

/** A number with a unit in a container condition: a length. A container's name ("card2", "c-480px") isn't one. */
const CONDITION_LENGTH = /(?<![\w.-])(\d*\.?\d+)([a-zA-Z]+)\b/g;

/**
 * Every length in a stylesheet's @container conditions that isn't a container token's width, as
 * "name:line  @container <condition>  — why" lines, and how many container queries it holds. A length matches when
 * it's in px and equals a width; any other unit (rem, em) never does, since the tokens are in px.
 * @param {string} css the stylesheet's text
 * @param {{ name: string, widths: ContainerWidth[], firstLine?: number }} options
 * @returns {{ problems: string[], queries: number }}
 */
export function containerProblems(css, { name, widths, firstLine = 1 }) {
  const problems = [];
  let queries = 0;
  const code = withoutComments(css);
  const known = [...new Set(widths.map((w) => `${w.name}: ${w.px}px`))].join(", ") || "none";
  for (const query of code.matchAll(/@container\b([^{;]*)\{/g)) {
    queries++;
    const condition = query[1].trim().replace(/\s+/g, " ");
    const where = `${name}:${code.slice(0, query.index).split("\n").length + firstLine - 1}`;
    for (const [text, number, unit] of query[1].matchAll(CONDITION_LENGTH)) {
      if (unit.toLowerCase() === "px" && widths.some((w) => w.px === Number(number))) continue;
      problems.push(`${where}  @container ${condition}  — "${text}" is not a container token's width (${known})`);
    }
  }
  return { problems, queries };
}

/**
 * Every raw value in one stylesheet's text, as "name:line  property: value  — why" lines, and how many declarations
 * it holds; with `containers` (css.containerQueries' widths), its @container conditions too, and how many it holds.
 * @param {string} css the stylesheet's text
 * @param {{ name: string, VAR: string, tokens: Set<string>, setInCode: Set<string>, own?: Set<string>, firstLine?: number, containers?: ContainerWidth[] }} options
 *   `name` is how the problems name the file; `own` an example file's own properties (ownProperties); `firstLine` the
 *   line the text starts on (1 for a file)
 * @returns {{ problems: string[], declarations: number, queries: number }}
 */
export function stylesheetProblems(css, { name, VAR, tokens, setInCode, own, firstLine = 1, containers }) {
  const problems = [];
  let declarations = 0;
  const local = definedProperties(css, VAR);
  const code = withoutComments(css);
  // Every "property: value" inside a rule, wherever it sits on its line. (A selector such as a:hover isn't
  // matched: its "value" would run into the rule's opening brace.)
  for (const declaration of code.matchAll(/(?<=[{;]\s*)(--[a-z0-9-]+|[a-z-]+)\s*:\s*([^;{}]+?)\s*(?=[;}])/g)) {
    declarations++;
    const [, property, value] = declaration;
    const where = `${name}:${code.slice(0, declaration.index).split("\n").length + firstLine - 1}`;
    // What is left once every var(--…) reference is taken out is what the file wrote by hand.
    const rest = value.replace(/var\(\s*--[a-z0-9-]+\s*\)/g, "");
    for (const [pattern, what] of RULES) {
      const found = pattern.exec(rest);
      if (found) problems.push(`${where}  ${property}: ${value}  — "${found[0]}" is ${what}, not a token`);
    }
    if (NUMERIC.test(property) && /(?<![\w.-])\d*\.?\d+(?![\w%.-])/.test(rest)) {
      problems.push(`${where}  ${property}: ${value}  — a plain number where a token belongs`);
    }
    if (property === "opacity" && !/^(0|1)$/.test(rest.trim())) {
      problems.push(`${where}  ${property}: ${value}  — an opacity other than 0 or 1`);
    }
    for (const [, used] of value.matchAll(/var\(\s*(--[a-z0-9-]+)/g)) {
      if (!tokens.has(used) && !local.has(used) && !setInCode.has(used) && !own?.has(used)) problems.push(`${where}  ${property}: ${value}  — ${used} is not a token, nor a property defined here or set in code`);
    }
  }
  if (!containers) return { problems, declarations, queries: 0 };
  const found = containerProblems(css, { name, widths: containers, firstLine });
  return { problems: [...problems, ...found.problems], declarations, queries: found.queries };
}

/**
 * What check:css adds to its count line with css.containerQueries (" and 1 container query against 1 container
 * token"), and nothing without it, so a design system that doesn't set the key sees its line as before.
 * @param {ContainerWidth[] | undefined} containers
 * @param {number} queries
 */
export function containerCount(containers, queries) {
  if (!containers) return "";
  const tokens = new Set(containers.map((w) => w.name)).size;
  return ` and ${queries} container ${queries === 1 ? "query" : "queries"} against ${tokens} container token${tokens === 1 ? "" : "s"}`;
}
