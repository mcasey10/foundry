// How it's built's two detailed diagrams, drawn from a design system's facts (site/build-diagrams.ts reads them from its
// config, package.json files and CI workflow, and checks every name they show): Build 1 in detail (the specifications;
// who writes the Figma drawing code and the code target's components; the builds, in the order of Foundry's overview,
// each outlined by who runs it and naming the command that runs it; when CI runs them again, and what it checks against
// the specifications; the run of the library command in a test copy of the Figma file, with Foundry's machinery inside
// it; the reviews, compared; merge, then release; the design system, released), and Build 2 in detail (the design system, released; the request, the design and the sample data from the
// product's people; an AI tool or a developer builds the screen; the review, with fixes as rework and gaps to the
// product's backlog or the design system's; the product screen, accepted, or still to come).
//
// Each is an article figure (format/article.ts) with its text alternative and caption. Every box has the same fill
// (panel) and one mark: the outline of its kind (the kindN-outline classes, from the config's roles.kindN, named for
// each mark in site.buildDiagrams.kinds), or, for something still to come, a muted fill and no outline. A build's
// outline is dashed for Foundry's own command, dotted for another program on Foundry's setup or machinery, and solid
// for another program run by the design system's own script. Text inside a box is in the ink color; each figure has
// its own key. Drawn 920 wide, top to bottom.

import type { ArticleBlock } from "../../format/article";

/** The builds, in the order of Foundry's overview. */
export const BUILD_ORDER = ["plugin", "tokenCss", "website", "aiFiles", "mcpServer", "package", "storybook"] as const;
export type BuildId = (typeof BUILD_ORDER)[number];

/**
 * Who runs a build, as Foundry's overview outlines it: `command`, one of Foundry's own commands (dashed); `machinery`,
 * another program running on Foundry's setup or machinery (dotted); `own`, another program, run by the design
 * system's own script (solid).
 */
export type BuildOutline = "command" | "machinery" | "own";
export const BUILD_OUTLINE: Record<BuildId, BuildOutline> = {
  plugin: "own",
  tokenCss: "command",
  website: "command",
  aiFiles: "command",
  mcpServer: "command",
  package: "command",
  storybook: "machinery",
};
/** The Foundry command each of Foundry's own builds is. */
export const FOUNDRY_COMMAND: Partial<Record<BuildId, string>> = {
  tokenCss: "tokens:css",
  website: "site",
  aiFiles: "export:ai",
  mcpServer: "mcp:build",
  package: "package",
};
/** The overview's key words for the three outlines. */
export const OUTLINE_KEY: Record<BuildOutline, string> = {
  command: "Foundry's own command",
  machinery: "another program, on Foundry's setup or machinery",
  own: "another program, run by the design system's own script",
};
const OUTLINE_DRAWN: Record<BuildOutline, string> = { command: "dashed", machinery: "dotted", own: "solid" };
const DASH: Record<BuildOutline, string> = {
  command: ' stroke-dasharray="6 4"',
  machinery: ' stroke-dasharray="1.5 3.5" stroke-linecap="round"',
  own: "",
};

/** The five marks, each a kind of the config's (site.buildDiagrams.kinds). */
export interface BuildDiagramKinds {
  /** The design system: its specifications, and what it releases. */
  designSystem: number;
  /** The product's people, and what they bring. */
  product: number;
  /** A build and its review. */
  build: number;
  /** What people write, review or release: the merge and the release are a band across the drawing in it. */
  people: number;
  /** What CI runs automatically: its band across the drawing. */
  band: number;
}

/** One build: the line that runs it, the folder it runs in (none: the design system's root), and whether CI runs it. */
export interface BuildFact {
  id: BuildId;
  command: string;
  folder?: string;
  /** The program the design system's own script runs (the plugin's bundler). */
  program?: string;
  inCi?: boolean;
}

/**
 * What CI can check against the specifications, each with the Foundry check that does it: the components and Storybook
 * against the definitions, the files for AI tools against every source, the MCP server against those files. No check in
 * CI compares the token CSS or the plugin's bundle with them (the library checks run in Figma), so the band never says
 * that every output is checked.
 */
export const CHECKED_IN_CI = { components: "check:parity", storybook: "check:docs", aiFiles: "check:ai", mcpServer: "mcp:test" } as const;
export type CheckedInCi = keyof typeof CHECKED_IN_CI;

/** Everything the two drawings show, each read from the design system (site/build-diagrams.ts). */
export interface BuildDiagramFacts {
  /** designSystem.name, and designSystem.id for the drawings' own ids. */
  name: string;
  id: string;
  /** The specifications' contents ("Component definitions, tokens, docs and guidelines") and their paths. */
  specifications: { contents: string; paths: string[] };
  /** The folder of the Figma drawing code, and of the code target's components ("plugin/src/", "angular/src/"). */
  figmaCode: string;
  componentCode: string;
  /** The code target's name in words ("Angular"), and its package's name. */
  target: string;
  packageName: string;
  /** mcp.serverName. */
  mcpServer: string;
  /** The plugin command that builds the library (figma.plugin.commands, command "library"). */
  libraryCommand: string;
  /** What Foundry's plugin machinery builds in the run, in order ("variables", "text styles", "components", "pages"). */
  machinery: string[];
  /** The builds, in BUILD_ORDER; every one but storybook is there. */
  builds: BuildFact[];
  /** When CI runs ("on every pull request, …"), and what it checks against the specifications; none: no CI band. */
  ci?: { when: string; checks: CheckedInCi[] };
  /** Whether the changelog has a release (a version heading without the release placeholder). */
  released: boolean;
  /** The design system's sample product, if it names one (designSystem.sampleProduct). */
  sampleProduct?: { name: string; status: "done" | "coming" };
  kinds: BuildDiagramKinds;
}

const n = (v: number) => String(Math.round(v * 10) / 10);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const possessive = (name: string) => `${name}'s`;
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven"];
/** "a", "a and b", "a, b and c" (with `oxford`, "a, b, and c"); `or` for "or". */
export const listWords = (items: string[], { or = false, oxford = false } = {}) => {
  const word = or ? " or " : " and ";
  return items.length <= 2 ? items.join(word) : `${items.slice(0, -1).join(", ")}${oxford ? "," : ""}${word}${items[items.length - 1]}`;
};
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

interface TextOptions { cls?: string; size?: number; weight?: number; anchor?: "start" | "middle" | "end" }
const text = (x: number, y: number, s: string, { cls = "ink", size = 13, weight, anchor = "middle" }: TextOptions = {}) =>
  `<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ""}>${esc(s)}</text>`;
/** Lines of text, one under another, the first at y. */
const lines = (x: number, y: number, rows: string[], step: number, o: TextOptions = {}) => rows.map((r, i) => text(x, y + i * step, r, o)).join("");

/** How wide a line of text is taken to be: em per character, by font size (an estimate: the drawing has no fonts). */
const textWidth = (s: string, size: number, em: number) => s.length * size * em;

/**
 * Lines that fit a width: each unit on a line of its own, a unit too wide for it broken between words. Throws on a word
 * wider than the box, naming it.
 */
export function wrapUnits(units: string[], width: number, size: number, em: number): string[] {
  const out: string[] = [];
  for (const unit of units) {
    if (textWidth(unit, size, em) <= width) {
      out.push(unit);
      continue;
    }
    let line = "";
    for (const word of unit.split(" ")) {
      if (textWidth(word, size, em) > width) throw new Error(`build diagrams: "${word}" is too wide for its box (${Math.round(width)} wide)`);
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size, em) <= width) line = next;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/** The arrowhead every arrow in a drawing shares (its id is the drawing's own). */
const marker = (id: string) =>
  `<defs><marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path class="line" d="M1 1 L7 4 L1 7"/></marker></defs>`;
const arrow = (id: string, x1: number, y1: number, x2: number, y2: number) =>
  `<path class="line" d="M${n(x1)} ${n(y1)} L${n(x2)} ${n(y2)}" marker-end="url(#${id})"/>`;
const elbow = (id: string, d: string) => `<path class="line" d="${d}" marker-end="url(#${id})"/>`;

type Mark = keyof BuildDiagramKinds | "coming";

/**
 * A box's mark: the panel fill, then its kind's outline (2px; with a build's dashes when given, the panel's own
 * hairline taken off so only the dashes show). A band has a faint ink tint under its outline; something still to come
 * has a muted fill and no outline.
 */
function outline(kinds: BuildDiagramKinds, mark: Mark, x: number, y: number, w: number, h: number, radius = 6, dash?: BuildOutline): string {
  const r = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${radius}"`;
  if (mark === "coming") return `<rect class="muted" ${r} fill-opacity="0.12"/>`;
  const fill = dash ? `<rect class="panel" ${r} stroke-width="0"/>` : `<rect class="panel" ${r}/>`;
  const tint = mark === "band" ? `<rect class="ink" ${r} fill-opacity="0.04"/>` : "";
  return `${fill}${tint}<rect class="kind${kinds[mark]}-outline" ${r} stroke-width="2"${dash ? DASH[dash] : ""}/>`;
}

/** A box of one mark: its title in bold, then its lines, left-aligned. */
const sideBox = (k: BuildDiagramKinds, x: number, y: number, w: number, h: number, title: string, rows: string[], mark: Mark) =>
  outline(k, mark, x, y, w, h) + text(x + 14, y + 24, title, { size: 14, weight: 600, anchor: "start" }) + lines(x + 14, y + 44, rows, 18, { size: 12, anchor: "start" });

/** A box of one mark with its title (one or more lines, in bold) and its lines centered. */
function centerBox(
  k: BuildDiagramKinds, x: number, y: number, w: number, h: number, title: string[], rows: string[], mark: Mark,
  { dash, titleSize = 13, rowSize = 11 }: { dash?: BuildOutline; titleSize?: number; rowSize?: number } = {},
): string {
  const cx = x + w / 2;
  const titleStep = titleSize + 3;
  const rowStep = rowSize + 3;
  const height = title.length * titleStep + rows.length * rowStep + (rows.length ? 4 : 0);
  const top = rows.length || title.length > 1 ? y + (h - height) / 2 + titleSize - 2 : y + h / 2 + titleSize / 2 - 2;
  return (
    outline(k, mark, x, y, w, h, 6, dash) +
    lines(cx, top, title, titleStep, { size: titleSize, weight: 600 }) +
    lines(cx, top + title.length * titleStep + 4, rows, rowStep, { size: rowSize })
  );
}

/** A key entry: a mark (with a build's dashes when given) and what it means. */
type KeyItem = [Mark, string] | [keyof BuildDiagramKinds, string, BuildOutline];

/** The key: each mark and what it means, in one row from the left. */
function key(k: BuildDiagramKinds, y: number, items: KeyItem[]): string {
  let x = 0;
  const out: string[] = [];
  for (const [mark, label, dash] of items) {
    const w = dash ? 30 : 22;
    out.push(outline(k, mark, x, y - 8, w, 16, 3, dash));
    out.push(text(x + w + 8, y + 4, label, { cls: "muted", size: 12, anchor: "start" }));
    x += w + 24 + label.length * 6.4;
  }
  return out.join("");
}

/** Each build's title, its note's units (each a line or more), and the element it makes, with the design system's names. */
function buildWords(f: BuildDiagramFacts, b: BuildFact): { title: string[]; note: string[]; element: string[] } {
  const where = b.folder ? [`in ${b.folder}/`] : [];
  switch (b.id) {
    case "plugin":
      return { title: ["Bundle the plugin"], note: [`${b.program}, run by`, `${possessive(f.name)} own script:`, b.command, ...where], element: ["Figma library"] };
    case "tokenCss":
      return { title: ["Token CSS"], note: [b.command], element: ["Token CSS"] };
    case "website":
      return { title: ["Website"], note: [b.command], element: ["Website"] };
    case "aiFiles":
      return { title: ["Files for", "AI tools"], note: [b.command], element: ["Files for", "AI tools"] };
    case "mcpServer":
      return { title: [`The ${f.mcpServer}`, "MCP server"], note: [`${b.command},`, "from those files"], element: [`The ${f.mcpServer}`, "MCP server"] };
    case "package":
      return { title: ["Package"], note: [`${f.packageName}:`, b.command], element: ["Package:", f.packageName] };
    case "storybook":
      return { title: ["Storybook"], note: ["Storybook, on", "Foundry's setup:", b.command, ...where], element: ["Storybook"] };
  }
}

/** What CI checks against the specifications, in a sentence's words ("the Angular components and Storybook are checked against …"), or "". */
function checkedWords(f: BuildDiagramFacts): string {
  const words: Record<CheckedInCi, string> = {
    components: `the ${f.target} components`,
    storybook: "Storybook",
    aiFiles: "the files for AI tools",
    mcpServer: "the MCP server",
  };
  const checks = f.ci!.checks;
  if (!checks.length) return "";
  const one = checks.length === 1 && (checks[0] === "storybook" || checks[0] === "mcpServer");
  return `${listWords(checks.map((c) => words[c]))} ${one ? "is" : "are"} checked against ${possessive(f.name)} specifications.`;
}

/**
 * The CI band: its name (when CI runs, and what it checks, each a line of its own), and what it does differently (each
 * build it doesn't run, and the run in Figma).
 */
function ciBand(f: BuildDiagramFacts): { name: string[]; note: string[] } {
  const plugin = f.builds.find((b) => b.id === "plugin")!;
  const first = plugin.inCi
    ? `CI bundles the plugin, but a person runs ${f.libraryCommand} in Figma`
    : `CI doesn't bundle the plugin, and a person runs ${f.libraryCommand} in Figma`;
  const rest: string[] = [];
  const notRun = f.builds.filter((b) => b.id !== "plugin" && !b.inCi);
  const ai = notRun.find((b) => b.id === "aiFiles");
  const checksAi = f.ci!.checks.includes("aiFiles");
  if (ai && checksAi) rest.push("it checks the files for AI tools rather than rebuilding them");
  const others = notRun.filter((b) => !(b.id === "aiFiles" && checksAi)).map((b) => buildName(f, b.id));
  if (others.length) rest.push(`it doesn't build ${listWords(others, { or: true })}`);
  const when = `Run again in CI ${f.ci!.when}`;
  const checked = checkedWords(f);
  return { name: checked ? [`${when};`, checked] : [when], note: [`${[first, ...rest].join("; ")}.`] };
}

/** A build named in a sentence. */
function buildName(f: BuildDiagramFacts, id: BuildId): string {
  return {
    plugin: "the plugin",
    tokenCss: "the token CSS",
    website: "the website",
    aiFiles: "the files for AI tools",
    mcpServer: `the ${f.mcpServer} MCP server`,
    package: `the package, ${f.packageName}`,
    storybook: "Storybook",
  }[id];
}

/** The run in Figma: its name, who runs it, and Foundry's machinery inside it. */
const runWords = (f: BuildDiagramFacts) => ({
  name: `Run ${f.libraryCommand} in Figma`,
  note: `A person runs ${f.libraryCommand} in a test copy of the Figma file.`,
  machinery: `Inside the run, Foundry's plugin machinery builds the ${listWords(f.machinery)}, then runs the library checks.`,
});

const RELEASE_NAME = "Merge, then release";
/**
 * What happens to a change once it's reviewed, each part a line of its own. "Again": after the run in the test copy. It
 * doesn't say who the library is published to (a team, Figma Community), which the config doesn't give; and the others are
 * released from the release's tag on main, not all built there: the files for AI tools are committed.
 */
const releaseNote = (f: BuildDiagramFacts) => [
  "The change is merged into main.",
  "At release, a person runs the plugin again, in the Figma library file itself, and publishes the library;",
  `the other ${WORDS[f.builds.length - 1]} are released from the tag.`,
];

/** What joins the two reviews, in the lines the drawing has room for between two builds' arrows. */
const COMPARED = ["the reviewers", "compare how", "they look"];
/** The key's words for who does a step, where its outline doesn't say what runs it. */
const PEOPLE_KEY = "Written, reviewed or released by people";
const CI_KEY = "Run automatically by CI";

const hasStorybook = (f: BuildDiagramFacts) => f.builds.some((b) => b.id === "storybook");
const reviewCount = (f: BuildDiagramFacts) => (hasStorybook(f) ? 2 : 1);

/** Build 1 in detail. */
export function buildOneDrawing(f: BuildDiagramFacts): string {
  const k = f.kinds;
  const id = `${f.id}-build-1-arrow`;
  const builds = f.builds;
  const others = builds.length - 1;
  // The plugin's column is wider, for the run in Figma below it; the others are as wide as each other.
  const w = Math.floor((920 - 172 - (others - 1) * 10) / others);
  const COLUMNS = [{ x: 0, w: 160 }, ...builds.slice(1).map((_, i) => ({ x: 172 + i * (w + 10), w }))];
  const colMid = (i: number) => COLUMNS[i].x + COLUMNS[i].w / 2;
  const col = (b: BuildId) => builds.findIndex((x) => x.id === b);
  const words = builds.map((b, i) => {
    const wd = buildWords(f, b);
    return { ...wd, note: wrapUnits(wd.note, COLUMNS[i].w - 8, 11, 0.6) };
  });
  const SPEC = { x: 130, y: 0, w: 660, h: 76 };
  const WR = { y: 112, h: 72, design: { x: 0, w: 300 }, engineering: { x: 620, w: 300 } };
  const BUS = 202;
  const buildH = Math.max(118, ...words.map((wd) => Math.ceil(wd.title.length * 16 + wd.note.length * 14 + 4 + 24)));
  const BUILD = { y: 232, h: buildH };
  let y = BUILD.y + BUILD.h;
  // A band's lines: its name in bold, then its note, each wrapped to the band; its height follows them.
  const bandLines = (b: { name: string[]; note: string[] }) => ({ name: wrapUnits(b.name, 896, 13, 0.55), note: wrapUnits(b.note, 896, 12, 0.52) });
  const bandHeight = (b: { name: string[]; note: string[] }) => 16 + (b.name.length + b.note.length) * 18;
  const ci = f.ci ? bandLines(ciBand(f)) : undefined;
  const CI = ci ? { y: y + 20, h: bandHeight(ci) } : undefined;
  if (CI) y = CI.y + CI.h;
  const run = runWords(f);
  const runNote = wrapUnits([run.note], 210 - 24, 12, 0.5);
  const machinery = wrapUnits([run.machinery], 210 - 24, 12, 0.52);
  const RUN_BOX = { x: 0, y: y + (CI ? 22 : 32), w: 210, h: 80 + (runNote.length + machinery.length - 2) * 15 };
  const REV = { y: RUN_BOX.y + RUN_BOX.h + 22, h: 60 };
  const release = bandLines({ name: [RELEASE_NAME], note: releaseNote(f) });
  const REL = { y: REV.y + REV.h + 24, h: bandHeight(release) };
  const EL = { y: REL.y + REL.h + 24, h: 46 };
  const keyY = EL.y + EL.h + 68;
  const last = COLUMNS.length - 1;
  const ai = col("aiFiles"), mcp = col("mcpServer"), pkg = col("package"), sb = col("storybook");
  const out: string[] = [`<svg viewBox="-1 -1 922 ${keyY + 66}" xmlns="http://www.w3.org/2000/svg">${marker(id)}`];
  // The specifications.
  out.push(
    centerBox(k, SPEC.x, SPEC.y, SPEC.w, SPEC.h, [`${possessive(f.name)} specifications`],
      [`${f.specifications.contents}:`, f.specifications.paths.join(", ")], "designSystem", { titleSize: 14, rowSize: 12 }),
  );
  // The writers, each from the specifications.
  out.push(arrow(id, 230, SPEC.h, 230, WR.y - 2));
  out.push(arrow(id, 760, SPEC.h, 760, WR.y - 2));
  out.push(centerBox(k, WR.design.x, WR.y, WR.design.w, WR.h, ["Design writes", "the Figma drawing code"], [f.figmaCode], "people", { titleSize: 14, rowSize: 12 }));
  const stories = sb >= 0 ? " and stories" : "";
  out.push(centerBox(k, WR.engineering.x, WR.y, WR.engineering.w, WR.h, ["Engineering writes", `the ${f.target} components${stories}`], [f.componentCode], "people", { titleSize: 14, rowSize: 12 }));
  // From the writers to their builds: Design's to the plugin's bundle, Engineering's to the package and Storybook.
  out.push(arrow(id, colMid(0), WR.y + WR.h, colMid(0), BUILD.y - 2));
  out.push(arrow(id, colMid(pkg), WR.y + WR.h, colMid(pkg), BUILD.y - 2));
  if (sb >= 0) out.push(arrow(id, colMid(sb), WR.y + WR.h, colMid(sb), BUILD.y - 2));
  // The builds that read the specifications directly: one trunk, branching.
  out.push(`<path class="line" d="M${n(colMid(ai))} ${SPEC.h} L${n(colMid(ai))} ${BUS} L${n(colMid(1))} ${BUS}"/>`);
  const label = "read directly";
  const right = colMid(ai) + 8 + textWidth(label, 12, 0.55) <= WR.engineering.x - 4;
  out.push(text(right ? colMid(ai) + 8 : colMid(ai) - 8, 160, label, { cls: "muted", size: 12, anchor: right ? "start" : "end" }));
  for (const i of [col("tokenCss"), col("website"), ai]) out.push(arrow(id, colMid(i), BUS, colMid(i), BUILD.y - 2));
  // The MCP server, from the files for AI tools.
  out.push(elbow(id, `M${n(colMid(ai) + 30)} ${BUILD.y} L${n(colMid(ai) + 30)} ${BUILD.y - 14} L${n(colMid(mcp) - 22)} ${BUILD.y - 14} L${n(colMid(mcp) - 22)} ${BUILD.y - 2}`));
  // The two reviews joined, drawn before the builds' arrows, which cross it.
  const revMid = REV.y + REV.h / 2;
  if (sb >= 0) {
    out.push(`<path class="line" stroke-dasharray="1.5 4" stroke-linecap="round" stroke-width="2" d="M${COLUMNS[0].w} ${revMid} L${n(COLUMNS[sb].x)} ${revMid}"/>`);
    out.push(lines((colMid(2) + colMid(3)) / 2, revMid - 7 - (COMPARED.length - 1) * 14, COMPARED, 14, { cls: "muted", size: 12 }));
  }
  // Each build's arrow on down: the plugin's to the run, then its review; Storybook's to its review; the others to
  // their elements.
  out.push(arrow(id, colMid(0), BUILD.y + BUILD.h, colMid(0), RUN_BOX.y - 2));
  out.push(arrow(id, colMid(0), RUN_BOX.y + RUN_BOX.h, colMid(0), REV.y - 2));
  out.push(arrow(id, colMid(0), REV.y + REV.h, colMid(0), EL.y - 2));
  if (sb >= 0) {
    out.push(arrow(id, colMid(sb), BUILD.y + BUILD.h, colMid(sb), REV.y - 2));
    out.push(arrow(id, colMid(sb), REV.y + REV.h, colMid(sb), EL.y - 2));
  }
  for (let i = 1; i <= last; i++) if (i !== sb) out.push(arrow(id, colMid(i), BUILD.y + BUILD.h, colMid(i), EL.y - 2));
  // The builds.
  builds.forEach((b, i) => out.push(centerBox(k, COLUMNS[i].x, BUILD.y, COLUMNS[i].w, BUILD.h, words[i].title, words[i].note, "build", { dash: BUILD_OUTLINE[b.id] })));
  // The bands, drawn over the arrows, so each arrow passes through them.
  const band = (mark: "band" | "people", y: number, h: number, b: { name: string[]; note: string[] }) =>
    outline(k, mark, 0, y, 920, h, 2) + lines(460, y + 21, b.name, 18, { size: 13, weight: 600 }) + lines(460, y + 21 + b.name.length * 18, b.note, 18, { size: 12 });
  if (CI) out.push(band("band", CI.y, CI.h, ci!));
  out.push(band("people", REL.y, REL.h, release));
  // The run in Figma, under the plugin's bundle, with Foundry's machinery inside it.
  out.push(outline(k, "build", RUN_BOX.x, RUN_BOX.y, RUN_BOX.w, RUN_BOX.h, 6, "machinery"));
  out.push(text(RUN_BOX.x + 12, RUN_BOX.y + 22, run.name, { size: 13, weight: 600, anchor: "start" }));
  out.push(lines(RUN_BOX.x + 12, RUN_BOX.y + 40, runNote, 15, { size: 12, anchor: "start" }));
  out.push(lines(RUN_BOX.x + 12, RUN_BOX.y + 64 + (runNote.length - 1) * 15, machinery, 15, { size: 12, anchor: "start" }));
  // The reviews.
  out.push(centerBox(k, COLUMNS[0].x, REV.y, COLUMNS[0].w, REV.h, ["Review"], ["People review the", "Figma library"], "people", { rowSize: 12 }));
  if (sb >= 0) out.push(centerBox(k, COLUMNS[sb].x, REV.y, COLUMNS[sb].w, REV.h, ["Review"], ["People review", "Storybook"], "people", { rowSize: 12 }));
  // The design system, released: its elements.
  builds.forEach((_, i) => out.push(centerBox(k, COLUMNS[i].x, EL.y, COLUMNS[i].w, EL.h, words[i].element, [], "designSystem", { titleSize: 12 })));
  out.push(text(460, EL.y + EL.h + 28, `${f.name}, released: its ${WORDS[builds.length]} elements`, { size: 14, weight: 600 }));
  // The key.
  out.push(key(k, keyY, [["designSystem", f.name], ["people", PEOPLE_KEY], ...(CI ? [["band", CI_KEY] as KeyItem] : [])]));
  out.push(key(k, keyY + 26, [["build", OUTLINE_KEY.command, "command"], ["build", OUTLINE_KEY.machinery, "machinery"]]));
  out.push(key(k, keyY + 52, [["build", OUTLINE_KEY.own, "own"]]));
  out.push(`</svg>`);
  return out.join("");
}

/** Build 1's text alternative, from the same facts. */
export function buildOneAlt(f: BuildDiagramFacts): string {
  const sb = hasStorybook(f);
  const words = f.builds.map((b) => ({ b, ...buildWords(f, b) }));
  const run = runWords(f);
  const ci = f.ci ? ciBand(f) : undefined;
  const reviews = sb
    ? `Then the two reviews, outlined as done by people, joined by a dotted line marked ${COMPARED.join(" ")}: people review the Figma library, under the run, and Storybook, under its build.`
    : "Then the review, outlined as done by people: people review the Figma library, under the run.";
  const straight = f.builds.length - (sb ? 2 : 1);
  return (
    `Build 1 in detail, top to bottom. Each kind of box has its own outline, as the key under the drawing names them: ${f.name}, ` +
    `what people write, review or release, ${ci ? "what CI runs automatically, " : ""}and the builds, dashed, dotted or solid by who ` +
    `runs them. At the top, outlined as ${f.name}, ${possessive(f.name)} specifications: ${f.specifications.contents.charAt(0).toLowerCase()}${f.specifications.contents.slice(1)}, in ` +
    `${listWords(f.specifications.paths)}. Two arrows lead to the writers, outlined as done by people: on the ` +
    `left, Design writes the Figma drawing code, in ${f.figmaCode}; on the right, Engineering writes the ${f.target} ` +
    `components${sb ? " and stories" : ""}, in ${f.componentCode}. Then ${WORDS[f.builds.length]} builds in one row. ` +
    words.map((w) => `${w.title.join(" ")}, outlined ${OUTLINE_DRAWN[BUILD_OUTLINE[w.b.id]]}: ${w.note.join(" ")}`).join("; ") +
    `. The Figma drawing code leads to the first; the ${f.target} components${sb ? " and stories to the package and Storybook" : " to the package"}; ` +
    "a line marked read directly leads from the specifications to the token CSS, the website and the files for AI tools; " +
    `and the files for AI tools lead to the MCP server. ${ci ? `Then a band across the drawing, outlined as run automatically by CI: ${ci.name.join(" ").replace(/\.$/, "")}. ${ci.note.join(" ")} ` : ""}` +
    `Under the plugin's bundle, outlined dotted, ${run.name}. ${run.note} ${run.machinery} ${reviews} ` +
    `The other ${WORDS[straight]} builds' arrows pass straight down${sb ? " between them" : ""}. Then ${ci ? "a second" : "a"} band, outlined as done by people: ` +
    `${RELEASE_NAME}. ${releaseNote(f).join(" ")} At the bottom, outlined as ${f.name}, ${f.name}, released: its ${WORDS[f.builds.length]} elements, ` +
    `${words.map((w) => w.element.join(" ")).join(", ")}. Key: ${f.name}; ${PEOPLE_KEY.toLowerCase()}; ${ci ? "run automatically by CI; " : ""}` +
    (["command", "machinery", "own"] as const).map((o) => `a ${OUTLINE_DRAWN[o]} outline, ${OUTLINE_KEY[o]}`).join("; ") +
    "."
  );
}

/** Build 1 in detail, as an article figure. */
export const buildOneFigure = (f: BuildDiagramFacts): ArticleBlock => ({
  kind: "figure",
  svg: buildOneDrawing(f),
  alt: buildOneAlt(f),
  caption:
    `Build 1 in detail: who writes what, the ${WORDS[f.builds.length]} builds and what runs each one, the ` +
    `${reviewCount(f) === 2 ? "reviews" : "review"}, and the release.${f.released ? "" : " Nothing is released yet."}`,
});

/** What Build 2 starts from: the design system's released elements a screen is built with. */
const releasedForBuild2 = (f: BuildDiagramFacts) => ["the files for AI tools", `the ${f.mcpServer} MCP server`, f.packageName, "the Figma library"];

/** The product screen's line and mark: the sample product, if the design system names one, and whether it's built. */
function sampleLine(f: BuildDiagramFacts): { rows: string[]; mark: Mark } {
  const s = f.sampleProduct;
  if (!s) return { rows: [], mark: "build" };
  return s.status === "coming"
    ? { rows: [`${s.name}, ${possessive(f.name)} sample product: coming`], mark: "coming" }
    : { rows: [`${s.name}, ${possessive(f.name)} sample product`], mark: "build" };
}

/** Build 2 in detail. */
export function buildTwoDrawing(f: BuildDiagramFacts): string {
  const k = f.kinds;
  const id = `${f.id}-build-2-arrow`;
  const W = 920;
  const LANE = 20; // the left lane: from the release to the build, and from the review back to the build
  const REL = { y: 0, h: 62 };
  const USER = { x: 48, y: 104, h: 56 };
  const UW = (W - USER.x - 24) / 3;
  const BUILD = { y: 200, h: 62 };
  const REV = { x: 60, y: 306, w: 500, h: 100 };
  const BACKLOG = { x: 640, w: 280, h: 44 };
  const sample = sampleLine(f);
  // The product screen: a title and the sample product's line, or the title alone, as high as a backlog's box.
  const DONE = { x: 60, y: 448, w: 500, h: sample.rows.length ? 62 : 44 };
  const revMid = REV.x + REV.w / 2;
  const coming = sample.mark === "coming";
  const out: string[] = [`<svg viewBox="-1 -1 ${W + 2} 570" xmlns="http://www.w3.org/2000/svg">${marker(id)}`];
  // 1. The design system, released, and its arrow down the left lane to the build.
  out.push(sideBox(k, 0, REL.y, W, REL.h, `${f.name}, released`, [capital(releasedForBuild2(f).join(", "))], "designSystem"));
  out.push(arrow(id, LANE, REL.y + REL.h, LANE, BUILD.y - 2));
  // 2. From the product's people.
  out.push(text(USER.x, USER.y - 12, "From the product's people", { cls: "muted", size: 12, anchor: "start" }));
  (["The request", "The design", "The sample data"] as const).forEach((title, i) => {
    const x = USER.x + i * (UW + 12);
    out.push(sideBox(k, x, USER.y, UW, USER.h, title, [["what it does", "what it looks like", "what it shows"][i]], "product"));
    out.push(arrow(id, x + UW / 2, USER.y + USER.h, x + UW / 2, BUILD.y - 2));
  });
  // 3. The build.
  out.push(sideBox(k, 0, BUILD.y, W, BUILD.h, "An AI tool, or a developer, builds the screen", [`with them: ${possessive(f.name)} release, and the request, the design and the sample data`], "build"));
  out.push(arrow(id, revMid, BUILD.y + BUILD.h, revMid, REV.y - 2));
  // 4. The review: fixes back to the build, gaps to a backlog.
  out.push(sideBox(k, REV.x, REV.y, REV.w, REV.h, "Review", ["Fixes are rework on the screen.", `Gaps go to the product's backlog or to ${possessive(f.name)} backlog.`], "build"));
  out.push(elbow(id, `M${REV.x} ${REV.y + REV.h / 2} L${LANE} ${REV.y + REV.h / 2} L${LANE} ${BUILD.y + BUILD.h + 2}`));
  out.push(text(LANE + 8, BUILD.y + BUILD.h + 24, "fixes: rework", { cls: "muted", size: 12, anchor: "start" }));
  const productBacklog = REV.y, ownBacklog = REV.y + REV.h - BACKLOG.h;
  out.push(sideBox(k, BACKLOG.x, productBacklog, BACKLOG.w, BACKLOG.h, "The product's backlog", [], "product"));
  out.push(sideBox(k, BACKLOG.x, ownBacklog, BACKLOG.w, BACKLOG.h, `${possessive(f.name)} backlog`, [], "designSystem"));
  out.push(arrow(id, REV.x + REV.w, productBacklog + BACKLOG.h / 2, BACKLOG.x - 4, productBacklog + BACKLOG.h / 2));
  out.push(arrow(id, REV.x + REV.w, ownBacklog + BACKLOG.h / 2, BACKLOG.x - 4, ownBacklog + BACKLOG.h / 2));
  out.push(text((REV.x + REV.w + BACKLOG.x) / 2, REV.y + REV.h / 2 + 4, "gaps", { cls: "muted", size: 12 }));
  // 5. The product screen, accepted (or still to come).
  out.push(arrow(id, revMid, REV.y + REV.h, revMid, DONE.y - 2));
  out.push(sideBox(k, DONE.x, DONE.y, DONE.w, DONE.h, "The product screen, accepted by its product owner", sample.rows, sample.mark));
  const items: KeyItem[] = [["designSystem", f.name], ["product", "From the product's people"], ["build", "The build and its review"]];
  if (coming) items.push(["coming", "Still to come"]);
  out.push(key(k, 548, items));
  out.push(`</svg>`);
  return out.join("");
}

/** Build 2's text alternative, from the same facts. */
export function buildTwoAlt(f: BuildDiagramFacts): string {
  const s = f.sampleProduct;
  const coming = s?.status === "coming";
  const last = !s
    ? "Fifth, outlined as the build and its review: the product screen, accepted by its product owner."
    : coming
      ? `Fifth, with a muted fill and no outline: the product screen, accepted by its product owner. ${s.name}, ${possessive(f.name)} sample product, is coming.`
      : `Fifth, outlined as the build and its review: the product screen, accepted by its product owner: ${s.name}, ${possessive(f.name)} sample product.`;
  return (
    "Build 2 in detail, top to bottom, in five steps. Each kind of box has its own mark, as the key under the drawing " +
    `names them: ${f.name}, the product's people, the build and its review${coming ? ", and a muted fill with no outline for what is still to come" : ""}. ` +
    `First, outlined as ${f.name}, ${f.name}, released: ${listWords(releasedForBuild2(f))}. Second, from the ` +
    "product's people, three boxes: the request (what it does), the design (what it looks like) and the sample data (what it " +
    "shows). Third, outlined as the build and its review, with arrows from the release and from all three: an AI tool, or " +
    "a developer, builds the screen with them. Fourth, the review: fixes are rework on the screen, and an arrow marked " +
    `fixes: rework goes back to the build; gaps go to the product's backlog or to ${possessive(f.name)} backlog, by two arrows marked ` +
    `gaps. ${last} Key: ${f.name}; from the product's people; the build and its review${coming ? "; a muted fill, still to come" : ""}.`
  );
}

/** Build 2 in detail, as an article figure. */
export const buildTwoFigure = (f: BuildDiagramFacts): ArticleBlock => {
  const s = f.sampleProduct;
  const after = !s ? "" : s.status === "coming" ? ` ${s.name}, ${possessive(f.name)} sample product, is still to come.` : ` ${s.name} is ${possessive(f.name)} sample product.`;
  return {
    kind: "figure",
    svg: buildTwoDrawing(f),
    alt: buildTwoAlt(f),
    caption: `Build 2 in detail: what a product's screen is built with, where its review sends what it finds, and who accepts it.${after}`,
  };
};
