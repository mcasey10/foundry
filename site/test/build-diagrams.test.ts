// How it's built's two detailed diagrams (site/build-diagrams.ts, drawn by site/render/build-diagrams.ts): the facts
// read from a design system, the names check, the CI workflow in words, and the drawings as article figures. Tinplate's
// (run.mjs sets its config), and a made-up design system written to a temporary folder (release/test/temp-ds.ts) with
// every part the drawings can show: Storybook, a CI workflow, a sample product still to come, nothing released yet.

import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../../config/load.mjs";
import { articleProblems, drawingProblems, type ArticlePage } from "../../format/article";
import { articleHtml } from "../render/article";
import { buildOneDrawing, wrapUnits } from "../render/build-diagrams";
import { buildDiagrams, ciWhen, drawnNameProblems, readBuildDiagramFacts, readWorkflow } from "../build-diagrams";
import { BASE_CONFIG, tempFolder, writeFiles } from "../../release/test/temp-ds";
import type { FoundryConfig } from "../../config/types";

const WORKFLOW = `name: CI
on:
  push:
    branches: [main, ci]
  pull_request:
  workflow_dispatch:
jobs:
  check:
    runs-on: ubuntu-24.04
    steps:
      - uses: actions/checkout@v7
      - run: npm ci
      - run: npm run tokens:css
      - run: npm run check:ai
      - run: npm run mcp:build
      - run: npm run mcp:test
      - name: Plugin, build
        working-directory: plugin
        run: npm run build
      - name: Storybook
        working-directory: web
        run: |
          npm ci
          npm run check:parity
          npm run build-storybook
          npm run check:docs
      - run: npm run package
      - name: Website
        run: npm run site
`;

const CONFIG = {
  ...BASE_CONFIG,
  designSystem: { ...BASE_CONFIG.designSystem, sampleProduct: { name: "Ledger", status: "coming" } },
  figma: { plugin: { name: "Pewter", id: "pewter-local", commands: [{ name: "Build library", command: "library" }] }, pages: ["Read me"] },
  checks: { plugin: { manifest: "plugin/manifest.json" } },
  ai: { out: "ai", files: ["index.json", "components.json", "tokens.dtcg.json", "guidelines.json"] },
  mcp: { folder: "mcp", serverName: "pewter" },
  targets: {
    web: {
      kind: "angular",
      folder: "web",
      index: "web/src/index.ts",
      definitions: "definitions/components.ts",
      package: { name: "pewter-web" },
      storybook: { static: "web/storybook-static", docs: "definitions/docs.ts" },
    },
  },
  site: {
    storybook: { target: "web", path: "storybook/" },
    buildDiagrams: { target: "web", ci: ".github/workflows/ci.yml", kinds: { designSystem: 1, product: 2, build: 3, people: 4, band: 5 } },
  },
  commands: {
    "build-plugin": "npm run build",
    "build-storybook": "npm run build-storybook",
    "tokens:css": "npm run tokens:css",
    site: "npm run site",
    "export:ai": "npm run export:ai",
    "mcp:build": "npm run mcp:build",
    package: "npm run package",
  },
  release: { placeholder: "Unreleased" },
} as unknown as FoundryConfig;

const FOUNDRY_SCRIPTS = { "tokens:css": "foundry tokens:css", site: "foundry site", "export:ai": "foundry export:ai", "mcp:build": "foundry mcp:build", package: "foundry package" };

/** The made-up design system's files, with `scripts` over the root package.json's. */
function pewter(scripts: Record<string, string> = {}) {
  const folder = tempFolder("foundry-build-diagrams-");
  writeFiles(folder.dir, {
    "package.json": JSON.stringify({ name: "pewter", version: "0.1.0", scripts: { ...FOUNDRY_SCRIPTS, ...scripts } }),
    "tokens.json": "{}",
    "foundry.config.json": "{}",
    "CHANGELOG.md": "# Changelog\n\n## [0.1.0] - Unreleased\n",
    "definitions/components.ts": "export const COMPONENTS = {};\n",
    "definitions/docs.ts": "export const DOCS = {};\n",
    "plugin/package.json": JSON.stringify({ scripts: { build: "esbuild src/main.ts --bundle --outfile=dist/code.js" } }),
    "plugin/src/main.ts": "",
    "web/package.json": JSON.stringify({ scripts: { "build-storybook": "storybook build" } }),
    "web/src/index.ts": "",
    ".github/workflows/ci.yml": WORKFLOW,
  });
  return folder;
}

/** A page with both figures, as a design system's How it's built would have them. */
const page = (figures: ReturnType<typeof buildDiagrams>): ArticlePage => ({ title: "How it's built", sections: [{ heading: "In detail", blocks: [figures.buildOne, figures.buildTwo] }] });

test("the facts: every build with the line that runs it, CI in words, nothing released yet, the sample product to come", () => {
  const ds = pewter();
  try {
    const { facts, names } = readBuildDiagramFacts({ root: ds.dir, config: CONFIG, configFile: "foundry.config.json" });
    assert.deepEqual(drawnNameProblems(names), []);
    assert.deepEqual(
      facts.builds.map((b) => [b.id, b.command, b.folder ?? "", b.inCi]),
      [
        ["plugin", "npm run build", "plugin", true],
        ["tokenCss", "npm run tokens:css", "", true],
        ["website", "npm run site", "", true],
        ["aiFiles", "npm run export:ai", "", false],
        ["mcpServer", "npm run mcp:build", "", true],
        ["package", "npm run package", "", true],
        ["storybook", "npm run build-storybook", "web", true],
      ],
    );
    assert.equal(facts.builds[0].program, "esbuild");
    assert.deepEqual(facts.ci, { when: "on every pull request, every push to main or ci, and on demand", checks: ["components", "storybook", "aiFiles", "mcpServer"] });
    assert.deepEqual(facts.specifications, { contents: "Component definitions, tokens, docs and guidelines, config", paths: ["definitions/", "tokens.json", "foundry.config.json"] });
    assert.equal(facts.figmaCode, "plugin/src/");
    assert.equal(facts.componentCode, "web/src/");
    assert.equal(facts.target, "Angular");
    assert.deepEqual(facts.machinery, ["variables", "components", "pages"]);
    assert.equal(facts.released, false);
    assert.deepEqual(facts.sampleProduct, { name: "Ledger", status: "coming" });
    // Every name drawn is listed with what shows it's there.
    assert.ok(names.some((n) => n.name === "npm run build" && n.evidence === 'plugin/package.json scripts["build"] = "esbuild src/main.ts --bundle --outfile=dist/code.js"'));
    assert.ok(names.some((n) => n.name === "pewter-web" && n.evidence === "targets.web.package.name"));
  } finally {
    ds.remove();
  }
});

test("the drawings: article figures in the config's kinds, with the CI band, the two reviews, and the sample product to come", () => {
  const ds = pewter();
  try {
    const figures = buildDiagrams({ root: ds.dir, config: CONFIG, configFile: "foundry.config.json" });
    for (const f of [figures.buildOne, figures.buildTwo]) assert.equal(f.kind, "figure");
    const one = figures.buildOne.kind === "figure" ? figures.buildOne : undefined!;
    const two = figures.buildTwo.kind === "figure" ? figures.buildTwo : undefined!;
    assert.deepEqual(drawingProblems(one.svg!), []);
    assert.deepEqual(drawingProblems(two.svg!), []);
    assert.deepEqual(articleProblems(page(figures), { kinds: [1, 2, 3, 4, 5] }), []);
    assert.match(one.svg!, />Run again in CI on every pull request, every push to main or ci, and on demand;</);
    assert.match(one.svg!, />the Angular components, Storybook, the files for AI tools and the MCP server are checked against Pewter's specifications\.</);
    assert.match(one.svg!, />CI bundles the plugin, but a person runs Build library in Figma; it checks the files for AI tools rather than rebuilding them\.</);
    assert.match(one.svg!, />Pewter, released: its seven elements</);
    // The dotted line between the two reviews, its label in three lines between two builds' arrows.
    assert.match(one.svg!, />the reviewers<\/text><text [^>]*>compare how<\/text><text [^>]*>they look</);
    // The run in a test copy, its note wrapped to the box.
    assert.match(one.svg!, />A person runs Build library in<\/text><text [^>]*>a test copy of the Figma file\.</);
    // The release band, in the people's outline (kind 4 here); the CI band in its own (5), each once with its key entry.
    assert.match(one.svg!, /<rect class="kind4-outline" x="0" y="\d+" width="920" height="70" rx="2" stroke-width="2"\/><text [^>]*>Merge, then release</);
    assert.match(one.svg!, />The change is merged into main\.</);
    assert.match(one.svg!, />At release, a person updates the library file in Figma the same way and publishes it; the other six elements are made from main\.</);
    assert.equal(one.svg!.split('class="kind5-outline"').length - 1, 2);
    assert.match(one.svg!, />Written, reviewed or released by people</);
    assert.match(one.svg!, />Run automatically by CI</);
    assert.doesNotMatch(one.svg!, /A step every build passes through/);
    assert.match(one.svg!, />esbuild, run by</);
    assert.match(one.svg!, />Pewter's own script:</);
    // Foundry's own commands dashed (five builds and the key), the other program on Foundry's setup dotted (Storybook,
    // the run in Figma, the key), the design system's own script solid.
    assert.equal(one.svg!.split('stroke-dasharray="6 4"').length - 1, 6);
    assert.equal(one.svg!.split('stroke-dasharray="1.5 3.5"').length - 1, 3);
    for (const kind of [1, 3, 4, 5]) assert.match(one.svg!, new RegExp(`class="kind${kind}-outline"`));
    assert.equal(one.caption, "Build 1 in detail: who writes what, the seven builds and what runs each one, the reviews, and the release. Nothing is released yet.");
    assert.match(one.alt, /^Build 1 in detail, top to bottom\./);
    for (const words of [
      "Then a band across the drawing, outlined as run automatically by CI: Run again in CI on every pull request, every push to main or ci, and on demand; the Angular components, Storybook, the files for AI tools and the MCP server are checked against Pewter's specifications. CI bundles the plugin,",
      "A person runs Build library in a test copy of the Figma file.",
      "joined by a dotted line marked the reviewers compare how they look:",
      "Then a second band, outlined as done by people: Merge, then release. The change is merged into main. At release, a person updates the library file in Figma the same way and publishes it; the other six elements are made from main.",
      "Key: Pewter; written, reviewed or released by people; run automatically by CI; a dashed outline,",
    ]) assert.ok(one.alt.includes(words), `the text alternative says "${words}"`);
    assert.match(two.svg!, />Ledger, Pewter's sample product: coming</);
    assert.match(two.svg!, /<rect class="muted" [^>]*fill-opacity="0\.12"\/>/);
    assert.match(two.svg!, />Still to come</);
    assert.match(two.svg!, />The files for AI tools, the pewter MCP server, pewter-web, the Figma library</);
    assert.equal(two.caption, "Build 2 in detail: what a product's screen is built with, where its review sends what it finds, and who accepts it. Ledger, Pewter's sample product, is still to come.");
  } finally {
    ds.remove();
  }
});

test("the CI band says only what CI checks; without a workflow there is no band, and no key entry for one", () => {
  const ds = pewter();
  const root = ds.dir;
  const drawn = (workflow: string | null) => {
    if (workflow !== null) writeFiles(root, { ".github/workflows/ci.yml": workflow });
    const config = workflow === null ? { ...CONFIG, site: { ...CONFIG.site, buildDiagrams: { ...CONFIG.site!.buildDiagrams!, ci: undefined } } } : CONFIG;
    const { buildOne, facts } = buildDiagrams({ root, config: config as FoundryConfig, configFile: "foundry.config.json" });
    if (buildOne.kind !== "figure") throw new Error("not a figure");
    return { svg: buildOne.svg!, alt: buildOne.alt, checks: facts.ci?.checks };
  };
  const without = (...checks: string[]) => WORKFLOW.split("\n").filter((l) => !checks.some((c) => l.includes(c))).join("\n");
  try {
    const two = drawn(without("check:parity", "check:docs"));
    assert.deepEqual(two.checks, ["aiFiles", "mcpServer"]);
    assert.match(two.svg, />the files for AI tools and the MCP server are checked against Pewter's specifications\.</);
    const one = drawn(without("check:parity", "check:docs", "check:ai"));
    assert.match(one.svg, />the MCP server is checked against Pewter's specifications\.</);
    const none = drawn(without("check:", "mcp:test"));
    assert.deepEqual(none.checks, []);
    assert.match(none.svg, />Run again in CI on every pull request, every push to main or ci, and on demand</);
    assert.doesNotMatch(none.svg + none.alt, /checked against/);
    const noCi = drawn(null);
    assert.doesNotMatch(noCi.svg, /Run again in CI|Run automatically by CI|kind5-outline/);
    assert.match(noCi.svg, />Merge, then release</);
    assert.match(noCi.alt, /Then a band, outlined as done by people: Merge, then release\./);
    assert.doesNotMatch(noCi.alt, /by CI/);
  } finally {
    ds.remove();
  }
});

test("the names check: a command whose script isn't there, or doesn't run Foundry's command, stops the build", () => {
  const wrong = pewter();
  const notFoundry = pewter({ site: "vite build" });
  try {
    const config = { ...CONFIG, commands: { ...CONFIG.commands, "tokens:css": "npm run tokens-css" } } as FoundryConfig;
    assert.throws(() => buildDiagrams({ root: wrong.dir, config, configFile: "foundry.config.json" }), {
      message: `build diagrams: a name the drawings show isn't there: "npm run tokens-css" (Build 1: Token CSS): package.json has no script "tokens-css"`,
    });
    assert.throws(() => buildDiagrams({ root: notFoundry.dir, config: CONFIG, configFile: "foundry.config.json" }), {
      message: `build diagrams: a name the drawings show isn't there: "npm run site" (Build 1: Website): package.json's script "site" runs "vite build", not Foundry's site: the drawing says Foundry's own command runs it`,
    });
    const noPlugin = { ...CONFIG, commands: { ...CONFIG.commands, "build-plugin": undefined } } as unknown as FoundryConfig;
    assert.throws(() => readBuildDiagramFacts({ root: wrong.dir, config: noPlugin }), { message: `build diagrams: foundry.config.json needs commands["build-plugin"]: the line that runs the plugin's bundle (Build 1 names it)` });
    const sameKind = { ...CONFIG, site: { ...CONFIG.site, buildDiagrams: { target: "web", kinds: { designSystem: 1, product: 2, build: 3, people: 3, band: 5 } } } } as FoundryConfig;
    assert.throws(() => readBuildDiagramFacts({ root: wrong.dir, config: sameKind }), { message: "build diagrams: foundry.config.json needs a different kind for each of site.buildDiagrams.kinds: each mark is one kind" });
  } finally {
    wrong.remove();
    notFoundry.remove();
  }
});

test("CI in words, from the workflow's on: in each form, and its steps' commands with their folders", () => {
  assert.equal(ciWhen(readWorkflow("on: push\njobs: {}\n")), "on every push");
  assert.equal(ciWhen(readWorkflow("on: [push, workflow_dispatch]\n")), "on every push and on demand");
  assert.equal(ciWhen(readWorkflow("on:\n  workflow_dispatch:\n")), "on demand");
  assert.equal(
    ciWhen(readWorkflow('on:\n  push:\n    branches:\n      - main\n    tags: ["v*"]\n  schedule:\n    - cron: "0 0 * * 1"\n  pull_request:\n    branches: [main]\n')),
    "on every pull request to main, every push to main or of a tag v*, and on a schedule",
  );
  assert.throws(() => ciWhen(readWorkflow("on:\n  release:\n")), { message: "the workflow runs on release, which the CI band can't put in words (pull_request, push, schedule, workflow_dispatch)" });
  assert.deepEqual(readWorkflow(WORKFLOW).runs, [
    { line: "npm ci", folder: "" },
    { line: "npm run tokens:css", folder: "" },
    { line: "npm run check:ai", folder: "" },
    { line: "npm run mcp:build", folder: "" },
    { line: "npm run mcp:test", folder: "" },
    { line: "npm run build", folder: "plugin" },
    { line: "npm ci", folder: "web" },
    { line: "npm run check:parity", folder: "web" },
    { line: "npm run build-storybook", folder: "web" },
    { line: "npm run check:docs", folder: "web" },
    { line: "npm run package", folder: "" },
    { line: "npm run site", folder: "" },
  ]);
});

test("a note's lines: each unit on its own line, a unit too wide broken between words", () => {
  assert.deepEqual(wrapUnits(["npm run tokens:css"], 108, 11, 0.6), ["npm run", "tokens:css"]);
  assert.deepEqual(wrapUnits(["npm run site"], 108, 11, 0.6), ["npm run site"]);
  assert.deepEqual(wrapUnits(["Storybook, on", "Foundry's setup:", "npm run build-storybook", "in web/"], 108, 11, 0.6), ["Storybook, on", "Foundry's setup:", "npm run", "build-storybook", "in web/"]);
  assert.throws(() => wrapUnits(["a-package-name-far-too-long-for-it:"], 108, 11, 0.6), { message: `build diagrams: "a-package-name-far-too-long-for-it:" is too wide for its box (108 wide)` });
});

test("Tinplate's diagrams: six builds (no Storybook, so one review), Foundry's commands run directly, its CI band, released", () => {
  const { root, config } = loadConfig();
  const figures = buildDiagrams({ root, config });
  assert.deepEqual(drawnNameProblems(figures.names), []);
  assert.deepEqual(
    figures.facts.builds.map((b) => [b.id, b.command, b.folder ?? ""]),
    [
      ["plugin", "npm run build", "plugin"],
      ["tokenCss", "foundry tokens:css", ""],
      ["website", "foundry site", ""],
      ["aiFiles", "foundry export:ai", ""],
      ["mcpServer", "foundry mcp:build", ""],
      ["package", "foundry package", ""],
    ],
  );
  assert.deepEqual(figures.facts.ci, { when: "on every pull request, every push to main, and on demand", checks: ["components", "aiFiles", "mcpServer"] });
  assert.equal(figures.facts.released, true);
  assert.equal(figures.facts.sampleProduct, undefined);
  const one = figures.buildOne.kind === "figure" ? figures.buildOne : undefined!;
  assert.match(one.svg!, />the React components, the files for AI tools and the MCP server are checked against Tinplate's specifications\.</);
  assert.doesNotMatch(one.svg!, />the reviewers</);
  assert.match(one.svg!, />At release, a person updates the library file in Figma the same way and publishes it; the other five elements are made from main\.</);
  assert.match(one.svg!, />Tinplate, released: its six elements</);
  assert.equal(one.caption, "Build 1 in detail: who writes what, the six builds and what runs each one, the review, and the release.");
  const html = articleHtml(page(figures));
  assert.match(html, /<svg role="img" aria-label="Build 1 in detail, top to bottom\./);
  // The drawing is the same each time it's drawn.
  assert.equal(buildOneDrawing(figures.facts), one.svg);
});
