// What every component's stories take from the design system's definitions, for any code target with a Storybook:
// the Docs text (from the documentation registry), the controls and their defaults, the forced hover / pressed /
// focus states, and the "All variants" grid as data. A design system's own story helpers call these with its
// definitions and registry entries; a target draws the grid in its own framework (React: targets/react/stories.ts).
// Nothing here imports a framework or the design system: the definitions are passed in.

import type { ComponentDef } from "../../format/components";
import type { ComponentDoc } from "../../format/docs";
import { CSS_STATES, DISABLED, REST, propName, stateParts } from "../react/mapping";

const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);
/** ["a", "b", "c"] → "a, b, and c" */
const list = (items: string[]) => (items.length < 3 ? items.join(" and ") : `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`);

/** A component's Docs description, from its documentation registry entry, with how its states work in code. */
export function docsText(def: ComponentDef, doc: Pick<ComponentDoc, "description" | "details" | "use" | "dont">): string {
  // Bracket access: a design system's stories compile this file, with settings that may include
  // noPropertyAccessFromIndexSignature (Angular's strict settings do).
  const states = def.variants["State"] ?? [];
  const parts = new Set(states.flatMap(stateParts));
  const css = Object.keys(CSS_STATES).filter((part) => parts.has(part));
  const inCode = [
    css.length ? `${sentence(list(css))} come from CSS (${css.map((part) => `\`${CSS_STATES[part]}\``).join(", ")}), not from a prop.` : "",
    parts.has(DISABLED) ? "Disabled is the `disabled` prop." : "",
  ].filter(Boolean);
  return [
    doc.description,
    doc.details,
    `**Use when** ${doc.use}`,
    `**Don't use when** ${doc.dont}`,
    inCode.length ? `**In code** ${inCode.join(" ")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export interface ArgTypeOptions {
  /** The icon names an instance-swap property's control offers. */
  icons?: readonly string[];
  /**
   * The component's events by code name (its contract's events, as the target names them). Each gets an action, so
   * Storybook passes a handler; a framework that binds only args with a control or an action (Angular) needs it.
   */
  events?: readonly string[];
}

/** Controls for the props that come from the definition, and an action for each event given. */
export function argTypes(def: ComponentDef, options: ArgTypeOptions = {}): Record<string, object> {
  const types: Record<string, object> = {};
  for (const [axis, values] of Object.entries(def.variants)) {
    if (axis === "State") {
      if (values.some((value) => stateParts(value).includes(DISABLED))) {
        types[DISABLED] = { control: "boolean", description: "The disabled state.", table: { type: { summary: "boolean" } } };
      }
    } else {
      // The prop's type is a union taken from the definition, which the docs table can't read; spell it out.
      const summary = values.map((value) => `"${value}"`).join(" | ");
      types[propName(axis)] = { control: "select", options: [...values], table: { type: { summary } } };
    }
  }
  for (const property of def.properties) {
    if (property.type === "TEXT") types[propName(property.name)] = { control: "text" };
    if (property.type === "BOOLEAN") types[propName(property.name)] = { control: "boolean" };
    if (property.type === "INSTANCE_SWAP") {
      types[propName(property.name)] = { control: "select", options: options.icons ?? [], table: { type: { summary: "IconName" } } };
    }
  }
  for (const event of options.events ?? []) types[event] = { action: event };
  return types;
}

/** The default of every prop that comes from the definition: the first variant value, and each property's default. */
export function defaultArgs(def: ComponentDef): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  for (const [axis, values] of Object.entries(def.variants)) {
    if (axis !== "State") args[propName(axis)] = values[0];
  }
  for (const property of def.properties) {
    if (property.default !== undefined) args[propName(property.name)] = property.default;
  }
  return args;
}

/**
 * The pseudo-states addon's settings that force hover, pressed and focus on the "All variants" cells that show those
 * states: each cell's component carries data-state with the State parts it should show. The addon forces a state on
 * the element its selector matches, so where the element that takes the state is inside the one carrying data-state
 * (an Angular component's host and its inner <button>), `child` names the host's first child instead.
 */
export function forcedStates({ child = false }: { child?: boolean } = {}) {
  const at = (part: string) => `[data-state~="${part}"]${child ? " > *" : ""}`;
  return { hover: at("hover"), active: at("pressed"), focusVisible: at("focus") };
}

/** The forced states for a component that carries data-state on the element that takes the state (React). */
export const FORCED_STATES = forcedStates();

/** What a State value becomes in code: `disabled`, plus the parts the story must force or map itself. */
export interface StateProps {
  disabled?: boolean;
  "data-state"?: string;
}

/** `own` maps the State parts a component expresses with its own props, e.g. { selected: { selected: true } }. */
export function stateProps(value: string, own: Record<string, object> = {}): StateProps {
  const parts = stateParts(value).filter((part) => part !== REST);
  const forced = parts.filter((part) => part in CSS_STATES);
  return {
    ...Object.assign({}, ...parts.map((part) => own[part] ?? {})),
    ...(parts.includes(DISABLED) ? { disabled: true } : {}),
    ...(forced.length ? { "data-state": forced.join(" ") } : {}),
  };
}

/** Every combination of the given variant properties, the first one varying slowest (the order Figma lists them). */
function combinations(axes: [string, readonly string[]][]): Record<string, string>[] {
  return axes.reduce<Record<string, string>[]>(
    (rows, [axis, values]) => rows.flatMap((row) => values.map((value) => ({ ...row, [propName(axis)]: value }))),
    [{}]
  );
}

/** The "All variants" grid of one component, as data: what a target's renderer draws. */
export interface VariantGrid {
  /** The column headings: the State values, or the first variant property's values for a component with no State. */
  columns: readonly string[];
  /** Whether rows have a heading: a component with one variant property has a single row, which needs none. */
  labelled: boolean;
  /** One row per combination of the other variant properties; each cell has the props its component gets. */
  rows: { label: string; cells: { column: string; props: Record<string, unknown> }[] }[];
}

/**
 * Every variant in the definition, laid out like the Figma variant set: one column per State, one row per combination
 * of the other variant properties. Each cell's props are the variant props (camelCase) and the state props. A component
 * with no State property gets one row, with a column per value of its first variant property. `own`: props for the
 * State parts the component expresses with its own props (see `stateProps`, and the contract's `stateInputs`).
 */
export function variantGrid(def: ComponentDef, own: Record<string, object> = {}): VariantGrid {
  const variants = Object.entries(def.variants);
  // Columns are the State values; a component with no State uses its first variant property instead.
  const columnAxis = variants.some(([axis]) => axis === "State") ? "State" : variants[0]?.[0];
  const columns = variants.find(([axis]) => axis === columnAxis)?.[1] ?? [REST];
  const combos = combinations(variants.filter(([axis]) => axis !== columnAxis));
  const columnProps = (value: string) =>
    columnAxis === "State" ? stateProps(value, own) : columnAxis ? { [propName(columnAxis)]: value } : {};
  return {
    columns,
    labelled: combos.length > 1,
    rows: combos.map((row) => ({
      label: Object.values(row).join(" · "),
      cells: columns.map((column) => ({ column, props: { ...row, ...columnProps(column) } })),
    })),
  };
}

/**
 * The same variants stacked: one per row, in the grid's order (row by row, then column by column), each row headed by
 * its values ("active · hover"; the column's value alone for a grid with one row), under one column, `heading`. For a
 * component too wide for a column per State (a table row as wide as its list), which would scroll sideways in
 * Storybook. Opt-in by call: `stackedGrid(variantGrid(def), "Fund row")`, drawn by the same renderer
 * (`variantsTable`, `variantsTemplate`). Figma's variant set keeps its own layout.
 */
export function stackedGrid(grid: VariantGrid, heading: string): VariantGrid {
  return {
    columns: [heading],
    labelled: true,
    rows: grid.rows.flatMap((row) =>
      row.cells.map((cell) => ({
        label: grid.labelled ? `${row.label} · ${cell.column}` : cell.column,
        cells: [{ column: heading, props: cell.props }],
      }))
    ),
  };
}
