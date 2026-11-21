// The scaffold of a documentation page (Foundations, Read me, Cover, Guidelines, Patterns): its root frame, redrawn on
// every build at the place the old one was left; its header and footer; titled sections; panels. The facts a page's
// words may be made from. And the frame a template keeps, which is found again by its node ID (stored on the page), so
// a designer's duplicates of it are never touched.
// Every token and text style here is one of the config's roles (plugin/core/roles.ts).

import type { DocFacts, Words } from "../../format/figma";
import { Kit, frame, append, text, pinModes, takeOver, pluginKey, type FrameOptions } from "../core/helpers";
import { para } from "../core/docBlocks";
import { created, updated } from "../core/log";
import { roleVar, roleStyle, type Role } from "../core/roles";
import { setup } from "../core/setup";

/** The facts a page's words may be made from: the design system's name and tagline, and its version. */
export function docFacts(): DocFacts {
  const { designSystem, version } = setup();
  return { name: designSystem.name, tagline: designSystem.tagline ?? "", version };
}

/** Words as a page shows them: made from the facts when they are a function. */
export const words = (w: Words, facts: DocFacts = docFacts()): string => (typeof w === "function" ? w(facts) : w);

/** An address as people read it: no scheme, no trailing slash. */
export const shownUrl = (url: string) => url.replace(/^https:\/\//, "").replace(/\/$/, "");

/** A documentation page's root frame, and where its old frame was (null for a first build). */
export interface DocPage {
  root: FrameNode;
  pos: { x: number; y: number } | null;
}

/** How a documentation page's root frame differs from the usual one. */
export interface DocPageOptions {
  /** The gap between the page's parts, a spacing role (pagePadding without it). */
  gap?: Role;
  /** A fixed width; the page hugs its content without it. */
  width?: number;
  /** The root frame's own layout instead of the page's (a cover). */
  layout?: FrameOptions;
  /** The modes to pin the root to, by token group, instead of `figma.pinModes`. */
  pinModes?: Record<string, string>;
}

/**
 * Starts a documentation page: removes the page's old generated frame named `name`, keeping its place, and draws the new
 * root there, with the pagePadding role as its padding and (unless `opts.gap` names another) its gap, the surface role
 * as its fill, and the pinned modes (`figma.pinModes`).
 */
export function docPage(kit: Kit, page: PageNode, name: string, opts: DocPageOptions = {}): DocPage {
  const pos = takeOver(page, name);
  const root = frame(
    name,
    opts.layout ?? {
      gap: roleVar(kit, opts.gap ?? "pagePadding"),
      padding: roleVar(kit, "pagePadding"),
      width: opts.width,
      fill: roleVar(kit, "surface"),
    }
  );
  pinModes(kit, root, opts.pinModes);
  page.appendChild(root);
  if (pos) {
    root.x = pos.x;
    root.y = pos.y;
  }
  return { root, pos };
}

/** Logs a documentation page as updated (its frame was there) or created. */
export function docPageDone(name: string, { pos }: DocPage) {
  if (pos) updated(`Page ${name}`);
  else created(`Page ${name} content`);
}

/** A page's header: its title (textDisplay) and an intro (textBody, textMuted). Not yet placed on the page (Foundations). */
export async function docHeader(kit: Kit, title: string, intro?: string): Promise<FrameNode> {
  const header = frame("Header", { gap: roleVar(kit, "spaceMd") });
  append(header, await text(kit, title, roleStyle("textDisplay")), ...(intro ? [await text(kit, intro, roleStyle("textBody"), roleVar(kit, "textMuted"))] : []));
  return header;
}

/**
 * A page's header placed at the top of `root` and stretched to its width: the title (textDisplay), an optional subtitle
 * (textLabel, textMuted), and the intro as a paragraph that wraps (Read me, Guidelines, Patterns).
 */
export async function pageHeader(kit: Kit, root: FrameNode, title: string, intro: string, subtitle?: string): Promise<FrameNode> {
  const header = frame("Header", { gap: roleVar(kit, "spaceMd") });
  root.appendChild(header);
  header.layoutSizingHorizontal = "FILL";
  header.appendChild(await text(kit, title, roleStyle("textDisplay")));
  if (subtitle !== undefined) header.appendChild(await text(kit, subtitle, roleStyle("textLabel"), roleVar(kit, "textMuted")));
  await para(kit, header, intro);
  return header;
}

/** A page's footer: one caption (textCaption, textMuted) across the page's width. */
export async function pageFooter(kit: Kit, root: FrameNode, chars: string): Promise<FrameNode> {
  const footer = frame("Footer", {});
  root.appendChild(footer);
  footer.layoutSizingHorizontal = "FILL";
  await para(kit, footer, chars, roleStyle("textCaption"));
  return footer;
}

/** A titled section (textTitle), with a description (textBody, textMuted) under the title when there is one. */
export async function section(kit: Kit, title: string, description?: string): Promise<FrameNode> {
  const s = frame(title, { gap: roleVar(kit, "space2xl") });
  const head = frame(`${title}/Header`, { gap: roleVar(kit, "spaceXs") });
  head.appendChild(await text(kit, title, roleStyle("textTitle")));
  if (description) head.appendChild(await text(kit, description, roleStyle("textBody"), roleVar(kit, "textMuted")));
  s.appendChild(head);
  return s;
}

/** A bordered panel inside a section: the panel role's fill unless another is given, border, radiusMd, space2xl. */
export function panel(kit: Kit, name: string, opts: { fill?: Variable } = {}): FrameNode {
  return frame(name, {
    gap: roleVar(kit, "space2xl"),
    padding: roleVar(kit, "space2xl"),
    fill: opts.fill ?? roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  });
}

/**
 * A template's frame, tracked by node ID: the frame whose ID the page stores under `key`, while it is still a frame on
 * that page; otherwise a new frame named `name` (at `position`, if given), whose ID the page then stores. Duplicates are
 * never found, so never touched. Logs the frame as created or updated. Mark it with `markTemplate` once it is configured.
 */
export async function trackedFrame(
  page: PageNode,
  key: string,
  name: string,
  position?: { x: number; y: number }
): Promise<{ root: FrameNode; isNew: boolean }> {
  const id = page.getPluginData(key);
  const node = id ? await figma.getNodeByIdAsync(id) : null;
  const found = node && node.type === "FRAME" && node.parent === page ? node : null;
  if (found) {
    updated(name);
    return { root: found, isNew: false };
  }
  const root = figma.createFrame();
  root.name = name;
  page.appendChild(root);
  if (position) {
    root.x = position.x;
    root.y = position.y;
  }
  page.setPluginData(key, root.id);
  created(name);
  return { root, isNew: true };
}

/** Marks a tracked frame as a template, after configureFrame (which marks every frame it configures as generated). */
export function markTemplate(root: FrameNode) {
  if (root.getPluginData(pluginKey()) !== "template") root.setPluginData(pluginKey(), "template");
}
