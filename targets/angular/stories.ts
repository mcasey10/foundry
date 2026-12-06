// The Angular target's story helpers: what an Angular component's stories take from the definitions, with the three
// settings Storybook's Angular renderer needs (found in Copper's toolchain spike):
//   1. Docs extractors off (`angularPreview`): without compodoc, Storybook 10.6's Angular renderer reads the component's
//      class name, which a production build minifies away, and every story throws. The Docs text and controls come
//      from the definitions and the documentation registry instead.
//   2. Each event declared an action (`angularArgTypes`): the renderer binds only args whose argType has a control or
//      an action, so without one an output's handler (a play function's spy) never reaches the component.
//   3. Forced states one level down (`FORCED_STATES`): data-state sits on the host (<cu-button>), and the
//      pseudo-states addon forces a state only on the element its selector matches, so the selector names the host's
//      first child, the element its :hover rule styles ([data-state~="hover"] > *). Focus forces :focus-within on that
//      child too, for a component whose focusable element sits inside it (a text field's <input> inside its field).
// `variantsTemplate` draws the "All variants" grid (../storybook/stories.ts, variantGrid) as an Angular template, with
// each cell's inputs bound from the story's props; a component with a host element (tr[cu-fund-row]) sits in the
// elements that host needs (a row in a table and a body), so the grid stays valid HTML and passes axe. `hostTemplate`
// gives one element in those elements, for any other story of such a component (angular:stub's Default). Nothing here
// imports Angular or Storybook: the design system's stories pass in what they need, and the results are plain objects
// a story spreads.

import type { ComponentDef } from "../../format/components";
import type { ComponentContract } from "../../format/contract";
import { argTypes, defaultArgs, forcedStates, variantGrid, type VariantGrid } from "../storybook/stories";
import { angularEvents, angularMembers, hostParents, selectorParts, stateInputProps } from "./mapping";

export { docsText, stackedGrid, stateProps, variantGrid, type StateProps, type VariantGrid } from "../storybook/stories";

/**
 * The pseudo-states addon's selectors for Angular components: data-state on the host, the state on its first child.
 * "focus" forces both :focus-visible (a button styled on itself) and :focus-within (a field styled from its wrapper).
 */
export const FORCED_STATES = { ...forcedStates({ child: true }), focusWithin: '[data-state~="focus"] > *' };

/** The preview options an Angular Storybook needs on top of the shared ones: Storybook's Docs extractors off. */
export const ANGULAR_PREVIEW = { docsExtractors: false } as const;

/**
 * Controls for the inputs that come from the definition, a boolean control for each state input the contract names
 * (invalid), and an action for every event: each output, and each model's `<name>Change`.
 */
export function angularArgTypes(def: ComponentDef, contract: ComponentContract = {}, options: { icons?: readonly string[] } = {}): Record<string, any> {
  const members = new Set(angularMembers(def, contract).map((m) => m.name));
  const types: Record<string, object> = Object.fromEntries(Object.entries(argTypes(def, { icons: options.icons })).filter(([name]) => members.has(name)));
  for (const input of Object.values(contract.stateInputs ?? {})) {
    if (!(input in types)) types[input] = { control: "boolean", table: { type: { summary: "boolean" } } };
  }
  for (const event of angularEvents(def, contract)) types[event] = { action: event };
  return types;
}

/**
 * The default of every input that comes from the definition (the first variant value, each property's default). Like
 * angularArgTypes, typed loosely (Record<string, any>) so a story's `args` and `argTypes` take it as they are.
 */
export function angularDefaultArgs(def: ComponentDef, contract: ComponentContract = {}): Record<string, any> {
  const members = new Set(angularMembers(def, contract).map((m) => m.name));
  return Object.fromEntries(Object.entries(defaultArgs(def)).filter(([name]) => members.has(name)));
}

/** The "All variants" grid of an Angular component: the template and the props its bindings read. */
export interface VariantsTemplate {
  template: string;
  props: { variants: Record<string, unknown>[] };
}

export interface VariantsTemplateOptions {
  /** The grid to draw: variantGrid(def, stateInputProps(contract)), or `angularVariantGrid`. */
  grid: VariantGrid;
  /**
   * The component's selector (selectorFor(prefix, name, contract.host)): "cu-button", or "tr[cu-fund-row]" for a
   * component whose contract names a host. A row's cell holds <table><tbody><tr cu-fund-row …>; a table's,
   * <table cu-lot-details-table …>.
   */
  selector: string;
  /**
   * Each cell's inputs, from its grid props (variant props in camelCase, `disabled`, state inputs and data-state).
   * By default they're used as they are; a story maps axes that aren't inputs here (Content "placeholder" → value "").
   */
  inputs?: (props: Record<string, unknown>) => Record<string, unknown>;
  /** The table's class names. */
  className?: string;
  /** The class of the column and row headings (the design system's caption text style). */
  captionClass?: string;
}

/**
 * A component's element with its attributes, inside the elements its host needs (mapping.ts, hostParents): for
 * "tr[cu-fund-row]", `<table><tbody><tr cu-fund-row …></tr></tbody></table>`. The element alone for a component
 * without a host, or with a host that needs nothing around it (a table). A story of a host component renders it with
 * Storybook's own bindings: `render: (args) => ({ props: args, template: hostTemplate(selector, argsToTemplate(args)) })`.
 */
export function hostTemplate(selector: string, attributes = ""): string {
  const { host, name } = selectorParts(selector);
  const rest = attributes ? ` ${attributes}` : "";
  const element = host ? `<${host} ${name}${rest}></${host}>` : `<${name}${rest}></${name}>`;
  const parents = hostParents(host);
  return `${parents.map((p) => `<${p}>`).join("")}${element}${[...parents].reverse().map((p) => `</${p}>`).join("")}`;
}

/** Text made safe for an Angular template: HTML's characters, and the braces and @ that Angular's own syntax uses. */
const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/{/g, "&#123;").replace(/}/g, "&#125;").replace(/@/g, "&#64;");
const attribute = (name: string, value: string | undefined) => (value ? ` ${name}="${escapeHtml(value)}"` : "");

/**
 * The "All variants" table as an Angular template: one column per State and one row per combination of the other
 * variant properties, each cell holding the component. Each cell's inputs are bound from `variants` in the story's
 * props ([kind]="variants[3].kind"), so no value is written into the template; attributes whose names start with
 * "data-" (data-state, for the forced states) are written as attributes. A story returns it from `render`.
 */
export function variantsTemplate({ grid, selector, inputs = (props) => props, className, captionClass }: VariantsTemplateOptions): VariantsTemplate {
  const variants: Record<string, unknown>[] = [];
  const cell = (props: Record<string, unknown>) => {
    const all = inputs(props);
    const bound: Record<string, unknown> = {};
    let attributes = "";
    for (const [name, value] of Object.entries(all)) {
      if (name.startsWith("data-")) attributes += attribute(name, value === undefined ? undefined : String(value));
      else if (value !== undefined) bound[name] = value;
    }
    const index = variants.push(bound) - 1;
    const bindings = Object.keys(bound).map((name) => ` [${name}]="variants[${index}].${name}"`).join("");
    return `<td>${hostTemplate(selector, `${bindings}${attributes}`.trimStart())}</td>`;
  };
  const head = (text: string, scope: "col" | "row") => `<th scope="${scope}"${attribute("class", captionClass)}>${escapeHtml(text)}</th>`;
  const template = [
    `<table${attribute("class", className)}>`,
    `<thead><tr>${grid.labelled ? "<td></td>" : ""}${grid.columns.map((column) => head(column, "col")).join("")}</tr></thead>`,
    "<tbody>",
    ...grid.rows.map((row) => `<tr>${grid.labelled ? head(row.label, "row") : ""}${row.cells.map((c) => cell(c.props)).join("")}</tr>`),
    "</tbody>",
    "</table>",
  ].join("\n");
  return { template, props: { variants } };
}

/** The variant grid of an Angular component, with the contract's state inputs as the cells' props (error → invalid). */
export const angularVariantGrid = (def: ComponentDef, contract: ComponentContract = {}): VariantGrid => variantGrid(def, stateInputProps(contract));
