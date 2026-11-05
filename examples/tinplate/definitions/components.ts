// Tinplate's components, as plain data: each one's Figma variant properties and component properties.

export interface PropertyDef {
  name: string;
  type: "TEXT" | "BOOLEAN" | "INSTANCE_SWAP" | "SLOT";
  default?: string | boolean;
}

export interface ComponentDef {
  variants: Record<string, readonly string[]>;
  properties: readonly PropertyDef[];
}

export const COMPONENTS = {
  Button: {
    variants: { Kind: ["primary", "secondary"], State: ["default", "hover", "pressed", "focus", "disabled"] },
    properties: [],
  },
  Badge: {
    variants: {},
    properties: [{ name: "Text", type: "TEXT", default: "New" }],
  },
} as const satisfies Record<string, ComponentDef>;

export type ComponentName = keyof typeof COMPONENTS;

/** The values of one variant property: VariantValue<"Button", "Kind"> is "primary" | "secondary". */
export type VariantValue<N extends ComponentName, A extends keyof (typeof COMPONENTS)[N]["variants"]> =
  (typeof COMPONENTS)[N]["variants"][A] extends readonly (infer V)[] ? V : never;
