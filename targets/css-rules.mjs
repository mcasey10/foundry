// The raw-value rules check:css applies to a stylesheet, for every code target (React: react/check-css.mjs; Angular:
// angular/check-css.mjs, which also applies them to inline `styles` and to style attributes in templates).
//
// A declaration fails on:
//   • a color that isn't a token: hex, rgb(), hsl(), and other color functions
//   • a length or time with a fixed unit: px, rem, em, pt, ms, s (0 needs no unit)
//   • a number where a design value belongs: font-weight, font-size, line-height, z-index, letter-spacing; an opacity
//     other than 0 / 1
//   • var(--<prefix>-…) that names no token and isn't a custom property defined in the same stylesheet or set from code
// Allowed: tokens, 0, percentages, viewport and fr units, unitless multipliers inside calc(), and keywords
// (transparent, currentColor, inherit, none, …). Those size things relative to their container; they aren't design
// values.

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

/** @type {[RegExp, string][]} */
export const RULES = [
  [/#[0-9a-fA-F]{3,8}\b/, "a hex color"],
  [/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/, "a color function"],
  [/(?<![\w.-])\d*\.?\d+(?:px|rem|em|pt|ms|s)\b/, "a fixed length or time"],
];
/** Properties whose plain numbers are design values. */
export const NUMERIC = /^(font-weight|font-size|line-height|z-index|letter-spacing)$/;

/**
 * Every raw value in one stylesheet's text, as "name:line  property: value  — why" lines, and how many declarations
 * it holds.
 * @param {string} css the stylesheet's text
 * @param {{ name: string, VAR: string, tokens: Set<string>, setInCode: Set<string>, firstLine?: number }} options
 *   `name` is how the problems name the file; `firstLine` the line the text starts on (1 for a file)
 * @returns {{ problems: string[], declarations: number }}
 */
export function stylesheetProblems(css, { name, VAR, tokens, setInCode, firstLine = 1 }) {
  const problems = [];
  let declarations = 0;
  const local = definedProperties(css, VAR);
  // Blank out comments, keeping line breaks so line numbers stay right.
  const code = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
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
      if (!tokens.has(used) && !local.has(used) && !setInCode.has(used)) problems.push(`${where}  ${property}: ${value}  — ${used} is not a token, nor a property defined here or set in code`);
    }
  }
  return { problems, declarations };
}
