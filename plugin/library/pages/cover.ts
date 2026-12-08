// The Cover page: one frame with the design system's name and tagline (`designSystem`) and its version on the left, the
// design system's montage on the right (a hook), and a credit at the bottom left, pinned to the modes the words name.
// It is set as the file's thumbnail, so it's what people see first. Sizes and the credit come from the design system's
// words (format/figma.ts CoverContent); colors and spacing are the config's roles. Cover type is larger than any text
// style, so each line sets its own size in the text styles' font family. Documentation only, so it is redrawn on every
// build at the same place.
//
// pre.11, for the montage hook, each opt-in: `placeScaled` scales an instance (InstanceNode.rescale, so it stays
// linked) to the cover's height less a padding above and below and puts it at the right edge (plan.ts
// scaledPlacement); `callouts` points at named layers of that instance with numbered circles, a line to the card, and a
// right-aligned label (and a muted line) on the left (plan.ts calloutPlaces), kept clear of the title block as far as its
// widest line reaches (reachRight). The tagline's `wrap` sets it at the title block's width. The library checks then
// confirm the cover's size, that the instance is linked, and that every callout found its layer.

import type { CoverContent, CoverType } from "../../../format/figma";
import { Kit, frame, bindFill, pluginKey } from "../../core/helpers";
import { warn } from "../../core/log";
import { roleVar } from "../../core/roles";
import { typography } from "../../core/tokens";
import { noteProblem } from "../../core/problems";
import { CALLOUT, calloutPlaces, reachRight, scaledPlacement, type Box } from "../../core/plan";
import { docPage, docPageDone, docFacts, words, shownUrl } from "../docPage";

/** The design system's own drawing on the cover. */
export interface CoverHooks {
  /** Draws the montage into the cover's root frame, after the name block and before the credit. */
  montage?: (kit: Kit, root: FrameNode) => Promise<void>;
}

/** What this build's cover holds, for the cover check: its frame and size, the scaled instance, the callouts' layers. */
export interface CoverRecord {
  root: FrameNode;
  expected: { width: number; height: number };
  instance?: InstanceNode;
  callouts: { layer: string; found: boolean }[];
}
let record: CoverRecord | undefined;
/** The cover this build drew, if it used placeScaled or callouts (else undefined). */
export const coverRecord = () => (record && (record.instance || record.callouts.length) ? record : undefined);

/**
 * Scales `instance` to fit the cover's height (`height`, the root's by default) less `vpad` above and below, and places
 * it `right` from the root's right edge, centered vertically, outside the root's auto layout. The instance stays linked
 * (rescale is the scale tool). rescale multiplies, so only a fresh instance (scaleFactor 1) is taken (a probe in real Figma: twice 0.5 is 0.25, and a reset keeps it).
 */
export function placeScaled(root: FrameNode, instance: InstanceNode, o: { height?: number; right: number; vpad: number }): Box & { scale: number } {
  if (instance.scaleFactor !== 1) throw new Error(`placeScaled: "${instance.name}" is already scaled (${instance.scaleFactor}); pass a fresh instance`);
  if (instance.parent !== root) root.appendChild(instance);
  if (root.layoutMode !== "NONE") instance.layoutPositioning = "ABSOLUTE";
  const p = scaledPlacement({ width: instance.width, height: instance.height, rootWidth: root.width, rootHeight: o.height ?? root.height, vpad: o.vpad, right: o.right });
  instance.rescale(p.scale);
  instance.x = p.x;
  instance.y = p.y;
  if (record) record.instance = instance;
  return p;
}

/** A callout's text: the text styles' font family, a size and line height in px, a role's color, right-aligned, `width` wide. */
async function calloutText(chars: string, style: string, size: number, lineHeight: number, color: Variable, width: number): Promise<TextNode> {
  const family = typography()?.fontFamily;
  if (!family) throw new Error("The cover's callouts need tokens.typography: their type is set in the text styles' font family");
  const t = figma.createText();
  t.setPluginData(pluginKey(), "generated");
  const fontName = { family, style };
  await figma.loadFontAsync(fontName);
  t.fontName = fontName;
  t.fontSize = size;
  t.lineHeight = { unit: "PIXELS", value: lineHeight };
  t.characters = chars;
  t.name = chars;
  t.textAlignHorizontal = "RIGHT";
  t.textAutoResize = "HEIGHT";
  t.resize(width, t.height);
  bindFill(t, color);
  return t;
}

/**
 * Callouts for named layers of a placed instance: for each part, a numbered circle (CALLOUT.circle, in the accent role)
 * at the layer's vertical center (markerEdges, CALLOUT.gap apart), a line to the card, and a text block left of the
 * circle, right-aligned: the label (600 24/32, the text role), then the line when given (400 20/28, muted). A part whose
 * layer isn't in the instance gets no callout, and the library checks say so. The text never reaches the title block.
 */
export async function callouts(kit: Kit, root: FrameNode, instance: InstanceNode, parts: { layer: string; label: string; line?: string }[]) {
  const top = instance.absoluteBoundingBox?.y ?? 0;
  const found = parts.map((p) => ({ p, node: instance.findOne((n) => n.name === p.layer) }));
  if (record) record.callouts = found.map(({ p, node }) => ({ layer: p.layer, found: !!node }));
  const placed = found.filter((f) => f.node && f.node.absoluteBoundingBox);
  const centers = placed.map((f) => f.node!.absoluteBoundingBox!.y + f.node!.absoluteBoundingBox!.height / 2 - top);
  // The title block's right edge, as far as its widest line reaches (a text set at its natural width can run past the
  // block), so the callouts' text is kept clear of what's drawn, not just of the frame.
  const title = root.findChild((n) => n.name === "Title");
  const titleRight = title ? reachRight(title, "children" in title ? title.children : []) : 0;
  const card = { x: instance.x, y: instance.y, width: instance.width, height: instance.height };
  const { circles, lines, texts, problems } = calloutPlaces(card, centers, titleRight);
  for (const p of problems) noteProblem(p);
  const absolute = (n: SceneNode & { layoutPositioning: "AUTO" | "ABSOLUTE" }, box: { x: number; y: number }) => {
    root.appendChild(n);
    if (root.layoutMode !== "NONE") n.layoutPositioning = "ABSOLUTE";
    n.x = box.x;
    n.y = box.y;
  };
  for (const [i, f] of placed.entries()) {
    const n = i + 1;
    const dot = frame(`Callout ${n}`, { direction: "HORIZONTAL", align: "CENTER", justify: "CENTER", width: CALLOUT.circle, height: CALLOUT.circle, radius: roleVar(kit, "radiusPill"), fill: roleVar(kit, "accent") });
    dot.appendChild(await calloutText(String(n), "Bold", 18, 32, roleVar(kit, "onAccent"), CALLOUT.circle));
    (dot.children[0] as TextNode).textAlignHorizontal = "CENTER";
    absolute(dot, circles[i]);
    const stem = figma.createRectangle();
    stem.name = `Callout line ${n}`;
    stem.setPluginData(pluginKey(), "generated");
    stem.resize(lines[i].width, lines[i].height);
    bindFill(stem, roleVar(kit, "accent"));
    absolute(stem, lines[i]);
    const block = frame(`Callout text ${n}`, { width: CALLOUT.textWidth });
    block.appendChild(await calloutText(f.p.label, "Semi Bold", 24, 32, roleVar(kit, "text"), CALLOUT.textWidth));
    if (f.p.line) block.appendChild(await calloutText(f.p.line, "Regular", 20, 28, roleVar(kit, "textMuted"), CALLOUT.textWidth));
    absolute(block, texts[i]);
  }
}

/** Large cover text: the text styles' font family at the line's size, its color bound to a variable. */
async function coverText(kit: Kit, chars: string, type: CoverType, color: Variable): Promise<TextNode> {
  const family = typography()?.fontFamily;
  if (!family) throw new Error("The cover needs tokens.typography: its type is set in the text styles' font family");
  const t = figma.createText();
  t.setPluginData(pluginKey(), "generated");
  const fontName = { family, style: type.style };
  await figma.loadFontAsync(fontName);
  t.fontName = fontName;
  t.fontSize = type.size;
  t.lineHeight = { unit: "PERCENT", value: 110 };
  t.letterSpacing = { unit: "PERCENT", value: type.letterSpacing ?? 0 };
  t.characters = chars;
  t.name = chars;
  bindFill(t, color);
  return t;
}

/** Draws the Cover page (its frame is `content.title`), sets it as the file's thumbnail and returns its root frame. */
export async function buildCover(kit: Kit, page: PageNode, content: CoverContent, hooks: CoverHooks = {}): Promise<FrameNode> {
  const facts = docFacts();
  const doc = docPage(kit, page, content.title, {
    layout: {
      direction: "HORIZONTAL",
      align: "CENTER",
      justify: "SPACE_BETWEEN",
      padding: { x: content.padding },
      width: content.width,
      height: content.height,
      fill: roleVar(kit, "surface"),
      clip: true,
    },
    pinModes: content.pinModes,
  });
  const root = doc.root;
  record = { root, expected: { width: content.width, height: content.height }, callouts: [] };

  // Left: the eyebrow, name, tagline, version and link.
  const title = frame("Title", { gap: roleVar(kit, "space2xl"), width: content.titleWidth });
  root.appendChild(title);
  if (content.eyebrow) title.appendChild(await coverText(kit, content.eyebrow.text, content.eyebrow, roleVar(kit, "accent")));
  // A wrapper keeps the name's nudge out of the auto layout.
  const name = await coverText(kit, facts.name, content.name, roleVar(kit, "text"));
  const nameBox = frame("Name", { width: content.titleWidth, height: name.height });
  title.appendChild(nameBox);
  nameBox.appendChild(name);
  name.layoutPositioning = "ABSOLUTE";
  name.x = -(content.name.nudge ?? 0);
  name.y = 0;
  if (content.tagline && facts.tagline) {
    const after = content.tagline.breakAfter;
    const chars = after ? facts.tagline.replace(` ${after} `, ` ${after}\n`) : facts.tagline;
    const tagline = await coverText(kit, chars, content.tagline, roleVar(kit, "textMuted"));
    title.appendChild(tagline);
    // pre.11, opt-in: wrapped at the title block's width (else at its natural width, as before).
    if (content.tagline.wrap) {
      tagline.textAutoResize = "HEIGHT";
      tagline.resize(content.titleWidth, tagline.height);
    }
  }
  if (content.version) {
    const version = frame("Version", {
      direction: "HORIZONTAL",
      padding: { x: roleVar(kit, "space2xl"), y: roleVar(kit, "spaceLg") },
      stroke: roleVar(kit, "borderStrong"),
      radius: roleVar(kit, "radiusPill"),
    });
    title.appendChild(version);
    version.appendChild(await coverText(kit, words(content.version.text, facts), content.version, roleVar(kit, "text")));
  }
  if (content.link) {
    const address = await coverText(kit, content.link.label ?? shownUrl(content.link.url), content.link, roleVar(kit, "textMuted"));
    address.textDecoration = "UNDERLINE";
    address.hyperlink = { type: "URL", value: content.link.url };
    title.appendChild(address);
  }

  // Right: the design system's montage.
  if (hooks.montage) await hooks.montage(kit, root);

  // The credit, bottom left, outside the auto layout so it doesn't move the title.
  if (content.credit) {
    const credit = await coverText(kit, content.credit.text, content.credit, roleVar(kit, "textMuted"));
    root.appendChild(credit);
    credit.layoutPositioning = "ABSOLUTE";
    credit.x = content.padding;
    credit.y = content.height - content.padding + (content.credit.offset ?? 0);
  }

  // The cover is the file's thumbnail. It's redrawn on every build (a new node), so it's set again each time.
  try {
    await figma.setFileThumbnailNodeAsync(root);
  } catch (e) {
    warn(`Couldn't set the cover as the file thumbnail: ${(e as Error).message}`);
  }

  docPageDone(content.title, doc);
  return root;
}
