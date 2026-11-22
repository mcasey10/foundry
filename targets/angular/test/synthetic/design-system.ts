// Pewter on disk, for the tests that run Foundry's commands: writes a temporary design system (config, token CSS,
// definitions, contract, coded table, and an Angular component per definition that follows the Angular mapping) and
// runs a command in it. The Angular sources are text here, so Foundry's own type-check never reads them (it has no
// Angular); a test changes one file to break one rule.

import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const FOUNDRY = resolve(here, "../../../../bin/foundry.mjs");

const config = {
  format: 1,
  designSystem: { name: "Pewter", id: "pewter", versionFrom: "package.json" },
  tokens: {
    file: "tokens.json",
    prefix: "pw",
    collections: [{ group: "color", name: "Color", type: "color", shape: "flat", modes: ["Light"], defaultMode: "Light", published: true }],
  },
  css: { header: "/* Pewter */", rootOrder: ["color"], groups: { color: { name: "color/{name}", comment: "Color" } } },
  targets: {
    angular: {
      kind: "angular",
      folder: "angular",
      index: "angular/src/index.ts",
      coded: "angular/src/coded.ts",
      definitions: "definitions/components.ts",
      contract: "definitions/contract.ts",
      css: { scan: "angular/src", tokens: "angular/src/tokens.css" },
      storybook: { static: "angular/storybook-static", docs: "definitions/docs.ts", docsTitle: "Components/" },
    },
  },
};

/** Every file of the design system that follows the rules, by path. */
export function pewterFiles(): Record<string, string> {
  return {
    "package.json": JSON.stringify({ name: "pewter", version: "0.0.1", private: true, type: "module" }, null, 2) + "\n",
    "foundry.config.json": JSON.stringify(config, null, 2) + "\n",
    "tokens.json": JSON.stringify({ color: { "surface/page": { $value: "#ffffff" } } }) + "\n",
    "definitions/docs.ts": `export const docFor = (name: string) => ({ description: name + ".", details: "", use: "always.", dont: "never." });\n`,
    "angular/src/tokens.css": ":root {\n  --pw-color-surface-page: #ffffff;\n  --pw-color-text-primary: #111111;\n  --pw-space-8: 8px;\n}\n",
    "angular/src/index.ts": 'export { PushButton } from "./push-button/push-button";\n',
    "angular/src/coded.ts": `export const CODED = {
  "Actions/Push button": { component: "PushButton", source: "src/push-button/push-button.ts" },
  "Fields/Entry box": { component: "EntryBox", source: "src/entry-box/entry-box.ts", nativeInputs: ["name"] },
  "Lists/Item row": { component: "ItemRow", source: "src/item-row/item-row.ts" },
  "Overlays/Hint card": { component: "HintCard", source: "src/hint-card/hint-card.ts" },
};
`,
    "angular/src/push-button/push-button.ts": `import { Component, booleanAttribute, input, output } from "@angular/core";
import type { VariantValue } from "../../../definitions/components";

@Component({
  selector: "pw-push-button",
  templateUrl: "./push-button.html",
  styleUrl: "./push-button.css",
})
export class PushButton {
  readonly kind = input<VariantValue<"Actions/Push button", "Kind">>("solid");
  readonly size = input<VariantValue<"Actions/Push button", "Size">>("md");
  readonly label = input("Push");
  readonly showIcon = input(false);
  readonly icon = input<string>("dot");
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly type = input<"button" | "submit">("button");
  // A comment that names input<string>() doesn't count as a declaration.
  readonly press = output<void>();
}
`,
    "angular/src/push-button/push-button.html": '<button class="pw-push-button" [disabled]="disabled()" (click)="press.emit()">{{ label() }}</button>\n',
    "angular/src/push-button/push-button.css": ":host {\n  display: inline-flex;\n}\n.pw-push-button {\n  background: var(--pw-color-surface-page);\n  padding: 0 var(--pw-space-8);\n}\n",
    "angular/src/entry-box/entry-box.ts": `import { Component, booleanAttribute, input, model } from "@angular/core";
import type { VariantValue } from "../../../definitions/components";

@Component({
  selector: "pw-entry-box",
  template: \`<input class="pw-entry-box" [value]="value()" [attr.name]="name()" (input)="value.set($any($event.target).value)" />\`,
  styles: [\`.pw-entry-box { color: var(--pw-color-text-primary); }\`],
})
export class EntryBox {
  readonly size = input<VariantValue<'Fields/Entry box', 'Size'>>("md");
  readonly value = model("Entry");
  readonly showHelper = input(true);
  readonly invalid = input(false);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly name = input<string>("");
}
`,
    "angular/src/item-row/item-row.ts": `import { Component, booleanAttribute, input, model } from "@angular/core";

@Component({
  selector: "pw-item-row",
  templateUrl: "./item-row.html",
  styles: \`:host { display: block; }\`,
})
export class ItemRow {
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly selected = model(false);
}
`,
    "angular/src/item-row/item-row.html": '<div class="pw-item-row"><ng-content></ng-content><ng-content select="[trailing-action]"></ng-content></div>\n',
    "angular/src/hint-card/hint-card.ts": `import { Component, input } from "@angular/core";
import type { VariantValue } from "../../../definitions/components";

@Component({ selector: "pw-hint-card", template: "<aside><ng-content /></aside>" })
export class HintCard {
  readonly tone = input.required<VariantValue<"Overlays/Hint card", "Tone">>();
  readonly anchor = input<HTMLElement | undefined>(undefined, { alias: "anchor" });
}
`,
  };
}

/**
 * A temporary copy of Pewter with `changes` applied (a path → its new text, or null to delete it). Returns its
 * folder and a function that runs a Foundry command there.
 */
export function pewter(changes: Record<string, string | null> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "foundry-angular-test-"));
  const files = { ...pewterFiles(), ...changes };
  for (const [path, text] of Object.entries(files)) {
    if (text === null) continue;
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  for (const name of ["definitions", "contract"]) {
    if (!(`definitions/${name === "definitions" ? "components" : name}.ts` in changes)) {
      cpSync(join(here, `${name}.ts`), join(dir, "definitions", `${name === "definitions" ? "components" : name}.ts`));
    }
  }
  const run = (...args: string[]) => {
    const result = spawnSync(process.execPath, [FOUNDRY, ...args], { cwd: dir, encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  return { dir, run, remove: () => rmSync(dir, { recursive: true, force: true }) };
}
