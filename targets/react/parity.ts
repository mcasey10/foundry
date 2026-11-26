// Parity between the Figma library and the coded components. Both are built from the design system's component
// definitions (targets.react.definitions in foundry.config.json); this module reports where a coded component
// doesn't follow its definition, and where a contract entry breaks the format. How a definition maps to code is
// the React mapping (mapping.ts):
//
//   • A property name becomes camelCase: "Show icon" → showIcon. Values keep the same strings.
//   • Every variant property except State is a prop, typed from the definition with
//     VariantValue<"Controls/Button", "Kind">, so its values can't differ.
//   • State is the one deliberate difference. Code has no `state` prop:
//       hover, pressed, focus   → CSS (:hover, :active, :focus-visible), never a prop
//       disabled                → the boolean prop `disabled`
//       anything else           → a prop its contract names in `stateInputs` (selected → `selected`,
//                                 error → `validation`, …)
//     A combined value such as "error-focus" is the combination of its parts.
//   • Text, boolean and instance-swap properties are props too. A slot is `children`.
// Anything else a component leaves out or adds must be listed with its reason in the contract (targets.react.contract;
// `notInCode`, `members`), which is what the "Where Figma and code differ" documentation is written from.
// Native HTML attributes that a component passes through (onClick, href, …) are not design props and aren't
// listed.

// Types only, the format's: the definitions and the contract are passed in by the scripts that read them.
import type { ComponentDef } from "../../format/components";
import type { ComponentContract } from "../../format/contract";
import { CSS_STATES, DISABLED, REST, propName, stateParts, type CodedComponent } from "./mapping";

// The mapping's constants and helpers, re-exported for check:parity and for a design system's stories.
export { CSS_STATES, DISABLED, REST, codedComponent, propName, reactMemberName, reactProps, stateParts } from "./mapping";
export type { CodedComponent, ReactComponent } from "./mapping";

/** A code name: a JavaScript identifier (and so an Angular input name), in ASCII. */
const CODE_NAME = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

/**
 * Where a definition has a property whose Figma name doesn't convert to a valid code name (propName): a period, a
 * hyphen, a first word that starts with a digit, or any other character the conversion keeps ("Sell amount
 * read-only" → "sellAmountRead-only"). One line per property; empty when every name converts. Variant properties
 * count, except State, which is never a prop; a slot is `children` (React) or content (Angular), and a property the
 * contract marks notInCode has no code name at all, so their names aren't converted. check:parity, export:ai and
 * angular:stub run it before anything else that converts names.
 */
export function codeNameProblems(name: string, def: ComponentDef, contract: ComponentContract = {}): string[] {
  const notInCode = contract.notInCode ?? {};
  const names = [
    ...Object.keys(def.variants).filter((axis) => axis !== "State"),
    ...def.properties.filter((p) => p.type !== "SLOT").map((p) => p.name),
  ].filter((figmaName) => !(figmaName in notInCode));
  return names
    .filter((figmaName) => !CODE_NAME.test(propName(figmaName)))
    .map((figmaName) => `${name}: the property "${figmaName}" doesn't convert to a code name ("${propName(figmaName)}"); name it with letters, digits and spaces, starting with a letter`);
}

/** Where a contract entry breaks the format's rules (format/contract.ts); empty when it doesn't. */
export function contractProblems(name: string, def: ComponentDef, contract: ComponentContract = {}): string[] {
  const problems: string[] = [];
  const parts = new Set((def.variants.State ?? []).flatMap(stateParts));
  for (const part of Object.keys(contract.stateInputs ?? {})) {
    if (!parts.has(part)) problems.push(`${name}: stateInputs names "${part}", which is in none of its State values`);
  }
  const figmaNames = [...Object.keys(def.variants), ...def.properties.map((p) => p.name)];
  for (const figmaName of Object.keys(contract.notInCode ?? {})) {
    if (!figmaNames.includes(figmaName)) problems.push(`${name}: notInCode names "${figmaName}", which it doesn't define`);
  }
  const members = contract.members ?? [];
  const inputs = new Set<string>([
    ...Object.keys(def.variants).filter((axis) => axis !== "State").map(propName),
    ...def.properties.map((p) => propName(p.name)),
    ...Object.values(contract.stateInputs ?? {}),
  ]);
  const seen = { input: new Set<string>(), event: new Set<string>(), slot: new Set<string>() };
  for (const member of members) {
    const kind = "event" in member ? "event" : "slot" in member ? "slot" : "input";
    const memberName = "event" in member ? member.event : "slot" in member ? member.slot : member.input;
    if (kind === "input") inputs.add(memberName);
    if (!/^[a-z][A-Za-z0-9]*$/.test(memberName)) problems.push(`${name}: member "${memberName}" isn't camelCase`);
    if (memberName === "state") problems.push(`${name}: no member is named state; states come from CSS and state inputs`);
    if (seen[kind].has(memberName)) problems.push(`${name}: two ${kind}s named ${memberName}`);
    seen[kind].add(memberName);
    if (!member.note.trim()) problems.push(`${name}: ${kind} ${memberName} has no note`);
  }
  for (const event of seen.event) {
    const value = /^(.+)Change$/.exec(event)?.[1];
    if (value && !inputs.has(value)) problems.push(`${name}: event ${event} has no input ${value} to report a new value for`);
  }
  if (seen.slot.has("default") && def.properties.some((p) => p.type === "SLOT")) {
    problems.push(`${name}: a default slot member, but its Figma slot property is already the default slot`);
  }
  if (contract.host !== undefined && !/^[a-z][a-z0-9]*$/.test(contract.host)) {
    problems.push(`${name}: host "${contract.host}" isn't an element name ("tr", "table")`);
  }
  return problems;
}

/**
 * Where a coded component doesn't follow its definition; empty when it does. `sourceText` is the content of
 * the component's source file.
 */
export function parityProblems(name: string, def: ComponentDef, coded: CodedComponent, sourceText: string): string[] {
  const problems: string[] = [];
  const expected = new Set<string>();
  const figmaOnly = coded.figmaOnly ?? {};

  for (const [axis, values] of Object.entries(def.variants)) {
    if (axis === "State") {
      for (const value of values) {
        for (const part of stateParts(value)) {
          if (part === REST || part in CSS_STATES) continue;
          if (coded.stateProps?.[part]) { expected.add(coded.stateProps[part]); continue; }
          if (part === DISABLED) expected.add(DISABLED);
          else problems.push(`${name}: State "${value}" has no mapping for "${part}" (add it to the contract's stateInputs)`);
        }
      }
      continue;
    }
    if (axis in figmaOnly) continue;
    expected.add(propName(axis));
    const type = `VariantValue<"${name}", "${axis}">`;
    if (!sourceText.includes(type)) problems.push(`${name}: ${coded.source} must type ${propName(axis)} as ${type}`);
  }
  for (const property of def.properties) {
    if (!(property.name in figmaOnly)) expected.add(property.type === "SLOT" ? "children" : propName(property.name));
  }

  for (const prop of expected) {
    if (!coded.props.includes(prop)) problems.push(`${name}: missing prop ${prop}`);
  }
  for (const prop of coded.props) {
    if (!expected.has(prop) && !(prop in (coded.codeOnly ?? {}))) {
      problems.push(`${name}: prop ${prop} isn't in the definition (add it there, or to the contract's members with a note)`);
    }
  }
  if (coded.props.includes("state")) problems.push(`${name}: code has no state prop; states come from CSS and boolean props`);
  return problems;
}
