// The code targets of foundry.config.json (`targets`): each entry has a kind ("react" today) and a folder. Commands
// that belong to one kind find its target by kind; the Storybook checks find the target that has a Storybook. Every
// path in the config is relative to the config's folder; the target's own tools (npm, npx, Vite, tsc, Storybook) run
// in the target's folder.

import { relative, resolve } from "node:path";
import { loadConfig } from "../config/load.mjs";

/**
 * A target entry with helpers for its paths.
 * @param {string} root the config's folder
 * @param {any} config
 * @param {string} id the target's key under `targets`
 * @param {any} target
 */
function withPaths(root, config, id, target) {
  const folder = resolve(root, target.folder);
  return {
    root,
    config,
    id,
    target,
    /** The target's folder, absolute. */
    folder,
    /** A config path, absolute. */
    path: (file) => resolve(root, file),
    /** A config path as seen from the target's folder, with forward slashes ("ui/src/styles/tokens.css" → "src/styles/tokens.css"). */
    fromFolder: (file) => relative(folder, resolve(root, file)).replace(/\\/g, "/"),
  };
}

/**
 * The first target of a kind, or null if the config has none.
 * @param {string} kind "react"
 */
export function codeTarget(kind, options = {}) {
  const { root, config } = loadConfig(options);
  const found = Object.entries(config.targets ?? {}).find(([, target]) => target.kind === kind);
  return found ? withPaths(root, config, found[0], found[1]) : null;
}

/** The first target that has a Storybook (`targets.<id>.storybook`), or null if none has one. */
export function storybookTarget(options = {}) {
  const { root, config } = loadConfig(options);
  const found = Object.entries(config.targets ?? {}).find(([, target]) => target.storybook);
  return found ? withPaths(root, config, found[0], found[1]) : null;
}
