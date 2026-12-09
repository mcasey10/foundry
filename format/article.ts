// The article format: an explanatory page a design system writes once as data and shows on its website
// (site/render/article.ts draws it in the page shell, styled by `roles`). A page has a title, a lead and sections; each
// section a heading and blocks: paragraphs, lists, numbered steps, notes, link lists, excerpts, and figures. Text may
// use `backticks` for code, and an address in parentheses becomes a link, as in a setup block.
//
// A figure is an image file or a drawing (an SVG written inline). A drawing names no color: each shape carries one of
// the figure classes below, which the renderer styles with the site's roles, so the same drawing takes any site's
// theme, in every color mode. articleProblems says what breaks these rules; the renderer stops on the first.

/** A page of explanation: its title (the page's h1), the paragraph under it, and its sections in order. */
export interface ArticlePage {
  title: string;
  /** The paragraph under the title. */
  lead?: string;
  /** With a label, a list of the sections' links under the lead, named by it for screen readers ("On this page"). */
  contents?: string;
  sections: ArticleSection[];
}

/** A section: its heading (an h2), and its blocks in order. `id` is its anchor (#id); from the heading when left out. */
export interface ArticleSection {
  id?: string;
  heading: string;
  blocks: ArticleBlock[];
}

/** A link in a link list, with an optional line under it. Addresses on the website itself become relative. */
export interface ArticleLink {
  label: string;
  url: string;
  note?: string;
}

export type ArticleBlock =
  | { kind: "paragraph"; text: string }
  /** A list whose order doesn't matter. */
  | { kind: "list"; items: string[] }
  /** Numbered steps, in order. */
  | { kind: "steps"; items: string[] }
  /** A note set apart from the text, with an optional label shown first ("Limit"). */
  | { kind: "note"; text: string; label?: string }
  | { kind: "links"; links: ArticleLink[] }
  /** Text read from a file (site/excerpts.ts reads it), captioned with its source; a commit's needs a commit link. */
  | { kind: "excerpt"; source: string; label: string; text: string; commit?: string }
  /**
   * A figure: a drawing (`svg`, written inline, its shapes styled by the figure classes) or an image file (`image`,
   * its address from the site's root), never both; a caption shown under it, and `alt`, the text alternative a screen
   * reader reads instead of it.
   */
  | { kind: "figure"; caption: string; alt: string; svg?: string; image?: { src: string; width: number; height: number } };

/**
 * The classes a drawing's shapes use, styled with the site's roles: `ink` text and solid marks (text), `muted`
 * secondary text (textMuted), `line` lines, arrows and outlines (borderStrong, no fill), `panel` boxes (panel, with a
 * border), `accent` marks in the accent color (accent; with `line`, an accent line), `accent-subtle` highlighted
 * boxes (accentSubtle, with an accent border).
 */
export const FIGURE_CLASSES = ["ink", "muted", "line", "panel", "accent", "accent-subtle"] as const;

/** The elements of a drawing that paint, each of which must carry a figure class. */
const DRAWN = ["rect", "circle", "ellipse", "path", "line", "polyline", "polygon", "text"];

/** A section's anchor: its id, or its heading in lower case with every run of other characters as one hyphen. */
export const sectionId = (section: ArticleSection) =>
  section.id ?? section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** What makes a drawing unusable in any theme: a color written into it, a style, a script, or a shape without a class. */
export function drawingProblems(svg: string): string[] {
  const problems: string[] = [];
  if (!/^\s*<svg[\s>]/.test(svg)) problems.push("doesn't start with <svg");
  if (!/viewBox="[^"]+"/.test(svg)) problems.push("has no viewBox, so it can't scale to its frame");
  if (/<script|\son[a-z]+\s*=/i.test(svg)) problems.push("has a script");
  if (/\sstyle\s*=|<style/i.test(svg)) problems.push("has a style; use the figure classes");
  for (const [, attribute, value] of svg.matchAll(/\s(fill|stroke|color|stop-color)\s*=\s*"([^"]*)"/g)) {
    if (value !== "none") problems.push(`writes ${attribute}="${value}"; use the figure classes`);
  }
  if (/\srole\s*=|\saria-label\s*=/.test(svg)) problems.push("has its own role or aria-label; the figure's alt gives it");
  for (const [, classes] of svg.matchAll(/\sclass="([^"]*)"/g)) {
    for (const name of classes.split(/\s+/).filter(Boolean)) {
      if (!(FIGURE_CLASSES as readonly string[]).includes(name)) problems.push(`uses the class "${name}", which isn't a figure class (${FIGURE_CLASSES.join(", ")})`);
    }
  }
  for (const [tag, name] of svg.matchAll(new RegExp(`<(${DRAWN.join("|")})(?=[\\s/>])[^>]*>`, "g"))) {
    if (!/\sclass="[^"]*\S[^"]*"/.test(tag)) problems.push(`has a <${name}> without a figure class`);
  }
  return problems;
}

/** Every way a page breaks the format, as lines; empty when it doesn't. */
export function articleProblems(page: ArticlePage): string[] {
  const problems: string[] = [];
  if (!page.title.trim()) problems.push("the page has no title");
  if (page.sections.length === 0) problems.push(`"${page.title}" has no sections`);
  const seen = new Set<string>();
  for (const section of page.sections) {
    const id = sectionId(section);
    const where = `"${page.title}", section "${section.heading}"`;
    if (!section.heading.trim()) problems.push(`"${page.title}" has a section without a heading`);
    if (!id) problems.push(`${where} has no anchor: give it an id`);
    else if (seen.has(id)) problems.push(`${where}: its anchor #${id} is used twice`);
    seen.add(id);
    if (section.blocks.length === 0) problems.push(`${where} has no blocks`);
    section.blocks.forEach((block, i) => {
      const at = `${where}, block ${i + 1} (${block.kind})`;
      if ((block.kind === "list" || block.kind === "steps") && block.items.length === 0) problems.push(`${at} has no items`);
      if (block.kind === "links" && block.links.length === 0) problems.push(`${at} has no links`);
      if (block.kind === "figure") {
        if (!block.alt.trim()) problems.push(`${at} has no text alternative (alt)`);
        if (!block.caption.trim()) problems.push(`${at} has no caption`);
        if (Boolean(block.svg) === Boolean(block.image)) problems.push(`${at} needs a drawing (svg) or an image, not ${block.svg ? "both" : "neither"}`);
        if (block.svg) for (const p of drawingProblems(block.svg)) problems.push(`${at}: the drawing ${p}`);
      }
    });
  }
  return problems;
}
