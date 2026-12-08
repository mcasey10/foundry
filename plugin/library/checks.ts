// Library checks, run at the end of "Build library". Failures are logged as warnings starting with
// LIBRARY_CHECK_FAILED, and the run notification shows "library checks: N FAILED".
//   • Every published component has a registry entry, a one-sentence description, and a documentation link.
//   • Every registry entry matches a published component (no stale entries).
//   • Every published component matches its definition in the definitions table: the same variant
//     properties and values, and the same properties with the same types and defaults.
//   • Every published variable (a collection with `published` in the config) has a description.
//   • Every variable of an unpublished collection is hidden from publishing.
//   • Link text in the library uses its text style and is underlined, and the design system's own component checks
//     pass (its rows, from runPlugin; a row may be async, to read a main component with getMainComponentAsync).
//   • Problems the build noted while drawing (plugin/core/problems.ts: an unknown status, a long summary) are failures.
//   • With figma.testPage: no main component sits on the test page.
//   • With the annotated layout: every annotated component has its examples row and annotation block, its examples
//     exist, and every marker's layer path walks through the example (the failure names the step).
//   • With figma.codeSyntax.web: every published variable's Web code syntax is its CSS custom property, and no
//     unpublished variable has one (core/codeSyntax.ts).
//   • With pre.11's opt-in layouts, each one's own check (pre11Checks.ts); side markers are walked with the markers.

import { isOneSentence, targetLabel } from "../../format/docs";
import { codeSyntaxProblems, webCodeSyntax } from "../core/codeSyntax";
import { codeSyntaxConfig } from "../core/variables";
import { publishedComponents } from "./docLinks";
import type { Kit } from "../core/helpers";
import { warn } from "../core/log";
import { setup, logPrefix } from "../core/setup";
import { walkPath, type TreeNode } from "../core/plan";
import { notedProblems } from "../core/problems";
import { exampleIn } from "./pages/annotations";
import { pre11Checks } from "./pre11Checks";

export const LIBRARY_CHECK_FAILED = "Library check failed";

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * Differences between a built component and its definition in the definitions table: variant properties
 * and their values, the variant count, and each property's name, type, and default (instance-swap defaults are
 * node IDs in Figma and icon names in the definition, so only their presence is compared).
 */
function definitionProblems(comp: ComponentNode | ComponentSetNode): string[] {
  const { definitions, icons } = setup();
  // Icons have no properties; their glyphs are the design system's icon table.
  if (icons.prefix && comp.name.startsWith(icons.prefix)) return [];
  const { components: COMPONENTS, variantCount } = definitions;
  const def = COMPONENTS[comp.name];
  if (!def) return [`${comp.name} has no entry in ${definitions.file ?? "the definitions table"}`];
  const problems: string[] = [];
  const built = comp.componentPropertyDefinitions;
  const builtName = (key: string) => key.split("#")[0];
  const variantKeys = Object.keys(built).filter((k) => built[k].type === "VARIANT");
  if (!sameSet(variantKeys.map(builtName), Object.keys(def.variants))) {
    problems.push(`${comp.name}: variant properties are [${variantKeys.map(builtName).join(", ")}], defined as [${Object.keys(def.variants).join(", ")}]`);
  }
  for (const key of variantKeys) {
    const values = def.variants[builtName(key)];
    const options = built[key].variantOptions ?? [];
    if (values && !sameSet(options, values)) {
      problems.push(`${comp.name} / ${builtName(key)}: values are [${options.join(", ")}], defined as [${values.join(", ")}]`);
    }
  }
  const count = comp.type === "COMPONENT_SET" ? comp.children.length : 1;
  if (count !== variantCount(def)) problems.push(`${comp.name}: ${count} variants built, ${variantCount(def)} defined`);

  const otherKeys = Object.keys(built).filter((k) => built[k].type !== "VARIANT");
  if (!sameSet(otherKeys.map(builtName), def.properties.map((p) => p.name))) {
    problems.push(`${comp.name}: properties are [${otherKeys.map(builtName).join(", ")}], defined as [${def.properties.map((p) => p.name).join(", ")}]`);
  }
  for (const key of otherKeys) {
    const prop = def.properties.find((p) => p.name === builtName(key));
    if (!prop) continue;
    if (built[key].type !== prop.type) problems.push(`${comp.name} / ${prop.name}: type is ${built[key].type}, defined as ${prop.type}`);
    else if ((prop.type === "TEXT" || prop.type === "BOOLEAN") && built[key].defaultValue !== prop.default) {
      problems.push(`${comp.name} / ${prop.name}: default is ${JSON.stringify(built[key].defaultValue)}, defined as ${JSON.stringify(prop.default)}`);
    }
  }
  return problems;
}

/**
 * Link text with the wrong text style or no underline, one message per layer (the design system's link text rows).
 * The underline is part of the style, so a link is never marked by color alone.
 */
function linkProblems(kit: Kit, components: (ComponentNode | ComponentSetNode)[]): string[] {
  const problems: string[] = [];
  for (const { component, layer, style } of setup().checks.linkText) {
    const comp = components.find((c) => c.name === component);
    if (!comp) continue;
    const variants = comp.type === "COMPONENT_SET" ? (comp.children as ComponentNode[]) : [comp];
    for (const variant of variants) {
      const where = comp.type === "COMPONENT_SET" ? `${component} / ${variant.name}` : component;
      const text = variant.findOne((n) => n.type === "TEXT" && n.name === layer) as TextNode | null;
      if (!text) {
        problems.push(`${where}: link text "${layer}" not found`);
        continue;
      }
      const expected = style(variant.name);
      if (text.textStyleId !== kit.styles.get(expected)?.id) problems.push(`${where}: "${layer}" doesn't use the ${expected} text style`);
      if (text.textDecoration !== "UNDERLINE") problems.push(`${where}: "${layer}" isn't underlined; a link is never marked by color alone`);
    }
  }
  return problems;
}

/**
 * Every annotation block's layers (annotated layout): for each entry with annotations, its examples row exists, every
 * example it names is in it, and every marker path reaches a visible layer of the placed example (the step where a
 * path stops, otherwise). Returns the problems and how many blocks were checked.
 */
function annotationLayerProblems(componentPages: PageNode[]): { problems: string[]; blocks: number } {
  const { docs, definitions } = setup();
  const problems: string[] = [];
  let blocks = 0;
  for (const name of Object.keys(definitions.components)) {
    const a = docs.docFor(name)?.annotations;
    if (!a) continue;
    blocks++;
    let row: FrameNode | undefined;
    for (const page of componentPages) {
      row = page.findOne((n) => n.type === "FRAME" && n.name === `Examples/${name}`) as FrameNode | undefined;
      if (row) break;
    }
    if (!row) {
      problems.push(`${name} has annotations but no examples row ("Examples/${name}")`);
      continue;
    }
    if (!componentPages.some((page) => page.findOne((n) => n.type === "FRAME" && n.name === `Annotations/${name}`))) {
      problems.push(`${name} has annotations but no annotation block ("Annotations/${name}")`);
    }
    for (const [what, example] of [["example", a.example], ["do example", a.pair.do.example], ["don't example", a.pair.dont.example]] as const) {
      if (!exampleIn(row, example)) problems.push(`${name}: the ${what} "${example}" isn't in its examples row`);
    }
    const example = exampleIn(row, a.example);
    if (!example) continue;
    for (const [i, m] of a.markers.entries()) {
      const walk = walkPath(example as unknown as TreeNode, m.path);
      if (!walk.ok) problems.push(`${name}: marker ${i + 1} [${m.path.join(" › ") || "the example itself"}] on "${a.example}": ${walk.reason}`);
    }
    // Side markers (pre.11), numbered after the top markers.
    for (const [i, m] of (a.sideMarkers ?? []).entries()) {
      const walk = walkPath(example as unknown as TreeNode, m.path);
      if (!walk.ok) problems.push(`${name}: side marker ${a.markers.length + i + 1} [${m.path.join(" › ")}] on "${a.example}": ${walk.reason}`);
    }
  }
  return { problems, blocks };
}

/**
 * The library checks; without component pages (no components yet), the components part checks none. With a test page,
 * it must hold no main component; under the annotated layout, every annotation block's layers are checked; problems
 * noted while drawing (a header card's status, say) are reported here too. A design system's check row may be async
 * (it reads instances' main components where it walks them).
 */
export async function checkLibrary(kit: Kit, componentPages: PageNode[], testPage?: PageNode, options: { idsBefore?: Map<string, string> } = {}) {
  const { docs, definitions, tokenModel, checks, figma: config } = setup();
  const { docFor, components: COMPONENT_DOCS } = docs;
  const COMPONENTS = definitions.components;
  const failures: string[] = [...notedProblems()];
  const components: (ComponentNode | ComponentSetNode)[] = [];
  for (const page of componentPages) components.push(...publishedComponents(page));
  for (const comp of components) {
    const entry = docFor(comp.name);
    if (!entry) {
      failures.push(`${comp.name} has no entry in ${docs.file ?? "the documentation registry"}`);
      continue;
    }
    if (!comp.description.trim()) failures.push(`${comp.name} has no description`);
    else if (!isOneSentence(comp.description)) failures.push(`${comp.name}: the description isn't exactly one sentence`);
    if (!comp.documentationLinks.length) {
      failures.push(`${comp.name} has no documentation link (target ${targetLabel(entry.docs)} not found)`);
    }
  }
  const names = new Set(components.map((c) => c.name));
  for (const name of Object.keys(COMPONENT_DOCS)) {
    if (!names.has(name)) failures.push(`${docs.file ?? "the documentation registry"} has an entry for ${name}, but no published component has that name`);
  }
  for (const comp of components) failures.push(...definitionProblems(comp));
  failures.push(...linkProblems(kit, components));
  for (const name of Object.keys(COMPONENTS)) {
    if (!names.has(name)) failures.push(`${definitions.file ?? "the definitions table"} defines ${name}, but no published component has that name`);
  }

  const unpublished = tokenModel.collections.filter((c) => !c.published).map((c) => c.name);
  let hidden = 0;
  let published = 0;
  for (const [key, variable] of kit.vars) {
    const collection = key.slice(0, key.indexOf("/"));
    if (unpublished.includes(collection)) {
      hidden++;
      if (!variable.hiddenFromPublishing) failures.push(`${collection}/${variable.name} isn't hidden from publishing`);
    } else {
      published++;
      if (!variable.description.trim()) failures.push(`${key} has no description (add it to "$descriptions" in ${tokenModel.file})`);
    }
  }

  for (const row of checks.components) {
    const comp = components.find((c) => c.name === row.component);
    if (comp) failures.push(...(await row.problems(comp)));
  }

  // Opt-in parts, each named in the console line only when its key is set.
  const extra: string[] = [];
  if (testPage) {
    const mains = testPage.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] }).filter((n) => n.type === "COMPONENT_SET" || n.parent?.type !== "COMPONENT_SET");
    for (const m of mains) failures.push(`${testPage.name} holds the main component ${m.name}; the test page holds instances only`);
    extra.push(`test page ${testPage.name} (no main components)`);
  }
  if (config.componentPages?.layout === "annotated") {
    const { problems, blocks } = annotationLayerProblems(componentPages);
    failures.push(...problems);
    extra.push(`${blocks} annotation block(s) (markers, examples)`);
  }
  const syntax = codeSyntaxConfig();
  if (syntax) {
    const variables = [...kit.vars].map(([key, variable]) => {
      const collection = tokenModel.collections.find((c) => c.name === key.slice(0, key.indexOf("/")));
      const isPublished = !!collection?.published;
      const expected = isPublished && collection ? webCodeSyntax(syntax, collection.group, variable.name) : undefined;
      return { key, published: isPublished, web: variable.codeSyntax.WEB, expected };
    });
    failures.push(...codeSyntaxProblems(variables));
    extra.push(`${variables.length} variables' Web code syntax (CSS custom property)`);
  }
  // pre.11's opt-in layouts, each checked only when its switch is on (pre11Checks.ts).
  const pre11 = await pre11Checks(componentPages, options.idsBefore);
  failures.push(...pre11.problems);
  extra.push(...pre11.extra);

  for (const f of failures) warn(`${LIBRARY_CHECK_FAILED} — ${f}`);
  console.log(
    `${logPrefix()} Library checks — ${components.length} published components (description, one sentence, documentation link), ` +
      `${Object.keys(COMPONENT_DOCS).length} registry entries, ${Object.keys(COMPONENTS).length} definitions matched, ` +
      `${published} published variables (description), ` +
      `${hidden} ${unpublished.join(", ")} hidden` +
      `${extra.length ? `, ${extra.join(", ")}` : ""}: ` +
      `${failures.length ? `${failures.length} failed` : "pass"}`
  );
}
