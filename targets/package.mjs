#!/usr/bin/env node
// foundry package: builds and packs the package of the first code target that has one (targets.<id>.package), by its
// kind: a React target's with its Vite and tsc (react/package.mjs), an Angular target's with its own ng-packagr
// (angular/package.mjs). Each script finds its own target, the first of its kind.
//
// Usage: foundry package

import { loadConfig } from "../config/load.mjs";

const { config } = loadConfig();
const found = Object.values(config.targets ?? {}).find((target) => target.package);
if (!found) {
  console.error("foundry package: no code target has a package (targets.<id>.package).");
  process.exit(1);
}
if (found.kind !== "react" && found.kind !== "angular") {
  console.error(`foundry package: a code target of kind "${found.kind}" has no package build (react or angular).`);
  process.exit(1);
}
await import(found.kind === "angular" ? "./angular/package.mjs" : "./react/package.mjs");
