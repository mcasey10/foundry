#!/usr/bin/env node
// npm run test:release (in Foundry's checkout): the release tools' tests (every *.test.ts in this folder), in Node's
// test runner through Foundry's tsx: demo:kit and demo:extract, each run in a made-up design system written to a
// temporary folder (temp-ds.ts), and that helper's removal of a folder a process has just left. Exit 1 if any test
// fails.

import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tsx = createRequire(import.meta.url).resolve("tsx/cli");
const tests = readdirSync(here).filter((name) => name.endsWith(".test.ts")).sort().map((name) => join(here, name));
process.exit(spawnSync(process.execPath, [tsx, "--test", ...tests], { stdio: "inherit" }).status ?? 1);
