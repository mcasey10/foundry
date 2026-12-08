// The plugin's pure parts: no Figma calls and no Figma types, so Node runs them (`foundry test:plugin`), and
// check:plugin and check:docs use them as the plugin bundle does. Each function takes plain data (names, sizes, the
// config's figma part, a documentation entry) and returns plain data (a plan, positions, lines, problems).

import type { ComponentAnnotations } from "../../format/docs";

/** The config's `figma.componentPages`: components on pages by category (the folder of a component's name). */
export interface ComponentPagesConfig {
  /** The pages that hold components, in order; each is a category. */
  pages: string[];
  /** Pages components move from (the single Components page before): searched, emptied, then deleted if empty. */
  previous?: string[];
  /** "annotated": each component's section has a header card, an examples row and, with annotations, a block. */
  layout?: "annotated";
  /** The category of a component whose name has no folder ("Button" → "Actions"). */
  categories?: Record<string, string>;
}

/** The parts of the config's `figma` that page planning reads. */
export interface FigmaPagesConfig {
  pages?: string[];
  redrawnPages?: string[];
  componentsPage?: string;
  componentPages?: ComponentPagesConfig;
  testPage?: string;
}

/** A component's category: its name's folder ("Data/Fund row" → "Data"), else the config's `categories` entry. */
export function categoryOf(name: string, categories?: Record<string, string>): string | undefined {
  const slash = name.indexOf("/");
  if (slash > 0) return name.slice(0, slash);
  return categories?.[name];
}

/** Where each component goes: its page by name, the component pages in order, and what's wrong with the config. */
export interface PagePlan {
  pageOf: Record<string, string>;
  pages: string[];
  problems: string[];
}

/**
 * Plans the component pages from the definitions table's component names and the config's `figma` part. Without
 * `componentPages`, every component goes on `componentsPage` (if any) and only the test page's rules apply. With it:
 * the two keys are exclusive; every page is a library page, listed once and not redrawn; no previous page is a library
 * page; every component has a category with a page, and every page holds at least one component; a `categories` entry
 * names a defined component without a folder. The test page is a library page, the last one, not redrawn, and not a
 * component page.
 */
export function planComponentPages(names: string[], figma: FigmaPagesConfig): PagePlan {
  const problems: string[] = [];
  const library = figma.pages ?? [];
  const redrawn = figma.redrawnPages ?? [];
  const pageOf: Record<string, string> = {};
  const cp = figma.componentPages;
  let pages: string[] = [];
  if (!cp) {
    if (figma.componentsPage !== undefined) {
      pages = [figma.componentsPage];
      for (const name of names) pageOf[name] = figma.componentsPage;
    }
  } else {
    pages = cp.pages;
    if (figma.componentsPage !== undefined) {
      problems.push("figma.componentPages and figma.componentsPage are both set: use one (componentPages puts components on a page per category)");
    }
    for (const [i, page] of cp.pages.entries()) {
      if (cp.pages.indexOf(page) !== i) problems.push(`figma.componentPages.pages lists "${page}" twice`);
      else if (!library.includes(page)) problems.push(`figma.componentPages.pages: "${page}" isn't in figma.pages`);
      if (redrawn.includes(page)) problems.push(`figma.componentPages.pages: "${page}" is in figma.redrawnPages; component pages are updated in place, never redrawn`);
    }
    for (const page of cp.previous ?? []) {
      if (library.includes(page)) problems.push(`figma.componentPages.previous: "${page}" is in figma.pages; a previous page is one components move away from`);
    }
    for (const [name, page] of Object.entries(cp.categories ?? {})) {
      if (!names.includes(name)) problems.push(`figma.componentPages.categories names "${name}", which the definitions table doesn't define`);
      else if (name.indexOf("/") > 0) problems.push(`figma.componentPages.categories names "${name}", which has a folder (its category is "${categoryOf(name)}")`);
      else if (!cp.pages.includes(page)) problems.push(`figma.componentPages.categories: "${name}" goes on "${page}", which isn't in figma.componentPages.pages`);
    }
    for (const name of names) {
      const category = categoryOf(name, cp.categories);
      if (category === undefined) problems.push(`${name} has no folder and no entry in figma.componentPages.categories, so it has no category`);
      else if (!cp.pages.includes(category)) problems.push(`${name}: its category "${category}" has no page in figma.componentPages.pages`);
      else pageOf[name] = category;
    }
    const used = new Set(Object.values(pageOf));
    for (const page of new Set(cp.pages)) {
      if (!used.has(page)) problems.push(`figma.componentPages.pages: "${page}" holds no component (no defined component has that category)`);
    }
  }
  const test = figma.testPage;
  if (test !== undefined) {
    if (!library.includes(test)) problems.push(`figma.testPage "${test}" isn't in figma.pages`);
    else if (library[library.length - 1] !== test) problems.push(`figma.testPage "${test}" must be the last of figma.pages`);
    if (redrawn.includes(test)) problems.push(`figma.testPage "${test}" is in figma.redrawnPages; its frames are updated in place, never redrawn`);
    if (pages.includes(test)) problems.push(`figma.testPage "${test}" is also a component page; it holds no components`);
  }
  return { pageOf, pages, problems };
}

// ------------------------------------------------------------ Variant layout

/** One variant as the layout reads it: its variant properties, its width, and its height with any overlay below it. */
export interface LayoutItem {
  props: Record<string, string>;
  width: number;
  extent: number;
}

export interface VariantLayout {
  /** Each variant's position in the set, in the items' order. */
  positions: { x: number; y: number }[];
  width: number;
  height: number;
}

/**
 * The variant grid: `columnProp`'s values as columns, the other properties' combinations as rows, both in order of
 * first appearance; each column as wide as its widest variant, each row as tall as its tallest extent; `pad` around,
 * `gap` between. "" as `columnProp` stacks every variant in one column.
 */
export function variantLayout(items: LayoutItem[], columnProp: string, pad = 16, gap = 16): VariantLayout {
  const g = variantGrid(items, columnProp, pad, gap);
  const positions = items.map((item) => ({ x: g.colX[g.cols.indexOf(g.colOf(item.props))], y: g.rowY[g.rows.indexOf(g.rowOf(item.props))] }));
  return { positions, width: g.width, height: g.height };
}

/** The grid behind variantLayout: its columns and rows (in order of first appearance), their sizes and their starts. */
export interface VariantGrid {
  cols: string[];
  rows: string[];
  colW: number[];
  rowH: number[];
  colX: number[];
  rowY: number[];
  width: number;
  height: number;
  /** The property names that make a row (every property but the column property), in the items' order. */
  rowAxes: string[];
  colOf(p: Record<string, string>): string;
  rowOf(p: Record<string, string>): string;
}

export function variantGrid(items: LayoutItem[], columnProp: string, pad = 16, gap = 16): VariantGrid {
  const colOf = (p: Record<string, string>) => p[columnProp];
  const rowOf = (p: Record<string, string>) =>
    Object.keys(p)
      .filter((k) => k !== columnProp)
      .map((k) => `${k}=${p[k]}`)
      .join(", ");
  const cols = [...new Set(items.map((item) => colOf(item.props)))];
  const rows = [...new Set(items.map((item) => rowOf(item.props)))];
  const colW = cols.map((c) => Math.max(...items.filter((item) => colOf(item.props) === c).map((item) => item.width)));
  const rowH = rows.map((r) => Math.max(...items.filter((item) => rowOf(item.props) === r).map((item) => item.extent)));
  const colX = colW.map((_, c) => pad + colW.slice(0, c).reduce((a, b) => a + b + gap, 0));
  const rowY = rowH.map((_, r) => pad + rowH.slice(0, r).reduce((a, b) => a + b + gap, 0));
  const width = pad * 2 + colW.reduce((a, b) => a + b, 0) + gap * (cols.length - 1);
  const height = pad * 2 + rowH.reduce((a, b) => a + b, 0) + gap * (rows.length - 1);
  const rowAxes = items.length ? Object.keys(items[0].props).filter((k) => k !== columnProp) : [];
  return { cols, rows, colW, rowH, colX, rowY, width, height, rowAxes, colOf, rowOf };
}

// ------------------------------------------------------------ Annotations

/** A component's annotations: the documentation registry's optional `annotations` field. */
export type { ComponentAnnotations };

/** The longest a note may be. */
export const NOTE_LIMIT = 120;

/** Sentences in a text: each ending mark (. ! ?) followed by a space or the end. */
export function sentenceCount(text: string): number {
  return (text.trim().match(/[.!?](?=\s|$)/g) ?? []).length;
}

/** The parts of a component's definition the annotations' settings may name. */
export interface DefinitionShape {
  variants: Record<string, readonly string[]>;
  properties: readonly { name: string }[];
}

/**
 * What's wrong with a component's annotations, without Figma: counts (3–6 markers, 2–3 settings, 1–3 accessibility and
 * wording lines), notes of at most NOTE_LIMIT characters, a summary of at most two sentences, settings that name a real
 * property, and non-empty names. Example names are checked in Figma, where the examples exist.
 */
export function annotationProblems(name: string, a: ComponentAnnotations, def: DefinitionShape | undefined): string[] {
  const problems: string[] = [];
  const count = (what: string, n: number, min: number, max: number) => {
    if (n < min || n > max) problems.push(`${name}: ${n} ${what}; ${min} to ${max}`);
  };
  count("markers", a.markers.length, 3, 6);
  if (a.sideMarkers) count("side markers", a.sideMarkers.length, 0, 6);
  count("settings", a.settings.length, 2, 3);
  count("accessibility lines", a.accessibility.length, 1, 3);
  count("wording lines", a.wording.length, 1, 3);
  const sentences = sentenceCount(a.summary);
  if (!a.summary.trim()) problems.push(`${name}: the annotations have no summary`);
  else if (sentences > 2) problems.push(`${name}: the summary is ${sentences} sentences; at most two`);
  if (!a.status.trim()) problems.push(`${name}: the annotations have no status`);
  for (const [what, example] of [["example", a.example], ["do example", a.pair.do.example], ["don't example", a.pair.dont.example]] as const) {
    if (!example.trim()) problems.push(`${name}: the ${what} has no name`);
  }
  const notes: [string, string][] = [
    ...a.markers.map((m, i): [string, string] => [`marker ${i + 1}'s note`, m.note]),
    ...(a.sideMarkers ?? []).map((m, i): [string, string] => [`side marker ${a.markers.length + i + 1}'s note`, m.note]),
    ...a.settings.map((s): [string, string] => [`setting "${s.property}"'s note`, s.note]),
    ["the do note", a.pair.do.note],
    ["the don't note", a.pair.dont.note],
    ...a.accessibility.map((line, i): [string, string] => [`accessibility line ${i + 1}`, line]),
    ...a.wording.map((line, i): [string, string] => [`wording line ${i + 1}`, line]),
  ];
  for (const [what, note] of notes) {
    if (!note.trim()) problems.push(`${name}: ${what} is empty`);
    else if (note.length > NOTE_LIMIT) problems.push(`${name}: ${what} is ${note.length} characters; at most ${NOTE_LIMIT}`);
    else if (note.includes("\n")) problems.push(`${name}: ${what} is more than one line`);
  }
  for (const [i, m] of a.markers.entries()) {
    if (m.path.some((step) => !parseStep(step))) problems.push(`${name}: marker ${i + 1}'s path [${m.path.join(" › ")}] has a step that isn't a layer name`);
  }
  for (const [i, m] of (a.sideMarkers ?? []).entries()) {
    const n = a.markers.length + i + 1;
    if (!m.path.length) problems.push(`${name}: side marker ${n}'s path is empty; a side marker points at a layer inside the example`);
    else if (m.path.some((step) => !parseStep(step))) problems.push(`${name}: side marker ${n}'s path [${m.path.join(" › ")}] has a step that isn't a layer name`);
  }
  if (!def) problems.push(`${name}: no definition, so its settings can't be checked`);
  else {
    const known = [...Object.keys(def.variants), ...def.properties.map((p) => p.name)];
    for (const s of a.settings) {
      if (!known.includes(s.property)) problems.push(`${name}: setting "${s.property}" names no property of ${name} (${known.length ? known.join(", ") : "it has none"})`);
    }
  }
  return problems;
}

/** A path step: a layer name, and which of the layers with that name ("Label#2" → the second; 1 without "#n"). */
export function parseStep(step: string): { name: string; nth: number } | undefined {
  const m = /^(.*?)(?:#([1-9][0-9]*))?$/.exec(step);
  if (!m || !m[1]) return undefined;
  return { name: m[1], nth: m[2] ? Number(m[2]) : 1 };
}

/** What a path walks: a layer's name, whether it's visible, and its layers (an instance's and a slot's alike). */
export interface TreeNode {
  name: string;
  visible: boolean;
  children?: readonly TreeNode[];
}

export type Walk<T> = { ok: true; node: T } | { ok: false; step: number; reason: string };

/**
 * Walks `path` from `root` one layer name at a time through `children`. Fails at the first step with no such layer, or
 * when a layer on the way (or the one found) is hidden; `step` is 1-based, 0 for the root.
 */
export function walkPath<T extends TreeNode>(root: T, path: readonly string[]): Walk<T> {
  if (!root.visible) return { ok: false, step: 0, reason: `the example "${root.name}" is hidden` };
  let node: TreeNode = root;
  for (const [i, raw] of path.entries()) {
    const step = parseStep(raw);
    if (!step) return { ok: false, step: i + 1, reason: `step ${i + 1} ("${raw}") isn't a layer name` };
    const named = (node.children ?? []).filter((c) => c.name === step.name);
    const next = named[step.nth - 1];
    if (!next) {
      const layers = (node.children ?? []).map((c) => c.name);
      const which = step.nth > 1 ? ` #${step.nth} (it has ${named.length})` : "";
      return { ok: false, step: i + 1, reason: `step ${i + 1}: no layer "${step.name}"${which} in "${node.name}" (its layers: ${layers.length ? layers.join(", ") : "none"})` };
    }
    if (!next.visible) return { ok: false, step: i + 1, reason: `step ${i + 1}: "${step.name}" in "${node.name}" is hidden` };
    node = next;
  }
  return { ok: true, node: node as T };
}

/**
 * The left edges of the marker circles (each `size` wide) over an example `width` wide: each centered on its layer's
 * center, kept inside the example, and pushed right of the one before (by `gap`) when they would overlap. Returns the
 * edges in the centers' order, and the width the markers need.
 */
export function markerEdges(centers: number[], width: number, size = 20, gap = 4): { edges: number[]; width: number } {
  const order = centers.map((c, i) => ({ c, i })).sort((a, b) => a.c - b.c || a.i - b.i);
  const edges = new Array<number>(centers.length);
  let next = -Infinity;
  for (const { c, i } of order) {
    const wanted = Math.min(Math.max(c - size / 2, 0), Math.max(width - size, 0));
    const edge = Math.max(wanted, next);
    edges[i] = edge;
    next = edge + size + gap;
  }
  const right = edges.length ? Math.max(...edges) + size : 0;
  return { edges, width: Math.max(width, right) };
}

/**
 * The annotation block's lists (notes, settings, accessibility, wording) are this many times their font size wide, so a
 * line holds about 68 to 74 characters at any size: in Figma, Inter's average advance in prose is about 0.44 to 0.47 of
 * the font size (read in R Tinplate: an 85-character note fits on a 480 px line at 12 px, a 92-character one wraps).
 */
export const NOTES_EM = 32;

/**
 * The width of the annotation block's lists for notes of `fontSize` px: NOTES_EM × the size, rounded up to 8 (12 px →
 * 384, 13 → 416, 14 → 448). The lists are this wide on every component, so the block is never narrower than this plus
 * its padding: a small component's notes don't wrap to a few words a line, and a wide component's don't run on.
 */
export function notesWidth(fontSize: number): number {
  return Math.ceil((NOTES_EM * fontSize) / 8) * 8;
}

/**
 * The narrowest a do / don't note gets, in px: about 42 characters a line at 14 px, so a note at the 120-character limit
 * takes three lines however small its example.
 */
export const PAIR_NOTE_MIN = 280;

/** The widths the annotation block gives its texts, in px. */
export interface AnnotationWidths {
  /** Each list: notesWidth(fontSize). */
  notes: number;
  /** The do note and the don't note. */
  do: number;
  dont: number;
}

/**
 * The annotation block's text widths for notes of `fontSize` px: every list at notesWidth(fontSize); each do / don't note
 * as wide as its example's copy (rounded up), but at least PAIR_NOTE_MIN and at most the lists' width (the lists' width
 * wins if it's the smaller, below 9 px). An example that isn't there counts as 0 wide.
 */
export function annotationWidths(input: { fontSize: number; do?: number; dont?: number }): AnnotationWidths {
  const notes = notesWidth(input.fontSize);
  const side = (width = 0) => Math.min(Math.max(Math.ceil(width), PAIR_NOTE_MIN), notes);
  return { notes, do: side(input.do), dont: side(input.dont) };
}

// ------------------------------------------------------------ Header card

/** The header card's labels (content.components.header). */
export interface HeaderWords {
  category: string;
  status: string;
  builtFrom: string;
  variants: string;
  summary: string;
  use: string;
  dont: string;
  guidance: string;
  /** Shown where a list is empty ("Built from: none"). */
  none: string;
}

/** What the header card shows: the component, its page, what the build read, and its documentation entry. */
export interface HeaderInput {
  name: string;
  category: string;
  /** The published components its nested instances come from, read from the build. */
  builtFrom: string[];
  variants: Record<string, readonly string[]>;
  doc: { details: string; use: string; dont: string; annotations?: Pick<ComponentAnnotations, "status" | "summary"> };
  /** The documentation target's label (targetLabel). */
  guidance: string;
  /** The allowed status words (content.components.statuses). */
  statuses?: readonly string[];
}

/**
 * The header card's lines, as [layer, text]: category, status (with annotations), built from, variants, summary (the
 * annotations' summary, else the registry's details), use when, don't use when, and the guidance link. Problems: a
 * summary over two sentences, or a status that isn't one of the status words.
 */
export function headerCard(input: HeaderInput, words: HeaderWords): { lines: [string, string][]; problems: string[] } {
  const { name, doc } = input;
  const problems: string[] = [];
  const a = doc.annotations;
  const lines: [string, string][] = [["Category", `${words.category}: ${input.category}`]];
  if (a) {
    lines.push(["Status", `${words.status}: ${a.status}`]);
    const allowed = input.statuses ?? [];
    if (!allowed.includes(a.status)) {
      problems.push(`${name}: status "${a.status}" isn't one of ${allowed.length ? allowed.map((s) => `"${s}"`).join(", ") : "the status words (content.components.statuses has none)"}`);
    }
  }
  lines.push(["Built from", `${words.builtFrom}: ${input.builtFrom.length ? input.builtFrom.join(", ") : words.none}`]);
  const axes = Object.entries(input.variants);
  lines.push(["Variants", `${words.variants}: ${axes.length ? axes.map(([k, values]) => `${k} (${values.join(", ")})`).join(" · ") : words.none}`]);
  const summary = a ? a.summary : doc.details;
  if (a && sentenceCount(a.summary) > 2) problems.push(`${name}: the summary is ${sentenceCount(a.summary)} sentences; at most two`);
  if (summary.trim()) lines.push(["Summary", `${words.summary}: ${summary}`]);
  lines.push(["Use when", `${words.use}: ${doc.use}`]);
  lines.push(["Don't use when", `${words.dont}: ${doc.dont}`]);
  lines.push(["Guidance link", `${words.guidance}: ${input.guidance}`]);
  return { lines, problems };
}

/** Where a header card's guidance link points: the annotations' `guideline`, else the entry's `docs` target. */
export function guidanceTarget<T>(doc: { docs: T; annotations?: { guideline?: T } }): T {
  return doc.annotations?.guideline ?? doc.docs;
}

// ============================================================ pre.11: opt-in layouts
// Every number the plugin writes for pre.11's layouts comes from these functions, and every library check of them has
// its pure core here (the plugin gathers the facts in Figma and hands them over), so Node runs both.

/** A size, and a placed box. */
export interface Size {
  width: number;
  height: number;
}
export interface Box extends Size {
  x: number;
  y: number;
}

/** True if two boxes overlap (touching edges don't). */
export const boxesOverlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** A component's leaf name: the last part of its slash name ("Data/Fund row" → "Fund row"). */
export const leafName = (name: string) => name.slice(name.lastIndexOf("/") + 1);

/** The config's pre.11 switches (`figma`), each off without its key. */
export interface Pre11Config {
  componentSections?: boolean;
  guidanceColumn?: "cards";
  annotationLayout?: "two-column";
  stackSetsWiderThan?: number;
  variantLabels?: boolean;
  pageGroups?: PageGroup[];
  guidance?: "sections";
  pages?: string[];
  componentPages?: { layout?: "annotated" };
}

/**
 * What's wrong with the pre.11 switches together (check:plugin): sections, cards, the annotation layout and variant labels
 * draw on the annotated component pages, so they need `componentPages.layout: "annotated"`; guidance in sections needs
 * the sections; the stacking threshold is a positive width; page groups follow pageOrder's rules.
 */
export function pre11ConfigProblems(figma: Pre11Config): string[] {
  const problems: string[] = [];
  const annotated = figma.componentPages?.layout === "annotated";
  for (const [key, on] of [
    ["componentSections", figma.componentSections],
    ["guidanceColumn", figma.guidanceColumn],
    ["annotationLayout", figma.annotationLayout],
    ["variantLabels", figma.variantLabels],
  ] as const) {
    if (on && !annotated) problems.push(`figma.${key} draws on the annotated component pages: it needs figma.componentPages.layout "annotated"`);
  }
  if (figma.guidance === "sections" && !figma.componentSections) problems.push('figma.guidance "sections" puts each component\'s guidance in its section: it needs figma.componentSections');
  if (figma.stackSetsWiderThan !== undefined && !(figma.stackSetsWiderThan > 0)) problems.push(`figma.stackSetsWiderThan is ${figma.stackSetsWiderThan}; it is a width in px, above 0`);
  if (figma.pageGroups) problems.push(...pageOrder(figma.pageGroups, figma.pages ?? []).problems);
  return problems;
}

/**
 * The roles each opt-in layout draws with, so check:plugin can name a missing one before a build stops on it: `tokens`
 * always, `text` (text-style roles) only when the design system has text styles (`tokens.typography`), and `either`,
 * a list of which one is enough (the cards' fill: `card`, else `panel`). plugin/test/pre11.test.ts reads sections.ts and
 * cards.ts, so a role added there must be added here too.
 */
export const LAYOUT_ROLES: Record<"componentSections" | "guidanceColumn" | "annotationLayout" | "variantLabels", { tokens: string[]; text: string[]; either?: string[] }> = {
  componentSections: { tokens: ["surface", "text", "textMuted", "accent", "spaceMd", "spaceLg", "spaceXl", "space2xl", "space3xl"], text: ["textTitle", "textBody"] },
  guidanceColumn: { tokens: ["text", "textMuted", "accent", "border", "radiusMd", "spaceXs", "spaceMd", "spaceXl"], text: ["textHeading", "textBodyStrong", "textBody", "textLabel"], either: ["card", "panel"] },
  annotationLayout: { tokens: ["text", "border", "accent", "onAccent", "radiusPill", "spaceXs", "spaceLg", "spaceXl"], text: ["textCaption", "textBody", "textBodyStrong"] },
  variantLabels: { tokens: ["text", "textMuted"], text: ["textLabel"] },
};

/**
 * What's missing from the config's roles for the layouts switched on (check:plugin): each role a layout draws with that
 * `roles` doesn't define. Text-style roles count only with text styles (`hasTextStyles`).
 */
export function layoutRoleProblems(figma: Pre11Config, roles: Record<string, string | undefined>, hasTextStyles: boolean): string[] {
  const problems: string[] = [];
  const on = { componentSections: !!figma.componentSections, guidanceColumn: !!figma.guidanceColumn, annotationLayout: !!figma.annotationLayout, variantLabels: !!figma.variantLabels };
  for (const [key, need] of Object.entries(LAYOUT_ROLES) as [keyof typeof LAYOUT_ROLES, (typeof LAYOUT_ROLES)[keyof typeof LAYOUT_ROLES]][]) {
    if (!on[key]) continue;
    for (const role of need.tokens) if (!roles[role]) problems.push(`figma.${key} draws with roles.${role}, which foundry.config.json doesn't define`);
    if (hasTextStyles) for (const role of need.text) if (!roles[role]) problems.push(`figma.${key} draws with roles.${role} (a text style), which foundry.config.json doesn't define`);
    if (need.either && !need.either.some((r) => roles[r])) problems.push(`figma.${key} draws with roles.${need.either.join(" or, without it, roles.")}; foundry.config.json defines neither`);
  }
  return problems;
}

// ------------------------------------------------------------ Component sections: one Figma section per component

/** A component section's padding: 40 at the sides and bottom, 72 at the top (room for Figma's own name label). */
export const SECTION_PAD = { side: 40, top: 72, bottom: 40 };
/** The space between two component sections, one under the other. */
export const SECTION_GAP = 160;

/**
 * Each component section's box, from its row's size, in the page's order: the row plus the padding, one under another
 * SECTION_GAP apart, starting at `start` (the page frame's left edge, SECTION_GAP under it). The row sits at
 * (SECTION_PAD.side, SECTION_PAD.top) inside its section.
 */
export function sectionPlaces(rows: Size[], start: { x: number; y: number } = { x: 0, y: 0 }): Box[] {
  const places: Box[] = [];
  let y = start.y;
  for (const row of rows) {
    const box = { x: start.x, y, width: row.width + SECTION_PAD.side * 2, height: row.height + SECTION_PAD.top + SECTION_PAD.bottom };
    places.push(box);
    y += box.height + SECTION_GAP;
  }
  return places;
}

/** What the section check reads of one documented component on a category page. */
export interface SectionFact {
  component: string;
  /** The names of the Figma sections its component (or set) sits in, innermost first. */
  sections: string[];
  /** The type of its section's parent ("PAGE" at the page's top level). */
  sectionParent?: string;
  /** Its id before the build (absent for a component the build made) and after. */
  idBefore?: string;
  idAfter: string;
}

/**
 * The section check (componentSections): every documented component sits in exactly one section, named after its leaf name, at the
 * page's top level (Figma leaves a section appended to a frame on the page without a word, a probe in real Figma showed), and its id
 * is the one it had before the build (moved, never recreated). The boxes, when given, never overlap.
 */
export function sectionProblems(facts: SectionFact[], boxes: (Box & { name: string })[] = []): string[] {
  const problems: string[] = [];
  for (const f of facts) {
    const leaf = leafName(f.component);
    if (f.sections.length !== 1) problems.push(`${f.component} sits in ${f.sections.length} sections; it sits in exactly one, "${leaf}"`);
    else if (f.sections[0] !== leaf) problems.push(`${f.component} sits in the section "${f.sections[0]}"; its section is "${leaf}"`);
    if (f.sections.length && f.sectionParent !== "PAGE") problems.push(`${f.component}: its section sits in a ${f.sectionParent ?? "nothing"}, not at the page's top level`);
    if (f.idBefore !== undefined && f.idBefore !== f.idAfter) problems.push(`${f.component}: its id changed in the build (${f.idBefore} → ${f.idAfter}); a component is moved, never recreated`);
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (boxesOverlap(boxes[i], boxes[j])) problems.push(`the sections "${boxes[i].name}" and "${boxes[j].name}" overlap`);
  return problems;
}

// ------------------------------------------------------------ The page frame's heading and contents

/** The page frame's heading: the words' pattern with "{category}" replaced ("{category} — Contents" → "Data — Contents"). */
export function contentsHeading(pattern: string, category: string): string {
  return pattern.split("{category}").join(category);
}

/** One line of the page frame's contents: the component, the link's text (its leaf name) and its one-line description. */
export interface ContentsLine {
  component: string;
  label: string;
  description: string;
}

/** The contents of a category page: every component of the page once, in page order, each with its description. */
export function contentsList(components: readonly string[], describe: (name: string) => string): ContentsLine[] {
  return [...new Set(components)].map((component) => ({ component, label: leafName(component), description: describe(component) }));
}

/** The contents column's widths: the name, and the description. */
export const CONTENTS_COLUMNS = { name: 200, description: 520 };

/** What the contents check reads of one contents line: its link and what the link resolves to. */
export interface ContentsFact {
  page: string;
  label: string;
  link?: { type: string; value: string } | null;
  /** The node the link's id resolves to, if any. */
  target?: { type: string; name: string; page: string } | null;
}

/** The contents check (componentSections): every contents line's link is a NODE link to the section of the same name on its page. */
export function contentsProblems(facts: ContentsFact[]): string[] {
  const problems: string[] = [];
  for (const f of facts) {
    const where = `${f.page} — Contents: "${f.label}"`;
    if (!f.link) problems.push(`${where} has no link`);
    else if (f.link.type !== "NODE") problems.push(`${where} links to a ${f.link.type}, not to its section`);
    else if (!f.target) problems.push(`${where} links to ${f.link.value}, which doesn't exist`);
    else if (f.target.type !== "SECTION" || f.target.name !== f.label || f.target.page !== f.page) {
      problems.push(`${where} links to the ${f.target.type} "${f.target.name}" on ${f.target.page}, not to its section on ${f.page}`);
    }
  }
  return problems;
}

// ------------------------------------------------------------ The guidance column in four cards

/** A component's Definition card words (format/docs.ts DocDefinition, by shape). */
export interface DefinitionWords {
  variantNotes?: Record<string, Record<string, string>>;
  propertyNotes?: Record<string, string>;
  variantFoot?: string;
  parts?: string[];
  behavior?: string[];
  layout?: string[];
}

/** The cards' titles and labels (content.components.cards). */
export interface CardWords {
  description: string;
  definition: string;
  usage: string;
  code: string;
  category: string;
  status: string;
  builtFrom: string;
  properties: string;
  parts: string;
  behavior: string;
  layout: string;
  use: string;
  dont: string;
  related: string;
  /** The text of the Storybook link, the In code card's last line. */
  storybook: string;
  none: string;
  /** The Definition's sub-heading over the variants (the others are `properties`, `parts`, `behavior`, `layout`). */
  variants: string;
  /** Each property type's name, by Figma's type (TEXT, BOOLEAN, INSTANCE_SWAP, SLOT); a type not named shows as itself. */
  propertyTypes: Record<string, string>;
}

/**
 * A block of a card: an optional sub-heading (small capitals, muted), an optional label, then its lines (one text),
 * bulleted or not; `url` makes the text a link. A block with `rows` is drawn as two columns instead, a row frame for
 * each pair: the label `labelWidth` wide (muted, or strong), the value filling the rest; with `rules`, each row has a
 * hairline above it. Its `lines` are then each row as rowLines writes it, which is how the cards check reads the drawn
 * rows.
 */
export interface CardBlock {
  layer: string;
  heading?: string;
  label?: string;
  lines: string[];
  bullets: boolean;
  url?: string;
  rows?: CardRow[];
  /** The label column's width (CARD_LABELS) and look, and the space between rows (a role), for a block with rows. */
  labelWidth?: number;
  labelStrong?: boolean;
  rowGap?: "spaceXs" | "spaceMd";
  rules?: boolean;
}

/**
 * One row of a two-column block: a label and its value (empty when there's no note). `type` is a property's type
 * name, shown small and muted after the label; a `group` row's label is a type name (small, muted) and its value the
 * properties of that type, which goes under the label when it doesn't fit beside it on one line (rowStacks).
 */
export interface CardRow {
  label: string;
  value: string;
  type?: string;
  group?: boolean;
}

/**
 * The label columns' widths, as the approved pictures draw them: the Description card's facts and the Usage guidance
 * card's lines 120, the Definition's values (with their notes) 200, the annotation block's Key settings 160.
 */
export const CARD_LABELS = { facts: 120, usage: 120, values: 200, settings: 160 };

/** A two-column block's lines, as the cards check reads them: "label[ type]<TAB>value", or the label alone. */
export const rowLines = (rows: readonly CardRow[]) => rows.map((r) => `${r.label}${r.type ? ` ${r.type}` : ""}${r.value ? `\t${r.value}` : ""}`);

/**
 * Whether a group row's value goes under its label: when, set on one line, it's wider than the value column (the
 * block's inside less the label column and the gap between them).
 */
export const rowStacks = (valueWidth: number, inside: number, labelWidth: number, gap: number) => valueWidth > inside - labelWidth - gap;

/** A two-column block. */
function rowsBlock(layer: string, rows: CardRow[], o: { heading?: string; label?: string; labelWidth: number; labelStrong?: boolean; rowGap: "spaceXs" | "spaceMd"; rules?: boolean }): CardBlock {
  const block: CardBlock = { layer, label: o.label, lines: rowLines(rows), bullets: false, rows, labelWidth: o.labelWidth, labelStrong: o.labelStrong, rowGap: o.rowGap };
  if (o.heading) block.heading = o.heading;
  if (o.rules) block.rules = true;
  return block;
}

/** The order property types are grouped in; any other type follows. */
const TYPE_ORDER = ["TEXT", "BOOLEAN", "INSTANCE_SWAP", "SLOT"];

export interface GuidanceCard {
  /** The card's frame name ("Card/Description"). */
  layer: string;
  title: string;
  blocks: CardBlock[];
}

/** What the cards show of a component: its page, what the build read, its definition and its documentation entry. */
export interface CardsInput {
  name: string;
  category: string;
  builtFrom: string[];
  variants: Record<string, readonly string[]>;
  properties: readonly { name: string; type?: string }[];
  doc: {
    description: string;
    details: string;
    use: string;
    dont: string;
    definition?: DefinitionWords;
    code?: readonly string[];
    annotations?: { status: string; summary: string };
  };
  /** The documentation targets' labels (targetLabel) of the entry's `related`. */
  related: string[];
  /** The component's Storybook page, when the documentation links point at Storybook (DOCS_TARGET "storybook"). */
  storybook?: string;
  statuses?: readonly string[];
}

/**
 * The Definition card's blocks, as the approved picture: under the sub-heading `variants`, each axis (its name as the
 * label) with its values, then a foot line; under `properties`, the properties; then `parts`, `behavior` and `layout`
 * as bullet lines under their sub-headings. An axis with notes is two columns with rules (each value, then its note;
 * a value without a note keeps its row), without notes a bullet list. Properties are always two columns with rules:
 * one with a note shows its name and type name, then the note; the others are grouped by type, a row per type (its
 * name, then the properties of that type).
 */
function definitionBlocks(input: CardsInput, words: CardWords): CardBlock[] {
  const d = input.doc.definition;
  const blocks: CardBlock[] = [];
  const typeName = (t: string | undefined) => (t ? words.propertyTypes[t] ?? t : "");
  for (const [i, [axis, values]] of Object.entries(input.variants).entries()) {
    const notes = d?.variantNotes?.[axis];
    const heading = i === 0 ? words.variants : undefined;
    if (notes && Object.keys(notes).length) {
      blocks.push(rowsBlock(`Variants/${axis}`, values.map((v) => ({ label: v, value: notes[v] ?? "" })), { heading, label: axis, labelWidth: CARD_LABELS.values, labelStrong: true, rowGap: "spaceXs", rules: true }));
    } else {
      const block: CardBlock = { layer: `Variants/${axis}`, label: axis, lines: [...values], bullets: true };
      if (heading) block.heading = heading;
      blocks.push(block);
    }
  }
  if (d?.variantFoot) blocks.push({ layer: "Variants foot", lines: [d.variantFoot], bullets: false });
  if (input.properties.length) {
    const notes = d?.propertyNotes ?? {};
    const rows: CardRow[] = input.properties.filter((p) => notes[p.name]).map((p) => ({ label: p.name, type: typeName(p.type) || undefined, value: notes[p.name] }));
    const plain = input.properties.filter((p) => !notes[p.name]);
    const types = [...new Set(plain.map((p) => p.type ?? ""))].sort((a, b) => (TYPE_ORDER.indexOf(a) + 1 || 99) - (TYPE_ORDER.indexOf(b) + 1 || 99));
    for (const t of types) rows.push({ label: typeName(t) || words.none, value: plain.filter((p) => (p.type ?? "") === t).map((p) => p.name).join(", "), group: true });
    for (const r of rows) if (!r.type) delete r.type;
    blocks.push(rowsBlock("Properties", rows, { heading: words.properties, labelWidth: CARD_LABELS.values, labelStrong: true, rowGap: "spaceXs", rules: true }));
  }
  if (!d) {
    if (input.doc.details.trim()) blocks.push({ layer: "Details", lines: [input.doc.details], bullets: false });
    return blocks;
  }
  for (const [layer, heading, lines] of [["Parts", words.parts, d.parts], ["Behavior", words.behavior, d.behavior], ["Layout", words.layout, d.layout]] as const) {
    if (lines?.length) blocks.push({ layer, heading, lines: [...lines], bullets: true });
  }
  return blocks;
}

/**
 * The guidance column's four cards, each drawn only when it has something in it: Description (the summary — the
 * annotations' summary, else the description —, category, status, built from), Definition (variants, properties, parts,
 * behavior, layout; without `definition`, the variants and properties from the definitions and then `details` word for
 * word), Usage guidance (use when, don't use when, related) and In code (its lines, then the Storybook link when the
 * documentation links point there; no "Full guidance" line while they point into Figma). Problems: definitionProblems,
 * a status that isn't one of the status words, a summary over two sentences.
 */
export function guidanceCards(input: CardsInput, words: CardWords): { cards: GuidanceCard[]; problems: string[] } {
  const { name, doc } = input;
  const a = doc.annotations;
  const problems: string[] = [...definitionProblems(name, doc.definition, { variants: input.variants, properties: input.properties })];
  if (a) {
    const allowed = input.statuses ?? [];
    if (!allowed.includes(a.status)) problems.push(`${name}: status "${a.status}" isn't one of ${allowed.length ? allowed.map((s) => `"${s}"`).join(", ") : "the status words (content.components.statuses has none)"}`);
    if (sentenceCount(a.summary) > 2) problems.push(`${name}: the summary is ${sentenceCount(a.summary)} sentences; at most two`);
  }
  const facts: CardRow[] = [{ label: words.category, value: input.category }];
  if (a) facts.push({ label: words.status, value: a.status });
  facts.push({ label: words.builtFrom, value: input.builtFrom.length ? input.builtFrom.join(", ") : words.none });
  const summary = a ? a.summary : doc.description;
  const description: CardBlock[] = [];
  if (summary.trim()) description.push({ layer: "Summary", lines: [summary], bullets: false });
  description.push(rowsBlock("Facts", facts, { labelWidth: CARD_LABELS.facts, rowGap: "spaceXs" }));
  const usageRows: CardRow[] = [{ label: words.use, value: doc.use }, { label: words.dont, value: doc.dont }];
  if (input.related.length) usageRows.push({ label: words.related, value: input.related.join(", ") });
  const usage: CardBlock[] = [rowsBlock("Usage", usageRows, { labelWidth: CARD_LABELS.usage, rowGap: "spaceMd" })];
  const code: CardBlock[] = [];
  if (doc.code?.length) code.push({ layer: "Code", lines: [...doc.code], bullets: true });
  if (input.storybook) code.push({ layer: "Storybook link", lines: [words.storybook], bullets: false, url: input.storybook });
  const cards: GuidanceCard[] = [
    { layer: "Card/Description", title: words.description, blocks: description },
    { layer: "Card/Definition", title: words.definition, blocks: definitionBlocks(input, words) },
    { layer: "Card/Usage guidance", title: words.usage, blocks: usage },
    { layer: "Card/In code", title: words.code, blocks: code },
  ].filter((c) => c.blocks.some((b) => b.lines.length));
  return { cards, problems };
}

/**
 * What's wrong with a component's `definition`, without Figma: every note names a variant value or a property that
 * exists, and isn't empty; no list has an empty line; and, as the card is drawn, every variant value and every
 * property appears exactly once in the Definition.
 */
export function definitionProblems(name: string, d: DefinitionWords | undefined, def: { variants: Record<string, readonly string[]>; properties: readonly { name: string }[] }): string[] {
  const problems: string[] = [];
  const props = def.properties.map((p) => p.name);
  for (const [axis, notes] of Object.entries(d?.variantNotes ?? {})) {
    const values = def.variants[axis];
    if (!values) {
      problems.push(`${name}: a variant note names the property "${axis}", which isn't a variant property of ${name} (${Object.keys(def.variants).join(", ") || "it has none"})`);
      continue;
    }
    for (const [value, note] of Object.entries(notes)) {
      if (!values.includes(value)) problems.push(`${name}: a variant note names ${axis}=${value}, which isn't one of its values (${values.join(", ")})`);
      else if (!note.trim()) problems.push(`${name}: the note for ${axis}=${value} is empty`);
    }
  }
  for (const [prop, note] of Object.entries(d?.propertyNotes ?? {})) {
    if (!props.includes(prop)) problems.push(`${name}: a property note names "${prop}", which isn't a property of ${name} (${props.join(", ") || "it has none"})`);
    else if (!note.trim()) problems.push(`${name}: the note for the property "${prop}" is empty`);
  }
  for (const key of ["parts", "behavior", "layout"] as const) {
    for (const [i, line] of (d?.[key] ?? []).entries()) if (!line.trim()) problems.push(`${name}: ${key} line ${i + 1} is empty`);
  }
  if (d?.variantFoot !== undefined && !d.variantFoot.trim()) problems.push(`${name}: the variants' foot line is empty`);
  // Coverage, as drawn: each value once in its axis's block, each property once in Properties.
  const placeholder: CardWords = { description: "", definition: "", usage: "", code: "", category: "", status: "", builtFrom: "", properties: "Properties", parts: "", behavior: "", layout: "", use: "", dont: "", related: "", storybook: "", none: "", variants: "", propertyTypes: {} };
  const blocks = definitionBlocks({ name, category: "", builtFrom: [], variants: def.variants, properties: def.properties, doc: { description: "", details: "", use: "", dont: "", definition: d } , related: [] }, placeholder);
  // What a block shows by name: a row's label (a group row's value lists its properties), or a bullet line.
  const shown = (b: CardBlock | undefined): string[] => {
    if (!b?.rows) return b?.lines ?? [];
    const out: string[] = [];
    for (const r of b.rows) out.push(...(r.group ? r.value.split(", ") : [r.label]));
    return out;
  };
  for (const [axis, values] of Object.entries(def.variants)) {
    const items = shown(blocks.find((b) => b.layer === `Variants/${axis}`));
    for (const v of new Set(values)) {
      const n = items.filter((l) => l === v).length;
      if (n !== 1) problems.push(`${name}: the Definition shows ${axis}=${v} ${n} times; exactly once`);
    }
  }
  const propItems = shown(blocks.find((b) => b.layer === "Properties"));
  for (const p of props) {
    const n = propItems.filter((l) => l === p).length;
    if (n !== 1) problems.push(`${name}: the Definition shows the property "${p}" ${n} times; exactly once`);
  }
  return problems;
}

/** What the cards check reads of one drawn text: its card, its layer, its characters, which lines are bulleted, its width. */
export interface CardTextFact {
  card: string;
  layer: string;
  characters: string;
  bullets: boolean[];
  width: number;
}

/**
 * A frame's inside width: its width less its side padding, and less its stroke on both sides when Figma counts strokes in
 * the layout (a card's 1 px border does: 720 − 12 − 12 − 2 = 694).
 */
export function insideWidth(f: { width: number; paddingLeft: number; paddingRight: number; strokeWeight?: number; strokesIncludedInLayout?: boolean }): number {
  return f.width - f.paddingLeft - f.paddingRight - (f.strokesIncludedInLayout ? 2 * (f.strokeWeight ?? 0) : 0);
}

/**
 * The cards check (guidanceColumn "cards"): the drawn cards are exactly the registry's (no card missing, none stale), each block's text
 * equals its lines, its bullet lines are bulleted (Figma resets them when the characters change), and each
 * text is as wide as its card's inside (`width`, within 1 px).
 */
export function cardProblems(component: string, expected: GuidanceCard[], drawn: { cards: string[]; texts: CardTextFact[] }, width: number): string[] {
  const problems: string[] = [];
  const want = expected.map((c) => c.layer);
  if (JSON.stringify(drawn.cards) !== JSON.stringify(want)) problems.push(`${component}: the cards are [${drawn.cards.join(", ")}], the registry gives [${want.join(", ")}]`);
  for (const card of expected) {
    for (const block of card.blocks) {
      const t = drawn.texts.find((x) => x.card === card.layer && x.layer === block.layer);
      const chars = block.lines.join("\n");
      if (!t) {
        problems.push(`${component}: the ${card.title} card has no text "${block.layer}"`);
        continue;
      }
      if (t.characters !== chars) problems.push(`${component}: the ${card.title} card's "${block.layer}" reads ${JSON.stringify(t.characters)}; the registry gives ${JSON.stringify(chars)}`);
      else if (t.bullets.some((b) => b !== block.bullets)) problems.push(`${component}: the ${card.title} card's "${block.layer}" ${block.bullets ? "has lines without their bullets" : "has bullets it shouldn't"}`);
      if (Math.abs(t.width - width) > 1) problems.push(`${component}: the ${card.title} card's "${block.layer}" is ${Math.round(t.width * 100) / 100} wide; ${width}, the card's inside`);
    }
  }
  return problems;
}

// ------------------------------------------------------------ The annotation block's right column

/** The two-column annotation block: numbered circles beside notes 448 wide; the right column 448 to 720 wide, 32 from the notes. */
export const RIGHT_COLUMN = { circle: 20, circleGap: 8, notes: 448, minGap: 32, rightMin: 448, rightMax: 720 };

/**
 * Where the two-column block's right column (key settings, accessibility, wording) starts and how wide it is, measured from the
 * block's content edge: x = max(notesEnd + 32, the example's center line), width = max(448, min(720, the example's right
 * edge − x)), where notesEnd = circle + gap + notes = 476. `gap` is the space between the notes and the column.
 */
export function annotationColumns(example: { left: number; width: number }): { notesEnd: number; x: number; width: number; gap: number } {
  const notesEnd = RIGHT_COLUMN.circle + RIGHT_COLUMN.circleGap + RIGHT_COLUMN.notes;
  const x = Math.max(notesEnd + RIGHT_COLUMN.minGap, example.left + example.width / 2);
  const width = Math.max(RIGHT_COLUMN.rightMin, Math.min(RIGHT_COLUMN.rightMax, example.left + example.width - x));
  return { notesEnd, x, width, gap: x - notesEnd };
}

/** Do and Don't stacked under a wide example (wider than tall), side by side for a tall one. */
export const pairStacked = (example: Size) => example.width > example.height;

/** The annotation-columns check (annotationLayout "two-column"): the block's right column starts where annotationColumns says, within 1 px. */
export function columnProblems(facts: { component: string; example: { left: number; width: number }; rightX: number; rightWidth: number }[]): string[] {
  const problems: string[] = [];
  for (const f of facts) {
    const want = annotationColumns(f.example);
    if (Math.abs(f.rightX - want.x) > 1) problems.push(`${f.component}: the annotation block's right column starts at ${f.rightX}; ${want.x} (annotationColumns)`);
    if (Math.abs(f.rightWidth - want.width) > 1) problems.push(`${f.component}: the annotation block's right column is ${f.rightWidth} wide; ${want.width} (annotationColumns)`);
  }
  return problems;
}

// ------------------------------------------------------------ Side markers

/** The numbers of a component's markers: the top markers 1 to n, then the side markers n + 1 onwards. */
export function markerNumbers(a: { markers: readonly unknown[]; sideMarkers?: readonly unknown[] }): { top: number[]; side: number[] } {
  const top = a.markers.map((_, i) => i + 1);
  return { top, side: (a.sideMarkers ?? []).map((_, i) => a.markers.length + i + 1) };
}

/** The side markers' strip: 40 wide, beside the copy, never inside the instance. */
export const SIDE_STRIP = 40;

// ------------------------------------------------------------ Wide sets stack

/** The column property a set is laid out with: `columnProp`, or "" (one column) when its grid would be wider than `threshold`. */
export function stackedColumnProp(items: LayoutItem[], columnProp: string, threshold?: number, pad = 16, gap = 16): string {
  if (threshold === undefined || columnProp === "") return columnProp;
  return variantLayout(items, columnProp, pad, gap).width > threshold ? "" : columnProp;
}

/**
 * The set-layout check (stackSetsWiderThan, and every set under it): a set's variants don't overlap and sit inside its padding (`pad`),
 * stacked or not. `variants` are the variants' boxes in the set; `set` is its size.
 */
export function setLayoutProblems(name: string, variants: (Box & { name: string })[], set: Size, pad = 16): string[] {
  const problems: string[] = [];
  for (let i = 0; i < variants.length; i++)
    for (let j = i + 1; j < variants.length; j++)
      if (boxesOverlap(variants[i], variants[j])) problems.push(`${name}: the variants "${variants[i].name}" and "${variants[j].name}" overlap`);
  for (const v of variants) {
    if (v.x < pad - 0.01 || v.y < pad - 0.01 || v.x + v.width > set.width - pad + 0.01 || v.y + v.height > set.height - pad + 0.01) problems.push(`${name}: the variant "${v.name}" isn't inside the set's ${pad} px padding`);
  }
  return problems;
}

// ------------------------------------------------------------ Variant labels

/**
 * Variant labels' spacing: 12 from the set to the row labels, 24 from the column labels to the set, 16 px lines, 4
 * between the axis and the values (and between two lines of column labels); column labels on one line keep `clear`
 * (8) between them, else they alternate over two lines.
 */
export const LABELS = { rowGap: 12, above: 24, line: 16, axisGap: 4, cornerGap: 8, clear: 8 };

/**
 * Whether a set's column labels must alternate over two lines: some label (its drawn width) would come closer than
 * LABELS.clear to the next column's start. `colX` are the columns' starts, `widths` the labels' widths, in order.
 */
export function columnLabelsCrowded(colX: readonly number[], widths: readonly number[]): boolean {
  for (let i = 0; i + 1 < colX.length; i++) if (colX[i] + (widths[i] ?? 0) + LABELS.clear > colX[i + 1]) return true;
  return false;
}

export interface VariantLabel {
  kind: "columnAxis" | "column" | "rowAxis" | "row";
  text: string;
  x: number;
  y: number;
  /** The span it labels: along x for a column, along y for a row (in the frame's coordinates). */
  span?: [number, number];
}

/**
 * A set's labels, in the "Variants/<name>" frame's coordinates, following its grid (variantGrid): with two or more
 * columns, the column property's name, then a label above each column (left-aligned to it), LABELS.above over the set;
 * with two or more rows, the row properties' names in the corner, then a label left of each row, LABELS.rowGap from the
 * set, level with the row's top line (top + (min(row height, 40) − 16) / 2). A row of two or more properties reads
 * "Axis=value, Axis=value", as Figma names the variant. A single variant gets none. `rowLabelWidth` is the widest row
 * label as drawn (the corner's included). `columnWidths`, the column labels as drawn, in order: when they're crowded
 * (columnLabelsCrowded), the column labels alternate over two lines (the first, third, … on the line nearer the set),
 * each still at its column's start, and the axis name goes above both. Returns the labels and where the set goes.
 */
export function variantLabels(items: LayoutItem[], columnProp: string, rowLabelWidth: number, pad = 16, gap = 16, columnWidths?: readonly number[]): { labels: VariantLabel[]; set: { x: number; y: number } } {
  const g = variantGrid(items, columnProp, pad, gap);
  const hasCols = columnProp !== "" && g.cols.length > 1;
  const hasRows = g.rows.length > 1;
  const twoLines = hasCols && !!columnWidths && columnLabelsCrowded(g.colX, columnWidths);
  const set = {
    x: hasRows ? rowLabelWidth + LABELS.rowGap : 0,
    y: hasCols ? LABELS.line * (twoLines ? 3 : 2) + LABELS.axisGap * (twoLines ? 2 : 1) + LABELS.above : hasRows ? LABELS.line + LABELS.cornerGap : 0,
  };
  const labels: VariantLabel[] = [];
  if (hasCols) {
    const near = set.y - LABELS.above - LABELS.line;
    const far = near - LABELS.axisGap - LABELS.line;
    labels.push({ kind: "columnAxis", text: columnProp, x: set.x + pad, y: (twoLines ? far : near) - LABELS.axisGap - LABELS.line });
    g.cols.forEach((c, i) => labels.push({ kind: "column", text: c, x: set.x + g.colX[i], y: twoLines && i % 2 === 1 ? far : near, span: [set.x + g.colX[i], set.x + g.colX[i] + g.colW[i]] }));
  }
  if (hasRows) {
    labels.push({ kind: "rowAxis", text: g.rowAxes.join(" · "), x: 0, y: set.y - (hasCols ? LABELS.above : LABELS.cornerGap) - LABELS.line });
    g.rows.forEach((r, i) => {
      const text = g.rowAxes.length === 1 ? r.slice(r.indexOf("=") + 1) : r;
      const top = set.y + g.rowY[i];
      labels.push({ kind: "row", text, x: 0, y: top + (Math.min(g.rowH[i], 40) - LABELS.line) / 2, span: [top, top + g.rowH[i]] });
    });
  }
  return { labels, set };
}

/** What the labels check reads of one drawn label: its text, kind, box and span (in the Variants frame). */
export interface LabelFact extends Box {
  kind: VariantLabel["kind"];
  text: string;
  span?: [number, number];
}

/**
 * The labels check (variantLabels): the labels are the ones variantLabels gives (the same texts, in order), each column
 * label starts at its column's start and each row label's center lies within its row's span (within 0.5 px), no label
 * overlaps the set, and no two labels overlap.
 */
export function labelProblems(component: string, expected: VariantLabel[], drawn: LabelFact[], set: Box): string[] {
  const problems: string[] = [];
  const want = expected.map((l) => `${l.kind}:${l.text}`), got = drawn.map((l) => `${l.kind}:${l.text}`);
  if (JSON.stringify(want) !== JSON.stringify(got)) problems.push(`${component}: the variant labels are [${got.join(", ")}]; the definitions give [${want.join(", ")}]`);
  const r = (n: number) => Math.round(n * 100) / 100;
  for (const l of drawn) {
    if (l.span && l.kind === "column") {
      if (Math.abs(l.x - l.span[0]) > 0.5) problems.push(`${component}: the label "${l.text}" starts at ${r(l.x)}, not at its column's start ${r(l.span[0])}`);
    } else if (l.span) {
      const center = l.y + l.height / 2;
      if (center < l.span[0] - 0.5 || center > l.span[1] + 0.5) problems.push(`${component}: the label "${l.text}" is centered at ${r(center)}, outside its row's span ${r(l.span[0])}–${r(l.span[1])}`);
    }
    if (boxesOverlap(l, set)) problems.push(`${component}: the label "${l.text}" overlaps the set`);
  }
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) if (boxesOverlap(drawn[i], drawn[j])) problems.push(`${component}: the labels "${drawn[i].text}" and "${drawn[j].text}" overlap`);
  }
  return problems;
}

// ------------------------------------------------------------ Page groups

/** A group of library pages, with an optional label (a label page opens the group). */
export interface PageGroup {
  label?: string;
  pages: string[];
}

/** A page divider in a page order. */
export const DIVIDER = "---";

/** A label page's name: a diamond and the label in capitals ("Components" → "❖ COMPONENTS"). */
export const labelPageName = (label: string) => `❖ ${label.toUpperCase()}`;

/**
 * The page order from `figma.pageGroups`: a divider before each group after the first; a label page before the pages of
 * a labelled group of two or more pages (a group of one page gets no label). Problems: the groups' pages, in order, are
 * exactly `figma.pages`; no group is empty; no label page has a library page's name.
 */
export function pageOrder(groups: PageGroup[], library: readonly string[]): { order: string[]; labels: string[]; problems: string[] } {
  const problems: string[] = [];
  const order: string[] = [];
  const labels: string[] = [];
  for (const [i, g] of groups.entries()) {
    if (!g.pages.length) problems.push(`figma.pageGroups: group ${i + 1}${g.label ? ` ("${g.label}")` : ""} has no pages`);
    if (i > 0) order.push(DIVIDER);
    if (g.label && g.pages.length > 1) {
      const name = labelPageName(g.label);
      if (library.includes(name)) problems.push(`figma.pageGroups: the label page "${name}" has a library page's name`);
      labels.push(name);
      order.push(name);
    }
    order.push(...g.pages);
  }
  const listed = ([] as string[]).concat(...groups.map((g) => g.pages));
  if (JSON.stringify(listed) !== JSON.stringify([...library])) {
    problems.push(`figma.pageGroups lists [${listed.join(", ")}]; it lists figma.pages exactly, in order: [${library.join(", ")}]`);
  }
  return { order, labels, problems };
}

/** The page-order check (pageGroups): the file's first pages are the planned order, and every label page is empty. */
export function pageOrderProblems(order: readonly string[], actual: readonly string[], labelPages: { name: string; children: number }[]): string[] {
  const problems: string[] = [];
  const head = actual.slice(0, order.length);
  if (JSON.stringify(head) !== JSON.stringify([...order])) problems.push(`the pages start [${head.join(", ")}]; figma.pageGroups gives [${order.join(", ")}]`);
  for (const p of labelPages) if (p.children) problems.push(`the label page "${p.name}" holds ${p.children} layer(s); a label page is empty`);
  return problems;
}

// ------------------------------------------------------------ Guidance in its section

/** The Guidelines page's sections in order: the design system's own (the hook's), then "Component usage" unless guidance is in sections. */
export function guidelinesSections(hook: readonly string[], componentUsage: string | undefined, guidance?: "sections"): string[] {
  return componentUsage !== undefined && guidance !== "sections" ? [...hook, componentUsage] : [...hook];
}

/** What the guidance check reads of one documented component. */
export interface GuidanceFact {
  component: string;
  /** True if its section holds its guidance column (the frame "Guidance", with something in it). */
  inSection: boolean;
  /** For a documentation link into the file: the name and type of the node it opens (null if it opens none). */
  link?: { type: string; name: string } | null;
}

/** The guidance check (guidance "sections"): every documented component has its guidance in its own section, and a link into the file opens that section. */
export function guidanceProblems(facts: GuidanceFact[]): string[] {
  const problems: string[] = [];
  for (const f of facts) {
    const leaf = leafName(f.component);
    if (!f.inSection) problems.push(`${f.component}: its section "${leaf}" holds no guidance (its "Guidance" column is missing or empty)`);
    if (f.link === null) problems.push(`${f.component}: its documentation link opens nothing`);
    else if (f.link && (f.link.type !== "SECTION" || f.link.name !== leaf)) problems.push(`${f.component}: its documentation link opens the ${f.link.type} "${f.link.name}", not its section "${leaf}"`);
  }
  return problems;
}

// ------------------------------------------------------------ The cover's scaled instance and callouts

/** The cover's callouts: 32 px circles 4 apart, a 40 px line to the card, a text block 440 wide, 16 from the circle. */
export const CALLOUT = { circle: 32, gap: 4, line: 40, textWidth: 440, textGap: 16 };

/**
 * Where a scaled instance goes on the cover: scaled to the root's height less `vpad` above and below, its right edge
 * `right` from the root's, centered vertically. `scale` is relative to the instance's size now (rescale multiplies).
 */
export function scaledPlacement(input: { width: number; height: number; rootWidth: number; rootHeight: number; vpad: number; right: number }): Box & { scale: number } {
  const scale = (input.rootHeight - 2 * input.vpad) / input.height;
  const width = input.width * scale, height = input.height * scale;
  return { scale, width, height, x: input.rootWidth - input.right - width, y: (input.rootHeight - height) / 2 };
}

/**
 * How far right a block reaches: its own right edge, or its widest child's when one runs past it (a text at its natural
 * width can be wider than the frame holding it). `children` are in the block's coordinates.
 */
export function reachRight(block: { x: number; width: number }, children: readonly { x: number; width: number }[]): number {
  return block.x + Math.max(block.width, ...children.map((c) => c.x + c.width));
}

/**
 * The callouts beside a placed card: for each part's vertical center (in the card, already scaled), a circle placed by
 * markerEdges (CALLOUT.gap apart), a line from it to the card's edge, and a right-aligned text block left of the circle.
 * Problems: a text block that reaches `titleRight` (how far the title block reaches, reachRight).
 */
export function calloutPlaces(card: Box, centers: number[], titleRight: number): { circles: Box[]; lines: Box[]; texts: Box[]; problems: string[] } {
  const { edges } = markerEdges(centers, card.height, CALLOUT.circle, CALLOUT.gap);
  const circleX = card.x - CALLOUT.line - CALLOUT.circle;
  const textX = circleX - CALLOUT.textGap - CALLOUT.textWidth;
  const circles = edges.map((e) => ({ x: circleX, y: card.y + e, width: CALLOUT.circle, height: CALLOUT.circle }));
  const lines = edges.map((e) => ({ x: circleX + CALLOUT.circle, y: card.y + e + CALLOUT.circle / 2 - 1, width: CALLOUT.line - 4, height: 2 }));
  const texts = edges.map((e) => ({ x: textX, y: card.y + e, width: CALLOUT.textWidth, height: CALLOUT.circle }));
  const problems = textX < titleRight ? [`the callouts' text starts at ${Math.round(textX * 100) / 100}, inside the title block (its right edge ${titleRight})`] : [];
  return { circles, lines, texts, problems };
}

/** The cover check (placeScaled and callouts): the cover frame's size, its instance linked to its main, and every callout's layer found. */
export function coverProblems(f: { width: number; height: number; expected: Size; linked?: boolean; callouts: { layer: string; found: boolean }[] }): string[] {
  const problems: string[] = [];
  if (f.width !== f.expected.width || f.height !== f.expected.height) problems.push(`the cover frame is ${f.width} × ${f.height}; ${f.expected.width} × ${f.expected.height}`);
  if (f.linked === false) problems.push("the cover's instance isn't linked to its main component");
  for (const c of f.callouts) if (!c.found) problems.push(`the cover's callout "${c.layer}" found no such layer in the instance`);
  return problems;
}
