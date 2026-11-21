// Building blocks for documentation frames (Read me page, "About this example"):
// wrapping paragraphs, titled sections, definition lists, numbered steps, and a stage diagram.
// Everything is bound to tokens like the rest of the library: the tokens and text styles are the config's roles
// (roles.ts). A color or style a caller passes is its own: a Color variable's name, or a text style's name.

import { Kit, frame, append, text, recolor, solid } from "./helpers";
import { roleVar, roleStyle } from "./roles";

/** Loads every font a text uses, which Figma needs before a hyperlink is set. */
async function loadFonts(t: TextNode) {
  for (const font of t.getRangeAllFontNames(0, t.characters.length)) await figma.loadFontAsync(font);
}

/** A link on its own line: the textLink role's style (its underline is part of the style), in the accent color. */
export async function link(kit: Kit, parent: FrameNode, chars: string, url: string) {
  const t = await text(kit, chars, roleStyle("textLink"), roleVar(kit, "accent"));
  parent.appendChild(t);
  await loadFonts(t);
  t.hyperlink = { type: "URL", value: url };
  return t;
}

/** Makes one part of a paragraph a link, styled as `link` styles one. */
export async function linkPart(kit: Kit, t: TextNode, part: string, url: string) {
  const start = t.characters.indexOf(part);
  if (start < 0) throw new Error(`"${part}" isn't in "${t.characters}"`);
  const end = start + part.length;
  const style = kit.styles.get(roleStyle("textLink"));
  if (style) await t.setRangeTextStyleIdAsync(start, end, style.id);
  const accent = roleVar(kit, "accent");
  if (accent) t.setRangeFills(start, end, [solid(accent)]);
  await loadFonts(t);
  t.setRangeHyperlink(start, end, { type: "URL", value: url });
}

/** Paragraph that wraps to its parent's width: in the textBody and textMuted roles unless a style and color are given. */
export async function para(kit: Kit, parent: FrameNode, chars: string, style?: string, colorName?: string | Variable) {
  const t = await text(kit, chars, style ?? roleStyle("textBody"), colorName ?? roleVar(kit, "textMuted"));
  parent.appendChild(t);
  t.layoutSizingHorizontal = "FILL";
  return t;
}

/** Panel with a Title, stretched to its parent's width. */
export async function docSection(kit: Kit, root: FrameNode, title: string): Promise<FrameNode> {
  const s = frame(title, {
    gap: roleVar(kit, "spaceLg"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  });
  root.appendChild(s);
  s.layoutSizingHorizontal = "FILL";
  s.appendChild(await text(kit, title, roleStyle("textTitle")));
  return s;
}

/** Two-column list: bold term + wrapping description. */
export async function definitions(kit: Kit, parent: FrameNode, rows: [string, string][], termWidth = 200) {
  for (const [term, desc] of rows) {
    const row = frame(`Row/${term}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl") });
    parent.appendChild(row);
    row.layoutSizingHorizontal = "FILL";
    const label = frame("Term", { width: termWidth });
    row.appendChild(label);
    const termText = await text(kit, term, roleStyle("textBodyStrong"));
    label.appendChild(termText);
    termText.layoutSizingHorizontal = "FILL"; // long terms wrap inside the column instead of overflowing
    const body = frame("Description", {});
    row.appendChild(body);
    body.layoutGrow = 1;
    await para(kit, body, desc);
  }
}

/** Numbered steps. */
export async function steps(kit: Kit, parent: FrameNode, items: string[]) {
  for (const [i, item] of items.entries()) {
    const row = frame(`Step ${i + 1}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceLg") });
    parent.appendChild(row);
    row.layoutSizingHorizontal = "FILL";
    const n = frame("Number", { width: 24 });
    n.appendChild(await text(kit, `${i + 1}.`, roleStyle("textBodyStrong"), roleVar(kit, "accent")));
    row.appendChild(n);
    const body = frame("Text", {});
    row.appendChild(body);
    body.layoutGrow = 1;
    await para(kit, body, item, roleStyle("textBody"), roleVar(kit, "text"));
  }
}

/**
 * Stage diagram: tinted boxes joined by arrows, each with a title and subtitle. A stage's tone fills the "{tone}" in the
 * toneSubtle (box) and toneStrong (text) roles.
 */
export async function stageDiagram(kit: Kit, parent: FrameNode, stages: [string, string, string][]) {
  const row = frame("Stage diagram", { direction: "HORIZONTAL", align: "CENTER", gap: roleVar(kit, "spaceMd"), wrap: true });
  parent.appendChild(row);
  row.layoutSizingHorizontal = "FILL";
  for (const [i, [title, sub, tone]] of stages.entries()) {
    const box = frame(`Stage/${title}`, {
      gap: roleVar(kit, "space2xs"),
      padding: { x: roleVar(kit, "spaceLg"), y: roleVar(kit, "spaceMd") },
      fill: roleVar(kit, "toneSubtle", tone),
      radius: roleVar(kit, "radiusSm"),
    });
    append(
      box,
      await text(kit, title, roleStyle("textBodyStrong"), roleVar(kit, "toneStrong", tone)),
      await text(kit, sub, roleStyle("textCaption"), roleVar(kit, "toneStrong", tone))
    );
    row.appendChild(box);
    if (i < stages.length - 1) row.appendChild(await text(kit, "→", roleStyle("textHeading"), roleVar(kit, "textMuted")));
  }
  return row;
}

/**
 * Text table that wraps (unlike the library's grid cells, which truncate). Fixed widths per column except the
 * last, which fills. An empty first cell continues the group above it (the group label appears once).
 */
export async function docTable(kit: Kit, parent: FrameNode, name: string, headers: string[], rows: string[][], widths: number[]) {
  const table = frame(name, { stroke: roleVar(kit, "border"), radius: roleVar(kit, "radiusSm"), clip: true });
  parent.appendChild(table);
  table.layoutSizingHorizontal = "FILL";
  const addRow = async (cells: string[], header: boolean, groupStart: boolean, i: number) => {
    const row = frame(header ? "Header" : `Row ${i + 1}`, {
      direction: "HORIZONTAL",
      fill: roleVar(kit, header ? "hover" : "panel"),
      stroke: roleVar(kit, "border"),
      // A full separator starts each group; rows inside a group only separate the Good / Bad columns.
      strokeSides: { top: header || i === 0 ? 0 : groupStart ? 1 : 0 },
    });
    table.appendChild(row);
    row.layoutSizingHorizontal = "FILL";
    for (const [c, chars] of cells.entries()) {
      const last = c === cells.length - 1;
      const cell = frame(headers[c] || `Column ${c + 1}`, {
        padding: { x: roleVar(kit, "spaceLg"), y: roleVar(kit, "spaceMd") },
        width: last ? undefined : widths[c],
        stroke: !header && !groupStart && c > 0 ? roleVar(kit, "border") : undefined,
        strokeSides: { top: 1 },
      });
      row.appendChild(cell);
      if (last) cell.layoutGrow = 1;
      if (cell.layoutAlign !== "STRETCH") cell.layoutAlign = "STRETCH";
      if (chars) await para(kit, cell, chars, roleStyle(header || c === 0 ? "textBodyStrong" : "textBody"), roleVar(kit, "text"));
    }
  };
  await addRow(headers, true, true, -1);
  for (const [i, r] of rows.entries()) await addRow(r, false, !!r[0], i);
  return table;
}

/**
 * A labeled Do / Don't pair: each side has an icon plus the word, so it never relies on color alone. Each side's edge
 * is positiveBorder or criticalBorder, its icon and word positive or critical (roles). The icons are circle-check and
 * circle-x from the design system's icons.
 */
export async function doDont(
  kit: Kit,
  parent: FrameNode,
  icons: Map<string, ComponentNode>,
  rule: string,
  good: { node: SceneNode; note: string },
  bad: { node: SceneNode; note: string }
) {
  const pair = frame(`Do and don't/${rule}`, { gap: roleVar(kit, "spaceMd") });
  parent.appendChild(pair);
  pair.layoutSizingHorizontal = "FILL";
  pair.appendChild(await text(kit, rule, roleStyle("textBodyStrong")));
  const sides = frame("Sides", { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl") });
  pair.appendChild(sides);
  sides.layoutSizingHorizontal = "FILL";
  for (const [label, edge, tone, icon, side] of [
    ["Do", "positiveBorder", "positive", "circle-check", good],
    ["Don't", "criticalBorder", "critical", "circle-x", bad],
  ] as const) {
    const col = frame(label, {
      gap: roleVar(kit, "spaceMd"),
      padding: roleVar(kit, "spaceLg"),
      fill: roleVar(kit, "surface"),
      stroke: roleVar(kit, edge),
      strokeSides: { top: 2 },
      radius: roleVar(kit, "radiusSm"),
    });
    sides.appendChild(col);
    col.layoutGrow = 1;
    const head = frame("Verdict", { direction: "HORIZONTAL", align: "CENTER", gap: roleVar(kit, "spaceXs") });
    col.appendChild(head);
    const glyph = icons.get(icon)!.createInstance();
    head.appendChild(glyph);
    for (const g of glyph.findAll((n) => n.name === "Glyph")) recolor(g as VectorNode, roleVar(kit, tone));
    head.appendChild(await text(kit, label, roleStyle("textBodyStrong"), roleVar(kit, tone)));
    col.appendChild(side.node);
    await para(kit, col, side.note, roleStyle("textCaption"));
  }
  return pair;
}

/** Small numbered circle (accent on accentSubtle), shared by flow diagrams and their step lists. */
async function badge(kit: Kit, n: string): Promise<FrameNode> {
  const b = frame(`Badge ${n}`, {
    direction: "HORIZONTAL",
    align: "CENTER",
    justify: "CENTER",
    width: 18,
    height: 18,
    radius: roleVar(kit, "radiusPill"),
    fill: roleVar(kit, "accentSubtle"),
  });
  b.appendChild(await text(kit, n, roleStyle("textCaption"), roleVar(kit, "accent")));
  return b;
}

export interface FlowNode {
  title: string;
  subtitle?: string;
  /** Highlighted node: accent outline, plus this label (e.g. a chip) placed above it. */
  highlight?: SceneNode;
}

/**
 * Left-to-right flow of boxes joined by arrows, with an optional number badge on each arrow (edges[i]
 * sits between nodes i and i+1; "" for none). `muted` draws a lighter row (no fill, secondary text) for
 * secondary flows such as payments going back. Boxes are a fixed width so a 7-node row fits 934px.
 */
export async function flowDiagram(
  kit: Kit, parent: FrameNode, name: string, nodes: FlowNode[], edges: string[], opts: { muted?: boolean; nodeWidth?: number } = {}
) {
  const nodeWidth = opts.nodeWidth ?? 104;
  const hasHighlight = nodes.some((n) => n.highlight);
  // Top padding leaves room for the highlight label, which sits above its box without shifting the row.
  const row = frame(name, {
    direction: "HORIZONTAL",
    align: "CENTER",
    gap: roleVar(kit, "spaceSm"),
    padding: hasHighlight ? { y: roleVar(kit, "space2xl") } : undefined,
  });
  parent.appendChild(row);
  for (const [i, n] of nodes.entries()) {
    const box = frame(`Node/${n.title}`, {
      align: "CENTER",
      gap: roleVar(kit, "space2xs"),
      padding: { x: roleVar(kit, "spaceMd"), y: roleVar(kit, "spaceSm") },
      width: nodeWidth,
      fill: opts.muted ? undefined : roleVar(kit, "panel"),
      stroke: roleVar(kit, n.highlight ? "accent" : "border"),
      strokeSides: { top: n.highlight ? 2 : 1, right: n.highlight ? 2 : 1, bottom: n.highlight ? 2 : 1, left: n.highlight ? 2 : 1 },
      radius: roleVar(kit, "radiusSm"),
    });
    row.appendChild(box);
    const title = await text(kit, n.title, roleStyle(opts.muted ? "textBody" : "textBodyStrong"), roleVar(kit, opts.muted ? "textMuted" : "text"));
    box.appendChild(title);
    title.layoutSizingHorizontal = "FILL";
    title.textAlignHorizontal = "CENTER";
    if (n.subtitle) {
      const sub = await text(kit, n.subtitle, roleStyle("textCaption"), roleVar(kit, "textMuted"));
      box.appendChild(sub);
      sub.layoutSizingHorizontal = "FILL";
      sub.textAlignHorizontal = "CENTER";
    }
    if (n.highlight) {
      box.appendChild(n.highlight);
      if ("layoutPositioning" in n.highlight) (n.highlight as FrameNode).layoutPositioning = "ABSOLUTE";
      n.highlight.x = (nodeWidth - n.highlight.width) / 2;
      n.highlight.y = -n.highlight.height - 4;
    }
    if (i < nodes.length - 1) {
      const arrow = frame(`Arrow ${i + 1}`, { align: "CENTER", gap: roleVar(kit, "space2xs") });
      row.appendChild(arrow);
      if (edges[i]) arrow.appendChild(await badge(kit, edges[i]));
      arrow.appendChild(await text(kit, "→", roleStyle("textHeading"), roleVar(kit, "textMuted")));
    }
  }
  return row;
}

/** Steps numbered with the same badges as a flow diagram, so step n matches badge n. */
export async function badgeSteps(kit: Kit, parent: FrameNode, items: [string, string][]) {
  for (const [n, item] of items) {
    const row = frame(`Step ${n}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceMd") });
    parent.appendChild(row);
    row.layoutSizingHorizontal = "FILL";
    row.appendChild(await badge(kit, n));
    const body = frame("Text", {});
    row.appendChild(body);
    body.layoutGrow = 1;
    await para(kit, body, item, roleStyle("textBody"), roleVar(kit, "text"));
  }
}
