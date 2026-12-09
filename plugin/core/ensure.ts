// In-place ("ensure") builders for component internals and the Components page.
// Children are matched by layer name and type and updated rather than recreated,
// so node IDs stay stable across reruns and instance overrides survive.

import { Kit, FrameOptions, configureFrame, bindFill, bindStroke, bindRadius, recolor, pluginKey, setDescription, textColor, pageOf, componentSearchPages } from "./helpers";
import { created, updated, warn } from "./log";
import { setup } from "./setup";
import { roleVar } from "./roles";
import { stackedColumnProp, variantLayout, type LayoutItem } from "./plan";

type Parent = BaseNode & ChildrenMixin;

function findChild<T extends SceneNode>(parent: Parent, name: string, type: T["type"]): T | undefined {
  return parent.children.find((c) => c.name === name && c.type === type) as T | undefined;
}

function place(parent: Parent, node: SceneNode, index?: number) {
  if (index === undefined) return;
  const clamped = Math.min(index, parent.children.length - 1);
  if (parent.children.indexOf(node) !== clamped) parent.insertChild(clamped, node);
}

/** Where a frame may be found when it isn't in its parent yet (ensureFrame's `move`). */
export interface FrameMove {
  /** Frames or pages that held it before (a section on a previous page, say); it's moved from the first that has it. */
  previousParents?: (Parent | null | undefined)[];
}

/**
 * A frame matched by name in `parent`, created if missing. With `move.previousParents`, a frame of that name found in
 * one of them is moved into `parent` instead (same node: its id and every instance in it stay), and logged as moved.
 */
export function ensureFrame(parent: Parent, name: string, opts: FrameOptions, index?: number, move?: FrameMove): FrameNode {
  let f = findChild<FrameNode>(parent, name, "FRAME");
  if (!f && move?.previousParents) {
    for (const old of move.previousParents) {
      const found = old && old !== parent ? findChild<FrameNode>(old, name, "FRAME") : undefined;
      if (!found) continue;
      parent.appendChild(found);
      f = found;
      updated(`Moved ${name} → ${pageOf(parent)?.name ?? parent.name}`);
      break;
    }
  }
  if (!f) {
    f = figma.createFrame();
    f.name = name;
    parent.appendChild(f);
  }
  configureFrame(f, opts);
  place(parent, f, index);
  return f;
}

/**
 * Text layer matched by name. Characters bound to a component property are left alone. Its color is a Color variable's
 * name or a variable (a role's, roleVar).
 */
export async function ensureText(
  kit: Kit,
  parent: Parent,
  name: string,
  chars: string,
  style: string,
  colorName: string | Variable,
  index?: number
): Promise<TextNode> {
  let t = findChild<TextNode>(parent, name, "TEXT");
  if (!t) {
    t = figma.createText();
    t.name = name;
    parent.appendChild(t);
  }
  if (t.getPluginData(pluginKey()) !== "generated") t.setPluginData(pluginKey(), "generated");
  const s = kit.styles.get(style);
  if (s) {
    if (t.textStyleId !== s.id) await t.setTextStyleIdAsync(s.id);
  } else {
    await figma.loadFontAsync(t.fontName as FontName);
  }
  if (!t.componentPropertyReferences?.characters && t.characters !== chars) t.characters = chars;
  if (t.autoRename) t.autoRename = false;
  bindFill(t, textColor(kit, colorName));
  place(parent, t, index);
  return t;
}

/** Instance matched by name; swapped if it points at a different main component. */
export async function ensureInstance(
  parent: Parent,
  name: string,
  main: ComponentNode,
  index?: number
): Promise<InstanceNode> {
  let inst = findChild<InstanceNode>(parent, name, "INSTANCE");
  if (!inst) {
    inst = main.createInstance();
    inst.name = name;
    parent.appendChild(inst);
  } else if (!inst.componentPropertyReferences?.mainComponent) {
    // Only swap when the main component changed and no instance-swap property owns it.
    const current = await inst.getMainComponentAsync();
    if (current?.id !== main.id) inst.swapComponent(main);
  }
  place(parent, inst, index);
  return inst;
}

/** Removes generated children that are not in `keep` (stale layers from earlier versions). */
export function prune(parent: Parent, keep: SceneNode[]) {
  for (const c of [...parent.children]) if (!keep.includes(c)) c.remove();
}

/** Recolors every "Glyph" layer of an icon instance (strokes and/or fills, whichever it uses). */
export function tintIcon(instance: InstanceNode, variable: Variable) {
  for (const g of instance.findAll((n) => n.name === "Glyph")) recolor(g as VectorNode, variable);
}

// ------------------------------------------------------------ Component properties

/** Adds a component property, or updates the existing one with the same name and type. Returns its key. */
export function ensureProp(
  owner: ComponentSetNode | ComponentNode,
  name: string,
  type: "TEXT" | "BOOLEAN" | "INSTANCE_SWAP",
  defaultValue: string | boolean,
  preferredValues?: InstanceSwapPreferredValue[],
  previousNames: string[] = []
): string {
  const defs = owner.componentPropertyDefinitions;
  const find = (n: string) => Object.keys(defs).find((k) => k.split("#")[0] === n && defs[k].type === type);
  let key = find(name);
  // Renamed property: rename the existing one in place. Its ID suffix is kept, so instance
  // overrides survive (Figma has no property aliases).
  const old = key ? undefined : previousNames.map(find).find(Boolean);
  if (old) {
    key = owner.editComponentProperty(old, { name });
    updated(`Renamed property ${owner.name} / ${old.split("#")[0]} → ${name}`);
  }
  if (key) {
    // Written on every run, changed or not: rewriting a text default returns each bound layer to its own
    // text style (see ensureComponentSet), which keeps variants from sharing one variant's styling.
    return owner.editComponentProperty(key, preferredValues ? { defaultValue, preferredValues } : { defaultValue });
  }
  return owner.addComponentProperty(name, type, defaultValue, preferredValues ? { preferredValues } : undefined);
}

/** A component's variant properties and their values, from the definitions table (runPlugin), ready for combos(). */
export const variantAxes = (component: string) => setup().definitions.componentDef(component).variants;

/**
 * Adds (or updates) a property that the definitions table declares for `owner` (looked up by the owner's
 * name), with the declared type and default. Throws if the definition doesn't list it, so the definitions stay
 * the one place properties are named. For an instance-swap property, pass the default component's ID and the
 * components it may swap to; the definition names the default icon, and the caller resolves it to a node.
 */
export function defineProp(
  owner: ComponentSetNode | ComponentNode,
  name: string,
  swap?: { defaultId: string; preferredValues: InstanceSwapPreferredValue[] }
): string {
  const def = setup().definitions.propertyDef(owner.name, name);
  if (def.type === "INSTANCE_SWAP") {
    if (!swap) throw new Error(`${owner.name} / ${name} is an instance-swap property; pass its default and preferred values.`);
    return ensureProp(owner, name, "INSTANCE_SWAP", swap.defaultId, swap.preferredValues);
  }
  if (def.type === "SLOT") throw new Error(`${owner.name} / ${name} is a slot; slots are created with createSlot(), not as properties.`);
  return ensureProp(owner, name, def.type, def.default as string | boolean);
}

// ------------------------------------------------------------ Component sets

export type Props = Record<string, string>;

export function variantName(props: Props): string {
  return Object.entries(props)
    .map(([k, val]) => `${k}=${val}`)
    .join(", ");
}

export interface ComponentSetSpec {
  name: string;
  /** Earlier names; an existing set found under one is renamed in place (instances stay linked). */
  previousNames?: string[];
  description: string;
  /** Every variant, in display order. */
  variants: Props[];
  /**
   * Maps a variant to the name(s) it had in earlier versions (a property added, renamed, or a
   * value renamed), so the existing variant node is renamed in place and its instances stay
   * linked with the same variant selected. Figma has no property aliases, so this is how renames work.
   */
  legacyVariantName?: (props: Props) => string | (string | undefined)[] | undefined;
  /** Variant property laid out as columns; the other properties form rows. "" stacks every variant in one column. */
  columnProp: string;
  /** Builds or updates one variant's contents in place. */
  build: (comp: ComponentNode, props: Props) => Promise<void>;
  /** Adds component properties and references once the set exists. */
  wire?: (set: ComponentSetNode, variants: ComponentNode[]) => void;
}

const SET_PAD = 16;
const SET_GAP = 16;

/**
 * A variant's height with what hangs below it: absolutely positioned overlays (e.g. the open Select's menu) extend
 * below the variant, so they count, and the next row doesn't overlap. Focus rings are excluded (the gap covers them).
 */
export function extent(n: ComponentNode): number {
  const top = n.absoluteBoundingBox?.y ?? 0;
  const overlays = n.findAll((c) => "layoutPositioning" in c && c.layoutPositioning === "ABSOLUTE" && c.name !== "Focus ring");
  return Math.max(n.height, ...overlays.map((c) => (c.absoluteBoundingBox ? c.absoluteBoundingBox.y + c.absoluteBoundingBox.height - top : 0)));
}

/** The plugin-data key a set's layout column property is kept under (pre.11: variant labels read it). */
export const COLUMN_PROP_KEY = "columnProp";

/**
 * Lays the variants out by the grid rule (plan.ts variantLayout), writing positions and the set's size only where they
 * differ. With `figma.stackSetsWiderThan`, a set whose grid would be wider is laid out in one column
 * (plan.ts stackedColumnProp). With either that or `figma.variantLabels`, the column property used is kept on the set.
 */
function layoutVariants(set: ComponentSetNode, comps: ComponentNode[], variants: Props[], requested: string) {
  const items: LayoutItem[] = comps.map((comp, i) => ({ props: variants[i], width: comp.width, extent: extent(comp) }));
  const { stackSetsWiderThan, variantLabels } = setup().figma;
  const columnProp = stackedColumnProp(items, requested, stackSetsWiderThan, SET_PAD, SET_GAP);
  if ((stackSetsWiderThan !== undefined || variantLabels) && set.getPluginData(COLUMN_PROP_KEY) !== columnProp) set.setPluginData(COLUMN_PROP_KEY, columnProp);
  const layout = variantLayout(items, columnProp, SET_PAD, SET_GAP);
  comps.forEach((comp, i) => {
    const { x, y } = layout.positions[i];
    if (comp.x !== x) comp.x = x;
    if (comp.y !== y) comp.y = y;
  });
  if (set.width !== layout.width || set.height !== layout.height) set.resizeWithoutConstraints(layout.width, layout.height);
}

/**
 * Lays a set's variants out again by the rule ensureComponentSet uses: for a set whose variants grew after it was laid
 * out (slots made once the set exists), so they don't overlap. `variants` gives the order of first appearance (the
 * spec's), else the set's own order. Opt-in: call it after the change; nothing calls it for you.
 */
export function relayoutVariants(set: ComponentSetNode, columnProp: string, variants?: Props[]) {
  const comps = set.children.filter((c): c is ComponentNode => c.type === "COMPONENT");
  const ordered = variants
    ? variants.map((p) => comps.find((c) => c.name === variantName(p))).filter((c): c is ComponentNode => !!c)
    : comps;
  const rest = comps.filter((c) => !ordered.includes(c));
  const all = [...ordered, ...rest];
  layoutVariants(set, all, all.map((c) => ({ ...c.variantProperties })), columnProp);
}

/**
 * Returns an instance to its main component's state (`removeOverrides()`): layer, size and nested-instance overrides go;
 * the content of the instance's own slots and its own property values stay. Content it holds in a nested instance's slot
 * (its own copy of that slot's content, such as words in a nested menu) goes with the overrides; in some long-lived files
 * the slot then went on listing the removed layers, and reading them failed (author guide: "Resetting an instance").
 * `removeOverrides()` also gives the instance its main's name back, so its own name is written again: the next build
 * finds it by that name. The caller then writes every property and value it means, so a rebuild leaves the instance
 * exactly as the plugin writes it. Opt-in: call it before writing.
 */
export function resetInstance(instance: InstanceNode) {
  const name = instance.name;
  instance.removeOverrides();
  if (instance.name !== name) instance.name = name;
}

/** An instance's main component, read without the synchronous call dynamic-page refuses; null if it has none. */
export const mainOf = (instance: InstanceNode): Promise<ComponentNode | null> => instance.getMainComponentAsync();

export function findComponentSet(page: PageNode, name: string): ComponentSetNode | undefined {
  return page.findOne((n) => n.type === "COMPONENT_SET" && n.name === name) as ComponentSetNode | undefined;
}

export function findComponent(page: PageNode, name: string): ComponentNode | undefined {
  return page.findOne((n) => n.type === "COMPONENT" && n.name === name) as ComponentNode | undefined;
}

/** The first set of that name on the pages a component is searched on (componentSearchPages), the given page first. */
function findSetAcross(page: PageNode, name: string): ComponentSetNode | undefined {
  for (const p of componentSearchPages(page)) {
    const found = findComponentSet(p, name);
    if (found) return found;
  }
  return undefined;
}

function findComponentAcross(page: PageNode, name: string): ComponentNode | undefined {
  for (const p of componentSearchPages(page)) {
    const found = findComponent(p, name);
    if (found) return found;
  }
  return undefined;
}

/**
 * Moves a component (or set) found on another page into `parent` at `index`: the same node, so its id, its key and
 * every instance's link stay. Only across pages: on its own page a node the user moved stays where it is.
 */
function moveAcrossPages(node: ComponentNode | ComponentSetNode, parent: FrameNode, index: number) {
  const target = pageOf(parent);
  if (!target || pageOf(node) === target) return;
  parent.insertChild(Math.min(index, parent.children.length), node);
  updated(`Moved ${node.name} → ${target.name}`);
}

/**
 * Creates the component set on first run; afterwards updates each variant in place
 * (matched by variant name) and adds any variants that are new in the spec.
 * If the user moved the set elsewhere on the page, it stays where it is. The set's frame is drawn with the config's
 * roles: panel (fill), border (dashed stroke) and radiusMd.
 */
export async function ensureComponentSet(
  kit: Kit,
  page: PageNode,
  parent: FrameNode,
  index: number,
  spec: ComponentSetSpec
): Promise<ComponentSetNode> {
  let set = findSetAcross(page, spec.name);
  for (const old of spec.previousNames ?? []) {
    if (set) break;
    set = findSetAcross(page, old);
    if (set) {
      set.name = spec.name;
      updated(`Renamed ${old} → ${spec.name}`);
    }
  }
  if (set) moveAcrossPages(set, parent, index);
  // Figma stores styling with a text property: a text style or decoration written on one variant's bound
  // layer is copied to every variant that shares the property. Rewriting the property's default clears that
  // and returns each layer to its own text style, so it is done before the variants are rebuilt (and again
  // when the property is wired). For the same reason, never write a decoration on a bound text layer: use a
  // text style that has it (Label-link, Body-link).
  if (set) {
    for (const [key, def] of Object.entries(set.componentPropertyDefinitions)) {
      if (def.type === "TEXT") set.editComponentProperty(key, { defaultValue: def.defaultValue });
    }
  }
  const comps: ComponentNode[] = [];
  for (const props of spec.variants) {
    const name = variantName(props);
    const raw = set ? spec.legacyVariantName?.(props) : undefined;
    const legacy = (Array.isArray(raw) ? raw : [raw]).filter((n): n is string => !!n);
    if (set && legacy.length && !set.children.some((c) => c.name === name)) {
      const old = set.children.find((c) => c.type === "COMPONENT" && legacy.includes(c.name));
      if (old) {
        updated(`Renamed variant ${spec.name} / ${old.name} → ${name}`);
        old.name = name;
      }
    }
    let comp = set?.children.find((c) => c.type === "COMPONENT" && c.name === name) as ComponentNode | undefined;
    if (!comp) {
      comp = figma.createComponent();
      comp.name = name;
      (set ?? parent).appendChild(comp);
      if (set) created(`Variant ${spec.name} / ${name}`);
    }
    await spec.build(comp, props);
    comps.push(comp);
  }

  if (!set) {
    set = figma.combineAsVariants(comps, parent, index);
    set.name = spec.name;
    created(`Component ${spec.name} (${comps.length} variants)`);
  } else {
    updated(`Component ${spec.name}`);
    if (set.parent === parent) {
      const i = Math.min(index, parent.children.length - 1);
      if (parent.children.indexOf(set) !== i) parent.insertChild(i, set);
    }
    for (const c of set.children) {
      if (!comps.includes(c as ComponentNode)) {
        warn(`${spec.name} has a variant not in the spec ("${c.name}"); kept. Delete it manually if unused.`);
      }
    }
  }

  setDescription(set, spec.description);
  if (set.getPluginData(pluginKey()) !== "generated") set.setPluginData(pluginKey(), "generated");
  bindFill(set, roleVar(kit, "panel"));
  bindStroke(set, roleVar(kit, "border"));
  if (set.dashPattern.join() !== "4,4") set.dashPattern = [4, 4];
  bindRadius(set, roleVar(kit, "radiusMd"));
  spec.wire?.(set, comps);
  layoutVariants(set, comps, spec.variants, spec.columnProp);
  return set;
}

/** A single (non-variant) component, created on first run and updated in place afterwards. */
export function ensureComponent(
  page: PageNode,
  parent: FrameNode,
  index: number,
  name: string,
  description: string,
  previousNames: string[] = []
): ComponentNode {
  let comp = findComponentAcross(page, name);
  for (const old of previousNames) {
    if (comp) break;
    comp = findComponentAcross(page, old);
    if (comp) {
      comp.name = name;
      updated(`Renamed ${old} → ${name}`);
    }
  }
  if (comp) moveAcrossPages(comp, parent, index);
  if (!comp) {
    comp = figma.createComponent();
    comp.name = name;
    parent.appendChild(comp);
    created(`Component ${name}`);
  } else {
    updated(`Component ${name}`);
  }
  if (comp.parent === parent) {
    const i = Math.min(index, parent.children.length - 1);
    if (parent.children.indexOf(comp) !== i) parent.insertChild(i, comp);
  }
  setDescription(comp, description);
  if (comp.getPluginData(pluginKey()) !== "generated") comp.setPluginData(pluginKey(), "generated");
  return comp;
}

/** References a component property from a (possibly nested) layer, by layer name. */
export function reference(
  owner: ComponentNode,
  layerName: string,
  field: "characters" | "visible" | "mainComponent",
  key: string
) {
  const node = owner.findOne((n) => n.name === layerName);
  if (!node) return;
  const refs = node.componentPropertyReferences ?? {};
  if (refs[field] !== key) node.componentPropertyReferences = { ...refs, [field]: key };
}

/** The variant of a set matching `props` (keys in the set's declaration order). */
export function variantOf(set: ComponentSetNode, props: Props): ComponentNode {
  const name = variantName(props);
  const comp = set.children.find((c) => c.type === "COMPONENT" && c.name === name);
  if (!comp) throw new Error(`${set.name} has no variant "${name}"`);
  return comp as ComponentNode;
}

/**
 * Sets instance properties by name ("Label", "Tone", ...), writing only values that
 * differ so reruns leave unchanged instances untouched.
 */
export function setProps(inst: InstanceNode, values: Record<string, string | boolean>) {
  const props = inst.componentProperties;
  const update: Record<string, string | boolean> = {};
  for (const [name, value] of Object.entries(values)) {
    const key = Object.keys(props).find((k) => k === name || k.split("#")[0] === name);
    if (!key) {
      warn(`Instance "${inst.name}" has no property "${name}"; skipped.`);
      continue;
    }
    if (props[key].value !== value) update[key] = value;
  }
  if (Object.keys(update).length) inst.setProperties(update);
}

/** First nested instance with the given layer name. */
export function nested(inst: InstanceNode, name: string): InstanceNode | undefined {
  return inst.findOne((n) => n.type === "INSTANCE" && n.name === name) as InstanceNode | undefined;
}

/** Cartesian product of variant property values, in declaration order. */
export function combos(axes: Record<string, readonly string[]>): Props[] {
  return Object.entries(axes).reduce<Props[]>(
    (acc, [key, values]) =>
      acc.reduce<Props[]>((out, p) => out.concat(values.map((val) => ({ ...p, [key]: val }))), []),
    [{}]
  );
}

/**
 * Focus indicator: a 2px outline in the config's roles.focus, drawn as an absolutely positioned layer, so it never
 * shifts auto layout. "outside" sits 3px outside the control (buttons, chips, checkbox, input
 * fields); "inside" sits on the edge (grid cells, tabs, which touch their neighbours); "inset" sits
 * 1px further in, inside a flagged cell's warning/error border so both stay visible. Pass on=false
 * to remove it from non-focus variants. `comp` can also be a frame inside a component (an input's Field).
 */
export function ensureFocusRing(
  kit: Kit,
  comp: ComponentNode | FrameNode,
  on: boolean,
  radius: Variable | null,
  placement: "outside" | "inside" | "inset" = "outside"
): FrameNode | null {
  let ring = comp.findChild((n) => n.name === "Focus ring" && n.type === "FRAME") as FrameNode | null;
  if (!on) {
    ring?.remove();
    return null;
  }
  if (!ring) {
    ring = figma.createFrame();
    ring.name = "Focus ring";
    comp.appendChild(ring);
  }
  if (ring.getPluginData(pluginKey()) !== "generated") ring.setPluginData(pluginKey(), "generated");
  if (ring.layoutPositioning !== "ABSOLUTE") ring.layoutPositioning = "ABSOLUTE";
  if (!Array.isArray(ring.fills) || ring.fills.length) ring.fills = [];
  bindStroke(ring, roleVar(kit, "focus"), 2);
  if (radius) bindRadius(ring, radius);
  const offset = placement === "outside" ? 3 : placement === "inset" ? -1 : 0;
  const w = comp.width + offset * 2;
  const h = comp.height + offset * 2;
  if (ring.width !== w || ring.height !== h) ring.resize(w, h);
  if (ring.x !== -offset) ring.x = -offset;
  if (ring.y !== -offset) ring.y = -offset;
  if (ring.constraints.horizontal !== "STRETCH" || ring.constraints.vertical !== "STRETCH") {
    ring.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
  }
  if (ring.clipsContent) ring.clipsContent = false;
  // Keep it on top of the control's content.
  if (comp.children.indexOf(ring) !== comp.children.length - 1) comp.appendChild(ring);
  return ring;
}
