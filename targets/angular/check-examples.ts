// Examples check for an Angular target (targets.<id>.examples in foundry.config.json, on the target of kind "angular"):
// every .ts, .html and .css file in the examples folder (stories, .stories.ts, are left out, as React's are) follows
// examples.ts's rules: imports only from `allowImports` and the example's own files; the design system's components
// used by their selectors, which come from the coded table and the contract (targets.<id>.coded and .contract), never by
// their own class names, other than those `allowClassPrefixes` allows. Exit 1 on any problem.
//
// Usage: foundry check:examples   (it runs this when the first target with examples is of kind "angular")

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import type { ComponentContract } from "../../format/contract";
import { angularTarget } from "./target.mjs";
import { exampleFileProblems } from "./examples";
import { selectorFor } from "./mapping";

const { config, target, folder, path } = angularTarget();
if (!target.examples) {
  console.error(`targets.${Object.keys(config.targets).find((id) => config.targets[id] === target)} has no examples: there is nothing to check.`);
  process.exit(1);
}
if (!target.coded) {
  console.error("check:examples reads the components' selectors from the coded table, and the Angular target has none (coded).");
  process.exit(1);
}
const { folder: examplesFolder, allowImports, allowClassPrefixes } = target.examples;
const importFrom = async (file: string) => import(pathToFileURL(path(file)).href);
const CODED: Record<string, unknown> = (await importFrom(target.coded)).CODED;
const CONTRACT: Record<string, ComponentContract & { host?: string }> = target.contract ? (await importFrom(target.contract)).CONTRACT : {};
const selectors = Object.keys(CODED).map((name) => selectorFor(config.tokens.prefix, name, CONTRACT[name]?.host));

const examples = path(examplesFolder);
const files = readdirSync(examples, { recursive: true })
  .map((f) => join(examples, String(f)))
  .filter((f) => /\.(ts|html|css)$/.test(f) && !/\.stories\.ts$/.test(f))
  .sort();
const rules = { prefix: config.tokens.prefix, designSystem: config.designSystem.name, allowImports, allowClassPrefixes, selectors };

const problems: string[] = [];
for (const file of files) {
  const where = relative(folder, file).split(sep).join("/");
  const outside = (spec: string) => !resolve(dirname(file), spec).startsWith(examples + sep);
  problems.push(...exampleFileProblems(where, readFileSync(file, "utf8"), rules, outside));
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
console.log(
  `${files.length} example files checked: imports from ${allowImports.join(", ")} and their own folder only, ${config.designSystem.name}'s components by their selectors (${selectors.length}) — ${problems.length} problem(s).`
);
process.exit(problems.length ? 1 : 0);
