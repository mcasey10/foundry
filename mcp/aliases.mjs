// Where the server's three aliases point for a design system: its export copy (<mcp.folder>/data), its profile
// (mcp.profile) and its foundry.config.json. The build gives them to esbuild; the type-check gives them to TypeScript
// through a tsconfig written to a temporary folder; the tests and the show script run under tsx with a Node resolve
// hook (alias-hooks.mjs), since tsx doesn't apply tsconfig paths to files under node_modules/, where Foundry's sit
// when it's installed as a package.

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { TSCONFIG_OPTIONS } from "../lib/tsconfig-options.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const foundry = resolve(here, "..");

/** The aliases as absolute paths, for a loaded config ({ file, root, config }). */
export function aliasesFor({ file, root, config }) {
  return {
    data: resolve(root, config.mcp.folder, "data"),
    profile: resolve(root, config.mcp.profile),
    config: file,
  };
}

/**
 * Runs `use(tsconfigPath)` with a tsconfig that extends Foundry's, maps the aliases to the design system's files, and
 * compiles `files`; the temporary folder is removed afterwards.
 */
export function withDesignSystemTsconfig(loaded, files, use) {
  const aliases = aliasesFor(loaded);
  const dir = mkdtempSync(join(tmpdir(), "foundry-mcp-"));
  try {
    const project = join(dir, "tsconfig.json");
    writeFileSync(project, JSON.stringify({
      extends: join(foundry, "tsconfig.json"),
      compilerOptions: {
        ...TSCONFIG_OPTIONS,
        paths: {
          "@foundry-mcp/data/*": [join(aliases.data, "*")],
          // TypeScript resolves the profile by module name, so without its extension.
          "@foundry-mcp/profile": [aliases.profile.replace(/\.[cm]?ts$/, "")],
          "@foundry-mcp/config": [aliases.config],
        },
      },
      files,
      include: [],
    }, null, 2));
    return use(project);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * The environment for a tsx run whose code imports the aliases ({ data, profile, config }, absolute paths): Foundry's
 * compiler settings, and the resolve hook, registered in every Node process of the run (the test runner starts one
 * per file) through NODE_OPTIONS.
 */
export function aliasEnv(aliases) {
  const register = `--import=${pathToFileURL(join(here, "register-aliases.mjs")).href}`;
  return {
    ...process.env,
    TSX_TSCONFIG_PATH: join(foundry, "tsconfig.json"),
    NODE_OPTIONS: [process.env.NODE_OPTIONS, register].filter(Boolean).join(" "),
    FOUNDRY_MCP_ALIASES: JSON.stringify(aliases),
  };
}
