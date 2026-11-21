// Icon components (the icon prefix, icons.prefix, then the glyph's name), drawn on a 16px grid as original, simple
// outline glyphs.
// Every drawn layer is named "Glyph" so parent components can recolor it (tintIcon) and
// overrides carry over when an icon is swapped. Glyph layers scale with the instance.
// Glyphs are only redrawn when their SVG source changes, keeping node IDs stable.

// The glyphs (name → SVG body), the SVG wrapper, the prefix and the descriptions are the design system's (runPlugin).
// The grid is drawn with the config's roles: text (the glyphs), spaceMd, textCaption and textMuted (each name).

import { Kit, recolor, pluginKey, setDescription } from "../core/helpers";
import { ensureFrame, ensureText, findComponent } from "../core/ensure";
import { created, updated } from "../core/log";
import { setup } from "../core/setup";
import { roleVar, roleStyle } from "../core/roles";

export type IconIndex = Map<string, ComponentNode>;

function drawGlyph(comp: ComponentNode, svg: string) {
  for (const c of [...comp.children]) c.remove();
  const f = figma.createNodeFromSvg(svg);
  comp.appendChild(f);
  f.x = 0;
  f.y = 0;
  for (const shape of [...f.children]) {
    comp.appendChild(shape); // keeps its position: f sits at the component's origin
    shape.name = "Glyph";
    if ("constraints" in shape) shape.constraints = { horizontal: "SCALE", vertical: "SCALE" };
  }
  f.remove();
  comp.setPluginData("svg", svg);
}

export async function buildIcons(kit: Kit, page: PageNode, grid: FrameNode): Promise<IconIndex> {
  const index: IconIndex = new Map();
  const ink = roleVar(kit, "text");
  const { icons, docs } = setup();
  const glyphs = Object.entries(icons.glyphs);
  if (glyphs.length && !icons.prefix) throw new Error("icons.prefix is missing: the icon components need a name prefix");
  let i = 0;
  for (const [name, body] of glyphs) {
    const icon = `${icons.prefix}${name}`;
    const svg = icons.svgFor(body);
    const cell = ensureFrame(grid, `Cell/${name}`, { gap: roleVar(kit, "spaceMd"), align: "CENTER" }, i++);
    let comp = findComponent(page, icon);
    if (!comp) {
      comp = figma.createComponent();
      comp.name = icon;
      cell.insertChild(0, comp);
      created(`Component ${icon}`);
    } else {
      updated(`Component ${icon}`);
    }
    const description = docs.describe(icon);
    if (comp.getPluginData(pluginKey()) !== "generated") comp.setPluginData(pluginKey(), "generated");
    if (comp.width !== 16 || comp.height !== 16) comp.resizeWithoutConstraints(16, 16);
    if (!Array.isArray(comp.fills) || comp.fills.length) comp.fills = [];
    if (comp.clipsContent) comp.clipsContent = false;
    setDescription(comp, description);
    if (comp.getPluginData("svg") !== svg || !comp.findOne((n) => n.name === "Glyph")) drawGlyph(comp, svg);

    for (const g of comp.findAll((n) => n.name === "Glyph")) recolor(g as VectorNode, ink);
    if (comp.parent === cell) {
      await ensureText(kit, cell, "Name", name, roleStyle("textCaption"), roleVar(kit, "textMuted"), 1);
    }
    index.set(name, comp);
  }
  return index;
}
