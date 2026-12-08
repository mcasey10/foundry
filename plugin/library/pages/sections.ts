// pre.11's component sections (`figma.componentSections`), the page frame's contents and the variant labels
// (`figma.variantLabels`). Each component's documentation lives in its own Figma section at the top level of its
// category page (Figma's editor won't hold a section in a frame, and a section appended to one stays on the page without
// a word, as a probe in real Figma showed), named after the component's leaf name:
//
//   <section "Fund row">                      the role surface's fill, pinned to figma.pinModes; 40 / 40 / 72 around its row
//     Row/<title>                             the title, then two columns 64 apart
//       Title
//       Columns
//         Guidance                            the cards or the header card
//         Right                               the set (in "Variants/<name>" with its labels), Examples, Annotations
//
// Sections, rows and columns are matched by name and updated in place; a set (and the examples row and annotation block
// of pre.10's layout) is moved in, never recreated, so ids and instances stay (the probe confirmed it). The sections are placed one
// under another (plan.ts sectionPlaces) under the page frame, which holds the heading ("<Category> — Contents"), the
// page's intro and the contents: each component's name, linked to its section, and its one-line description.

import { Kit, bindFill, pinModes, pluginKey } from "../../core/helpers";
import { ensureFrame, ensureText, prune, extent, COLUMN_PROP_KEY } from "../../core/ensure";
import { created, warn } from "../../core/log";
import { roleVar, roleStyle } from "../../core/roles";
import { setup } from "../../core/setup";
import {
  CONTENTS_COLUMNS,
  SECTION_GAP,
  SECTION_PAD,
  contentsList,
  leafName,
  sectionPlaces,
  variantLabels,
  type LayoutItem,
  type VariantLabel,
} from "../../core/plan";

/** The gap between the guidance column and the right column. */
const COLUMN_GAP = 64;

/** A component section's parts. */
export interface SectionParts {
  section: SectionNode;
  row: FrameNode;
  guidance: FrameNode;
  right: FrameNode;
}

/** A section on a page, at its top level, by name. */
const sectionNamed = (page: PageNode, name: string) => page.children.find((n): n is SectionNode => n.type === "SECTION" && n.name === name);

/**
 * Pins a section to figma.pinModes, as the page frames are. Sections take explicit modes at run time (the probe),
 * though typings 1.139.0 don't declare it, so the call is guarded.
 */
function pinSection(kit: Kit, section: SectionNode) {
  if (typeof (section as unknown as { setExplicitVariableModeForCollection?: unknown }).setExplicitVariableModeForCollection === "function") {
    pinModes(kit, section as unknown as FrameNode);
  }
}

/** The section `title` on `page` and its row, columns and title, made if missing and updated in place. */
export async function ensureComponentSection(kit: Kit, page: PageNode, title: string): Promise<SectionParts> {
  let section = sectionNamed(page, title);
  if (!section) {
    section = figma.createSection();
    page.appendChild(section);
    section.name = title;
    created(`Section ${title} on ${page.name}`);
  }
  if (section.getPluginData(pluginKey()) !== "generated") section.setPluginData(pluginKey(), "generated");
  bindFill(section, roleVar(kit, "surface"));
  pinSection(kit, section);
  // The approved spacing, from the roles: the title 24 over the columns (space2xl), the cards 16 apart (spaceXl), the
  // right column's set, examples and annotations 32 apart (space3xl).
  const row = ensureFrame(section, `Row/${title}`, { gap: roleVar(kit, "space2xl") }, 0);
  if (row.x !== SECTION_PAD.side) row.x = SECTION_PAD.side;
  if (row.y !== SECTION_PAD.top) row.y = SECTION_PAD.top;
  const name = await ensureText(kit, row, "Title", title, roleStyle("textTitle"), roleVar(kit, "text"), 0);
  const columns = ensureFrame(row, "Columns", { direction: "HORIZONTAL", gap: COLUMN_GAP }, 1);
  prune(row, [name, columns]);
  const guidance = ensureFrame(columns, "Guidance", { gap: roleVar(kit, "spaceXl") }, 0);
  const right = ensureFrame(columns, "Right", { gap: roleVar(kit, "space3xl") }, 1);
  prune(columns, [guidance, right]);
  return { section, row, guidance, right };
}

/** The section parts a right column belongs to (scaffold.section returns the right column). */
export function partsOf(right: FrameNode): SectionParts | undefined {
  const columns = right.parent;
  const row = columns?.parent;
  const section = row?.parent;
  if (!columns || columns.type !== "FRAME" || !row || row.type !== "FRAME" || !section || section.type !== "SECTION") return undefined;
  const guidance = columns.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === "Guidance");
  return guidance ? { section, row, guidance, right } : undefined;
}

/** The published component named `name` on `page` (a set, or a component outside a set). */
function componentOn(page: PageNode, name: string): ComponentNode | ComponentSetNode | undefined {
  return page.findOne((n) => (n.type === "COMPONENT_SET" || (n.type === "COMPONENT" && n.parent?.type !== "COMPONENT_SET")) && n.name === name) as
    | ComponentNode
    | ComponentSetNode
    | undefined;
}

// ------------------------------------------------------------ Variant labels

/** A set's variants as the layout reads them, in the set's order. */
function layoutItems(set: ComponentSetNode): { items: LayoutItem[]; comps: ComponentNode[] } {
  const comps = set.children.filter((c): c is ComponentNode => c.type === "COMPONENT");
  return { comps, items: comps.map((c) => ({ props: { ...c.variantProperties } as Record<string, string>, width: c.width, extent: extent(c) })) };
}

/** A label text: an axis in capitals and muted, a value in the text color; its kind and span kept for the labels check. */
async function labelText(kit: Kit, parent: FrameNode, l: VariantLabel): Promise<TextNode> {
  const axis = l.kind === "columnAxis" || l.kind === "rowAxis";
  const t = await ensureText(kit, parent, `${l.kind}/${l.text}`, l.text, roleStyle("textLabel"), roleVar(kit, axis ? "textMuted" : "text"));
  if (axis && t.textCase !== "UPPER") t.textCase = "UPPER";
  t.setPluginData("labelKind", l.kind);
  t.setPluginData("labelSpan", l.span ? JSON.stringify(l.span) : "");
  return t;
}

/**
 * The frame "Variants/<name>" in a right column: no auto layout, holding "Labels" (redrawn on every build) and the
 * component (moved in, never recreated), placed as plan.ts variantLabels says. A single component, or a set of one
 * variant, gets no labels.
 */
export async function variantsFrame(kit: Kit, right: FrameNode, comp: ComponentNode | ComponentSetNode): Promise<FrameNode> {
  const name = `Variants/${comp.name}`;
  let f = right.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === name);
  if (!f) {
    f = figma.createFrame();
    f.name = name;
    right.appendChild(f);
    created(`Variant labels for ${comp.name}`);
  }
  if (f.getPluginData(pluginKey()) !== "generated") f.setPluginData(pluginKey(), "generated");
  if (f.layoutMode !== "NONE") f.layoutMode = "NONE";
  if (!Array.isArray(f.fills) || f.fills.length) f.fills = [];
  if (f.clipsContent) f.clipsContent = false;
  if (comp.parent !== f) f.appendChild(comp);
  f.children.find((c) => c.type === "FRAME" && c.name === "Labels")?.remove();
  const labels = figma.createFrame();
  labels.name = "Labels";
  labels.setPluginData(pluginKey(), "generated");
  labels.layoutMode = "NONE";
  labels.fills = [];
  labels.clipsContent = false;
  f.insertChild(0, labels);
  let at = { x: 0, y: 0 };
  if (comp.type === "COMPONENT_SET") {
    const { items } = layoutItems(comp);
    const columnProp = comp.getPluginData(COLUMN_PROP_KEY);
    // The labels are drawn first: the row labels' width sets where the set goes, and the column labels' widths whether
    // they alternate over two lines.
    const first = variantLabels(items, columnProp, 0);
    const texts = new Map<VariantLabel, TextNode>();
    for (const l of first.labels) texts.set(l, await labelText(kit, labels, l));
    const rowWidth = Math.max(0, ...first.labels.filter((l) => l.kind === "row" || l.kind === "rowAxis").map((l) => texts.get(l)!.width));
    const columnWidths = first.labels.filter((l) => l.kind === "column").map((l) => texts.get(l)!.width);
    const placed = variantLabels(items, columnProp, Math.ceil(rowWidth), undefined, undefined, columnWidths);
    placed.labels.forEach((l, i) => {
      const t = texts.get(first.labels[i])!;
      t.setPluginData("labelSpan", l.span ? JSON.stringify(l.span) : "");
      t.x = l.x;
      t.y = l.y;
    });
    at = placed.set;
  }
  if (comp.x !== at.x) comp.x = at.x;
  if (comp.y !== at.y) comp.y = at.y;
  const right_ = Math.max(comp.x + comp.width, ...labels.children.map((c) => c.x + c.width));
  const bottom = Math.max(comp.y + comp.height, ...labels.children.map((c) => c.y + c.height));
  labels.resizeWithoutConstraints(Math.max(right_, 1), Math.max(bottom, 1));
  f.resizeWithoutConstraints(Math.max(right_, 1), Math.max(bottom, 1));
  if (!labels.children.length) labels.remove();
  return f;
}

/**
 * With `figma.variantLabels` off: each "Variants/<name>" frame in `container` (left from a build with it on) gives its
 * component back to `container`, where the frame was, and is removed with its labels. Nothing to do on a file that never
 * had labels.
 */
export function unwrapVariants(container: FrameNode) {
  for (const f of [...container.children]) {
    if (f.type !== "FRAME" || !f.name.startsWith("Variants/")) continue;
    const comp = f.children.find((c) => c.type === "COMPONENT_SET" || c.type === "COMPONENT");
    if (comp) container.insertChild(container.children.indexOf(f), comp);
    f.remove();
  }
}

// ------------------------------------------------------------ Finishing a page

/** One section of a page, in the order the design system made them: its title and its component (if it named one). */
export interface PageSection {
  title: string;
  component?: string;
  /** pre.10's section frame on the page frame, if there is one (its frames move into the section). */
  old?: FrameNode;
}

/** True if a node is one of pre.10's scaffold frames (a section header, a usage note, a header card): safe to remove. */
const scaffoldOwn = (n: SceneNode) => n.type === "FRAME" && (n.name === "Header" || n.name.startsWith("Usage/") || n.name.startsWith("Header/"));

/**
 * Finishes a category page under `figma.componentSections`: puts each component in its right column (in its
 * "Variants/<name>" frame with `figma.variantLabels`), orders the right column, empties pre.10's section frames of the
 * scaffold's own frames (a designer's frame is kept, with a warning), draws the contents in the page frame, then sizes
 * each section to its row and places the sections under the page frame.
 */
export async function finishSectionsPage(kit: Kit, page: PageNode, root: FrameNode, sections: PageSection[]) {
  const { variantLabels: labelsOn } = setup().figma;
  const parts: { s: PageSection; p: SectionParts }[] = [];
  for (const s of sections) {
    const section = sectionNamed(page, s.title);
    const row = section?.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === `Row/${s.title}`);
    const columns = row?.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === "Columns");
    const right = columns?.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === "Right");
    const p = right && partsOf(right);
    if (!p) continue;
    parts.push({ s, p });
    const comp = s.component ? componentOn(page, s.component) : undefined;
    if (comp) {
      if (labelsOn) await variantsFrame(kit, p.right, comp);
      else {
        unwrapVariants(p.right);
        if (comp.parent !== p.right) p.right.insertChild(0, comp);
      }
    }
    // The right column's order: the set (or its Variants frame), the examples row, the annotation block, then the rest.
    const rank = (n: SceneNode) =>
      n === comp || n.name === `Variants/${s.component}` ? 0 : n.name.startsWith("Examples/") ? 1 : n.name.startsWith("Annotations/") ? 2 : 3;
    const ordered = [...p.right.children].sort((a, b) => rank(a) - rank(b));
    ordered.forEach((n, i) => {
      if (p.right.children.indexOf(n) !== i) p.right.insertChild(i, n);
    });
    if (s.old) {
      for (const c of [...s.old.children]) if (scaffoldOwn(c)) c.remove();
      if (!s.old.children.length) s.old.remove();
      else warn(`${s.old.name} on ${page.name} still holds ${s.old.children.length} layer(s) after its component moved to its section; kept. Move or delete them, then rebuild.`);
    }
  }
  await drawContents(kit, root, parts);
  // Sizes and places, from the rows as laid out now.
  const places = sectionPlaces(parts.map(({ p }) => ({ width: p.row.width, height: p.row.height })), { x: root.x, y: root.y + root.height + SECTION_GAP });
  parts.forEach(({ p }, i) => {
    const box = places[i];
    if (p.section.x !== box.x) p.section.x = box.x;
    if (p.section.y !== box.y) p.section.y = box.y;
    if (p.section.width !== box.width || p.section.height !== box.height) p.section.resizeWithoutConstraints(box.width, box.height);
  });
}

/** The page frame's contents: one line per section, the component's leaf name linked to its section, then its description. */
async function drawContents(kit: Kit, root: FrameNode, parts: { s: PageSection; p: SectionParts }[]) {
  const { docs } = setup();
  const list = frameIn(kit, root, "Contents");
  const lines = contentsList(parts.map(({ s }) => s.component ?? s.title), (n) => docs.describe(n));
  const rows: SceneNode[] = [];
  for (const [i, line] of lines.entries()) {
    const section = parts.find(({ s }) => (s.component ?? s.title) === line.component)!.p.section;
    const row = ensureFrame(list, `Contents/${line.label}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceLg") }, i);
    const name = await fixedText(kit, row, "Name", line.label, CONTENTS_COLUMNS.name, "accent", 0);
    if (name.textDecoration !== "UNDERLINE") name.textDecoration = "UNDERLINE";
    const link: HyperlinkTarget = { type: "NODE", value: section.id };
    if (JSON.stringify(name.hyperlink) !== JSON.stringify(link)) name.hyperlink = link;
    const description = await fixedText(kit, row, "Description", line.description, CONTENTS_COLUMNS.description, "textMuted", 1);
    prune(row, [name, description]);
    rows.push(row);
  }
  prune(list, rows);
}

/** The page frame's "Contents" frame, after its header: its lines 8 apart (spaceMd), as the approved picture. */
function frameIn(kit: Kit, root: FrameNode, name: string): FrameNode {
  const index = root.children.findIndex((c) => c.name === "Header") + 1;
  return ensureFrame(root, name, { gap: roleVar(kit, "spaceMd") }, index);
}

/** A text of fixed width that grows downwards. */
async function fixedText(kit: Kit, parent: FrameNode, layer: string, chars: string, width: number, color: "accent" | "textMuted", index: number): Promise<TextNode> {
  const t = await ensureText(kit, parent, layer, chars, roleStyle("textBody"), roleVar(kit, color), index);
  if (t.textAutoResize !== "HEIGHT") t.textAutoResize = "HEIGHT";
  if (t.width !== width) t.resize(width, t.height);
  return t;
}

/** The ids of every published component on the component pages, by name, before the build (for the section check). */
export function componentIds(pages: PageNode[]): Map<string, string> {
  const ids = new Map<string, string>();
  for (const page of pages) {
    for (const n of page.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] })) {
      if (n.type === "COMPONENT" && n.parent?.type === "COMPONENT_SET") continue;
      if (!ids.has(n.name)) ids.set(n.name, n.id);
    }
  }
  return ids;
}

export { leafName };
