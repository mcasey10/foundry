#!/usr/bin/env node
// npm run test:release (in Foundry's checkout): the release tools' tests (every *.test.ts in this folder), in Node's
// test runner through Foundry's tsx: demo:kit, demo:extract and check:demo-session (with the rule for local paths the
// last two share), each run in a made-up design system written to a temporary folder (temp-ds.ts), and that helper's
// removal of a folder a process has just left; and figma:fingerprint's code, run against a stand-in for Figma's plugin
// API. Each file runs under a time limit (../../lib/test-files.mjs). Exit 1 if any test fails.

import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runTestFiles } from "../../lib/test-files.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tests = readdirSync(here).filter((name) => name.endsWith(".test.ts")).sort().map((name) => join(here, name));
process.exit(runTestFiles(tests));
