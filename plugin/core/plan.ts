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
  const positions = items.map((item) => {
    const c = cols.indexOf(colOf(item.props));
    const r = rows.indexOf(rowOf(item.props));
    return {
      x: pad + colW.slice(0, c).reduce((a, b) => a + b + gap, 0),
      y: pad + rowH.slice(0, r).reduce((a, b) => a + b + gap, 0),
    };
  });
  const width = pad * 2 + colW.reduce((a, b) => a + b, 0) + gap * (cols.length - 1);
  const height = pad * 2 + rowH.reduce((a, b) => a + b, 0) + gap * (rows.length - 1);
  return { positions, width, height };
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
