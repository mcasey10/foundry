// Compiler options for the tsconfigs Foundry writes to a temporary folder (the design system's type-checks), so they
// work whether Foundry is a repository's root or installed as a package under node_modules/:
//   typeRoots             the @types folder that @types/node actually resolves from, seen from Foundry: Foundry's own
//                         node_modules/@types, or the installer's when npm hoists Foundry's dependencies there;
//   maxNodeModuleJsDepth  TypeScript reads no JavaScript under node_modules/ by default, so Foundry's own .mjs files
//                         would have no types there; 10 follows every chain of Foundry's own imports.

import { createRequire } from "node:module";
import { dirname } from "node:path";

export const TSCONFIG_OPTIONS = {
  typeRoots: [dirname(dirname(createRequire(import.meta.url).resolve("@types/node/package.json")))],
  maxNodeModuleJsDepth: 10,
};
