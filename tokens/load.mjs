// Shared token helpers for Foundry's token tools (token CSS, contrast check, token check, diagrams) and the design
// system's token site. No dependencies. Reads the token file named in foundry.config.json, resolves color aliases
// to hex per mode, and evaluates the WCAG contrast rules in its contrast group. Every path comes from the config's
// folder, the design system's root.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "../config/load.mjs";

/** The design system: { file, root, config }, from the nearest foundry.config.json (or FOUNDRY_CONFIG). */
export const DESIGN_SYSTEM = loadConfig();
const { root, config } = DESIGN_SYSTEM;
export const DEFAULT_TOKENS_PATH = resolve(root, config.tokens.file);

/** Minimum ratio per rule level; exempt pairs are reported only. */
export const THRESHOLDS = config.tokens.contrast.levels;

export function loadTokens(path = DEFAULT_TOKENS_PATH) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Entries of a token group without "$" metadata keys. */
export const entries = (group) => Object.entries(group).filter(([k]) => !k.startsWith("$"));

/** A collection of the config, by its group in the token file. */
export function collectionOf(group) {
  const found = config.tokens.collections.find((c) => c.group === group);
  if (!found) throw new Error(`foundry.config.json has no collection for the token group "${group}"`);
  return found;
}
/** A collection's modes: its group's $modes, or the fixed list the config gives. */
export const modesOf = (tokens, collection) => (collection.modes === "$modes" ? tokens[collection.group].$modes : collection.modes);
/** The mode a collection's values default to. */
export const defaultModeOf = (tokens, collection) => (collection.defaultMode === "first" ? modesOf(tokens, collection)[0] : collection.defaultMode);
/**
 * How a page shows a moded collection's modes (its `css.groups` selectors), for code that sets or reads the color
 * mode: the attribute every mode sets on the root element (`data-theme`), and per mode, in order, the attribute's
 * value, its media query (if any), and the color scheme (`prefers-color-scheme`) that selects it when the attribute
 * isn't set. A mode with no media query is "light", or "dark" when another mode's query is the light one.
 * @returns {{ attribute: string, modes: { mode: string, value: string, media: string | null, scheme: string }[], current: string }}
 *   `current` is a browser expression for the value of the mode a page is in: the attribute's, else that of the mode
 *   whose media query matches, else the default mode's.
 */
export function colorModesOf(tokens, collection) {
  const selectors = config.css.groups[collection.group]?.modes ?? {};
  const names = modesOf(tokens, collection);
  for (const mode of names) {
    if (!selectors[mode]?.attribute) throw new Error(`foundry.config.json has no css.groups.${collection.group}.modes.${mode}.attribute: the color switch sets one on the page`);
  }
  const attributes = [...new Set(names.map((mode) => selectors[mode].attribute.name))];
  if (attributes.length > 1) throw new Error(`css.groups.${collection.group}.modes set ${attributes.join(" and ")}: every mode needs the same attribute`);
  const schemeOf = (media) => /prefers-color-scheme:\s*(\w+)/.exec(media ?? "")?.[1] ?? null;
  const claimed = names.map((mode) => schemeOf(selectors[mode].media));
  const modes = names.map((mode, i) => ({
    mode,
    value: selectors[mode].attribute.value,
    media: selectors[mode].media ?? null,
    scheme: claimed[i] ?? (claimed.includes("light") ? "dark" : "light"),
  }));
  const fallback = JSON.stringify(modes.find((m) => m.mode === defaultModeOf(tokens, collection))?.value ?? modes[0].value);
  const byMedia = modes.filter((m) => m.media).reduceRight((rest, m) => `(matchMedia(${JSON.stringify(m.media)}).matches ? ${JSON.stringify(m.value)} : ${rest})`, fallback);
  return { attribute: attributes[0], modes, current: `(document.documentElement.getAttribute(${JSON.stringify(attributes[0])}) || ${byMedia})` };
}
/** The collection the contrast rules test, and whose aliases resolveColor follows. */
export const COLOR = collectionOf(config.tokens.contrast.collection);

/** { "neutral/50": "#F7F8FA", ... } */
export function flattenPrimitives(tokens) {
  const out = {};
  for (const collection of config.tokens.collections.filter((c) => c.shape === "ramps")) {
    for (const [ramp, steps] of Object.entries(tokens[collection.group])) {
      for (const [step, hex] of Object.entries(steps)) out[`${ramp}/${step}`] = hex;
    }
  }
  return out;
}

/** "{blue/600}" → "blue/600"; anything else → null. */
export const aliasOf = (raw) => /^\{(.+)\}$/.exec(String(raw))?.[1] ?? null;

/** Resolves a Color token for a mode to { hex, alias }. */
export function resolveColor(tokens, primitives, name, mode) {
  const token = tokens[COLOR.group][name];
  if (!token || name.startsWith("$")) throw new Error(`Unknown color token: ${name}`);
  const raw = token[mode];
  if (raw === undefined) throw new Error(`Token ${name} has no value for mode ${mode}`);
  const alias = aliasOf(raw);
  if (!alias) return { hex: raw, alias: null };
  const hex = primitives[alias];
  if (!hex) throw new Error(`Token ${name} (${mode}) aliases unknown primitive ${alias}`);
  return { hex, alias };
}

export function luminance(hex) {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The contrast rules in the token file's contrast group. */
export const contrastRules = (tokens) => tokens[config.tokens.contrast.group].rules;

/**
 * Every foreground × background pair of every rule, in every mode of the tested collection:
 * [{ mode, rule, level, min, fg, bg, fgHex, bgHex, ratio, pass, exempt }]
 */
export function evaluateContrast(tokens) {
  const primitives = flattenPrimitives(tokens);
  const results = [];
  for (const mode of modesOf(tokens, COLOR)) {
    for (const rule of contrastRules(tokens)) {
      const min = THRESHOLDS[rule.level];
      if (min === undefined) throw new Error(`Unknown level "${rule.level}" in rule "${rule.name}"`);
      for (const fg of rule.foreground) {
        for (const bg of rule.background) {
          const fgHex = resolveColor(tokens, primitives, fg, mode).hex;
          const bgHex = resolveColor(tokens, primitives, bg, mode).hex;
          const ratio = contrast(fgHex, bgHex);
          results.push({
            mode, rule: rule.name, level: rule.level, min, fg, bg, fgHex, bgHex, ratio,
            pass: min === null || ratio >= min, exempt: min === null,
          });
        }
      }
    }
  }
  return results;
}
