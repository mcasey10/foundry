// A Node resolve hook that maps the server's three aliases to files, wherever the importing file sits (under
// node_modules/ included): @foundry-mcp/profile and @foundry-mcp/config to one file each, @foundry-mcp/data/<file> to a
// file in the data folder. Everything else goes on unchanged. tsx, registered after it, still loads the files.

import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** { data, profile, config }: absolute paths, from register-aliases.mjs. */
let aliases = {};

export function initialize(data) {
  aliases = data ?? {};
}

const DATA = "@foundry-mcp/data/";

export async function resolve(specifier, context, nextResolve) {
  const file =
    specifier === "@foundry-mcp/profile" ? aliases.profile
    : specifier === "@foundry-mcp/config" ? aliases.config
    : specifier.startsWith(DATA) && aliases.data ? join(aliases.data, specifier.slice(DATA.length))
    : null;
  return nextResolve(file ? pathToFileURL(file).href : specifier, context);
}
