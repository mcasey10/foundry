// A component's annotation block (`figma.componentPages.layout: "annotated"`, for a component whose documentation entry has
// `annotations`): the frame "Annotations/<name>" in its section, its contents redrawn on every build (the frame itself is
// kept). It holds, in order: its title; "Example", a copy of the named example from the examples row under "Markers",
// numbered circles on lines that stop above the copy's top edge (never crossing it, so no label of the example is
// covered); the numbered notes; the key settings; the accessibility and wording lines; and "Do" and "Don't", copies of
// the pair's examples, each with a check or cross glyph and its word (never color alone). No links: they appear once, in
// the header card. The lists are 32 times their font size wide on every component (about 70 characters a line), so the
// block is never narrower than that; each do / don't note is as wide as its example, between PAIR_NOTE_MIN and the
// lists' width (plan.ts notesWidth, annotationWidths). Markers sit in their own frame beside the copy, never inside an instance, so they write no
// overrides; nothing is written to Dev Mode annotations. A marker whose path doesn't reach a layer is left out here and
// reported by the library checks (checks.ts), which walk the same paths on the examples row.
//
// pre.11, opt-in:
//   • `sideMarkers` in the entry's annotations: markers down the copy's left side in a 40 px strip beside it, each
//     at its layer's vertical center (markerEdges, vertical), numbered after the top markers; their notes follow.
//   • `figma.annotationLayout: "two-column"`: the notes beside numbered circles, 448 wide, on the left ("Body" › "Notes");
//     key settings, accessibility and wording in the right column ("Body" › "Right"), which starts at the example's
//     center line, never closer than 32 to the notes, 448 to 720 wide (plan.ts annotationColumns); key settings as two
//     columns ("Settings" › "Rows" › "Row <n>": the property 160 wide, then its note; a hairline above each row);
//     do and don't stacked under a wide
//     example, side by side for a tall one. No center line is drawn.

import type { ComponentsContent } from "../../../format/figma";
import type { ComponentAnnotations } from "../../../format/docs";
import { Kit, frame, text, solid, pluginKey } from "../../core/helpers";
import { ensureFrame, type FrameMove } from "../../core/ensure";
import { created } from "../../core/log";
import { setup } from "../../core/setup";
import { CARD_LABELS, RIGHT_COLUMN, SIDE_STRIP, annotationColumns, annotationWidths, markerEdges, markerNumbers, pairStacked, walkPath } from "../../core/plan";
import { roleVar, roleStyle } from "../../core/roles";

/** The marker circles' size, and the height of the strip they sit in (circle, then a line that stops 4 above the copy). */
const MARKER = 20;
const STRIP = 40;
const STEM_END = STRIP - 4;

/** A check or a cross (16 × 16), drawn as a stroked vector in a role's color. */
function glyph(kit: Kit, kind: "do" | "dont"): VectorNode {
  const v = figma.createVector();
  v.name = kind === "do" ? "Check" : "Cross";
  v.setPluginData(pluginKey(), "generated");
  v.vectorPaths = [{ windingRule: "NONE", data: kind === "do" ? "M 2 8 L 6 12 L 14 4" : "M 3 3 L 13 13 M 13 3 L 3 13" }];
  v.fills = [];
  v.strokes = [solid(roleVar(kit, kind === "do" ? "positive" : "critical"))];
  v.strokeWeight = 2;
  v.strokeCap = "ROUND";
  v.strokeJoin = "ROUND";
  return v;
}

/** The example instance named `example` in the component's examples row, or undefined. */
export function exampleIn(row: FrameNode | undefined, example: string): InstanceNode | undefined {
  return row?.findOne((n) => n.type === "INSTANCE" && n.name === example) as InstanceNode | undefined;
}

/** A copy of an example (the same main component, overrides and slot content), named as the example. */
function copyOf(example: InstanceNode): InstanceNode {
  const copy = example.clone();
  copy.name = example.name;
  return copy;
}

async function heading(kit: Kit, parent: FrameNode, chars: string) {
  parent.appendChild(await text(kit, chars, roleStyle("textBodyStrong"), roleVar(kit, "text")));
}

/** A line of body text, not yet placed. */
function bodyText(kit: Kit, chars: string): Promise<TextNode> {
  return text(kit, chars, roleStyle("textBody"), roleVar(kit, "text"));
}

/** The font size a line was drawn at (a new text has one size; 12, Figma's default, if Figma says mixed). */
function sizeOf(t: TextNode): number {
  return typeof t.fontSize === "number" ? t.fontSize : 12;
}

/** A titled list of lines (texts or words), `width` wide (its lines wrap at that width). */
async function list(kit: Kit, parent: FrameNode, name: string, title: string | undefined, lines: (string | TextNode)[], width: number) {
  const f = frame(name, { gap: roleVar(kit, "spaceXs"), width });
  parent.appendChild(f);
  if (title) await heading(kit, f, title);
  for (const l of lines) {
    const t = typeof l === "string" ? await bodyText(kit, l) : l;
    f.appendChild(t);
    t.layoutSizingHorizontal = "FILL";
  }
}

/** A numbered circle in the accent role. */
async function circle(kit: Kit, n: number): Promise<FrameNode> {
  const dot = frame(`Marker ${n}`, {
    direction: "HORIZONTAL",
    align: "CENTER",
    justify: "CENTER",
    width: MARKER,
    height: MARKER,
    radius: roleVar(kit, "radiusPill"),
    fill: roleVar(kit, "accent"),
  });
  dot.appendChild(await text(kit, String(n), roleStyle("textCaption"), roleVar(kit, "onAccent")));
  return dot;
}

/** The center of each marker's layer in the copy, along x or y from the copy's edge (null where the path finds nothing). */
function centersOf(copy: InstanceNode, list: { path: string[] }[], axis: "x" | "y"): (number | null)[] {
  const box = copy.absoluteBoundingBox;
  const origin = box ? box[axis] : 0;
  return list.map((m) => {
    const walk = walkPath(copy as unknown as Parameters<typeof walkPath>[0], m.path);
    if (!walk.ok) return null;
    const b = (walk.node as unknown as SceneNode).absoluteBoundingBox;
    return b ? (axis === "x" ? b.x + b.width / 2 : b.y + b.height / 2) - origin : null;
  });
}

/** The side markers' strip: SIDE_STRIP wide, as tall as the copy; circles at the layers' vertical centers, lines to 4 px short of the copy. */
async function sideMarkers(kit: Kit, parent: FrameNode, copy: InstanceNode, a: ComponentAnnotations) {
  const list = a.sideMarkers ?? [];
  const numbers = markerNumbers(a).side;
  const centers = centersOf(copy, list, "y");
  const placed = list.map((_, i) => i).filter((i) => centers[i] !== null);
  const { edges } = markerEdges(placed.map((i) => centers[i]!), copy.height, MARKER);
  const strip = figma.createFrame();
  strip.name = "Side markers";
  strip.setPluginData(pluginKey(), "generated");
  strip.fills = [];
  strip.clipsContent = false;
  strip.resize(SIDE_STRIP, Math.max(copy.height, 1));
  parent.appendChild(strip);
  for (const [k, i] of placed.entries()) {
    const y = edges[k];
    const stem = figma.createRectangle();
    stem.name = `Line ${numbers[i]}`;
    stem.setPluginData(pluginKey(), "generated");
    stem.resize(SIDE_STRIP - 4 - MARKER, 1);
    stem.x = MARKER;
    stem.y = y + MARKER / 2 - 0.5;
    stem.fills = [solid(roleVar(kit, "accent"))];
    strip.appendChild(stem);
    const dot = await circle(kit, numbers[i]);
    strip.appendChild(dot);
    dot.x = 0;
    dot.y = y;
  }
}

/** The markers over a copy of the example: a circle with its number on a line, at each layer's center. `offset` moves them right (past a side strip). */
async function markers(kit: Kit, parent: FrameNode, copy: InstanceNode, a: ComponentAnnotations, offset = 0) {
  const box = copy.absoluteBoundingBox;
  const left = box ? box.x : 0;
  const found = a.markers.map((m, i) => ({ i, walk: walkPath(copy as unknown as Parameters<typeof walkPath>[0], m.path) }));
  const centers = found.map(({ walk }) => {
    if (!walk.ok) return null;
    const b = (walk.node as unknown as SceneNode).absoluteBoundingBox;
    return b ? b.x + b.width / 2 - left : null;
  });
  const placed = found.filter((_, k) => centers[k] !== null);
  const { edges, width } = markerEdges(placed.map((p) => centers[found.indexOf(p)]!), copy.width, MARKER);
  const strip = figma.createFrame();
  strip.name = "Markers";
  strip.setPluginData(pluginKey(), "generated");
  strip.fills = [];
  strip.clipsContent = false;
  strip.resize(Math.max(width + offset, 1), STRIP);
  parent.appendChild(strip);
  for (const [k, p] of placed.entries()) {
    const x = edges[k] + offset;
    const stem = figma.createRectangle();
    stem.name = `Line ${p.i + 1}`;
    stem.setPluginData(pluginKey(), "generated");
    stem.resize(1, STEM_END - MARKER);
    stem.x = x + MARKER / 2 - 0.5;
    stem.y = MARKER;
    stem.fills = [solid(roleVar(kit, "accent"))];
    strip.appendChild(stem);
    const dot = frame(`Marker ${p.i + 1}`, {
      direction: "HORIZONTAL",
      align: "CENTER",
      justify: "CENTER",
      width: MARKER,
      height: MARKER,
      radius: roleVar(kit, "radiusPill"),
      fill: roleVar(kit, "accent"),
    });
    strip.appendChild(dot);
    dot.x = x;
    dot.y = 0;
    dot.appendChild(await text(kit, String(p.i + 1), roleStyle("textCaption"), roleVar(kit, "onAccent")));
  }
}

/** A "Do" or "Don't" side: the glyph and the word, a copy of the example, the note (`width` wide). */
async function sideOf(kit: Kit, pair: FrameNode, kind: "do" | "dont", word: string, example: InstanceNode | undefined, note: string, width: number) {
  const col = frame(kind === "do" ? "Do" : "Don't", {
    gap: roleVar(kit, "spaceMd"),
    padding: roleVar(kit, "spaceLg"),
    fill: roleVar(kit, "surface"),
    stroke: roleVar(kit, kind === "do" ? "positiveBorder" : "criticalBorder"),
    strokeSides: { top: 2 },
    radius: roleVar(kit, "radiusSm"),
  });
  pair.appendChild(col);
  const verdict = frame("Verdict", { direction: "HORIZONTAL", align: "CENTER", gap: roleVar(kit, "spaceXs") });
  col.appendChild(verdict);
  verdict.appendChild(glyph(kit, kind));
  verdict.appendChild(await text(kit, word, roleStyle("textBodyStrong"), roleVar(kit, kind === "do" ? "positive" : "critical")));
  if (example) col.appendChild(copyOf(example));
  await list(kit, col, "Note", undefined, [note], width);
}

/**
 * Draws the annotation block of `name` at `index` in `section`, from its annotations and its examples row; returns it.
 * The block's frame is kept between builds; its contents are drawn again each time.
 */
export async function drawAnnotations(
  kit: Kit,
  content: ComponentsContent,
  section: FrameNode,
  index: number,
  name: string,
  a: ComponentAnnotations,
  row: FrameNode | undefined,
  move?: FrameMove
): Promise<FrameNode> {
  const words = content.annotations;
  if (!words) throw new Error("The Components page's words have no annotations (components.annotations): the annotated layout draws with them");
  const frameName = `Annotations/${name}`;
  const isNew = !section.children.some((c) => c.type === "FRAME" && c.name === frameName) && !move?.previousParents?.some((p) => p?.children.some((c) => c.type === "FRAME" && c.name === frameName));
  const block = ensureFrame(section, frameName, {
    gap: roleVar(kit, "spaceLg"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  }, index, move);
  if (isNew) created(`Annotations ${name}`);
  for (const c of [...block.children]) c.remove();
  await heading(kit, block, words.title);
  const twoColumn = setup().figma.annotationLayout === "two-column";
  const side = a.sideMarkers?.length ? SIDE_STRIP : 0;

  const holder = frame("Example", {});
  block.appendChild(holder);
  const example = exampleIn(row, a.example);
  let copy: InstanceNode | undefined;
  if (example) {
    copy = copyOf(example);
    if (side) {
      // The side strip sits beside the copy, never inside it; both in a row.
      const beside = frame("Beside", { direction: "HORIZONTAL" });
      holder.appendChild(beside);
      beside.appendChild(copy);
      await sideMarkers(kit, beside, copy, a);
      beside.insertChild(0, beside.findChild((n) => n.name === "Side markers")!);
    } else holder.appendChild(copy);
    // The strip is drawn once the copy is laid out (its layers' positions are read from it), then put above it.
    await markers(kit, holder, copy, a, side);
    holder.insertChild(0, holder.findChild((n) => n.name === "Markers")!);
  }
  const doExample = exampleIn(row, a.pair.do.example);
  const dontExample = exampleIn(row, a.pair.dont.example);
  const all = [...a.markers, ...(a.sideMarkers ?? [])];
  // The notes' lines are made first: the lists' width follows the size they're drawn at.
  const notes: TextNode[] = [];
  for (const [i, m] of all.entries()) notes.push(await bodyText(kit, twoColumn ? m.note : `${i + 1}  ${m.note}`));
  // Without markers (check:docs refuses that), the title's size stands in.
  const sample = notes[0] ?? (block.children[0] as TextNode);
  const widths = annotationWidths({ fontSize: sizeOf(sample), do: doExample?.width, dont: dontExample?.width });
  const settings = a.settings.map((s) => `${s.property} — ${s.note}`);
  if (twoColumn) {
    const cols = annotationColumns({ left: side, width: copy?.width ?? 0 });
    const body = frame("Body", { direction: "HORIZONTAL", gap: cols.gap });
    block.appendChild(body);
    const notesCol = frame("Notes", { gap: roleVar(kit, "spaceXs"), width: cols.notesEnd });
    body.appendChild(notesCol);
    for (const [i, t] of notes.entries()) {
      const line = frame(`Note ${i + 1}`, { direction: "HORIZONTAL", gap: RIGHT_COLUMN.circleGap, width: cols.notesEnd });
      notesCol.appendChild(line);
      line.appendChild(await circle(kit, i + 1));
      line.appendChild(t);
      t.layoutSizingHorizontal = "FILL";
    }
    const right = frame("Right", { gap: roleVar(kit, "spaceLg"), width: cols.width });
    body.appendChild(right);
    // Key settings as two columns (each property, CARD_LABELS.settings wide, then its note), each row with a hairline
    // above it, as the approved picture.
    const set = frame("Settings", { gap: roleVar(kit, "spaceXs"), width: cols.width });
    right.appendChild(set);
    set.layoutSizingHorizontal = "FILL";
    await heading(kit, set, words.settings);
    const rowsFrame = frame("Rows", { gap: 0, width: cols.width });
    set.appendChild(rowsFrame);
    rowsFrame.layoutSizingHorizontal = "FILL";
    for (const [i, s] of a.settings.entries()) {
      const row = frame(`Row ${i + 1}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl"), width: cols.width, padding: { y: roleVar(kit, "spaceXs") }, stroke: roleVar(kit, "border"), strokeSides: { top: 1, right: 0, bottom: 0, left: 0 } });
      rowsFrame.appendChild(row);
      row.layoutSizingHorizontal = "FILL";
      const label = await text(kit, s.property, roleStyle("textBodyStrong"), roleVar(kit, "text"));
      row.appendChild(label);
      label.textAutoResize = "HEIGHT";
      label.resize(CARD_LABELS.settings, label.height);
      const note = await bodyText(kit, s.note);
      row.appendChild(note);
      note.layoutSizingHorizontal = "FILL";
    }
    for (const [layer, title, lines] of [["Accessibility", words.accessibility, a.accessibility], ["Wording", words.wording, a.wording]] as const) {
      await list(kit, right, layer, title, [...lines], cols.width);
      (right.children[right.children.length - 1] as FrameNode).layoutSizingHorizontal = "FILL";
    }
  } else {
    await list(kit, block, "Notes", undefined, notes, widths.notes);
    await list(kit, block, "Settings", words.settings, settings, widths.notes);
    await list(kit, block, "Accessibility", words.accessibility, a.accessibility, widths.notes);
    await list(kit, block, "Wording", words.wording, a.wording, widths.notes);
  }
  const stacked = twoColumn && !!copy && pairStacked(copy);
  const pair = frame("Pair", { direction: stacked ? "VERTICAL" : "HORIZONTAL", gap: roleVar(kit, "spaceXl") });
  block.appendChild(pair);
  await sideOf(kit, pair, "do", words.do, doExample, a.pair.do.note, widths.do);
  await sideOf(kit, pair, "dont", words.dont, dontExample, a.pair.dont.note, widths.dont);
  return block;
}
