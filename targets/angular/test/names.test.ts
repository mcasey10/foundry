// The code name rule (../../react/parity.ts, codeNameProblems): a property whose Figma name doesn't convert to a valid
// code name (a period, a hyphen, a first word that starts with a digit) fails early, with one line naming it, in
// check:parity and angular:stub. Pewter (synthetic/) passes as written; a copy with one bad name fails.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { ComponentDef } from "../../../format/components";
import { codeNameProblems } from "../parity";
import { COMPONENTS } from "./synthetic/definitions";
import { pewter } from "./synthetic/design-system";

const here = dirname(fileURLToPath(import.meta.url));
const BOX = "Fields/Entry box";

test("codeNameProblems: Pewter's names all convert; a period, a hyphen or a leading digit is one line each", () => {
  for (const [name, def] of Object.entries(COMPONENTS)) assert.deepEqual(codeNameProblems(name, def as ComponentDef), [], name);
  const def: ComponentDef = {
    variants: { "Row-kind": ["a"], State: ["default"] },
    properties: [
      { name: "Sell amount read-only", type: "BOOLEAN", default: false },
      { name: "Amount (U.S.)", type: "TEXT", default: "" },
      { name: "2nd line", type: "TEXT", default: "" },
      { name: "Show helper", type: "BOOLEAN", default: true },
      { name: "Body-content", type: "SLOT" },
    ],
  };
  assert.deepEqual(codeNameProblems("Data/Probe", def), [
    'Data/Probe: the property "Row-kind" doesn\'t convert to a code name ("row-kind"); name it with letters, digits and spaces, starting with a letter',
    'Data/Probe: the property "Sell amount read-only" doesn\'t convert to a code name ("sellAmountRead-only"); name it with letters, digits and spaces, starting with a letter',
    'Data/Probe: the property "Amount (U.S.)" doesn\'t convert to a code name ("amount(U.S.)"); name it with letters, digits and spaces, starting with a letter',
    'Data/Probe: the property "2nd line" doesn\'t convert to a code name ("2ndLine"); name it with letters, digits and spaces, starting with a letter',
  ]);
});

test("codeNameProblems: a property the contract marks notInCode has no code name, so it isn't checked", () => {
  const def: ComponentDef = {
    variants: { "Row-kind": ["a"] },
    properties: [
      { name: "Show read-only amount", type: "BOOLEAN", default: false },
      { name: "Sell amount read-only", type: "BOOLEAN", default: false },
    ],
  };
  const contract = { notInCode: { "Show read-only amount": "Figma only.", "Row-kind": "Figma only." } };
  assert.deepEqual(codeNameProblems("Data/Probe", def, contract), [
    'Data/Probe: the property "Sell amount read-only" doesn\'t convert to a code name ("sellAmountRead-only"); name it with letters, digits and spaces, starting with a letter',
  ]);
});

/** Pewter's definitions with the entry box's "Show helper" renamed "Show helper read-only" (in code, not notInCode). */
const withBadName = () => ({
  "definitions/components.ts": readFileSync(join(here, "synthetic/definitions.ts"), "utf8").replace(
    '{ name: "Show helper", type: "BOOLEAN", default: true }',
    '{ name: "Show helper read-only", type: "BOOLEAN", default: true }'
  ),
});

test("check:parity with a property name that doesn't convert: that one line and nothing else, exit 1", () => {
  const ds = pewter(withBadName());
  try {
    const result = ds.run("check:parity");
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
      `  ✗ ${BOX}: the property "Show helper read-only" doesn't convert to a code name ("showHelperRead-only"); name it with letters, digits and spaces, starting with a letter\n`
    );
    assert.equal(result.stdout, "");
  } finally {
    ds.remove();
  }
});

test("check:parity: a notInCode property named with a hyphen passes, as before the rule", () => {
  const ds = pewter({
    "definitions/components.ts": readFileSync(join(here, "synthetic/definitions.ts"), "utf8").replace(
      'Content: ["value", "placeholder"] },',
      '"Content-kind": ["value", "placeholder"] },'
    ),
    "definitions/contract.ts": readFileSync(join(here, "synthetic/contract.ts"), "utf8").replace(
      'notInCode: { Content: "The placeholder',
      'notInCode: { "Content-kind": "The placeholder'
    ),
  });
  try {
    const result = ds.run("check:parity");
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "4 of 4 components coded and compared with their definitions — 0 problem(s).\n");
    assert.equal(result.status, 0);
  } finally {
    ds.remove();
  }
});

test("angular:stub refuses a component with a property name that doesn't convert: one line, nothing written", () => {
  const ds = pewter(withBadName());
  try {
    const result = ds.run("angular:stub", BOX, "--out", "stubbed");
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
      `  ✗ ${BOX}: the property "Show helper read-only" doesn't convert to a code name ("showHelperRead-only"); name it with letters, digits and spaces, starting with a letter\n`
    );
    assert.equal(existsSync(join(ds.dir, "stubbed")), false);
  } finally {
    ds.remove();
  }
});
