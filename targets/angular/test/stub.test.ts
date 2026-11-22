// `foundry angular:stub` (../stub.ts) on Pewter (synthetic/): it never overwrites a file; a stub of each of Pewter's
// components, as written, passes check:parity and check:css; the files are typed from the definition and contract.
// (A strict template type-check needs Angular, which Foundry doesn't have: design systems prove that part, as
// Copper's angular/ does.)

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pewter, pewterFiles } from "./synthetic/design-system";

const files = pewterFiles();
const COMPONENTS: [string, string][] = [
  ["Actions/Push button", "push-button"],
  ["Fields/Entry box", "entry-box"],
  ["Lists/Item row", "item-row"],
  ["Overlays/Hint card", "hint-card"],
];
/**
 * Pewter without its hand-written components, so every one is stubbed where the coded table looks (and without the
 * entry box's native input, which a stub doesn't declare).
 */
const withoutComponents = () => ({
  ...Object.fromEntries(Object.keys(files).filter((path) => /angular\/src\/[a-z-]+\//.test(path)).map((path) => [path, null])),
  "angular/src/coded.ts": files["angular/src/coded.ts"].replace(', nativeInputs: ["name"]', ""),
});

test("never overwrites: if any of the four files exists, it writes none and exits 1", () => {
  const ds = pewter();
  try {
    const result = ds.run("angular:stub", "Actions/Push button");
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
      "  ✗ angular/src/push-button/push-button.ts exists\n  ✗ angular/src/push-button/push-button.html exists\n  ✗ angular/src/push-button/push-button.css exists\n" +
        "angular:stub never overwrites a file: nothing was written for Actions/Push button.\n"
    );
    assert.equal(existsSync(join(ds.dir, "angular/src/push-button/push-button.stories.ts")), false, "the missing fourth isn't written either");
    assert.equal(readFileSync(join(ds.dir, "angular/src/push-button/push-button.ts"), "utf8"), files["angular/src/push-button/push-button.ts"]);
  } finally {
    ds.remove();
  }
});

test("an unknown name, and no name: one message, exit 1", () => {
  const ds = pewter();
  try {
    const unknown = ds.run("angular:stub", "Actions/Nope");
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /^definitions\/components\.ts has no component "Actions\/Nope"\. Its components: Actions\/Push button, /);
    assert.equal(ds.run("angular:stub").status, 1);
  } finally {
    ds.remove();
  }
});

test("a stub of every component, as written, passes check:parity and check:css", () => {
  const ds = pewter(withoutComponents());
  try {
    for (const [name, file] of COMPONENTS) {
      const result = ds.run("angular:stub", name);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, new RegExp(`4 files written for [A-Za-z]+ \\(pw-${file}\\)\\. Add it to coded\\.ts: "${name}": \\{ component: "[A-Za-z]+", source: "src/${file}/${file}\\.ts" \\}\\n$`));
    }
    const parity = ds.run("check:parity");
    assert.equal(parity.stderr, "");
    assert.equal(parity.stdout, "4 of 4 components coded and compared with their definitions — 0 problem(s).\n");
    const css = ds.run("check:css");
    assert.equal(css.stderr, "");
    assert.equal(css.status, 0);
  } finally {
    ds.remove();
  }
});

test("the stub's files: typed from the definition and contract, with the All variants story", () => {
  const ds = pewter(withoutComponents());
  try {
    for (const [name] of COMPONENTS) ds.run("angular:stub", name);
    const read = (path: string) => readFileSync(join(ds.dir, "angular/src", path), "utf8");
    const button = read("push-button/push-button.ts");
    assert.match(button, /import \{ booleanAttribute, ChangeDetectionStrategy, Component, input, output, ViewEncapsulation \} from "@angular\/core";/);
    assert.match(button, /import type \{ VariantValue \} from "\.\.\/\.\.\/\.\.\/definitions\/components";/);
    assert.match(button, /selector: "pw-push-button"/);
    assert.match(button, /readonly kind = input<VariantValue<"Actions\/Push button", "Kind">>\("solid"\);/);
    assert.match(button, /readonly label = input<string>\("Push"\);/);
    assert.match(button, /readonly showIcon = input<boolean>\(false\);/);
    assert.match(button, /readonly icon = input<string>\("dot"\);/);
    assert.match(button, /readonly disabled = input\(false, \{ transform: booleanAttribute \}\);/);
    assert.match(button, /\/\*\* The button was activated\. \*\/\n  readonly press = output<void>\(\);/);
    assert.match(button, /readonly type = input<unknown>\(undefined\); \/\/ Give it its type\./);
    assert.match(read("entry-box/entry-box.ts"), /\/\*\* Value \(text property\)\. With the event valueChange: bind it as \[\(value\)\]\. \*\/\n  readonly value = model<string>\("Entry"\);/);
    assert.match(read("entry-box/entry-box.ts"), /readonly invalid = input<boolean>\(false\);/);
    assert.match(read("item-row/item-row.ts"), /readonly selected = model<boolean>\(false\);/);
    assert.equal(read("item-row/item-row.html"), '<div class="pw-item-row"><ng-content /><ng-content select="[trailing-action]" /></div>\n');
    assert.equal(read("push-button/push-button.html"), '<div class="pw-push-button"><span>{{ label() }}</span></div>\n');
    assert.equal(read("hint-card/hint-card.css"), ":host {\n  display: inline-block;\n}\n\n.pw-hint-card {\n}\n");
    const stories = read("entry-box/entry-box.stories.ts");
    assert.match(stories, /title: "Components\/Fields\/Entry box",/);
    assert.match(stories, /import \{ docFor \} from "\.\.\/\.\.\/\.\.\/definitions\/docs";/);
    assert.match(stories, /parameters: \{ pseudo: FORCED_STATES, controls: \{ disable: true \} \},/);
    assert.match(stories, /\/\/ Content: not an input in code \(the contract's notInCode\)\.\n      inputs: \(\{ content: _content, \.\.\.props \}\) => props,/);
    assert.doesNotMatch(read("push-button/push-button.stories.ts"), /inputs:/);
  } finally {
    ds.remove();
  }
});

test("--out writes under another folder", () => {
  const ds = pewter();
  try {
    const result = ds.run("angular:stub", "Overlays/Hint card", "--out", "angular/elsewhere");
    assert.equal(result.status, 0, result.stderr);
    assert.ok(existsSync(join(ds.dir, "angular/elsewhere/hint-card/hint-card.stories.ts")));
    assert.match(readFileSync(join(ds.dir, "angular/elsewhere/hint-card/hint-card.stories.ts"), "utf8"), /from "\.\.\/\.\.\/\.\.\/definitions\/contract";/);
  } finally {
    ds.remove();
  }
});
