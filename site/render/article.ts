// An article page (format/article.ts) as HTML for the page shell's `main`, and its CSS (ARTICLE_CSS), styled by
// `roles`. A page module calls it from its build(ctx):
//   renderPage({ …, main: articleHtml(page, { base }), css: ARTICLE_CSS })
// It stops, with one line, on the first thing articleProblems finds. A drawing's shapes take the site's colors from
// the figure classes; the figure's text alternative is given to the drawing (role="img") or the image.
//
// A page that uses the opt-in parts (kinds of box, a scrolling frame, the collapsed contents) passes articleCss(page)
// instead: ARTICLE_CSS and the rules for what the page uses, so a page that uses none gets ARTICLE_CSS as it is.

import { esc } from "../shell.mjs";
import { articleProblems, figureId, pageKinds, sectionId, type ArticleBlock, type ArticlePage, type ArticleSection } from "../../format/article";
import { excerpt } from "./excerpt";
import { kindContrastProblems, kindContrast, siteKinds } from "./kinds";
import { inlineText, local } from "./text";

export interface ArticleOptions {
  /** The way back to the site root from the page ("" at the root, "../" one folder down), as for renderPage. */
  base?: string;
  /** The address of a commit, for an excerpt read from one. */
  commitUrl?: (commit: string) => string;
}

/** The article: its title, lead, contents (with a label), and sections. */
export function articleHtml(page: ArticlePage, options: ArticleOptions = {}): string {
  const kinds = pageKinds(page);
  const problems = articleProblems(page, kinds.length ? { kinds: siteKinds() } : {});
  if (problems.length) throw new Error(`articleHtml: ${problems[0]}${problems.length > 1 ? ` (and ${problems.length - 1} more)` : ""}`);
  if (kinds.length) {
    const weak = kindContrastProblems(kindContrast());
    if (weak.length) throw new Error(`articleHtml: "${page.title}" draws kinds of box, and ${weak[0]}${weak.length > 1 ? ` (and ${weak.length - 1} more)` : ""}`);
  }
  const base = options.base ?? "";
  const inline = (text: string) => inlineText(text, base);
  const block = (b: ArticleBlock, section: ArticleSection, figure: number): string => {
    switch (b.kind) {
      case "paragraph":
        return `<p>${inline(b.text)}</p>`;
      case "list":
        return `<ul>${b.items.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
      case "steps":
        return `<ol class="article-steps">${b.items.map((item) => `<li>${inline(item)}</li>`).join("")}</ol>`;
      case "note":
        return `<div class="article-note" role="note"><p>${b.label ? `<strong>${esc(b.label)}.</strong> ` : ""}${inline(b.text)}</p></div>`;
      case "links":
        return `<ul class="article-links">${b.links
          .map((l) => `<li><a href="${esc(local(l.url, base))}">${esc(l.label)}</a>${l.note ? `<span class="article-links__note">${inline(l.note)}</span>` : ""}</li>`)
          .join("")}</ul>`;
      case "excerpt": {
        if (b.commit && !options.commitUrl) throw new Error(`articleHtml: "${page.title}": an excerpt from commit ${b.commit} needs commitUrl`);
        return excerpt({ ...b, language: "text" }, options.commitUrl ?? (() => ""));
      }
      case "figure": {
        const body = b.svg
          ? b.svg.trim().replace(/^<svg/, `<svg role="img" aria-label="${esc(b.alt)}"${b.minWidth ? ` style="min-width: ${b.minWidth}px"` : ""}`)
          : `<img src="${esc(base + b.image!.src)}" alt="${esc(b.alt)}" width="${b.image!.width}" height="${b.image!.height}">`;
        if (b.minWidth) {
          const id = figureId(section, figure);
          return `<figure class="article-figure"><div class="article-figure__frame article-figure__frame--scroll" tabindex="0" role="region" aria-labelledby="${id}">${body}</div><figcaption id="${id}">${inline(b.caption)}</figcaption></figure>`;
        }
        return `<figure class="article-figure"><div class="article-figure__frame">${body}</div><figcaption>${inline(b.caption)}</figcaption></figure>`;
      }
    }
  };
  const list = page.contents ? `<ul>${page.sections.map((s) => `<li><a href="#${sectionId(s)}">${esc(s.heading)}</a></li>`).join("")}</ul>` : "";
  const contents = !page.contents
    ? ""
    : page.collapseContents
      ? `\n<details class="article-contents article-contents--collapsed"><summary>${esc(page.contents)}</summary><nav aria-label="${esc(page.contents)}">${list}</nav></details>`
      : `\n<nav class="article-contents" aria-label="${esc(page.contents)}">${list}</nav>`;
  const sections = page.sections.map((s) => {
    const id = sectionId(s);
    let figure = 0;
    return `<section class="article-section" id="${id}" aria-labelledby="${id}-title">
  <h2 id="${id}-title">${esc(s.heading)}</h2>
  ${s.blocks.map((b) => block(b, s, b.kind === "figure" ? ++figure : figure)).join("\n  ")}
</section>`;
  });
  return `<article class="article">
<h1>${esc(page.title)}</h1>${page.lead ? `\n<p class="lead">${inline(page.lead)}</p>` : ""}${contents}
${sections.join("\n")}
</article>`;
}

/** The article's CSS, in roles, with the figure classes a drawing uses (format/article.ts FIGURE_CLASSES). */
export const ARTICLE_CSS = `
.article-contents ul { display: flex; flex-wrap: wrap; gap: 4px 16px; list-style: none; margin: 16px 0 0; padding: 0; }
.article-section { margin: 32px 0 0; scroll-margin-top: 16px; }
.article ul, .article ol { margin: 0 0 16px; padding-left: 24px; max-width: 72ch; }
.article li { margin: 0 0 4px; }
.article-steps > li::marker { font-weight: 600; }
.article-note { margin: 0 0 16px; padding: 12px 16px; border-left: 3px solid role(accent); background: role(hover); max-width: 72ch; }
.article-note p { margin: 0; }
.article ul.article-links { list-style: none; padding-left: 0; }
.article-links li { margin: 0 0 8px; }
.article-links__note { display: block; font-size: 13px; color: role(textMuted); }
.article-figure { margin: 24px 0; }
.article-figure__frame { padding: 16px; border: 1px solid role(border); border-radius: role(radiusMd); background: role(panel); }
.article-figure__frame svg, .article-figure__frame img { display: block; width: 100%; height: auto; }
.article-figure figcaption { margin-top: 8px; font-size: 13px; color: role(textMuted); max-width: 72ch; }
/* A drawing's figure classes: the site's colors, in every color mode. */
.article-figure svg .ink { fill: role(text); }
.article-figure svg .muted { fill: role(textMuted); }
.article-figure svg .line { fill: none; stroke: role(borderStrong); }
.article-figure svg .panel { fill: role(panel); stroke: role(border); }
.article-figure svg .accent { fill: role(accent); }
.article-figure svg .line.accent { fill: none; stroke: role(accent); }
.article-figure svg .accent-subtle { fill: role(accentSubtle); stroke: role(accent); }
`;

/** A kind's two classes, in its role's color: an outline (on a panel box, the panel's fill), and a solid mark. */
export const kindCss = (kind: number) => `.article-figure svg .kind${kind}-outline { fill: none; stroke: role(kind${kind}); }
.article-figure svg .panel.kind${kind}-outline { fill: role(panel); }
.article-figure svg .kind${kind}-fill { fill: role(kind${kind}); }
`;

/** A wide drawing's frame, which scrolls sideways (as the token diagram's does), and shows its keyboard focus. */
export const SCROLL_CSS = `.article-figure__frame--scroll { overflow-x: auto; }
.article-figure__frame--scroll:focus-visible { outline: 2px solid role(focus); outline-offset: 2px; }
`;

/** The contents closed under one line: its label in the link color, its marker kept, the shell's focus outline. */
export const COLLAPSED_CSS = `.article-contents--collapsed { margin: 16px 0 0; }
.article-contents--collapsed summary { width: fit-content; cursor: pointer; color: role(accent); }
.article-contents--collapsed ul { margin-top: 8px; }
`;

/** ARTICLE_CSS, then the rules for each opt-in part the page uses (and only those). */
export function articleCss(page: ArticlePage): string {
  const blocks = page.sections.flatMap((s) => s.blocks);
  const figures = blocks.flatMap((b) => (b.kind === "figure" ? [b] : []));
  return (
    ARTICLE_CSS +
    pageKinds(page).map(kindCss).join("") +
    (figures.some((f) => f.minWidth !== undefined) ? SCROLL_CSS : "") +
    (page.contents && page.collapseContents ? COLLAPSED_CSS : "")
  );
}
