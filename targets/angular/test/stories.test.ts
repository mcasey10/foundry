// The Angular story helpers (../stories.ts) on Pewter (synthetic/): the three Storybook settings (Docs extractors off,
// an action per event, forced states one level down), the controls and defaults, and variantsTemplate's grid.

import assert from "node:assert/strict";
import { test } from "node:test";
import { ANGULAR_PREVIEW, FORCED_STATES, angularArgTypes, angularDefaultArgs, angularVariantGrid, variantsTemplate } from "../stories";
import { storybookPreview } from "../../storybook/preview.mjs";
import { COMPONENTS } from "./synthetic/definitions";
import { CONTRACT } from "./synthetic/contract";

const ENTRY = "Fields/Entry box";

test("setting 1: the preview's Docs extractors are off", () => {
  const config = {
    tokens: { prefix: "pw", contrast: { collection: "color" }, collections: [{ group: "color", name: "Color", modes: "$modes", defaultMode: "first" }] },
    css: { groups: { color: { name: "color/{name}", modes: { Light: { root: true, attribute: { name: "data-theme", value: "light" } } } } } },
  };
  const tokens = { color: { $modes: ["Light"], "surface/page": { $value: { Light: "#fff" } } } };
  const { parameters } = storybookPreview({ config, tokens, ...ANGULAR_PREVIEW });
  assert.equal(parameters.docs.extractArgTypes(), null);
  assert.equal(parameters.docs.extractComponentDescription(), null);
});

test("setting 2: every event is an action: outputs, and each model's <name>Change", () => {
  assert.deepEqual(angularArgTypes(COMPONENTS["Actions/Push button"], CONTRACT["Actions/Push button"]).press, { action: "press" });
  assert.deepEqual(angularArgTypes(COMPONENTS[ENTRY], CONTRACT[ENTRY]).valueChange, { action: "valueChange" });
  assert.deepEqual(angularArgTypes(COMPONENTS["Lists/Item row"], CONTRACT["Lists/Item row"]).selectedChange, { action: "selectedChange" });
});

test("setting 3: forced states name the host's first child; focus forces :focus-within there too", () => {
  assert.deepEqual(FORCED_STATES, {
    hover: '[data-state~="hover"] > *',
    active: '[data-state~="pressed"] > *',
    focusVisible: '[data-state~="focus"] > *',
    focusWithin: '[data-state~="focus"] > *',
  });
});

test("controls and defaults: only inputs (notInCode left out), a boolean for each state input", () => {
  const types = angularArgTypes(COMPONENTS[ENTRY], CONTRACT[ENTRY]);
  assert.deepEqual(Object.keys(types), ["size", "disabled", "value", "showHelper", "invalid", "valueChange"]);
  assert.deepEqual(types.invalid, { control: "boolean", table: { type: { summary: "boolean" } } });
  assert.deepEqual(angularDefaultArgs(COMPONENTS[ENTRY], CONTRACT[ENTRY]), { size: "md", value: "Entry", showHelper: true });
  assert.deepEqual(Object.keys(angularArgTypes(COMPONENTS["Actions/Push button"], CONTRACT["Actions/Push button"], { icons: ["dot", "ring"] })), [
    "kind", "size", "disabled", "label", "showIcon", "icon", "press",
  ]);
});

test("variantsTemplate: one column per State, one row per combination, inputs bound from props, data-state as an attribute", () => {
  const grid = angularVariantGrid(COMPONENTS[ENTRY], CONTRACT[ENTRY]);
  const { template, props } = variantsTemplate({
    grid,
    selector: "pw-entry-box",
    inputs: ({ content, ...rest }) => ({ ...rest, value: content === "placeholder" ? "" : "Entry" }),
    className: "pw-variants",
    captionClass: "pw-text-caption",
  });
  const lines = template.split("\n");
  assert.equal(lines[0], '<table class="pw-variants">');
  assert.equal(
    lines[1],
    '<thead><tr><td></td>' + ["default", "focus", "error", "error-focus", "disabled"].map((s) => `<th scope="col" class="pw-text-caption">${s}</th>`).join("") + "</tr></thead>"
  );
  assert.equal(lines.length, 2 + 1 + 4 + 2, "4 rows: md · value, md · placeholder, sm · value, sm · placeholder");
  assert.ok(lines[3].startsWith('<tr><th scope="row" class="pw-text-caption">md · value</th><td><pw-entry-box [size]="variants[0].size" [value]="variants[0].value"></pw-entry-box></td>'));
  assert.ok(lines[3].includes('<pw-entry-box [size]="variants[1].size" [value]="variants[1].value" data-state="focus">'));
  assert.ok(lines[3].includes('<pw-entry-box [size]="variants[3].size" [invalid]="variants[3].invalid" [value]="variants[3].value" data-state="focus">'), "error-focus: invalid and forced focus");
  assert.ok(lines[3].includes('[disabled]="variants[4].disabled"'));
  assert.equal(props.variants.length, 20);
  assert.deepEqual(props.variants[5], { size: "md", value: "" });
  assert.deepEqual(props.variants[3], { size: "md", invalid: true, value: "Entry" });
});

test("variantsTemplate: no row headings for one row; headings escaped for Angular's template syntax", () => {
  const { template } = variantsTemplate({
    grid: { columns: ["a{b}", "c@d"], labelled: false, rows: [{ label: "", cells: [{ column: "a{b}", props: { tone: "x" } }, { column: "c@d", props: { "data-state": "hover" } }] }] },
    selector: "pw-hint-card",
  });
  assert.equal(
    template,
    '<table>\n<thead><tr><th scope="col">a&#123;b&#125;</th><th scope="col">c&#64;d</th></tr></thead>\n<tbody>\n' +
      '<tr><td><pw-hint-card [tone]="variants[0].tone"></pw-hint-card></td><td><pw-hint-card data-state="hover"></pw-hint-card></td></tr>\n</tbody>\n</table>'
  );
});
