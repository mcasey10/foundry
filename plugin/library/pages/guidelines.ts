// The Guidelines page's scaffold: the page frame and header, a panel per section (the guidelines format's name and
// summary), do / don't pairs by their place in a section's list, rows of related links, and the "Component usage"
// section: one entry per component in the documentation registry, with a live preview from the Components page, its
// details, when to use it and when not, and its related links. The design system draws its own sections (a hook).
// Each section is a frame "Guideline/<name>", each entry "Component/<name>", each related link a text layer
// "Related/<target label>": documentation links point at them (docLinks.ts). Words come from format/figma.ts
// GuidelinesContent; tokens and text styles are the config's roles. Documentation only, so it is redrawn on every
// build at the same place. With `figma.guidance: "sections"` (pre.11), "Component usage" isn't drawn: each component's
// guidance is in its section on its category page, and the page keeps the design system's own sections (the hook).

import type { GuidelinesContent } from "../../../format/figma";
import { targetLabel, type DocTarget } from "../../../format/docs";
import { sentence, type Guideline } from "../../../format/guidelines";
import { Kit, frame, text } from "../../core/helpers";
import { para, definitions, doDont } from "../../core/docBlocks";
import { variantOf } from "../../core/ensure";
import { roleVar, roleStyle } from "../../core/roles";
import { setup } from "../../core/setup";
import { docPage, docPageDone, pageHeader, pageFooter } from "../docPage";

/** What the design system's hook draws the Guidelines page with. */
export interface GuidelinesScaffold {
  root: FrameNode;
  /** A section's panel "Guideline/<name>", stretched to the page: its name (textTitle) and summary. */
  section(source: { name: string; summary: string }): Promise<FrameNode>;
  /** The do / don't pair at `index` in a section's list, with the two examples the design system built. */
  pair(parent: FrameNode, guideline: Guideline, index: number, good: SceneNode, bad: SceneNode): Promise<void>;
  /** A "Related" row: one underlined link per target, in text layers "Related/<target label>" (linked by docLinks.ts). */
  related(parent: FrameNode, targets: DocTarget[]): Promise<void>;
}

/** The design system's own part of the Guidelines page. */
export interface GuidelinesHooks {
  /** The icon components, by glyph: a do / don't pair takes circle-check and circle-x from them. */
  icons: Map<string, ComponentNode>;
  /** Draws the design system's sections, in order, before "Component usage". */
  sections(scaffold: GuidelinesScaffold): Promise<void>;
}

async function guidelineSection(kit: Kit, root: FrameNode, { name, summary }: { name: string; summary: string }): Promise<FrameNode> {
  const s = frame(`Guideline/${name}`, {
    gap: roleVar(kit, "spaceXl"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  });
  root.appendChild(s);
  s.layoutSizingHorizontal = "FILL";
  s.appendChild(await text(kit, name, roleStyle("textTitle")));
  await para(kit, s, summary);
  return s;
}

async function relatedLinks(kit: Kit, content: GuidelinesContent, parent: FrameNode, targets: DocTarget[]) {
  const row = frame("Related", { direction: "HORIZONTAL", align: "CENTER", gap: roleVar(kit, "spaceLg"), wrap: true });
  parent.appendChild(row);
  row.layoutSizingHorizontal = "FILL";
  row.appendChild(await text(kit, content.related, roleStyle("textBodyStrong")));
  for (const t of targets) {
    const link = await text(kit, targetLabel(t), roleStyle("textBody"), roleVar(kit, "accent"));
    link.name = `Related/${targetLabel(t)}`;
    link.textDecoration = "UNDERLINE";
    row.appendChild(link);
  }
}

/** "Component usage": one entry "Component/<name>" per component in the documentation registry. */
async function componentUsage(kit: Kit, scaffold: GuidelinesScaffold, usage: NonNullable<GuidelinesContent["componentUsage"]>) {
  const s = await scaffold.section({ name: usage.title, summary: usage.summary });
  const pageName = setup().figma.componentsPage;
  const componentsPage = pageName === undefined ? undefined : figma.root.children.find((p) => p.name === pageName);
  for (const [name, d] of Object.entries(setup().docs.components)) {
    const entry = frame(`Component/${name}`, {
      gap: roleVar(kit, "spaceMd"),
      padding: { y: roleVar(kit, "spaceXl") },
      stroke: roleVar(kit, "border"),
      strokeSides: { top: 1 },
    });
    s.appendChild(entry);
    entry.layoutSizingHorizontal = "FILL";
    entry.appendChild(await text(kit, name, roleStyle("textHeading")));
    await para(kit, entry, d.description, roleStyle("textBody"), roleVar(kit, "text"));
    // Live preview: the variants the registry lists for this component, or its default variant.
    const main = componentsPage?.findOne((n) => (n.type === "COMPONENT_SET" || n.type === "COMPONENT") && n.name === name);
    const sources: ComponentNode[] =
      main?.type === "COMPONENT_SET"
        ? d.preview ? d.preview.map((props) => variantOf(main, props)) : [main.defaultVariant]
        : main ? [main as ComponentNode] : [];
    if (sources.length) {
      const preview = frame("Preview", {
        direction: "HORIZONTAL",
        gap: roleVar(kit, "spaceXl"),
        padding: roleVar(kit, "spaceXl"),
        fill: roleVar(kit, "surface"),
        radius: roleVar(kit, "radiusSm"),
      });
      entry.appendChild(preview);
      for (const source of sources) preview.appendChild(source.createInstance());
    }
    await para(kit, entry, d.details);
    await definitions(kit, entry, [[usage.use, sentence(d.use)], [usage.dont, sentence(d.dont)]], 140);
    if (d.related.length) await scaffold.related(entry, d.related);
  }
}

/** Draws the Guidelines page (its frame is `content.title`) and returns its root frame. */
export async function buildGuidelines(kit: Kit, page: PageNode, content: GuidelinesContent, hooks: GuidelinesHooks): Promise<FrameNode> {
  const doc = docPage(kit, page, content.title, { gap: "space2xl", width: content.width });
  await pageHeader(kit, doc.root, content.title, content.intro);
  const scaffold: GuidelinesScaffold = {
    root: doc.root,
    section: (source) => guidelineSection(kit, doc.root, source),
    pair: async (parent, guideline, index, good, bad) => {
      const d = guideline.doDont[index];
      if (!d) throw new Error(`The guidelines have no do / don't pair ${index + 1} for "${guideline.name}"`);
      await doDont(kit, parent, hooks.icons, d.title, { node: good, note: d.do }, { node: bad, note: d.dont });
    },
    related: (parent, targets) => relatedLinks(kit, content, parent, targets),
  };
  await hooks.sections(scaffold);
  // With figma.guidance "sections" (pre.11's F9), each component's guidance lives in its section: no Component usage here.
  if (content.componentUsage && setup().figma.guidance !== "sections") await componentUsage(kit, scaffold, content.componentUsage);
  if (content.footer !== undefined) await pageFooter(kit, doc.root, content.footer);
  docPageDone(content.title, doc);
  return doc.root;
}
