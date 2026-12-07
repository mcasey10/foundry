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

import type { ComponentsContent } from "../../../format/figma";
import type { ComponentAnnotations } from "../../../format/docs";
import { Kit, frame, text, solid, pluginKey } from "../../core/helpers";
import { ensureFrame } from "../../core/ensure";
import { created } from "../../core/log";
import { annotationWidths, markerEdges, walkPath } from "../../core/plan";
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

/** The markers over a copy of the example: a circle with its number on a line, at each layer's center. */
async function markers(kit: Kit, parent: FrameNode, copy: InstanceNode, a: ComponentAnnotations) {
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
  strip.resize(Math.max(width, 1), STRIP);
  parent.appendChild(strip);
  for (const [k, p] of placed.entries()) {
    const x = edges[k];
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
async function side(kit: Kit, pair: FrameNode, kind: "do" | "dont", word: string, example: InstanceNode | undefined, note: string, width: number) {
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
  row: FrameNode | undefined
): Promise<FrameNode> {
  const words = content.annotations;
  if (!words) throw new Error("The Components page's words have no annotations (components.annotations): the annotated layout draws with them");
  const frameName = `Annotations/${name}`;
  const isNew = !section.children.some((c) => c.type === "FRAME" && c.name === frameName);
  const block = ensureFrame(section, frameName, {
    gap: roleVar(kit, "spaceLg"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  }, index);
  if (isNew) created(`Annotations ${name}`);
  for (const c of [...block.children]) c.remove();
  await heading(kit, block, words.title);

  const holder = frame("Example", {});
  block.appendChild(holder);
  const example = exampleIn(row, a.example);
  if (example) {
    const copy = copyOf(example);
    holder.appendChild(copy);
    // The strip is drawn once the copy is laid out (its layers' positions are read from it), then put above it.
    await markers(kit, holder, copy, a);
    holder.insertChild(0, holder.findChild((n) => n.name === "Markers")!);
  }
  const doExample = exampleIn(row, a.pair.do.example);
  const dontExample = exampleIn(row, a.pair.dont.example);
  // The notes' lines are made first: the lists' width follows the size they're drawn at.
  const notes: TextNode[] = [];
  for (const [i, m] of a.markers.entries()) notes.push(await bodyText(kit, `${i + 1}  ${m.note}`));
  // Without markers (check:docs refuses that), the title's size stands in.
  const sample = notes[0] ?? (block.children[0] as TextNode);
  const widths = annotationWidths({ fontSize: sizeOf(sample), do: doExample?.width, dont: dontExample?.width });
  await list(kit, block, "Notes", undefined, notes, widths.notes);
  await list(kit, block, "Settings", words.settings, a.settings.map((s) => `${s.property} — ${s.note}`), widths.notes);
  await list(kit, block, "Accessibility", words.accessibility, a.accessibility, widths.notes);
  await list(kit, block, "Wording", words.wording, a.wording, widths.notes);
  const pair = frame("Pair", { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl") });
  block.appendChild(pair);
  await side(kit, pair, "do", words.do, doExample, a.pair.do.note, widths.do);
  await side(kit, pair, "dont", words.dont, dontExample, a.pair.dont.note, widths.dont);
  return block;
}
