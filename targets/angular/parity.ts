// Parity between the Figma library and the Angular components. Both are built from the design system's component
// definitions (targets.<id>.definitions of the target of kind "angular"); this module reads a component's own
// declarations and reports where they don't follow its definition and contract under the Angular mapping
// (mapping.ts). Unlike React's check, which compares the props the mapping derives, it reads what the source
// declares:
//
//   • the class the coded table names is exported, and its selector is <prefix>-<kebab leaf> (cu-button), or, with
//     the contract's host, that name as an attribute on the host element (tr[cu-fund-row]);
//   • each expected member is declared in its form: input(), model() for a two-way pair, output() under the event's
//     own name, and <ng-content> (select="[name]" for a named slot) in the template;
//   • each variant input is typed VariantValue<"Name", "Axis">, and `disabled` uses transform: booleanAttribute;
//   • no `state` input; no @Input() / @Output() decorators (signal inputs only, so this check can read them);
//   • nothing is declared that the definition and contract don't give, except the native inputs the coded table
//     lists for the component (`nativeInputs`: attributes of the element inside, such as name or autocomplete).
// The contract's own rules and the code name rule are React's (contractProblems, codeNameProblems, ../react/parity.ts):
// they are target-neutral.

import type { ComponentDef } from "../../format/components";
import type { ComponentContract } from "../../format/contract";
import { angularMembers, selectorFor } from "./mapping";

export { codeNameProblems, contractProblems } from "../react/parity";

/** A coded component's entry in the design system's coded table (angular/src/coded.ts, exports CODED). */
export interface AngularComponent {
  /** The component's class, as its source file exports it. */
  component: string;
  /** The component's source file, relative to the target's folder. */
  source: string;
  /** Inputs that pass a native attribute to the element inside (name, autocomplete): allowed, not design members. */
  nativeInputs?: readonly string[];
}

/** One member a component's source declares. */
export interface Declaration {
  /** The public name (an alias, when it has one). */
  name: string;
  kind: "input" | "model" | "output";
  required: boolean;
  /** The type argument's text, if it has one: "VariantValue<\"Controls/Button\", \"Kind\">". */
  type?: string;
  /** The call's arguments' text. */
  args: string;
}

/** What check:parity reads from a component's source. */
export interface ComponentSource {
  declarations: Declaration[];
  /** Exported class names. */
  classes: string[];
  selector?: string;
  templateUrl?: string;
  /** An inline template's text. */
  template?: string;
  /** The decorators the check can't read (@Input, @Output), by name. */
  decorators: string[];
}

/** The text with comments blanked out (line breaks kept), leaving strings alone. */
function withoutComments(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; ) {
    const c = text[i];
    if (c === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") (out += " "), i++;
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end < 0 ? text.length : end + 2;
      out += text.slice(i, stop).replace(/[^\n]/g, " ");
      i = stop;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else (out += c), i++;
  }
  return out;
}

/** The index just after the bracket that closes the one at `start` ("<" or "("), skipping strings; -1 if none. */
function closing(text: string, start: number): number {
  const open = text[start];
  const close = open === "<" ? ">" : ")";
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      i = j;
    } else if (c === open || (open === "(" && c === "{")) depth++;
    else if (c === close || (open === "(" && c === "}")) {
      // An arrow's "=>" inside a type argument isn't a closing bracket.
      if (c === ">" && text[i - 1] === "=") continue;
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

const squash = (text: string) => text.replace(/\s+/g, " ").replace(/'/g, '"').trim();

/** Reads the declarations, exported classes, selector and template of a component's source. */
export function readSource(sourceText: string): ComponentSource {
  const code = withoutComments(sourceText);
  const declarations: Declaration[] = [];
  const field = /(?:^|[\s;{])(?:(?:readonly|public|protected|private)\s+)*([A-Za-z_$][\w$]*)\s*=\s*(input|model|output)(\.required)?\s*(?=[<(])/g;
  for (const match of code.matchAll(field)) {
    let at = match.index + match[0].length;
    let type: string | undefined;
    if (code[at] === "<") {
      const end = closing(code, at);
      if (end < 0) continue;
      type = squash(code.slice(at + 1, end - 1));
      at = end;
      while (/\s/.test(code[at])) at++;
    }
    if (code[at] !== "(") continue;
    const end = closing(code, at);
    if (end < 0) continue;
    const args = code.slice(at + 1, end - 1);
    const alias = /\balias\s*:\s*["'`]([^"'`]+)["'`]/.exec(args)?.[1];
    declarations.push({ name: alias ?? match[1], kind: match[2] as Declaration["kind"], required: Boolean(match[3]), type, args: squash(args) });
  }
  const string = (key: string) => new RegExp(`\\b${key}\\s*:\\s*(["'\`])([^"'\`]*)\\1`).exec(code)?.[2];
  return {
    declarations,
    classes: [...code.matchAll(/\bexport\s+(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/g)].map((m) => m[1]),
    selector: string("selector"),
    templateUrl: string("templateUrl"),
    template: /\btemplate\s*:\s*`([^`]*)`/.exec(code)?.[1] ?? string("template"),
    decorators: [...new Set([...code.matchAll(/@(Input|Output)\s*\(/g)].map((m) => m[1]))],
  };
}

/** The template's <ng-content> selectors: "" for a default slot, "[empty-state]" for a named one. */
export function contentSlots(template: string): string[] {
  return [...template.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<ng-content\b([^>]*)>/g)].map(
    (m) => /\bselect\s*=\s*(["'])(.*?)\1/.exec(m[1])?.[2].trim() ?? ""
  );
}

/**
 * Where an Angular component doesn't follow its definition and contract; empty when it does. `source` is what
 * readSource read from the component's file; `template` is its template's text (the templateUrl file's, or the
 * inline template).
 */
export function parityProblems(
  name: string,
  def: ComponentDef,
  entry: AngularComponent,
  contract: ComponentContract | undefined,
  prefix: string,
  source: ComponentSource,
  template: string | undefined
): string[] {
  const problems: string[] = [];
  const at = entry.source;
  if (!source.classes.includes(entry.component)) problems.push(`${name}: ${at} doesn't export the class ${entry.component}`);
  const selector = selectorFor(prefix, name, contract?.host);
  if (source.selector !== selector) {
    problems.push(`${name}: ${at} has ${source.selector === undefined ? "no selector" : `the selector "${source.selector}"`}, not "${selector}"`);
  }
  for (const decorator of source.decorators) {
    problems.push(`${name}: ${at} uses @${decorator}(); declare members with input(), model() and output(), which this check reads`);
  }

  const declared = new Map<string, Declaration>();
  for (const declaration of source.declarations) {
    if (declared.has(declaration.name)) problems.push(`${name}: ${at} declares ${declaration.name} twice`);
    declared.set(declaration.name, declaration);
  }
  const expected = angularMembers(def, contract);
  const slots = template === undefined ? undefined : contentSlots(template);
  for (const member of expected) {
    if (member.kind === "content") {
      const want = member.select ?? "";
      const shown = want ? `<ng-content select="${want}">` : "<ng-content>";
      if (slots === undefined) problems.push(`${name}: ${at} has no template to hold its ${shown}`);
      else if (!slots.includes(want)) problems.push(`${name}: its template has no ${shown} for the ${member.name === "default" ? "default slot" : `slot ${member.name}`}`);
      continue;
    }
    const found = declared.get(member.name);
    const form = `${member.kind}()`;
    if (!found) {
      problems.push(`${name}: missing ${member.kind} ${member.name}${member.kind === "model" ? ` (with the event ${member.name}Change, it is a model())` : ""}`);
      continue;
    }
    if (found.kind !== member.kind) {
      const why = member.kind === "model" ? ` (the contract pairs it with the event ${member.name}Change)` : "";
      problems.push(`${name}: ${member.name} is declared with ${found.kind}(), but must be ${form}${why}`);
      continue;
    }
    if (member.axis !== undefined) {
      const type = `VariantValue<"${name}", "${member.axis}">`;
      if (found.type !== type) problems.push(`${name}: ${at} must type ${member.name} as ${type}`);
    }
    if (member.booleanAttribute && !/\btransform\s*:\s*booleanAttribute\b/.test(found.args)) {
      problems.push(`${name}: ${member.name} must be declared with transform: booleanAttribute`);
    }
  }
  const allowed = new Set([...expected.map((m) => m.name), ...(entry.nativeInputs ?? [])]);
  for (const declaration of source.declarations) {
    if (declaration.name === "state") {
      problems.push(`${name}: code has no state input; states come from CSS and state inputs`);
      continue;
    }
    if (allowed.has(declaration.name)) continue;
    const native = declaration.kind === "input" ? ", or to nativeInputs in the coded table if it passes a native attribute" : "";
    problems.push(`${name}: ${declaration.kind} ${declaration.name} isn't in the definition (add it there, or to the contract's members with a note${native})`);
  }
  for (const native of entry.nativeInputs ?? []) {
    if (expected.some((m) => m.name === native)) problems.push(`${name}: nativeInputs lists ${native}, which the definition or contract already gives`);
    else if (declared.get(native)?.kind !== "input") problems.push(`${name}: nativeInputs lists ${native}, but ${at} declares no input ${native}`);
  }
  return problems;
}
