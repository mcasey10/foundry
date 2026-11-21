// Writes the design tokens in the Design Tokens (DTCG) format (dtcg.ts) without a code target: the same file the AI
// export writes as tokens.dtcg.json, for a design system that has no AI export yet. Its words come from
// `tokens.dtcg.content` (a module default-exporting format/ai.ts's DtcgContent), else from the AI export's content
// (`ai.content`, its `dtcg`); its extension key from `tokens.dtcg.extensionKey`, else `ai.extensionKey`. It is written
// to the file given, else `tokens.dtcg.out`, else dist/tokens.dtcg.json, from the design system's root.
//
// Usage: foundry tokens:dtcg [file]

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadConfig } from "../config/load.mjs";
import type { FoundryConfig } from "../config/types";
import type { DtcgContent } from "../format/ai";
import { buildDtcg } from "./dtcg";

const loaded = loadConfig();
const root: string = loaded.root;
const config = loaded.config as FoundryConfig;
const dtcg = config.tokens.dtcg ?? {};

/** Stops the command with one line: something the file needs is missing. */
function missing(message: string): never {
  console.error(`The DTCG token file can't be built: ${message}.`);
  process.exit(1);
}

const importFrom = async (file: string) => import(pathToFileURL(resolve(root, file)).href);
async function words(): Promise<DtcgContent> {
  if (dtcg.content) return (await importFrom(dtcg.content)).default;
  if (config.ai?.content) return (await importFrom(config.ai.content)).default.dtcg;
  return missing("foundry.config.json names no words for it (tokens.dtcg.content, or ai.content)");
}

const extensionKey = dtcg.extensionKey ?? config.ai?.extensionKey ?? missing("foundry.config.json names no extension key (tokens.dtcg.extensionKey, or ai.extensionKey)");
const tokens = JSON.parse(readFileSync(resolve(root, config.tokens.file), "utf8"));
const file = buildDtcg(tokens, config, await words(), extensionKey);
const out = process.argv[2] ? resolve(process.argv[2]) : resolve(root, dtcg.out ?? "dist/tokens.dtcg.json");
mkdirSync(dirname(out), { recursive: true });
// The AI export's serialization, so the two files are byte for byte the same.
writeFileSync(out, JSON.stringify(file, null, 2) + "\n");

/** The tokens in a group: every object with a $value under it. */
const count = (node: unknown): number =>
  typeof node !== "object" || node === null ? 0 : "$value" in node ? 1 : Object.entries(node).reduce((n, [key, child]) => n + (key.startsWith("$") ? 0 : count(child)), 0);
const modes = (file.$extensions[extensionKey] as { modes: Record<string, string[]> }).modes;
const groups = Object.keys(file).filter((key) => !key.startsWith("$"));
console.log(
  `Wrote ${relative(process.cwd(), out).split("\\").join("/")} (${count(file)} tokens in ${groups.length} groups` +
    `${Object.keys(modes).length ? `; modes: ${Object.entries(modes).map(([group, names]) => `${group} ${names.join(", ")}`).join("; ")}` : ""}).`
);
