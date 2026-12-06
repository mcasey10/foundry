// Web code syntax (figma.codeSyntax.web): each published variable's code name in Figma is its CSS custom property,
// var(--<prefix>-<name>), by the rule tokens:css uses (tokens/names.mjs, with css.groups' name patterns), so a developer
// reading a variable in Dev Mode sees the name the token CSS defines. Unpublished variables (Primitives) get none.
// Pure: no Figma calls. The variables build (variables.ts) writes what webCodeSyntax gives, only where it differs; the
// library check (checks.ts) compares with codeSyntaxProblems; check:plugin runs codeSyntaxPlanProblems; Node tests all
// three (plugin/test/codeSyntax.test.ts).

import { namesFor } from "../../tokens/names.mjs";

/** What the rule reads from the config: the code prefix (tokens.prefix) and the token CSS's groups (css). */
export interface CodeSyntaxConfig {
  prefix: string;
  rootOrder: readonly string[];
  groups: Record<string, { name: string }>;
}

/** A collection as the rule reads it (tokens.collections). */
export interface CodeSyntaxCollection {
  name: string;
  group: string;
  published?: boolean;
}

/**
 * A variable's Web code syntax: the group "space" (CSS name pattern "space/{name}") and the variable "container/480"
 * give "var(--tin-space-container-480)". Undefined when tokens:css writes no custom property for the group (no
 * css.groups entry, or not in css.rootOrder).
 */
export function webCodeSyntax(config: CodeSyntaxConfig, group: string, name: string): string | undefined {
  const pattern = config.groups[group]?.name;
  if (pattern === undefined || !config.rootOrder.includes(group)) return undefined;
  return `var(${namesFor(config.prefix).cssVar(pattern.replace("{name}", name))})`;
}

/** Published collections whose variables can't get a Web code syntax: tokens:css writes no custom property for them. */
export function codeSyntaxPlanProblems(config: CodeSyntaxConfig, collections: readonly CodeSyntaxCollection[]): string[] {
  const problems: string[] = [];
  for (const c of collections.filter((x) => x.published)) {
    if (!config.groups[c.group]) {
      problems.push(`figma.codeSyntax.web: the published collection ${c.name} (token group "${c.group}") has no css.groups entry, so its variables have no CSS name`);
    } else if (!config.rootOrder.includes(c.group)) {
      problems.push(`figma.codeSyntax.web: the published collection ${c.name} (token group "${c.group}") isn't in css.rootOrder, so tokens:css writes no custom property for it`);
    }
  }
  return problems;
}

/** One variable as the library check reads it: "Collection/name", whether it's published, its Web code syntax, the expected one. */
export interface VariableCodeSyntax {
  key: string;
  published: boolean;
  web: string | undefined;
  expected: string | undefined;
}

/** The library check: every published variable's Web code syntax is its CSS custom property; an unpublished one has none. */
export function codeSyntaxProblems(variables: readonly VariableCodeSyntax[]): string[] {
  const problems: string[] = [];
  for (const v of variables) {
    if (v.published && v.web !== v.expected) {
      problems.push(`${v.key}: Web code syntax is ${v.web === undefined ? "missing" : `"${v.web}"`}, expected "${v.expected}" (its CSS custom property)`);
    } else if (!v.published && v.web !== undefined) {
      problems.push(`${v.key} is unpublished but has the Web code syntax "${v.web}"; an unpublished variable has none`);
    }
  }
  return problems;
}
