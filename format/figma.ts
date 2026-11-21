// The Figma documentation pages' content format: the words a design system hands Foundry's page builders
// (plugin/library/pages/) besides its config and its roles. The design system keeps them in a content module
// (Sterling: content/figma.ts) and its plugin's entry passes them to the builders. Words only: what a page draws
// with is the config's roles, and what it shows comes from the token file.

/** A section of the Foundations page. A `collection` is a token group of `tokens.collections`. */
export type FoundationsSection = ColorSection | RampSection | TypeSection | ScalesSection | ModesSection;

/** A color collection's tokens as swatches, one panel per mode side by side, each swatch with its value and alias. */
export interface ColorSection {
  kind: "colors";
  collection: string;
  title: string;
  description?: string;
  /**
   * The swatch groups, in order: a label, and the name prefixes whose tokens it shows (in the token file's order).
   * Without groups, one group per first part of a name ("surface" for surface/page).
   */
  groups?: { label: string; prefixes: string[] }[];
}

/** A ramps collection (ramp → step → value) as rows of swatches. */
export interface RampSection {
  kind: "ramps";
  collection: string;
  title: string;
  description?: string;
}

/** The text styles (`tokens.typography`): each style's name, size, line height and font style beside a sample. */
export interface TypeSection {
  kind: "typography";
  title: string;
  description?: string | ((facts: { fontFamily: string }) => string);
  /** Sample text by style; a style without one shows its own name. */
  samples?: Record<string, string>;
  /** A note under the specimens, in the note role. */
  note?: string;
}

/**
 * Dimension scales: panels side by side (in the frame `row`). Each panel shows the tokens of its collection whose names
 * match `match` (a regular expression; every token without one), each drawn as its Figma scopes say: a gap as a bar of
 * that width, a corner radius as a rounded square, a stroke width as an outlined sample, a width or height as a square
 * of that size (a bar when it is wider than 64), anything else as its value. Bars are listed in the panel; the other
 * samples sit side by side in the panel's `row` when it has one.
 */
export interface ScalesSection {
  kind: "scales";
  title: string;
  description?: string;
  /** The frame the panels sit in. */
  row: string;
  panels: {
    name: string;
    /** A label at the top of the panel. */
    label?: string;
    collection: string;
    match?: string;
    row?: { name: string; align?: "MIN" | "CENTER" | "MAX" };
  }[];
}

/**
 * A moded collection whose values alias other collections (such as density), one panel per mode: each token with the
 * name it aliases and that token's value, then the design system's own sample (a hook its plugin passes).
 */
export interface ModesSection {
  kind: "modes";
  collection: string;
  title: string;
  description?: string;
}

/** The Foundations page: its frame's name and title, its intro, and its sections in order. */
export interface FoundationsContent {
  title: string;
  intro?: string;
  sections: FoundationsSection[];
}

/** Every Figma documentation page's words. */
export interface FigmaContent {
  foundations: FoundationsContent;
}
