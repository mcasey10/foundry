// check:examples for an Angular target (../examples.ts, ../check-examples.ts), on Pewter (synthetic/) with an
// examples folder: the rules one by one, then `foundry check:examples` on a passing example and on a failing one (one
// line for each kind of problem), and the stop without a coded table.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { exampleFileProblems, splitComponent, type ExampleRules } from "../examples";
import { pewter, pewterFiles } from "./synthetic/design-system";

const RULES: ExampleRules = {
  prefix: "pw",
  designSystem: "Pewter",
  allowImports: ["pewter-angular", "@angular/*"],
  allowClassPrefixes: ["text-", "density-"],
  selectors: ["pw-push-button", "pw-entry-box", "li[pw-item-row]", "pw-hint-card"],
};
const inside = () => false;
const check = (where: string, text: string) => exampleFileProblems(where, text, RULES, inside);

test("a component's inline template and styles are read as a template and a stylesheet; the code around them once", () => {
  const parts = splitComponent(
    'import { Component } from "@angular/core";\n@Component({ selector: "app-x", template: `<pw-push-button />`, styles: [`.a {}`, `.b {}`] })\nexport class X { cls = "pw-z"; }\n'
  );
  assert.deepEqual(parts.templates, ["<pw-push-button />"]);
  assert.deepEqual(parts.styles, [".a {}", ".b {}"]);
  assert.ok(parts.code.includes('cls = "pw-z"') && !parts.code.includes("pw-push-button"));
});

test("templates: components by their element or attribute selector; text styles allowed; any other prefixed name is a class", () => {
  assert.deepEqual(check("a.html", '<pw-push-button label="Go"></pw-push-button>\n<ul><li pw-item-row [selected]="true"></li></ul>\n<p class="pw-text-body">x</p>\n'), []);
  assert.deepEqual(check("a.html", '<div class="pw-push-button__label"></div>'), ["a.html: uses Pewter's internal class names pw-push-button__label (components' markup isn't part of the package's API)"]);
  assert.deepEqual(check("a.html", '<div [class.pw-selected]="on" [ngClass]="{ \'pw-open\': open }"></div>'), [
    "a.html: uses Pewter's internal class names pw-selected, pw-open (components' markup isn't part of the package's API)",
  ]);
  assert.deepEqual(check("a.html", "<pw-ledger></pw-ledger>"), ["a.html: uses <pw-ledger>, which is no component's selector"]);
  assert.deepEqual(check("a.html", "<div pw-item-row></div>"), ["a.html: uses the attribute pw-item-row on <div>, but its selector is li[pw-item-row]"]);
});

test("stylesheets: components placed by their selectors; a prefixed class is internal; tokens never match", () => {
  assert.deepEqual(check("a.css", "pw-push-button { margin: var(--pw-space-8); }\nli[pw-item-row] { color: var(--pw-color-text-primary); }\n"), []);
  assert.deepEqual(check("a.css", "pw-push-button .pw-push-button { padding: 0; }\n"), [
    "a.css: uses Pewter's internal class names pw-push-button (components' markup isn't part of the package's API)",
  ]);
});

test("code: imports as React's rule; a component's files inside the example; a prefixed string is a class unless it is a selector", () => {
  const ts = (body: string) => `import { Component } from "@angular/core";\nimport { PushButton } from "pewter-angular";\n${body}`;
  assert.deepEqual(check("a.ts", ts('const el = document.querySelector("pw-push-button");\n')), []);
  assert.deepEqual(check("a.ts", ts('import { x } from "pewter-angular/src/internal";\nconst c = "pw-push-button__icon";\n')), [
    'a.ts: imports "pewter-angular/src/internal" (only pewter-angular, @angular/*, and the example\'s own files)',
    "a.ts: uses Pewter's internal class names pw-push-button__icon (components' markup isn't part of the package's API)",
  ]);
  const outside = exampleFileProblems("a.ts", ts('@Component({ selector: "app-a", templateUrl: "../../x.html", styleUrls: ["./a.css"] })\nexport class A {}\n'), RULES, (spec) => spec.startsWith(".."));
  assert.deepEqual(outside, ['a.ts: names "../../x.html", outside the example']);
});

// ---------------------------------------------------------------- foundry check:examples on Pewter

/** Pewter with an examples folder in its Angular target, Item row hosted on <li>, and the given example files. */
function withExamples(files: Record<string, string | null>, configChange: (config: any) => void = () => {}) {
  const config = JSON.parse(pewterFiles()["foundry.config.json"]);
  config.targets.angular.examples = { folder: "angular/src/examples", allowImports: RULES.allowImports, allowClassPrefixes: RULES.allowClassPrefixes };
  configChange(config);
  const contract = readFileSync(join(import.meta.dirname, "synthetic", "contract.ts"), "utf8").replace('"Lists/Item row": {', '"Lists/Item row": {\n    host: "li",');
  return pewter({ "foundry.config.json": JSON.stringify(config, null, 2) + "\n", "definitions/contract.ts": contract, ...files });
}

const PASSING = {
  "angular/src/examples/orders/orders.ts": `import { Component } from "@angular/core";
import { PushButton, ItemRow } from "pewter-angular";
import { ORDERS } from "./orders-data";

@Component({
  selector: "app-orders",
  imports: [PushButton, ItemRow],
  templateUrl: "./orders.html",
  styleUrl: "./orders.css",
})
export class Orders {
  readonly orders = ORDERS;
}
`,
  "angular/src/examples/orders/orders-data.ts": 'export const ORDERS = ["ORD-000123"];\n',
  "angular/src/examples/orders/orders.html":
    '<h1 class="pw-text-title">Orders</h1>\n<ul>\n  @for (order of orders; track order) {\n    <li pw-item-row>{{ order }}</li>\n  }\n</ul>\n<pw-push-button label="New order" (press)="0" />\n',
  "angular/src/examples/orders/orders.css": ":host { display: block; padding: var(--pw-space-8); }\npw-push-button { margin-top: var(--pw-space-8); }\n",
  "angular/src/examples/orders/orders.stories.ts": 'import { anything } from "@storybook/angular";\nconst c = "pw-hidden-in-stories";\n',
};

test("check:examples on a passing Angular example: every file read (stories left out), 0 problems", () => {
  const ds = withExamples(PASSING);
  try {
    const result = ds.run("check:examples");
    assert.equal(result.stderr, "");
    assert.equal(result.stdout, "4 example files checked: imports from pewter-angular, @angular/* and their own folder only, Pewter's components by their selectors (4) — 0 problem(s).\n");
    assert.equal(result.status, 0);
  } finally {
    ds.remove();
  }
});

test("check:examples on a failing Angular example: one line per problem, exit 1", () => {
  const ds = withExamples({
    ...PASSING,
    "angular/src/examples/orders/orders.ts": PASSING["angular/src/examples/orders/orders.ts"].replace(
      'import { ORDERS } from "./orders-data";',
      'import { ORDERS } from "./orders-data";\nimport { formatDate } from "date-fns";\nimport { tokens } from "../../tokens";'
    ),
    "angular/src/examples/orders/orders.html": PASSING["angular/src/examples/orders/orders.html"].replace("<li pw-item-row>", '<li pw-item-row class="pw-item-row--selected">').replace("<ul>", "<ul pw-item-row>"),
    "angular/src/examples/orders/orders.css": PASSING["angular/src/examples/orders/orders.css"] + "pw-push-button .pw-push-button { color: red; }\n",
  });
  try {
    const result = ds.run("check:examples");
    assert.equal(
      result.stderr,
      [
        "  ✗ src/examples/orders/orders.css: uses Pewter's internal class names pw-push-button (components' markup isn't part of the package's API)",
        "  ✗ src/examples/orders/orders.html: uses Pewter's internal class names pw-item-row--selected (components' markup isn't part of the package's API)",
        "  ✗ src/examples/orders/orders.html: uses the attribute pw-item-row on <ul>, but its selector is li[pw-item-row]",
        '  ✗ src/examples/orders/orders.ts: imports "date-fns" (only pewter-angular, @angular/*, and the example\'s own files)',
        '  ✗ src/examples/orders/orders.ts: imports "../../tokens", outside the example',
        "",
      ].join("\n")
    );
    assert.match(result.stdout, /^4 example files checked: .* — 5 problem\(s\)\.\n$/);
    assert.equal(result.status, 1);
  } finally {
    ds.remove();
  }
});

test("check:examples without a coded table stops with one line", () => {
  const ds = withExamples(PASSING, (config) => delete config.targets.angular.coded);
  try {
    const result = ds.run("check:examples");
    assert.equal(result.stderr, "check:examples reads the components' selectors from the coded table, and the Angular target has none (coded).\n");
    assert.equal(result.status, 1);
  } finally {
    ds.remove();
  }
});
