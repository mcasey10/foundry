// The export, as bundled: a copy of the design system's ai/ made by the build, with the shapes the tools rely on,
// and the settings the server takes from foundry.config.json. The server reads nothing from disk at run time.
// "@foundry-mcp/data" (the copy) and "@foundry-mcp/config" (foundry.config.json) are aliases the build, the
// type-check and the tests resolve to the design system's own files.

import componentsJson from "@foundry-mcp/data/components.json";
import guidelinesJson from "@foundry-mcp/data/guidelines.json";
import indexJson from "@foundry-mcp/data/index.json";
import metaJson from "@foundry-mcp/data/meta.json";
import tokensJson from "@foundry-mcp/data/tokens.dtcg.json";
import { ai, mcp, tokens } from "@foundry-mcp/config";

export interface Related {
  type: string;
  name: string;
  file?: string;
  id?: string;
  url?: string;
}

/** One member of a code block: a React prop, or an Angular input, model, output or content slot. */
export interface CodeMember {
  name: string;
  note?: string;
  /** An Angular model's event's note. */
  eventNote?: string;
}

/**
 * A component's block for one code target (the AI export writes one per ai.codeTargets entry, under its kind; the tools
 * read the one mcp.codeBlock names): the component in code, its source, and its members. React's block lists props;
 * an Angular block lists inputs, models, outputs and content slots, with its selector.
 */
export interface CodeBlock {
  component: string;
  source: string;
  props?: CodeMember[];
  selector?: string;
  inputs?: CodeMember[];
  models?: CodeMember[];
  outputs?: CodeMember[];
  content?: CodeMember[];
  states: unknown[];
  figmaOnly: unknown[];
}

export interface ComponentEntry {
  id: string;
  name: string;
  description: string;
  details: string;
  useWhen: string;
  dontUseWhen: string;
  related: Related[];
  figma: Record<string, unknown>;
  storybook: string;
  /** The code blocks, by kind ("react", "angular"): CodeBlock. */
  [codeBlock: string]: unknown;
}

export interface IconEntry extends ComponentEntry {
  /** "Icon/check", "Icon/minus", … */
  names: string[];
}

export interface Section {
  id: string;
  name: string;
  summary: string;
  table?: { headers: string[]; rows: string[][] };
  rules: { term: string; text: string }[];
  doDont: { title: string; do: string; dont: string }[];
}

export interface Pattern {
  id: string;
  name: string;
  summary: string;
  useWhen: string;
  dontUseWhen: string;
  steps: { number: number; label: string; note: string }[];
}

/** A group or a token in the DTCG tree: a token has $value. */
export type TokenNode = { [key: string]: any };

export const META = metaJson as { version: string; exportVersion: string; released: string; hash: string };
/**
 * How an application gets and uses the components: the package's name, then the design system's own block
 * (its AI content's `index().package`: Sterling's has install, note, styles, components, types, color mode and density).
 * The server passes it on as it is.
 */
export interface PackageInfo {
  name: string;
  [field: string]: unknown;
}
export const INDEX = indexJson as {
  name: string; summary: string; version: string; released: string; howToUse: string[]; package: PackageInfo; llmsTxt: { guidance: string[] };
};
export const COMPONENTS = (componentsJson as { components: ComponentEntry[] }).components;
/** The shared Icon entry, or undefined when the design system has no icons (its export has no entry). */
export const ICONS: IconEntry | undefined = (componentsJson as unknown as { icons?: IconEntry }).icons;
/** Every icon's full name ("Icon/check"), or none. */
export const ICON_NAMES: string[] = ICONS?.names ?? [];
export const SECTIONS = (guidelinesJson as { sections: Section[] }).sections;
export const PATTERNS = (guidelinesJson as { patterns: Pattern[] }).patterns;
export const TOKENS = tokensJson as TokenNode;
/** The key of the design system's own data in a token's $extensions (ai.extensionKey). */
export const EXTENSION: string = ai.extensionKey;
/** The block of each component entry the tools read (mcp.codeBlock). Replies keep the block under its own key. */
export const CODE_BLOCK: string = mcp.codeBlock;
/** The name a client registers the server under (mcp.serverName). */
export const SERVER_NAME: string = mcp.serverName;
/** The design system's code prefix (tokens.prefix): a word search never matches on. */
export const PREFIX: string = tokens.prefix;
