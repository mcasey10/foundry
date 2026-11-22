// The type declarations Foundry ships beside the .mjs modules that TypeScript code imports (a design system's content
// and scripts, or Foundry's own .ts files): <module>.d.mts next to <module>.mjs. TypeScript writes them from the
// modules themselves, so they say exactly what it infers from the JavaScript, and a design system's strict
// type-check needs no "maxNodeModuleJsDepth" to read Foundry's .mjs files under node_modules/.
//
// Usage: node lib/declarations.mjs [--write]   (in Foundry: npm run declarations)
//   Without --write it lists the declarations that are out of date and exits 1 if there are any; `foundry typecheck`
//   runs the same check after Foundry's own type-check.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TSCONFIG_OPTIONS } from "./tsconfig-options.mjs";

const foundry = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

/** Every .mjs module TypeScript code imports, from Foundry's folder. Add a module here when a .ts file imports it. */
export const DECLARED = [
  "ai/llms.mjs",
  "config/load.mjs",
  "site/shell.mjs",
  "targets/angular/target.mjs",
  "targets/react/target.mjs",
  "targets/storybook/main.mjs",
  "targets/storybook/manager.mjs",
  "targets/storybook/preview.mjs",
  "targets/target.mjs",
  "tokens/load.mjs",
  "tokens/modes.mjs",
  "tokens/names.mjs",
];

/** The declaration file beside a module: "ai/llms.mjs" → "ai/llms.d.mts". */
export const declarationOf = (module) => module.replace(/\.mjs$/, ".d.mts");

/** What each declaration should hold now: { "ai/llms.d.mts": text, … }, written by TypeScript from the modules. */
export function expectedDeclarations() {
  const tsc = join(dirname(require.resolve("typescript/package.json")), "bin", "tsc");
  const out = mkdtempSync(join(tmpdir(), "foundry-declarations-"));
  try {
    const args = [
      "--ignoreConfig", "--allowJs", "--declaration", "--emitDeclarationOnly", "--skipLibCheck",
      "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler", "--newLine", "lf",
      "--types", "node", "--typeRoots", TSCONFIG_OPTIONS.typeRoots.join(","),
      "--rootDir", ".", "--outDir", out,
      ...DECLARED,
    ];
    const result = spawnSync(process.execPath, [tsc, ...args], { cwd: foundry, encoding: "utf8" });
    if (result.status !== 0) throw new Error(`TypeScript couldn't write the declarations:\n${result.stdout}${result.stderr}`);
    const expected = {};
    for (const module of DECLARED) {
      const file = declarationOf(module);
      const body = readFileSync(join(out, file), "utf8");
      // A declaration may only point at another declared module, or the type-check would read that one's JavaScript.
      for (const [, target] of body.matchAll(/(?:from |import\()"(\.{1,2}\/[^"]+)"/g)) {
        const to = join(dirname(module), target).split("\\").join("/");
        if (!DECLARED.includes(to)) throw new Error(`${file} points at ${to}, which has no declaration: add it to DECLARED in lib/declarations.mjs`);
      }
      const name = module.split("/").pop();
      expected[file] = `// Generated from ${name} by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.\n${body}`;
    }
    return expected;
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

/** The declarations that are missing or differ from what TypeScript writes now. */
export function staleDeclarations() {
  return Object.entries(expectedDeclarations())
    .filter(([file, text]) => !existsSync(join(foundry, file)) || readFileSync(join(foundry, file), "utf8") !== text)
    .map(([file]) => file);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--write")) {
    const expected = expectedDeclarations();
    for (const [file, text] of Object.entries(expected)) writeFileSync(join(foundry, file), text);
    console.log(`Wrote ${Object.keys(expected).length} declarations: ${Object.keys(expected).join(", ")}.`);
  } else {
    const stale = staleDeclarations();
    for (const file of stale) console.error(`  ✗ ${file} is out of date with its module`);
    console.log(`${DECLARED.length} declarations checked — ${stale.length} out of date.${stale.length ? " Run npm run declarations in Foundry." : ""}`);
    process.exit(stale.length ? 1 : 0);
  }
}
