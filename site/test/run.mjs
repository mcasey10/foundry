#!/usr/bin/env node
// npm run test:site (in Foundry's checkout): the website's tests (every *.test.ts in this folder), in Node's test
// runner through Foundry's tsx: the article format and its renderer, the build diagrams, the family strip, the diagram
// CSS, code's text color, the framed story's script, check:site's link-preview pictures, and, each in a made-up design
// system of its own, site:serve's content types, and `site` without a token reference with the menu of one group and of
// two. The page shell reads a design system's config when it loads, so the others run against Tinplate's
// (examples/tinplate), which opts in to the strip and has an article page. Each file runs under a time limit
// (../../lib/test-files.mjs). Exit 1 if any test fails.

import { existsSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runTestFiles } from "../../lib/test-files.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const config = resolve(here, "..", "..", "examples", "tinplate", "foundry.config.json");
if (!existsSync(config)) {
  console.error(`test:site runs in Foundry's checkout, against Tinplate's config (${config} isn't there).`);
  process.exit(1);
}
const tests = readdirSync(here).filter((name) => name.endsWith(".test.ts")).sort().map((name) => join(here, name));
process.exit(runTestFiles(tests, { env: { ...process.env, FOUNDRY_CONFIG: config } }));
