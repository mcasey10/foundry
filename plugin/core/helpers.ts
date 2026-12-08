// Shared node helpers. Every fill, stroke, padding, gap, and radius on generated
// nodes goes through these so it is bound to a variable rather than hard-coded.

import { collectionName, collectionNameOf, type KitVariables } from "./variables";
import type { TextStyleIndex } from "./textStyles";
import { tokenGroup } from "./tokens";
import { created, updated, warn } from "./log";
import { pluginKey, setup } from "./setup";
import { roleVar } from "./roles";
import { DIVIDER, pageOrder } from "./plan";

export { pluginKey } from "./setup";

export interface Kit extends KitVariables {
  styles: TextStyleIndex;
}

/** Looks up a variable by "Collection/name"; throws if it is missing so bad names fail loudly. */
export function v(kit: Kit, key: string): Variable {
  const variable = kit.vars.get(key);
  if (!variable) throw new Error(`Variable not found: ${key}`);
  return variable;
}
// A variable of the collection with that token group (the config's `tokens.collections`): color, spacing, density, size.
export const color = (kit: Kit, name: string) => v(kit, `${collectionName("color")}/${name}`);
export const space = (kit: Kit, name: string) => v(kit, `${collectionName("spacing")}/${name}`);
export const density = (kit: Kit, name: string) => v(kit, `${collectionName("density")}/${name}`);
export const size = (kit: Kit, name: string) => v(kit, `${collectionName("size")}/${name}`);

export type Num = number | Variable;

export function solid(variable: Variable): SolidPaint {
  const paint: SolidPaint = { type: "SOLID", color: { r: 0, g: 0, b: 0 } };
  return figma.variables.setBoundVariableForPaint(paint, "color", variable);
}

/** True if paints is exactly one visible, opaque solid bound to `variable`. */
function isBoundSolid(paints: ReadonlyArray<Paint> | PluginAPI["mixed"], variable: Variable): boolean {
  if (!Array.isArray(paints) || paints.length !== 1) return false;
  const p = paints[0] as SolidPaint;
  return (
    p.type === "SOLID" &&
    p.visible !== false &&
    (p.opacity ?? 1) === 1 &&
    p.boundVariables?.color?.id === variable.id
  );
}

// The setters below skip writes when the node already has the requested value, so a
// rerun leaves unchanged nodes untouched (rewriting identical bound paints and modes on
// existing nodes has caused Figma to render them black).

export function bindFill(node: MinimalFillsMixin, variable: Variable | null) {
  if (variable) {
    if (!isBoundSolid(node.fills, variable)) node.fills = [solid(variable)];
  } else if (!Array.isArray(node.fills) || node.fills.length) {
    node.fills = [];
  }
}

/** Recolors whichever paints a shape already uses (strokes and/or fills), skipping unchanged ones. */
export function recolor(shape: MinimalFillsMixin & MinimalStrokesMixin, variable: Variable) {
  if (shape.strokes.length && !isBoundSolid(shape.strokes, variable)) shape.strokes = [solid(variable)];
  if (Array.isArray(shape.fills) && shape.fills.length && !isBoundSolid(shape.fills, variable)) {
    shape.fills = [solid(variable)];
  }
}

/** Stroke-width variables (stroke/<name> in the size group's collection) by their value; set once per run by useStrokeScale. */
const strokeScale = new Map<number, Variable>();

/**
 * Registers the stroke-width variables (every stroke/<name> in the collection of the token group "size") by their
 * value in the token file, so bindStroke binds a weight that equals one of them to it (stroke/1 → 1px; a 1.5px
 * stroke/control → 1.5px). The first of two with the same value wins. Without a size group there is no stroke scale.
 */
export function useStrokeScale(kit: { vars: Map<string, Variable> }) {
  strokeScale.clear();
  const size = collectionNameOf("size");
  if (size === undefined) return;
  const values = tokenGroup("size");
  const prefix = `${size}/stroke/`;
  for (const [key, v] of kit.vars) {
    if (!key.startsWith(prefix)) continue;
    const value = values[key.slice(size.length + 1)];
    if (typeof value === "number" && !strokeScale.has(value)) strokeScale.set(value, v);
  }
}

export function bindStroke(
  node: MinimalStrokesMixin & IndividualStrokesMixin,
  variable: Variable,
  sides: { top?: number; right?: number; bottom?: number; left?: number } | number = 1
) {
  if (!isBoundSolid(node.strokes, variable)) node.strokes = [solid(variable)];
  if (node.strokeAlign !== "INSIDE") node.strokeAlign = "INSIDE";
  const w = typeof sides === "number" ? { top: sides, right: sides, bottom: sides, left: sides } : sides;
  const fields: [VariableBindableNodeField, number][] = [
    ["strokeTopWeight", w.top ?? 0],
    ["strokeRightWeight", w.right ?? 0],
    ["strokeBottomWeight", w.bottom ?? 0],
    ["strokeLeftWeight", w.left ?? 0],
  ];
  // Bind widths that are on the stroke scale (by value); other widths, and zero sides, stay literal.
  for (const [field, width] of fields) setNum(node as unknown as SceneNode, field, strokeScale.get(width) ?? width);
}

type Bindable = SceneNode & { setBoundVariable(f: VariableBindableNodeField, v: Variable | null): void };

/** Sets a numeric field to a literal (clearing any binding) or binds it to a variable. */
function boundId(node: SceneNode, field: string): string | undefined {
  const bv = (node as Bindable).boundVariables as Record<string, VariableAlias | undefined> | undefined;
  return bv?.[field]?.id;
}

export function setNum(node: SceneNode, field: VariableBindableNodeField, value: Num) {
  const b = node as Bindable;
  const current = boundId(node, field);
  if (typeof value === "number") {
    if (current) b.setBoundVariable(field, null);
    const rec = node as unknown as Record<string, number>;
    if (rec[field] !== value) rec[field] = value;
  } else if (current !== value.id) {
    b.setBoundVariable(field, value);
  }
}

/** Sets width/height to literals or variables. Literal sizes clear bindings first. */
export function setSize(node: SceneNode & LayoutMixin, width: Num, height: Num) {
  const b = node as Bindable;
  for (const [field, value] of [["width", width], ["height", height]] as const) {
    if (typeof value === "number" && b.boundVariables && (b.boundVariables as Record<string, unknown>)[field]) {
      b.setBoundVariable(field, null);
    }
  }
  const w = typeof width === "number" ? width : node.width;
  const h = typeof height === "number" ? height : node.height;
  if (node.width !== w || node.height !== h) node.resize(Math.max(w, 0.01), Math.max(h, 0.01));
  if (typeof width !== "number" && boundId(node, "width") !== width.id) b.setBoundVariable("width", width);
  if (typeof height !== "number" && boundId(node, "height") !== height.id) b.setBoundVariable("height", height);
}

export function bindRadius(node: SceneNode, value: Num) {
  for (const corner of ["topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"] as const) {
    setNum(node, corner, value);
  }
}

export interface FrameOptions {
  direction?: "HORIZONTAL" | "VERTICAL";
  gap?: Num;
  /** Uniform padding, or separate x (left/right) and y (top/bottom). */
  padding?: Num | { x?: Num; y?: Num };
  fill?: Variable;
  stroke?: Variable;
  /** Per-side stroke weights (default 1 on every side). */
  strokeSides?: { top?: number; right?: number; bottom?: number; left?: number };
  radius?: Num;
  /** Fixed (or variable-bound) width; the frame hugs its content otherwise. */
  width?: Num;
  /** Fixed (or variable-bound) height; the frame hugs its content otherwise. */
  height?: Num;
  /** Stretch to the parent auto-layout frame's width (ignored if width is set). */
  fillWidth?: boolean;
  /** Clip children to the frame bounds (default false). */
  clip?: boolean;
  wrap?: boolean;
  /** Counter-axis alignment. */
  align?: "MIN" | "CENTER" | "MAX";
  /** Primary-axis alignment. */
  justify?: "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN";
}

type LayoutFrame = FrameNode | ComponentNode;

/**
 * Applies auto-layout, spacing, and paint options to an existing frame or component.
 * Declarative: anything not specified is reset (no fill, no stroke, zero padding/gap/radius),
 * so reapplying on a rerun converges to the same result.
 */
export function configureFrame<T extends LayoutFrame>(f: T, opts: FrameOptions = {}): T {
  if (f.getPluginData(pluginKey()) !== "generated") f.setPluginData(pluginKey(), "generated");
  if (f.clipsContent !== !!opts.clip) f.clipsContent = !!opts.clip;
  const horizontal = (opts.direction ?? "VERTICAL") === "HORIZONTAL";
  const w = opts.width;
  const h = opts.height;
  const set = <K extends keyof T>(key: K, value: T[K]) => {
    if (f[key] !== value) f[key] = value;
  };
  set("layoutMode", (horizontal ? "HORIZONTAL" : "VERTICAL") as T["layoutMode"]);
  set("layoutWrap", (opts.wrap && horizontal ? "WRAP" : "NO_WRAP") as T["layoutWrap"]);
  const fill = opts.fillWidth && w === undefined;
  // With fillWidth, the width axis is owned by layoutSizingHorizontal below.
  if (!(fill && horizontal)) {
    set("primaryAxisSizingMode", ((horizontal ? w : h) === undefined ? "AUTO" : "FIXED") as T["primaryAxisSizingMode"]);
  }
  if (!(fill && !horizontal)) {
    set("counterAxisSizingMode", ((horizontal ? h : w) === undefined ? "AUTO" : "FIXED") as T["counterAxisSizingMode"]);
  }
  if (horizontal && fill && h === undefined) set("counterAxisSizingMode", "AUTO" as T["counterAxisSizingMode"]);
  if (!horizontal && fill) set("primaryAxisSizingMode", ((h === undefined ? "AUTO" : "FIXED") as T["primaryAxisSizingMode"]));
  if (w !== undefined || h !== undefined) setSize(f, w ?? f.width, h ?? f.height);
  const parentLayout = f.parent && "layoutMode" in f.parent ? f.parent.layoutMode : "NONE";
  if (fill && parentLayout !== "NONE" && f.layoutSizingHorizontal !== "FILL") f.layoutSizingHorizontal = "FILL";
  set("counterAxisAlignItems", (opts.align ?? "MIN") as T["counterAxisAlignItems"]);
  set("primaryAxisAlignItems", (opts.justify ?? "MIN") as T["primaryAxisAlignItems"]);

  bindFill(f, opts.fill ?? null);
  if (opts.stroke) bindStroke(f, opts.stroke, opts.strokeSides ?? 1);
  else if (f.strokes.length) f.strokes = [];
  bindRadius(f, opts.radius ?? 0);
  setNum(f, "itemSpacing", opts.gap ?? 0);
  if (f.layoutWrap === "WRAP") setNum(f, "counterAxisSpacing", opts.gap ?? 0);

  const p = opts.padding ?? 0;
  const isAxes = typeof p === "object" && !("resolvedType" in p);
  const x = (isAxes ? (p as { x?: Num }).x : (p as Num)) ?? 0;
  const y = (isAxes ? (p as { y?: Num }).y : (p as Num)) ?? 0;
  setNum(f, "paddingLeft", x);
  setNum(f, "paddingRight", x);
  setNum(f, "paddingTop", y);
  setNum(f, "paddingBottom", y);
  return f;
}

/** New auto-layout frame that hugs its content (unless a size is given). */
export function frame(name: string, opts: FrameOptions = {}): FrameNode {
  const f = figma.createFrame();
  f.name = name;
  return configureFrame(f, opts);
}

/** Appends children and returns the parent, for compact tree building. */
export function append<T extends BaseNode & ChildrenMixin>(parent: T, ...children: SceneNode[]): T {
  for (const c of children) parent.appendChild(c);
  return parent;
}

/** A text's color: a Color variable by name (the collection of the token group "color"), a variable, or roles.text. */
export const textColor = (kit: Kit, colorName?: string | Variable): Variable =>
  colorName === undefined ? roleVar(kit, "text") : typeof colorName === "string" ? color(kit, colorName) : colorName;

/**
 * Text node using one of the library's text styles and a bound color: a Color variable's name, a variable, or (by
 * default) the config's roles.text. The style "" (a design system without text styles) uses Figma's default font.
 */
export async function text(kit: Kit, chars: string, style: string, colorName?: string | Variable): Promise<TextNode> {
  const t = figma.createText();
  t.setPluginData(pluginKey(), "generated");
  const s = kit.styles.get(style);
  if (s) await t.setTextStyleIdAsync(s.id);
  else {
    await figma.loadFontAsync(t.fontName as FontName);
    if (style) warn(`Text style "${style}" missing; "${chars.slice(0, 24)}" uses the default font.`);
  }
  t.characters = chars;
  t.name = chars.length > 40 ? chars.slice(0, 40) + "…" : chars;
  bindFill(t, textColor(kit, colorName));
  return t;
}

/** A link text inside an instance, with the same layer in the instance's component. */
interface InstanceLink {
  instance: InstanceNode;
  text: TextNode;
  source: TextNode;
}

/** The link text layer of an instance's main component, by the setup's link rules (`linkInstances`): the first match. */
function linkLayer(main: ComponentNode): string | undefined {
  const { sets = [], byLayers = [] } = setup().linkInstances ?? {};
  const set = main.parent?.type === "COMPONENT_SET" ? main.parent.name : undefined;
  const bySet = sets.find((rule) => rule.set === set);
  if (bySet) return bySet.text;
  const has = (layer: string) => !!main.findChild((n) => n.name === layer);
  return byLayers.find((rule) => rule.layers.length > 0 && rule.layers.every(has))?.text;
}

/**
 * Link text inside instances on a page: in every instance the setup's link rules (`linkInstances`) match, the text
 * layer they name, each with the layer it comes from in the component.
 */
async function instanceLinks(page: PageNode): Promise<InstanceLink[]> {
  const links: InstanceLink[] = [];
  for (const instance of page.findAllWithCriteria({ types: ["INSTANCE"] })) {
    const main = await instance.getMainComponentAsync();
    if (!main) continue;
    const layer = linkLayer(main);
    if (layer === undefined) continue;
    const text = instance.findOne((n) => n.type === "TEXT" && n.name === layer) as TextNode | null;
    const source = main.findOne((n) => n.type === "TEXT" && n.name === layer) as TextNode | null;
    if (text && source) links.push({ instance, text, source });
  }
  return links;
}

/** True if an instance's link text has the text style and decoration of its component's layer. */
const follows = ({ text, source }: InstanceLink) => text.textStyleId === source.textStyleId && text.textDecoration === source.textDecoration;

/**
 * Makes link text inside instances follow its component again. A decoration or text style written straight on
 * an instance's text pins its styling: the text then ignores later changes to the component (Figma doesn't
 * list it as an override, and resetting the instance's overrides doesn't clear it). Writing the component's
 * own text style on that text releases it, and leaves its characters alone.
 */
export async function followLinkStyles(page: PageNode) {
  for (const link of await instanceLinks(page)) {
    if (follows(link) || typeof link.source.textStyleId !== "string") continue;
    if (link.text.fontName !== figma.mixed) await figma.loadFontAsync(link.text.fontName);
    await link.text.setTextStyleIdAsync(link.source.textStyleId);
  }
}

/**
 * Link text inside instances that doesn't follow its component: a text style or underline set straight on the
 * instance's text. One message per instance; empty when every link follows its component.
 */
export async function linkInstanceProblems(page: PageNode): Promise<string[]> {
  return (await instanceLinks(page))
    .filter((link) => !follows(link))
    .map(({ instance, text }) => `${page.name} / "${instance.name}" ("${text.characters}"): its link text has its own text style or underline instead of following the component`);
}

export function rect(name: string, width: number, height: number): RectangleNode {
  const r = figma.createRectangle();
  r.name = name;
  r.resize(Math.max(width, 0.01), Math.max(height, 0.01));
  return r;
}

/** Pins a node to a mode of a collection (e.g. Color → Dark), if that mode exists. */
export function pinMode(kit: Kit, node: FrameNode, collectionName: string, modeName: string): boolean {
  const ctx = kit.collections.get(collectionName);
  const modeId = ctx?.modeIds.get(modeName);
  if (!ctx || !modeId) return false;
  if (node.explicitVariableModes[ctx.collection.id] !== modeId) {
    node.setExplicitVariableModeForCollection(ctx.collection, modeId);
  }
  return true;
}

/**
 * Pins a node to the mode the config's `figma.pinModes` names for each moded collection (by token group), as every
 * generated page does; or to the modes `modes` names the same way.
 */
export function pinModes(kit: Kit, node: FrameNode, modes: Record<string, string> = setup().figma.pinModes ?? {}) {
  const { tokenModel } = setup();
  for (const [group, mode] of Object.entries(modes)) {
    const collection = tokenModel.collections.find((c) => c.group === group);
    if (collection) pinMode(kit, node, collection.name, mode);
  }
}

/** The library's pages, in order (`figma.pages`). They always come first; examples follow them. */
export const libraryPages = (): string[] => setup().figma.pages ?? [];

/** Library pages whose content is redrawn on every build, so the link check skips them (`figma.redrawnPages`). */
export const redrawnPages = (): string[] => setup().figma.redrawnPages ?? [];

/**
 * The pages that hold components, in order: `figma.componentPages.pages` (a page per category), else the one
 * `figma.componentsPage`, else none. The one place that says which pages hold components.
 */
export function componentPageNames(): string[] {
  const { componentPages, componentsPage } = setup().figma;
  if (componentPages) return componentPages.pages;
  return componentsPage === undefined ? [] : [componentsPage];
}

/** The pages components move away from (`figma.componentPages.previous`); none without componentPages. */
export const previousPageNames = (): string[] => setup().figma.componentPages?.previous ?? [];

/** The page a node is on, or null for a node outside any page. */
export function pageOf(node: BaseNode): PageNode | null {
  let n: BaseNode | null = node;
  while (n && n.type !== "PAGE") n = n.parent;
  return n;
}

/** A page of the file by name, or undefined. */
export const pageNamed = (name: string): PageNode | undefined => figma.root.children.find((p) => p.name === name);

/**
 * The pages a component is looked for on, `page` first: with `figma.componentPages`, every component page and every
 * previous page as well (a component found on another one is moved, never recreated); otherwise `page` alone, as
 * before. The pages must be loaded (ensurePages loads the library's; the components scaffold loads the previous ones).
 */
export function componentSearchPages(page: PageNode): PageNode[] {
  if (!setup().figma.componentPages) return [page];
  const others = [...componentPageNames(), ...previousPageNames()].map(pageNamed).filter((p): p is PageNode => !!p && p !== page);
  return [page, ...others];
}

/**
 * True if a node sits in a "Don't" frame (an annotation block's deliberate misuse): instance-reading checks skip it, so
 * the misuse it shows on purpose isn't reported.
 */
export function isDontExample(node: BaseNode): boolean {
  for (let n: BaseNode | null = node; n && n.type !== "PAGE"; n = n.parent) {
    if (n.type === "FRAME" && n.name === "Don't") return true;
  }
  return false;
}

/** The label pages `figma.pageGroups` adds (plan.ts pageOrder); none without it. */
export const labelPageNames = (): string[] => {
  const groups = setup().figma.pageGroups;
  return groups ? pageOrder(groups, libraryPages()).labels : [];
};

/**
 * With `figma.pageGroups` (pre.11): the planned order (plan.ts pageOrder) at the start of the page list: each
 * library page and label page found by name or made, each divider matched by position (one found further on is moved
 * up, as a probe in real Figma showed works; else one is made). A divider directly before a page outside the plan (an
 * example's, ensurePage) is left where it is. A brand-new file's empty "Page 1" becomes the first page. Returns the
 * library pages.
 */
async function ensureGroupedPages(groups: NonNullable<ReturnType<typeof setup>["figma"]["pageGroups"]>): Promise<Map<string, PageNode>> {
  const pages = new Map<string, PageNode>();
  const library = libraryPages();
  const { order } = pageOrder(groups, library);
  const planned = new Set(order.filter((item) => item !== DIVIDER));
  for (const [i, item] of order.entries()) {
    const kids = figma.root.children;
    if (item === DIVIDER) {
      if (kids[i]?.isPageDivider) continue;
      const rest = kids.slice(i + 1);
      const later = rest.find((p, j) => p.isPageDivider && !(rest[j + 1] && !rest[j + 1].isPageDivider && !planned.has(rest[j + 1].name)));
      if (later) figma.root.insertChild(i, later);
      else {
        figma.root.insertChild(i, figma.createPageDivider());
        created(`Page divider at ${i + 1}`);
      }
      continue;
    }
    let page = kids.find((p) => p.name === item && !p.isPageDivider);
    if (!page && i === 0) {
      const blank = kids.find((p) => p.name === "Page 1");
      if (blank) {
        await blank.loadAsync();
        if (blank.children.length === 0) {
          blank.name = item;
          page = blank;
          created(`Page ${item} (renamed from Page 1)`);
        }
      }
    }
    if (!page) {
      page = figma.createPage();
      page.name = item;
      created(library.includes(item) ? `Page ${item}` : `Label page ${item}`);
    }
    await page.loadAsync();
    if (figma.root.children.indexOf(page) !== i) figma.root.insertChild(i, page);
    if (library.includes(item)) pages.set(item, page);
  }
  return pages;
}

/**
 * Ensures the library's pages exist in order, at the start of the page list. A brand-new
 * file's empty "Page 1" becomes the first page instead of being left behind. With `figma.pageGroups`, with their
 * dividers and label pages (ensureGroupedPages).
 */
export async function ensurePages(): Promise<Map<string, PageNode>> {
  const groups = setup().figma.pageGroups;
  if (groups) return ensureGroupedPages(groups);
  const pages = new Map<string, PageNode>();
  for (const [i, name] of libraryPages().entries()) {
    let page = figma.root.children.find((p) => p.name === name);
    if (!page && i === 0) {
      const blank = figma.root.children.find((p) => p.name === "Page 1");
      if (blank) {
        await blank.loadAsync();
        if (blank.children.length === 0) {
          blank.name = name;
          page = blank;
          created(`Page ${name} (renamed from Page 1)`);
        }
      }
    }
    if (!page) {
      page = figma.createPage();
      page.name = name;
      created(`Page ${name}`);
    }
    await page.loadAsync();
    if (figma.root.children.indexOf(page) !== i) figma.root.insertChild(i, page);
    pages.set(name, page);
  }
  return pages;
}

/**
 * A page outside the library (e.g. an example), found by name or created at the end of the page list.
 * A page divider is kept directly before it, so the page list shows where the library ends.
 */
export async function ensurePage(name: string): Promise<PageNode> {
  let page = figma.root.children.find((p) => p.name === name);
  if (!page) {
    page = figma.createPage();
    page.name = name;
    created(`Page ${name}`);
  }
  await page.loadAsync();
  const index = figma.root.children.indexOf(page);
  if (index > 0 && !figma.root.children[index - 1].isPageDivider) {
    try {
      figma.root.insertChild(index, figma.createPageDivider());
      created(`Page divider before ${name}`);
    } catch (e) {
      warn(`Couldn't add a page divider before ${name}: ${(e as Error).message}`);
    }
  }
  return page;
}

/**
 * Removes a previously generated top-level frame by name and returns its position,
 * so a rebuilt frame lands where the user left it. Used for documentation frames
 * that nothing else references.
 */
export function takeOver(page: PageNode, name: string): { x: number; y: number } | null {
  const old = page.children.find((n) => n.name === name && n.getPluginData(pluginKey()) === "generated");
  if (!old) return null;
  const pos = { x: old.x, y: old.y };
  old.remove();
  return pos;
}

/**
 * Single-line truncation with an ending ellipsis. `fill` stretches the text to its auto-layout
 * parent (for fixed-width cells and fields); `maxWidth` caps hugging text (chips, tab labels).
 */
export function truncate(t: TextNode, opts: { fill?: boolean; maxWidth?: number; align?: "LEFT" | "RIGHT" } = {}) {
  if (opts.fill && t.layoutSizingHorizontal !== "FILL") t.layoutSizingHorizontal = "FILL";
  if (!opts.fill && t.layoutSizingHorizontal === "FILL") t.layoutSizingHorizontal = "HUG";
  if (opts.maxWidth !== undefined && t.maxWidth !== opts.maxWidth) t.maxWidth = opts.maxWidth;
  // Filling text truncates at its container's width, so it has no max width of its own.
  if (opts.fill && opts.maxWidth === undefined && t.maxWidth !== null) t.maxWidth = null;
  if (opts.align && t.textAlignHorizontal !== opts.align) t.textAlignHorizontal = opts.align;
  if (t.textTruncation !== "ENDING") t.textTruncation = "ENDING";
  if (t.maxLines !== 1) t.maxLines = 1;
}

/**
 * Removes truncation and lets the text hug its content. Used for numbers: hidden digits are a
 * risk in financial data, so numeric values are never truncated.
 */
export function untruncate(t: TextNode) {
  if (t.textTruncation !== "DISABLED") t.textTruncation = "DISABLED";
  if (t.maxLines !== null) t.maxLines = null;
  if (t.maxWidth !== null) t.maxWidth = null;
  if (t.layoutSizingHorizontal !== "HUG") t.layoutSizingHorizontal = "HUG";
}

/**
 * Description with use / don't-use guidance, for the hidden demo components on the Component architecture
 * page. Published components take their one-sentence description from the documentation registry instead.
 */
export function doc(summary: string, use: string, dont: string): string {
  return `${summary}\n\nUse when: ${use}\nDon't use when: ${dont}`;
}

/** Writes a component description, only when it differs, so reruns don't churn. */
export function setDescription(node: ComponentNode | ComponentSetNode, text: string) {
  if (node.description !== text) node.description = text;
}

/**
 * A width bound to the size scale (size/N in the size group's collection) when that step exists (40 → size/40), else
 * the literal.
 */
export function widthOf(kit: Kit, px: number): Num {
  const size = collectionNameOf("size");
  return (size === undefined ? undefined : kit.vars.get(`${size}/size/${px}`)) ?? px;
}
