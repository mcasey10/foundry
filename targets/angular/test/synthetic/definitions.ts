// Pewter, a made-up design system for the Angular target's tests: four components that between them use every rule of
// the Angular mapping (../../mapping.ts). Written in the definitions format (format/components.ts), with its own
// VariantValue, as a design system writes it.

export type PropertyType = "TEXT" | "BOOLEAN" | "INSTANCE_SWAP" | "SLOT";
export interface PropertyDef {
  name: string;
  type: PropertyType;
  default?: string | boolean;
}
export interface ComponentDef {
  variants: Record<string, readonly string[]>;
  properties: readonly PropertyDef[];
}

const DEFINITIONS = {
  // Variant inputs, hover / pressed / focus as CSS, disabled; text, boolean and instance-swap inputs; a contract event
  // and a contract input.
  "Actions/Push button": {
    variants: { Kind: ["solid", "outline"], Size: ["md", "sm"], State: ["default", "hover", "pressed", "focus", "disabled"] },
    properties: [
      { name: "Label", type: "TEXT", default: "Push" },
      { name: "Show icon", type: "BOOLEAN", default: false },
      { name: "Icon", type: "INSTANCE_SWAP", default: "dot" },
    ],
  },
  // A state input from a combined value (error-focus), notInCode, and a two-way pair (value + valueChange → model).
  "Fields/Entry box": {
    variants: { Size: ["md", "sm"], State: ["default", "focus", "error", "error-focus", "disabled"], Content: ["value", "placeholder"] },
    properties: [
      { name: "Value", type: "TEXT", default: "Entry" },
      { name: "Show helper", type: "BOOLEAN", default: true },
    ],
  },
  // A slot property (the default <ng-content>), a named slot member, a state input listed with disabled first, and a
  // two-way pair on a state input (selected + selectedChange → model).
  "Lists/Item row": {
    variants: { State: ["default", "hover", "selected", "disabled", "selected-disabled"] },
    properties: [{ name: "Content", type: "SLOT" }],
  },
  // No State: a contract default slot and a contract input.
  "Overlays/Hint card": {
    variants: { Tone: ["neutral", "accent"] },
    properties: [],
  },
} as const satisfies Record<string, ComponentDef>;

export const COMPONENTS: Record<string, ComponentDef> = DEFINITIONS;

export type ComponentName = keyof typeof DEFINITIONS;
export type VariantValue<C extends ComponentName, P extends keyof (typeof DEFINITIONS)[C]["variants"]> =
  (typeof DEFINITIONS)[C]["variants"][P] extends readonly (infer V)[] ? V : never;
