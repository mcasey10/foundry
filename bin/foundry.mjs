#!/usr/bin/env node
// foundry [--config <file>] <command> [args]
//
// Finds the design system's foundry.config.json (by walking up from the working folder, or --config), validates
// it, and runs the command. A command runs as its own Node process, in the same working folder, with every
// argument after its name passed on unchanged and FOUNDRY_CONFIG set to the config's path; TypeScript commands run
// through Foundry's own tsx. A server (site:serve) runs in this process instead, so that whatever stops `foundry` stops
// the server too. Exit code: the command's, or 1 if the config can't be used.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { ConfigError, FORMATS, SCHEMA_FILE, loadConfig } from "../config/load.mjs";
import { staleDeclarations } from "../lib/declarations.mjs";
import { TSCONFIG_OPTIONS } from "../lib/tsconfig-options.mjs";

const foundry = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

/**
 * Every command, by name. `file` is relative to Foundry's folder; `args` come before the user's; `tsx` runs it
 * through tsx; `builtIn` is handled here; `inProcess` runs the file in this process (a server: see the end of this
 * file). `config: false` runs without a design system (Foundry's own checks).
 */
const COMMANDS = {
  "tokens:css": { file: "tokens/build-css.mjs", about: "Write the token CSS (dist/tokens.css, or the file given)" },
  "tokens:dtcg": { file: "tokens/build-dtcg.ts", tsx: true, about: "Write the tokens in the DTCG format (tokens.dtcg.out, dist/tokens.dtcg.json, or the file given)" },
  contrast: { file: "tokens/contrast.mjs", about: "WCAG contrast of every pair in the token file's contrast rules" },
  "contrast:failures": { file: "tokens/contrast.mjs", args: ["--failures-only"], about: "The same, listing only failing pairs" },
  "check:tokens": { file: "tokens/check.mjs", about: "Token descriptions, versions, and the name rule" },
  diagrams: { file: "tokens/render-diagrams.mjs", about: "Render every Mermaid diagram (themed ones per color mode)" },
  "check:diagrams": { file: "tokens/check-diagrams.mjs", about: "Every diagram's SVGs are current with their source" },
  "export:ai": { file: "ai/write.ts", tsx: true, about: "Write the AI export (ai.out): index, components, tokens (DTCG), guidelines" },
  "check:ai": { file: "ai/check.ts", tsx: true, about: "The committed export matches the sources; entries complete; llms.txt links" },
  "mcp:build": { file: "mcp/build.mjs", about: "Copy the export into the server package and bundle the MCP server (--data-only: copy only)" },
  "mcp:typecheck": { file: "mcp/typecheck.mjs", about: "Type-check the MCP server against the design system's profile, config and export copy" },
  "mcp:test": { file: "mcp/test/run.mjs", about: "The MCP tests: framework tests on a made-up design system, then the built server and the design system's fixture" },
  "mcp:show": { file: "mcp/show.mjs", about: "Print each MCP tool's description and two sample replies, for reviewing wording" },
  "tokens:site": { file: "tokens/site.mjs", tsx: true, about: "Write the token reference (site.out/tokens/), the token CSS beside it, and the fonts" },
  "site:pages": { file: "site/pages.ts", tsx: true, about: "Write the design system's pages (site.pages) in the page shell, and the files they copy" },
  site: { file: "site/build.mjs", about: "Build the whole website: token reference, MCP server, pages, Storybook, copied folders, decks, llms.txt" },
  "site:serve": { file: "site/serve.mjs", inProcess: true, about: "Serve the built site at http://localhost:6008 (or the port given)" },
  "check:site": { file: "site/check.mjs", about: "Every page in headless Chrome: axe in every color mode, step-throughs by keyboard, phone width, links, menus" },
  "check:excerpts": { file: "site/check-excerpts.ts", tsx: true, about: "Every page's excerpts can still be read from their sources (without building the site)" },
  "docs:sync": { file: "docs/sync.ts", tsx: true, about: "Write the parts of the docs that come from data (docs.sync)" },
  "check:docs-sync": { file: "docs/sync.ts", tsx: true, args: ["--check"], about: "Fail if any generated part of the docs is out of date" },
  "check:release-date": { file: "checks/release-date.mjs", about: "The release placeholder is gone from every file that carries the release date" },
  "check:urls": { file: "checks/urls.ts", tsx: true, about: "Every address is written once, in the addresses module; documents link only its pages" },
  "check:decks": { file: "checks/decks.mjs", about: "Every .pptx and .pdf: banned terms (with a list), local paths, author and company metadata" },
  "check:terms": { file: "checks/terms.mjs", about: "Banned and restricted terms in every text file and the built site (lists by argument or environment)" },
  "check:paths": { file: "checks/paths.mjs", about: "Local paths and user folders in every text file and the built site" },
  "check:demo-session": { file: "checks/replay-record.mjs", tsx: true, about: "The replay record has no local path or unknown address, and the shape the replay page expects" },
  "demo:kit": { file: "release/demo-kit.mjs", about: "Build the demo kit (release.demoKit): the package, the MCP server, the data and the design in the template" },
  "demo:extract": { file: "release/demo-extract.ts", tsx: true, about: "Write the replay record from a demo session's transcript (--banned <file>; --out, --answers)" },
  "demo:transcript": { file: "release/demo-transcript.mjs", about: "Print a demo session's MCP calls and an isolation audit from its transcript (--json)" },
  "figma:fingerprint": { file: "release/figma-fingerprint.mjs", about: "Print the use_figma call that fingerprints a Figma file, or compare two fingerprints" },
  "check:parity": { file: "targets/check-parity.ts", tsx: true, about: "The code target's coded components follow their definitions and contract (React: the props; Angular: the declarations); every defined component is coded" },
  "check:css": { file: "targets/check-css.mjs", about: "Every design value in the code target's CSS is a token (React: .css and inline styles; Angular: .css, inline styles and templates)" },
  "check:examples": { file: "targets/check-examples.ts", tsx: true, about: "The examples (of the first target with targets.<id>.examples: React or Angular) import only what it allows, and use no internal class names (Angular: components by their selectors)" },
  "check:a11y": { file: "targets/storybook/check-a11y.mjs", about: "axe on every story of the built Storybook, in every color mode (and density, if asked; a part of a story id: only those)" },
  "check:interactions": { file: "targets/storybook/check-interactions.mjs", about: "Every story with a play function, in headless Chrome: fails if one throws or doesn't finish" },
  "check:docs": { file: "targets/storybook/check-docs.ts", tsx: true, about: "Every defined component (and the icons) has the Storybook Docs page its documentation link opens" },
  "angular:stub": { file: "targets/angular/stub.ts", tsx: true, about: "Write a new Angular component's .ts, .html, .css and .stories.ts from its definition and contract (never overwrites)" },
  package: { file: "targets/package.mjs", about: "Build and pack the code target's package (React: its Vite and tsc; Angular: its own ng-packagr; each run in the target's folder)" },
  "check:plugin": { file: "plugin/check.mjs", tsx: true, about: "The Figma plugin's manifest matches figma.plugin (and enables the private API for links into the file); pages, examples, pinned modes and aliases agree with the config" },
  "check:config": { builtIn: checkConfig, about: "Validate foundry.config.json against Foundry's schema" },
  typecheck: { builtIn: typecheck, config: false, about: "Type-check Foundry's own code and declarations (and, in Foundry's checkout, its plugin code), then the design system's content modules" },
  "test:plugin": { file: "plugin/test/run.mjs", config: false, about: "Foundry's pure tests (page planning, the variant grid, annotations, the header card, Web code syntax, check:css's container conditions, the stacked story grid), in Node: no Figma, no design system" },
};

function usage() {
  const width = Math.max(...Object.keys(COMMANDS).map((name) => name.length));
  return [
    "Usage: foundry [--config <file>] <command> [args]",
    "",
    "Commands:",
    ...Object.entries(COMMANDS).map(([name, command]) => `  ${name.padEnd(width)}  ${command.about}`),
  ].join("\n");
}

/** A path as the user would type it from the working folder, with forward slashes. */
const shown = (path) => (relative(process.cwd(), path) || path).split("\\").join("/");

/** Steps Foundry's messages or drawings name that aren't Foundry commands; `commands` may give a line for each. */
const STEPS = ["build-storybook", "build-plugin"];

function checkConfig({ file, config }) {
  // `commands`: each entry must name a Foundry command or one of the steps above, or no message would use it.
  const problems = Object.keys(config.commands ?? {})
    .filter((name) => !(name in COMMANDS) && !STEPS.includes(name))
    .map((name) => `commands names "${name}", which is neither a Foundry command nor a step its messages name (${STEPS.join(", ")})`);
  for (const problem of problems) console.error(`  ✗ ${problem}`);
  console.log(`${shown(file)}: format ${config.format} (${config.designSystem.name}), valid against ${shown(SCHEMA_FILE)} — ${problems.length} problem(s).`);
  return problems.length ? 1 : 0;
}

/**
 * The content modules a config can name, each with the format its default export must have: [field, path in the
 * config, Foundry's file that defines the format, the type].
 */
const CONTENT_MODULES = [
  ["ai.content", (c) => c.ai?.content, "format/ai.ts", "AiContent"],
  ["mcp.profile", (c) => c.mcp?.profile, "format/mcp.ts", "McpProfile"],
  ["tokens.dtcg.content", (c) => c.tokens?.dtcg?.content, "format/ai.ts", "DtcgContent"],
  ["site.pages", (c) => c.site?.pages, "site/types.ts", "PageList"],
  ["site.tokenSite", (c) => c.site?.tokenSite, "site/types.ts", "TokenSiteCopy"],
  ["docs.sync", (c) => c.docs?.sync, "docs/types.ts", "DocsFile[]"],
  ["release.replay.content", (c) => c.release?.replay?.content, "format/replay.ts", "ReplayContent"],
];

/** An import specifier for a TypeScript file, from a folder: relative when it can be, without the .ts extension. */
function specifier(from, file) {
  const rel = relative(from, file).split("\\").join("/").replace(/\.tsx?$/, "");
  return /^[A-Za-z]:|^\//.test(rel) ? rel : rel.startsWith(".") ? rel : `./${rel}`;
}

/**
 * Foundry's own code, and its declarations of the .mjs modules TypeScript imports (lib/declarations.mjs); in Foundry's
 * own checkout, its plugin code (every .ts file under plugin/) with Figma's typings, as a design system's plugin build
 * compiles it (tsconfig.plugin.json and the devDependency @figma/plugin-typings, neither in the package: an installed
 * copy says in one line that it skips this); then, when run inside a design system, the content modules its config
 * names (the AI export's words, the MCP profile, the DTCG
 * file's words, the site's page list and token reference words, the docs-sentence table, the replay record's words),
 * with Foundry's compiler settings: each module's default export is checked against its format, whether or not the
 * module declares its type.
 */
function typecheck() {
  const tsc = join(dirname(require.resolve("typescript/package.json")), "bin", "tsc");
  const run = (project) => spawnSync(process.execPath, [tsc, "--noEmit", "-p", project], { stdio: "inherit" }).status ?? 1;
  const own = run(join(foundry, "tsconfig.json"));
  if (own !== 0) return own;
  const stale = staleDeclarations();
  if (stale.length) {
    for (const file of stale) console.error(`  ✗ ${file} is out of date with its module (run npm run declarations in Foundry)`);
    return 1;
  }
  console.log("Foundry type-checks — 0 problem(s).");
  const pluginProject = join(foundry, "tsconfig.plugin.json");
  if (!existsSync(pluginProject)) {
    console.log("Foundry's plugin code is type-checked in Foundry's own checkout, with Figma's typings: skipped here.");
  } else {
    try {
      require.resolve("@figma/plugin-typings/package.json");
    } catch {
      console.error("  ✗ Figma's typings (@figma/plugin-typings, a devDependency) aren't installed: run npm ci in Foundry.");
      return 1;
    }
    const plugin = run(pluginProject);
    if (plugin !== 0) return plugin;
    console.log("Foundry's plugin code type-checks with Figma's typings (every .ts file under plugin/) — 0 problem(s).");
  }
  let loaded = null;
  try {
    loaded = loadConfig({ config: configOption });
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
  }
  const named = loaded ? CONTENT_MODULES.map(([field, pathOf, format, type]) => ({ field, path: pathOf(loaded.config), format, type })).filter((m) => m.path) : [];
  const modules = named.map((m) => resolve(loaded.root, m.path));
  if (!modules.length) return 0;
  const dir = mkdtempSync(join(tmpdir(), "foundry-typecheck-"));
  try {
    const project = join(dir, "tsconfig.json");
    // One file that assigns each module's default export to its format's type.
    const check = join(dir, "formats.ts");
    writeFileSync(
      check,
      named
        .map(({ field, format, type }, i) => {
          const typeName = type.replace(/\[\]$/, "");
          return [
            `// ${field}: ${shown(modules[i])} must default-export a ${type} (Foundry's ${format}).`,
            `import type { ${typeName} as Format${i} } from "${specifier(dir, join(foundry, format))}";`,
            `import module${i} from "${specifier(dir, modules[i])}";`,
            `export const checked${i}: Format${i}${type.endsWith("[]") ? "[]" : ""} = module${i};`,
          ].join("\n");
        })
        .join("\n") + "\n"
    );
    writeFileSync(project, JSON.stringify({ extends: join(foundry, "tsconfig.json"), compilerOptions: TSCONFIG_OPTIONS, files: [...modules, check], include: [] }));
    const status = run(project);
    if (status === 0) console.log(`${loaded.config.designSystem.name}'s content modules type-check against Foundry's formats (${modules.map(shown).join(", ")}) — 0 problem(s).`);
    return status;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
let configOption;
if (args[0] === "--config") {
  configOption = args[1];
  args.splice(0, 2);
}
const [name, ...rest] = args;
if (!name || name === "--help" || name === "-h") {
  console.log(usage());
  process.exit(name ? 0 : 1);
}
const command = COMMANDS[name];
if (!command) {
  console.error(`foundry: no command named "${name}".\n\n${usage()}`);
  process.exit(1);
}

let loaded = null;
if (command.config !== false) {
  try {
    loaded = loadConfig({ config: configOption });
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(`foundry: ${error.file ? shown(error.file) : "foundry.config.json"} can't be used (Foundry reads format ${FORMATS.join(", ")}):`);
    for (const problem of error.problems) console.error(`  ✗ ${problem}`);
    process.exit(1);
  }
}

if (command.builtIn) process.exit(command.builtIn(loaded ?? {}, rest));

const file = join(foundry, command.file);
if (command.inProcess) {
  // A server runs until it is stopped. As a child it would outlive a `foundry` ended by a signal on Linux and macOS
  // (a signal reaches only the process it is sent to), still holding its port and its output; in this process, it
  // stops with it. The file reads its arguments and FOUNDRY_CONFIG as it would as a child.
  if (loaded) process.env.FOUNDRY_CONFIG = loaded.file;
  process.argv = [process.argv[0], file, ...(command.args ?? []), ...rest];
  await import(pathToFileURL(file).href);
} else {
  const runner = command.tsx ? [require.resolve("tsx/cli"), file] : [file];
  const result = spawnSync(process.execPath, [...runner, ...(command.args ?? []), ...rest], {
    stdio: "inherit",
    env: loaded ? { ...process.env, FOUNDRY_CONFIG: loaded.file } : process.env,
  });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}
