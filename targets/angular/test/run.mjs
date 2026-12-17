#!/usr/bin/env node
// npm run test:angular: the Angular target's tests (every *.test.ts in this folder), in Node's test runner through
// Foundry's tsx. They need no design system: the commands they run use Pewter, a made-up one written to a temporary
// folder (synthetic/). Each file runs under a time limit (../../../lib/test-files.mjs). Exit 1 if any test fails.

import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runTestFiles } from "../../../lib/test-files.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tests = readdirSync(here).filter((name) => name.endsWith(".test.ts")).sort().map((name) => join(here, name));
process.exit(runTestFiles(tests));
