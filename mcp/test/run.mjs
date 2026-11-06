#!/usr/bin/env node
// foundry mcp:test: Foundry's MCP tests, in two runs of Node's test runner (through Foundry's tsx), each with the
// server's aliases pointing where its tests need them (aliasEnv in ../aliases.mjs: a resolve hook, so they resolve
// whether Foundry is a repository's root or installed under node_modules/):
//   1. protocol.test.ts and lookup.test.ts, on Quill, the made-up design system in synthetic/;
//   2. bundle.test.ts and fixture.test.ts, on the design system's built server and its fixture (mcp.fixture), with the
//      aliases pointing at its files.
// The design system builds its server first (its test script runs its build, then this). Exit 1 if either run fails.

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../../config/load.mjs";
import { aliasEnv, aliasesFor } from "../aliases.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tsx = createRequire(import.meta.url).resolve("tsx/cli");
const loaded = loadConfig();

/** Quill's files, for the framework tests. */
const SYNTHETIC = {
  data: resolve(here, "synthetic/data"),
  profile: resolve(here, "synthetic/profile.ts"),
  config: resolve(here, "synthetic/config.json"),
};

const run = (aliases, files) =>
  spawnSync(process.execPath, [tsx, "--test", ...files.map((file) => join(here, file))], {
    stdio: "inherit",
    env: aliasEnv(aliases),
  }).status ?? 1;

const framework = run(SYNTHETIC, ["protocol.test.ts", "lookup.test.ts"]);
const designSystem = run(aliasesFor(loaded), ["bundle.test.ts", "fixture.test.ts"]);
process.exit(framework || designSystem ? 1 : 0);
