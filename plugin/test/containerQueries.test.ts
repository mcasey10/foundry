// check:css's container conditions (../../targets/css-rules.mjs, css.containerQueries), shared by the React and
// Angular targets: the widths the key names, and every length in an @container condition against them. Pure: a
// stylesheet's text in, problem lines out. (The Angular target's own tests run the command on Pewter; Tinplate's
// check:css runs it for React.)

import assert from "node:assert/strict";
import { test } from "node:test";
import { containerCount, containerProblems, containerWidths, stylesheetProblems } from "../../targets/css-rules.mjs";

const TOKENS = { size: { $descriptions: {}, "space/8": 8, "container/480": 480, "container/640": 640 } };
const { widths } = containerWidths(TOKENS, { group: "size", match: "^container/" });
const check = (css: string) => containerProblems(css, { name: "src/card.css", widths });
const KNOWN = "(container/480: 480px, container/640: 640px)";

test("widths: the tokens the key names, with modes; no group, a value that isn't a number, no match", () => {
  assert.deepEqual(widths, [{ name: "container/480", px: 480 }, { name: "container/640", px: 640 }]);
  assert.deepEqual(containerWidths({ size: { "container/wide": { Compact: 600, Default: 720 } } }, { group: "size", match: "^container/" }).widths, [
    { name: "container/wide", px: 600 },
    { name: "container/wide", px: 720 },
  ]);
  assert.deepEqual(containerWidths(TOKENS, { group: "space", match: "^container/" }).problems, ['css.containerQueries: the token file has no group "space"']);
  assert.deepEqual(containerWidths({ size: { "container/480": "{space/480}" } }, { group: "size", match: "^container/" }).problems, [
    'css.containerQueries: size/container/480 is "{space/480}", not a width in px',
  ]);
  assert.deepEqual(containerWidths(TOKENS, { group: "size", match: "^breakpoint/" }).problems, ['css.containerQueries: no token in "size" matches "^breakpoint/"']);
});

test("a condition whose width is a container token's: no problem, one query", () => {
  assert.deepEqual(check(".card { container-type: inline-size; }\n@container (width < 480px) { .card__body { display: block; } }\n"), { problems: [], queries: 1 });
});

test("a raw width that is no container token's: the file, the line, the condition and the widths it could be", () => {
  assert.deepEqual(check(".card { color: inherit; }\n\n@container (width < 470px) { .card__body { display: block; } }\n").problems, [
    `src/card.css:3  @container (width < 470px)  — "470px" is not a container token's width ${KNOWN}`,
  ]);
});

test("two conditions in one query, each length checked", () => {
  assert.deepEqual(check("@container (min-width: 480px) and (max-width: 639px) { .x { display: none; } }").problems, [
    `src/card.css:1  @container (min-width: 480px) and (max-width: 639px)  — "639px" is not a container token's width ${KNOWN}`,
  ]);
});

test("rem: never a match, even at 16px per rem, since the tokens are in px", () => {
  assert.deepEqual(check("@container (min-width: 30rem) { .x { display: none; } }").problems, [
    `src/card.css:1  @container (min-width: 30rem)  — "30rem" is not a container token's width ${KNOWN}`,
  ]);
});

test("a named container: its name isn't a length, its condition is checked", () => {
  assert.deepEqual(check("@container card2 (width >= 640px) { .x { display: grid; } }"), { problems: [], queries: 1 });
  assert.deepEqual(check("@container sidebar-480px (width >= 600px) { .x { display: grid; } }").problems, [
    `src/card.css:1  @container sidebar-480px (width >= 600px)  — "600px" is not a container token's width ${KNOWN}`,
  ]);
});

test("a commented-out query isn't read; a comment naming the token beside a query is allowed", () => {
  assert.deepEqual(check("/* @container (width < 470px) { .x { display: none; } } */\n.x { color: inherit; }\n"), { problems: [], queries: 0 });
  assert.deepEqual(check("/* container/480 */ @container (width < 480px) { .x { display: none; } }"), { problems: [], queries: 1 });
});

test("the key absent: container conditions aren't read, and the count line says nothing about them", () => {
  const css = "@container (width < 470px) { .x { display: none; } }";
  const options = { name: "src/card.css", VAR: "--pw-", tokens: new Set<string>(), setInCode: new Set<string>() };
  assert.deepEqual(stylesheetProblems(css, options), { problems: [], declarations: 1, queries: 0 });
  assert.deepEqual(stylesheetProblems(css, { ...options, containers: widths }).problems, [
    `src/card.css:1  @container (width < 470px)  — "470px" is not a container token's width ${KNOWN}`,
  ]);
  assert.equal(containerCount(undefined, 0), "");
  assert.equal(containerCount(widths, 1), " and 1 container query against 2 container tokens");
  assert.equal(containerCount([{ name: "container/480", px: 480 }], 2), " and 2 container queries against 1 container token");
});
