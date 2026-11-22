// foundry check:css: runs the raw-value check of the design system's code target, by the target's kind. The code
// target is the first entry under `targets` with a `css` section: kind "react" runs react/check-css.mjs (.css files
// and inline styles in .tsx files), kind "angular" runs angular/check-css.mjs (.css files, inline `styles` and
// templates). The rules for a stylesheet are the same for both (css-rules.mjs).

import { loadConfig } from "../config/load.mjs";

const { config } = loadConfig();
/** @type {[string, { kind: string }] | undefined} */
const found = Object.entries(config.targets ?? {}).find(([, target]) => target.css);
if (!found) {
  console.error("foundry.config.json has no code target with a css section (targets.<id>.css): there is nothing to scan.");
  process.exit(1);
}
const [id, { kind }] = found;
if (kind === "react") await import("./react/check-css.mjs");
else if (kind === "angular") await import("./angular/check-css.mjs");
else {
  console.error(`targets.${id} is of kind "${kind}": check:css knows the kinds "react" and "angular".`);
  process.exit(1);
}
