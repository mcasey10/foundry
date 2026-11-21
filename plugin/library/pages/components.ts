// The Components page's scaffold. Unlike the documentation pages, nothing here is deleted and redrawn: the page frame,
// its header, its sections and their usage notes are matched by name and updated in place, so instances used elsewhere
// stay linked and keep their overrides. The design system builds its components into the sections (a hook); each
// component's usage note comes from the documentation registry (`docs.docFor`): "Use when", "Don't use when" and a
// pointer to the full guidance, which becomes a link once the Guidelines and Patterns pages are drawn (docLinks.ts).
// Words come from format/figma.ts ComponentsContent; tokens and text styles are the config's roles.

import type { ComponentsContent } from "../../../format/figma";
import { targetLabel } from "../../../format/docs";
import { Kit, configureFrame, pinModes, pluginKey } from "../../core/helpers";
import { ensureFrame, ensureText, prune } from "../../core/ensure";
import { created } from "../../core/log";
import { roleVar, roleStyle } from "../../core/roles";
import { setup } from "../../core/setup";

/** What the design system's hooks draw the Components page with. */
export interface ComponentsScaffold {
  root: FrameNode;
  /**
   * The section at `index` among the page's children: the frame "Section/<title>", with the title and its description
   * from the words (`sections`).
   */
  section(index: number, title: string): Promise<FrameNode>;
  /** The usage note of the component `name`, at `index` in its section: the frame "Usage/<name>". */
  usage(section: FrameNode, index: number, name: string): Promise<FrameNode>;
}

/** The design system's own part of the Components page. */
export interface ComponentsHooks<T> {
  /** Builds the sections and the components in them, in order; what it returns is handed back (the components). */
  sections(scaffold: ComponentsScaffold): Promise<T>;
  /** Draws more, after each usage note has its details line (edge cases, say). */
  after?(scaffold: ComponentsScaffold, built: T): Promise<void>;
}

/** Wraps a note line at the note's width. */
function wrap(t: TextNode) {
  if (t.layoutSizingHorizontal !== "FILL") t.layoutSizingHorizontal = "FILL";
}

const USAGE_WIDTH = 720;

async function ensureSection(kit: Kit, content: ComponentsContent, root: FrameNode, index: number, title: string) {
  const description = content.sections[title];
  if (description === undefined) throw new Error(`The Components page's words have no description for the section "${title}"`);
  const section = ensureFrame(root, `Section/${title}`, { gap: roleVar(kit, "spaceXl") }, index);
  const header = ensureFrame(section, "Header", { gap: roleVar(kit, "spaceXs") }, 0);
  await ensureText(kit, header, "Title", title, roleStyle("textTitle"), roleVar(kit, "text"), 0);
  await ensureText(kit, header, "Description", description, roleStyle("textBody"), roleVar(kit, "textMuted"), 1);
  return section;
}

/**
 * A usage note under a component: "Use when", "Don't use when" and the pointer to the full guidance, from the
 * documentation registry. A component without a registry entry gets an empty note, and the library checks fail. The
 * Details line is added afterwards (usageDetails), when it's known how many components each section has.
 */
async function usageNote(kit: Kit, content: ComponentsContent, section: FrameNode, index: number, name: string): Promise<FrameNode> {
  const note = ensureFrame(section, `Usage/${name}`, { gap: roleVar(kit, "spaceXs"), width: USAGE_WIDTH }, index);
  const entry = setup().docs.docFor(name);
  const { use, dont, guidance } = content.usage;
  const lines: [string, string, Variable][] = entry
    ? [
        ["Use when", `${use}: ${entry.use}`, roleVar(kit, "text")],
        ["Don't use when", `${dont}: ${entry.dont}`, roleVar(kit, "text")],
        ["Guidance link", `${guidance}: ${targetLabel(entry.docs)}`, roleVar(kit, "accent")],
      ]
    : [];
  const details = note.children.find((c) => c.type === "TEXT" && c.name === "Details");
  const keep: SceneNode[] = details ? [details] : [];
  for (const [layer, chars, ink] of lines) {
    const t = await ensureText(kit, note, layer, chars, roleStyle("textBody"), ink, keep.length);
    wrap(t);
    if (layer === "Guidance link" && t.textDecoration !== "UNDERLINE") t.textDecoration = "UNDERLINE";
    keep.push(t);
  }
  prune(note, keep);
  return note;
}

/**
 * The Details line (the registry's `details`) at the top of each usage note, only in sections with more than one
 * component: a section with a single component already says this in its own description, so there it's left out (and
 * removed if an earlier build added it).
 */
async function usageDetails(kit: Kit, root: FrameNode) {
  const { docFor } = setup().docs;
  for (const section of root.children) {
    if (section.type !== "FRAME" || !section.name.startsWith("Section/")) continue;
    const notes = section.children.filter((c): c is FrameNode => c.type === "FRAME" && c.name.startsWith("Usage/"));
    for (const note of notes) {
      const entry = docFor(note.name.slice("Usage/".length));
      if (notes.length > 1 && entry) wrap(await ensureText(kit, note, "Details", entry.details, roleStyle("textBody"), roleVar(kit, "textMuted"), 0));
      else note.children.find((c) => c.type === "TEXT" && c.name === "Details")?.remove();
    }
  }
}

/**
 * Builds the Components page in place (its frame is `content.title`): the frame and its header, the design system's
 * sections and components (`hooks.sections`), each usage note's details line, then `hooks.after`. Returns the frame and
 * what `hooks.sections` returned.
 */
export async function buildComponentsPage<T>(
  kit: Kit,
  page: PageNode,
  content: ComponentsContent,
  hooks: ComponentsHooks<T>
): Promise<{ root: FrameNode; built: T }> {
  let root = page.children.find((n) => n.name === content.title && n.type === "FRAME") as FrameNode | undefined;
  if (!root) {
    root = figma.createFrame();
    root.name = content.title;
    page.appendChild(root);
    created(`Page ${content.title} content`);
  }
  configureFrame(root, {
    gap: roleVar(kit, "pagePadding"),
    padding: roleVar(kit, "pagePadding"),
    fill: roleVar(kit, "surface"),
  });
  root.setPluginData(pluginKey(), "generated");
  pinModes(kit, root);

  const header = ensureFrame(root, "Header", { gap: roleVar(kit, "spaceMd") }, 0);
  await ensureText(kit, header, "Title", content.title, roleStyle("textDisplay"), roleVar(kit, "text"), 0);
  await ensureText(kit, header, "Description", content.description, roleStyle("textBody"), roleVar(kit, "textMuted"), 1);

  const pageRoot: FrameNode = root;
  const scaffold: ComponentsScaffold = {
    root: pageRoot,
    section: (index, title) => ensureSection(kit, content, pageRoot, index, title),
    usage: (section, index, name) => usageNote(kit, content, section, index, name),
  };
  const built = await hooks.sections(scaffold);
  await usageDetails(kit, root);
  if (hooks.after) await hooks.after(scaffold, built);
  return { root, built };
}
