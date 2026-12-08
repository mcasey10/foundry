// Documentation links. Turns each published component's registry target (the documentation registry) into its Figma
// documentation link, and links the "Full guidance" line of its usage note on the Components page.
// Runs after the Guidelines and Patterns pages are drawn: those pages are redrawn on every build, so their
// frames get new IDs and the links are refreshed each time.

import { isPublished, targetFrameName, targetLabel, type DocTarget } from "../../format/docs";
import { warn } from "../core/log";
import { guidanceTarget, leafName } from "../core/plan";
import { setup } from "../core/setup";
import { componentPageNames } from "../core/helpers";

/** Published components on a page: component sets and standalone components (not variants), without a "_" or "." prefix. */
export function publishedComponents(page: PageNode): (ComponentNode | ComponentSetNode)[] {
  const nodes = page.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] }) as (ComponentNode | ComponentSetNode)[];
  return nodes.filter((n) => (n.type === "COMPONENT_SET" || n.parent?.type !== "COMPONENT_SET") && isPublished(n.name));
}

/**
 * The frame a Guidelines or Patterns target points to, if it exists. With `figma.guidance: "sections"` (pre.11), a
 * target naming a component's guidance (Guidelines › Component usage › <name>) opens that component's section on its
 * category page instead (the Figma section named after its leaf name).
 */
function targetFrame(target: DocTarget, pages: Map<string, PageNode>): SceneNode | null {
  if ("url" in target) return null;
  if ("component" in target && setup().figma.guidance === "sections") {
    for (const name of componentPageNames()) {
      const section = pages.get(name)?.children.find((n) => n.type === "SECTION" && n.name === leafName(target.component));
      if (section) return section;
    }
    return null;
  }
  const page = pages.get(target.page);
  const name = targetFrameName(target);
  return (page?.findOne((n) => n.type === "FRAME" && n.name === name) as FrameNode | null) ?? null;
}

/** The documentation URL and the in-file hyperlink for a target, or null if it can't be resolved. */
function resolve(target: DocTarget, pages: Map<string, PageNode>, fileKey: string | undefined) {
  if ("url" in target) return { uri: target.url, hyperlink: { type: "URL", value: target.url } as HyperlinkTarget };
  const node = targetFrame(target, pages);
  if (!node || !fileKey) return null;
  return {
    uri: `https://www.figma.com/design/${fileKey}/?node-id=${node.id.replace(":", "-")}`,
    hyperlink: { type: "NODE", value: node.id } as HyperlinkTarget,
  };
}

/** The usage notes and header cards on a page: frames "Usage/<name>" and "Header/<name>", with the name. */
function notes(page: PageNode): [FrameNode, string][] {
  return (page.findAll((n) => n.type === "FRAME" && (n.name.startsWith("Usage/") || n.name.startsWith("Header/"))) as FrameNode[]).map((note) => [
    note,
    note.name.slice(note.name.indexOf("/") + 1),
  ]);
}

/** Documentation links on the component pages (every page `componentPages` gives; the one Components page before). */
export async function applyDocLinks(componentPages: PageNode[], pages: Map<string, PageNode>) {
  const { docFor, components, icon } = setup().docs;
  const key = figma.fileKey;
  if (!key) warn("File key unavailable, so documentation links to Guidelines and Patterns can't be set.");

  for (const componentsPage of componentPages) {
    // Each published component's documentation link. Missing entries and targets are reported by the library checks.
    for (const comp of publishedComponents(componentsPage)) {
      const entry = docFor(comp.name);
      const link = entry && resolve(entry.docs, pages, key);
      if (!link) continue;
      if (comp.documentationLinks.length !== 1 || comp.documentationLinks[0].uri !== link.uri) {
        comp.documentationLinks = [{ uri: link.uri }];
      }
    }

    // The "Full guidance" line in each usage note links to the same place; a header card's, to its annotations'
    // guideline when they name one.
    for (const [note, name] of notes(componentsPage)) {
      const entry = docFor(name);
      const target = entry && (note.name.startsWith("Header/") ? guidanceTarget(entry) : entry.docs);
      const link = target && resolve(target, pages, key);
      const text = note.findChild((n) => n.type === "TEXT" && n.name === "Guidance link") as TextNode | null;
      if (!text) continue;
      if (link) await setHyperlink(text, link.hyperlink);
      else if (target && target !== entry.docs) warn(`${name}: the annotations' guideline "${targetLabel(target)}" has no target frame.`);
    }
  }

  // "Related" links in each component's entry under Guidelines › Component usage: text layers named
  // "Related/<target label>". Pattern frames don't exist yet when the Guidelines page is drawn, so they're linked here.
  const related = new Map<string, DocTarget>();
  for (const doc of [...Object.values(components), icon]) for (const t of doc.related) related.set(targetLabel(t), t);
  const guidelinesPage = pages.get("Guidelines");
  for (const text of (guidelinesPage?.findAll((n) => n.type === "TEXT" && n.name.startsWith("Related/")) ?? []) as TextNode[]) {
    const target = related.get(text.name.slice("Related/".length));
    const link = target && resolve(target, pages, key);
    if (link) await setHyperlink(text, link.hyperlink);
    else warn(`Related link "${text.name.slice("Related/".length)}" has no target frame.`);
  }
}

async function setHyperlink(text: TextNode, target: HyperlinkTarget) {
  if (JSON.stringify(text.hyperlink) === JSON.stringify(target)) return;
  await figma.loadFontAsync(text.fontName as FontName);
  text.hyperlink = target;
}
