// How it's built's two detailed diagrams, from a design system's config (opt-in: `site.buildDiagrams`). Reads the facts
// the drawings show (site/render/build-diagrams.ts draws them) and checks every name they show: each command against
// the package.json of the folder it runs in (and, for Foundry's own builds, that the script runs Foundry's command),
// each file and folder on disk, the rest against the config. A page module calls buildDiagrams(ctx) and puts the two
// figures in its article; a name that isn't there stops the page's build with the name, where it's drawn, and why.
//
// What config gives each part: designSystem.name and .sampleProduct; the specifications from the target's definitions,
// tokens.file and the config file; the Figma drawing code's folder from the plugin's (checks.plugin.manifest), the
// components' from the target's index; the target (site.buildDiagrams.target), its package's name; mcp.serverName; the
// library command (figma.plugin.commands, command "library"); each build's command from `commands` (a Foundry command's
// line, else "foundry <command>"; "build-plugin" and "build-storybook" are required for those two builds); the CI
// band from the workflow's `on:` and its steps: the builds it runs, and the checks it runs against the specifications
// (site.buildDiagrams.ci; without it, no band); the release caption from
// the changelog and its placeholder (release.changelog, release.placeholder); the five marks from
// site.buildDiagrams.kinds.

import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import type { FoundryConfig } from "../config/types";
import {
  BUILD_ORDER, CHECKED_IN_CI, FOUNDRY_COMMAND, buildOneFigure, buildTwoFigure, listWords, type BuildDiagramFacts, type BuildFact, type BuildId,
  type CheckedInCi,
} from "./render/build-diagrams";
import type { ArticleBlock } from "../format/article";

/** One name a drawing shows: where it's drawn, whether it's there, and what says so. */
export interface DrawnName {
  name: string;
  where: string;
  ok: boolean;
  evidence: string;
}

/**
 * What the check reads: the design system's root, its config, and the config file's name (the one Foundry was given,
 * FOUNDRY_CONFIG, unless it says otherwise). A page module passes its SiteContext.
 */
export interface DesignSystemFiles {
  root: string;
  config: FoundryConfig;
  configFile?: string;
}

const folderOf = (path: string) => {
  const d = dirname(path).replace(/\\/g, "/");
  return d === "." ? "" : d;
};
const asFolder = (path: string) => (path ? `${path.replace(/\/+$/, "")}/` : "");

/** A workflow's `on:` and its steps' run lines, read without a YAML library (the forms GitHub's own examples use). */
export interface Workflow {
  /** Each event, with the branches and tags it names (push, pull_request). */
  events: { event: string; branches: string[]; tags: string[] }[];
  /** Every command a step runs (each line of a block), with the step's working-directory ("" at the root). */
  runs: { line: string; folder: string }[];
}

const indent = (line: string) => line.length - line.trimStart().length;
const unquote = (s: string) => s.trim().replace(/^["']|["']$/g, "");
const flowList = (s: string) => s.trim().replace(/^\[|\]$/g, "").split(",").map(unquote).filter(Boolean);

export function readWorkflow(textIn: string): Workflow {
  const text = textIn.replace(/\r\n/g, "\n");
  const rows = text.split("\n").map((l) => l.replace(/\s+#.*$/, "")).filter((l) => l.trim() && !l.trim().startsWith("#"));
  const events: Workflow["events"] = [];
  const at = rows.findIndex((l) => /^(on|"on"|'on'):/.test(l));
  if (at < 0) throw new Error("the workflow has no on: at its top level");
  const inline = rows[at].replace(/^[^:]+:/, "").trim();
  if (inline) {
    for (const event of inline.startsWith("[") ? flowList(inline) : [unquote(inline)]) events.push({ event, branches: [], tags: [] });
  } else {
    let i = at + 1;
    const base = rows[i] ? indent(rows[i]) : 0;
    for (; i < rows.length && indent(rows[i]) >= base && base > 0; i++) {
      if (indent(rows[i]) !== base) continue;
      const event = rows[i].trim().replace(/:.*$/, "");
      const entry = { event, branches: [] as string[], tags: [] as string[] };
      for (let j = i + 1; j < rows.length && indent(rows[j]) > base; j++) {
        const m = /^(branches|tags):\s*(.*)$/.exec(rows[j].trim());
        if (!m) continue;
        const list = m[2] ? flowList(m[2]) : [];
        for (let k = j + 1; !m[2] && k < rows.length && indent(rows[k]) > indent(rows[j]) && rows[k].trim().startsWith("- "); k++) list.push(unquote(rows[k].trim().slice(2)));
        entry[m[1] as "branches" | "tags"].push(...list);
      }
      events.push(entry);
    }
  }
  // The steps: each "- " item under a steps: key, its run (a line, or a block's lines) and working-directory.
  const runs: Workflow["runs"] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!/^\s*steps:\s*$/.test(lines[i])) continue;
    const stepsIndent = indent(lines[i]);
    let step: { folder: string; lines: string[] } | null = null;
    let itemIndent = -1;
    const flush = () => { if (step) for (const line of step.lines) runs.push({ line, folder: step.folder }); };
    for (i = i + 1; i < lines.length; i++) {
      const raw = lines[i];
      if (!raw.trim()) continue;
      if (indent(raw) <= stepsIndent) { i--; break; }
      const t = raw.trim();
      if (t.startsWith("- ") && (itemIndent < 0 || indent(raw) === itemIndent)) {
        flush();
        itemIndent = indent(raw);
        step = { folder: "", lines: [] };
      }
      const body = t.startsWith("- ") && indent(raw) === itemIndent ? t.slice(2) : t;
      const wd = /^working-directory:\s*(.+)$/.exec(body);
      if (wd && step) step.folder = unquote(wd[1]).replace(/^\.\/?/, "").replace(/\/+$/, "");
      const run = /^run:\s*(.*)$/.exec(body);
      if (run && step) {
        if (/^[|>][-+]?$/.test(run[1].trim())) {
          const runIndent = indent(raw) + (t.startsWith("- ") ? 2 : 0);
          for (let k = i + 1; k < lines.length && (!lines[k].trim() || indent(lines[k]) > runIndent); k++) if (lines[k].trim()) step.lines.push(lines[k].trim());
        } else step.lines.push(unquote(run[1]));
      }
    }
    flush();
  }
  return { events, runs };
}

/** When a workflow runs, in words: "on every pull request, every push to main or ci, and on demand". */
export function ciWhen(workflow: Workflow): string {
  const order = ["pull_request", "push", "schedule", "workflow_dispatch"];
  const unknown = workflow.events.filter((e) => !order.includes(e.event)).map((e) => e.event);
  if (unknown.length) throw new Error(`the workflow runs on ${unknown.join(", ")}, which the CI band can't put in words (pull_request, push, schedule, workflow_dispatch)`);
  const items: string[] = [];
  for (const event of order) {
    const e = workflow.events.find((x) => x.event === event);
    if (!e) continue;
    const branches = e.branches.length ? ` to ${listWords(e.branches, { or: true })}` : "";
    if (event === "pull_request") items.push(`every pull request${branches}`);
    if (event === "push") {
      const tags = e.tags.length ? `of a tag ${listWords(e.tags, { or: true })}` : "";
      items.push(`every push${e.branches.length && tags ? `${branches} or ${tags}` : tags ? ` ${tags}` : branches}`);
    }
    if (event === "schedule") items.push("on a schedule");
    if (event === "workflow_dispatch") items.push("on demand");
  }
  if (!items.length) throw new Error("the workflow's on: names no event");
  const words = listWords(items, { oxford: true });
  return items[0].startsWith("on ") ? words : `on ${words}`;
}

const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const isDir = (path: string) => existsSync(path) && statSync(path).isDirectory();

/** A Foundry command as a package.json script runs it: "foundry <command>", through npx, or Foundry's bin by its path. */
const runsFoundry = (body: string, command: string) =>
  new RegExp(`^(?:npx\\s+)?(?:foundry|node\\s+\\S*bin/foundry\\.mjs)\\s+${command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`).test(body.trim());
/** Any Foundry command. */
const runsAnyFoundry = (body: string) => /^(?:npx\s+)?(?:foundry|node\s+\S*bin\/foundry\.mjs)\s/.test(body.trim());

/**
 * The facts the two drawings show, and every name in them with whether it's there. Throws on a config the drawings
 * can't be made from (a part they need that it lacks), naming what's missing.
 */
export function readBuildDiagramFacts({ root, config, configFile = basename(process.env.FOUNDRY_CONFIG || "foundry.config.json") }: DesignSystemFiles): {
  facts: BuildDiagramFacts;
  names: DrawnName[];
} {
  const entry = config.site?.buildDiagrams;
  if (!entry) throw new Error("foundry.config.json has no site.buildDiagrams: the build diagrams are opt-in");
  const need = (ok: unknown, what: string) => { if (!ok) throw new Error(`build diagrams: foundry.config.json needs ${what}`); };
  const target = config.targets?.[entry.target];
  need(target, `targets.${entry.target} (site.buildDiagrams.target)`);
  need(target!.package, `targets.${entry.target}.package: Build 1 draws the package`);
  need(target!.definitions, `targets.${entry.target}.definitions: the specifications`);
  need(target!.index, `targets.${entry.target}.index: where Engineering writes the components`);
  need(config.figma?.plugin, "figma.plugin: Build 1 draws the plugin");
  const library = config.figma?.plugin?.commands?.find((c) => c.command === "library");
  need(library, 'a figma.plugin.commands entry with command "library": the run in Figma');
  need(config.checks?.plugin?.manifest, "checks.plugin.manifest: the plugin's folder");
  need(config.ai, "ai: Build 1 draws the files for AI tools");
  need(config.mcp, "mcp: Build 1 draws the MCP server");
  const kinds = entry.kinds;
  const numbers = Object.values(kinds);
  need(new Set(numbers).size === numbers.length, "a different kind for each of site.buildDiagrams.kinds: each mark is one kind");

  const names: DrawnName[] = [];
  const name = (n: string, where: string, ok: boolean, evidence: string) => names.push({ name: n, where, ok, evidence });
  const onDisk = (path: string, where: string) => {
    const full = resolve(root, path);
    name(path, where, path.endsWith("/") ? isDir(full) : existsSync(full) && !isDir(full), path.endsWith("/") ? "a folder on disk" : "a file on disk");
  };
  const scriptsOf = (folder: string) => {
    const file = resolve(root, folder, "package.json");
    return existsSync(file) ? ((readJson(file).scripts ?? {}) as Record<string, string>) : undefined;
  };

  // The specifications.
  const definitions = asFolder(folderOf(target!.definitions!));
  const specPaths = [definitions, config.tokens.file, configFile];
  for (const p of specPaths) onDisk(p, "Build 1: the specifications");
  const docs = Boolean(target!.storybook?.docs && existsSync(resolve(root, target!.storybook.docs)));
  const guidelines = config.ai!.files.includes("guidelines.json");
  const contents = `Component definitions, tokens${docs && guidelines ? ", docs and guidelines" : docs ? ", docs" : guidelines ? ", guidelines" : ""}, config`;

  // The writers' folders.
  const pluginFolder = folderOf(config.checks!.plugin!.manifest);
  const figmaCode = asFolder(`${pluginFolder ? `${pluginFolder}/` : ""}src`);
  onDisk(figmaCode, "Build 1: Design writes the Figma drawing code");
  const componentCode = asFolder(folderOf(target!.index!));
  onDisk(componentCode, "Build 1: Engineering writes the components");

  // Each build, and the line that runs it.
  const storybook = config.site?.storybook?.target === entry.target;
  const builds: BuildFact[] = [];
  for (const id of BUILD_ORDER) {
    if (id === "storybook" && !storybook) continue;
    const title = { plugin: "Bundle the plugin", tokenCss: "Token CSS", website: "Website", aiFiles: "Files for AI tools", mcpServer: "The MCP server", package: "Package", storybook: "Storybook" }[id];
    const where = `Build 1: ${title}`;
    const foundry = FOUNDRY_COMMAND[id];
    const step = id === "plugin" ? "build-plugin" : id === "storybook" ? "build-storybook" : foundry!;
    const line = config.commands?.[step] ?? (foundry ? `foundry ${foundry}` : undefined);
    need(line, `commands["${step}"]: the line that runs ${id === "plugin" ? "the plugin's bundle" : "the Storybook build"} (Build 1 names it)`);
    const folder = id === "plugin" ? pluginFolder : id === "storybook" ? target!.folder.replace(/\/+$/, "") : "";
    if (folder) onDisk(`${folder}/`, where);
    const fact: BuildFact = { id, command: line!, folder: folder || undefined };
    const npmRun = /^npm run (\S+)$/.exec(line!);
    const direct = /^foundry (\S+)$/.exec(line!);
    const packageJson = `${folder ? `${folder}/` : ""}package.json`;
    if (npmRun) {
      const scripts = scriptsOf(folder);
      const body = scripts?.[npmRun[1]];
      if (!scripts) name(line!, where, false, `${packageJson} isn't there`);
      else if (body === undefined) name(line!, where, false, `${packageJson} has no script "${npmRun[1]}"`);
      else if (foundry && !runsFoundry(body, foundry)) name(line!, where, false, `${packageJson}'s script "${npmRun[1]}" runs "${body}", not Foundry's ${foundry}: the drawing says Foundry's own command runs it`);
      else if (!foundry && runsAnyFoundry(body)) name(line!, where, false, `${packageJson}'s script "${npmRun[1]}" runs Foundry ("${body}"): the drawing says another program runs it`);
      else {
        name(line!, where, true, `${packageJson} scripts["${npmRun[1]}"] = "${body}"`);
        if (id === "plugin") fact.program = basename(body.trim().split(/\s+/)[0]).replace(/\.(c?m?js|cmd|exe)$/, "");
      }
    } else if (direct && foundry && direct[1] === foundry) {
      name(line!, where, true, `Foundry's own command ${foundry}, run directly (commands has no "${step}")`);
    } else {
      name(line!, where, false, `isn't "npm run <script>"${foundry ? ` or "foundry ${foundry}"` : ""}, the forms the check can follow`);
    }
    if (id === "storybook") name("Foundry's setup", where, Boolean(target!.storybook), `targets.${entry.target}.storybook${target!.storybook ? "" : " isn't there"}`);
    builds.push(fact);
  }

  // The names the config gives.
  const pkg = target!.package!.name;
  name(pkg, "Build 1: Package; Build 2: released", true, `targets.${entry.target}.package.name`);
  name(config.mcp!.serverName, "Build 1 and Build 2: the MCP server", true, "mcp.serverName");
  name(library!.name, "Build 1: the run in Figma and the release band", true, 'figma.plugin.commands (command "library")');
  name(config.designSystem.name, "Build 1 and Build 2", true, "designSystem.name");
  const sample = config.designSystem.sampleProduct;
  if (sample && sample.status !== "absent") name(sample.name!, "Build 2: the product screen", true, "designSystem.sampleProduct.name");

  // CI.
  let ci: BuildDiagramFacts["ci"];
  if (entry.ci) {
    const file = resolve(root, entry.ci);
    onDisk(entry.ci, "Build 1: the CI band");
    if (existsSync(file)) {
      const workflow = readWorkflow(readFileSync(file, "utf8"));
      for (const b of builds) {
        const foundry = FOUNDRY_COMMAND[b.id];
        b.inCi = workflow.runs.some(
          (r) => r.folder === (b.folder ?? "") && (r.line === b.command || r.line.startsWith(`${b.command} `) || (foundry !== undefined && runsFoundry(r.line, foundry))),
        );
      }
      const runsCheck = (check: string) => workflow.runs.some((r) => r.line.split(/\s+/).includes(check));
      const checks = (Object.keys(CHECKED_IN_CI) as CheckedInCi[]).filter((c) => (c !== "storybook" || storybook) && runsCheck(CHECKED_IN_CI[c]));
      ci = { when: ciWhen(workflow), checks };
    }
  }

  // The release.
  const changelog = config.release?.changelog ?? "CHANGELOG.md";
  const placeholder = config.release?.placeholder ?? "RELEASE-DATE";
  const changelogFile = resolve(root, changelog);
  let released = false;
  if (!existsSync(changelogFile)) name(changelog, "Build 1's caption (released or not)", false, "isn't there");
  else {
    const headings = readFileSync(changelogFile, "utf8").split(/\r?\n/).filter((l) => /^##\s.*\d+\.\d+\.\d+/.test(l));
    released = headings.some((h) => !h.includes(placeholder));
  }

  const machinery = ["variables", ...(config.tokens.typography ? ["text styles"] : []), "components", ...(config.figma?.pages?.length ? ["pages"] : [])];
  const facts: BuildDiagramFacts = {
    name: config.designSystem.name,
    id: config.designSystem.id,
    specifications: { contents, paths: specPaths },
    figmaCode,
    componentCode,
    target: { react: "React", angular: "Angular" }[target!.kind] ?? target!.kind,
    packageName: pkg,
    mcpServer: config.mcp!.serverName,
    libraryCommand: library!.name,
    machinery,
    builds,
    ci,
    released,
    sampleProduct: sample && sample.status !== "absent" ? { name: sample.name!, status: sample.status } : undefined,
    kinds,
  };
  return { facts, names };
}

/** The lines for the names that aren't there, one each. */
export const drawnNameProblems = (names: DrawnName[]) => names.filter((n) => !n.ok).map((n) => `"${n.name}" (${n.where}): ${n.evidence}`);

/**
 * How it's built's diagrams 2 and 3, for a page module: Build 1 and Build 2 in detail, each an article figure. Stops on
 * the first name a drawing shows that isn't there (and says how many more).
 */
export function buildDiagrams(ds: DesignSystemFiles): { buildOne: ArticleBlock; buildTwo: ArticleBlock; facts: BuildDiagramFacts; names: DrawnName[] } {
  const { facts, names } = readBuildDiagramFacts(ds);
  const problems = drawnNameProblems(names);
  if (problems.length) throw new Error(`build diagrams: a name the drawings show isn't there: ${problems[0]}${problems.length > 1 ? ` (and ${problems.length - 1} more)` : ""}`);
  return { buildOne: buildOneFigure(facts), buildTwo: buildTwoFigure(facts), facts, names };
}
