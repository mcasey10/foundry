// An article page (format/article.ts) as HTML for the page shell's `main`, and its CSS (ARTICLE_CSS), styled by
// `roles`. A page module calls it from its build(ctx):
//   renderPage({ …, main: articleHtml(page, { base }), css: ARTICLE_CSS })
// It stops, with one line, on the first thing articleProblems finds. A drawing's shapes take the site's colors from
// the figure classes; the figure's text alternative is given to the drawing (role="img") or the image.
//
// A page that uses the opt-in parts (kinds of box, a drawing's linked boxes, a scrolling frame, a pair, the collapsed
// contents, two sections side by side, a closed block) passes articleCss(page) instead: ARTICLE_CSS and the rules for
// what the page uses, so a page that uses none gets ARTICLE_CSS as it is. A page whose boxes open excerpts in a pop-up
// also passes ARTICLE_SCRIPT as its script; without it, each box's link goes to its excerpt below (and the browser opens
// a closed block to show one inside it).
//
// With site.fillColumn, lists, notes and captions fill the column, as the shell's paragraphs do. A drawing always scales
// to its figure's frame, and its caption is as wide as the figure.
//
// Every drawing also gets a page of its own that holds only it, from the window's edge to its edge, so a phone can show it
// at the full size of its screen and the browser's own zoom works on it alone. articleHtml hands each to the shell
// (addDrawingPage), site:pages writes it at <the article's folder>/<figureId>/, and a plain link under the drawing opens
// it, "View full size", shown only in a narrow or low window. A drawing that scrolls sideways (minWidth) has a cue above
// it, shown only while it does. The words are the shell's (drawingWords), and the page list can change them.

import { addDrawingPage, drawingWords, esc, textLimit } from "../shell.mjs";
import { STACK_WIDTH, articleProblems, boxOf, drawingId, figureId, pageKinds, sectionId, viewBoxOf, type ArticleBlock, type ArticlePage, type ArticleSection, type FigureLink, type PairItem } from "../../format/article";
import { excerpt } from "./excerpt";
import { kindContrastProblems, kindContrast, siteKinds } from "./kinds";
import { inlineText, local } from "./text";

export interface ArticleOptions {
  /** The way back to the site root from the page ("" at the root, "../" one folder down), as for renderPage. */
  base?: string;
  /** The address of a commit, for an excerpt read from one. */
  commitUrl?: (commit: string) => string;
}

/** A figure that is a drawing. */
type Drawing = Extract<ArticleBlock, { kind: "figure" }> & { svg: string };

/** A number as a percentage of a whole, short (no trailing zeros), for a box laid over its drawing. */
const percent = (part: number, whole: number) => `${Number(((part / whole) * 100).toFixed(4))}%`;

/** Where a box's link goes: an anchor on the page as it is; an address or a path from the root made relative. */
const href = (target: string, base: string) => (target.startsWith("#") || /^https:\/\//.test(target) ? local(target, base) : base + target);

/** A drawing as its text alternative and the shapes, for a screen reader to read as one picture. */
const picture = (svg: string, alt: string, minWidth?: number) =>
  svg.trim().replace(/^<svg/, `<svg role="img" aria-label="${esc(alt)}"${minWidth ? ` style="min-width: ${minWidth}px"` : ""}`);

/** A drawing whose boxes are links: the drawing hidden from screen readers, its text alternative, a link over each box. */
const linkedPicture = (svg: string, alt: string, links: FigureLink[], to: (target: string) => string, minWidth?: number) => {
  const [vx, vy, vw, vh] = viewBoxOf(svg)!;
  const items = links.map((l) => {
    const b = boxOf(svg, l.box)!;
    const place = `left: ${percent(b.x - vx, vw)}; top: ${percent(b.y - vy, vh)}; width: ${percent(b.width, vw)}; height: ${percent(b.height, vh)}`;
    return `<li><a class="article-figure__box" href="${esc(to(l.target))}" data-box="${esc(l.box)}" style="${place}"><span class="article-figure__label">${esc(l.label)}</span></a></li>`;
  });
  const drawing = svg.trim().replace(/^<svg/, `<svg aria-hidden="true" focusable="false"`);
  return `<p class="article-figure__alt">${esc(alt)}</p><div class="article-figure__map"${minWidth ? ` style="min-width: ${minWidth}px"` : ""}>${drawing}<ul class="article-figure__boxes">${items.join("")}</ul></div>`;
};

/** A drawing for a page one folder down: the pictures and links inside it that are relative to the article go up one. */
export const oneFolderDown = (svg: string) => svg.replace(/(\s(?:xlink:)?href=")(?![#/]|[a-z][a-z\d+.-]*:)/gi, "$1../");

/**
 * How wide a drawing is on its own page, from the window alone, as if nothing else were on the page: the widest of the
 * window, the drawing's minWidth, and the width at which it is as high as the window (at most its own size). So a
 * drawing opens filling a phone's screen, and what doesn't fit is a drag away; one with a minWidth opens at a size to
 * read.
 */
export function drawingWidth(svg: string, minWidth?: number): string {
  const box = viewBoxOf(svg);
  const widths = ["100%", ...(minWidth ? [`${minWidth}px`] : []), ...(box ? [`min(${box[2]}px, ${Number(((100 * box[2]) / box[3]).toFixed(3))}vh)`] : [])];
  return widths.length > 1 ? `max(${widths.join(", ")})` : widths[0];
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
  const words = drawingWords();
  let drawings = 0;
  /**
   * A drawing in the article: the cue, for one that can scroll sideways; its frame; the link to its own page, named for
   * screen readers by its section too; and its caption. Its own page is handed to the shell, which site:pages writes.
   */
  const drawn = (b: Drawing, section: ArticleSection, figure: number): string => {
    drawings++;
    const id = figureId(section, figure);
    const several = section.blocks.filter((other) => other.kind === "figure" && other.svg).length > 1;
    const heading = several ? `${section.heading} (${figure})` : section.heading;
    addDrawingPage({
      folder: id,
      anchor: drawingId(section, figure),
      title: `${heading}: ${page.title}`,
      heading,
      article: page.title,
      css: articleCss({ title: page.title, sections: [{ heading: section.heading, blocks: [b] }] }),
      // From the drawing's page, one folder down: a "#" goes to the article, a path from the root one more folder up.
      main: (article) => {
        const to = (target: string) => (target.startsWith("#") ? article + target : href(target, `../${base}`));
        const svg = oneFolderDown(b.svg);
        const body = b.links ? linkedPicture(svg, b.alt, b.links, to) : picture(svg, b.alt);
        return `<figure class="article-figure${b.links ? " article-figure--linked" : ""}"><div class="article-figure__full" style="width: ${drawingWidth(b.svg, b.minWidth)}">${body}</div><figcaption>${inlineText(b.caption, `../${base}`)}</figcaption></figure>`;
      },
    });
    const body = b.links ? linkedPicture(b.svg, b.alt, b.links, (target) => href(target, base), b.minWidth) : picture(b.svg, b.alt, b.minWidth);
    const cue = b.minWidth ? `<p class="article-figure__cue">${esc(words.scroll)}</p>` : "";
    const frame = b.minWidth ? `<div class="article-figure__frame article-figure__frame--scroll" tabindex="0" role="region" aria-labelledby="${id}">` : `<div class="article-figure__frame">`;
    const open = `<a class="article-figure__open" href="${id}/">${esc(words.open)}<span class="article-figure__name">: ${esc(heading)}</span></a>`;
    return `<figure class="article-figure${b.links ? " article-figure--linked" : ""}" id="${drawingId(section, figure)}"${b.minWidth ? ` data-min-width="${b.minWidth}"` : ""}>${cue}${frame}${body}</div>${open}<figcaption${b.minWidth ? ` id="${id}"` : ""}>${inline(b.caption)}</figcaption></figure>`;
  };
  const pairItem = (item: PairItem, other: PairItem) => {
    if ("image" in item) {
      const img = `<img src="${esc(base + item.image.src)}" alt="${esc(item.alt)}" width="${item.image.width}" height="${item.image.height}">`;
      return `<figure class="article-pair__item"><div class="article-pair__frame">${item.url ? `<a href="${esc(href(item.url, base))}">${img}</a>` : img}</div><figcaption>${inline(item.caption)}</figcaption></figure>`;
    }
    const shape = "image" in other ? ` style="aspect-ratio: ${other.image.width} / ${other.image.height}"` : "";
    return `<div class="article-pair__item"><div class="article-pair__frame"><div class="article-pair__text"${shape}><p>${inline(item.text)}</p></div></div>${item.caption ? `<p class="article-pair__caption">${inline(item.caption)}</p>` : ""}</div>`;
  };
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
        const html = excerpt({ source: b.source, label: b.label, text: b.text, commit: b.commit, language: "text" }, options.commitUrl ?? (() => ""));
        return b.id ? html.replace(/^<figure class="excerpt">/, `<figure class="excerpt" id="${esc(b.id)}">`) : html;
      }
      case "figure": {
        if (b.svg) return drawn({ ...b, svg: b.svg }, section, figure);
        const img = `<img src="${esc(base + b.image!.src)}" alt="${esc(b.alt)}" width="${b.image!.width}" height="${b.image!.height}">`;
        return `<figure class="article-figure"><div class="article-figure__frame">${img}</div><figcaption>${inline(b.caption)}</figcaption></figure>`;
      }
      case "closed":
        return `<details class="article-closed"><summary>${esc(b.label)}</summary>${b.blocks.map((inner) => `\n  ${block(inner, section, figure)}`).join("")}\n  </details>`;
      case "pair":
        return `<div class="article-pair">${pairItem(b.items[0], b.items[1])}${pairItem(b.items[1], b.items[0])}</div>`;
    }
  };
  const list = page.contents ? `<ul>${page.sections.map((s) => `<li><a href="#${sectionId(s)}">${esc(s.heading)}</a></li>`).join("")}</ul>` : "";
  const contents = !page.contents
    ? ""
    : page.collapseContents
      ? `\n<details class="article-contents article-contents--collapsed"><summary>${esc(page.contents)}</summary><nav aria-label="${esc(page.contents)}">${list}</nav></details>`
      : `\n<nav class="article-contents" aria-label="${esc(page.contents)}">${list}</nav>`;
  const sections: string[] = [];
  for (const s of page.sections) {
    const id = sectionId(s);
    let figure = 0;
    const html = `<section class="article-section" id="${id}" aria-labelledby="${id}-title">
  <h2 id="${id}-title">${esc(s.heading)}</h2>
  ${s.blocks.map((b) => block(b, s, b.kind === "figure" ? ++figure : figure)).join("\n  ")}
</section>`;
    // Side by side with the section before it: both stay sections, in the same order, inside one wrapper.
    if (s.beside) sections.push(`<div class="article-sections">\n${sections.pop()}\n${html}\n</div>`);
    else sections.push(html);
  }
  return `<article class="article">
<h1>${esc(page.title)}</h1>${page.lead ? `\n<p class="lead">${inline(page.lead)}</p>` : ""}${contents}
${sections.join("\n")}
</article>${drawings ? `\n<script>${RETURN_SCRIPT}</script>` : ""}`;
}

/**
 * On an article with drawings: a reader who comes back from a drawing's page finds focus on the link that opened it. The
 * browser returns the place itself; only the focus may be lost, and, when the phone was turned in between, the place,
 * which is a distance down a page now laid out another way: then the link is scrolled into view. The link followed is
 * kept for this visit (sessionStorage). With the drawing's place in the address (the drawing's page was opened
 * directly), focus goes to that drawing's link. Without the script the links work, and only this isn't done.
 */
export const RETURN_SCRIPT = `
(() => {
  const key = "drawing-opened";
  const links = [...document.querySelectorAll("a.article-figure__open")];
  links.forEach((link) => link.addEventListener("click", () => { try { sessionStorage.setItem(key, link.pathname); } catch (e) {} }));
  addEventListener("pageshow", (event) => {
    let opened = null;
    try { opened = sessionStorage.getItem(key); sessionStorage.removeItem(key); } catch (e) {}
    const back = event.persisted || performance.getEntriesByType("navigation")[0]?.type === "back_forward";
    const from = back && links.find((l) => l.pathname === opened);
    const link = from || links.find((l) => location.hash === "#" + l.closest("figure").id);
    if (link) link.focus({ preventScroll: true });
    if (from) requestAnimationFrame(() => {
      const at = from.getBoundingClientRect();
      if (at.top < 0 || at.bottom > innerHeight) from.scrollIntoView({ block: "center" });
    });
  });
})();
`;

/**
 * The windows that show "View full size": narrower than STACK_WIDTH, where the page's layout changes too, or as low as a
 * phone held sideways. By the window's size alone, so a simulated phone shows what a phone does.
 */
export const SMALL_WINDOW = `(max-width: ${STACK_WIDTH - 1}px), (max-height: 500px)`;

/** The article's CSS with a limit on its text's width (textLimit), in roles: ARTICLE_CSS is the site's own. */
export const articleCssWith = (limit: string) => `
.article-contents ul { display: flex; flex-wrap: wrap; gap: 4px 16px; list-style: none; margin: 16px 0 0; padding: 0; }
.article-section { margin: 32px 0 0; scroll-margin-top: 16px; }
.article ul, .article ol { margin: 0 0 16px; padding-left: 24px;${limit} }
.article li { margin: 0 0 4px; }
.article-steps > li::marker { font-weight: 600; }
.article-note { margin: 0 0 16px; padding: 12px 16px; border-left: 3px solid role(accent); background: role(hover);${limit} }
.article-note p { margin: 0; }
.article ul.article-links { list-style: none; padding-left: 0; }
.article-links li { margin: 0 0 8px; }
.article-links__note { display: block; font-size: 13px; color: role(textMuted); }
.article-figure { margin: 24px 0; }
.article-figure__frame { padding: 16px; border: 1px solid role(border); border-radius: role(radiusMd); background: role(panel); }
.article-figure__frame svg, .article-figure__frame img { display: block; width: 100%; height: auto; }
.article-figure figcaption { margin-top: 8px; font-size: 13px; color: role(textMuted);${limit} }
/* The link to a drawing's own page: a target 44px high, in a narrow or low window only. */
.article-figure__open { display: none; width: fit-content; min-height: 44px; align-items: center; }
.article-figure__name { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media ${SMALL_WINDOW} {
  .article-figure__open { display: flex; }
  .article-figure__open + figcaption { margin-top: 0; }
}
/* A drawing's figure classes: the site's colors, in every color mode. */
.article-figure svg .ink { fill: role(text); }
.article-figure svg .muted { fill: role(textMuted); }
.article-figure svg .line { fill: none; stroke: role(borderStrong); }
.article-figure svg .panel { fill: role(panel); stroke: role(border); }
.article-figure svg .accent { fill: role(accent); }
.article-figure svg .line.accent { fill: none; stroke: role(accent); }
.article-figure svg .accent-subtle { fill: role(accentSubtle); stroke: role(accent); }
`;

/** The article's CSS, in roles, with the figure classes a drawing uses (format/article.ts FIGURE_CLASSES). */
export const ARTICLE_CSS = articleCssWith(textLimit());

/** A kind's two classes, in its role's color: an outline (on a panel box, the panel's fill), and a solid mark. */
export const kindCss = (kind: number) => `.article-figure svg .kind${kind}-outline { fill: none; stroke: role(kind${kind}); }
.article-figure svg .panel.kind${kind}-outline { fill: role(panel); }
.article-figure svg .kind${kind}-fill { fill: role(kind${kind}); }
`;

/** A wide drawing's frame, which scrolls sideways (as the token diagram's does), and shows its keyboard focus. */
export const SCROLL_CSS = `.article-figure__frame--scroll { overflow-x: auto; }
.article-figure__frame--scroll:focus-visible { outline: 2px solid role(focus); outline-offset: 2px; }
.article-figure[data-min-width] { container-type: inline-size; }
.article-figure .article-figure__cue { display: none; margin: 0 0 8px; font-size: 13px; color: role(textMuted); }
`;

/** The frame's padding and border on both sides (ARTICLE_CSS), which a drawing's width comes on top of. */
const FRAME_SIDES = 2 * (16 + 1);
/** The cue above a drawing of this minWidth, shown only while its frame is too narrow for it, whatever the window. */
export const cueCss = (minWidth: number) =>
  `@container (max-width: ${minWidth + FRAME_SIDES - 0.02}px) { .article-figure[data-min-width="${minWidth}"] .article-figure__cue { display: block; } }\n`;

/**
 * A drawing whose boxes are links: each link laid over its box (its own text, the label, shown only to screen
 * readers), a keyboard focus outline around it (the shell's), and the pop-up ARTICLE_SCRIPT opens an excerpt in.
 */
export const LINKED_CSS = `.article-figure__map { position: relative; }
.article-figure ul.article-figure__boxes { list-style: none; margin: 0; padding: 0; max-width: none; }
.article-figure__boxes li { margin: 0; }
.article-figure__box { position: absolute; display: block; }
.article-figure__label, .article-figure__alt { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.article-dialog { width: min(880px, calc(100vw - 32px)); max-width: none; padding: 16px; border: 1px solid role(border); border-radius: role(radiusMd); background: role(surface); color: role(text); }
.article-dialog > figure { margin: 0; }
.article-dialog__close { display: block; margin: 0 0 8px auto; font: inherit; font-size: 13px; padding: 4px 10px; border-radius: role(radiusSm); border: 1px solid role(borderStrong); background: role(panel); color: role(text); cursor: pointer; }
`;

/** While the pointer is over a box's link, the box beneath takes the accent color (and its heading, if named, an underline). */
export const boxHoverCss = (link: FigureLink) =>
  `.article-figure__map:has(a[data-box="${link.box}"]:hover) #${link.box} { stroke: role(accent); stroke-width: 2px; }\n` +
  (link.heading ? `.article-figure__map:has(a[data-box="${link.box}"]:hover) #${link.heading} { text-decoration: underline; }\n` : "");

/** Two pictures side by side, at most 280px each; one column under the shell's phone width. */
export const PAIR_CSS = `.article-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 280px)); gap: 16px; margin: 24px 0; }
.article-pair__item { margin: 0; }
.article-pair__frame { padding: 16px; border: 1px solid role(border); border-radius: role(radiusMd); background: role(panel); }
.article-pair__frame a { display: block; }
.article-pair__frame img { display: block; width: 100%; height: auto; }
.article-pair__text { display: flex; align-items: center; }
.article-pair__text p { margin: 0; }
.article-pair figcaption, .article-pair__caption { margin: 8px 0 0; font-size: 13px; color: role(textMuted); }
@media (max-width: 640px) { .article-pair { grid-template-columns: minmax(0, 1fr); } }
`;

/** The contents closed under one line: its label in the link color, its marker kept, the shell's focus outline. */
export const COLLAPSED_CSS = `.article-contents--collapsed { margin: 16px 0 0; }
.article-contents--collapsed summary { width: fit-content; cursor: pointer; color: role(accent); }
.article-contents--collapsed ul { margin-top: 8px; }
`;

/**
 * Two sections side by side in equal columns, one under the other in a window narrower than STACK_WIDTH. The space under a
 * section's last block is taken out, since a grid keeps it where two sections in a row let it fold into the next one's.
 */
export const BESIDE_CSS = `.article-sections { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 32px; align-items: start; margin: 32px 0 0; }
.article-sections > .article-section { margin: 0; }
.article-sections > .article-section > :last-child { margin-bottom: 0; }
@media (max-width: ${STACK_WIDTH - 1}px) {
  .article-sections { grid-template-columns: minmax(0, 1fr); }
  .article-sections > .article-section + .article-section { margin-top: 32px; }
}
`;

/** A closed block: its line like the collapsed contents', its marker kept, the shell's focus outline. */
export const CLOSED_CSS = `.article-closed { margin: 0 0 16px; }
.article-closed > summary { width: fit-content; cursor: pointer; color: role(accent); }
.article-closed[open] > summary { margin-bottom: 8px; }
`;

/** ARTICLE_CSS, then the rules for each opt-in part the page uses (and only those). */
export function articleCss(page: ArticlePage): string {
  const blocks = page.sections.flatMap((s) => s.blocks);
  const figures = blocks.flatMap((b) => (b.kind === "figure" ? [b] : []));
  const links = figures.flatMap((f) => f.links ?? []);
  const wide = [...new Set(figures.flatMap((f) => f.minWidth ?? []))];
  return (
    ARTICLE_CSS +
    pageKinds(page).map(kindCss).join("") +
    (wide.length ? SCROLL_CSS + wide.map(cueCss).join("") : "") +
    (links.length ? LINKED_CSS + links.map(boxHoverCss).join("") : "") +
    (blocks.some((b) => b.kind === "pair") ? PAIR_CSS : "") +
    (page.contents && page.collapseContents ? COLLAPSED_CSS : "") +
    (page.sections.some((s) => s.beside) ? BESIDE_CSS : "") +
    (blocks.some((b) => b.kind === "closed") ? CLOSED_CSS : "")
  );
}

/**
 * For a page whose drawings' boxes open excerpts (renderPage's `script`): a click on a box whose link goes to an
 * excerpt on the page opens that excerpt in a dialog, moved there and put back when it closes; focus goes to the
 * dialog's Close button and back to the box's link; Escape closes it, as does a click outside it. An excerpt inside a
 * closed block opens the same way, and the block stays as it was, open or closed. A box that goes to a section or
 * elsewhere is a plain link. What it adds is marked data-script-added.
 */
export const ARTICLE_SCRIPT = `
(() => {
  document.querySelectorAll(".article-figure--linked a.article-figure__box[href^='#']").forEach((link) => {
    link.addEventListener("click", (event) => {
      const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (!target || !target.matches("figure.excerpt")) return;
      event.preventDefault();
      const dialog = document.createElement("dialog");
      dialog.className = "article-dialog";
      dialog.setAttribute("data-script-added", "");
      dialog.setAttribute("aria-label", link.textContent);
      const close = document.createElement("button");
      close.type = "button";
      close.className = "article-dialog__close";
      close.textContent = "Close";
      const place = document.createComment("");
      target.before(place);
      dialog.append(close, target);
      close.addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (e) => {
        const r = dialog.getBoundingClientRect();
        if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
      });
      dialog.addEventListener("close", () => { place.replaceWith(target); dialog.remove(); link.focus(); });
      document.body.append(dialog);
      dialog.showModal();
      close.focus();
    });
  });
})();
`;
