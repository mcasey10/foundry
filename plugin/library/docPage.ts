// The scaffold of a documentation page (Foundations; the other library pages follow): its root frame, redrawn on every
// build at the place the old one was left; its header; titled sections; panels. And the frame a template keeps, which
// is found again by its node ID (stored on the page), so a designer's duplicates of it are never touched.
// Every token and text style here is one of the config's roles (plugin/core/roles.ts).

import { Kit, frame, append, text, pinModes, takeOver, pluginKey } from "../core/helpers";
import { created, updated } from "../core/log";
import { roleVar, roleStyle } from "../core/roles";

/** A documentation page's root frame, and where its old frame was (null for a first build). */
export interface DocPage {
  root: FrameNode;
  pos: { x: number; y: number } | null;
}

/**
 * Starts a documentation page: removes the page's old generated frame named `name`, keeping its place, and draws the new
 * root there, with the pagePadding role as its gap and padding, the surface role as its fill, and the pinned modes
 * (`figma.pinModes`).
 */
export function docPage(kit: Kit, page: PageNode, name: string): DocPage {
  const pos = takeOver(page, name);
  const root = frame(name, {
    gap: roleVar(kit, "pagePadding"),
    padding: roleVar(kit, "pagePadding"),
    fill: roleVar(kit, "surface"),
  });
  pinModes(kit, root);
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

/** A page's header: its title (textDisplay) and an intro (textBody, textMuted). Not yet placed on the page. */
export async function docHeader(kit: Kit, title: string, intro?: string): Promise<FrameNode> {
  const header = frame("Header", { gap: roleVar(kit, "spaceMd") });
  append(header, await text(kit, title, roleStyle("textDisplay")), ...(intro ? [await text(kit, intro, roleStyle("textBody"), roleVar(kit, "textMuted"))] : []));
  return header;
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
