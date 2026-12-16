// The article format: an explanatory page a design system writes once as data and shows on its website
// (site/render/article.ts draws it in the page shell, styled by `roles`). A page has a title, a lead and sections; each
// section a heading and blocks: paragraphs, lists, numbered steps, notes, link lists, excerpts, and figures. Text may
// use `backticks` for code, and an address in parentheses becomes a link, as in a setup block.
//
// A figure is an image file or a drawing (an SVG written inline). A drawing names no color: each shape carries one of
// the figure classes below, which the renderer styles with the site's roles, so the same drawing takes any site's
// theme, in every color mode. articleProblems says what breaks these rules; the renderer stops on the first.
//
// Each of these is opt-in, and a page that doesn't use it renders as it did before it existed: a site's kinds of box
// (the kindN classes, from roles.kindN), a wide drawing that scrolls in its own frame (`minWidth`), two pictures side
// by side (a `pair` block), and the contents list closed under one line (`collapseContents`). A page that uses any
// of them takes its CSS from articleCss(page) (site/render/article.ts).

/** A page of explanation: its title (the page's h1), the paragraph under it, and its sections in order. */
export interface ArticlePage {
  title: string;
  /** The paragraph under the title. */
  lead?: string;
  /** With a label, a list of the sections' links under the lead, named by it for screen readers ("On this page"). */
  contents?: string;
  /**
   * With `contents`: the list closed under one line, its label, which opens it on a click (or Enter or Space). Native
   * (a details element), so it works without JavaScript.
   */
  collapseContents?: boolean;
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

/** A picture in a pair: an image file (its address from the site's root), its text alternative and caption, and a link. */
export interface PairPicture {
  image: { src: string; width: number; height: number };
  alt: string;
  caption: string;
  /** Where the picture leads: an address ("https://…") or a path from the site's root (its full-size file, say). */
  url?: string;
}
/** Text in a pair, in the same frame and shape as the picture beside it (for a row with one picture). */
export interface PairText {
  text: string;
  caption?: string;
}
export type PairItem = PairPicture | PairText;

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
   * reader reads instead of it. A drawing may also take `minWidth` (CSS pixels): the narrowest it is shown, so on a
   * narrower screen its frame scrolls sideways instead of shrinking it (for wide, short drawings; a tall one is read on
   * a phone by zooming the page).
   */
  | {
      kind: "figure";
      caption: string;
      alt: string;
      svg?: string;
      image?: { src: string; width: number; height: number };
      minWidth?: number;
    }
  /** Two pictures side by side (or a picture and a text), each with its caption; one under the other on a phone. */
  | { kind: "pair"; items: PairItem[] };

/**
 * The classes a drawing's shapes use, styled with the site's roles: `ink` text and solid marks (text), `muted`
 * secondary text (textMuted), `line` lines, arrows and outlines (borderStrong, no fill), `panel` boxes (panel, with a
 * border), `accent` marks in the accent color (accent; with `line`, an accent line), `accent-subtle` highlighted
 * boxes (accentSubtle, with an accent border).
 */
export const FIGURE_CLASSES = ["ink", "muted", "line", "panel", "accent", "accent-subtle"] as const;

/**
 * A site's kinds of box, each a color role the site's config names (roles.kind1, roles.kind2, …: its own tokens; the
 * meaning of each is the drawing's, given by its key): `kindN-outline`, an outline in the kind's color (no fill; on a
 * `panel` box, the panel's fill with the kind's edge; with `line`, a line in it), and `kindN-fill`, a solid mark in it
 * (a key's swatch, a dot). Never text: a kind is checked at 3:1, as an outline needs, and text needs more.
 */
export const KIND_CLASS = /^kind([1-9][0-9]?)-(outline|fill)$/;

/** The elements of a drawing that paint, each of which must carry a figure class. */
const DRAWN = ["rect", "circle", "ellipse", "path", "line", "polyline", "polygon", "text"];

/** A section's anchor: its id, or its heading in lower case with every run of other characters as one hyphen. */
export const sectionId = (section: ArticleSection) =>
  section.id ?? section.heading.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The id a figure's caption gets, when the renderer needs one (a scrolling frame names its figure by it). */
export const figureId = (section: ArticleSection, figure: number) => `${sectionId(section)}-figure-${figure}`;

const classNames = (svg: string) => [...svg.matchAll(/\sclass="([^"]*)"/g)].flatMap(([, c]) => c.split(/\s+/).filter(Boolean));

/** The kinds (N of kindN) a drawing uses, in order. */
export const drawingKinds = (svg: string): number[] =>
  [...new Set(classNames(svg).flatMap((name) => KIND_CLASS.exec(name)?.[1] ?? []).map(Number))].sort((a, b) => a - b);

/** The kinds every drawing of a page uses, in order. */
export const pageKinds = (page: ArticlePage): number[] =>
  [...new Set(page.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "figure" && b.svg ? drawingKinds(b.svg) : []))))].sort((a, b) => a - b);

/** What a pair picture's address may be: an address, or a path from the site's root. */
function addressProblem(url: string): string | null {
  if (/^https:\/\/\S+$/.test(url)) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return "isn't an https:// address or a path from the site's root";
  if (url.startsWith("/") || url.startsWith("#")) return "starts with / or #: a path from the site's root starts with its first folder";
  if (/\s/.test(url) || url.split(/[?#]/)[0].split("/").includes("..")) return "isn't a path from the site's root";
  return null;
}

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
  for (const name of classNames(svg)) {
    if (!(FIGURE_CLASSES as readonly string[]).includes(name) && !KIND_CLASS.test(name))
      problems.push(`uses the class "${name}", which isn't a figure class (${FIGURE_CLASSES.join(", ")}, or a kind's: kindN-outline, kindN-fill)`);
  }
  for (const [tag, name] of svg.matchAll(new RegExp(`<(${DRAWN.join("|")})(?=[\\s/>])[^>]*>`, "g"))) {
    if (!/\sclass="[^"]*\S[^"]*"/.test(tag)) problems.push(`has a <${name}> without a figure class`);
    const kind = name === "text" ? classNames(tag).find((c) => KIND_CLASS.test(c)) : undefined;
    if (kind) problems.push(`has a <text> in a kind's class (${kind}): text stays ink or muted`);
  }
  return problems;
}

/** What articleProblems needs to know of the site: the kinds its config names (roles.kindN), when it checks them. */
export interface ArticleSite {
  kinds?: readonly number[];
}

/**
 * Every way a page breaks the format, as lines; empty when it doesn't. With `site.kinds`, a drawing may use only the
 * kinds the site names (the renderer passes the config's).
 */
export function articleProblems(page: ArticlePage, site: ArticleSite = {}): string[] {
  const problems: string[] = [];
  if (!page.title.trim()) problems.push("the page has no title");
  if (page.sections.length === 0) problems.push(`"${page.title}" has no sections`);
  if (page.collapseContents && !page.contents) problems.push(`"${page.title}": collapseContents needs contents (the line's label)`);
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
        if (block.svg && site.kinds)
          for (const kind of drawingKinds(block.svg)) if (!site.kinds.includes(kind)) problems.push(`${at}: the drawing uses kind${kind}, which the site's config doesn't name (roles.kind${kind})`);
        if (block.minWidth !== undefined) {
          if (!block.svg) problems.push(`${at}: minWidth is for a drawing (svg), not an image`);
          if (!Number.isInteger(block.minWidth) || block.minWidth <= 0) problems.push(`${at}: minWidth must be a positive whole number of pixels, not ${block.minWidth}`);
        }
      }
      if (block.kind === "pair") {
        if (block.items.length !== 2) problems.push(`${at} has ${block.items.length} items, not 2`);
        if (!block.items.some((item) => "image" in item)) problems.push(`${at} has no picture`);
        block.items.forEach((item, j) => {
          const the = `${at}, item ${j + 1}`;
          if ("image" in item) {
            if (!item.alt.trim()) problems.push(`${the} has no text alternative (alt)`);
            if (!item.caption.trim()) problems.push(`${the} has no caption`);
            if (!(item.image.width > 0 && item.image.height > 0)) problems.push(`${the}: its image needs a width and a height`);
            const wrong = item.url !== undefined ? addressProblem(item.url) : null;
            if (wrong) problems.push(`${the}: its url "${item.url}" ${wrong}`);
          } else if (!item.text.trim()) problems.push(`${the} has no text`);
        });
      }
    });
  }
  // The ids the new parts give the page (a scrolling figure's caption).
  const ids = new Map<string, string>();
  for (const s of page.sections) {
    ids.set(sectionId(s), "a section's anchor");
    ids.set(`${sectionId(s)}-title`, "a section's heading");
  }
  for (const section of page.sections) {
    let figure = 0;
    for (const block of section.blocks) {
      if (block.kind === "figure") figure++;
      const own = block.kind === "figure" && block.minWidth !== undefined ? figureId(section, figure) : undefined;
      if (own === undefined) continue;
      if (ids.has(own)) problems.push(`"${page.title}", section "${section.heading}": the figure's caption id "${own}" is ${ids.get(own)} already`);
      ids.set(own, "a figure's caption");
    }
  }
  return problems;
}
