// Compares the Angular components (the Angular target's coded table, targets.<id>.coded in foundry.config.json, of
// the target of kind "angular") with the component definitions (targets.<id>.definitions) and exits 1 if a coded
// component doesn't follow its definition and contract, or if a defined component has no coded counterpart. Each
// component's own declarations are read from its source and template (parity.ts); the contract
// (targets.<id>.contract) is also checked against the format's rules, and every definition's property names against
// the code name rule (codeNameProblems), first: a name that doesn't convert stops it.
//
// Usage: foundry check:parity   (it runs this for a design system whose code target is of kind "angular")

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ComponentDef } from "../../format/components";
import type { ComponentContract } from "../../format/contract";
import { angularTarget } from "./target.mjs";
import { codeNameProblems, contractProblems, parityProblems, readSource, type AngularComponent } from "./parity";

const { config, target, folder, path, fromFolder } = angularTarget();
const importFrom = async (file: string) => import(pathToFileURL(path(file)).href);
const COMPONENTS: Record<string, ComponentDef> = (await importFrom(target.definitions)).COMPONENTS;
const CONTRACT: Record<string, ComponentContract> = (await importFrom(target.contract)).CONTRACT;
const CODED: Record<string, AngularComponent> = (await importFrom(target.coded)).CODED;

// A property name that doesn't convert to a code name stops the check first, one line per property: every rule
// below converts names, so it would only add lines that follow from it.
const badNames = Object.entries(COMPONENTS).flatMap(([name, def]) => codeNameProblems(name, def, CONTRACT[name]));
if (badNames.length) {
  for (const problem of badNames) console.error(`  ✗ ${problem}`);
  process.exit(1);
}

const problems: string[] = [];
for (const [name, entry] of Object.entries(CODED)) {
  const def = COMPONENTS[name];
  const source = resolve(folder, entry.source);
  if (!def) problems.push(`${name}: coded, but ${target.definitions} has no such component`);
  else if (!existsSync(source)) problems.push(`${name}: ${entry.source} doesn't exist`);
  else {
    const read = readSource(readFileSync(source, "utf8"));
    let template = read.template;
    if (read.templateUrl !== undefined) {
      const file = resolve(dirname(source), read.templateUrl);
      if (existsSync(file)) template = readFileSync(file, "utf8");
      else problems.push(`${name}: its templateUrl ${read.templateUrl} doesn't exist`);
    }
    problems.push(...parityProblems(name, def, entry, CONTRACT[name], config.tokens.prefix, read, template));
    problems.push(...contractProblems(name, def, CONTRACT[name]));
  }
}
for (const name of Object.keys(COMPONENTS)) {
  if (!(name in CODED)) problems.push(`${name}: defined, but not coded (add it to ${fromFolder(target.coded)} when it is built)`);
}
for (const name of Object.keys(CONTRACT)) {
  if (!(name in COMPONENTS)) problems.push(`${name}: in ${target.contract}, but ${target.definitions} has no such component`);
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
const coded = Object.keys(COMPONENTS).filter((name) => name in CODED).length;
console.log(`${coded} of ${Object.keys(COMPONENTS).length} components coded and compared with their definitions — ${problems.length} problem(s).`);
process.exit(problems.length ? 1 : 0);
