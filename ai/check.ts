// Checks the machine-readable export in ai/. Exits 1 if:
//   • a committed file differs from what the sources give now (run `foundry export:ai`, or the line `commands`
//     gives for it, and commit the result);
//   • a published component has no entry, or its entry is incomplete (description, use / don't use, at least
//     one related link, for each code target (ai.codeTargets) a component its source file and the target's package
//     export (React: a function or constant; Angular: a class), a Storybook
//     Docs page). When the design system has icons, the single Icon entry covers them and must list every one;
//     without icons there is no Icon entry;
//   • a related link points to a section, pattern, or component the export doesn't contain.
//   • llms.txt, as the site build would write it from ai/index.json, doesn't link every file in ai/, links a
//     repository document that doesn't exist, has a relative link, lacks its title and summary, or doesn't
//     name every tool of the MCP server (../mcp/src/tool-names.ts).
// The Storybook Docs pages are checked against the target's built Storybook (storybook.static) when it exists.
//
// Usage: foundry check:ai   (build the target's Storybook first to include the Docs page check)

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { commandLine, loadConfig } from "../config/load.mjs";
import type { FoundryConfig } from "../config/types";
import { TOOL_NAMES } from "../mcp/src/tool-names";
import { CONTENT, FILES, PACKAGES, buildExport } from "./export";
import { llmsLinks, renderLlmsTxt } from "./llms.mjs";

// Paths from the design system's root and the config: the export folder, the code target's folder, its index, and
// its Storybook build. The definitions come from the content module (ai.content).
const loaded = loadConfig();
const root: string = loaded.root;
const config = loaded.config as FoundryConfig;
const target = config.targets![config.ai!.codeTargets![0]];
const dir = resolve(root, config.ai!.out);
const { components: COMPONENTS, icons: ICONS = {}, storybookDocsId } = CONTENT.sources;
const problems: string[] = [];

// 1. The committed files are what the sources give.
const fresh = buildExport();
let matching = 0;
for (const file of FILES) {
  const path = join(dir, file);
  if (!existsSync(path)) problems.push(`ai/${file} is missing: run ${commandLine(config, "export:ai")}`);
  else if (readFileSync(path, "utf8") !== fresh[file]) problems.push(`ai/${file} is out of date: run ${commandLine(config, "export:ai")} and commit the result`);
  else matching++;
}

// 2. Every published component has a complete entry.
const data = JSON.parse(fresh["components.json"]);
const guidelines = JSON.parse(fresh["guidelines.json"]);
const targets = {
  guideline: new Set<string>(guidelines.sections.map((s: { id: string }) => s.id)),
  pattern: new Set<string>(guidelines.patterns.map((p: { id: string }) => p.id)),
  component: new Set<string>(data.components.map((c: { id: string }) => c.id)),
};
// The target's built Storybook, if it has one (storybook.static).
const indexPath = target.storybook?.static ? join(resolve(root, target.storybook.static), "index.json") : null;
const docsPages = indexPath && existsSync(indexPath)
  ? new Set(Object.values(JSON.parse(readFileSync(indexPath, "utf8")).entries as Record<string, { id: string; type: string }>).filter((e) => e.type === "docs").map((e) => e.id))
  : null;

// Each code target's block (ai.codeTargets, each under its kind): the names its package exports (its index, e.g.
// src/index.ts), so a component the export names can be imported; how its source exports a component; its package.
const codeTargets = config.ai!.codeTargets!.map((id) => {
  const t = config.targets![id];
  return {
    kind: t.kind,
    index: t.index!,
    packageName: PACKAGES[id],
    // A React component is a function or a constant; an Angular component is a class.
    label: t.kind === "angular" ? "Angular" : "React",
    exports: (name: string) => new RegExp(t.kind === "angular" ? `export (?:default )?(?:abstract )?class ${name}\\b` : `export (function|const) ${name}\\b`),
    packageExports: new Set(
      [...readFileSync(resolve(root, t.index!), "utf8").matchAll(/export \{([^}]*)\}/g)].flatMap(([, names]) => names.split(",").map((n) => n.trim().replace(/^type /, "")))
    ),
  };
});
const byName = new Map<string, any>(data.components.map((c: { name: string }) => [c.name, c]));
const entryProblems = (label: string, entry: any, docsName: string) => {
  for (const field of ["description", "details", "useWhen", "dontUseWhen", "storybook"]) {
    if (!String(entry[field] ?? "").trim()) problems.push(`${label}: no ${field}`);
  }
  if (!entry.related?.length) problems.push(`${label}: no related guideline or pattern`);
  for (const link of entry.related ?? []) {
    if (link.type === "link") continue;
    if (!targets[link.type as keyof typeof targets]?.has(link.id)) problems.push(`${label}: related ${link.type} "${link.name}" isn't in the export`);
  }
  for (const code of codeTargets) {
    const block = entry[code.kind];
    const source = resolve(root, block?.source ?? "");
    if (!block?.component || !existsSync(source)) problems.push(`${label}: no ${code.label} component or source file`);
    else if (!code.exports(block.component).test(readFileSync(source, "utf8"))) {
      problems.push(`${label}: ${block.source} doesn't export ${block.component}`);
    }
    if (block?.component && !code.packageExports.has(block.component)) problems.push(`${label}: ${block.component} isn't exported from ${code.index}, so the package doesn't have it`);
    if (block?.component && block.import !== `import { ${block.component} } from "${code.packageName}";`) problems.push(`${label}: wrong import line`);
  }
  if (docsPages && !docsPages.has(storybookDocsId(docsName))) problems.push(`${label}: no Storybook Docs page "${storybookDocsId(docsName)}"`);
};
for (const name of Object.keys(COMPONENTS)) {
  const entry = byName.get(name);
  if (!entry) problems.push(`${name}: no entry in ai/components.json`);
  else entryProblems(name, entry, name);
}
// The shared Icon entry, when the design system has icons; its Docs page is the target's storybook.iconDocs. Without
// icons there is no entry (the comparison with the sources above covers that).
const iconCount = Object.keys(ICONS).length;
if (iconCount) {
  entryProblems("Icon/*", data.icons, target.storybook!.iconDocs!);
  const listed = new Set<string>(data.icons.names);
  for (const icon of Object.keys(ICONS)) if (!listed.has(`Icon/${icon}`)) problems.push(`Icon/${icon}: not listed in the Icon entry`);
}

// 3. llms.txt, rendered from the index exactly as the site build does.
const index = JSON.parse(fresh["index.json"]);
const llms = renderLlmsTxt(index);
const links = llmsLinks(llms);
const [title, , summary] = llms.split("\n");
if (title !== `# ${index.name}` || !summary.startsWith("> ")) problems.push("llms.txt: must start with the name as a heading, then the summary as a quote");
for (const file of FILES) {
  if (!links.some((link) => link.url === `${index.links.export}${file}`)) problems.push(`llms.txt: no link to ai/${file}`);
}
for (const tool of TOOL_NAMES) if (!llms.includes(tool)) problems.push(`llms.txt: doesn't name the MCP server's ${tool} tool`);
const raw = CONTENT.urls.raw;
for (const link of links) {
  if (!/^https:\/\//.test(link.url)) problems.push(`llms.txt: "${link.title}" isn't an absolute https link`);
  else if (link.url.startsWith(raw) && !existsSync(resolve(root, link.url.slice(raw.length)))) {
    problems.push(`llms.txt: "${link.title}" links ${link.url.slice(raw.length)}, which isn't in the repository`);
  }
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
const published = Object.keys(COMPONENTS).length + iconCount;
console.log(
  `ai/: ${matching} of ${FILES.length} files match the sources; ${published} published components covered ` +
    `(${Object.keys(COMPONENTS).length} entries${iconCount ? ` and the Icon entry for ${iconCount} icons` : ", no icons"}); llms.txt links ` +
    `${links.length} addresses — ${problems.length} problem(s).` +
    (docsPages ? "" : ` Storybook Docs pages not checked: storybook-static/ is missing (run ${commandLine(config, "build-storybook", "storybook build")}).`)
);
process.exit(problems.length ? 1 : 0);
