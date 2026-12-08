// The component pages' scaffold. Unlike the documentation pages, nothing here is deleted and redrawn: each page frame,
// its header, its sections and their usage notes are matched by name and updated in place, so instances used elsewhere
// stay linked and keep their overrides. The design system builds its components into the sections (a hook); each
// component's usage note comes from the documentation registry (`docs.docFor`): "Use when", "Don't use when" and a
// pointer to the full guidance, which becomes a link once the Guidelines and Patterns pages are drawn (docLinks.ts).
// Words come from format/figma.ts ComponentsContent; tokens and text styles are the config's roles.
//
// Opt-in, by the config (each off without its key, so a design system that names none of them gets the one Components
// page exactly as before):
//   • `figma.componentPages`: a page per category (plan.ts planComponentPages), each with its own page frame and header.
//     `section(index, title, page?)` puts a section on the page `page`, else the page named `title`, else the first.
//     Components found on another component page or on a `previous` page are moved into their section, never recreated
//     (ensure.ts); frames the design system made beside them move with ensureFrame's `previousParents` (`previous()`
//     gives the old sections). A previous page left with nothing but this scaffold's own frames is deleted at the end;
//     one still holding anything else is kept, with a warning.
//   • `layout: "annotated"`: each component gets a header card ("Header/<name>": category, status, built from — read
//     from the build —, variants, summary, use and don't, the guidance link) in place of its usage note, an examples row
//     ("Examples/<name>", which the design system fills with named instances), and, when its entry has annotations, an
//     annotation block (annotations.ts).
//   • `figma.testPage`: a page for checks; `test(name)` gives the frame "Test/<name>" on it, updated in place.
//
// pre.11's opt-in layouts, each off without its key (with all of them off, the pages are drawn exactly as before):
//   • `figma.componentSections` (sections.ts): `section()` gives a Figma section per component on its page and
//     returns its right column (the set, examples row and annotation block go there; the header card or cards go in its
//     guidance column). The page frame holds "<Category> — Contents" (content.components.contents.heading), the page's
//     intro and the contents. pre.10's section frames hand over their examples rows and annotation blocks (moved) and are
//     emptied of the scaffold's own frames.
//   • `figma.guidanceColumn: "cards"` (cards.ts): four cards in place of the header card.
//   • `figma.variantLabels` (sections.ts): each set in a "Variants/<name>" frame with its labels.

import type { ComponentsContent } from "../../../format/figma";
import { targetLabel } from "../../../format/docs";
import { Kit, configureFrame, pinModes, pluginKey, componentPageNames, previousPageNames, pageNamed, pageOf } from "../../core/helpers";
import { ensureFrame, ensureText, prune, type FrameMove } from "../../core/ensure";
import { created, updated, warn } from "../../core/log";
import { roleVar, roleStyle } from "../../core/roles";
import { setup } from "../../core/setup";
import { categoryOf, contentsHeading, guidanceTarget, headerCard, type GuidanceCard } from "../../core/plan";
import { noteProblem } from "../../core/problems";
import { drawAnnotations } from "./annotations";
import { drawCards } from "./cards";
import { ensureComponentSection, finishSectionsPage, partsOf, unwrapVariants, variantsFrame, type PageSection } from "./sections";

/** The cards drawn in this build, by component (the cards check compares them with what's on the page). */
export const drawnCardsByComponent = new Map<string, GuidanceCard[]>();

/** What the design system's hooks draw the component pages with. */
export interface ComponentsScaffold {
  /** The first component page's frame (with one Components page, its frame). */
  root: FrameNode;
  /** Every component page's frame, by page name. */
  roots: Map<string, FrameNode>;
  /**
   * The section at `index` among a page frame's children: the frame "Section/<title>", with the title and its
   * description from the words (`sections`). With component pages, on the page `page`, else the page named `title`,
   * else the first component page.
   */
  section(index: number, title: string, page?: string): Promise<FrameNode>;
  /**
   * The usage note of the component `name`, at `index` in its section: the frame "Usage/<name>". Under the annotated
   * layout, its header card instead.
   */
  usage(section: FrameNode, index: number, name: string): Promise<FrameNode>;
  /** The header card of the component `name` (annotated layout): the frame "Header/<name>". Call it once the component is built. */
  header(section: FrameNode, index: number, name: string): Promise<FrameNode>;
  /**
   * The examples row of the component `name` (annotated layout): the frame "Examples/<name>" in the page's modes, with its
   * caption. Returns the frame its instances go in ("Instances"); stacked, one under another; else side by side.
   */
  examples(section: FrameNode, index: number, name: string, options?: { stacked?: boolean }): Promise<FrameNode>;
  /**
   * The annotation block of the component `name` (annotated layout), drawn from its entry's annotations and its examples
   * row: call it once the row is filled. Null, and any earlier block removed, when the entry has no annotations.
   */
  annotations(section: FrameNode, index: number, name: string): Promise<FrameNode | null>;
  /** The frame "Test/<name>" on the test page (`figma.testPage`), in call order; `move` finds it where it was before. */
  test(name: string, move?: FrameMove): Promise<FrameNode>;
  /**
   * The sections on the previous pages (`figma.componentPages.previous`), all of them or those titled `title`; with
   * `figma.componentSections`, also pre.10's section frames still on the component pages' frames.
   */
  previous(title?: string): FrameNode[];
}

/** The design system's own part of the component pages. */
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

/** The published component named `name`: in `section` first, else on any component page. */
function componentNamed(section: FrameNode, name: string): ComponentNode | ComponentSetNode | undefined {
  const match = (n: BaseNode) =>
    (n.type === "COMPONENT_SET" || (n.type === "COMPONENT" && n.parent?.type !== "COMPONENT_SET")) && n.name === name;
  const here = section.findOne(match) as ComponentNode | ComponentSetNode | null;
  if (here) return here;
  for (const page of componentPageNames().map(pageNamed)) {
    const found = page?.findOne(match) as ComponentNode | ComponentSetNode | null | undefined;
    if (found) return found;
  }
  return undefined;
}

/**
 * The published components a component is built from: the main components of the instances inside it that aren't inside
 * another instance (slot content included), by their set's name; itself, icons and unpublished ones left out. Read from
 * the build, so it never drifts from the component.
 */
export async function builtFrom(comp: ComponentNode | ComponentSetNode): Promise<string[]> {
  const { icons } = setup();
  const names: string[] = [];
  const insideInstance = (n: BaseNode) => {
    for (let p = n.parent; p && p !== comp; p = p.parent) if (p.type === "INSTANCE") return true;
    return false;
  };
  for (const inst of comp.findAllWithCriteria({ types: ["INSTANCE"] })) {
    if (insideInstance(inst)) continue;
    const main = await inst.getMainComponentAsync();
    if (!main) continue;
    const name = main.parent?.type === "COMPONENT_SET" ? main.parent.name : main.name;
    const hidden = name.startsWith("_") || name.startsWith(".") || (icons.prefix !== undefined && name.startsWith(icons.prefix));
    if (!hidden && name !== comp.name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** A component's header card: the frame "Header/<name>", its lines from plan.ts headerCard. */
async function headerNote(kit: Kit, content: ComponentsContent, section: FrameNode, index: number, name: string): Promise<FrameNode> {
  const words = content.header;
  if (!words) throw new Error("The Components page's words have no header labels (components.header): the annotated layout draws with them");
  const card = ensureFrame(section, `Header/${name}`, {
    gap: roleVar(kit, "spaceXs"),
    padding: roleVar(kit, "spaceLg"),
    width: USAGE_WIDTH,
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  }, index);
  const entry = setup().docs.docFor(name);
  const keep: SceneNode[] = [await ensureText(kit, card, "Name", name, roleStyle("textHeading"), roleVar(kit, "text"), 0)];
  if (entry) {
    const comp = componentNamed(section, name);
    const def = setup().definitions.components[name];
    const { lines, problems } = headerCard(
      {
        name,
        category: categoryOf(name, setup().figma.componentPages?.categories) ?? pageOf(section)?.name ?? "",
        builtFrom: comp ? await builtFrom(comp) : [],
        variants: def?.variants ?? {},
        doc: entry,
        guidance: targetLabel(guidanceTarget(entry)),
        statuses: content.statuses,
      },
      { ...words, use: content.usage.use, dont: content.usage.dont, guidance: content.usage.guidance }
    );
    for (const p of problems) noteProblem(p);
    for (const [layer, chars] of lines) {
      const link = layer === "Guidance link";
      const t = await ensureText(kit, card, layer, chars, roleStyle("textBody"), roleVar(kit, link ? "accent" : layer === "Summary" ? "textMuted" : "text"), keep.length);
      wrap(t);
      if (link && t.textDecoration !== "UNDERLINE") t.textDecoration = "UNDERLINE";
      keep.push(t);
    }
  }
  prune(card, keep);
  return card;
}

/** The cards of the component `name` (guidanceColumn "cards"): in the guidance column `column`, drawn from the registry. */
async function cardsNote(kit: Kit, content: ComponentsContent, column: FrameNode, name: string): Promise<FrameNode> {
  const comp = componentNamed(column, name);
  const cards = await drawCards(kit, content, column, name, comp, comp ? await builtFrom(comp) : []);
  drawnCardsByComponent.set(name, cards);
  return column;
}

/** The examples row: "Examples/<name>" in the page's modes, its caption, and the frame its instances go in. */
async function examplesRow(kit: Kit, content: ComponentsContent, section: FrameNode, index: number, name: string, stacked: boolean, move?: FrameMove): Promise<FrameNode> {
  const words = content.examples;
  if (!words) throw new Error("The Components page's words have no examples caption (components.examples): the annotated layout draws with it");
  const row = ensureFrame(section, `Examples/${name}`, {
    gap: roleVar(kit, "spaceMd"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "surface"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  }, index, move);
  pinModes(kit, row);
  const caption = await ensureText(kit, row, "Caption", words.caption, roleStyle("textLabel"), roleVar(kit, "textMuted"), 0);
  const instances = ensureFrame(
    row,
    "Instances",
    stacked ? { gap: roleVar(kit, "spaceMd") } : { direction: "HORIZONTAL", align: "CENTER", gap: roleVar(kit, "space2xl") },
    1
  );
  prune(row, [caption, instances]);
  return instances;
}

/**
 * A page frame with its header: the page's title and description. Updated in place. With `introWidth` (component
 * sections), the header is that wide and the description wraps in it.
 */
async function pageFrame(kit: Kit, page: PageNode, frameName: string, title: string, description: string, introWidth?: number): Promise<FrameNode> {
  let root = page.children.find((n) => n.name === frameName && n.type === "FRAME") as FrameNode | undefined;
  if (!root) {
    root = figma.createFrame();
    root.name = frameName;
    page.appendChild(root);
    created(`Page ${frameName} content`);
  }
  configureFrame(root, {
    gap: roleVar(kit, "pagePadding"),
    padding: roleVar(kit, "pagePadding"),
    fill: roleVar(kit, "surface"),
  });
  root.setPluginData(pluginKey(), "generated");
  pinModes(kit, root);
  const header = ensureFrame(root, "Header", introWidth === undefined ? { gap: roleVar(kit, "spaceMd") } : { gap: roleVar(kit, "spaceMd"), width: introWidth }, 0);
  await ensureText(kit, header, "Title", title, roleStyle("textDisplay"), roleVar(kit, "text"), 0);
  const intro = await ensureText(kit, header, "Description", description, roleStyle("textBody"), roleVar(kit, "textMuted"), 1);
  if (introWidth !== undefined) wrap(intro);
  return root;
}

/** The previous pages that exist, loaded. */
async function previousPages(): Promise<PageNode[]> {
  const pages: PageNode[] = [];
  for (const page of previousPageNames().map(pageNamed)) {
    if (!page) continue;
    await page.loadAsync();
    pages.push(page);
  }
  return pages;
}

/** True if a node is one of this scaffold's own frames on a previous page (a header or a usage note), safe to remove. */
const scaffoldOwn = (n: SceneNode) => n.type === "FRAME" && (n.name === "Header" || n.name.startsWith("Usage/") || n.name.startsWith("Header/"));

/**
 * Empties each previous page of this scaffold's own frames (section headers, usage notes and header cards, then
 * sections and page frames left empty); deletes a page left with nothing, and warns about one that still holds
 * anything else (a designer's frame is never removed).
 */
async function retirePrevious(pages: PageNode[], fallback: PageNode) {
  for (const page of pages) {
    for (const root of [...page.children]) {
      if (root.type !== "FRAME" || root.getPluginData(pluginKey()) !== "generated") continue;
      for (const section of [...root.children]) {
        if (section.type !== "FRAME" || !section.name.startsWith("Section/")) continue;
        for (const c of [...section.children]) if (scaffoldOwn(c)) c.remove();
        if (!section.children.length) section.remove();
      }
      root.children.find((c) => c.type === "FRAME" && c.name === "Header")?.remove();
      if (!root.children.length) root.remove();
    }
    if (page.children.length) {
      warn(`${page.name} still holds ${page.children.length} layer(s) after the components moved; kept. Move or delete them, then rebuild.`);
      continue;
    }
    if (figma.currentPage === page) await figma.setCurrentPageAsync(fallback);
    const name = page.name;
    page.remove();
    updated(`Deleted page ${name}, now empty`);
  }
}

/** The page frame's intro width with component sections. */
const INTRO_WIDTH = 720;

/** Variant labels without component sections: each published component in a section frame goes into its Variants frame, where it was. */
async function labelSectionFrames(kit: Kit, root: FrameNode) {
  for (const section of root.children) {
    if (section.type !== "FRAME" || !section.name.startsWith("Section/")) continue;
    for (const child of [...section.children]) {
      const index = section.children.indexOf(child);
      const comp =
        child.type === "COMPONENT_SET" || child.type === "COMPONENT"
          ? child
          : child.type === "FRAME" && child.name.startsWith("Variants/")
            ? (child.children.find((c) => c.type === "COMPONENT_SET" || c.type === "COMPONENT") as ComponentNode | ComponentSetNode | undefined)
            : undefined;
      if (!comp) continue;
      const f = await variantsFrame(kit, section, comp);
      if (section.children.indexOf(f) !== index) section.insertChild(index, f);
    }
  }
}

/**
 * Builds the component pages in place: with one Components page, its frame is `content.title`; with component pages
 * (`figma.componentPages`), one frame per page, named and titled as the page. Then the design system's sections and
 * components (`hooks.sections`), each usage note's details line, `hooks.after`, and (with component pages) the previous
 * pages retired. Returns the first page's frame and what `hooks.sections` returned.
 */
export async function buildComponentsPage<T>(
  kit: Kit,
  page: PageNode,
  content: ComponentsContent,
  hooks: ComponentsHooks<T>
): Promise<{ root: FrameNode; built: T }> {
  const { figma: config, docs } = setup();
  const multi = !!config.componentPages;
  const annotated = config.componentPages?.layout === "annotated";
  const sectionsOn = multi && !!config.componentSections;
  const cardsOn = config.guidanceColumn === "cards";
  if (sectionsOn && !content.contents) throw new Error("The Components page's words have no contents heading (components.contents): figma.componentSections draws with it");
  drawnCardsByComponent.clear();
  const roots = new Map<string, FrameNode>();
  if (multi) {
    for (const name of componentPageNames()) {
      const p = pageNamed(name);
      if (!p) throw new Error(`The component page "${name}" doesn't exist (figma.componentPages.pages must be library pages)`);
      const intro = content.pages?.[name] ?? content.description;
      roots.set(name, sectionsOn ? await pageFrame(kit, p, name, contentsHeading(content.contents!.heading, name), intro, INTRO_WIDTH) : await pageFrame(kit, p, name, name, intro));
    }
  } else {
    roots.set(page.name, await pageFrame(kit, page, content.title, content.title, content.description));
  }
  const previous = multi ? await previousPages() : [];
  let testRoot: FrameNode | undefined;
  let testIndex = 1;
  const first = [...roots.values()][0];
  // With component sections: each page's sections in the order they were made, and the right column → its section.
  const pageSections = new Map<string, PageSection[]>();
  const sectionOf = new Map<string, PageSection>();
  /** Notes which component a section documents (the first name the design system hands for it). */
  const noteComponent = (right: FrameNode, name: string) => {
    const s = sectionOf.get(right.id);
    if (s && s.component === undefined) s.component = name;
  };
  /** Where pre.10's frames for a section may be found (its section frame on the page frame), to move them in. */
  const moveFrom = (right: FrameNode): FrameMove | undefined => {
    const old = sectionOf.get(right.id)?.old;
    return old ? { previousParents: [old] } : undefined;
  };
  /** The header card or cards: in the section's guidance column with sections; else in the section frame. */
  const header = async (section: FrameNode, index: number, name: string): Promise<FrameNode> => {
    const parts = sectionsOn ? partsOf(section) : undefined;
    if (parts) {
      noteComponent(section, name);
      if (cardsOn) return cardsNote(kit, content, parts.guidance, name);
      const card = await headerNote(kit, content, parts.guidance, 0, name);
      prune(parts.guidance, [card]);
      return card;
    }
    if (!cardsOn) return headerNote(kit, content, section, index, name);
    section.children.find((c) => c.type === "FRAME" && c.name === `Header/${name}`)?.remove();
    return cardsNote(kit, content, ensureFrame(section, `Guidance/${name}`, { gap: roleVar(kit, "spaceLg") }, index), name);
  };

  const scaffold: ComponentsScaffold = {
    root: first,
    roots,
    section: async (index, title, on) => {
      const name = on ?? (roots.has(title) ? title : [...roots.keys()][0]);
      const root = roots.get(name);
      if (!root) throw new Error(`The section "${title}" is for the page "${name}", which isn't a component page`);
      if (!sectionsOn) return ensureSection(kit, content, root, index, title);
      const parts = await ensureComponentSection(kit, pageOf(root)!, title);
      const list = pageSections.get(name) ?? [];
      pageSections.set(name, list);
      let s = list.find((x) => x.title === title);
      if (!s) {
        s = { title, old: root.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === `Section/${title}`) };
        list.push(s);
      }
      sectionOf.set(parts.right.id, s);
      return parts.right;
    },
    usage: (section, index, name) => (annotated ? header(section, index, name) : usageNote(kit, content, section, index, name)),
    header,
    examples: (section, index, name, options) => {
      noteComponent(section, name);
      return examplesRow(kit, content, section, index, name, !!options?.stacked, moveFrom(section));
    },
    annotations: async (section, index, name) => {
      noteComponent(section, name);
      const a = docs.docFor(name)?.annotations;
      const existing = section.children.find((c) => c.type === "FRAME" && c.name === `Annotations/${name}`) ?? sectionOf.get(section.id)?.old?.children.find((c) => c.type === "FRAME" && c.name === `Annotations/${name}`);
      if (!a) {
        existing?.remove();
        return null;
      }
      const row = section.children.find((c): c is FrameNode => c.type === "FRAME" && c.name === `Examples/${name}`);
      return drawAnnotations(kit, content, section, index, name, a, row, moveFrom(section));
    },
    test: async (name, move) => {
      if (config.testPage === undefined) throw new Error(`test("${name}"): the config has no figma.testPage`);
      if (!testRoot) {
        const p = pageNamed(config.testPage);
        if (!p) throw new Error(`The test page "${config.testPage}" doesn't exist (figma.testPage must be a library page)`);
        if (!content.test) throw new Error("The Components page's words have no test page description (components.test)");
        testRoot = await pageFrame(kit, p, config.testPage, config.testPage, content.test.description);
      }
      return ensureFrame(testRoot, `Test/${name}`, { gap: roleVar(kit, "spaceLg") }, testIndex++, move);
    },
    previous: (title) => {
      const found: FrameNode[] = [];
      const wanted = (s: SceneNode): s is FrameNode => s.type === "FRAME" && (title === undefined ? s.name.startsWith("Section/") : s.name === `Section/${title}`);
      for (const p of previous) for (const root of p.children) if (root.type === "FRAME") found.push(...root.children.filter(wanted));
      // With component sections, pre.10's section frames on the component pages' own frames too: frames the design
      // system made beside a component move from there into its section (ensureFrame's previousParents).
      if (sectionsOn) for (const root of roots.values()) found.push(...root.children.filter(wanted));
      return found;
    },
  };
  const built = await hooks.sections(scaffold);
  if (sectionsOn) {
    for (const [name, root] of roots) await finishSectionsPage(kit, pageOf(root)!, root, pageSections.get(name) ?? []);
  } else {
    for (const root of roots.values()) await usageDetails(kit, root);
    if (config.variantLabels) for (const root of roots.values()) await labelSectionFrames(kit, root);
    else for (const root of roots.values()) for (const s of root.children) if (s.type === "FRAME" && s.name.startsWith("Section/")) unwrapVariants(s);
  }
  if (hooks.after) await hooks.after(scaffold, built);
  if (multi) await retirePrevious(previous, pageOf(first)!);
  return { root: first, built };
}
