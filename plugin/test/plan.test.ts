// The plugin's pure parts (../core/plan.ts): page planning, the variant grid (with heights Figma recorded for a first
// build's overlap), annotations, the path walk, the marker positions, the annotation block's widths and the header
// card's lines. No Figma: plain data in, plain data out.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  NOTES_EM,
  PAIR_NOTE_MIN,
  annotationProblems,
  annotationWidths,
  notesWidth,
  categoryOf,
  guidanceTarget,
  headerCard,
  markerEdges,
  parseStep,
  planComponentPages,
  sentenceCount,
  variantLayout,
  walkPath,
  type ComponentAnnotations,
  type HeaderWords,
  type LayoutItem,
  type TreeNode,
} from "../core/plan";
import type { DocTarget } from "../../format/docs";

// ------------------------------------------------------------ Page planning

const COPPER_LIKE = ["Controls/Button", "Controls/Link", "Input/Text field", "Data/Badge", "Data/Fund row", "Feedback/Notice", "Overlay/Popover", "Navigation/App header"];
const SIX = ["Controls", "Input", "Data", "Feedback", "Overlay", "Navigation"];
const library = (extra: string[] = []) => ["Cover", "Read me", "Foundations", ...SIX, "Guidelines", "Patterns", ...extra];

test("pages: without componentPages, every component goes on componentsPage and nothing is wrong", () => {
  const plan = planComponentPages(["Button", "Badge"], { pages: ["Read me", "Components"], componentsPage: "Components" });
  assert.deepEqual(plan, { pageOf: { Button: "Components", Badge: "Components" }, pages: ["Components"], problems: [] });
});

test("pages: neither key, no test page: no pages, nothing planned", () => {
  assert.deepEqual(planComponentPages(["Button"], { pages: ["Read me"] }), { pageOf: {}, pages: [], problems: [] });
});

test("pages: six categories by folder, in the pages' order", () => {
  const plan = planComponentPages(COPPER_LIKE, { pages: library(["Test"]), componentPages: { pages: SIX, previous: ["Components"] }, testPage: "Test" });
  assert.deepEqual(plan.problems, []);
  assert.deepEqual(plan.pages, SIX);
  assert.equal(plan.pageOf["Data/Fund row"], "Data");
  assert.equal(plan.pageOf["Navigation/App header"], "Navigation");
  assert.equal(Object.keys(plan.pageOf).length, COPPER_LIKE.length);
});

test("pages: both component keys", () => {
  const plan = planComponentPages(COPPER_LIKE, { pages: [...library(), "Components"], componentsPage: "Components", componentPages: { pages: SIX } });
  assert.deepEqual(plan.problems, ["figma.componentPages and figma.componentsPage are both set: use one (componentPages puts components on a page per category)"]);
});

test("pages: a category with no page", () => {
  const plan = planComponentPages([...COPPER_LIKE, "Charts/Bar"], { pages: library(), componentPages: { pages: SIX } });
  assert.deepEqual(plan.problems, ['Charts/Bar: its category "Charts" has no page in figma.componentPages.pages']);
});

test("pages: a page with no component, and a page that isn't a library page", () => {
  const plan = planComponentPages(COPPER_LIKE, { pages: library(), componentPages: { pages: [...SIX, "Charts"] } });
  assert.deepEqual(plan.problems, [
    'figma.componentPages.pages: "Charts" isn\'t in figma.pages',
    'figma.componentPages.pages: "Charts" holds no component (no defined component has that category)',
  ]);
});

test("pages: names without a folder take their category from `categories`; without an entry they have none", () => {
  const figma = { pages: ["Read me", "Actions", "Status", "Test"], componentPages: { pages: ["Actions", "Status"], categories: { Button: "Actions", Badge: "Status" } }, testPage: "Test" };
  assert.deepEqual(planComponentPages(["Button", "Badge"], figma), { pageOf: { Button: "Actions", Badge: "Status" }, pages: ["Actions", "Status"], problems: [] });
  const { Badge: _, ...onlyButton } = figma.componentPages.categories;
  const plan = planComponentPages(["Button", "Badge"], { ...figma, componentPages: { pages: ["Actions"], categories: onlyButton } });
  assert.deepEqual(plan.problems, ["Badge has no folder and no entry in figma.componentPages.categories, so it has no category"]);
  assert.equal(categoryOf("Data/Fund row"), "Data");
  assert.equal(categoryOf("Button"), undefined);
  assert.equal(categoryOf("Button", { Button: "Actions" }), "Actions");
});

test("pages: a `categories` entry for a foldered name, an unknown name, or a page that isn't a component page", () => {
  const plan = planComponentPages(["Controls/Button", "Badge"], {
    pages: ["Controls", "Status"],
    componentPages: { pages: ["Controls", "Status"], categories: { "Controls/Button": "Controls", Ghost: "Status", Badge: "Other" } },
  });
  assert.deepEqual(plan.problems, [
    'figma.componentPages.categories names "Controls/Button", which has a folder (its category is "Controls")',
    'figma.componentPages.categories names "Ghost", which the definitions table doesn\'t define',
    'figma.componentPages.categories: "Badge" goes on "Other", which isn\'t in figma.componentPages.pages',
    'Badge: its category "Other" has no page in figma.componentPages.pages',
    'figma.componentPages.pages: "Status" holds no component (no defined component has that category)',
  ]);
});

test("pages: redrawn component pages, a previous page that's a library page, and the test page's rules", () => {
  const plan = planComponentPages(COPPER_LIKE, {
    pages: [...library(), "Test", "Components"],
    redrawnPages: ["Data", "Test"],
    componentPages: { pages: SIX, previous: ["Components"] },
    testPage: "Test",
  });
  assert.deepEqual(plan.problems, [
    'figma.componentPages.pages: "Data" is in figma.redrawnPages; component pages are updated in place, never redrawn',
    'figma.componentPages.previous: "Components" is in figma.pages; a previous page is one components move away from',
    'figma.testPage "Test" must be the last of figma.pages',
    'figma.testPage "Test" is in figma.redrawnPages; its frames are updated in place, never redrawn',
  ]);
  assert.deepEqual(planComponentPages([], { pages: ["Read me"], testPage: "Test" }).problems, ['figma.testPage "Test" isn\'t in figma.pages']);
  assert.deepEqual(planComponentPages(["Data/Badge"], { pages: ["Data"], componentPages: { pages: ["Data"] }, testPage: "Data" }).problems, [
    'figma.testPage "Data" is also a component page; it holds no components',
  ]);
});

// ------------------------------------------------------------ The variant grid

/** Foundry 0.1.0-pre.9's layoutVariants arithmetic (plugin/core/ensure.ts), copied as it was, on plain items. */
function pre9Layout(items: LayoutItem[], columnProp: string) {
  const SET_PAD = 16, SET_GAP = 16;
  const variants = items.map((i) => i.props);
  const colOf = (p: Record<string, string>) => p[columnProp];
  const rowOf = (p: Record<string, string>) => Object.keys(p).filter((k) => k !== columnProp).map((k) => `${k}=${p[k]}`).join(", ");
  const cols = [...new Set(variants.map(colOf))];
  const rows = [...new Set(variants.map(rowOf))];
  const colW = cols.map((c) => Math.max(...items.filter((_, i) => colOf(variants[i]) === c).map((n) => n.width)));
  const rowH = rows.map((r) => Math.max(...items.filter((_, i) => rowOf(variants[i]) === r).map((n) => n.extent)));
  const positions = items.map((_, i) => {
    const c = cols.indexOf(colOf(variants[i]));
    const r = rows.indexOf(rowOf(variants[i]));
    return { x: SET_PAD + colW.slice(0, c).reduce((a, b) => a + b + SET_GAP, 0), y: SET_PAD + rowH.slice(0, r).reduce((a, b) => a + b + SET_GAP, 0) };
  });
  return {
    positions,
    width: SET_PAD * 2 + colW.reduce((a, b) => a + b, 0) + SET_GAP * (cols.length - 1),
    height: SET_PAD * 2 + rowH.reduce((a, b) => a + b, 0) + SET_GAP * (rows.length - 1),
  };
}

const combos = (axes: Record<string, string[]>) =>
  Object.entries(axes).reduce<Record<string, string>[]>((acc, [k, vs]) => acc.flatMap((p) => vs.map((v) => ({ ...p, [k]: v }))), [{}]);

/** True if no two variants overlap and every one sits inside the set's padding. */
function tidy(items: LayoutItem[], l: ReturnType<typeof variantLayout>) {
  const boxes = items.map((it, i) => ({ ...l.positions[i], w: it.width, h: it.extent }));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return false;
    }
  }
  return boxes.every((b) => b.x >= 16 && b.y >= 16 && b.x + b.w <= l.width - 16 && b.y + b.h <= l.height - 16);
}

test("grid: one column (columnProp \"\") stacks every variant", () => {
  const items = combos({ Size: ["sm", "md", "lg"] }).map((props, i) => ({ props, width: 80 + i * 20, extent: 24 + i * 8 }));
  const l = variantLayout(items, "");
  assert.deepEqual(l.positions, [{ x: 16, y: 16 }, { x: 16, y: 56 }, { x: 16, y: 104 }]);
  assert.deepEqual([l.width, l.height], [32 + 120, 32 + 24 + 32 + 40 + 32]);
});

test("grid: State as columns, Kind as rows", () => {
  const items = combos({ Kind: ["primary", "secondary"], State: ["default", "hover", "focus"] }).map((props) => ({ props, width: 96, extent: 32 }));
  const l = variantLayout(items, "State");
  assert.deepEqual(l.positions.slice(0, 4), [{ x: 16, y: 16 }, { x: 128, y: 16 }, { x: 240, y: 16 }, { x: 16, y: 64 }]);
  assert.deepEqual([l.width, l.height], [32 + 96 * 3 + 32, 32 + 64 + 16]);
  assert.ok(tidy(items, l));
});

test("grid: an overlay below a variant (its extent) pushes the next row down", () => {
  const items = combos({ Open: ["false", "true"], State: ["default", "hover"] }).map((props) => ({ props, width: 160, extent: props.Open === "true" ? 32 + 180 : 32 }));
  const l = variantLayout(items, "State");
  assert.equal(l.positions[2].y, 16 + 32 + 16);
  assert.equal(l.height, 16 + 32 + 16 + 212 + 16);
  assert.ok(tidy(items, l));
});

test("grid: unequal widths and heights: each column its widest, each row its tallest", () => {
  const items = [
    { props: { Size: "sm", State: "default" }, width: 60, extent: 20 },
    { props: { Size: "sm", State: "hover" }, width: 90, extent: 28 },
    { props: { Size: "lg", State: "default" }, width: 120, extent: 40 },
    { props: { Size: "lg", State: "hover" }, width: 70, extent: 36 },
  ];
  const l = variantLayout(items, "State");
  assert.deepEqual(l.positions, [{ x: 16, y: 16 }, { x: 152, y: 16 }, { x: 16, y: 60 }, { x: 152, y: 60 }]);
  assert.deepEqual([l.width, l.height], [16 + 120 + 16 + 90 + 16, 16 + 28 + 16 + 40 + 16]);
  assert.ok(tidy(items, l));
});

/** Each row's top, in row order: the distinct y positions of a layout. */
const rowTops = (l: ReturnType<typeof variantLayout>) => [...new Set(l.positions.map((p) => p.y))];

// The two grids below use the heights Figma recorded for Copper's first build and rebuild: before its slots were made
// every row was laid out at the closed height, and once they were made the open variants overlapped the rows below.
// The widths are representative (the record has none): the overlap is vertical.

test("grid: an account group's 24 variants, laid out before its slots (rows 80 apart) and again after (Figma's figures)", () => {
  const props = combos({ Selected: ["false", "true"], Expanded: ["false", "true"], "Read only": ["false", "true"], State: ["default", "hover", "focus"] });
  assert.equal(props.length, 24);
  // Before the slots: every variant 64 tall, so rows 80 apart (64 + the 16 gap), as the first build left them.
  const before = props.map((p) => ({ props: p, width: 960, extent: 64 }));
  const stale = variantLayout(before, "State");
  assert.deepEqual(rowTops(stale), [16, 96, 176, 256, 336, 416, 496, 576]);
  // The slots make the open variants 230 tall: at the stale positions they overlap the rows below (the first build).
  const grown = props.map((p) => ({ props: p, width: 960, extent: p.Expanded === "true" ? 230 : 64 }));
  assert.equal(tidy(grown, stale), false);
  // Laid out again: the rows where the rebuild put them.
  const again = variantLayout(grown, "State");
  assert.deepEqual(rowTops(again), [16, 96, 176, 422, 668, 748, 828, 1074]);
  assert.ok(tidy(grown, again));
  assert.equal(again.width, 32 + 960 * 3 + 32);
  assert.equal(again.height, 1074 + 230 + 16);
});

test("grid: a dialog's 6 variants, laid out before its content slot (rows 152 apart) and again after (Figma's figures)", () => {
  // Tone is the dialog's column property; Size makes the rows.
  const props = combos({ Size: ["sm", "md", "lg"], Tone: ["default", "warning"] });
  const before = props.map((p) => ({ props: p, width: 480, extent: 136 }));
  const stale = variantLayout(before, "Tone");
  assert.deepEqual(rowTops(stale), [16, 168, 320]);
  const grown = props.map((p) => ({ props: p, width: 480, extent: 172 }));
  assert.equal(tidy(grown, stale), false);
  const again = variantLayout(grown, "Tone");
  assert.deepEqual(rowTops(again), [16, 204, 392]);
  assert.ok(tidy(grown, again));
});

test("grid: a single variant", () => {
  const l = variantLayout([{ props: {}, width: 48, extent: 48 }], "");
  assert.deepEqual(l, { positions: [{ x: 16, y: 16 }], width: 80, height: 80 });
});

test("grid: the same positions and sizes as pre.9's layout, on 200 generated grids", () => {
  let seed = 7;
  const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
  for (let g = 0; g < 200; g++) {
    const axes: Record<string, string[]> = {};
    const axisCount = rand(4);
    for (let a = 0; a < axisCount; a++) axes[`P${a}`] = Array.from({ length: 1 + rand(4) }, (_, v) => `v${v}`);
    const columnProp = axisCount && rand(3) ? `P${rand(axisCount)}` : "";
    const items = combos(axes).map((props) => ({ props, width: 1 + rand(400) + rand(100) / 7, extent: 1 + rand(300) + rand(100) / 3 }));
    assert.deepEqual(variantLayout(items, columnProp), pre9Layout(items, columnProp), `grid ${g}`);
  }
});

// ------------------------------------------------------------ Annotations

const DEF = { variants: { Kind: ["primary", "secondary"], State: ["default", "hover"] }, properties: [{ name: "Label" }] };
const GOOD: ComponentAnnotations = {
  status: "Stable",
  summary: "Starts an action. Primary for the one that moves the task on.",
  example: "Primary, focus",
  markers: [
    { path: [], note: "The whole control is the target, so the hit area matches what people see." },
    { path: ["Label"], note: "Lead with a verb, so people know what happens on click." },
    { path: ["Focus ring"], note: "Drawn outside the control, so it never shifts the layout." },
  ],
  settings: [
    { property: "Kind", note: "Primary once per view, for the action that moves the task on." },
    { property: "State", note: "Hover, pressed and focus come from the code; never set them by hand." },
  ],
  pair: { do: { example: "Primary", note: "One primary action, worded as a verb." }, dont: { example: "Primary, disabled", note: "A disabled primary with no word on why." } },
  accessibility: ["Focus is always visible."],
  wording: ["Verbs, sentence case."],
};

test("annotations: a complete entry has no problems", () => {
  assert.deepEqual(annotationProblems("Button", GOOD, DEF), []);
});

test("annotations: counts, a long note, a long summary, a setting naming no property", () => {
  const bad: ComponentAnnotations = {
    ...GOOD,
    summary: "One. Two. Three. Four. Five.",
    markers: Array.from({ length: 7 }, (_, i) => ({ path: ["Label"], note: i === 1 ? "x".repeat(121) : "Short." })),
    settings: [{ property: "Size", note: "Small or large." }],
    accessibility: [],
    wording: ["a", "b", "c", "d"],
  };
  assert.deepEqual(annotationProblems("Button", bad, DEF), [
    "Button: 7 markers; 3 to 6",
    "Button: 1 settings; 2 to 3",
    "Button: 0 accessibility lines; 1 to 3",
    "Button: 4 wording lines; 1 to 3",
    "Button: the summary is 5 sentences; at most two",
    "Button: marker 2's note is 121 characters; at most 120",
    'Button: setting "Size" names no property of Button (Kind, State, Label)',
  ]);
});

test("annotations: empty names and notes, a bad step, no definition", () => {
  const bad: ComponentAnnotations = { ...GOOD, status: " ", example: "", markers: [...GOOD.markers.slice(0, 2), { path: ["#2"], note: "" }] };
  assert.deepEqual(annotationProblems("Button", bad, undefined), [
    "Button: the annotations have no status",
    "Button: the example has no name",
    "Button: marker 3's note is empty",
    "Button: marker 3's path [#2] has a step that isn't a layer name",
    "Button: no definition, so its settings can't be checked",
  ]);
});

test("annotations: sentences and steps", () => {
  assert.equal(sentenceCount("One sentence."), 1);
  assert.equal(sentenceCount("Costs $1.50 today. Really!"), 2);
  assert.deepEqual(parseStep("Label"), { name: "Label", nth: 1 });
  assert.deepEqual(parseStep("Fund row#3"), { name: "Fund row", nth: 3 });
  assert.equal(parseStep("#2"), undefined);
});

// ------------------------------------------------------------ The path walk

const tree: TreeNode = {
  name: "Account, open",
  visible: true,
  children: [
    { name: "Header", visible: true, children: [{ name: "Label", visible: true }, { name: "Badge", visible: false, children: [{ name: "Label", visible: true }] }] },
    { name: "Funds", visible: true, children: [{ name: "Fund row", visible: true, children: [{ name: "Name", visible: true }] }, { name: "Fund row", visible: true, children: [{ name: "Name", visible: true }] }] },
  ],
};

test("walk: the root, a nested layer, the second of a name", () => {
  assert.deepEqual(walkPath(tree, []), { ok: true, node: tree });
  const label = walkPath(tree, ["Header", "Label"]);
  assert.ok(label.ok && label.node.name === "Label");
  const second = walkPath(tree, ["Funds", "Fund row#2", "Name"]);
  assert.ok(second.ok && second.node === tree.children![1].children![1].children![0]);
});

test("walk: stops at a wrong name, a missing second layer, a hidden layer", () => {
  assert.deepEqual(walkPath(tree, ["Header", "Lable"]), { ok: false, step: 2, reason: 'step 2: no layer "Lable" in "Header" (its layers: Label, Badge)' });
  assert.deepEqual(walkPath(tree, ["Funds", "Fund row#3"]), { ok: false, step: 2, reason: 'step 2: no layer "Fund row" #3 (it has 2) in "Funds" (its layers: Fund row, Fund row)' });
  assert.deepEqual(walkPath(tree, ["Header", "Badge", "Label"]), { ok: false, step: 2, reason: 'step 2: "Badge" in "Header" is hidden' });
  assert.deepEqual(walkPath({ ...tree, visible: false }, []), { ok: false, step: 0, reason: 'the example "Account, open" is hidden' });
});

test("markers: centered, kept inside, pushed apart", () => {
  assert.deepEqual(markerEdges([50, 150], 200), { edges: [40, 140], width: 200 });
  assert.deepEqual(markerEdges([2, 199], 200), { edges: [0, 180], width: 200 });
  assert.deepEqual(markerEdges([100, 100, 105], 300), { edges: [90, 114, 138], width: 300 });
  assert.deepEqual(markerEdges([10, 10], 30), { edges: [0, 24], width: 44 });
});

// Inter's average advance in prose, as a share of the font size, as read in Figma (R Tinplate, 12 px): an 85-character
// note fits on a 480 px line (at most 480 / 85 / 12 = 0.47) and a 92-character one wraps (at least 480 / 92 / 12 = 0.435).
const ADVANCE = { least: 0.435, most: 0.471 };

test("block widths: the lists are capped at a readable width, following their font size", () => {
  assert.equal(NOTES_EM, 32);
  assert.deepEqual([12, 13, 14, 16].map(notesWidth), [384, 416, 448, 512]);
  assert.equal(notesWidth(12.5), 400);
  assert.equal(notesWidth(11), 352); // 352 exactly
  assert.equal(notesWidth(11.1), 360); // 355.2, rounded up to 8
  // About 60 to 80 characters a line at any body size from 10 to 20 px, at Inter's measured advance.
  for (let size = 10; size <= 20; size += 0.5) {
    const w = notesWidth(size);
    const fewest = w / (ADVANCE.most * size), most = w / (ADVANCE.least * size);
    assert.ok(fewest >= 60 && most <= 80, `${fewest.toFixed(1)} to ${most.toFixed(1)} characters at ${size} px`);
  }
  // A wide component (the Fund row's example is about 1,100 wide) at Copper's 14 px: the lists and pair notes stop at 448.
  assert.deepEqual(annotationWidths({ fontSize: 14, do: 1100, dont: 1100 }), { notes: 448, do: 448, dont: 448 });
  // Just over and at the cap.
  assert.deepEqual(annotationWidths({ fontSize: 12, do: 384.5, dont: 384 }), { notes: 384, do: 384, dont: 384 });
});

test("block widths: a minimum, so a small component's notes don't wrap to a few words", () => {
  assert.equal(PAIR_NOTE_MIN, 280);
  // Tinplate's Button (12 px, its examples 62 wide): the lists stay 384, so the block is never narrower; pair notes 280.
  assert.deepEqual(annotationWidths({ fontSize: 12, do: 62, dont: 62 }), { notes: 384, do: 280, dont: 280 });
  // A missing example counts as 0 wide, so its note still gets the minimum.
  assert.deepEqual(annotationWidths({ fontSize: 13 }), { notes: 416, do: 280, dont: 280 });
  // Between the two, a pair note follows its example's width, rounded up; each side on its own.
  assert.deepEqual(annotationWidths({ fontSize: 14, do: 448, dont: 300.2 }), { notes: 448, do: 448, dont: 301 });
  // Below 9 px the lists are narrower than the minimum, and their width wins.
  assert.deepEqual(annotationWidths({ fontSize: 8, do: 62 }), { notes: 256, do: 256, dont: 256 });
  // A note at the 120-character limit takes at most three lines at the minimum, at 12 to 14 px.
  for (const size of [12, 13, 14]) {
    assert.ok(Math.ceil(120 / (PAIR_NOTE_MIN / (ADVANCE.most * size))) <= 3, `${size} px`);
  }
});

// ------------------------------------------------------------ The header card

const WORDS: HeaderWords = { category: "Category", status: "Status", builtFrom: "Built from", variants: "Variants", summary: "Summary", use: "Use when", dont: "Don't use when", guidance: "Full guidance", none: "none" };
const DOC = { details: "Primary for the one action that moves the task on; secondary for the rest.", use: "the user starts an action", dont: "the user goes to another page (use a link)" };
const card = (doc: Parameters<typeof headerCard>[0]["doc"], statuses?: string[]) =>
  headerCard({ name: "Button", category: "Actions", builtFrom: [], variants: DEF.variants, doc, guidance: "Storybook", statuses }, WORDS);

test("header card: no annotations, the registry's details as the summary", () => {
  assert.deepEqual(card(DOC), {
    lines: [
      ["Category", "Category: Actions"],
      ["Built from", "Built from: none"],
      ["Variants", "Variants: Kind (primary, secondary) · State (default, hover)"],
      ["Summary", `Summary: ${DOC.details}`],
      ["Use when", "Use when: the user starts an action"],
      ["Don't use when", "Don't use when: the user goes to another page (use a link)"],
      ["Guidance link", "Full guidance: Storybook"],
    ],
    problems: [],
  });
});

test("header card: annotations give the status and the summary", () => {
  const { lines, problems } = card({ ...DOC, annotations: { status: "Stable", summary: GOOD.summary } }, ["Draft", "Stable"]);
  assert.deepEqual(problems, []);
  assert.deepEqual(lines[1], ["Status", "Status: Stable"]);
  assert.deepEqual(lines[4], ["Summary", `Summary: ${GOOD.summary}`]);
});

test("header card: built from, and a component without variants", () => {
  const { lines } = headerCard({ name: "Group", category: "Data", builtFrom: ["Controls/Radio", "Data/Badge"], variants: {}, doc: DOC, guidance: "Guidelines › Data" }, WORDS);
  assert.deepEqual(lines.slice(1, 3), [["Built from", "Built from: Controls/Radio, Data/Badge"], ["Variants", "Variants: none"]]);
});

test("header card: a summary over two sentences is refused", () => {
  assert.deepEqual(card({ ...DOC, annotations: { status: "Stable", summary: "One. Two. Three." } }, ["Stable"]).problems, ["Button: the summary is 3 sentences; at most two"]);
});

test("header card: an unknown status, and no status words at all", () => {
  assert.deepEqual(card({ ...DOC, annotations: { status: "Beta", summary: "One." } }, ["Draft", "Stable"]).problems, ['Button: status "Beta" isn\'t one of "Draft", "Stable"']);
  assert.deepEqual(card({ ...DOC, annotations: { status: "Beta", summary: "One." } }).problems, [
    'Button: status "Beta" isn\'t one of the status words (content.components.statuses has none)',
  ]);
});

test("header card: the guidance link follows the annotations' guideline, else the entry's docs target", () => {
  const docs: DocTarget = { page: "Guidelines", component: "Button" };
  const guideline: DocTarget = { page: "Patterns", pattern: "Forms" };
  assert.equal(guidanceTarget<DocTarget>({ docs }), docs);
  assert.equal(guidanceTarget<DocTarget>({ docs, annotations: {} }), docs);
  assert.equal(guidanceTarget<DocTarget>({ docs, annotations: { guideline } }), guideline);
});
