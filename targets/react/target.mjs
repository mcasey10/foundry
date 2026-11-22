// The React target of foundry.config.json: the entry under `targets` whose kind is "react" (the first, if there are
// several), with helpers for its paths (codeTarget, ../target.mjs). Every path in the config is relative to the
// config's folder; the target's own tools (npm, npx, Vite, tsc, Storybook) run in the target's folder.

import { codeTarget } from "../target.mjs";

/** @returns {NonNullable<ReturnType<typeof codeTarget>>} */
export function reactTarget(options = {}) {
  const found = codeTarget("react", options);
  if (!found) throw new Error('foundry.config.json has no target of kind "react" (targets)');
  return found;
}
