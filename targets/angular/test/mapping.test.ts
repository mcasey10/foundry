// The Angular mapping (../mapping.ts), rule by rule, on Pewter (synthetic/): names, State, properties, the contract's
// members, two-way pairs, slots, the selector, class and file names, the events a story declares, and the state
// inputs' story props.

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  angularEvents,
  angularMembers,
  classNameFor,
  fileNameFor,
  inputName,
  kebab,
  selectorFor,
  slotSelect,
  stateInputProps,
  type AngularMember,
} from "../mapping";
import { COMPONENTS } from "./synthetic/definitions";
import { CONTRACT } from "./synthetic/contract";

const members = (name: string) => angularMembers(COMPONENTS[name], CONTRACT[name]);
const summary = (list: AngularMember[]) => list.map((m) => `${m.kind} ${m.name}`);
const find = (name: string, member: string) => members(name).find((m) => m.name === member);

test("rule 1: a property's name becomes a camelCase input; values keep their strings", () => {
  assert.equal(inputName("Show icon"), "showIcon");
  assert.equal(inputName("Label"), "label");
  assert.equal(inputName("  Show   helper text "), "showHelperText");
  assert.deepEqual(find("Actions/Push button", "showIcon"), { name: "showIcon", kind: "input", from: "property", propertyType: "BOOLEAN" });
});

test("rule 2: every variant property except State is an input typed by its axis", () => {
  assert.deepEqual(find("Actions/Push button", "kind"), { name: "kind", kind: "input", from: "variant", axis: "Kind" });
  assert.deepEqual(find("Actions/Push button", "size"), { name: "size", kind: "input", from: "variant", axis: "Size" });
  assert.equal(find("Actions/Push button", "state"), undefined, "no state input");
  assert.equal(find("Overlays/Hint card", "tone")?.axis, "Tone", "a component with no State");
});

test("rule 3: hover, pressed and focus are CSS, never inputs", () => {
  const names = members("Actions/Push button").map((m) => m.name);
  for (const part of ["hover", "pressed", "focus", "default"]) assert.ok(!names.includes(part), part);
});

test("rule 4: disabled is the input `disabled`, with booleanAttribute, after the state inputs", () => {
  assert.deepEqual(find("Actions/Push button", "disabled"), { name: "disabled", kind: "input", from: "state", booleanAttribute: true });
  const entry = summary(members("Fields/Entry box"));
  assert.ok(entry.indexOf("input invalid") < entry.indexOf("input disabled"), "disabled comes after the listed state inputs");
});

test("rule 5: other State parts are the inputs stateInputs names, from combined values too (error-focus)", () => {
  assert.deepEqual(find("Fields/Entry box", "invalid"), { name: "invalid", kind: "input", from: "state" });
  assert.equal(members("Fields/Entry box").filter((m) => m.name === "invalid").length, 1, "error and error-focus give one input");
});

test("rule 6: stateInputs may list disabled, only to place it earlier", () => {
  assert.deepEqual(summary(members("Lists/Item row")), ["content default", "input disabled", "model selected", "content trailingAction"]);
  assert.equal(find("Lists/Item row", "disabled")?.booleanAttribute, true);
});

test("rule 7: text, boolean and instance-swap properties are inputs", () => {
  assert.equal(find("Actions/Push button", "label")?.propertyType, "TEXT");
  assert.equal(find("Actions/Push button", "showIcon")?.propertyType, "BOOLEAN");
  assert.equal(find("Actions/Push button", "icon")?.propertyType, "INSTANCE_SWAP");
});

test("rule 8: a slot property is the default <ng-content>", () => {
  assert.deepEqual(find("Lists/Item row", "default"), { name: "default", kind: "content", from: "property", propertyType: "SLOT" });
});

test("rule 9: notInCode axes and properties have no member", () => {
  assert.equal(find("Fields/Entry box", "content"), undefined);
  assert.deepEqual(members("Fields/Entry box").map((m) => m.name), ["size", "value", "showHelper", "invalid", "disabled"]);
});

test("rule 10: a contract input is input(); an event is output() under its own name", () => {
  assert.deepEqual(find("Actions/Push button", "type"), { name: "type", kind: "input", from: "contract" });
  assert.deepEqual(find("Actions/Push button", "press"), { name: "press", kind: "output", from: "contract" });
  assert.equal(find("Actions/Push button", "onPress"), undefined, "not onPress");
});

test("rule 11: an input x with the event xChange is one model(), where the input stands, and no output", () => {
  assert.deepEqual(find("Fields/Entry box", "value"), { name: "value", kind: "model", from: "property", propertyType: "TEXT" });
  assert.equal(find("Fields/Entry box", "valueChange"), undefined);
  assert.deepEqual(find("Lists/Item row", "selected"), { name: "selected", kind: "model", from: "state" }, "a state input can be a model");
});

test("rule 12: the default slot member is <ng-content>; a named slot is <ng-content select> in kebab case", () => {
  assert.deepEqual(find("Overlays/Hint card", "default"), { name: "default", kind: "content", from: "contract" });
  assert.deepEqual(find("Lists/Item row", "trailingAction"), { name: "trailingAction", kind: "content", from: "contract", select: "[trailing-action]" });
  assert.equal(slotSelect("empty"), "[empty]");
  assert.equal(slotSelect("emptyState"), "[empty-state]");
});

test("rule 13: the order is variants, properties, state inputs, then the contract's members in its order", () => {
  assert.deepEqual(summary(members("Actions/Push button")), [
    "input kind", "input size", "input label", "input showIcon", "input icon", "input disabled", "output press", "input type",
  ]);
  assert.deepEqual(summary(members("Overlays/Hint card")), ["input tone", "input anchor", "content default"]);
});

test("rule 14: the selector is <prefix>-<kebab leaf>; the class is the leaf in PascalCase; files the kebab leaf", () => {
  assert.equal(selectorFor("cu", "Controls/Button"), "cu-button");
  assert.equal(selectorFor("cu", "Input/Text field"), "cu-text-field");
  assert.equal(selectorFor("pw", "Actions/Push button"), "pw-push-button");
  assert.equal(selectorFor("pw", "Badge"), "pw-badge", "a name with no folder");
  assert.equal(classNameFor("Input/Text field"), "TextField");
  assert.equal(classNameFor("Controls/Button"), "Button");
  assert.equal(fileNameFor("Input/Text field"), "text-field");
  assert.equal(kebab("Show  helperText"), "show-helper-text");
});

test("rule 15: the events a story declares an action: each output, and each model's <name>Change", () => {
  assert.deepEqual(angularEvents(COMPONENTS["Actions/Push button"], CONTRACT["Actions/Push button"]), ["press"]);
  assert.deepEqual(angularEvents(COMPONENTS["Fields/Entry box"], CONTRACT["Fields/Entry box"]), ["valueChange"]);
  assert.deepEqual(angularEvents(COMPONENTS["Lists/Item row"], CONTRACT["Lists/Item row"]), ["selectedChange"]);
  assert.deepEqual(angularEvents(COMPONENTS["Overlays/Hint card"], CONTRACT["Overlays/Hint card"]), []);
});

test("rule 16: the state inputs as story props (error → { invalid: true })", () => {
  assert.deepEqual(stateInputProps(CONTRACT["Fields/Entry box"]), { error: { invalid: true } });
  assert.deepEqual(stateInputProps(undefined), {});
});

test("a component with no contract takes only what its definition gives", () => {
  assert.deepEqual(summary(angularMembers(COMPONENTS["Actions/Push button"])), [
    "input kind", "input size", "input label", "input showIcon", "input icon", "input disabled",
  ]);
});
