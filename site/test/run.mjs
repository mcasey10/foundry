#!/usr/bin/env node
// npm run test:site (in Foundry's checkout): the website's tests (every *.test.ts in this folder), in Node's test
// runner through Foundry's tsx: the article format and its renderer, the build diagrams, the family strip, the diagram
// CSS, code's text color, and site:serve's content types (in a made-up design system of its own). The page
// shell reads a design system's config when it loads, so they run against Tinplate's (examples/tinplate), which opts in
// to the strip and has an article page. Exit 1 if any test fails.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const config = resolve(here, "..", "..", "examples", "tinplate", "foundry.config.json");
if (!existsSync(config)) {
  console.error(`test:site runs in Foundry's checkout, against Tinplate's config (${config} isn't there).`);
  process.exit(1);
}
const tsx = createRequire(import.meta.url).resolve("tsx/cli");
const tests = readdirSync(here).filter((name) => name.endsWith(".test.ts")).sort().map((name) => join(here, name));
const env = { ...process.env, FOUNDRY_CONFIG: config };
process.exit(spawnSync(process.execPath, [tsx, "--test", ...tests], { stdio: "inherit", env }).status ?? 1);
