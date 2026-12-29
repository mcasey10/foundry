// The website's formats: what a page module gets, what it is, and what a page list exports; and the words of the token
// reference. A design system's pages (foundry.config.json `site.pages`) are modules of this shape; the runner
// (pages.ts, `foundry site:pages`) writes them, and check-excerpts.ts runs the excerpt checks of the pages that have
// them. The token reference (tokens/site.mjs) takes its words from `site.tokenSite`, and every page its footer from the
// page list.

import type { FoundryConfig } from "../config/types";

/** What every page module gets. */
export interface SiteContext {
  /** The design system's root (the folder of foundry.config.json). */
  root: string;
  config: FoundryConfig;
  /** The design system's version (designSystem.versionFrom). */
  version: string;
  /** The addresses module (addresses.module), as imported. */
  addresses: Record<string, unknown>;
  /** The color modes the site offers (site.colorCollection), in order. */
  modes: string[];
}

export interface PageModule {
  /** A nav item id from site.nav ("start", "install", …): the shell marks it as current. */
  id: string;
  /** Where it's written under the site folder: "index.html", "install/index.html". */
  out: string;
  /** The whole document, built with the shell's renderPage or renderFramePage. */
  build(ctx: SiteContext): string | Promise<string>;
  /** Files copied beside it, [from the root, to under the site folder], after every page is written. */
  copies?(ctx: SiteContext): [string, string][];
  /**
   * For a page that shows excerpts read from files: what the check covers (printed before " — N problem(s).") and
   * its problems. check:excerpts runs it without building the site.
   */
  excerpts?: { what: string; problems(ctx: SiteContext): string[] | Promise<string[]> };
}

/** A token reference section's words: its label in the page's own menu, and its heading (both text). */
interface SectionWords {
  label: string;
  heading: string;
}

/**
 * One section of the token reference, built from the config's collections (tokens.collections):
 * - `color`: each flat color collection, a column per mode, with the alias each value names;
 * - `primitives`: the color ramps (collections of shape "ramps");
 * - `scales`: the dimension collections with one mode (a token whose Figma scopes include CORNER_RADIUS is drawn as a
 *   radius, the others as a bar);
 * - `density`: the dimension collections with modes, each value with the token it aliases;
 * - `type`: the text styles (tokens.typography);
 * - `contrast`: every pair of the contrast rules (tokens.contrast), with its ratio.
 * `intro` is the paragraph under the heading (HTML); values handed to it are escaped.
 */
export type TokenSection =
  | (SectionWords & { id: "color" | "primitives" | "scales"; intro: string })
  /** `switches`: how to choose each mode but the default in CSS (<code>.stl-density-compact</code>). */
  | (SectionWords & { id: "density"; intro(values: { defaultMode: string; switches: string[] }): string })
  | (SectionWords & { id: "type"; intro(values: { fontFamily: string }): string })
  | (SectionWords & { id: "contrast"; intro(values: { pairs: number; modes: number; failures: number }): string });

/** What site.tokenSite exports (as its default): the token reference's words. */
export interface TokenSiteCopy {
  title: string;
  description: string;
  heading: string;
  /**
   * The lead paragraph (HTML), given the version and the site's color modes (site.colorCollection), escaped: all of
   * them in order as `modes`, and the first two as `light` and `dark`, whatever they are called.
   */
  lead(values: { light: string; dark: string; modes: string[]; version: string }): string;
  /** The sections, in order (three to a line in the page's own menu), each with its words. */
  sections: TokenSection[];
  /** The type specimens: text, tabular figures, and a monospace style. */
  samples: { text: string; numeric: string; mono: string };
  /** The footer's words when the site has no page list (site.pages); with one, the page list's footer is used. */
  footer?: SiteFooter;
}

/** The footer every page of the website shows, after the brand, the version and the link to the releases. */
export interface SiteFooter {
  /** The label of the link to the repository. */
  repository: string;
  /** The lines after the links, in order, as text. */
  notes: string[];
}

/**
 * The words around an article's drawings. Foundry has its own (DRAWING_WORDS in shell.mjs); a page list gives any it
 * wants to change.
 */
export interface DrawingWords {
  /** The link under a drawing to the page that holds only it: "View full size". */
  open: string;
  /** The cue above a drawing while its frame scrolls sideways: "Scroll sideways to see the whole drawing." */
  scroll: string;
  /** The start of that page's link back, before the article's title: "Back to". */
  back: string;
}

/** What site.pages exports (as its default). */
export interface PageList {
  /** In build order. */
  pages: PageModule[];
  /** The line the runner prints at the end, verbatim. */
  done: string;
  /** The footer's words, for every page (the token reference's too). */
  footer: SiteFooter;
  /** The words around articles' drawings, any of them in place of Foundry's. */
  drawings?: Partial<DrawingWords>;
}
