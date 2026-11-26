// The contract's host element (format/contract.ts, `host`) in the Angular target: a component that must be a native
// <tr> or <table> gets the selector tr[pw-ledger-row] (mapping.ts); check:parity wants that selector (parity.ts);
// angular:stub writes it, with a template that starts with what the element may hold (stub.ts); and the "All
// variants" grid and the stub's Default story put each row inside a table and a body (stories.ts, hostTemplate). React
// ignores the field. Three components are added to a copy of Pewter (synthetic/) for this: a row with a tr host, a row
// group with a tbody host and a table with a table host.

import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { ComponentDef } from "../../../format/components";
import type { ComponentContract } from "../../../format/contract";
import { hostContent, hostParents, selectorFor, selectorParts } from "../mapping";
import { contractProblems, parityProblems, readSource } from "../parity";
import { angularVariantGrid, hostTemplate, variantsTemplate } from "../stories";
import { codedComponent, reactProps } from "../../react/mapping";
import { pewter } from "./synthetic/design-system";

const here = dirname(fileURLToPath(import.meta.url));
const ROW = "Tables/Ledger row";
const TABLE = "Tables/Ledger table";
const GROUP = "Tables/Ledger group";
const DEFS: Record<string, ComponentDef> = {
  [ROW]: { variants: { State: ["default", "hover", "selected"] }, properties: [{ name: "Label", type: "TEXT", default: "Row" }] },
  [TABLE]: { variants: { Size: ["md", "sm"] }, properties: [{ name: "Rows", type: "SLOT" }] },
  [GROUP]: { variants: { Size: ["md", "sm"] }, properties: [{ name: "Label", type: "TEXT", default: "Group" }] },
};
const CONTRACTS: Record<string, ComponentContract> = {
  [ROW]: { host: "tr", stateInputs: { selected: "selected" } },
  [TABLE]: { host: "table" },
  [GROUP]: { host: "tbody" },
};

/** Pewter's definitions and contract files with the three host components added. */
function withHosts(): Record<string, string> {
  const definitions = readFileSync(join(here, "synthetic/definitions.ts"), "utf8").replace(
    "} as const satisfies Record<string, ComponentDef>;",
    `  ${JSON.stringify(ROW)}: { variants: { State: ["default", "hover", "selected"] }, properties: [{ name: "Label", type: "TEXT", default: "Row" }] },
  ${JSON.stringify(TABLE)}: { variants: { Size: ["md", "sm"] }, properties: [{ name: "Rows", type: "SLOT" }] },
  ${JSON.stringify(GROUP)}: { variants: { Size: ["md", "sm"] }, properties: [{ name: "Label", type: "TEXT", default: "Group" }] },
} as const satisfies Record<string, ComponentDef>;`
  );
  const contract = readFileSync(join(here, "synthetic/contract.ts"), "utf8").replace(
    /\n};\n$/,
    `\n  ${JSON.stringify(ROW)}: { host: "tr", stateInputs: { selected: "selected" } },\n  ${JSON.stringify(TABLE)}: { host: "table" },\n  ${JSON.stringify(GROUP)}: { host: "tbody" },\n};\n`
  );
  assert.notEqual(definitions, readFileSync(join(here, "synthetic/definitions.ts"), "utf8"));
  assert.notEqual(contract, readFileSync(join(here, "synthetic/contract.ts"), "utf8"));
  return { "definitions/components.ts": definitions, "definitions/contract.ts": contract };
}

test("the selector: the name as an attribute on the host element; without a host, the element name as before", () => {
  assert.equal(selectorFor("pw", ROW, "tr"), "tr[pw-ledger-row]");
  assert.equal(selectorFor("pw", TABLE, "table"), "table[pw-ledger-table]");
  assert.equal(selectorFor("pw", ROW), "pw-ledger-row");
  assert.equal(selectorFor("pw", ROW, undefined), "pw-ledger-row");
  assert.deepEqual(selectorParts("tr[pw-ledger-row]"), { host: "tr", name: "pw-ledger-row" });
  assert.deepEqual(selectorParts("pw-ledger-row"), { name: "pw-ledger-row" });
});

test("what a host needs around it, and what its template starts with", () => {
  assert.deepEqual(hostParents("tr"), ["table", "tbody"]);
  assert.deepEqual(hostParents("table"), []);
  assert.deepEqual(hostParents("li"), ["ul"]);
  assert.deepEqual(hostParents(undefined), []);
  assert.deepEqual(hostContent("tr"), ["td"]);
  assert.deepEqual(hostContent("table"), ["tbody", "tr", "td"]);
  assert.deepEqual(hostContent(undefined), ["div"]);
});

test("hostTemplate: one element inside what its host needs; alone without a host or for a table", () => {
  assert.equal(hostTemplate("tr[pw-ledger-row]", '[label]="label"'), '<table><tbody><tr pw-ledger-row [label]="label"></tr></tbody></table>');
  assert.equal(hostTemplate("tbody[pw-ledger-group]", '[size]="size"'), '<table><tbody pw-ledger-group [size]="size"></tbody></table>');
  assert.equal(hostTemplate("td[pw-ledger-cell]"), "<table><tbody><tr><td pw-ledger-cell></td></tr></tbody></table>");
  assert.equal(hostTemplate("li[pw-ledger-item]"), "<ul><li pw-ledger-item></li></ul>");
  assert.equal(hostTemplate("table[pw-ledger-table]", '[size]="size"'), '<table pw-ledger-table [size]="size"></table>');
  assert.equal(hostTemplate("pw-ledger-row", '[label]="label"'), '<pw-ledger-row [label]="label"></pw-ledger-row>');
  assert.equal(hostTemplate("pw-ledger-row"), "<pw-ledger-row></pw-ledger-row>");
});

test("the contract: host must be an element name (one line)", () => {
  assert.deepEqual(contractProblems(ROW, DEFS[ROW], CONTRACTS[ROW]), []);
  assert.deepEqual(contractProblems(ROW, DEFS[ROW], { ...CONTRACTS[ROW], host: "Table Row" }), [`${ROW}: host "Table Row" isn't an element name ("tr", "table")`]);
});

test("parity: a host component's selector is tr[…]; the element selector is one line", () => {
  const source = (selector: string) => `import { Component, input } from "@angular/core";
@Component({ selector: "${selector}", template: "<td>{{ label() }}</td>" })
export class LedgerRow {
  readonly label = input("Row");
  readonly selected = input(false);
}
`;
  const entry = { component: "LedgerRow", source: "src/ledger-row/ledger-row.ts" };
  const problems = (selector: string) =>
    parityProblems(ROW, DEFS[ROW], entry, CONTRACTS[ROW], "pw", readSource(source(selector)), "<td>{{ label() }}</td>");
  assert.deepEqual(problems("tr[pw-ledger-row]"), []);
  assert.deepEqual(problems("pw-ledger-row"), [`${ROW}: src/ledger-row/ledger-row.ts has the selector "pw-ledger-row", not "tr[pw-ledger-row]"`]);
});

test("variantsTemplate: a tr host's cell wraps it in <table><tbody>; a tbody host's in <table>; a table host sits in its cell as it is", () => {
  const row = variantsTemplate({ grid: angularVariantGrid(DEFS[ROW], CONTRACTS[ROW]), selector: "tr[pw-ledger-row]" });
  const rowLines = row.template.split("\n");
  assert.equal(rowLines[0], "<table>");
  assert.equal(
    rowLines[3],
    "<tr><td><table><tbody><tr pw-ledger-row></tr></tbody></table></td>" +
      '<td><table><tbody><tr pw-ledger-row data-state="hover"></tr></tbody></table></td>' +
      '<td><table><tbody><tr pw-ledger-row [selected]="variants[2].selected"></tr></tbody></table></td></tr>'
  );
  assert.deepEqual(row.props.variants[2], { selected: true });
  const table = variantsTemplate({ grid: angularVariantGrid(DEFS[TABLE], CONTRACTS[TABLE]), selector: "table[pw-ledger-table]" });
  assert.ok(table.template.includes('<td><table pw-ledger-table [size]="variants[0].size"></table></td>'), table.template);
  assert.ok(table.template.includes('<td><table pw-ledger-table [size]="variants[1].size"></table></td>'), table.template);
  const group = variantsTemplate({ grid: angularVariantGrid(DEFS[GROUP], CONTRACTS[GROUP]), selector: "tbody[pw-ledger-group]" });
  assert.ok(group.template.includes('<td><table><tbody pw-ledger-group [size]="variants[0].size"></tbody></table></td>'), group.template);
  assert.ok(group.template.includes('<td><table><tbody pw-ledger-group [size]="variants[1].size"></tbody></table></td>'), group.template);
  // Without a host, a cell is unchanged: the element, alone in its cell.
  const plain = variantsTemplate({ grid: angularVariantGrid(DEFS[ROW], {}), selector: "pw-ledger-row" });
  assert.ok(plain.template.includes("<td><pw-ledger-row></pw-ledger-row></td>"), plain.template);
});

test("angular:stub with a host: the selector, a template that starts with a cell or a body, no display on the host", () => {
  const ds = pewter(withHosts());
  try {
    for (const [name, file, selector] of [
      [ROW, "ledger-row", "tr[pw-ledger-row]"],
      [TABLE, "ledger-table", "table[pw-ledger-table]"],
      [GROUP, "ledger-group", "tbody[pw-ledger-group]"],
    ]) {
      const result = ds.run("angular:stub", name);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, new RegExp(`4 files written for [A-Za-z]+ \\(${selector.replace(/[[\]]/g, "\\$&")}\\)\\.`));
    }
    const read = (path: string) => readFileSync(join(ds.dir, "angular/src", path), "utf8");
    assert.match(read("ledger-row/ledger-row.ts"), /selector: "tr\[pw-ledger-row\]"/);
    assert.equal(read("ledger-row/ledger-row.html"), '<td class="pw-ledger-row"><span>{{ label() }}</span></td>\n');
    assert.equal(read("ledger-row/ledger-row.css"), "/* The host is a native <tr>: it keeps its own display. */\n\n.pw-ledger-row {\n}\n");
    assert.match(read("ledger-row/ledger-row.stories.ts"), /selector: "tr\[pw-ledger-row\]",/);
    assert.match(read("ledger-table/ledger-table.ts"), /selector: "table\[pw-ledger-table\]"/);
    assert.equal(read("ledger-table/ledger-table.html"), '<tbody class="pw-ledger-table"><tr><td><ng-content /></td></tr></tbody>\n');
    assert.match(read("ledger-table/ledger-table.stories.ts"), /selector: "table\[pw-ledger-table\]",/);
    assert.equal(read("ledger-group/ledger-group.html"), '<tr class="pw-ledger-group"><td><span>{{ label() }}</span></td></tr>\n');
  } finally {
    ds.remove();
  }
});

test("angular:stub's Default story: a tr or tbody host renders inside its table; a table host as without a host", () => {
  const ds = pewter(withHosts());
  try {
    for (const name of [ROW, TABLE, GROUP]) assert.equal(ds.run("angular:stub", name).status, 0);
    const read = (path: string) => readFileSync(join(ds.dir, "angular/src", path), "utf8");
    const row = read("ledger-row/ledger-row.stories.ts");
    assert.match(row, /^import \{ argsToTemplate, moduleMetadata, type Meta, type StoryObj \} from "@storybook\/angular";$/m);
    assert.match(row, /^  docsText,\n  hostTemplate,\n  variantsTemplate,\n\} from "@mcasey10\/foundry\/targets\/angular\/stories";$/m);
    assert.ok(
      row.includes(`/** A <tr> means what it means only inside a <table> and a <tbody>: the story renders it there, as "All variants" does. */
export const Default: Story = {
  render: (args) => ({ props: args, template: hostTemplate("tr[pw-ledger-row]", argsToTemplate(args)) }),
};
`),
      row
    );
    const group = read("ledger-group/ledger-group.stories.ts");
    assert.ok(
      group.includes(`/** A <tbody> means what it means only inside a <table>: the story renders it there, as "All variants" does. */
export const Default: Story = {
  render: (args) => ({ props: args, template: hostTemplate("tbody[pw-ledger-group]", argsToTemplate(args)) }),
};
`),
      group
    );
    // A table needs nothing around it: its Default story and imports are those of a component without a host.
    const table = read("ledger-table/ledger-table.stories.ts");
    assert.match(table, /^export const Default: Story = \{\};$/m);
    assert.match(table, /^import \{ moduleMetadata, type Meta, type StoryObj \} from "@storybook\/angular";$/m);
    assert.doesNotMatch(table, /argsToTemplate|hostTemplate/);
  } finally {
    ds.remove();
  }
});

test("check:parity and check:css on Pewter with the three host components stubbed: 7 of 7, 0 problems", () => {
  const ds = pewter(withHosts());
  try {
    ds.run("angular:stub", ROW);
    ds.run("angular:stub", TABLE);
    ds.run("angular:stub", GROUP);
    const codedPath = join(ds.dir, "angular/src/coded.ts");
    const table = readFileSync(codedPath, "utf8").replace(
      /\n};\n$/,
      `\n  ${JSON.stringify(ROW)}: { component: "LedgerRow", source: "src/ledger-row/ledger-row.ts" },\n  ${JSON.stringify(TABLE)}: { component: "LedgerTable", source: "src/ledger-table/ledger-table.ts" },\n  ${JSON.stringify(GROUP)}: { component: "LedgerGroup", source: "src/ledger-group/ledger-group.ts" },\n};\n`
    );
    writeFileSync(codedPath, table);
    const parity = ds.run("check:parity");
    assert.equal(parity.stderr, "");
    assert.equal(parity.stdout, "7 of 7 components coded and compared with their definitions — 0 problem(s).\n");
    assert.equal(parity.status, 0);
    const css = ds.run("check:css");
    assert.equal(css.stderr, "");
    assert.equal(css.status, 0);
    // The same row with an element selector instead: one line, exit 1.
    const rowSource = join(ds.dir, "angular/src/ledger-row/ledger-row.ts");
    writeFileSync(rowSource, readFileSync(rowSource, "utf8").replace('"tr[pw-ledger-row]"', '"pw-ledger-row"'));
    const broken = ds.run("check:parity");
    assert.equal(broken.stderr, `  ✗ ${ROW}: src/ledger-row/ledger-row.ts has the selector "pw-ledger-row", not "tr[pw-ledger-row]"\n`);
    assert.equal(broken.status, 1);
  } finally {
    ds.remove();
  }
});

test("React ignores host: the same props and coded component with or without it", () => {
  assert.deepEqual(reactProps(DEFS[ROW], CONTRACTS[ROW]), reactProps(DEFS[ROW], { stateInputs: { selected: "selected" } }));
  const react = { component: "LedgerRow", source: "src/LedgerRow.tsx" };
  assert.deepEqual(codedComponent(DEFS[ROW], react, CONTRACTS[ROW]), codedComponent(DEFS[ROW], react, { stateInputs: { selected: "selected" } }));
});
