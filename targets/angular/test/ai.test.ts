// The AI export's Angular block (../mapping.ts angularBlock; ai/export.ts and ai/check.ts with ai.codeTargets naming an
// Angular target), on Pewter (synthetic/): each member with the Figma property it stands for, the selector and host,
// how each State value is expressed; then `foundry export:ai` and `foundry check:ai` on Pewter with an AI content
// module, passing as written and failing with one line each for a class the source doesn't export, a class the index
// doesn't export, and icons (the shared Icon entry is React's only).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { ComponentContract } from "../../../format/contract";
import { angularBlock } from "../mapping";
import { COMPONENTS } from "./synthetic/definitions";
import { CONTRACT } from "./synthetic/contract";
import { pewter, pewterFiles } from "./synthetic/design-system";

const CONTEXT = { prefix: "pw", folder: "angular", packageName: "pewter-angular" };
const CODED: Record<string, { component: string; source: string; nativeInputs?: string[] }> = {
  "Actions/Push button": { component: "PushButton", source: "src/push-button/push-button.ts" },
  "Fields/Entry box": { component: "EntryBox", source: "src/entry-box/entry-box.ts", nativeInputs: ["name"] },
  "Lists/Item row": { component: "ItemRow", source: "src/item-row/item-row.ts" },
  "Overlays/Hint card": { component: "HintCard", source: "src/hint-card/hint-card.ts" },
};
const block = (name: string, contract: ComponentContract | undefined = CONTRACT[name]) => angularBlock(name, COMPONENTS[name], CODED[name], contract, CONTEXT);

test("the block's head: class, selector, package, import line and source, in that order", () => {
  const button = block("Actions/Push button");
  assert.deepEqual(Object.keys(button), ["component", "selector", "package", "import", "source", "inputs", "models", "outputs", "content", "states", "figmaOnly"]);
  assert.equal(button.component, "PushButton");
  assert.equal(button.selector, "pw-push-button");
  assert.equal(button.import, 'import { PushButton } from "pewter-angular";');
  assert.equal(button.source, "angular/src/push-button/push-button.ts");
});

test("a host element: the selector is the name as an attribute on it, and the block names the host", () => {
  const row = block("Lists/Item row", { ...CONTRACT["Lists/Item row"], host: "li" });
  assert.equal(row.selector, "li[pw-item-row]");
  assert.equal(row.host, "li");
  assert.deepEqual(Object.keys(row).slice(0, 4), ["component", "selector", "host", "package"]);
  assert.equal("host" in block("Lists/Item row"), false, "no host, no field");
});

test("inputs: variants with their values, properties with their defaults, State parts, the contract's inputs, native inputs", () => {
  assert.deepEqual(block("Actions/Push button").inputs, [
    { name: "kind", figmaProperty: "Kind", kind: "variant", values: ["solid", "outline"] },
    { name: "size", figmaProperty: "Size", kind: "variant", values: ["md", "sm"] },
    { name: "label", figmaProperty: "Label", kind: "text", default: "Push" },
    { name: "showIcon", figmaProperty: "Show icon", kind: "boolean", default: false },
    { name: "icon", figmaProperty: "Icon", kind: "icon", default: "dot" },
    { name: "disabled", figmaProperty: "State", kind: "state", stateValues: ["disabled"], booleanAttribute: true },
    { name: "type", figmaProperty: null, kind: "code-only", note: "button or submit." },
  ]);
  assert.deepEqual(block("Fields/Entry box").inputs, [
    { name: "size", figmaProperty: "Size", kind: "variant", values: ["md", "sm"] },
    { name: "showHelper", figmaProperty: "Show helper", kind: "boolean", default: true },
    { name: "invalid", figmaProperty: "State", kind: "state", stateValues: ["error"] },
    { name: "disabled", figmaProperty: "State", kind: "state", stateValues: ["disabled"], booleanAttribute: true },
    { name: "name", figmaProperty: null, kind: "native" },
  ]);
});

test("models: an input and its <name>Change event, with the Figma property and the event's note", () => {
  assert.deepEqual(block("Fields/Entry box").models, [
    { name: "value", figmaProperty: "Value", kind: "text", default: "Entry", event: "valueChange", eventNote: "The value changed as the user typed." },
  ]);
  assert.deepEqual(block("Lists/Item row").models, [
    { name: "selected", figmaProperty: "State", kind: "state", stateValues: ["selected"], event: "selectedChange", eventNote: "The row was selected or cleared." },
  ]);
  assert.deepEqual(block("Actions/Push button").models, []);
});

test("outputs and content slots: events under their own names; the default slot from a property or the contract; a named slot's select", () => {
  assert.deepEqual(block("Actions/Push button").outputs, [{ name: "press", note: "The button was activated." }]);
  assert.deepEqual(block("Lists/Item row").content, [
    { name: "default", figmaProperty: "Content" },
    { name: "trailingAction", select: "[trailing-action]", figmaProperty: null, note: "An action at the row's end." },
  ]);
  assert.deepEqual(block("Overlays/Hint card").content, [{ name: "default", figmaProperty: null, note: "The card's text." }]);
  assert.deepEqual(block("Overlays/Hint card").inputs, [
    { name: "tone", figmaProperty: "Tone", kind: "variant", values: ["neutral", "accent"] },
    { name: "anchor", figmaProperty: null, kind: "code-only", note: "The element the card points at." },
  ]);
});

test("states: CSS for hover, pressed and focus; the state inputs; combined values; the resting state; Figma-only properties", () => {
  assert.deepEqual(block("Actions/Push button").states, [
    { figma: "default", code: ["no input: the resting state"] },
    { figma: "hover", code: [":hover"] },
    { figma: "pressed", code: [":active"] },
    { figma: "focus", code: [":focus-visible"] },
    { figma: "disabled", code: ["input disabled"] },
  ]);
  assert.deepEqual(block("Fields/Entry box").states.find((s) => s.figma === "error-focus"), { figma: "error-focus", code: ["input invalid", ":focus-visible"] });
  assert.deepEqual(block("Lists/Item row").states.find((s) => s.figma === "selected-disabled"), { figma: "selected-disabled", code: ["input selected", "input disabled"] });
  assert.deepEqual(block("Overlays/Hint card").states, []);
  assert.deepEqual(block("Fields/Entry box").figmaOnly, [{ property: "Content", reason: "The placeholder shows whenever the value is empty." }]);
});

// ---------------------------------------------------------------- export:ai and check:ai on Pewter

const FILES = ["index.json", "components.json", "tokens.dtcg.json", "guidelines.json"];
const AI_CONTENT = `import { COMPONENTS } from "../definitions/components";
import { CONTRACT } from "../definitions/contract";

const URL = "https://pewter.example/";
const FILES = ${JSON.stringify(FILES)};

export default {
  sources: {
    components: COMPONENTS,
    contract: CONTRACT,
    docFor: (name: string) => ({
      description: name + ".",
      details: "The " + name + " component.",
      use: "always",
      dont: "never",
      related: [{ page: "Guidelines", section: "Basics" }],
      docs: { page: "Guidelines", component: name },
    }),
    guidelines: [{ name: "Basics", summary: "The basics.", rules: [["Tokens", "Style with tokens."]], doDont: [] }],
    patterns: [],
    sentence: (text: string) => text.charAt(0).toUpperCase() + text.slice(1) + ".",
    storybookDocsUrl: (name: string) => URL + "storybook/?path=/docs/" + encodeURIComponent(name),
    storybookDocsId: (name: string) => name,
  },
  urls: { export: URL + "ai/", figmaFile: URL + "figma", raw: URL + "raw/" },
  componentsDescription: "Pewter's components.",
  guidelinesDescription: "Pewter's guidance.",
  dtcg: { description: () => "Pewter's tokens.", groups: { color: () => "Colors." }, css: "Each token is a custom property." },
  contains: (counts: { components: number; sections: number }) => ({
    "components.json": counts.components + " components.",
    "tokens.dtcg.json": "Every token.",
    "guidelines.json": counts.sections + " section.",
  }),
  index: ({ version }: { version: string }) => ({
    description: "Pewter " + version + ".",
    summary: "A made-up design system.",
    links: { export: URL + "ai/" },
    package: { note: "Installed from the tarball." },
    mcpServer: { name: "pewter" },
    howToUse: ["Use the components."],
    llmsTxt: {
      intro: "Pewter.",
      guidance: ["Style with tokens."],
      sections: [
        { title: "Files", links: FILES.map((file) => ({ title: file, url: URL + "ai/" + file, note: "Part of the export." })) },
        { title: "MCP server", text: ["Tools: list_components, get_component, get_token, get_tokens, list_guidelines, get_guideline, get_pattern, search."] },
      ],
    },
  }),
};
`;

/** Pewter with an AI export of its Angular target: the config's ai section, the content module, a changelog. */
function withAi(changes: Record<string, string | null> = {}) {
  const config = JSON.parse(pewterFiles()["foundry.config.json"]);
  config.ai = { out: "ai", files: FILES, extensionKey: "test.pewter", content: "content/ai.ts", codeTargets: ["angular"] };
  return pewter({
    "foundry.config.json": JSON.stringify(config, null, 2) + "\n",
    "content/ai.ts": AI_CONTENT,
    // A flat collection with one fixed mode (name → value, each described) and the version, as the DTCG file reads it.
    "tokens.json": JSON.stringify({ $meta: { version: "0.0.1" }, color: { $descriptions: { "surface/page": "The page." }, "surface/page": "#ffffff" } }) + "\n",
    "CHANGELOG.md": "# Changelog\n\n## [0.0.1] - 2026-01-01\n\n- First.\n",
    "angular/package.json": JSON.stringify({ name: "pewter-angular", version: "0.0.1", private: true }, null, 2) + "\n",
    "angular/src/index.ts": [
      'export { PushButton } from "./push-button/push-button";',
      'export { EntryBox } from "./entry-box/entry-box";',
      'export { ItemRow } from "./item-row/item-row";',
      'export { HintCard } from "./hint-card/hint-card";',
      "",
    ].join("\n"),
    ...changes,
  });
}

test("export:ai with an Angular code target: each component gets an angular block (no react block), and check:ai passes", () => {
  const ds = withAi();
  try {
    const written = ds.run("export:ai");
    assert.equal(written.status, 0, written.stderr + written.stdout);
    const components = JSON.parse(readFileSync(join(ds.dir, "ai", "components.json"), "utf8"));
    assert.equal(components.components.length, 4);
    for (const entry of components.components) {
      assert.deepEqual(Object.keys(entry), ["id", "name", "description", "details", "useWhen", "dontUseWhen", "related", "figma", "angular", "storybook"], entry.name);
      assert.deepEqual(entry.angular, block(entry.name), entry.name);
    }
    assert.equal("icons" in components, false, "no icons, no Icon entry");
    const index = JSON.parse(readFileSync(join(ds.dir, "ai", "index.json"), "utf8"));
    assert.equal(index.package.name, "pewter-angular", "the package name from the target's own package.json");
    const checked = ds.run("check:ai");
    assert.equal(checked.status, 0, checked.stderr + checked.stdout);
    assert.match(checked.stdout, /ai\/: 4 of 4 files match the sources; 4 published components covered \(4 entries, no icons\).* — 0 problem\(s\)\./);
  } finally {
    ds.remove();
  }
});

test("check:ai on an Angular block: a class the source doesn't export, and one the index doesn't export, one line each", () => {
  const files = pewterFiles();
  const ds = withAi({
    "angular/src/hint-card/hint-card.ts": files["angular/src/hint-card/hint-card.ts"].replace("export class HintCard", "class HintCard"),
  });
  try {
    assert.equal(ds.run("export:ai").status, 0);
    const checked = ds.run("check:ai");
    assert.equal(checked.status, 1);
    assert.match(checked.stderr, /✗ Overlays\/Hint card: angular\/src\/hint-card\/hint-card\.ts doesn't export HintCard/);
    assert.match(checked.stdout, /— 1 problem\(s\)\./);
  } finally {
    ds.remove();
  }
  const missingFromIndex = withAi({ "angular/src/index.ts": 'export { PushButton } from "./push-button/push-button";\n' });
  try {
    assert.equal(missingFromIndex.run("export:ai").status, 0);
    const checked = missingFromIndex.run("check:ai");
    assert.equal(checked.status, 1);
    assert.match(checked.stderr, /✗ Fields\/Entry box: EntryBox isn't exported from angular\/src\/index\.ts, so the package doesn't have it/);
    assert.match(checked.stdout, /— 3 problem\(s\)\./);
  } finally {
    missingFromIndex.remove();
  }
});

test("export:ai with an Angular code target and icons stops with one line: the shared Icon entry is React's", () => {
  const ds = withAi({
    "content/ai.ts": AI_CONTENT.replace(
      "    patterns: [],",
      '    patterns: [],\n    icons: { star: {} },\n    iconDoc: { description: (n: string) => n, details: "Icons.", use: "a", dont: "b", related: [], docs: { page: "Guidelines", section: "Basics" } },'
    ).replace('  componentsDescription:', '  icon: { component: "Icon", source: "angular/src/icon/icon.ts", note: "Which icon." },\n  componentsDescription:'),
  });
  try {
    const written = ds.run("export:ai");
    assert.equal(written.status, 1);
    assert.equal(
      written.stderr.trim(),
      "The AI export can't be built: the AI content has icons, and the shared Icon entry is written for a React code target only (ai.codeTargets names another kind)."
    );
  } finally {
    ds.remove();
  }
});
