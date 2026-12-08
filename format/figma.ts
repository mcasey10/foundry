// The Figma documentation pages' content format: the words a design system hands Foundry's page builders
// (plugin/library/pages/) besides its config and its roles. The design system keeps them in a content module
// (Sterling: content/figma.ts) and its plugin's entry passes them to the builders. Words only, and the cover's sizes:
// what a page draws with is the config's roles, and what it shows comes from the token file.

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

/** What a page's words may be made from: the design system's name and tagline (`designSystem`) and its version. */
export interface DocFacts {
  name: string;
  tagline: string;
  version: string;
}

/** Words, or words made from the facts. */
export type Words = string | ((facts: DocFacts) => string);

/** A Read me row that links somewhere: the term, the link (shown as `label`, or the address without its scheme), a note. */
export interface ReadmeLink {
  term: string;
  url: string;
  label?: string;
  note: string;
}

/** A titled panel of the Read me page: links, a definition list, numbered steps, or a paragraph with linked parts. */
export type ReadmeSection =
  | { kind: "links"; title: string; rows: ReadmeLink[] }
  | { kind: "definitions"; title: string; rows: [term: string, description: string][] }
  | { kind: "steps"; title: string; items: string[] }
  | { kind: "paragraph"; title: string; text: string; links?: { part: string; url: string }[] };

/**
 * The Read me page: its frame's name, an optional width, the line under the design system's name (`subtitle`), the
 * intro, the sections in order, and a footer.
 */
export interface ReadmeContent {
  title: string;
  width?: number;
  subtitle?: Words;
  intro: Words;
  sections: ReadmeSection[];
  footer?: string;
}

/** A line of cover type: its size, font style (of the text styles' font family) and letter spacing in percent. */
export interface CoverType {
  size: number;
  style: string;
  letterSpacing?: number;
}

/**
 * The Cover page: one frame of `width` × `height`, the design system's name and tagline (`designSystem`) with the version
 * on the left, the design system's montage (a hook) on the right, a credit at the bottom left. It is set as the file's
 * thumbnail. Cover type is larger than any text style, so each line gives its own size.
 */
export interface CoverContent {
  title: string;
  width: number;
  height: number;
  /** The padding left and right, and the credit's distance from the left edge. */
  padding: number;
  /** The width of the name, tagline and version block. */
  titleWidth: number;
  /** The modes the cover is pinned to, by token group; `figma.pinModes` without it. */
  pinModes?: Record<string, string>;
  /** A line above the name, in the accent role. */
  eyebrow?: CoverType & { text: string };
  /** The name; `nudge` moves it left so a round first letter lines up optically with the lines around it. */
  name: CoverType & { nudge?: number };
  /**
   * The tagline; `breakAfter` starts a second line after that word. With `wrap` (pre.11), it wraps at `titleWidth`
   * instead of running at its natural width, so it stays inside the title block.
   */
  tagline?: CoverType & { breakAfter?: string; wrap?: boolean };
  /** The version, in an outlined pill. */
  version?: CoverType & { text: Words };
  /** An address under the version, underlined so it isn't marked by color alone. */
  link?: CoverType & { url: string; label?: string };
  /** A credit, bottom left, `offset` below the bottom padding's top. */
  credit?: CoverType & { text: string; offset?: number };
}

/**
 * The Components page's words: its title and description, each section's description by its title, and the labels of a
 * component's usage note (from the documentation registry). With components on a page per category
 * (`figma.componentPages`), each page's frame has the page's name as its title and `pages[page]` (else `description`)
 * as its description. The annotated layout (`figma.componentPages.layout: "annotated"`) needs `header`, `examples`,
 * `annotations` and `statuses`; a test page (`figma.testPage`) needs `test`.
 */
export interface ComponentsContent {
  title: string;
  description: string;
  sections: Record<string, string>;
  usage: { use: string; dont: string; guidance: string };
  /** A component page's description, by page name. */
  pages?: Record<string, string>;
  /** The status words an annotations entry's `status` is one of. */
  statuses?: string[];
  /** The header card's labels (the guidance label is `usage.guidance`). */
  header?: { category: string; status: string; builtFrom: string; variants: string; summary: string; none: string };
  /** The examples row's caption. */
  examples?: { caption: string };
  /** The annotation block's headings. */
  annotations?: { title: string; settings: string; accessibility: string; wording: string; do: string; dont: string };
  /** The test page's description, under its name. */
  test?: { description: string };
  /**
   * The page frame's heading under `figma.componentSections`: a pattern with "{category}" for the page's name
   * ("{category} — Contents" → "Data — Contents").
   */
  contents?: { heading: string };
  /** The guidance cards' titles and labels (`figma.guidanceColumn: "cards"`; plugin/core/plan.ts CardWords). */
  cards?: {
    description: string;
    definition: string;
    usage: string;
    code: string;
    category: string;
    status: string;
    builtFrom: string;
    properties: string;
    parts: string;
    behavior: string;
    layout: string;
    use: string;
    dont: string;
    related: string;
    storybook: string;
    none: string;
    /** The Definition's sub-heading over the variants. */
    variants: string;
    /** Each property type's name, by Figma's type: TEXT, BOOLEAN, INSTANCE_SWAP, SLOT. */
    propertyTypes: Record<string, string>;
  };
}

/**
 * The Guidelines page's words: title, width, intro, the word before a row of related links, the "Component usage"
 * section (one entry per component in the documentation registry), and a footer.
 */
export interface GuidelinesContent {
  title: string;
  width?: number;
  intro: string;
  related: string;
  componentUsage?: { title: string; summary: string; use: string; dont: string };
  footer?: string;
}

/** The Patterns page's words: title, width, intro, the labels of a pattern's "use" and "don't use", and a footer. */
export interface PatternsContent {
  title: string;
  width?: number;
  intro: string;
  use: string;
  dont: string;
  /** The widest a pattern's notes grow beside its composition. */
  notesWidth?: number;
  footer?: string;
}

/** Every Figma documentation page's words; a design system gives the pages it builds. */
export interface FigmaContent {
  foundations?: FoundationsContent;
  readme?: ReadmeContent;
  cover?: CoverContent;
  components?: ComponentsContent;
  guidelines?: GuidelinesContent;
  patterns?: PatternsContent;
}
