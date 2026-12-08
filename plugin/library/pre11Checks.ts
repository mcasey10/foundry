// pre.11's library checks, one per opt-in layout, each run only when its switch is on (run from checks.ts). Each
// gathers what it reads in Figma and hands it to its pure core in plan.ts, which Node tests with the cases that must
// fail; a failure is a library-check failure like any other.
//   • componentSections: every documented component in exactly one section of its leaf name, at the page's top
//     level, its id the one it had before the build; sections don't overlap; every contents line a NODE link to its section.
//   • guidanceColumn "cards": the cards on the page are this build's cards from the registry, text, bullets and width.
//   • annotationLayout "two-column": each block's right column where annotationColumns says, within 1 px.
//   • stackSetsWiderThan: every set's variants don't overlap and sit inside its padding, stacked or not.
//   • variantLabels: each component in its "Variants/<name>" frame, its labels the definitions', inside their spans,
//     off the set.
//   • pageGroups: the page order is the planned one; every label page is empty.
//   • guidance "sections": every documented component's guidance in its section; a link into the file opens it.
//   • the cover helpers: the cover's size, its instance linked, every callout's layer found.
// Side markers are walked with the top markers in checks.ts.

import { pageOf, labelPageNames } from "../core/helpers";
import { setup } from "../core/setup";
import { COLUMN_PROP_KEY, extent } from "../core/ensure";
import {
  DIVIDER,
  cardProblems,
  columnProblems,
  contentsProblems,
  coverProblems,
  guidanceProblems,
  labelProblems,
  leafName,
  pageOrder,
  pageOrderProblems,
  sectionProblems,
  setLayoutProblems,
  variantLabels,
  type ContentsFact,
  type GuidanceFact,
  type LabelFact,
  type LayoutItem,
  type SectionFact,
  type VariantLabel,
} from "../core/plan";
import { publishedComponents } from "./docLinks";
import { drawnCardsByComponent } from "./pages/components";
import { drawnCards } from "./pages/cards";
import { coverRecord } from "./pages/cover";

/** The Figma sections a node sits in, innermost first, and the type of the outermost one's parent. */
function sectionsAround(node: BaseNode): { names: string[]; parent?: string } {
  const names: string[] = [];
  let parent: string | undefined;
  for (let n = node.parent; n && n.type !== "PAGE" && n.type !== "DOCUMENT"; n = n.parent) {
    if (n.type === "SECTION") {
      names.push(n.name);
      parent = n.parent?.type;
    }
  }
  return { names, parent };
}

/** The guidance column of a documented component: its section's "Guidance", else a "Guidance/<name>" frame. */
function guidanceColumn(comp: ComponentNode | ComponentSetNode): FrameNode | undefined {
  for (let n: BaseNode | null = comp.parent; n && n.type !== "PAGE"; n = n.parent) {
    if (n.type === "SECTION") {
      return n.findOne((c) => c.type === "FRAME" && c.name === "Guidance") as FrameNode | undefined;
    }
    if (n.type === "FRAME" && n.name.startsWith("Section/")) {
      return n.findChild((c) => c.type === "FRAME" && c.name === `Guidance/${comp.name}`) as FrameNode | undefined;
    }
  }
  return undefined;
}

/** A node's box relative to another's (by their absolute bounds). */
function boxIn(node: SceneNode, origin: SceneNode) {
  const a = node.absoluteBoundingBox, o = origin.absoluteBoundingBox;
  return { x: (a?.x ?? 0) - (o?.x ?? 0), y: (a?.y ?? 0) - (o?.y ?? 0), width: node.width, height: node.height };
}

/** The node a Figma URL's node-id opens, as { type, name }, or null; undefined for a URL that isn't one into the file. */
async function opened(uri: string | undefined): Promise<{ type: string; name: string } | null | undefined> {
  const m = uri ? /[?&]node-id=([0-9]+)-([0-9]+)/.exec(uri) : null;
  if (!m || !uri!.startsWith("https://www.figma.com/design/")) return undefined;
  const node = await figma.getNodeByIdAsync(`${m[1]}:${m[2]}`);
  return node ? { type: node.type, name: node.name } : null;
}

export async function pre11Checks(componentPages: PageNode[], idsBefore?: Map<string, string>): Promise<{ problems: string[]; extra: string[] }> {
  const { figma: config, docs } = setup();
  const problems: string[] = [];
  const extra: string[] = [];
  const published: (ComponentNode | ComponentSetNode)[] = [];
  for (const page of componentPages) published.push(...publishedComponents(page));
  const documented = published.filter((c) => docs.docFor(c.name));

  if (config.componentSections) {
    const facts: SectionFact[] = documented.map((c) => {
      const s = sectionsAround(c);
      return { component: c.name, sections: s.names, sectionParent: s.parent, idBefore: idsBefore?.get(c.name), idAfter: c.id };
    });
    problems.push(...sectionProblems(facts));
    for (const page of componentPages) {
      const boxes = page.children.filter((n): n is SectionNode => n.type === "SECTION").map((s) => ({ name: s.name, x: s.x, y: s.y, width: s.width, height: s.height }));
      problems.push(...sectionProblems([], boxes));
    }
    const contents: ContentsFact[] = [];
    for (const page of componentPages) {
      const root = page.children.find((n): n is FrameNode => n.type === "FRAME" && n.name === page.name);
      const list = root?.findChild((n) => n.type === "FRAME" && n.name === "Contents") as FrameNode | null | undefined;
      for (const row of list?.children ?? []) {
        const name = (row as FrameNode).findChild((n) => n.type === "TEXT" && n.name === "Name") as TextNode | null;
        if (!name) continue;
        const link = name.hyperlink === figma.mixed ? null : (name.hyperlink as { type: string; value: string } | null);
        const node = link?.type === "NODE" ? await figma.getNodeByIdAsync(link.value) : null;
        contents.push({ page: page.name, label: name.characters, link, target: node ? { type: node.type, name: node.name, page: pageOf(node)?.name ?? "" } : null });
      }
    }
    problems.push(...contentsProblems(contents));
    extra.push(`${facts.length} component section(s) (one each, top level, ids kept), ${contents.length} contents link(s)`);
  }

  if (config.guidanceColumn === "cards") {
    let checked = 0;
    for (const comp of documented) {
      const column = guidanceColumn(comp);
      const expected = drawnCardsByComponent.get(comp.name);
      if (!column || !expected) {
        problems.push(`${comp.name} has no guidance cards`);
        continue;
      }
      const drawn = drawnCards(column);
      problems.push(...cardProblems(comp.name, expected, drawn, drawn.inner));
      checked++;
    }
    extra.push(`${checked} guidance column(s) of cards (text, bullets, width)`);
  }

  if (config.annotationLayout === "two-column") {
    const facts: Parameters<typeof columnProblems>[0] = [];
    for (const page of componentPages) {
      for (const block of page.findAll((n) => n.type === "FRAME" && n.name.startsWith("Annotations/")) as FrameNode[]) {
        const name = block.name.slice("Annotations/".length);
        const a = docs.docFor(name)?.annotations;
        const body = block.findChild((n) => n.type === "FRAME" && n.name === "Body") as FrameNode | null;
        const right = body?.findChild((n) => n.type === "FRAME" && n.name === "Right") as FrameNode | null | undefined;
        const holder = block.findChild((n) => n.type === "FRAME" && n.name === "Example") as FrameNode | null;
        const copy = a && holder ? (holder.findOne((n) => n.type === "INSTANCE" && n.name === a.example) as InstanceNode | null) : null;
        if (!body || !right || !copy) {
          problems.push(`${name}: the annotation block has no ${!body ? '"Body"' : !right ? '"Right" column' : "example copy"} (figma.annotationLayout "two-column")`);
          continue;
        }
        const ex = boxIn(copy, body);
        facts.push({ component: name, example: { left: ex.x, width: ex.width }, rightX: boxIn(right, body).x, rightWidth: right.width });
      }
    }
    problems.push(...columnProblems(facts));
    extra.push(`${facts.length} two-column annotation block(s) (right column)`);
  }

  if (config.stackSetsWiderThan !== undefined) {
    let sets = 0;
    for (const page of componentPages) {
      for (const set of page.findAllWithCriteria({ types: ["COMPONENT_SET"] })) {
        const boxes = set.children.map((c) => ({ name: c.name, x: c.x, y: c.y, width: c.width, height: c.height }));
        problems.push(...setLayoutProblems(set.name, boxes, { width: set.width, height: set.height }));
        sets++;
      }
    }
    extra.push(`${sets} set layout(s) (no overlaps, inside the padding; wider than ${config.stackSetsWiderThan} stacked)`);
  }

  if (config.variantLabels) {
    let labelled = 0;
    for (const comp of published) {
      const f = comp.parent;
      if (!f || f.type !== "FRAME" || f.name !== `Variants/${comp.name}`) {
        problems.push(`${comp.name} isn't in its "Variants/${comp.name}" frame`);
        continue;
      }
      if (comp.type !== "COMPONENT_SET") continue;
      const comps = comp.children.filter((c): c is ComponentNode => c.type === "COMPONENT");
      const items: LayoutItem[] = comps.map((c) => ({ props: { ...c.variantProperties } as Record<string, string>, width: c.width, extent: extent(c) }));
      const labelsFrame = f.findChild((n) => n.type === "FRAME" && n.name === "Labels") as FrameNode | null;
      const drawn: LabelFact[] = ((labelsFrame?.children ?? []) as SceneNode[]).filter((n): n is TextNode => n.type === "TEXT").map((t) => {
        const span = t.getPluginData("labelSpan");
        return { kind: t.getPluginData("labelKind") as VariantLabel["kind"], text: t.characters, x: t.x, y: t.y, width: t.width, height: t.height, span: span ? (JSON.parse(span) as [number, number]) : undefined };
      });
      const rowWidth = Math.ceil(Math.max(0, ...drawn.filter((l) => l.kind === "row" || l.kind === "rowAxis").map((l) => l.width)));
      const columnWidths = drawn.filter((l) => l.kind === "column").map((l) => l.width);
      const expected = variantLabels(items, comp.getPluginData(COLUMN_PROP_KEY), rowWidth, undefined, undefined, columnWidths);
      problems.push(...labelProblems(comp.name, expected.labels, drawn, { x: comp.x, y: comp.y, width: comp.width, height: comp.height }));
      labelled++;
    }
    extra.push(`${labelled} labelled set(s)`);
  }

  if (config.pageGroups) {
    const { order } = pageOrder(config.pageGroups, config.pages ?? []);
    const actual = figma.root.children.map((p) => (p.isPageDivider ? DIVIDER : p.name));
    const labels: { name: string; children: number }[] = [];
    for (const name of labelPageNames()) {
      const p = figma.root.children.find((x) => x.name === name && !x.isPageDivider);
      if (!p) continue;
      await p.loadAsync();
      labels.push({ name, children: p.children.length });
    }
    problems.push(...pageOrderProblems(order, actual, labels));
    extra.push(`page order (${order.length} places, ${labels.length} label page(s))`);
  }

  if (config.guidance === "sections") {
    const facts: GuidanceFact[] = [];
    for (const comp of documented) {
      const column = guidanceColumn(comp);
      const entry = docs.docFor(comp.name)!;
      const intoFile = !("url" in entry.docs);
      facts.push({ component: comp.name, inSection: !!column && column.children.length > 0 && sectionsAround(comp).names[0] === leafName(comp.name), link: intoFile ? await opened(comp.documentationLinks[0]?.uri) : undefined });
    }
    problems.push(...guidanceProblems(facts));
    extra.push(`${facts.length} component(s)' guidance in their sections`);
  }

  const cover = coverRecord();
  if (cover) {
    const linked = cover.instance ? !!(await cover.instance.getMainComponentAsync()) : undefined;
    problems.push(...coverProblems({ width: cover.root.width, height: cover.root.height, expected: cover.expected, linked, callouts: cover.callouts }));
    extra.push(`the cover (size, its instance linked, ${cover.callouts.length} callout layer(s))`);
  }
  return { problems, extra };
}
