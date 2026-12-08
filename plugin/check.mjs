// Plugin check: the design system's Figma plugin agrees with its config. The manifest (checks.plugin.manifest) stays
// a committed file, so this checks it against figma.plugin: its name, its id, and its menu commands (name and command,
// in order), and, when the documentation links point into the Figma file, that the manifest sets
// enablePrivatePluginApi: Figma gives the file's key (figma.fileKey) only to such a plugin, and a link into the file
// can't be made without it. Where the links point is read as check:docs reads it: the docsTarget of the target that
// has a Storybook, else its documentation registry's DOCS_TARGET. Then the parts of the config the plugin reads at
// run time:
//   • figma.pages has no repeats; redrawnPages and componentsPage are among them;
//   • with figma.componentPages (components on a page per category) or figma.testPage, the page plan
//     (core/plan.ts planComponentPages) from the definitions table's names: the two component keys exclusive, every
//     component page a library page that isn't redrawn, every component with a category that has a page, every page
//     with a component; the test page the last library page, not redrawn;
//   • with figma.codeSyntax.web, every published collection's token group has a CSS name (core/codeSyntax.ts): a
//     css.groups entry, listed in css.rootOrder;
//   • every example's command is a menu command, and its page isn't a library page;
//   • figma.pinModes names collections that have that mode;
//   • pre.11's opt-in layouts agree (core/plan.ts pre11ConfigProblems): sections, cards, the two-column annotation block and
//     variant labels need the annotated component pages; guidance in sections needs the sections; page groups list
//     figma.pages exactly, in order;
//   • every role a switched-on layout draws with is defined in `roles` (core/plan.ts layoutRoleProblems; text-style
//     roles only when the design system has text styles), so a missing one is named here, not by a stopped build;
//   • each collection that aliases others: no name is in two of them (an alias resolves to the one holding it),
//     and every alias in the token file resolves.
// Not run by the build; run it after changing the manifest or the config's figma part.
//
// Usage: foundry check:plugin

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig } from "../config/load.mjs";
import { planComponentPages, pre11ConfigProblems, layoutRoleProblems, pageOrder } from "./core/plan.ts";
import { codeSyntaxPlanProblems } from "./core/codeSyntax.ts";

const { root, config } = loadConfig();
const problems = [];
const figma = config.figma ?? {};
const plugin = figma.plugin;
const manifestPath = config.checks?.plugin?.manifest;

if (!plugin) problems.push("figma.plugin is missing");
if (!manifestPath) problems.push("checks.plugin.manifest is missing");
let commands = 0;
let manifest;
if (plugin && manifestPath) {
  manifest = JSON.parse(readFileSync(join(root, manifestPath), "utf8"));
  if (manifest.name !== plugin.name) problems.push(`${manifestPath}: name is "${manifest.name}", figma.plugin.name is "${plugin.name}"`);
  if (manifest.id !== plugin.id) problems.push(`${manifestPath}: id is "${manifest.id}", figma.plugin.id is "${plugin.id}"`);
  const menu = (manifest.menu ?? []).map((m) => `${m.name} → ${m.command}`);
  const expected = (plugin.commands ?? []).map((m) => `${m.name} → ${m.command}`);
  commands = menu.length;
  if (JSON.stringify(menu) !== JSON.stringify(expected)) {
    problems.push(`${manifestPath}: menu is [${menu.join(", ")}], figma.plugin.commands is [${expected.join(", ")}]`);
  }
}

// Documentation links into the Figma file need the file's key.
const withStorybook = Object.values(config.targets ?? {}).find((target) => target.storybook);
let docsTarget = withStorybook?.storybook.docsTarget;
const docsFrom = docsTarget !== undefined ? "docsTarget in foundry.config.json" : `DOCS_TARGET in ${withStorybook?.storybook.docs}`;
if (docsTarget === undefined && withStorybook?.storybook.docs) {
  docsTarget = (await import(pathToFileURL(join(root, withStorybook.storybook.docs)).href)).DOCS_TARGET;
}
if (manifest && docsTarget === "figma" && manifest.enablePrivatePluginApi !== true) {
  problems.push(
    `${manifestPath}: documentation links point into the Figma file (${docsFrom} is "figma"), so the manifest needs ` +
      `"enablePrivatePluginApi": true; without it the plugin can't read the file's key to make them`
  );
}

const pages = figma.pages ?? [];
for (const [i, name] of pages.entries()) if (pages.indexOf(name) !== i) problems.push(`figma.pages lists "${name}" twice`);
for (const name of figma.redrawnPages ?? []) if (!pages.includes(name)) problems.push(`figma.redrawnPages: "${name}" isn't in figma.pages`);
if (figma.componentsPage && !pages.includes(figma.componentsPage)) problems.push(`figma.componentsPage "${figma.componentsPage}" isn't in figma.pages`);
let planned = "";
if (figma.componentPages || figma.testPage !== undefined) {
  const withDefinitions = Object.values(config.targets ?? {}).find((target) => target.definitions);
  if (figma.componentPages && !withDefinitions) problems.push("figma.componentPages needs a definitions table (targets.<id>.definitions) to read the components' categories from");
  else {
    const names = withDefinitions ? Object.keys((await import(pathToFileURL(join(root, withDefinitions.definitions)).href)).COMPONENTS) : [];
    const plan = planComponentPages(names, figma);
    problems.push(...plan.problems);
    if (figma.componentPages) planned = `, ${Object.keys(plan.pageOf).length} components on ${plan.pages.length} component pages`;
    if (figma.testPage !== undefined) planned += `, test page "${figma.testPage}"`;
  }
}

const pre11 = pre11ConfigProblems(figma);
problems.push(...pre11);
problems.push(...layoutRoleProblems(figma, config.roles ?? {}, !!config.tokens.typography));
const switches = ["componentSections", "guidanceColumn", "annotationLayout", "stackSetsWiderThan", "variantLabels", "pageGroups", "guidance"].filter((k) => figma[k] !== undefined);
if (switches.length) planned += `, pre.11 layouts: ${switches.join(", ")}`;
if (figma.pageGroups) {
  const { order, labels } = pageOrder(figma.pageGroups, pages);
  planned += ` (${order.length} places: ${order.filter((p) => p === "---").length} dividers, ${labels.length} label pages)`;
}

if (figma.codeSyntax?.web) {
  const published = config.tokens.collections.filter((c) => c.published);
  problems.push(...codeSyntaxPlanProblems({ prefix: config.tokens.prefix, rootOrder: config.css.rootOrder, groups: config.css.groups }, config.tokens.collections));
  planned += `, Web code syntax for ${published.length} published collection(s)`;
}

const menuCommands = (plugin?.commands ?? []).map((c) => c.command);
for (const example of figma.examples ?? []) {
  if (!menuCommands.includes(example.command)) problems.push(`figma.examples "${example.id}": command "${example.command}" isn't a menu command`);
  if (pages.includes(example.page)) problems.push(`figma.examples "${example.id}": its page "${example.page}" is a library page`);
}

const collections = config.tokens.collections;
const tokens = JSON.parse(readFileSync(join(root, config.tokens.file), "utf8"));
const names = (c) =>
  c.shape === "flat"
    ? Object.keys(tokens[c.group]).filter((k) => !k.startsWith("$"))
    : Object.entries(tokens[c.group]).flatMap(([ramp, steps]) => Object.keys(steps).map((step) => `${ramp}/${step}`));
const modesOf = (c) => (c.modes === "$modes" ? tokens[c.group].$modes : c.modes);
for (const [group, mode] of Object.entries(figma.pinModes ?? {})) {
  const c = collections.find((x) => x.group === group);
  if (!c) problems.push(`figma.pinModes: no collection for group "${group}"`);
  else if (!modesOf(c).includes(mode)) problems.push(`figma.pinModes: ${c.name} has no mode "${mode}"`);
}
let aliases = 0;
for (const c of collections.filter((x) => x.aliases?.length)) {
  const targets = c.aliases.map((g) => collections.find((x) => x.group === g));
  const holders = new Map();
  for (const t of targets) for (const n of names(t)) holders.set(n, [...(holders.get(n) ?? []), t.name]);
  for (const [n, in2] of holders) if (in2.length > 1) problems.push(`${c.name} aliases ${in2.join(" and ")}, which both have "${n}"`);
  for (const n of names(c)) {
    const values = tokens[c.group][n];
    for (const v of typeof values === "object" && values !== null ? Object.values(values) : [values]) {
      const m = typeof v === "string" ? /^\{(.+)\}$/.exec(v) : null;
      if (!m) continue;
      aliases++;
      if (!holders.has(m[1])) problems.push(`${c.name}/${n}: alias {${m[1]}} isn't in ${targets.map((t) => t.name).join(" or ")}`);
    }
  }
}

for (const p of problems) console.error(`  ✗ ${p}`);
console.log(
  `${manifestPath ?? "manifest"}: name, id and ${commands} menu command(s) checked against figma.plugin; ${pages.length} pages${planned}, ` +
    `${(figma.examples ?? []).length} example(s), ${Object.keys(figma.pinModes ?? {}).length} pinned modes, ${aliases} aliases — ${problems.length} problem(s).`
);
process.exit(problems.length ? 1 : 0);
