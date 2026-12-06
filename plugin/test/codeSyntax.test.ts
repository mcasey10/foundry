// Web code syntax (../core/codeSyntax.ts, figma.codeSyntax.web): the name each published variable gets, the config
// problems check:plugin reports, and the library check's comparison. One test writes a made-up design system (Pewter's
// shapes: primitives, a color collection with modes, a size collection with a container width) to a temporary folder,
// runs `foundry tokens:css` there, and compares the custom properties it writes with the variables' code syntax both
// ways. No Figma: the library check's comparison takes plain data, as the plugin reads it from each variable.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { codeSyntaxPlanProblems, codeSyntaxProblems, webCodeSyntax, type CodeSyntaxCollection } from "../core/codeSyntax";

const FOUNDRY = resolve(dirname(fileURLToPath(import.meta.url)), "../../bin/foundry.mjs");

const COLLECTIONS: (CodeSyntaxCollection & { type: string; shape: string; modes: string | string[]; defaultMode: string; aliases?: string[] })[] = [
  { group: "base", name: "Primitives", type: "color", shape: "ramps", modes: ["Value"], defaultMode: "Value", published: false },
  { group: "color", name: "Color", type: "color", shape: "flat", modes: "$modes", defaultMode: "first", published: true, aliases: ["base"] },
  { group: "size", name: "Size", type: "dimension", shape: "flat", modes: ["Value"], defaultMode: "Value", published: true },
];
const CSS = {
  header: "/* Pewter tokens */",
  rootOrder: ["base", "color", "size"],
  groups: {
    base: { name: "base/{name}", comment: "Primitives" },
    color: {
      name: "color/{name}",
      comment: "Color",
      modes: { Light: { root: true, attribute: { name: "data-theme", value: "light" } }, Dark: { attribute: { name: "data-theme", value: "dark" } } },
    },
    size: { name: "size/{name}", comment: "Size" },
  },
};
const TOKENS = {
  base: { grey: { "50": "#FAFAFA", "900": "#1A1A1A" } },
  color: {
    $modes: ["Light", "Dark"],
    "surface/page": { Light: "{grey/50}", Dark: "{grey/900}" },
    "text/primary": { Light: "{grey/900}", Dark: "{grey/50}" },
  },
  size: { "space/8": 8, "container/480": 480, "stroke/1.5": 1.5 },
  contrast: { rules: [] },
};
const RULE = { prefix: "pw", rootOrder: CSS.rootOrder, groups: CSS.groups };

/** Every variable the plugin would build, as "Collection/name", with its collection. */
function variables() {
  const out: { key: string; collection: (typeof COLLECTIONS)[number]; name: string }[] = [];
  for (const c of COLLECTIONS) {
    const group = TOKENS[c.group as keyof typeof TOKENS] as Record<string, unknown>;
    const names = c.shape === "ramps"
      ? Object.entries(group).flatMap(([ramp, steps]) => Object.keys(steps as object).map((step) => `${ramp}/${step}`))
      : Object.keys(group).filter((k) => !k.startsWith("$"));
    for (const name of names) out.push({ key: `${c.name}/${name}`, collection: c, name });
  }
  return out;
}

test("names: a published variable's Web code syntax is its CSS custom property", () => {
  assert.equal(webCodeSyntax(RULE, "color", "text/primary"), "var(--pw-color-text-primary)");
  assert.equal(webCodeSyntax(RULE, "size", "container/480"), "var(--pw-size-container-480)");
  assert.equal(webCodeSyntax(RULE, "size", "stroke/1.5"), "var(--pw-size-stroke-1-5)");
  assert.equal(webCodeSyntax({ ...RULE, rootOrder: ["color"] }, "size", "space/8"), undefined, "not in css.rootOrder: no custom property");
  assert.equal(webCodeSyntax(RULE, "density", "row"), undefined, "no css.groups entry");
});

test("names: every custom property tokens:css writes for a published collection is some variable's code syntax, and back", () => {
  const dir = mkdtempSync(join(tmpdir(), "foundry-code-syntax-test-"));
  try {
    const config = {
      format: 1,
      designSystem: { name: "Pewter", id: "pewter", versionFrom: "package.json" },
      tokens: { file: "tokens.json", prefix: "pw", collections: COLLECTIONS, contrast: { group: "contrast", collection: "color", levels: { body: 4.5 } } },
      css: CSS,
    };
    writeFileSync(join(dir, "foundry.config.json"), JSON.stringify(config, null, 2) + "\n");
    writeFileSync(join(dir, "tokens.json"), JSON.stringify(TOKENS) + "\n");
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "pewter", version: "0.0.1", private: true }) + "\n");
    const run = spawnSync(process.execPath, [FOUNDRY, "tokens:css", "tokens.css"], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.equal(run.status, 0, run.stderr);
    const css = readFileSync(join(dir, "tokens.css"), "utf8");
    const written = new Set([...css.matchAll(/(--pw-[a-z0-9-]+)\s*:/g)].map((m) => m[1]).filter((name) => !name.startsWith("--pw-base-")));
    const syntax = new Set(
      variables()
        .filter((v) => v.collection.published)
        .map((v) => /^var\((.+)\)$/.exec(webCodeSyntax(RULE, v.collection.group, v.name)!)![1])
    );
    assert.deepEqual([...syntax].sort(), [...written].sort());
    assert.equal(syntax.size, 5);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("plan: a published collection with no css.groups entry, or not in css.rootOrder; unpublished ones need neither", () => {
  assert.deepEqual(codeSyntaxPlanProblems(RULE, COLLECTIONS), []);
  const { size: _size, ...withoutSize } = CSS.groups;
  assert.deepEqual(codeSyntaxPlanProblems({ ...RULE, groups: withoutSize }, COLLECTIONS), [
    'figma.codeSyntax.web: the published collection Size (token group "size") has no css.groups entry, so its variables have no CSS name',
  ]);
  assert.deepEqual(codeSyntaxPlanProblems({ ...RULE, rootOrder: ["color", "size"] }, COLLECTIONS), [], "Primitives is unpublished");
  assert.deepEqual(codeSyntaxPlanProblems({ ...RULE, rootOrder: ["base", "color"] }, COLLECTIONS), [
    'figma.codeSyntax.web: the published collection Size (token group "size") isn\'t in css.rootOrder, so tokens:css writes no custom property for it',
  ]);
});

test("check: every variable as written passes; a hand-edited, a missing and an unpublished code syntax fail", () => {
  const read = (edit: Record<string, string | undefined> = {}) =>
    variables().map((v) => {
      const expected = v.collection.published ? webCodeSyntax(RULE, v.collection.group, v.name) : undefined;
      return { key: v.key, published: !!v.collection.published, web: v.key in edit ? edit[v.key] : expected, expected };
    });
  assert.deepEqual(codeSyntaxProblems(read()), []);
  // As a designer might in Figma's variable panel: a published variable's code syntax edited, another removed, and
  // one given to a primitive. The build rewrites the first two and removes the third; the check reads what's left.
  assert.deepEqual(codeSyntaxProblems(read({ "Size/space/8": "var(--pw-space-8)", "Color/text/primary": undefined, "Primitives/grey/50": "var(--pw-base-grey-50)" })), [
    'Primitives/grey/50 is unpublished but has the Web code syntax "var(--pw-base-grey-50)"; an unpublished variable has none',
    'Color/text/primary: Web code syntax is missing, expected "var(--pw-color-text-primary)" (its CSS custom property)',
    'Size/space/8: Web code syntax is "var(--pw-space-8)", expected "var(--pw-size-space-8)" (its CSS custom property)',
  ]);
});
