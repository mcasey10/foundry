#!/usr/bin/env node
// foundry mcp:show [name] [unknown name]: prints each tool's description as the design system's profile words it,
// and two sample replies, from the server's source with the aliases pointing at the design system.

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "../config/load.mjs";
import { aliasEnv, aliasesFor } from "./aliases.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tsx = createRequire(import.meta.url).resolve("tsx/cli");
const status =
  spawnSync(process.execPath, [tsx, join(here, "test/show.ts"), ...process.argv.slice(2)], { stdio: "inherit", env: aliasEnv(aliasesFor(loadConfig())) }).status ?? 1;
process.exit(status);
