// Documentation link check: every published component has the Storybook Docs page its Figma documentation
// link would open when the documentation links point to Storybook. Where they point, and the address they point
// into, are read in this order:
//   1. foundry.config.json, targets.<id>.storybook of the target that has a Storybook: `docsTarget` ("figma" or
//      "storybook") and `docsUrl` (the name of the address constant in addresses.module the links point into);
//   2. otherwise the documentation registry (storybook.docs): its exports DOCS_TARGET and STORYBOOK_URL.
// Each of the two is read on its own: a config can set docsTarget and leave the address to the registry. When both
// the config and the registry give docsTarget, they must agree. The page ids come from the registry
// (storybookDocsId); the components are the target's definitions; the icons share one page (storybook.iconDocs).
// Exits 1 if a page is missing. Then, when an entry of the registry's docFor has `annotations`, their shape without
// Figma (plugin/core/plan.ts annotationProblems: counts, notes of at most 120 characters, a summary of at most two
// sentences, settings naming real properties, side markers), one more line; a problem exits 1 too. Likewise, when an
// entry has a `definition` (the Definition card's words), plan.ts definitionProblems: every note names a real variant
// value or property, no empty line, every value and property shown exactly once.
//
// Usage: foundry check:docs   (needs the built Storybook: run the target's Storybook build first)

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ComponentDef } from "../../format/components";
import type { ComponentAnnotations, DocDefinition } from "../../format/docs";
import { annotationProblems, definitionProblems } from "../../plugin/core/plan";
import { storybookTarget } from "../target.mjs";
import { commandLine } from "../../config/load.mjs";

const found = storybookTarget();
if (!found) {
  console.error("foundry.config.json has no target with a Storybook (targets.<id>.storybook): there is no Storybook to check.");
  process.exit(1);
}
const { config, target, path, fromFolder } = found;
const importFrom = async (file: string) => import(pathToFileURL(path(file)).href);
const COMPONENTS: Record<string, ComponentDef> = (await importFrom(target.definitions)).COMPONENTS;
const { DOCS_TARGET, STORYBOOK_URL, storybookDocsId, docFor } = (await importFrom(target.storybook.docs)) as {
  DOCS_TARGET?: string;
  STORYBOOK_URL?: string;
  storybookDocsId: (name: string) => string;
  docFor?: (name: string) => { annotations?: ComponentAnnotations; definition?: DocDefinition } | undefined;
};
const own = target.storybook as { docsTarget?: string; docsUrl?: string };
// Where the links point: the config's docsTarget, else the registry's DOCS_TARGET.
const docsTarget = own.docsTarget ?? DOCS_TARGET;
const targetFrom = own.docsTarget !== undefined ? "docsTarget" : "DOCS_TARGET";
if (docsTarget !== "figma" && docsTarget !== "storybook") {
  console.error(
    docsTarget === undefined
      ? `Where do the documentation links point? Set targets.${found.id}.storybook.docsTarget in foundry.config.json ("figma" or "storybook"), or export DOCS_TARGET from ${target.storybook.docs}.`
      : `${targetFrom} is "${docsTarget}" (${targetFrom === "docsTarget" ? "foundry.config.json" : target.storybook.docs}): it must be "figma" or "storybook".`
  );
  process.exit(1);
}
// The address they point into: the constant the config's docsUrl names, else the registry's STORYBOOK_URL.
let storybookUrl = "";
if (docsTarget === "storybook") {
  if (own.docsUrl !== undefined) {
    if (!config.addresses?.module) {
      console.error(`foundry.config.json has targets.${found.id}.storybook.docsUrl but no addresses.module to read it from.`);
      process.exit(1);
    }
    storybookUrl = (await importFrom(config.addresses.module))[own.docsUrl];
    if (typeof storybookUrl !== "string" || !storybookUrl) {
      console.error(`${config.addresses.module} exports no address named ${own.docsUrl} (targets.${found.id}.storybook.docsUrl).`);
      process.exit(1);
    }
  } else {
    if (typeof STORYBOOK_URL !== "string" || !STORYBOOK_URL) {
      console.error(`The documentation links point to Storybook, but there is no address: set targets.${found.id}.storybook.docsUrl in foundry.config.json, or export STORYBOOK_URL from ${target.storybook.docs}.`);
      process.exit(1);
    }
    storybookUrl = STORYBOOK_URL;
  }
}

const index = join(path(target.storybook.static), "index.json");
if (!existsSync(index)) {
  console.error(`${fromFolder(target.storybook.static)}/ is missing. Run \`${commandLine(config, "build-storybook", "storybook build")}\` first.`);
  process.exit(1);
}
const pages = new Set(Object.values(JSON.parse(readFileSync(index, "utf8")).entries as Record<string, { id: string; type: string }>).filter((entry) => entry.type === "docs").map((entry) => entry.id));
// Every defined component, plus the icons, which share one page (when the design system has icons).
const names = [...Object.keys(COMPONENTS), ...(target.storybook.iconDocs ? [target.storybook.iconDocs] : [])];
const missing = names.filter((name) => !pages.has(storybookDocsId(name)));
for (const name of missing) console.error(`  ✗ ${name}: no Storybook Docs page "${storybookDocsId(name)}"`);
// The registry decides where the links point when the plugin builds; when the config says too, they must agree.
const disagree = own.docsTarget !== undefined && DOCS_TARGET !== undefined && DOCS_TARGET !== own.docsTarget;
if (disagree) console.error(`  ✗ ${target.storybook.docs} has DOCS_TARGET "${DOCS_TARGET}", foundry.config.json has docsTarget "${own.docsTarget}"`);
// Annotations (an entry's optional `annotations`): their shape, without Figma. Said only when an entry has them.
const withAnnotations = docFor ? Object.keys(COMPONENTS).filter((name) => docFor(name)?.annotations) : [];
const annotationFaults = withAnnotations.flatMap((name) => annotationProblems(name, docFor!(name)!.annotations!, COMPONENTS[name]));
for (const problem of annotationFaults) console.error(`  ✗ ${problem}`);
// Definitions (an entry's optional `definition`): the same, said only when an entry has one.
const withDefinition = docFor ? Object.keys(COMPONENTS).filter((name) => docFor(name)?.definition) : [];
const definitionFaults = withDefinition.flatMap((name) => definitionProblems(name, docFor!(name)!.definition, COMPONENTS[name]));
for (const problem of definitionFaults) console.error(`  ✗ ${problem}`);
console.log(
  `${names.length - missing.length} of ${names.length} documentation targets have a Storybook Docs page — ${missing.length} missing. ` +
    `Links point to ${docsTarget === "storybook" ? storybookUrl : `the Figma file (${targetFrom} is "figma")`}.`
);
if (withAnnotations.length) {
  console.log(`${withAnnotations.length} component(s) with annotations (${withAnnotations.join(", ")}): counts, notes, summary and settings checked — ${annotationFaults.length} problem(s).`);
}
if (withDefinition.length) {
  console.log(`${withDefinition.length} component(s) with a definition (${withDefinition.join(", ")}): notes, lines and coverage checked — ${definitionFaults.length} problem(s).`);
}
process.exit(missing.length || disagree || annotationFaults.length || definitionFaults.length ? 1 : 0);
