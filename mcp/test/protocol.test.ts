// Foundry's framework tests for the MCP server, on Quill, a made-up design system kept in synthetic/ (two components,
// one icon, two collections, one section, one pattern), so they never depend on a real design system. The aliases
// point at synthetic/ (`foundry mcp:test` sets them). Through the protocol and by direct call:
// the eight tools and how they present themselves; every tool answers; every accepted form of a name; errors a
// client can act on; search's suggested calls. Last, the tools on Quill without its icons (no-icons.ts, in its own
// process): no Icon entry, no icons' category, no icon in any reply; and on Quill with Angular blocks (angular-block.ts,
// in its own process, mcp.codeBlock "angular"): the summaries name the class under "angular", and search reads the
// inputs, models and outputs.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import PROFILE from "@foundry-mcp/profile";
import { COMPONENTS, ICONS, INDEX, META, PATTERNS, SECTIONS, type CodeBlock } from "../src/data";
import { INSTRUCTIONS, VERSION_LINE, createServer } from "../src/server";
import { TOOL_NAMES } from "../src/tool-names";
import { aliasEnv } from "../aliases.mjs";
import { CATEGORIES, COLLECTIONS, TOOLS, getComponent, getGuideline, getPattern, getToken, getTokens, listComponents, listGuidelines, search, type Result } from "../src/tools";

const text = (result: any): string => result.content[0].text;
const data = (result: Result): any => {
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.data;
};
const error = (result: Result) => {
  assert.ok(!result.ok, "expected an error");
  return result;
};

async function connected() {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const server = createServer();
  const client = new Client({ name: "test", version: "0.0.0" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return { client, close: () => Promise.all([client.close(), server.close()]) };
}

/** Each tool's arguments, and which are required. */
const REQUIRED: Record<string, string[] | undefined> = { get_component: ["name"], get_token: ["name"], get_guideline: ["section"], get_pattern: ["name"], search: ["query"] };

test("the eight tools register in TOOL_NAMES order, read-only, with the profile's wording and an object schema", async () => {
  assert.deepEqual(TOOLS.map((t) => t.name), [...TOOL_NAMES]);
  assert.equal(TOOLS.length, 8);
  const { client, close } = await connected();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name), [...TOOL_NAMES]);
  // The modes as the server knows them: from its own overview of the collections.
  const modes = new Map<string, string[]>(data(getTokens()).collections.map((c: any) => [c.name, c.modes ?? []]));
  const wording = PROFILE.tools({ categories: CATEGORIES, collections: COLLECTIONS, modesOf: (c) => modes.get(c) ?? [], sections: SECTIONS, patterns: PATTERNS, iconCount: ICONS!.names.length, searchLimit: 10 });
  for (const tool of tools) {
    assert.equal(tool.inputSchema.type, "object", tool.name);
    assert.equal(tool.annotations?.readOnlyHint, true, tool.name);
    assert.equal(tool.annotations?.openWorldHint, false, tool.name);
    assert.equal(tool.title, wording[tool.name].title, tool.name);
    assert.ok(tool.description && tool.description.length > 80, tool.name);
    assert.deepEqual(tool.inputSchema.required, REQUIRED[tool.name], tool.name);
    for (const [arg, schema] of Object.entries(tool.inputSchema.properties ?? {})) {
      assert.equal((schema as { description?: string }).description, wording[tool.name].args?.[arg], `${tool.name}.${arg}`);
    }
  }
  await close();
});

test("a client gets the profile's instructions, the server name from the config, and the export's version", async () => {
  const { client, close } = await connected();
  assert.equal(client.getInstructions(), INSTRUCTIONS);
  assert.equal(INSTRUCTIONS, PROFILE.instructions(INDEX, META).join("\n"));
  assert.equal(client.getServerVersion()?.name, "quill");
  assert.equal(client.getServerVersion()?.version, META.version);
  assert.equal(VERSION_LINE, `${PROFILE.versionLabel} ${META.version} · export ${META.exportVersion}, released ${META.released} · data ${META.hash}`);
  await close();
});

test("a client can call every tool", async () => {
  const { client, close } = await connected();
  const call = async (name: string, args: Record<string, string> = {}) => {
    const result: any = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, `${name}: ${text(result)}`);
    return JSON.parse(text(result));
  };
  assert.equal((await call("list_components")).count, 2);
  assert.equal((await call("list_components", { category: "Actions" })).count, 1);
  assert.equal((await call("get_component", { name: "PushButton" })).name, "Actions/Push button");
  assert.equal((await call("get_component", { name: "Icon/Star" })).requested.icon, "star");
  assert.equal((await call("get_tokens")).collections.length, 2);
  assert.equal((await call("get_tokens", { collection: "color", mode: "Dark" })).mode, "Dark");
  assert.equal((await call("get_token", { name: "--ql-gap-4" })).value, "4px");
  assert.equal((await call("list_guidelines")).patterns.length, 1);
  assert.equal((await call("get_guideline", { section: "Spacing rules" })).rules.length, 1);
  assert.equal((await call("get_pattern", { name: "Simple form" })).steps.length, 2);
  assert.ok((await call("search", { query: "push button" })).results.length > 0);
  await close();
});

test("unknown names and missing arguments come back as tool errors a client can act on", async () => {
  const { client, close } = await connected();
  const unknown: any = await client.callTool({ name: "get_component", arguments: { name: "PushButon" } });
  assert.equal(unknown.isError, true);
  assert.match(text(unknown), /^No component named "PushButon"\. Closest matches: Actions\/Push button \(PushButton\)\./);
  const missing: any = await client.callTool({ name: "get_component", arguments: {} });
  assert.equal(missing.isError, true, "a missing required argument is an error");
  await close();
});

test("list_components: the full list carries the package; a category in any letter case; the icons' category; an unknown one", () => {
  const all = data(listComponents());
  assert.equal(all.count, COMPONENTS.length);
  assert.deepEqual(all.package, INDEX.package);
  for (const c of all.components) assert.ok(c.name && c.react && c.description && c.category);
  assert.deepEqual(CATEGORIES, ["Actions", "Lists", "Icon"], "alphabetical after the profile's first, the icons' category last");
  let total = 0;
  for (const category of CATEGORIES.slice(0, -1)) {
    const result = data(listComponents(category.toUpperCase()));
    assert.equal(result.package, undefined);
    assert.ok(result.components.every((c: any) => c.category === category));
    total += result.count;
  }
  assert.equal(total, COMPONENTS.length);
  assert.equal(data(listComponents("icons")).icons.names.length, ICONS!.names.length);
  const bad = error(listComponents("Widgets"));
  assert.match(bad.error, /No category named "Widgets"\. Categories: Actions, Lists, Icon\./);
});

test("get_component accepts every component's Figma name, React name and id, and every icon's forms", () => {
  for (const c of COMPONENTS) {
    for (const form of [c.name, (c.react as CodeBlock).component, c.id, c.name.toUpperCase(), c.name.toLowerCase(), c.name.replace("/", " / ")]) {
      assert.equal(data(getComponent(form)).name, c.name, form);
    }
  }
  for (const form of ["Icon/star", "Icon/Star", "icon/star", "ICON/STAR", "star"]) {
    const icon = data(getComponent(form));
    assert.equal(icon.name, "Icon/*", form);
    assert.deepEqual(icon.requested, { icon: "star", figmaName: "Icon/star", react: PROFILE.messages.iconSnippet!("star") });
  }
  for (const form of ["Icon", "icons", "Icon/*"]) assert.equal(data(getComponent(form)).requested, undefined, form);
});

test("get_component's closest matches: a typo, at most five, none for nothing like it, and an unknown icon", () => {
  assert.deepEqual(error(getComponent("Item rw")).suggestions, ["Lists/Item row (ItemRow)"]);
  for (const name of ["Button", "Row", "Push", "List"]) assert.ok(error(getComponent(name)).suggestions.length <= 5, name);
  const nothing = error(getComponent("Xyzzy"));
  assert.deepEqual(nothing.suggestions, []);
  assert.equal(nothing.error, 'No component named "Xyzzy". Call list_components to see every component.');
  const icon = error(getComponent("Icon/stor"));
  assert.match(icon.error, /^No icon named "stor"\. Closest matches: Icon\/star\. /);
  assert.ok(icon.error.endsWith(PROFILE.messages.iconCount!(ICONS!.names.length)));
  assert.equal(error(getComponent("")).suggestions.length, 0);
});

test("get_tokens and get_token: the overview, a collection, one mode, a mode alone, every form of a name, and errors", () => {
  const overview = data(getTokens());
  assert.deepEqual(overview.collections.map((c: any) => c.name), COLLECTIONS);
  assert.deepEqual(overview.collections.find((c: any) => c.name === "color").modes, ["Light", "Dark"]);
  assert.equal(overview.collections.find((c: any) => c.name === "spacing").modes, undefined);
  assert.equal(overview.tokens, undefined);
  assert.deepEqual(data(getTokens("color")).tokens[0].value, { Light: "#FFFFFF", Dark: "#101010" });
  assert.equal(data(getTokens(undefined, "dark")).collection, "color", "a mode alone says which collection");
  for (const collection of COLLECTIONS) assert.ok(data(getTokens(collection)).count > 0, collection);
  assert.match(error(getTokens("colours")).error, /No token collection named "colours".*color/);
  assert.match(error(getTokens("color", "Sepia")).error, /No mode named "Sepia".*Light \(color\)/);
  assert.match(error(getTokens("spacing", "Dark")).error, /spacing collection has no Dark mode/);
  for (const form of ["surface/base", "--ql-color-surface-base", "color.surface.base", "color/surface/base", "Surface/Base"]) {
    const token = data(getToken(form));
    assert.equal(token.name, "surface/base", form);
    assert.deepEqual(token.modes.Dark, { value: "#101010" });
  }
  assert.ok(error(getToken("surface/bse")).suggestions[0].startsWith("surface/base"));
});

test("guidelines and patterns: every one by name or id, and a name of the other kind explained", () => {
  const all = data(listGuidelines());
  assert.equal(all.sections.length, SECTIONS.length);
  assert.equal(all.patterns.length, PATTERNS.length);
  for (const item of [...all.sections, ...all.patterns]) assert.ok(item.name && item.summary);
  for (const s of SECTIONS) for (const form of [s.name, s.id, s.name.toUpperCase()]) assert.equal(data(getGuideline(form)).name, s.name, form);
  for (const p of PATTERNS) for (const form of [p.name, p.id, p.name.toLowerCase()]) assert.equal(data(getPattern(form)).name, p.name, form);
  assert.match(error(getGuideline("Simple form")).error, /is a pattern.*get_pattern\("Simple form"\)/);
  assert.match(error(getPattern("Spacing rules")).error, /is a guideline section.*get_guideline\("Spacing rules"\)/);
  assert.deepEqual(error(getGuideline("Spacing rule")).suggestions, ["Spacing rules"]);
});

test("search: results with an excerpt and a tool to call, every suggested call works, nothing found, an empty query", () => {
  const byName = new Map(TOOLS.map((t) => [t.name, t]));
  for (const query of ["push", "gap", "form", "star", "row"]) {
    const result = data(search(query));
    assert.ok(result.results.length > 0 && result.results.length <= 10, query);
    for (const r of result.results) {
      assert.ok(r.excerpt && (TOOL_NAMES as readonly string[]).includes(r.tool) && r.arguments, query);
      assert.ok(byName.get(r.tool)!.run(r.arguments).ok, `${r.tool}(${JSON.stringify(r.arguments)})`);
    }
  }
  const types = new Set(["push", "gap", "form", "star", "spacing"].flatMap((q) => data(search(q)).results.map((r: any) => r.type)));
  for (const type of ["component", "icon", "guideline", "pattern", "token"]) assert.ok(types.has(type), type);
  const none = data(search("zzzqqq"));
  assert.equal(none.results.length, 0);
  assert.match(none.next, /list_components/);
  assert.equal(error(search(" ")).error, PROFILE.messages.searchEmpty);
});

test("a design system with no icons: no Icon entry, no icons' category, and no icon in any reply", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  // Quill's export without its Icon entry, in a temporary folder the data alias points at.
  const folder = mkdtempSync(join(tmpdir(), "foundry-no-icons-"));
  try {
    for (const file of readdirSync(join(here, "synthetic/data"))) copyFileSync(join(here, "synthetic/data", file), join(folder, file));
    const { icons, ...components } = JSON.parse(readFileSync(join(folder, "components.json"), "utf8"));
    assert.ok(icons, "Quill's own export has an Icon entry");
    writeFileSync(join(folder, "components.json"), JSON.stringify(components, null, 2) + "\n");
    const tsx = createRequire(import.meta.url).resolve("tsx/cli");
    const aliases = { data: folder, profile: join(here, "synthetic/profile-no-icons.ts"), config: join(here, "synthetic/config.json") };
    const run = spawnSync(process.execPath, [tsx, join(here, "no-icons.ts")], { env: aliasEnv(aliases), encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const answer = JSON.parse(run.stdout);
    assert.equal(answer.icons, null);
    assert.deepEqual(answer.iconNames, []);
    assert.deepEqual(answer.categories, ["Actions", "Lists"], "no icons' category");
    assert.deepEqual(answer.tools, [...TOOL_NAMES]);
    assert.ok(answer.list.ok && answer.list.data.count === 2 && !("icons" in answer.list.data), "the full list has no icons");
    assert.deepEqual(answer.list.data.categories, ["Actions", "Lists"]);
    assert.match(answer.listIcons.error, /^No category named "Icon"\. Categories: Actions, Lists\.$/);
    assert.equal(answer.icon.ok, false);
    assert.match(answer.icon.error, /^No component named "Icon"\./);
    assert.match(answer.star.error, /^No component named "Icon\/star"\./);
    assert.match(answer.bareStar.error, /^No component named "star"\./);
    assert.equal(answer.push.data.name, "Actions/Push button");
    assert.ok(answer.search.data.results.length > 0 && answer.search.data.results.every((r: { type: string }) => r.type !== "icon"), "search finds no icon");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

/** Quill's two components as an Angular design system's export would give them (the AI export's Angular block). */
const ANGULAR_BLOCKS: Record<string, object> = {
  "Actions/Push button": {
    component: "PushButton",
    selector: "ql-push-button",
    package: "quill-angular",
    import: 'import { PushButton } from "quill-angular";',
    source: "angular/src/push-button/push-button.ts",
    inputs: [{ name: "badgeText", figmaProperty: "Badge text", kind: "text" }],
    models: [],
    outputs: [{ name: "press", note: "Emitted on each activation." }],
    content: [],
    states: [],
    figmaOnly: [],
  },
  "Lists/Item row": {
    component: "ItemRow",
    selector: "tr[ql-item-row]",
    host: "tr",
    package: "quill-angular",
    import: 'import { ItemRow } from "quill-angular";',
    source: "angular/src/item-row/item-row.ts",
    inputs: [{ name: "title", figmaProperty: "Title", kind: "text" }],
    models: [{ name: "selected", figmaProperty: "State", kind: "state", stateValues: ["selected"], event: "selectedChange", eventNote: "The row was ticked or cleared." }],
    outputs: [],
    content: [{ name: "default", figmaProperty: null, note: "The row's cells." }],
    states: [],
    figmaOnly: [],
  },
};

test("a design system whose code block is Angular: the summaries name the class under its block's key, and search reads its members", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  // Quill's export with an Angular block in place of each React block, and no Icon entry, in a temporary folder.
  const folder = mkdtempSync(join(tmpdir(), "foundry-angular-block-"));
  try {
    for (const file of readdirSync(join(here, "synthetic/data"))) copyFileSync(join(here, "synthetic/data", file), join(folder, file));
    const { icons, ...components } = JSON.parse(readFileSync(join(folder, "components.json"), "utf8"));
    components.components = components.components.map(({ react, storybook, ...entry }: any) => ({ ...entry, angular: ANGULAR_BLOCKS[entry.name], storybook }));
    writeFileSync(join(folder, "components.json"), JSON.stringify(components, null, 2) + "\n");
    const tsx = createRequire(import.meta.url).resolve("tsx/cli");
    const aliases = { data: folder, profile: join(here, "synthetic/profile-angular.ts"), config: join(here, "synthetic/config-angular.json") };
    const run = spawnSync(process.execPath, [tsx, join(here, "angular-block.ts")], { env: aliasEnv(aliases), encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const answer = JSON.parse(run.stdout);
    assert.equal(answer.codeBlock, "angular");
    assert.equal(answer.icons, null);
    assert.deepEqual(answer.categories, ["Actions", "Lists"]);
    assert.deepEqual(answer.list.data.components.map((c: object) => Object.keys(c)), [["name", "angular", "category", "description"], ["name", "angular", "category", "description"]]);
    assert.deepEqual(answer.list.data.components.map((c: { angular: string }) => c.angular), ["PushButton", "ItemRow"]);
    assert.deepEqual(answer.listActions.data.components, [answer.list.data.components[0]]);
    assert.equal(answer.byClass.data.name, "Actions/Push button");
    assert.equal(answer.byClass.data.angular.selector, "ql-push-button");
    assert.equal(answer.byClass.data.react, undefined);
    assert.equal(answer.byName.data.angular.host, "tr");
    assert.deepEqual(answer.typo.suggestions, ["Actions/Push button (PushButton)"]);
    const found = (result: any) => result.data.results.filter((r: { type: string }) => r.type === "component").map((r: { name: string }) => r.name);
    assert.deepEqual(found(answer.searchInput), ["Actions/Push button"], "an input's name");
    assert.deepEqual(found(answer.searchOutput), ["Actions/Push button"], "an output's note");
    assert.deepEqual(found(answer.searchModel), ["Lists/Item row"], "a model's event note");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
