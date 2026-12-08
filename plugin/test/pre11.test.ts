// pre.11's opt-in layouts (../core/plan.ts): every number the plugin writes for them, and the pure cores of their library
// checks, each with the cases that must fail. Numbers from the approved design pictures are asserted where they apply
// (the Fund row's right column, Badge's labels, the cover's card and callouts). No Figma: plain data in, plain data out.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CALLOUT,
  CARD_LABELS,
  DIVIDER,
  LABELS,
  RIGHT_COLUMN,
  SECTION_GAP,
  SECTION_PAD,
  annotationColumns,
  annotationProblems,
  boxesOverlap,
  calloutPlaces,
  cardProblems,
  columnLabelsCrowded,
  columnProblems,
  contentsHeading,
  contentsList,
  contentsProblems,
  coverProblems,
  definitionProblems,
  guidanceCards,
  guidanceProblems,
  guidelinesSections,
  insideWidth,
  LAYOUT_ROLES,
  layoutRoleProblems,
  labelPageName,
  labelProblems,
  leafName,
  markerEdges,
  markerNumbers,
  pageOrder,
  pageOrderProblems,
  pairStacked,
  pre11ConfigProblems,
  reachRight,
  rowStacks,
  scaledPlacement,
  sectionPlaces,
  sectionProblems,
  setLayoutProblems,
  stackedColumnProp,
  variantLabels,
  variantLayout,
  type CardWords,
  type CardsInput,
  type ComponentAnnotations,
  type LayoutItem,
} from "../core/plan";

const round = (n: number) => Math.round(n * 100) / 100;

// ------------------------------------------------------------ Config

test("config: every switch off is no problem; each switch's needs are said", () => {
  assert.deepEqual(pre11ConfigProblems({}), []);
  assert.deepEqual(
    pre11ConfigProblems({ componentSections: true, guidanceColumn: "cards", annotationLayout: "two-column", variantLabels: true, guidance: "sections", componentPages: { layout: "annotated" } }),
    []
  );
  assert.deepEqual(pre11ConfigProblems({ componentSections: true, variantLabels: true }), [
    'figma.componentSections draws on the annotated component pages: it needs figma.componentPages.layout "annotated"',
    'figma.variantLabels draws on the annotated component pages: it needs figma.componentPages.layout "annotated"',
  ]);
  assert.deepEqual(pre11ConfigProblems({ guidance: "sections", componentPages: { layout: "annotated" } }), [
    'figma.guidance "sections" puts each component\'s guidance in its section: it needs figma.componentSections',
  ]);
  assert.deepEqual(pre11ConfigProblems({ stackSetsWiderThan: 0 }), ["figma.stackSetsWiderThan is 0; it is a width in px, above 0"]);
});

// ------------------------------------------------------------ Component sections

test("sections: each is its row + 40 / 40 / 72, 160 apart, and none overlap", () => {
  const rows = [{ width: 2159, height: 900 }, { width: 1200, height: 400 }, { width: 800, height: 300 }];
  const places = sectionPlaces(rows, { x: 0, y: 1000 });
  assert.deepEqual(places[0], { x: 0, y: 1000, width: 2159 + 80, height: 900 + 112 });
  assert.equal(places[1].y, 1000 + 1012 + SECTION_GAP);
  assert.equal(places[2].y - (places[1].y + places[1].height), 160);
  assert.deepEqual(SECTION_PAD, { side: 40, top: 72, bottom: 40 });
  for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) assert.equal(boxesOverlap(places[i], places[j]), false);
  assert.deepEqual(sectionProblems([], places.map((p, i) => ({ ...p, name: `S${i}` }))), []);
});

test("sections: the check passes a component in its own section with its id kept", () => {
  assert.deepEqual(sectionProblems([{ component: "Data/Fund row", sections: ["Fund row"], sectionParent: "PAGE", idBefore: "1:2", idAfter: "1:2" }]), []);
  assert.deepEqual(sectionProblems([{ component: "Button", sections: ["Button"], sectionParent: "PAGE", idAfter: "9:9" }]), [], "a component made by the build has no id before");
});

test("sections: the check's failures", () => {
  assert.deepEqual(
    sectionProblems([
      { component: "Data/Fund row", sections: [], idAfter: "1:2" },
      { component: "Data/Badge", sections: ["Fund row"], sectionParent: "PAGE", idAfter: "1:3" },
      { component: "Data/Figure", sections: ["Figure", "Outer"], sectionParent: "SECTION", idAfter: "1:4" },
      { component: "Data/Summary banner", sections: ["Summary banner"], sectionParent: "FRAME", idBefore: "1:5", idAfter: "7:7" },
    ], [{ name: "A", x: 0, y: 0, width: 100, height: 100 }, { name: "B", x: 50, y: 99, width: 10, height: 10 }]),
    [
      'Data/Fund row sits in 0 sections; it sits in exactly one, "Fund row"',
      'Data/Badge sits in the section "Fund row"; its section is "Badge"',
      'Data/Figure sits in 2 sections; it sits in exactly one, "Figure"',
      "Data/Figure: its section sits in a SECTION, not at the page's top level",
      "Data/Summary banner: its section sits in a FRAME, not at the page's top level",
      "Data/Summary banner: its id changed in the build (1:5 → 7:7); a component is moved, never recreated",
      'the sections "A" and "B" overlap',
    ]
  );
});

// ------------------------------------------------------------ Contents

test("contents: the heading follows the pattern; each component once, in page order, with its description", () => {
  assert.equal(contentsHeading("{category} — Contents", "Data"), "Data — Contents");
  assert.equal(contentsHeading("Contents of {category}", "Input"), "Contents of Input");
  const list = contentsList(["Data/Badge", "Data/Fund row", "Data/Badge", "Data/Figure"], (n) => `About ${leafName(n)}.`);
  assert.deepEqual(list.map((l) => l.label), ["Badge", "Fund row", "Figure"]);
  assert.deepEqual(list[1], { component: "Data/Fund row", label: "Fund row", description: "About Fund row." });
});

test("contents: the check passes NODE links to the section of the same name, and says what's wrong otherwise", () => {
  const ok = { page: "Data", label: "Badge", link: { type: "NODE", value: "1:2" }, target: { type: "SECTION", name: "Badge", page: "Data" } };
  assert.deepEqual(contentsProblems([ok]), []);
  assert.deepEqual(
    contentsProblems([
      { ...ok, link: null },
      { ...ok, link: { type: "URL", value: "https://example.com" } },
      { ...ok, target: null },
      { ...ok, target: { type: "FRAME", name: "Badge", page: "Data" } },
      { ...ok, target: { type: "SECTION", name: "Badge", page: "Input" } },
    ]),
    [
      'Data — Contents: "Badge" has no link',
      'Data — Contents: "Badge" links to a URL, not to its section',
      'Data — Contents: "Badge" links to 1:2, which doesn\'t exist',
      'Data — Contents: "Badge" links to the FRAME "Badge" on Data, not to its section on Data',
      'Data — Contents: "Badge" links to the SECTION "Badge" on Input, not to its section on Data',
    ]
  );
});

// ------------------------------------------------------------ Cards

const CARD_WORDS: CardWords = {
  description: "Description", definition: "Definition", usage: "Usage guidance", code: "In code",
  category: "Category", status: "Status", builtFrom: "Built from", properties: "Properties", parts: "Parts", behavior: "Behavior",
  layout: "Layout", use: "Use when", dont: "Don't use when", related: "Related", storybook: "Storybook", none: "none",
  variants: "Variants", propertyTypes: { TEXT: "Text", BOOLEAN: "Boolean", INSTANCE_SWAP: "Instance", SLOT: "Slot" },
};
const FUND: CardsInput = {
  name: "Data/Fund row",
  category: "Data",
  builtFrom: ["Data/Badge"],
  variants: { Mode: ["automated", "active", "inactive"] },
  properties: [{ name: "Symbol", type: "TEXT" }, { name: "Show badge", type: "BOOLEAN" }],
  doc: {
    description: "One fund in a list.",
    details: "A row per fund. Modes say how it's managed.",
    use: "a list shows funds",
    dont: "one figure stands alone",
    definition: {
      variantNotes: { Mode: { automated: "managed by the system", inactive: "no longer held" } },
      propertyNotes: { Symbol: "the fund's ticker-like code" },
      variantFoot: "Every mode keeps the figures aligned right.",
      parts: ["Symbol over name", "Figures aligned right"],
      behavior: ["Expands to show its lots"],
    },
    code: ["Import FundRow from the package", "Pass mode, not a class"],
    annotations: { status: "Ready", summary: "One fund in a list. Modes say how it's managed." },
  },
  related: ["Guidelines › Figures"],
  storybook: "https://example.com/storybook/?path=/docs/data-fund-row--docs",
  statuses: ["Ready", "New"],
};

test("cards: the four cards, their blocks and lines, from the registry and the definitions", () => {
  const { cards, problems } = guidanceCards(FUND, CARD_WORDS);
  assert.deepEqual(problems, []);
  assert.deepEqual(cards.map((c) => c.layer), ["Card/Description", "Card/Definition", "Card/Usage guidance", "Card/In code"]);
  // The facts and usage as two columns, labels 120 wide and muted (the approved pictures).
  const facts = cards[0].blocks[1];
  assert.deepEqual(cards[0].blocks[0], { layer: "Summary", lines: ["One fund in a list. Modes say how it's managed."], bullets: false });
  assert.deepEqual([facts.layer, facts.lines, facts.bullets, facts.labelWidth, facts.labelStrong, facts.rowGap], ["Facts", ["Category\tData", "Status\tReady", "Built from\tData/Badge"], false, CARD_LABELS.facts, undefined, "spaceXs"]);
  assert.deepEqual(facts.rows, [{ label: "Category", value: "Data" }, { label: "Status", value: "Ready" }, { label: "Built from", value: "Data/Badge" }]);
  // The Definition, as the approved picture: under "Variants", each axis (its name the label) as two columns with rules
  // (values 200 wide, strong; a value without a note keeps its row); under "Properties", a noted property with its type
  // name, then the others grouped by type; parts and behavior under their sub-headings.
  const [mode, foot, props, parts, behavior] = cards[1].blocks;
  assert.deepEqual([mode.layer, mode.heading, mode.label, mode.lines, mode.bullets, mode.labelWidth, mode.labelStrong, mode.rules], ["Variants/Mode", "Variants", "Mode", ["automated\tmanaged by the system", "active", "inactive\tno longer held"], false, CARD_LABELS.values, true, true]);
  assert.deepEqual(foot, { layer: "Variants foot", lines: ["Every mode keeps the figures aligned right."], bullets: false });
  assert.deepEqual([props.layer, props.heading, props.label, props.lines, props.labelWidth, props.rules], ["Properties", "Properties", undefined, ["Symbol Text\tthe fund's ticker-like code", "Boolean\tShow badge"], CARD_LABELS.values, true]);
  assert.deepEqual(props.rows, [{ label: "Symbol", type: "Text", value: "the fund's ticker-like code" }, { label: "Boolean", value: "Show badge", group: true }]);
  assert.deepEqual(parts, { layer: "Parts", heading: "Parts", lines: ["Symbol over name", "Figures aligned right"], bullets: true });
  assert.deepEqual(behavior, { layer: "Behavior", heading: "Behavior", lines: ["Expands to show its lots"], bullets: true });
  const usage = cards[2].blocks[0];
  assert.deepEqual([usage.lines, usage.labelWidth, usage.rowGap], [["Use when\ta list shows funds", "Don't use when\tone figure stands alone", "Related\tGuidelines › Figures"], CARD_LABELS.usage, "spaceMd"]);
  assert.deepEqual([CARD_LABELS.facts, CARD_LABELS.usage, CARD_LABELS.values, CARD_LABELS.settings], [120, 120, 200, 160]);
  assert.deepEqual(cards[3].blocks, [
    { layer: "Code", lines: ["Import FundRow from the package", "Pass mode, not a class"], bullets: true },
    { layer: "Storybook link", lines: ["Storybook"], bullets: false, url: FUND.storybook },
  ]);
});

test("cards: without a definition, the Definition lists the variants and properties, then details word for word", () => {
  const { cards } = guidanceCards({ ...FUND, doc: { ...FUND.doc, definition: undefined } }, CARD_WORDS);
  const def = cards.find((c) => c.layer === "Card/Definition")!;
  assert.deepEqual(def.blocks.map((b) => b.layer), ["Variants/Mode", "Properties", "Details"]);
  assert.deepEqual(def.blocks[0].lines, ["automated", "active", "inactive"]);
  assert.equal(def.blocks[0].heading, "Variants");
  // Without notes the properties are grouped by type, one row a type, in Text, Boolean, Instance, Slot order.
  assert.deepEqual(def.blocks[1].lines, ["Text\tSymbol", "Boolean\tShow badge"]);
  assert.deepEqual(def.blocks[2].lines, [FUND.doc.details]);
});

test("cards: properties grouped by type in order, a type without a name shown as itself; each property shown once", () => {
  const props = [
    { name: "Slot", type: "SLOT" }, { name: "Show icon", type: "BOOLEAN" }, { name: "Label", type: "TEXT" },
    { name: "Icon", type: "INSTANCE_SWAP" }, { name: "Value", type: "TEXT" }, { name: "Odd", type: "VARIANT_LIKE" },
  ];
  const { cards } = guidanceCards({ ...FUND, properties: props, doc: { ...FUND.doc, definition: { propertyNotes: { Label: "the words" } } } }, CARD_WORDS);
  const p = cards[1].blocks.find((b) => b.layer === "Properties")!;
  assert.deepEqual(p.lines, ["Label Text\tthe words", "Text\tValue", "Boolean\tShow icon", "Instance\tIcon", "Slot\tSlot", "VARIANT_LIKE\tOdd"]);
  assert.deepEqual(definitionProblems("X", { propertyNotes: { Label: "the words" } }, { variants: {}, properties: props }), []);
});

test("cards: a group row's list goes under its label only when it doesn't fit beside it on one line", () => {
  // Copper's card inside 686, the values' label column 200, 16 between: 470 for the list.
  assert.equal(rowStacks(470, 686, CARD_LABELS.values, 16), false);
  assert.equal(rowStacks(471, 686, CARD_LABELS.values, 16), true);
});

test("cards: no card is drawn empty; no In code card or Full guidance line while links point into Figma", () => {
  const bare: CardsInput = { ...FUND, variants: {}, properties: [], doc: { ...FUND.doc, definition: undefined, details: "", code: undefined, annotations: undefined }, storybook: undefined };
  const { cards } = guidanceCards(bare, CARD_WORDS);
  assert.deepEqual(cards.map((c) => c.layer), ["Card/Description", "Card/Usage guidance"]);
  assert.equal(cards[0].blocks[0].lines[0], "One fund in a list.", "without annotations, the summary is the description");
  for (const c of cards) for (const b of c.blocks) assert.ok(b.lines.length && b.lines.every((l) => l.trim()), `${c.layer} / ${b.layer}`);
});

test("cards: definitionProblems passes a good definition and names every fault", () => {
  const def = { variants: FUND.variants, properties: FUND.properties };
  assert.deepEqual(definitionProblems("Data/Fund row", FUND.doc.definition, def), []);
  assert.deepEqual(definitionProblems("Data/Fund row", undefined, def), []);
  assert.deepEqual(
    definitionProblems("Data/Fund row", {
      variantNotes: { State: { hover: "x" }, Mode: { paused: "y", active: " " } },
      propertyNotes: { Label: "z", Symbol: "" },
      parts: ["", "ok"],
      variantFoot: " ",
    }, def),
    [
      'Data/Fund row: a variant note names the property "State", which isn\'t a variant property of Data/Fund row (Mode)',
      "Data/Fund row: a variant note names Mode=paused, which isn't one of its values (automated, active, inactive)",
      "Data/Fund row: the note for Mode=active is empty",
      'Data/Fund row: a property note names "Label", which isn\'t a property of Data/Fund row (Symbol, Show badge)',
      'Data/Fund row: the note for the property "Symbol" is empty',
      "Data/Fund row: parts line 1 is empty",
      "Data/Fund row: the variants' foot line is empty",
    ]
  );
  // A definitions table that repeats a value shows it twice: the coverage rule catches it.
  assert.deepEqual(definitionProblems("X", undefined, { variants: { Size: ["sm", "sm"] }, properties: [] }), ["X: the Definition shows Size=sm 2 times; exactly once"]);
});

test("cards: a bad status or a long summary is a problem, as on the header card", () => {
  const { problems } = guidanceCards({ ...FUND, doc: { ...FUND.doc, annotations: { status: "Done", summary: "One. Two. Three." } } }, CARD_WORDS);
  assert.deepEqual(problems, ['Data/Fund row: status "Done" isn\'t one of "Ready", "New"', "Data/Fund row: the summary is 3 sentences; at most two"]);
});

test("cards: the check passes the cards as drawn and names stale text, lost bullets, a wrong width and a missing card", () => {
  const { cards } = guidanceCards(FUND, CARD_WORDS);
  const texts = cards.flatMap((c) => c.blocks.map((b) => ({ card: c.layer, layer: b.layer, characters: b.lines.join("\n"), bullets: b.lines.map(() => b.bullets), width: 672 })));
  const drawn = { cards: cards.map((c) => c.layer), texts };
  assert.deepEqual(cardProblems("Data/Fund row", cards, drawn, 672), []);
  const stale = structuredClone(drawn);
  stale.texts[0].characters = "An old summary.";
  stale.texts[5].bullets = [false, false];
  stale.texts[3].width = 0;
  stale.texts[1].characters = "Category: Data\nStatus: Ready\nBuilt from: Data/Badge";
  stale.cards.pop();
  stale.texts = stale.texts.filter((t) => t.layer !== "Code");
  assert.deepEqual(cardProblems("Data/Fund row", cards, stale, 672), [
    "Data/Fund row: the cards are [Card/Description, Card/Definition, Card/Usage guidance], the registry gives [Card/Description, Card/Definition, Card/Usage guidance, Card/In code]",
    'Data/Fund row: the Description card\'s "Summary" reads "An old summary."; the registry gives "One fund in a list. Modes say how it\'s managed."',
    'Data/Fund row: the Description card\'s "Facts" reads "Category: Data\\nStatus: Ready\\nBuilt from: Data/Badge"; the registry gives "Category\\tData\\nStatus\\tReady\\nBuilt from\\tData/Badge"',
    'Data/Fund row: the Definition card\'s "Variants foot" is 0 wide; 672, the card\'s inside',
    'Data/Fund row: the Definition card\'s "Parts" has lines without their bullets',
    'Data/Fund row: the In code card has no text "Code"',
  ]);
});

test("cards: the inside width leaves out the border when Figma counts it in the layout", () => {
  // Tinplate's card as Figma draws it: 720 wide, 12 padding each side, a 1 px border inside the layout.
  assert.equal(insideWidth({ width: 720, paddingLeft: 12, paddingRight: 12, strokeWeight: 1, strokesIncludedInLayout: true }), 694);
  assert.equal(insideWidth({ width: 720, paddingLeft: 12, paddingRight: 12, strokeWeight: 1, strokesIncludedInLayout: false }), 696);
  assert.equal(insideWidth({ width: 720, paddingLeft: 24, paddingRight: 24, strokeWeight: 0, strokesIncludedInLayout: true }), 672);
});

// ------------------------------------------------------------ Annotation columns

test("annotation columns: the Fund row (1375 wide) starts its right column at its center line, 687.5 wide", () => {
  assert.deepEqual(annotationColumns({ left: 0, width: 1375 }), { notesEnd: 476, x: 687.5, width: 687.5, gap: 211.5 });
});

test("annotation columns: the Scenario card (448, after its 40 px side strip) gets the 32 px minimum gap", () => {
  const c = annotationColumns({ left: 40, width: 448 });
  assert.equal(c.x, 476 + 32);
  assert.equal(c.gap, RIGHT_COLUMN.minGap);
  assert.equal(c.width, 448);
});

test("annotation columns: the width is never below 448 or above 720", () => {
  for (let w = 0; w <= 4000; w += 37) for (const left of [0, 40]) {
    const c = annotationColumns({ left, width: w });
    assert.ok(c.width >= 448 && c.width <= 720, `width ${w}: ${c.width}`);
    assert.ok(c.gap >= 32, `width ${w}: gap ${c.gap}`);
  }
});

test("annotation columns: do and don't stack under a wide example, side by side for a tall one", () => {
  assert.equal(pairStacked({ width: 1375, height: 97 }), true);
  assert.equal(pairStacked({ width: 448, height: 1025 }), false);
});

test("annotation columns: the check passes within 1 px and says where the column should be otherwise", () => {
  assert.deepEqual(columnProblems([{ component: "Data/Fund row", example: { left: 0, width: 1375 }, rightX: 688, rightWidth: 687 }]), []);
  assert.deepEqual(columnProblems([{ component: "Data/Fund row", example: { left: 0, width: 1375 }, rightX: 476, rightWidth: 448 }]), [
    "Data/Fund row: the annotation block's right column starts at 476; 687.5 (annotationColumns)",
    "Data/Fund row: the annotation block's right column is 448 wide; 687.5 (annotationColumns)",
  ]);
});

// ------------------------------------------------------------ Side markers

const SCENARIO: ComponentAnnotations = {
  status: "Ready",
  summary: "One sale scenario. Its figures, mixes and reasoning side by side.",
  example: "System recommendation",
  markers: [
    { path: ["Header", "Name and account", "Name"], note: "So cards side by side are told apart, each leads with its name; when room runs out, only the name shortens." },
    { path: ["Header", "Name and account", "Account", "Account number"], note: "Because cards can belong to different accounts, the masked number always shows in full." },
    { path: ["Header", "Badge"], note: "So the user knows how a scenario was made, the badge says System recommendation with its priority, or Custom." },
    { path: ["Header", "Kebab menu"], note: "When the user wants another version or none, Duplicate and Delete wait in the menu, out of the way." },
  ],
  sideMarkers: [
    { path: ["Tax summary", "Breakdown", "Trigger"], note: "When the user asks how the tax was reached, Breakdown opens the lines behind it, ending with the effective rate." },
    { path: ["Asset mix", "Bars"], note: "To show the sale's effect at a glance, the current, target and after-sale mixes stack as bars, the target lighter." },
    { path: ["Asset mix", "Table", "Columns"], note: "Because the table repeats the bars in figures, each heading carries its legend dot; the words keep the text color." },
    { path: ["Asset mix", "Table", "Gap to target"], note: "The gap to target is what's left to rebalance, so it carries its sign and is colored only when it isn't zero." },
    { path: ["Narrative", "Notice"], note: "Figures alone don't say why this scenario: a neutral Notice gives the reasoning in plain words, with no title." },
    { path: ["Actions"], note: "When the user is ready, Review order (primary) moves on; Edit scenario (secondary) changes the scenario first." },
  ],
  settings: [{ property: "Kind", note: "System or custom." }, { property: "State", note: "Default or selected." }],
  pair: { do: { example: "System recommendation", note: "One recommendation at a time." }, dont: { example: "Custom", note: "Don't hide the reasoning." } },
  accessibility: ["Figures carry their signs."],
  wording: ["Verbs first on actions."],
};
const SCENARIO_DEF = { variants: { Kind: ["system", "custom"], State: ["default", "selected"] }, properties: [] };

test("side markers: all ten of the Scenario card's notes pass, numbered 1–4 on top and 5–10 down the side", () => {
  assert.deepEqual(annotationProblems("Data/Scenario card", SCENARIO, SCENARIO_DEF), []);
  assert.deepEqual(markerNumbers(SCENARIO), { top: [1, 2, 3, 4], side: [5, 6, 7, 8, 9, 10] });
  assert.deepEqual(markerNumbers({ markers: [1, 2, 3] }), { top: [1, 2, 3], side: [] });
});

test("side markers: 0 to 6, notes of at most 120 characters, non-empty paths", () => {
  const seven = [...SCENARIO.sideMarkers!, SCENARIO.sideMarkers![0]];
  assert.deepEqual(annotationProblems("C", { ...SCENARIO, sideMarkers: [] }, SCENARIO_DEF), []);
  assert.deepEqual(annotationProblems("C", { ...SCENARIO, sideMarkers: seven }, SCENARIO_DEF), ["C: 7 side markers; 0 to 6"]);
  const bad = [{ path: [], note: "x".repeat(121) }, { path: ["Ok", ""], note: "" }];
  assert.deepEqual(annotationProblems("C", { ...SCENARIO, sideMarkers: bad }, SCENARIO_DEF), [
    "C: side marker 5's note is 121 characters; at most 120",
    "C: side marker 6's note is empty",
    "C: side marker 5's path is empty; a side marker points at a layer inside the example",
    "C: side marker 6's path [Ok › ] has a step that isn't a layer name",
  ]);
});

test("side markers: placed down the side by the same markerEdges rule, 4 apart", () => {
  const side = [457.5 + 8, 538.5 + 54, 654.5 + 16, 783 + 16, 839 + 46, 943 + 40.5];
  const { edges } = markerEdges(side, 1025, 20, 4);
  edges.forEach((e, i) => assert.ok(i === 0 || e - edges[i - 1] >= 24));
  assert.deepEqual(edges.map(round), side.map((c) => round(c - 10)));
});

// ------------------------------------------------------------ Stacking

const fundItems: LayoutItem[] = ["automated", "active", "inactive"].map((m, i) => ({ props: { Mode: m }, width: 1375, extent: i === 2 ? 64.5 : 97 }));
const badgeItems: LayoutItem[] = ["warning", "clock", "info", "check"].flatMap((icon) =>
  ["warning", "neutral", "info", "success"].map((tone) => ({ props: { Tone: tone, Icon: icon }, width: 76.8, extent: 20 }))
);

test("stacking: a grid wider than the threshold goes to one column; a narrower one stays", () => {
  assert.equal(variantLayout(fundItems, "Mode").width, 16 * 2 + 1375 * 3 + 32);
  assert.equal(stackedColumnProp(fundItems, "Mode", 1440), "");
  assert.equal(stackedColumnProp(badgeItems, "Tone", 1440), "Tone");
  assert.equal(stackedColumnProp(fundItems, "Mode", undefined), "Mode", "off without the switch");
});

test("stacking: a stacked set's variants never overlap and stay inside the padding", () => {
  const layout = variantLayout(fundItems, stackedColumnProp(fundItems, "Mode", 1440));
  const boxes = layout.positions.map((p, i) => ({ ...p, width: fundItems[i].width, height: fundItems[i].extent }));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) assert.equal(boxesOverlap(boxes[i], boxes[j]), false);
  for (const b of boxes) assert.ok(b.x >= 16 && b.y >= 16 && b.x + b.width <= layout.width - 16 && b.y + b.height <= layout.height - 16);
  assert.deepEqual(layout.positions.map((p) => p.y), [16, 129, 242]);
});

test("stacking: the set-layout check passes a laid-out set and names overlaps and variants outside the padding", () => {
  const layout = variantLayout(fundItems, "");
  const boxes = layout.positions.map((p, i) => ({ ...p, width: fundItems[i].width, height: fundItems[i].extent, name: `Mode=${fundItems[i].props.Mode}` }));
  assert.deepEqual(setLayoutProblems("Data/Fund row", boxes, layout), []);
  const bad = structuredClone(boxes);
  bad[1].y = 20;
  bad[2].x = 8;
  assert.deepEqual(setLayoutProblems("Data/Fund row", bad, layout), [
    'Data/Fund row: the variants "Mode=automated" and "Mode=active" overlap',
    'Data/Fund row: the variant "Mode=inactive" isn\'t inside the set\'s 16 px padding',
  ]);
});

// ------------------------------------------------------------ Variant labels

test("labels: Badge's four columns at x 16, 108.8, … (16 gaps), the rows to the left, the axes named", () => {
  const { labels, set } = variantLabels(badgeItems, "Tone", 60);
  assert.deepEqual(set, { x: 72, y: 60 });
  const cols = labels.filter((l) => l.kind === "column");
  assert.deepEqual(cols.map((l) => l.text), ["warning", "neutral", "info", "success"]);
  assert.deepEqual(cols.map((l) => round(l.x - set.x)), [16, 108.8, 201.6, 294.4]);
  assert.ok(cols.every((l) => l.y === set.y - LABELS.above - LABELS.line));
  assert.deepEqual(labels.find((l) => l.kind === "columnAxis"), { kind: "columnAxis", text: "Tone", x: 88, y: 0 });
  const rows = labels.filter((l) => l.kind === "row");
  assert.deepEqual(rows.map((l) => l.text), ["warning", "clock", "info", "check"]);
  assert.deepEqual(rows.map((l) => l.y - set.y), [18, 54, 90, 126], "level with each row's top line: top + (20 − 16) / 2");
  assert.deepEqual(labels.find((l) => l.kind === "rowAxis"), { kind: "rowAxis", text: "Icon", x: 0, y: 20 });
});

test("labels: a list (one column) gets row labels only; a single row gets column labels only; one variant gets none", () => {
  const stacked = variantLabels(fundItems, "", 80);
  assert.deepEqual(stacked.labels.map((l) => `${l.kind}:${l.text}`), ["rowAxis:Mode", "row:automated", "row:active", "row:inactive"]);
  assert.deepEqual(stacked.set, { x: 92, y: 24 });
  assert.equal(stacked.labels[1].y, 24 + 16 + (40 - 16) / 2, "a row taller than 40 takes the label 12 down from its top");
  const oneRow = variantLabels(["default", "hover"].map((s) => ({ props: { State: s }, width: 80, extent: 32 })), "State", 0);
  assert.deepEqual(oneRow.labels.map((l) => l.kind), ["columnAxis", "column", "column"]);
  assert.deepEqual(oneRow.set, { x: 0, y: 60 });
  assert.deepEqual(variantLabels([{ props: { Size: "md" }, width: 40, extent: 40 }], "Size", 0), { labels: [], set: { x: 0, y: 0 } });
});

test("labels: a row of two or more properties reads as Figma names the variant", () => {
  const items: LayoutItem[] = ["true", "false"].flatMap((e) => ["primary", "secondary"].flatMap((k) => ["default", "hover"].map((s) => ({ props: { Kind: k, State: s, Expanded: e }, width: 100, extent: 40 }))));
  const { labels } = variantLabels(items, "State", 200);
  assert.deepEqual(labels.filter((l) => l.kind === "row").map((l) => l.text), ["Kind=primary, Expanded=true", "Kind=secondary, Expanded=true", "Kind=primary, Expanded=false", "Kind=secondary, Expanded=false"]);
  assert.equal(labels.find((l) => l.kind === "rowAxis")!.text, "Kind · Expanded");
});

test("labels: the check passes labels inside their spans and off the set, and names the faults", () => {
  const { labels, set } = variantLabels(badgeItems, "Tone", 60);
  const g = variantLayout(badgeItems, "Tone");
  const setBox = { x: set.x, y: set.y, width: g.width, height: g.height };
  const drawn = labels.map((l) => ({ kind: l.kind, text: l.text, x: l.x, y: l.y, width: l.kind === "row" ? 50 : 40, height: 16, span: l.span }));
  assert.deepEqual(labelProblems("Data/Badge", labels, drawn, setBox), []);
  const bad = structuredClone(drawn);
  bad[1].x += 200;
  bad[bad.length - 1].x = set.x + 10;
  bad.splice(2, 1);
  assert.deepEqual(labelProblems("Data/Badge", labels, bad, setBox), [
    "Data/Badge: the variant labels are [columnAxis:Tone, column:warning, column:info, column:success, rowAxis:Icon, row:warning, row:clock, row:info, row:check]; the definitions give [columnAxis:Tone, column:warning, column:neutral, column:info, column:success, rowAxis:Icon, row:warning, row:clock, row:info, row:check]",
    "Data/Badge: the label \"warning\" starts at 288, not at its column's start 88",
    "Data/Badge: the label \"check\" overlaps the set",
    "Data/Badge: the labels \"warning\" and \"info\" overlap",
  ]);
});

// Copper's Figure: five 16 px columns, 32 apart; "toward" (40) would run into "away".
const figureItems: LayoutItem[] = ["none", "gain", "loss", "toward", "away"].flatMap((d) =>
  [["large", 16, 24], ["medium", 14, 20], ["small", 12, 16]].map(([s, w, h]) => ({ props: { Direction: d, Size: s as string }, width: w as number, extent: h as number }))
);

test("labels: crowded column labels alternate over two lines, each at its column's start; labels that fit stay on one", () => {
  const widths = [29, 24, 23, 40, 30];
  const { labels, set } = variantLabels(figureItems, "Direction", 46, 16, 16, widths);
  const cols = labels.filter((l) => l.kind === "column");
  assert.equal(set.y, 16 * 3 + 4 * 2 + 24);
  assert.deepEqual(cols.map((l) => l.x - set.x), [16, 48, 80, 112, 144]);
  const near = set.y - 24 - 16, far = near - 4 - 16;
  assert.deepEqual(cols.map((l) => l.y), [near, far, near, far, near]);
  assert.equal(labels.find((l) => l.kind === "columnAxis")!.y, far - 4 - 16);
  // As drawn at those widths: no two labels overlap, none is over the set, each starts at its column.
  const g = variantLayout(figureItems, "Direction");
  const drawn = labels.map((l) => ({ kind: l.kind, text: l.text, x: l.x, y: l.y, width: l.kind === "column" ? widths[cols.indexOf(l)] : 40, height: 16, span: l.span }));
  assert.deepEqual(labelProblems("Data/Figure", labels, drawn, { x: set.x, y: set.y, width: g.width, height: g.height }), []);
  // On one line (no widths given, as before), "toward" and "away" would overlap: the check names them.
  const one = variantLabels(figureItems, "Direction", 46);
  const oneCols = one.labels.filter((l) => l.kind === "column");
  const oneDrawn = one.labels.map((l) => ({ kind: l.kind, text: l.text, x: l.x, y: l.y, width: l.kind === "column" ? widths[oneCols.indexOf(l)] : 40, height: 16, span: l.span }));
  assert.ok(labelProblems("Data/Figure", one.labels, oneDrawn, { x: one.set.x, y: one.set.y, width: g.width, height: g.height }).includes('Data/Figure: the labels "toward" and "away" overlap'));
  // Badge's labels fit their columns: one line, the approved positions.
  const badge = variantLabels(badgeItems, "Tone", 60, 16, 16, [46, 46, 22, 47]);
  assert.deepEqual(badge, variantLabels(badgeItems, "Tone", 60));
  assert.equal(columnLabelsCrowded([16, 48, 80], [29, 23, 20]), true);
  assert.equal(columnLabelsCrowded([16, 48, 80], [24, 24, 20]), false, "exactly LABELS.clear between them is enough");
  assert.equal(columnLabelsCrowded([16, 108.8, 201.6], [46, 46, 22]), false);
});

// ------------------------------------------------------------ Page groups

const COPPER_PAGES = ["Cover", "Read me", "Foundations", "Controls", "Input", "Data", "Feedback", "Overlay", "Navigation", "Guidelines", "Patterns", "Test"];
const COPPER_GROUPS = [
  { pages: ["Cover", "Read me"] },
  { pages: ["Foundations"] },
  { label: "Components", pages: ["Controls", "Input", "Data", "Feedback", "Overlay", "Navigation"] },
  { label: "Guidance", pages: ["Guidelines", "Patterns"] },
  { pages: ["Test"] },
];

test("page groups: Copper's five groups give the approved order, with dividers and two label pages", () => {
  const { order, labels, problems } = pageOrder(COPPER_GROUPS, COPPER_PAGES);
  assert.deepEqual(problems, []);
  assert.deepEqual(labels, ["❖ COMPONENTS", "❖ GUIDANCE"]);
  assert.deepEqual(order, ["Cover", "Read me", DIVIDER, "Foundations", DIVIDER, "❖ COMPONENTS", "Controls", "Input", "Data", "Feedback", "Overlay", "Navigation", DIVIDER, "❖ GUIDANCE", "Guidelines", "Patterns", DIVIDER, "Test"]);
  assert.equal(labelPageName("Guidance"), "❖ GUIDANCE");
});

test("page groups: a group of one page gets no label; the groups must list figma.pages exactly", () => {
  assert.deepEqual(pageOrder([{ pages: ["A"] }, { label: "Only", pages: ["B"] }], ["A", "B"]), { order: ["A", DIVIDER, "B"], labels: [], problems: [] });
  assert.deepEqual(pageOrder([{ pages: ["B", "A"] }, { label: "X", pages: [] }], ["A", "B"]).problems, [
    'figma.pageGroups: group 2 ("X") has no pages',
    "figma.pageGroups lists [B, A]; it lists figma.pages exactly, in order: [A, B]",
  ]);
  assert.deepEqual(pageOrder([{ label: "Read me", pages: ["Cover", "❖ READ ME"] }], ["Cover", "❖ READ ME"]).problems, ['figma.pageGroups: the label page "❖ READ ME" has a library page\'s name']);
});

test("page groups: the check passes the planned order with empty label pages, and names the faults", () => {
  const { order } = pageOrder(COPPER_GROUPS, COPPER_PAGES);
  assert.deepEqual(pageOrderProblems(order, [...order, "Example"], [{ name: "❖ COMPONENTS", children: 0 }]), []);
  const swapped = [...order];
  [swapped[3], swapped[4]] = [swapped[4], swapped[3]];
  assert.deepEqual(pageOrderProblems(order, swapped, [{ name: "❖ GUIDANCE", children: 2 }]), [
    `the pages start [${swapped.join(", ")}]; figma.pageGroups gives [${order.join(", ")}]`,
    'the label page "❖ GUIDANCE" holds 2 layer(s); a label page is empty',
  ]);
});

// ------------------------------------------------------------ Guidance in sections

test("guidance in sections: no Component usage; the hook's sections in order", () => {
  const hook = ["Color and meaning", "Figures", "Words", "When room runs out"];
  assert.deepEqual(guidelinesSections(hook, "Component usage", "sections"), hook);
  assert.deepEqual(guidelinesSections(hook, "Component usage"), [...hook, "Component usage"]);
  assert.deepEqual(guidelinesSections(hook, undefined), hook);
});

test("guidance in sections: the check passes guidance in its section and links that open it", () => {
  assert.deepEqual(guidanceProblems([{ component: "Data/Fund row", inSection: true, link: { type: "SECTION", name: "Fund row" } }, { component: "Button", inSection: true }]), []);
  assert.deepEqual(guidanceProblems([
    { component: "Data/Fund row", inSection: false, link: null },
    { component: "Data/Badge", inSection: true, link: { type: "FRAME", name: "Component/Data/Badge" } },
  ]), [
    'Data/Fund row: its section "Fund row" holds no guidance (its "Guidance" column is missing or empty)',
    "Data/Fund row: its documentation link opens nothing",
    'Data/Badge: its documentation link opens the FRAME "Component/Data/Badge", not its section "Badge"',
  ]);
});

// ------------------------------------------------------------ Cover

test("cover: Copper's card (448 × 1025) scales to 800 high (0.78), its right edge 96 from the cover's", () => {
  const p = scaledPlacement({ width: 448, height: 1025, rootWidth: 1920, rootHeight: 960, vpad: 80, right: 96 });
  assert.equal(round(p.scale), 0.78);
  assert.equal(p.height, 800);
  assert.equal(round(p.x), 1474.34);
  assert.equal(p.y, 80);
});

test("cover: the title block reaches as far as its widest line, so a tagline running past it is caught", () => {
  // Copper's title block (800 at x 96) with a tagline at its natural width (1023): it reaches 1119, past the callouts'
  // text at 946.34, so calloutPlaces names it; wrapped at 800, it reaches 896 and clears them.
  const p = scaledPlacement({ width: 448, height: 1011, rootWidth: 1920, rootHeight: 960, vpad: 80, right: 96 });
  const long = reachRight({ x: 96, width: 800 }, [{ x: 0, width: 569 }, { x: 0, width: 800 }, { x: 0, width: 1023 }]);
  assert.equal(long, 1119);
  assert.deepEqual(calloutPlaces(p, [100, 300, 500], long).problems.length, 1);
  const wrapped = reachRight({ x: 96, width: 800 }, [{ x: 0, width: 569 }, { x: 0, width: 800 }, { x: 0, width: 800 }]);
  assert.equal(wrapped, 896);
  assert.deepEqual(calloutPlaces(p, [100, 300, 500], wrapped).problems, []);
});

test("cover: the three approved callouts, from the parts' centers; circles 4 apart; the text clear of the title", () => {
  const p = scaledPlacement({ width: 448, height: 1025, rootWidth: 1920, rootHeight: 960, vpad: 80, right: 96 });
  const parts = [[50, 128.5], [178.5, 307], [485.5, 341.5]];
  const centers = parts.map(([y, h]) => (y + h / 2) * p.scale);
  const { circles, lines, texts, problems } = calloutPlaces(p, centers, 96 + 800);
  assert.deepEqual(problems, []);
  assert.deepEqual(circles.map((c) => round(c.y)), [153.17, 323.12, 576.2]);
  assert.ok(circles.every((c) => round(c.x) === 1402.34));
  assert.ok(lines.every((l) => round(l.x) === 1434.34 && l.width === 36));
  assert.ok(texts.every((t) => round(t.x) === 946.34 && t.width === CALLOUT.textWidth));
  // Crowded centers are pushed 4 apart.
  const crowded = calloutPlaces(p, [100, 101, 102], 0);
  crowded.circles.forEach((c, i) => assert.ok(i === 0 || c.y - crowded.circles[i - 1].y === 36));
  // A title wider than the room left is named.
  assert.deepEqual(calloutPlaces(p, centers, 1000).problems, ["the callouts' text starts at 946.34, inside the title block (its right edge 1000)"]);
});

test("cover: the check passes a 1920 × 960 cover with a linked instance and found layers, and names the faults", () => {
  const expected = { width: 1920, height: 960 };
  assert.deepEqual(coverProblems({ width: 1920, height: 960, expected, linked: true, callouts: [{ layer: "Tax summary", found: true }] }), []);
  assert.deepEqual(coverProblems({ width: 1920, height: 900, expected, linked: false, callouts: [{ layer: "Funds slot", found: false }] }), [
    "the cover frame is 1920 × 900; 1920 × 960",
    "the cover's instance isn't linked to its main component",
    'the cover\'s callout "Funds slot" found no such layer in the instance',
  ]);
});

// The roles a switched-on layout draws with: check:plugin names a missing one before a build stops on it.
const ALL_ON = { componentSections: true, guidanceColumn: "cards", annotationLayout: "two-column", variantLabels: true } as const;
const every = (extra: string[] = []) =>
  Object.fromEntries([...new Set(Object.values(LAYOUT_ROLES).flatMap((r) => [...r.tokens, ...r.text, ...(r.either ?? []), ...extra]))].map((r) => [r, `x/${r}`]));

test("layout roles: every role defined passes; a missing one is named with its layout", () => {
  assert.deepEqual(layoutRoleProblems(ALL_ON, every(), true), []);
  const { spaceMd, ...noSpaceMd } = every();
  assert.ok(spaceMd);
  assert.deepEqual(layoutRoleProblems(ALL_ON, noSpaceMd, true), [
    "figma.componentSections draws with roles.spaceMd, which foundry.config.json doesn't define",
    "figma.guidanceColumn draws with roles.spaceMd, which foundry.config.json doesn't define",
  ]);
  // The approved section spacing comes from roles too, so a design system without space3xl is told before a build.
  const { space3xl, ...noSpace3xl } = every();
  assert.ok(space3xl);
  assert.deepEqual(layoutRoleProblems({ componentSections: true }, noSpace3xl, true), ["figma.componentSections draws with roles.space3xl, which foundry.config.json doesn't define"]);
  // Off, nothing is asked for.
  assert.deepEqual(layoutRoleProblems({}, {}, true), []);
});

test("layout roles: text-style roles only with text styles; the cards need card or panel", () => {
  const { textLabel, ...noLabel } = every();
  assert.ok(textLabel);
  assert.deepEqual(layoutRoleProblems({ variantLabels: true }, noLabel, false), []);
  assert.deepEqual(layoutRoleProblems({ variantLabels: true }, noLabel, true), ["figma.variantLabels draws with roles.textLabel (a text style), which foundry.config.json doesn't define"]);
  const { card, panel, ...neither } = every();
  assert.ok(card && panel);
  assert.deepEqual(layoutRoleProblems({ guidanceColumn: "cards" }, { ...neither, panel }, true), []);
  assert.deepEqual(layoutRoleProblems({ guidanceColumn: "cards" }, neither, true), ["figma.guidanceColumn draws with roles.card or, without it, roles.panel; foundry.config.json defines neither"]);
});

test("layout roles: the lists cover every role sections.ts and cards.ts draw with", () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const types = readFileSync(join(here, "../../config/types.ts"), "utf8");
  const block = types.slice(types.indexOf("export interface Roles"));
  const keys = [...block.slice(0, block.indexOf("\n}")).matchAll(/^\s+([A-Za-z0-9]+)\??:/gm)].map((m) => m[1]);
  const named = (file: string) => [...new Set([...readFileSync(join(here, "../library/pages", file), "utf8").matchAll(/"([A-Za-z0-9]+)"/g)].map((m) => m[1]).filter((s) => keys.includes(s)))];
  const listed = (...layouts: (keyof typeof LAYOUT_ROLES)[]) => new Set(layouts.flatMap((l) => [...LAYOUT_ROLES[l].tokens, ...LAYOUT_ROLES[l].text, ...(LAYOUT_ROLES[l].either ?? [])]));
  const sections = listed("componentSections", "variantLabels");
  assert.deepEqual(named("sections.ts").filter((r) => !sections.has(r)), [], "sections.ts names roles that LAYOUT_ROLES doesn't list for componentSections or variantLabels");
  const cards = listed("guidanceColumn");
  assert.deepEqual(named("cards.ts").filter((r) => !cards.has(r)), [], "cards.ts names roles that LAYOUT_ROLES doesn't list for guidanceColumn");
  assert.ok(keys.length > 30, `Roles read from config/types.ts: ${keys.length}`);
});
