// How a page shows a moded collection's modes, from foundry.config.json and the token file, both passed in. No imports
// but the name rule, so Node scripts (tokens/load.mjs) and browser code (a Storybook preview, targets/storybook/
// preview.mjs) read the config the same way.

import { namesFor } from "./names.mjs";

/**
 * A collection's modes: its group's $modes, or the fixed list the config gives.
 * @param {any} tokens the token file
 * @param {any} collection a collection of the config (tokens.collections)
 * @returns {string[]}
 */
export const modesIn = (tokens, collection) => (collection.modes === "$modes" ? tokens[collection.group].$modes : collection.modes);

/**
 * The mode a collection's values default to.
 * @param {any} tokens
 * @param {any} collection
 * @returns {string}
 */
export const defaultModeIn = (tokens, collection) => (collection.defaultMode === "first" ? modesIn(tokens, collection)[0] : collection.defaultMode);

/**
 * A collection of the config, by its group in the token file.
 * @param {any} config foundry.config.json
 * @param {string} group
 * @returns {any}
 */
export function collectionIn(config, group) {
  const found = config.tokens.collections.find((/** @type {any} */ c) => c.group === group);
  if (!found) throw new Error(`foundry.config.json has no collection for the token group "${group}"`);
  return found;
}

/**
 * How a page shows a moded collection's modes (its `css.groups` selectors), for code that sets or reads the color
 * mode: the attribute every mode sets on the root element (`data-theme`), and per mode, in order, the attribute's
 * value, its media query (if any), and the color scheme (`prefers-color-scheme`) that selects it when the attribute
 * isn't set. A mode with no media query is "light", or "dark" when another mode's query is the light one.
 * @param {any} config foundry.config.json
 * @param {any} tokens the token file
 * @param {any} collection
 * @returns {{ attribute: string, modes: { mode: string, value: string, media: string | null, scheme: string }[], current: string }}
 *   `current` is a browser expression for the value of the mode a page is in: the attribute's, else that of the mode
 *   whose media query matches, else the default mode's.
 */
export function colorModes(config, tokens, collection) {
  const selectors = config.css.groups[collection.group]?.modes ?? {};
  const names = modesIn(tokens, collection);
  for (const mode of names) {
    if (!selectors[mode]?.attribute) throw new Error(`foundry.config.json has no css.groups.${collection.group}.modes.${mode}.attribute: the color switch sets one on the page`);
  }
  const attributes = [...new Set(names.map((mode) => selectors[mode].attribute.name))];
  if (attributes.length > 1) throw new Error(`css.groups.${collection.group}.modes set ${attributes.join(" and ")}: every mode needs the same attribute`);
  const schemeOf = (/** @type {string | undefined} */ media) => /prefers-color-scheme:\s*(\w+)/.exec(media ?? "")?.[1] ?? null;
  const claimed = names.map((mode) => schemeOf(selectors[mode].media));
  const modes = names.map((mode, i) => ({
    mode,
    value: selectors[mode].attribute.value,
    media: selectors[mode].media ?? null,
    scheme: claimed[i] ?? (claimed.includes("light") ? "dark" : "light"),
  }));
  const fallback = JSON.stringify(modes.find((m) => m.mode === defaultModeIn(tokens, collection))?.value ?? modes[0].value);
  const byMedia = modes.filter((m) => m.media).reduceRight((rest, m) => `(matchMedia(${JSON.stringify(m.media)}).matches ? ${JSON.stringify(m.value)} : ${rest})`, fallback);
  return { attribute: attributes[0], modes, current: `(document.documentElement.getAttribute(${JSON.stringify(attributes[0])}) || ${byMedia})` };
}

/**
 * How a page shows a moded collection's modes with classes (a density): per mode, in order, the class an ancestor
 * carries for it (its `css.groups` selector's `class`, with the code prefix), or null for the mode on `:root`, which
 * needs none.
 * @param {any} config foundry.config.json
 * @param {any} tokens the token file
 * @param {any} collection
 * @returns {{ mode: string, className: string | null }[]}
 */
export function classModes(config, tokens, collection) {
  const selectors = config.css.groups[collection.group]?.modes ?? {};
  const { cssClass } = namesFor(config.tokens.prefix);
  return modesIn(tokens, collection).map((mode) => {
    const selector = selectors[mode];
    if (selector?.class) return { mode, className: cssClass(selector.class.replace("{mode}", mode)) };
    if (selector?.root) return { mode, className: null };
    throw new Error(`foundry.config.json has no css.groups.${collection.group}.modes.${mode}.class: each mode but the one on :root needs a class`);
  });
}
