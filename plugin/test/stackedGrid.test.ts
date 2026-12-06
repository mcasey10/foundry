// The stacked "All variants" grid (../../targets/storybook/stories.ts, stackedGrid), re-exported by the React and
// Angular story modules: the same variants and props as variantGrid's, one per row, under one heading. The expected
// rows are the ones Copper's own helper (angular/src/stories/stacked.ts, which this replaces) gives for the same
// grids, recorded when this helper was written: the Fund row (one variant property, so one unlabelled row) and the
// Dialog (two). Pure.

import assert from "node:assert/strict";
import { test } from "node:test";
import { stackedGrid, variantGrid } from "../../targets/storybook/stories";
import { stackedGrid as angularStackedGrid } from "../../targets/angular/stories";
import { stackedGrid as reactStackedGrid } from "../../targets/react/stories";
import type { ComponentDef } from "../../format/components";

const def = (variants: Record<string, string[]>) => ({ variants, properties: [] }) as unknown as ComponentDef;

test("a grid with one row (one variant property): each column's value heads its row", () => {
  const grid = stackedGrid(variantGrid(def({ Mode: ["automated", "active", "inactive"] })), "Fund row");
  assert.deepEqual(grid, {
    columns: ["Fund row"],
    labelled: true,
    rows: [
      { label: "automated", cells: [{ column: "Fund row", props: { mode: "automated" } }] },
      { label: "active", cells: [{ column: "Fund row", props: { mode: "active" } }] },
      { label: "inactive", cells: [{ column: "Fund row", props: { mode: "inactive" } }] },
    ],
  });
});

test("a labelled grid: row by row, then column by column, each headed by the row's and the column's values", () => {
  const grid = stackedGrid(variantGrid(def({ Size: ["sm", "md", "lg"], Tone: ["default", "warning"] })), "Dialog");
  assert.deepEqual(grid.columns, ["Dialog"]);
  assert.deepEqual(
    grid.rows.map((r) => [r.label, r.cells[0].props]),
    [
      ["default · sm", { tone: "default", size: "sm" }],
      ["default · md", { tone: "default", size: "md" }],
      ["default · lg", { tone: "default", size: "lg" }],
      ["warning · sm", { tone: "warning", size: "sm" }],
      ["warning · md", { tone: "warning", size: "md" }],
      ["warning · lg", { tone: "warning", size: "lg" }],
    ]
  );
});

test("State columns: every variant kept with its state props (disabled, data-state), none added or lost", () => {
  const flat = variantGrid(def({ Kind: ["primary", "secondary"], State: ["default", "hover", "disabled"] }));
  const grid = stackedGrid(flat, "State");
  assert.equal(grid.rows.length, 6);
  assert.ok(grid.rows.every((r) => r.cells.length === 1 && r.cells[0].column === "State"));
  assert.deepEqual(grid.rows.map((r) => r.cells[0].props), flat.rows.flatMap((r) => r.cells.map((c) => c.props)));
  assert.deepEqual(grid.rows[1], { label: "primary · hover", cells: [{ column: "State", props: { kind: "primary", "data-state": "hover" } }] });
  assert.deepEqual(grid.rows[5].cells[0].props, { kind: "secondary", disabled: true });
});

test("the React and Angular story modules export the same helper", () => {
  assert.equal(angularStackedGrid, stackedGrid);
  assert.equal(reactStackedGrid, stackedGrid);
});
