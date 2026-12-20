// figma:fingerprint's code (release/figma-fingerprint.js, as the command prints it for Tinplate's pages), run against a
// stand-in for Figma's plugin API. In the stand-in, an instance's inner layer that is hidden in its main component (and
// shown in the instance) is there only once something has read the instance's layers, as has been seen in Figma: the
// first read gives one layer, every later read two. The fingerprint must count both, and read a page the same whether or
// not it was read before.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const FOUNDRY = resolve(here, "../../bin/foundry.mjs");
const TINPLATE = resolve(here, "../../examples/tinplate/foundry.config.json");

/** The code the command prints for Tinplate (a file key is all it needs; nothing is sent anywhere). */
function fingerprintCode(): string {
  const result = spawnSync(process.execPath, [FOUNDRY, "--config", TINPLATE, "figma:fingerprint", "aBcDeFgHiJkLmNoPqRsTuV"], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout).code;
}

const layer = (type: string, name: string) => ({ type, name, visible: true, x: 0, y: 0, width: 24, height: 24 });

/**
 * A file with one library page, Actions: a frame holding a section holding a Button instance with an Icon and a Glyph,
 * which its main component hides and the instance shows. `cold`: the instance gives the Glyph only from its second read
 * on.
 */
function figmaWith({ cold }: { cold: boolean }) {
  const icon = layer("RECTANGLE", "Icon"), glyph = layer("RECTANGLE", "Glyph");
  let reads = 0;
  const instance = {
    ...layer("INSTANCE", "Button"),
    componentProperties: {},
    getMainComponentAsync: async () => ({ name: "Kind=Primary", parent: { type: "COMPONENT_SET", name: "Button" } }),
    get children() {
      reads++;
      return cold && reads === 1 ? [icon] : [icon, glyph];
    },
  };
  const section = { ...layer("SECTION", "Buttons"), children: [instance] };
  const page = { type: "PAGE", name: "Actions", children: [{ ...layer("FRAME", "Components"), children: [section] }], loadAsync: async () => {} };
  const none = async () => [];
  return {
    figma: {
      mixed: Symbol("mixed"),
      root: { children: [page] },
      variables: { getLocalVariablesAsync: none, getLocalVariableCollectionsAsync: none, getVariableByIdAsync: async () => null },
      getLocalTextStylesAsync: none,
      getStyleByIdAsync: async () => null,
      getNodeByIdAsync: async () => null,
    },
    reads: () => reads,
  };
}

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const fingerprint = async (figma: unknown) => await new AsyncFunction("figma", fingerprintCode())(figma);

test("the printed code walks Tinplate's library pages, in the config's order", () => {
  assert.ok(fingerprintCode().includes('const PAGES = ["Read me", "Foundations", "Actions", "Status", "Test"];'));
});

test("a layer that appears only once read is counted on a page's first reading: a warm-up walk reads it first", async () => {
  const cold = figmaWith({ cold: true });
  const read = await fingerprint(cold.figma);
  assert.equal(read.pages.Actions[0], 5, "the frame, the section, the instance, its Icon and its Glyph");
  assert.equal(cold.reads(), 2, "the instance's layers are read twice: the warm-up, then the walk that counts");
  for (const page of ["Read me", "Foundations", "Status", "Test"]) assert.equal(read.pages[page], "missing");
  // The same file read when nothing is left to fill in, and read cold again: the same fingerprint, row for row.
  assert.deepEqual(await fingerprint(figmaWith({ cold: false }).figma), read);
  assert.deepEqual(await fingerprint(figmaWith({ cold: true }).figma), read);
});
