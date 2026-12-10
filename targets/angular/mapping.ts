// The Angular mapping: how a component definition and its contract become an Angular component's API. The same rules
// as React's (../react/mapping.ts), in Angular's forms:
//
//   • A property name becomes a camelCase input: "Show label" → showLabel. Values keep the same strings.
//   • Every variant property except State is an input(), typed from the definition with
//     VariantValue<"Controls/Button", "Kind">, so its values can't differ.
//   • State is the one deliberate difference. Code has no `state` input:
//       hover, pressed, focus   → CSS (:hover, :active, :focus-visible), never an input
//       disabled                → the input `disabled`, with transform: booleanAttribute
//       anything else           → an input the contract names in `stateInputs` (error → `invalid`, …)
//     A combined value such as "error-focus" is the combination of its parts.
//   • Text, boolean and instance-swap properties are input()s too. A slot is the default <ng-content>.
//   • The contract's members: an input is input(); an event is output() under its own name (press, not onPress); an
//     input x together with the event xChange is one model() (bound as [(x)]); the default slot is <ng-content>, and a
//     named slot is <ng-content select="[name]">, its name in kebab case (emptyState → [empty-state]).
//   • The component's selector is <prefix>-<the name's last segment in kebab case> (tokens.prefix "cu":
//     "Input/Text field" → cu-text-field), its class the last segment in PascalCase (TextField), and its files the
//     selector without the prefix (text-field.ts, .html, .css, .stories.ts).
//   • A contract `host` makes the component that native element, with the selector as its attribute ("tr":
//     tr[cu-fund-row]), so a row is a real <tr> inside its table and screen readers announce the table as one.
//   • The AI export's Angular block (angularBlock, for ai.codeTargets naming an Angular target) lists these same
//     members, each with the Figma property it stands for.

import type { ComponentDef, PropertyType } from "../../format/components";
import type { ComponentContract, Member } from "../../format/contract";
import { CSS_STATES, DISABLED, REST, propName, stateParts } from "../react/mapping";

// The State rules are the same in every target.
export { CSS_STATES, DISABLED, REST, propName, stateParts };

/** How a member is declared: input(), model(), output(), or an <ng-content> in the template. */
export type AngularMemberKind = "input" | "model" | "output" | "content";

/** One member of a coded component's API, in Angular's form. */
export interface AngularMember {
  /** The public name: the input's, the model's (its event is `<name>Change`), the output's, or the slot's. */
  name: string;
  kind: AngularMemberKind;
  /** Where it comes from: a variant property, a component property, a State part, or the contract's members. */
  from: "variant" | "property" | "state" | "contract";
  /** A variant property's Figma name: the member is typed VariantValue<component, axis>. */
  axis?: string;
  /** A component property's Figma type. */
  propertyType?: PropertyType;
  /** The `disabled` input: declared with transform: booleanAttribute, so a bare `disabled` attribute works. */
  booleanAttribute?: boolean;
  /** A named slot's <ng-content> selector, e.g. "[empty-state]"; absent for the default slot. */
  select?: string;
}

/** "Show label" → "showLabel" (the same rule as React's props). */
export const inputName = propName;

/** "emptyState" or "Empty state" → "empty-state" */
export function kebab(name: string): string {
  return name
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join("-");
}

/** The last segment of a slash name: "Input/Text field" → "Text field". */
export const leafName = (componentName: string): string => componentName.split("/").pop()!.trim();

/**
 * The component's selector: tokens.prefix and the last segment in kebab case ("cu", "Input/Text field" →
 * "cu-text-field"); with a host element, that name as an attribute on it ("tr", "Data/Fund row" → "tr[cu-fund-row]").
 */
export const selectorFor = (prefix: string, componentName: string, host?: string): string => {
  const name = `${prefix}-${kebab(leafName(componentName))}`;
  return host ? `${host}[${name}]` : name;
};

/**
 * A selector's host element and name: "tr[cu-fund-row]" → { host: "tr", name: "cu-fund-row" }; "cu-button" →
 * { name: "cu-button" }.
 */
export function selectorParts(selector: string): { host?: string; name: string } {
  const match = /^([a-z][a-z0-9]*)\[([^\]=\s]+)\]$/.exec(selector);
  return match ? { host: match[1], name: match[2] } : { name: selector };
}

/**
 * The elements a host needs around it to mean what it means, outermost first: a row needs a table and a body, a
 * cell a row too, a list item a list. Empty for any other host, and for a component without one.
 */
export function hostParents(host: string | undefined): string[] {
  switch (host) {
    case "tr":
      return ["table", "tbody"];
    case "td":
    case "th":
      return ["table", "tbody", "tr"];
    case "thead":
    case "tbody":
    case "tfoot":
    case "caption":
      return ["table"];
    case "li":
      return ["ul"];
    case "dt":
    case "dd":
      return ["dl"];
    default:
      return [];
  }
}

/**
 * The elements a host's own template starts with, outermost first, so its content is allowed there: a row's content
 * is a cell; a table's a body, a row and a cell; a list's an item. A <div> for a component without a host (or with any
 * other host).
 */
export function hostContent(host: string | undefined): string[] {
  switch (host) {
    case "tr":
      return ["td"];
    case "thead":
    case "tbody":
    case "tfoot":
      return ["tr", "td"];
    case "table":
      return ["tbody", "tr", "td"];
    case "ul":
    case "ol":
      return ["li"];
    case "dl":
      return ["dd"];
    default:
      return ["div"];
  }
}

/** The component's class: the last segment in PascalCase ("Input/Text field" → "TextField"). */
export const classNameFor = (componentName: string): string =>
  kebab(leafName(componentName))
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");

/** The component's file name, without extension: the last segment in kebab case ("Input/Text field" → "text-field"). */
export const fileNameFor = (componentName: string): string => kebab(leafName(componentName));

/** A named slot's <ng-content> selector: an attribute named for the slot ("emptyState" → "[empty-state]"). */
export const slotSelect = (slot: string): string => `[${kebab(slot)}]`;

const memberName = (member: Member): string => ("event" in member ? member.event : "slot" in member ? member.slot : member.input);

/**
 * A component's Angular API, in order: its variant axes except State (inputs typed VariantValue), then its properties
 * (a slot is the default <ng-content>), then its state inputs (`disabled` last unless the contract lists it), then
 * the contract's members. Axes and properties the contract marks notInCode are left out. An input x with an event
 * xChange becomes one model() where the input stands, and the event isn't listed again as an output.
 */
export function angularMembers(def: ComponentDef, contract: ComponentContract = {}): AngularMember[] {
  const notInCode = contract.notInCode ?? {};
  const members: AngularMember[] = [];
  for (const axis of Object.keys(def.variants)) {
    if (axis !== "State" && !(axis in notInCode)) members.push({ name: inputName(axis), kind: "input", from: "variant", axis });
  }
  for (const property of def.properties) {
    if (property.name in notInCode) continue;
    members.push(
      property.type === "SLOT"
        ? { name: "default", kind: "content", from: "property", propertyType: "SLOT" }
        : { name: inputName(property.name), kind: "input", from: "property", propertyType: property.type }
    );
  }
  // Bracket access throughout: a design system's stories compile this file, and Angular's strict settings include
  // noPropertyAccessFromIndexSignature.
  const parts = new Set((def.variants["State"] ?? []).flatMap(stateParts));
  const stateInputs = contract.stateInputs ?? {};
  const states: string[] = [];
  for (const [part, input] of Object.entries(stateInputs)) {
    if (parts.has(part) && !states.includes(input)) states.push(input);
  }
  if (parts.has(DISABLED) && !(DISABLED in stateInputs) && !states.includes(DISABLED)) states.push(DISABLED);
  for (const input of states) {
    members.push({ name: input, kind: "input", from: "state", ...(input === DISABLED ? { booleanAttribute: true } : {}) });
  }
  for (const member of contract.members ?? []) {
    const name = memberName(member);
    if ("input" in member) members.push({ name, kind: "input", from: "contract" });
    else if ("slot" in member) {
      members.push({ name, kind: "content", from: "contract", ...(name === "default" ? {} : { select: slotSelect(name) }) });
    } else members.push({ name, kind: "output", from: "contract" });
  }
  // Two-way pairs: the input x and the output xChange become one model() x.
  for (const output of members.filter((m) => m.kind === "output")) {
    const value = /^(.+)Change$/.exec(output.name)?.[1];
    const input = value ? members.find((m) => m.kind === "input" && m.name === value) : undefined;
    if (input) {
      input.kind = "model";
      members.splice(members.indexOf(output), 1);
    }
  }
  return members;
}

/**
 * The events a component reports, by name: each output, and each model's `<name>Change`. A story declares each one an
 * action, since Storybook's Angular renderer binds only args with a control or an action.
 */
export function angularEvents(def: ComponentDef, contract: ComponentContract = {}): string[] {
  return angularMembers(def, contract).flatMap((m) => (m.kind === "output" ? [m.name] : m.kind === "model" ? [`${m.name}Change`] : []));
}

/** The State parts a component expresses with its own inputs, as story props: { error: { invalid: true } }. */
export function stateInputProps(contract: ComponentContract = {}): Record<string, Record<string, boolean>> {
  return Object.fromEntries(Object.entries(contract.stateInputs ?? {}).map(([part, input]) => [part, { [input]: true }]));
}

// ---------------------------------------------------------------- the AI export's Angular block

/** How a component property's Figma type is named in the AI export (the same words as React's block). */
export const PROPERTY_KINDS: Record<PropertyType, string> = { TEXT: "text", BOOLEAN: "boolean", INSTANCE_SWAP: "icon", SLOT: "slot" };

/** A coded component's entry in the coded table, as the AI export reads it (parity.ts's AngularComponent). */
export interface AngularCodedEntry {
  component: string;
  source: string;
  nativeInputs?: readonly string[];
}

/** Where the block's paths and import line come from. */
export interface AngularBlockContext {
  /** tokens.prefix: the selector's prefix. */
  prefix: string;
  /** The target's folder, from the repository root: the source's path starts with it. */
  folder: string;
  /** The package the components are imported from. */
  packageName: string;
}

/**
 * A component's block in the AI export's components.json for an Angular target (ai.codeTargets naming one): its class,
 * selector (and host element), import line and source, then its API in Angular's forms, each member with the Figma
 * property it stands for: inputs (variants, properties, State parts, the contract's inputs, the native inputs the coded
 * table lists), models (an input and its <name>Change event), outputs, content slots, how each Figma State value is
 * expressed, and the Figma properties code leaves out. Every member comes from angularMembers, so the block says what
 * check:parity checks.
 */
export function angularBlock(name: string, def: ComponentDef, entry: AngularCodedEntry, contract: ComponentContract = {}, context: AngularBlockContext) {
  const members = angularMembers(def, contract);
  const notes = new Map<string, string>();
  const eventNotes = new Map<string, string>();
  for (const member of contract.members ?? []) {
    if ("event" in member) eventNotes.set(member.event, member.note);
    else notes.set("slot" in member ? member.slot : member.input, member.note);
  }
  const parts = (def.variants["State"] ?? []).flatMap(stateParts);
  const stateInputs = contract.stateInputs ?? {};
  /** An input's or model's entry: the Figma property it stands for (or none), and what kind of member it is. */
  const valueEntry = (member: AngularMember): Record<string, unknown> => {
    if (member.from === "variant") return { name: member.name, figmaProperty: member.axis, kind: "variant", values: [...def.variants[member.axis!]] };
    if (member.from === "property") {
      const property = def.properties.find((p) => p.type === member.propertyType && inputName(p.name) === member.name && !(p.name in (contract.notInCode ?? {})))!;
      return { name: member.name, figmaProperty: property.name, kind: PROPERTY_KINDS[property.type], ...(property.default === undefined ? {} : { default: property.default }) };
    }
    if (member.from === "state") {
      const values = [...new Set(parts.filter((part) => (stateInputs[part] ?? (part === DISABLED ? DISABLED : null)) === member.name))];
      return { name: member.name, figmaProperty: "State", kind: "state", stateValues: values, ...(member.booleanAttribute ? { booleanAttribute: true } : {}) };
    }
    return { name: member.name, figmaProperty: null, kind: "code-only", ...(notes.has(member.name) ? { note: notes.get(member.name) } : {}) };
  };
  const host = contract.host;
  const inputs = [
    ...members.filter((m) => m.kind === "input").map(valueEntry),
    ...(entry.nativeInputs ?? []).map((input) => ({ name: input, figmaProperty: null, kind: "native" })),
  ];
  const models = members
    .filter((m) => m.kind === "model")
    .map((m) => {
      const event = `${m.name}Change`;
      return { ...valueEntry(m), event, ...(eventNotes.has(event) ? { eventNote: eventNotes.get(event) } : {}) };
    });
  const outputs = members.filter((m) => m.kind === "output").map((m) => ({ name: m.name, ...(eventNotes.has(m.name) ? { note: eventNotes.get(m.name) } : {}) }));
  const content = members
    .filter((m) => m.kind === "content")
    .map((m) => {
      const property = m.from === "property" ? def.properties.find((p) => p.type === "SLOT" && !(p.name in (contract.notInCode ?? {}))) : undefined;
      return {
        name: m.name,
        ...(m.select ? { select: m.select } : {}),
        figmaProperty: property?.name ?? null,
        ...(m.from === "contract" && notes.has(m.name) ? { note: notes.get(m.name) } : {}),
      };
    });
  const states = (def.variants["State"] ?? []).map((value) => {
    const code: string[] = [];
    for (const part of stateParts(value)) {
      if (part === REST) continue;
      if (part in CSS_STATES) code.push(CSS_STATES[part]);
      else if (stateInputs[part]) code.push(`input ${stateInputs[part]}`);
      else if (part === DISABLED) code.push(`input ${DISABLED}`);
    }
    return { figma: value, code: code.length ? code : ["no input: the resting state"] };
  });
  return {
    component: entry.component,
    selector: selectorFor(context.prefix, name, host),
    ...(host ? { host } : {}),
    package: context.packageName,
    import: `import { ${entry.component} } from "${context.packageName}";`,
    source: `${context.folder}/${entry.source}`,
    inputs,
    models,
    outputs,
    content,
    states,
    figmaOnly: Object.entries(contract.notInCode ?? {}).map(([property, reason]) => ({ property, reason })),
  };
}
