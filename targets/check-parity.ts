// foundry check:parity: runs the parity check of the design system's code target, by the target's kind. The code
// target is the first entry under `targets` with a coded table (`coded`): kind "react" runs react/check-parity.ts
// (the props the React mapping derives), kind "angular" runs angular/check-parity.ts (the component's own
// declarations, read from its source).

import { loadConfig } from "../config/load.mjs";

const { config } = loadConfig();
const found = Object.entries(config.targets ?? {}).find(([, target]: [string, any]) => target.coded) as [string, { kind: string }] | undefined;
if (!found) {
  console.error("foundry.config.json has no code target with a coded table (targets.<id>.coded): there is nothing to compare.");
  process.exit(1);
}
const [id, { kind }] = found;
if (kind === "react") await import("./react/check-parity");
else if (kind === "angular") await import("./angular/check-parity");
else {
  console.error(`targets.${id} is of kind "${kind}": check:parity knows the kinds "react" and "angular".`);
  process.exit(1);
}
