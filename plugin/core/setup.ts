// What a design system hands the plugin (runPlugin): its config, its token file, its tables, and the builders of its
// pages and examples. Set once per run, before anything is built. Read it only inside functions, never while modules
// load: modules are evaluated before the entry calls runPlugin.

import type { FoundryConfig, Roles } from "../../config/types";
import type { ComponentDef, PropertyDef } from "../../format/components";
import type { ComponentDoc, IconDoc, ResolvedDoc } from "../../format/docs";
import type { Kit } from "./helpers";

export type FigmaConfig = NonNullable<FoundryConfig["figma"]>;

/** What a menu command reports: the notification's text, and the node to bring into view. */
export interface BuildResult {
  summary: string;
  extra: string;
  focus: SceneNode;
}

/** One library page's builder, in build order. The page itself comes from `figma.pages`. */
export interface LibraryPage {
  page: string;
  build(kit: Kit, page: PageNode): Promise<unknown>;
  /** The page shown when the build ends, and the node its builder returns brought into view. */
  focus?: boolean;
}

/** Link text in the library: component, layer, and the text style each variant must use (by variant name). */
export interface LinkTextRow {
  component: string;
  layer: string;
  style: (variant: string) => string;
}

/**
 * A design system's own check of one published component. `problems` may be async: a row that walks instances placed
 * in this build reads each one's main component where it walks it (`mainOf` in ensure.ts, getMainComponentAsync),
 * never through ids gathered elsewhere (a slot's content has other ids by another route in the run that places it).
 */
export interface ComponentCheck {
  component: string;
  problems(node: ComponentNode | ComponentSetNode): string[] | Promise<string[]>;
}

/** The design system's rows of the library checks. */
export interface LibraryChecks {
  linkText: LinkTextRow[];
  components: ComponentCheck[];
  /** Library pages whose instances can contain link text, checked after the build. */
  linkPages: string[];
}

/**
 * Instances whose text is link text: their link text follows its component (`followLinkStyles`) and is checked after a
 * build (`linkInstanceProblems`). An instance matches the first rule that fits; `text` is its link text layer.
 */
export interface LinkInstanceRules {
  /** Instances of these component sets. */
  sets?: { set: string; text: string }[];
  /** Instances of a component that has every one of these layers among its direct children (at least one layer). */
  byLayers?: { layers: string[]; text: string }[];
}

export interface PluginSetup {
  designSystem: FoundryConfig["designSystem"];
  tokenModel: FoundryConfig["tokens"];
  figma: FigmaConfig;
  /**
   * The config's `css` (its `rootOrder` and each group's `name` are read): needed with figma.codeSyntax.web, for each
   * variable's CSS custom property (core/codeSyntax.ts).
   */
  css?: { rootOrder: readonly string[]; groups: Record<string, { name: string }> };
  /** The token file. */
  tokens: Record<string, unknown>;
  /** The config's `roles`: the tokens and text styles Foundry's drawing helpers and documentation pages use (roles.ts). */
  roles?: Roles;
  version: string;
  definitions: {
    /** The definitions table's file (the code target's `definitions`), named in the library checks' messages. */
    file?: string;
    components: Record<string, ComponentDef>;
    componentDef(name: string): ComponentDef;
    propertyDef(component: string, property: string): PropertyDef;
    variantCount(def: ComponentDef): number;
  };
  docs: {
    /** The documentation registry's file (the code target's `storybook.docs`), named in the library checks' messages. */
    file?: string;
    components: Record<string, ComponentDoc>;
    icon: IconDoc;
    docFor(name: string): ResolvedDoc | undefined;
    describe(name: string): string;
  };
  icons: {
    glyphs: Record<string, string>;
    svgFor(body: string): string;
    /** The icon components' name prefix ("Icon/" names a glyph's component "Icon/<glyph>"); needed with glyphs. */
    prefix?: string;
  };
  pages: LibraryPage[];
  checks: LibraryChecks;
  /** Which instances' text is link text, for `followLinkStyles` and the link check; without it, none. */
  linkInstances?: LinkInstanceRules;
  /** Example builders by example id (`figma.examples`). */
  examples: Record<string, () => Promise<BuildResult>>;
}

let active: PluginSetup | undefined;

export function useSetup(s: PluginSetup) {
  active = s;
}

export const setup = () => active as PluginSetup;

/** The plugin-data key on every generated node. */
export const pluginKey = () => setup().figma.plugin?.key ?? setup().designSystem.id;

/** The console prefix of every log line. */
export const logPrefix = () => setup().figma.plugin?.logPrefix ?? `[${setup().designSystem.id}]`;
