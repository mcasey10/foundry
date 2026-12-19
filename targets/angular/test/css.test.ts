// `foundry check:css` for the Angular target (../check-css.mjs) on Pewter (synthetic/): .css files, inline `styles`
// (a string and an array), templates (.html and inline), static style attributes and style bindings; custom
// properties set from code; and the dispatch by the target's kind.

import assert from "node:assert/strict";
import { test } from "node:test";
import { pewter, pewterFiles } from "./synthetic/design-system";

const files = pewterFiles();
const check = (changes: Record<string, string | null>) => {
  const ds = pewter(changes);
  try {
    return ds.run("check:css");
  } finally {
    ds.remove();
  }
};

test("Pewter as written: every declaration and template checked, 0 raw values, exit 0", () => {
  const result = check({});
  assert.equal(result.stderr, "");
  // 3 in push-button.css, 1 in entry-box's styles array, 1 in item-row's styles string; 3 templates (2 .html, 2 inline: 4).
  assert.equal(result.stdout, "5 CSS declarations and 4 template(s) checked against 3 tokens — 0 raw value(s).\n");
  assert.equal(result.status, 0);
});

test("a raw hex in a .css file: one line, exit 1", () => {
  const result = check({ "angular/src/push-button/push-button.css": files["angular/src/push-button/push-button.css"].replace("var(--pw-color-surface-page)", "#fafafa") });
  assert.equal(result.stderr, '  ✗ src/push-button/push-button.css:5  background: #fafafa  — "#fafafa" is a hex color, not a token\n');
  assert.equal(result.status, 1);
});

test("inline styles: a string, and each string of an array, with their line numbers", () => {
  const entry = files["angular/src/entry-box/entry-box.ts"].replace("color: var(--pw-color-text-primary);", "color: rgb(0, 0, 0);");
  const row = files["angular/src/item-row/item-row.ts"].replace("display: block;", "display: block; margin: 4px;");
  const result = check({ "angular/src/entry-box/entry-box.ts": entry, "angular/src/item-row/item-row.ts": row });
  assert.equal(
    result.stderr,
    '  ✗ src/entry-box/entry-box.ts:7  color: rgb(0, 0, 0)  — "rgb(" is a color function, not a token\n' +
      '  ✗ src/item-row/item-row.ts:6  margin: 4px  — "4px" is a fixed length or time, not a token\n'
  );
  assert.equal(result.status, 1);
});

test("templates: a static style attribute, a unit binding, and quoted raw values in bindings", () => {
  const html = [
    '<button class="pw-push-button" style="padding: 2px">x</button>',
    '<span [style.width.px]="size"></span>',
    "<span [style.color]=\"'#ff0000'\"></span>",
    "<span [ngStyle]=\"{ gap: '1rem' }\"></span>",
    '<span [style.--pw-gap]="gap" style="gap: var(--pw-gap)"></span>',
    "<span [style.color]=\"'var(--pw-color-text-primary)'\" style=\"opacity: 1\"></span>",
    "<!-- <span style=\"margin: 9px\"></span> -->",
  ].join("\n");
  const result = check({ "angular/src/push-button/push-button.html": html + "\n" });
  assert.equal(
    result.stderr,
    '  ✗ src/push-button/push-button.html:1  padding: 2px  — "2px" is a fixed length or time, not a token\n' +
      '  ✗ src/push-button/push-button.html:2  [style.width.px]="size"  — the unit ".px" is a fixed length or time in a style binding, not a token\n' +
      `  ✗ src/push-button/push-button.html:3  [style.color]="'#ff0000'"  — "#ff0000" is a raw value in a style binding, not a token\n` +
      `  ✗ src/push-button/push-button.html:4  [ngStyle]="{ gap: '1rem' }"  — "1rem" is a raw value in a style binding, not a token\n`
  );
  assert.equal(result.status, 1);
});

test("an inline template (a story's, or a component's) is checked like a .html file", () => {
  const card = files["angular/src/hint-card/hint-card.ts"].replace("<aside>", "<aside style='color: #000'>");
  const story = 'export const S = { render: () => ({ template: `<pw-hint-card style="width: 10px"></pw-hint-card>` }) };\n';
  const result = check({ "angular/src/hint-card/hint-card.ts": card, "angular/src/hint-card/hint-card.stories.ts": story });
  assert.equal(
    result.stderr,
    '  ✗ src/hint-card/hint-card.stories.ts:1  width: 10px  — "10px" is a fixed length or time, not a token\n' +
      '  ✗ src/hint-card/hint-card.ts:4  color: #000  — "#000" is a hex color, not a token\n'
  );
});

test("a custom property that is neither a token, nor defined in the stylesheet, nor set from code", () => {
  const css = files["angular/src/push-button/push-button.css"].replace("var(--pw-space-8)", "var(--pw-space-9)");
  const result = check({ "angular/src/push-button/push-button.css": css });
  assert.equal(result.stderr, "  ✗ src/push-button/push-button.css:6  padding: 0 var(--pw-space-9)  — --pw-space-9 is not a token, nor a property defined here or set in code\n");
  const set = check({ "angular/src/push-button/push-button.css": css, "angular/src/push-button/push-button.html": '<button [style.--pw-space-9]="x"></button>\n' });
  assert.equal(set.stderr, "", "set from a template");
  assert.equal(set.status, 0);
});

test("an example's own custom property counts as defined in the file that defines it; a component's doesn't, and tokens are as before", () => {
  const config = JSON.parse(files["foundry.config.json"]);
  config.targets.angular.examples = { folder: "angular/src/examples", allowImports: ["pewter-angular"], allowClassPrefixes: [] };
  const optedIn = { "foundry.config.json": JSON.stringify(config, null, 2) + "\n" };
  const screen = (styles: string, template = "<main></main>", more = "") => `@Component({
  selector: "app-screen",
  template: \`${template}\`,
  styles: \`${styles}\`,
})
export class Screen {}
${more}`;
  const own = ".rows { --from-edge: calc(var(--pw-space-8) * 3); --to-sum: calc(var(--from-edge) + var(--pw-space-8)); padding: 0 var(--to-sum); }";
  const counted = ".cards { grid-template-columns: repeat(var(--cards), 1fr); }";
  const passing = check({
    ...optedIn,
    "angular/src/examples/orders/rows.ts": screen(own),
    "angular/src/examples/orders/cards.ts": screen(counted, '<div class="cards" [style.--cards]="3"></div>'),
    "angular/src/examples/orders/code.ts": screen(counted, "<main></main>", 'document.body.style.setProperty("--cards", "3");\n'),
    "angular/src/examples/orders/plain.css": ":root { --gap: var(--pw-space-8); }\n.x { gap: var(--gap); }\n",
    "angular/src/examples/orders/page.html": '<div [style.--gap]="gap" style="gap: var(--gap)"></div>\n',
  });
  assert.equal(passing.stderr, "");
  assert.equal(passing.status, 0);
  const failing = check({
    ...optedIn,
    // Not defined in its own file: nowhere, in another file, and only in a comment.
    "angular/src/examples/orders/a.css": ".x { gap: var(--nowhere); }\n",
    "angular/src/examples/orders/b.css": ".x { gap: var(--cards); }\n",
    "angular/src/examples/orders/c.css": "/* --note: 1 */\n.card--open:hover { gap: var(--note); margin: var(--open); }\n",
    "angular/src/examples/orders/cards.ts": screen(counted, '<div class="cards" [style.--cards]="3"></div>'),
    // Its own property's value is made of tokens, and a name with the prefix is still a token's.
    "angular/src/examples/orders/d.css": ".x { --gap: 4px; gap: var(--gap); padding: var(--pw-space-9); }\n",
    // A component isn't an example.
    "angular/src/push-button/push-button.css": ".pw-push-button { --gap: var(--pw-space-8); gap: var(--gap); }\n",
  });
  const undefinedIn = (file: string, line: number, declaration: string, name: string) => `  ✗ src/${file}:${line}  ${declaration}  — ${name} is not a token, nor a property defined here or set in code\n`;
  assert.equal(
    failing.stderr,
    undefinedIn("examples/orders/a.css", 1, "gap: var(--nowhere)", "--nowhere") +
      undefinedIn("examples/orders/b.css", 1, "gap: var(--cards)", "--cards") +
      undefinedIn("examples/orders/c.css", 2, "gap: var(--note)", "--note") +
      undefinedIn("examples/orders/c.css", 2, "margin: var(--open)", "--open") +
      '  ✗ src/examples/orders/d.css:1  --gap: 4px  — "4px" is a fixed length or time, not a token\n' +
      undefinedIn("examples/orders/d.css", 1, "padding: var(--pw-space-9)", "--pw-space-9") +
      undefinedIn("push-button/push-button.css", 1, "gap: var(--gap)", "--gap"),
  );
  assert.equal(failing.status, 1);
  // Without an examples folder, the same files are a component's: the property isn't defined.
  const noExamples = check({ "angular/src/examples/orders/plain.css": ":root { --gap: var(--pw-space-8); }\n.x { gap: var(--gap); }\n" });
  assert.equal(noExamples.stderr, undefinedIn("examples/orders/plain.css", 2, "gap: var(--gap)", "--gap"));
});

test("css.containerQueries: a condition at a container token's width passes; a raw one fails, in a .css file and an inline style", () => {
  const config = JSON.parse(files["foundry.config.json"]);
  config.css.containerQueries = { group: "size", match: "^container/" };
  const optedIn = {
    "foundry.config.json": JSON.stringify(config, null, 2) + "\n",
    "tokens.json": JSON.stringify({ color: { "surface/page": { $value: "#ffffff" } }, size: { "container/480": 480 } }) + "\n",
  };
  const query = "\n/* container/480 */\n@container (width < 480px) {\n  .pw-push-button {\n    padding: 0;\n  }\n}\n";
  const passing = check({ ...optedIn, "angular/src/push-button/push-button.css": files["angular/src/push-button/push-button.css"] + query });
  assert.equal(passing.stderr, "");
  assert.equal(passing.stdout, "6 CSS declarations, 4 template(s) and 1 container query against 1 container token checked against 3 tokens — 0 raw value(s).\n");
  assert.equal(passing.status, 0);
  const row = files["angular/src/item-row/item-row.ts"].replace("display: block; }", "display: block; } @container (min-width: 30rem) { :host { display: grid; } }");
  const failing = check({ ...optedIn, "angular/src/push-button/push-button.css": files["angular/src/push-button/push-button.css"] + query.replace("480px", "470px"), "angular/src/item-row/item-row.ts": row });
  assert.equal(
    failing.stderr,
    '  ✗ src/push-button/push-button.css:10  @container (width < 470px)  — "470px" is not a container token\'s width (container/480: 480px)\n' +
      '  ✗ src/item-row/item-row.ts:6  @container (min-width: 30rem)  — "30rem" is not a container token\'s width (container/480: 480px)\n'
  );
  assert.equal(failing.status, 1);
  // Without the key (Pewter as written), the same raw condition isn't read: see the first test's count line.
  const unread = check({ "angular/src/push-button/push-button.css": files["angular/src/push-button/push-button.css"] + query.replace("480px", "470px") });
  assert.equal(unread.stdout, "6 CSS declarations and 4 template(s) checked against 3 tokens — 0 raw value(s).\n");
});

test("the token CSS missing: one line naming the command, exit 1", () => {
  const result = check({ "angular/src/tokens.css": null });
  assert.equal(result.stderr, "src/tokens.css is missing. Run `foundry tokens:css src/tokens.css` first.\n");
  assert.equal(result.status, 1);
});
