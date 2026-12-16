// foundry check:examples: runs the examples check of the first target that has examples (targets.<id>.examples), by
// the target's kind: "react" runs react/check-examples.mjs (unchanged since React was the only kind), "angular" runs
// angular/check-examples.ts.

import { loadConfig } from "../config/load.mjs";

const { config } = loadConfig();
const found = Object.entries(config.targets ?? {}).find(([, target]: [string, any]) => target.examples) as [string, { kind: string }] | undefined;
if (!found) {
  console.error("foundry.config.json has no target with examples (targets.<id>.examples): there is nothing to check.");
  process.exit(1);
}
const [id, { kind }] = found;
if (kind === "react") await import("./react/check-examples.mjs");
else if (kind === "angular") await import("./angular/check-examples");
else {
  console.error(`targets.${id} is of kind "${kind}": check:examples knows the kinds "react" and "angular".`);
  process.exit(1);
}
