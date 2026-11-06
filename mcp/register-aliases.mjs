// Registers the alias resolve hook (alias-hooks.mjs) with the aliases in FOUNDRY_MCP_ALIASES. aliasEnv() in aliases.mjs
// loads this file in every Node process of a tsx run, through NODE_OPTIONS.

import { register } from "node:module";

register("./alias-hooks.mjs", import.meta.url, { data: JSON.parse(process.env.FOUNDRY_MCP_ALIASES ?? "{}") });
