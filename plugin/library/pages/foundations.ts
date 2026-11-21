// The Foundations page, from the config's collections and text styles and the design system's words (format/figma.ts
// FoundationsContent): color swatches in every mode side by side, each with its value and alias; ramps; type
// specimens; dimension scales; and moded alias collections (such as density) with the design system's own sample.
// Every swatch, bar and sample is bound to the variable it documents, so the page follows the tokens; everything else
// is drawn with the config's roles. Documentation only, so it is redrawn on every build at the same place.

import type { Collection } from "../../../config/types";
import type { ColorSection, FoundationsContent, ModesSection, RampSection, ScalesSection, TypeSection } from "../../../format/figma";
import { Kit, v, frame, append, text, rect, bindFill, bindStroke, bindRadius, setNum, pinMode } from "../../core/helpers";
import { entries, aliasTarget, tokenGroup, typography, type ModeValues, type TextStyleToken } from "../../core/tokens";
import { collections, scopesFor } from "../../core/variables";
import { roleVar, roleStyle } from "../../core/roles";
import { docPage, docPageDone, docHeader, section, panel } from "../docPage";

/** The design system's own drawing on the Foundations page. */
export interface FoundationsHooks {
  /** A sample drawn into each mode's panel of a "modes" section, by the section's collection (its token group). */
  modeSample?: Record<string, (kit: Kit, panel: FrameNode, mode: string) => Promise<void>>;
}

const SWATCH_W = 148;
const SWATCH_GAP = 12;
const SWATCHES_PER_ROW = 6;
const RAMP_W = 72;
/** A width or height wider than this is drawn as a bar, not a square. */
const MAX_SQUARE = 64;

/** A collection of `tokens.collections`, by token group; stops with one line if there is none. */
function collectionOf(group: string): Collection {
  const found = collections().find((c) => c.group === group);
  if (!found) throw new Error(`Foundations: no collection in tokens.collections has the token group "${group}"`);
  return found;
}

/** A collection's token names, in the token file's order ("ramp/step" in a ramps collection). */
function namesOf(c: Collection): string[] {
  const group = tokenGroup(c.group);
  if (c.shape === "flat") return entries<unknown>(group).map(([name]) => name);
  const names: string[] = [];
  for (const [ramp, steps] of entries<Record<string, unknown>>(group)) for (const step of Object.keys(steps)) names.push(`${ramp}/${step}`);
  return names;
}

/** A token's raw value in a collection ("ramp/step" in a ramps collection), or undefined. */
function rawIn(c: Collection, name: string): unknown {
  const group = tokenGroup(c.group);
  if (c.shape === "flat") return group[name];
  const slash = name.indexOf("/");
  return (group[name.slice(0, slash)] as Record<string, unknown> | undefined)?.[name.slice(slash + 1)];
}

/** The value an alias resolves to: the token in the first of the collection's aliased collections that has it. */
function aliasedValue(c: Collection, target: string): unknown {
  for (const group of c.aliases ?? []) {
    const value = rawIn(collectionOf(group), target);
    if (value !== undefined) return value;
  }
  return undefined;
}

/** A token's value in a mode (its only value in a single-mode collection). */
function valueIn(c: Collection, name: string, mode: string): unknown {
  const raw = rawIn(c, name);
  return c.modes === "$modes" ? (raw as ModeValues<unknown>)[mode] : raw;
}

/** The variable of a collection's token. */
const variableOf = (kit: Kit, c: Collection, name: string) => v(kit, `${c.name}/${name}`);

/** The modes of a collection that exist in this file, in order. */
const modesIn = (kit: Kit, c: Collection) => [...kit.collections.get(c.name)!.modeIds.keys()];

// ---------------------------------------------------------------- Color

async function colorSwatch(kit: Kit, c: Collection, name: string, mode: string): Promise<FrameNode> {
  const raw = String(valueIn(c, name, mode));
  const alias = aliasTarget(raw);
  const hex = alias ? String(aliasedValue(c, alias)) : raw;
  const s = frame(name, { gap: roleVar(kit, "spaceXs"), width: SWATCH_W });
  const chip = rect("Swatch", SWATCH_W, 48);
  bindFill(chip, variableOf(kit, c, name));
  bindStroke(chip, roleVar(kit, "border"));
  bindRadius(chip, roleVar(kit, "radiusSm"));
  append(
    s,
    chip,
    await text(kit, name, roleStyle("textLabel")),
    await text(kit, alias ? `${hex} · ${alias}` : hex, roleStyle("textCaption"), roleVar(kit, "textMuted"))
  );
  // Labels wrap inside the swatch width instead of overflowing.
  for (const child of s.children) if (child.type === "TEXT") child.layoutSizingHorizontal = "FILL";
  return s;
}

/** The swatch groups: the section's, or one per first part of a name. */
function groupsOf(spec: ColorSection, names: string[]): { label: string; prefixes: string[] }[] {
  if (spec.groups) return spec.groups;
  const groups: { label: string; prefixes: string[] }[] = [];
  for (const name of names) {
    const first = name.split("/")[0];
    if (!groups.some((g) => g.label === first)) groups.push({ label: first, prefixes: [`${first}/`] });
  }
  return groups;
}

async function colorModePanel(kit: Kit, spec: ColorSection, c: Collection, mode: string): Promise<FrameNode> {
  const p = panel(kit, `${c.name}/${mode}`, { fill: roleVar(kit, "surface") });
  pinMode(kit, p, c.name, mode);
  p.appendChild(await text(kit, mode, roleStyle("textHeading")));
  const names = namesOf(c);
  for (const { label, prefixes } of groupsOf(spec, names)) {
    const group = frame(`Group/${label}`, { gap: roleVar(kit, "spaceMd") });
    group.appendChild(await text(kit, label, roleStyle("textLabel"), roleVar(kit, "textMuted")));
    const row = frame(`Swatches/${label}`, {
      direction: "HORIZONTAL",
      gap: roleVar(kit, "spaceLg"),
      wrap: true,
      width: SWATCHES_PER_ROW * SWATCH_W + (SWATCHES_PER_ROW - 1) * SWATCH_GAP,
    });
    for (const n of names.filter((n) => prefixes.some((p) => n.startsWith(p)))) row.appendChild(await colorSwatch(kit, c, n, mode));
    group.appendChild(row);
    p.appendChild(group);
  }
  return p;
}

async function colorSection(kit: Kit, spec: ColorSection): Promise<FrameNode> {
  const c = collectionOf(spec.collection);
  const s = await section(kit, spec.title, spec.description);
  const row = frame(`${c.name}/Modes`, { direction: "HORIZONTAL", gap: roleVar(kit, "space2xl") });
  for (const mode of modesIn(kit, c)) row.appendChild(await colorModePanel(kit, spec, c, mode));
  s.appendChild(row);
  return s;
}

// ---------------------------------------------------------------- Ramps

async function rampSection(kit: Kit, spec: RampSection): Promise<FrameNode> {
  const c = collectionOf(spec.collection);
  const s = await section(kit, spec.title, spec.description);
  const p = panel(kit, `${c.name}/Ramps`);
  for (const [ramp, steps] of entries<Record<string, unknown>>(tokenGroup(c.group))) {
    const row = frame(`Ramp/${ramp}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceMd") });
    const label = frame("Label", { width: RAMP_W });
    label.appendChild(await text(kit, ramp, roleStyle("textLabel")));
    row.appendChild(label);
    for (const [step, hex] of Object.entries(steps)) {
      const sw = frame(`${ramp}/${step}`, { gap: roleVar(kit, "spaceXs"), width: RAMP_W });
      const chip = rect("Swatch", RAMP_W, 40);
      bindFill(chip, variableOf(kit, c, `${ramp}/${step}`));
      bindStroke(chip, roleVar(kit, "border"));
      bindRadius(chip, roleVar(kit, "radiusXs"));
      append(sw, chip, await text(kit, step, roleStyle("textLabel")), await text(kit, String(hex), roleStyle("textCaption"), roleVar(kit, "textMuted")));
      row.appendChild(sw);
    }
    p.appendChild(row);
  }
  s.appendChild(p);
  return s;
}

// ---------------------------------------------------------------- Type

async function typeSection(kit: Kit, spec: TypeSection): Promise<FrameNode | null> {
  const type = typography();
  if (!type) return null;
  const description = typeof spec.description === "function" ? spec.description({ fontFamily: type.fontFamily }) : spec.description;
  const s = await section(kit, spec.title, description);
  const p = panel(kit, `${spec.title}/Specimens`);
  for (const [name, style] of Object.entries<TextStyleToken>(type.styles)) {
    const row = frame(`Type/${name}`, { direction: "HORIZONTAL", gap: roleVar(kit, "space2xl"), align: "CENTER" });
    const meta = frame("Meta", { gap: roleVar(kit, "space2xs"), width: 200 });
    const textCase = style.textCase && style.textCase !== "ORIGINAL" ? ` · ${style.textCase}` : "";
    append(
      meta,
      await text(kit, name, roleStyle("textLabel")),
      await text(kit, `${style.fontSize}/${style.lineHeight} · ${style.fontStyle}${textCase}`, roleStyle("textCaption"), roleVar(kit, "textMuted"))
    );
    row.appendChild(meta);
    row.appendChild(await text(kit, spec.samples?.[name] ?? name, name));
    p.appendChild(row);
  }
  if (spec.note) p.appendChild(await text(kit, spec.note, roleStyle("textCaption"), roleVar(kit, "note")));
  s.appendChild(p);
  return s;
}

// ---------------------------------------------------------------- Dimension scales

type Sample = "bar" | "radius" | "stroke" | "square" | "value";

/** How a dimension token is drawn, from its Figma scopes. */
function sampleOf(c: Collection, name: string, value: number): Sample {
  const scopes: string[] = scopesFor(c, name);
  if (scopes.indexOf("CORNER_RADIUS") >= 0) return "radius";
  if (scopes.indexOf("STROKE_FLOAT") >= 0) return "stroke";
  if (scopes.indexOf("GAP") >= 0) return "bar";
  if (scopes.indexOf("WIDTH_HEIGHT") >= 0) return value > MAX_SQUARE ? "bar" : "square";
  return "value";
}

async function bar(kit: Kit, variable: Variable, name: string, value: number): Promise<FrameNode> {
  const line = frame(name, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceLg"), align: "CENTER" });
  const label = frame("Label", { width: 96 });
  label.appendChild(await text(kit, `${name}`, roleStyle("textLabel")));
  const b = rect("Bar", value, 12);
  bindFill(b, roleVar(kit, "accent"));
  setNum(b, "height", roleVar(kit, "barHeight"));
  if (value > 0) setNum(b, "width", variable);
  else b.visible = false;
  append(line, label, b, await text(kit, `${value}`, roleStyle("textCaption"), roleVar(kit, "textMuted")));
  return line;
}

async function sample(kit: Kit, kind: Exclude<Sample, "bar">, variable: Variable, name: string, value: number): Promise<FrameNode> {
  const item = frame(name, { gap: roleVar(kit, "spaceMd"), align: "CENTER" });
  const shapes: SceneNode[] = [];
  if (kind === "radius") {
    const box = rect("Sample", 64, 64);
    bindFill(box, roleVar(kit, "accentSubtle"));
    bindStroke(box, roleVar(kit, "accent"));
    bindRadius(box, variable);
    shapes.push(box);
  } else if (kind === "stroke") {
    // A bordered sample using the width it shows (bound to it by the stroke scale).
    const box = rect("Sample", 48, 24);
    bindStroke(box, roleVar(kit, "accent"), value);
    bindRadius(box, roleVar(kit, "radiusSm"));
    shapes.push(box);
  } else if (kind === "square") {
    const box = rect("Sample", value, value);
    bindFill(box, roleVar(kit, "accentSubtle"));
    bindStroke(box, roleVar(kit, "accent"));
    setNum(box, "width", variable);
    setNum(box, "height", variable);
    shapes.push(box);
  }
  append(item, ...shapes, await text(kit, name, roleStyle("textLabel")), await text(kit, `${value}`, roleStyle("textCaption"), roleVar(kit, "textMuted")));
  return item;
}

async function scalesSection(kit: Kit, spec: ScalesSection): Promise<FrameNode> {
  const s = await section(kit, spec.title, spec.description);
  const row = frame(spec.row, { direction: "HORIZONTAL", gap: roleVar(kit, "space2xl") });
  const panels: FrameNode[] = [];
  for (const p of spec.panels) {
    const node = panel(kit, p.name);
    if (p.label) node.appendChild(await text(kit, p.label, roleStyle("textLabel"), roleVar(kit, "textMuted")));
    panels.push(node);
  }
  // Collection by collection, in the panels' order: each panel's row first, then every token into the first panel
  // whose collection and pattern match it; the rows join their panels once the collection is done.
  const groups: string[] = [];
  for (const p of spec.panels) if (groups.indexOf(p.collection) < 0) groups.push(p.collection);
  const rows = new Map<number, FrameNode>();
  for (const group of groups) {
    const c = collectionOf(group);
    const mine: number[] = [];
    spec.panels.forEach((p, i) => {
      if (p.collection === group) mine.push(i);
    });
    for (const i of mine) {
      const r = spec.panels[i].row;
      if (r) rows.set(i, frame(r.name, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl"), align: r.align }));
    }
    for (const [name, raw] of entries<unknown>(tokenGroup(c.group))) {
      const i = mine.find((j) => spec.panels[j].match === undefined || new RegExp(spec.panels[j].match!).test(name));
      if (i === undefined || typeof raw !== "number") continue;
      const kind = sampleOf(c, name, raw);
      const variable = variableOf(kit, c, name);
      if (kind === "bar") panels[i].appendChild(await bar(kit, variable, name, raw));
      else (rows.get(i) ?? panels[i]).appendChild(await sample(kit, kind, variable, name, raw));
    }
    for (const i of mine) {
      const r = rows.get(i);
      if (r) panels[i].appendChild(r);
    }
  }
  append(row, ...panels);
  s.appendChild(row);
  return s;
}

// ---------------------------------------------------------------- Moded alias collections (density)

async function modePanel(kit: Kit, c: Collection, mode: string, hooks: FoundationsHooks): Promise<FrameNode> {
  const p = panel(kit, `${c.name}/${mode}`);
  pinMode(kit, p, c.name, mode);
  p.appendChild(await text(kit, mode, roleStyle("textHeading")));
  const values = frame("Values", { gap: roleVar(kit, "space2xs") });
  for (const name of namesOf(c)) {
    const raw = valueIn(c, name, mode);
    const target = aliasTarget(String(raw)) ?? raw;
    const px = aliasedValue(c, String(target));
    values.appendChild(await text(kit, `${name} → ${target}${px !== undefined ? ` (${px})` : ""}`, roleStyle("textCaption"), roleVar(kit, "textMuted")));
  }
  p.appendChild(values);
  const draw = hooks.modeSample?.[c.group];
  if (draw) await draw(kit, p, mode);
  return p;
}

async function modesSection(kit: Kit, spec: ModesSection, hooks: FoundationsHooks): Promise<FrameNode> {
  const c = collectionOf(spec.collection);
  const s = await section(kit, spec.title, spec.description);
  const row = frame(`${c.name}/Modes`, { direction: "HORIZONTAL", gap: roleVar(kit, "space2xl") });
  for (const mode of modesIn(kit, c)) row.appendChild(await modePanel(kit, c, mode, hooks));
  s.appendChild(row);
  return s;
}

// ---------------------------------------------------------------- Page

/** Draws the Foundations page (its frame is `content.title`) and returns its root frame. */
export async function buildFoundations(kit: Kit, page: PageNode, content: FoundationsContent, hooks: FoundationsHooks = {}): Promise<FrameNode> {
  const doc = docPage(kit, page, content.title);
  const header = await docHeader(kit, content.title, content.intro);
  const sections: FrameNode[] = [];
  for (const spec of content.sections) {
    const s =
      spec.kind === "colors" ? await colorSection(kit, spec)
      : spec.kind === "ramps" ? await rampSection(kit, spec)
      : spec.kind === "typography" ? await typeSection(kit, spec)
      : spec.kind === "scales" ? await scalesSection(kit, spec)
      : await modesSection(kit, spec, hooks);
    if (s) sections.push(s);
  }
  append(doc.root, header, ...sections);
  docPageDone(content.title, doc);
  return doc.root;
}
