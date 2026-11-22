// Angular parity (../parity.ts, ../check-parity.ts): reading a component's declarations, each parity rule on its own,
// and `foundry check:parity` on Pewter (synthetic/), which passes as written and fails with one line for each broken
// copy.

import assert from "node:assert/strict";
import { test } from "node:test";
import { contentSlots, parityProblems, readSource } from "../parity";
import { COMPONENTS } from "./synthetic/definitions";
import { CONTRACT } from "./synthetic/contract";
import { pewter, pewterFiles } from "./synthetic/design-system";

const files = pewterFiles();
const BUTTON = "Actions/Push button";
const buttonSource = files["angular/src/push-button/push-button.ts"];
const buttonTemplate = files["angular/src/push-button/push-button.html"];
const entry = { component: "PushButton", source: "src/push-button/push-button.ts" };
/** The problems of the push button with its source changed by `edit`. */
const button = (edit: (text: string) => string = (t) => t, template = buttonTemplate, more: Partial<typeof entry & { nativeInputs: string[] }> = {}) =>
  parityProblems(BUTTON, COMPONENTS[BUTTON], { ...entry, ...more }, CONTRACT[BUTTON], "pw", readSource(edit(buttonSource)), template);

test("readSource: signal inputs, models and outputs, with their types, aliases and required forms; comments skipped", () => {
  const read = readSource(buttonSource);
  assert.deepEqual(read.declarations.map((d) => `${d.kind} ${d.name}`), [
    "input kind", "input size", "input label", "input showIcon", "input icon", "input disabled", "input type", "output press",
  ]);
  assert.equal(read.declarations[0].type, 'VariantValue<"Actions/Push button", "Kind">');
  assert.equal(read.declarations[5].args, "false, { transform: booleanAttribute }");
  assert.deepEqual(read.classes, ["PushButton"]);
  assert.equal(read.selector, "pw-push-button");
  assert.equal(read.templateUrl, "./push-button.html");
  const card = readSource(files["angular/src/hint-card/hint-card.ts"]);
  assert.deepEqual(card.declarations.map((d) => [d.name, d.required]), [["tone", true], ["anchor", false]]);
  assert.equal(readSource('x = input<string>("a", { alias: "shown" });').declarations[0].name, "shown", "an alias is the public name");
  assert.equal(readSource("readonly f = input<(a: number) => string>(() => \"\");").declarations[0].type, "(a: number) => string", "an arrow in a type");
  assert.equal(card.template, "<aside><ng-content /></aside>");
  assert.deepEqual(readSource('class A { @Input() a = 1; @Output() b = 2; }').decorators, ["Input", "Output"]);
});

test("contentSlots: the default and named <ng-content>, comments skipped", () => {
  assert.deepEqual(contentSlots('<ng-content></ng-content><!-- <ng-content select="[x]"> --><ng-content select="[trailing-action]"/>'), ["", "[trailing-action]"]);
});

test("a component that follows its definition and contract has no problems", () => {
  assert.deepEqual(button(), []);
});

test("parity: a missing input, model or output", () => {
  assert.deepEqual(button((t) => t.replace(/  readonly label = input\("Push"\);\n/, "")), ["Actions/Push button: missing input label"]);
  assert.deepEqual(button((t) => t.replace(/  readonly press = output<void>\(\);\n/, "")), ["Actions/Push button: missing output press"]);
});

test("parity: a variant input must be typed VariantValue<\"Name\", \"Axis\">", () => {
  assert.deepEqual(button((t) => t.replace('input<VariantValue<"Actions/Push button", "Kind">>', "input<string>")), [
    'Actions/Push button: src/push-button/push-button.ts must type kind as VariantValue<"Actions/Push button", "Kind">',
  ]);
  assert.deepEqual(button((t) => t.replace('"Actions/Push button", "Kind"', '"Actions/Push button", "Size"')), [
    'Actions/Push button: src/push-button/push-button.ts must type kind as VariantValue<"Actions/Push button", "Kind">',
  ]);
});

test("parity: no state input (one line)", () => {
  assert.deepEqual(button((t) => t.replace("  readonly press", '  readonly state = input("default");\n  readonly press')), [
    "Actions/Push button: code has no state input; states come from CSS and state inputs",
  ]);
});

test("parity: disabled uses booleanAttribute", () => {
  assert.deepEqual(button((t) => t.replace("input(false, { transform: booleanAttribute })", "input(false)")), [
    "Actions/Push button: disabled must be declared with transform: booleanAttribute",
  ]);
});

test("parity: the right form: input, model, output", () => {
  assert.deepEqual(button((t) => t.replace("press = output<void>()", "press = input<void>()")), [
    "Actions/Push button: press is declared with input(), but must be output()",
  ]);
  const entryBox = (edit: (t: string) => string) =>
    parityProblems("Fields/Entry box", COMPONENTS["Fields/Entry box"], { component: "EntryBox", source: "src/entry-box/entry-box.ts", nativeInputs: ["name"] }, CONTRACT["Fields/Entry box"], "pw", readSource(edit(files["angular/src/entry-box/entry-box.ts"])), undefined);
  assert.deepEqual(entryBox((t) => t), []);
  assert.deepEqual(entryBox((t) => t.replace('value = model("Entry")', 'value = input("Entry")')), [
    "Fields/Entry box: value is declared with input(), but must be model() (the contract pairs it with the event valueChange)",
  ]);
  assert.deepEqual(entryBox((t) => t.replace('value = model("Entry")', 'value = input("Entry");\n  readonly valueChange = output<string>()')), [
    "Fields/Entry box: value is declared with input(), but must be model() (the contract pairs it with the event valueChange)",
    "Fields/Entry box: output valueChange isn't in the definition (add it there, or to the contract's members with a note)",
  ]);
});

test("parity: nothing beyond the definition and contract, except nativeInputs", () => {
  assert.deepEqual(button((t) => t.replace("  readonly press", "  readonly tooltip = input(\"\");\n  readonly press")), [
    "Actions/Push button: input tooltip isn't in the definition (add it there, or to the contract's members with a note, or to nativeInputs in the coded table if it passes a native attribute)",
  ]);
  assert.deepEqual(button((t) => t.replace("  readonly press", "  readonly tooltip = input(\"\");\n  readonly press"), buttonTemplate, { nativeInputs: ["tooltip"] }), []);
  assert.deepEqual(button((t) => t, buttonTemplate, { nativeInputs: ["label", "name"] }), [
    "Actions/Push button: nativeInputs lists label, which the definition or contract already gives",
    "Actions/Push button: nativeInputs lists name, but src/push-button/push-button.ts declares no input name",
  ]);
});

test("parity: the class, the selector, and no @Input / @Output decorators", () => {
  assert.deepEqual(button((t) => t.replace("export class PushButton", "export class Button")), [
    "Actions/Push button: src/push-button/push-button.ts doesn't export the class PushButton",
  ]);
  assert.deepEqual(button((t) => t.replace('selector: "pw-push-button"', 'selector: "pw-button"')), [
    'Actions/Push button: src/push-button/push-button.ts has the selector "pw-button", not "pw-push-button"',
  ]);
  assert.deepEqual(button((t) => t.replace("  readonly press = output<void>();", "  @Output() press = new EventEmitter<void>();")), [
    "Actions/Push button: src/push-button/push-button.ts uses @Output(); declare members with input(), model() and output(), which this check reads",
    "Actions/Push button: missing output press",
  ]);
});

test("parity: slots are <ng-content> in the template", () => {
  const row = (template: string | undefined) =>
    parityProblems("Lists/Item row", COMPONENTS["Lists/Item row"], { component: "ItemRow", source: "src/item-row/item-row.ts" }, CONTRACT["Lists/Item row"], "pw", readSource(files["angular/src/item-row/item-row.ts"]), template);
  assert.deepEqual(row(files["angular/src/item-row/item-row.html"]), []);
  assert.deepEqual(row("<div><ng-content></ng-content></div>"), ['Lists/Item row: its template has no <ng-content select="[trailing-action]"> for the slot trailingAction']);
  assert.deepEqual(row('<div><ng-content select="[trailing-action]" /></div>'), ["Lists/Item row: its template has no <ng-content> for the default slot"]);
  assert.deepEqual(row(undefined), [
    "Lists/Item row: src/item-row/item-row.ts has no template to hold its <ng-content>",
    'Lists/Item row: src/item-row/item-row.ts has no template to hold its <ng-content select="[trailing-action]">',
  ]);
});

test("parity: a member declared twice", () => {
  assert.deepEqual(button((t) => t.replace("  readonly press", '  readonly label2 = input("x", { alias: "label" });\n  readonly press')), [
    "Actions/Push button: src/push-button/push-button.ts declares label twice",
  ]);
});

test("check:parity on Pewter: 4 of 4 coded, 0 problems, exit 0", () => {
  const ds = pewter();
  try {
    const result = ds.run("check:parity");
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "4 of 4 components coded and compared with their definitions — 0 problem(s).\n");
    assert.equal(result.status, 0);
  } finally {
    ds.remove();
  }
});

test("check:parity on broken copies: one line each, exit 1", () => {
  const source = "angular/src/push-button/push-button.ts";
  const cases: [string, Record<string, string | null>, string][] = [
    ["a missing input", { [source]: buttonSource.replace(/  readonly label = input\("Push"\);\n/, "") }, "  ✗ Actions/Push button: missing input label\n"],
    ["an untyped variant", { [source]: buttonSource.replace('input<VariantValue<"Actions/Push button", "Size">>', "input<string>") }, '  ✗ Actions/Push button: src/push-button/push-button.ts must type size as VariantValue<"Actions/Push button", "Size">\n'],
    ["a state input", { [source]: buttonSource.replace("  readonly press", '  readonly state = input("default");\n  readonly press') }, "  ✗ Actions/Push button: code has no state input; states come from CSS and state inputs\n"],
    ["an uncoded component", { "angular/src/coded.ts": files["angular/src/coded.ts"].replace(/  "Overlays\/Hint card".*\n/, "") }, "  ✗ Overlays/Hint card: defined, but not coded (add it to src/coded.ts when it is built)\n"],
    ["a missing template", { "angular/src/item-row/item-row.html": null }, "  ✗ Lists/Item row: its templateUrl ./item-row.html doesn't exist\n"],
  ];
  for (const [what, changes, line] of cases) {
    const ds = pewter(changes);
    try {
      const result = ds.run("check:parity");
      if (what === "a missing template") {
        assert.ok(result.stderr.startsWith(line), what);
      } else assert.equal(result.stderr, line, what);
      assert.equal(result.status, 1, what);
    } finally {
      ds.remove();
    }
  }
});
