// The website's page shell: the head, the design system's own fonts and token CSS, the header with the site
// navigation and the color-mode switch, and the footer. Every page of the website uses it (the page modules, the
// token reference), so they look and work alike. Styled only with the design system's tokens, in every color mode,
// and laid out to work from phone width up.
// What it takes from foundry.config.json: from `site`, the brand (header, footer, og:site_name), the navigation, the
// color switch's storage key, the collection whose modes the switch offers, the font files, and whether text fills its
// column (fillColumn), and the site's icon (icon); from `css`, the attribute each mode sets on the page and its value (colorModesOf); from `roles`,
// the token each part of the page is styled with. The footer's words come from the page list (site.pages: its `footer`),
// handed over with setFooter by whatever renders pages (site:pages, tokens:site). With `site.family`, a slim strip above
// the header links the sites of a family; its addresses are constants of the addresses module, handed over with
// setAddresses the same way. An article's drawings each have a page of their own too (renderDrawingPage): the article
// renderer hands each over (addDrawingPage), site:pages writes it, and the words around drawings are Foundry's unless the
// page list gives its own (setDrawingWords). No imports beyond the config and the token helpers, so both the Node scripts and the
// TypeScript page builder can use it.

import { DESIGN_SYSTEM, collectionOf, colorModesOf, entries, flattenPrimitives, loadTokens } from "../tokens/load.mjs";
import { PREFIX, buildTokenCss, cssClass, cssVar } from "../tokens/css.mjs";

const { config } = DESIGN_SYSTEM;
const SITE = config.site;
const BRAND = SITE.brand;
const tokens = loadTokens();
const THEME_COLLECTION = collectionOf(SITE.colorCollection);
const COLOR_MODES = colorModesOf(tokens, THEME_COLLECTION);
/** The color modes the switch offers, in order, each with the value of its attribute (data-theme="dark"). */
const THEMES = COLOR_MODES.modes.map(({ mode, value }) => ({ mode, value }));
/** The attribute the switch sets on the root element for a mode (from css: "data-theme"), as a JavaScript string. */
const THEME_ATTRIBUTE = JSON.stringify(COLOR_MODES.attribute);
/**
 * Whether the operating system can choose a mode: some mode has a media query. Without one, "System" would only mean
 * the default mode, so the switch offers just the modes and starts on the default one (the mode on :root).
 */
export const SYSTEM_CHOICE = COLOR_MODES.modes.some((m) => m.media);
/** The default mode's attribute value: the mode on :root (css.groups), else the first. */
const DEFAULT_THEME = (COLOR_MODES.modes.find((m) => config.css.groups[THEME_COLLECTION.group]?.modes?.[m.mode]?.root) ?? COLOR_MODES.modes[0]).value;
/** The font files the site serves, by weight (copied into site/fonts/ by fonts.mjs); none without site.fonts. */
export const FONT_FILES = SITE.fonts?.files ?? {};

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Page styles written with short token names (var(--color-…)); they get the design system's prefix here (tokens.prefix). */
export const tokenStyles = (css) => css.replace(/var\(--/g, `var(--${PREFIX}-`);

/**
 * A role's CSS (foundry.config.json `roles`: each names a token as "<group>/<name>", "color/surface/panel"):
 * var(--stl-color-surface-panel) for a color or dimension; for a text style, its class (textBody) or its font stack
 * (mono). Two come from the token file when no role names them: `font`, the text styles' font family (css.fontFallback
 * without text styles), and `mono` (css.monoFallback). Stops on any other role the config doesn't name, and on a token
 * the token file doesn't have.
 * @param {string} name
 * @returns {string}
 */
export function roleCss(name) {
  const css = config.css;
  const typography = config.tokens.typography?.group;
  if (name === "font") return typography ? `var(${cssVar(css.fontFamilyVar)})` : (css.fontFallback ?? "sans-serif");
  const ref = config.roles?.[name];
  if (!ref && name === "mono") return css.monoFallback ?? "monospace";
  if (!ref) throw new Error(`foundry.config.json has no roles.${name}: the website's pages are styled with it`);
  const [group, ...rest] = ref.split("/");
  const token = rest.join("/");
  if (group === typography) {
    const style = tokens[group]?.styles?.[token];
    if (!style) throw new Error(`roles.${name} names ${ref}, which isn't a text style`);
    if (name === "mono") return style.fontFamily ? `"${style.fontFamily}", ${css.monoFallback ?? "monospace"}` : `var(${cssVar(css.fontFamilyVar)})`;
    return cssClass(css.textClass.replace("{name}", token));
  }
  const collection = config.tokens.collections.find((c) => c.group === group);
  const known = collection && (collection.shape === "ramps" ? token in flattenPrimitives(tokens) : entries(tokens[group] ?? {}).some(([key]) => key === token));
  if (!known || !css.groups[group]) throw new Error(`roles.${name} names ${ref}, which isn't a token with a CSS name`);
  return `var(${cssVar(css.groups[group].name.replace("{name}", token))})`;
}

/** Page styles that name roles as role(panel): each becomes the role's CSS (roleCss). */
export const roleStyles = (css) => css.replace(/role\(([A-Za-z][A-Za-z0-9]*)\)/g, (_, name) => roleCss(name));

/**
 * Whether text fills its column (site.fillColumn): the lead, paragraphs, lists, notes and captions as wide as the column
 * they are in, as tables and figures always are. Without it, text stops at 72 characters.
 */
export const FILL_COLUMN = SITE.fillColumn === true;
/**
 * The limit on a block of text's width, as the end of its CSS rule: none when text fills its column.
 * @param {boolean} [fillColumn]
 */
export const textLimit = (fillColumn = FILL_COLUMN) => (fillColumn ? "" : " max-width: 72ch;");

/** The shell's own styles, in roles. The version appears only in a comment, beside the brand. */
const shellCss = (version) => roleStyles(`
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: role(surface); color: role(text); font: 400 14px/1.5 role(font); overflow-wrap: anywhere; }
a { color: role(accent); }
a:focus-visible, button:focus-visible, summary:focus-visible { outline: 2px solid role(focus); outline-offset: 2px; }
.skip { position: absolute; left: 16px; top: -64px; padding: 8px 12px; background: role(raised); border: 1px solid role(borderStrong); border-radius: role(radiusSm); z-index: 1; }
.skip:focus { top: 8px; }
.site-header { border-bottom: 1px solid role(border); background: role(panel); }
.site-header__inner { max-width: 1120px; margin: 0 auto; padding: 12px 16px 8px; display: flex; flex-wrap: wrap; align-items: flex-start; gap: 8px 24px; }
.brand { font-weight: 600; font-size: 16px; color: role(text); text-decoration: none; }
.brand span { color: role(textMuted); font-weight: 400; font-size: 12px; margin-left: 4px; }
/* Two rows: the brand and the two groups, then the pages of the current page's group. */
.site-nav { flex: 1 1 auto; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 8px 24px; }
.site-nav ul { display: flex; flex-wrap: wrap; gap: 4px 16px; list-style: none; margin: 0; padding: 0; }
.site-nav__pages { grid-column: 1 / -1; }
/* A thin rule between the brand and the groups, so "${BRAND} ${version}" doesn't read as the first group. */
.site-nav ul.site-nav__groups { border-left: 1px solid role(border); padding-left: 24px; }
.site-nav ul a { color: role(text); text-decoration: none; padding: 4px 0; border-bottom: 2px solid transparent; }
.site-nav ul a:hover { border-bottom-color: role(borderStrong); }
.site-nav__groups a { font-weight: 600; color: role(textMuted); }
.site-nav__groups a[aria-current="true"] { color: role(text); border-bottom-color: role(accent); }
.site-nav__pages a[aria-current="page"] { border-bottom-color: role(accent); font-weight: 600; }
.theme { display: flex; gap: 4px; margin-left: auto; }
.theme button { font: inherit; font-size: 12px; padding: 4px 10px; border-radius: role(radiusSm); border: 1px solid role(borderStrong); background: role(panel); color: role(text); cursor: pointer; }
.theme button[aria-pressed="true"] { background: role(accent); color: role(onAccent); border-color: transparent; }
main { display: block; max-width: 1120px; margin: 0 auto; padding: 24px 16px 32px; }
h1 { font-size: 28px; line-height: 36px; margin: 0 0 8px; }
h2 { font-size: 20px; line-height: 28px; margin: 0 0 8px; }
h3 { font-size: 16px; line-height: 22px; margin: 16px 0 8px; }
p { margin: 0 0 16px;${textLimit()} }
.lead { font-size: 16px; color: role(textMuted); }
.muted { color: role(textMuted); }
/* Code sits on its own fill, so it takes the full text color whatever text it is in (muted text on a fill can fail contrast). */
code { font: 13px/18px role(mono); color: role(text); background: role(hover); border-radius: role(radiusXs); padding: 0 4px; }
pre { margin: 0 0 12px; padding: 12px 16px; color: role(text); background: role(hover); border: 1px solid role(border); border-radius: role(radiusSm); overflow-x: auto; max-width: 100%; }
pre code { background: none; padding: 0; white-space: pre; overflow-wrap: normal; }
.panel { background: role(panel); border: 1px solid role(border); border-radius: role(radiusMd); padding: 24px; margin: 24px 0; }
.table-wrap { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; }
th, td { text-align: left; vertical-align: top; padding: 8px 12px 8px 0; border-top: 1px solid role(border); }
thead th { border-top: 0; color: role(textMuted); font-weight: 600; font-size: 12px; }
.site-footer { border-top: 1px solid role(border); }
.site-footer__inner { max-width: 1120px; margin: 0 auto; padding: 16px 16px 32px; color: role(textMuted); font-size: 12px; display: flex; flex-wrap: wrap; gap: 4px 16px; }
@media (max-width: 640px) {
  .panel { padding: 16px; }
  .site-nav { gap: 8px 16px; }
  .site-nav ul { gap: 4px 12px; }
  .site-nav ul.site-nav__groups { padding-left: 16px; }
  h1 { font-size: 24px; line-height: 32px; }
}
`);

// The color mode a visitor chose (light or dark), kept in localStorage under this key; nothing saved means System.
// Storage can be unavailable (private windows, blocked site data), so every access is wrapped and System is the fallback.
const THEME_KEY = SITE.themeStorageKey;

// In the head, before first paint: applies a saved choice, so a page never flashes in the other mode.
const THEME_HEAD_JS = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(${THEMES.map((t) => `t===${JSON.stringify(t.value)}`).join("||")})document.documentElement.setAttribute(${THEME_ATTRIBUTE},t)}catch(e){}`;

// Sets the color mode, and tells the page (a "themechange" event on document) so a page can follow it. The switch
// starts from the saved choice (applied in the head) and saves each new one; with nothing saved, on System, or on the
// default mode when no mode has a media query (SYSTEM_CHOICE). The pressed button is always the mode on screen. Each
// button's own data-theme belongs to the switch, whatever attribute the page uses.
const THEME_JS = `
(() => {
  const root = document.documentElement;
  const buttons = document.querySelectorAll(".theme button");
  const key = ${JSON.stringify(THEME_KEY)};
  function setTheme(t, save) {
    if (t === "system") root.removeAttribute(${THEME_ATTRIBUTE}); else root.setAttribute(${THEME_ATTRIBUTE}, t);
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.theme === t)));
    if (save) {
      try {
        if (t === "system") localStorage.removeItem(key); else localStorage.setItem(key, t);
      } catch (e) {}
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: t }));
  }
  buttons.forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.theme, true)));
  setTheme(root.getAttribute(${THEME_ATTRIBUTE}) || ${SYSTEM_CHOICE ? '"system"' : JSON.stringify(DEFAULT_THEME)}, false);
})();
`;

/**
 * The site's navigation: one group or more, each with its pages in order. `path` is relative to the site root; `external`
 * marks an item that isn't on this website (its address is passed to renderPage). A group's link opens its first page.
 * The header shows the groups, then the pages of the current page's group. With one group it shows only its pages: the
 * group's name would stand beside the brand and say nothing (it still names the list for screen readers).
 */
export const NAV = SITE.nav;
/** The group a page (a NAV item id) belongs to. */
export const navGroupOf = (current) => NAV.find((group) => group.items.some((item) => item.id === current));

/** @type {{ repository: string, notes: string[] } | null} */
let FOOTER = null;
/**
 * The footer's words (the page list's `footer`: SiteFooter in site/types.ts): the label of the link to the repository,
 * and the lines after the links, as text. Whatever renders pages hands them over first (site:pages, tokens:site).
 * @param {{ repository: string, notes: string[] }} footer
 */
export function setFooter(footer) {
  FOOTER = footer;
}

/** The family strip (site.family), or null: the sites in order, which one this is, and the "Built with" link. */
const FAMILY = SITE.family ?? null;
/** @typedef {{ open: string, scroll: string, back: string }} DrawingWords */
/**
 * A drawing's own page, as the article renderer hands it over: its folder beside the article's file, the id of the
 * drawing's figure in the article, the page's title and heading, the article's title, its CSS, and its body, given the
 * way back to the article ("../").
 * @typedef {{ folder: string, anchor: string, title: string, heading: string, article: string, css: string, main: (article: string) => string }} DrawingPage
 */
/**
 * Foundry's words around an article's drawings: the link to a drawing's own page, the cue above one that scrolls
 * sideways, and the start of that page's link back, before the article's title.
 * @type {Readonly<DrawingWords>}
 */
export const DRAWING_WORDS = Object.freeze({ open: "View full size", scroll: "Scroll sideways to see the whole drawing.", back: "Back to" });
/** @type {DrawingWords} */
let DRAWINGS = DRAWING_WORDS;
/** @type {DrawingPage[]} */
let DRAWING_PAGES = [];
/**
 * The design system's own words around its drawings (the page list's `drawings`), each in place of Foundry's; without
 * them, Foundry's. site:pages hands them over first, as it does the footer's.
 * @param {Partial<DrawingWords>} [words]
 */
export function setDrawingWords(words = {}) {
  DRAWINGS = { ...DRAWING_WORDS, ...words };
}
/** The words around drawings, as set. */
export const drawingWords = () => DRAWINGS;
/**
 * A drawing's page to write beside the article being built (articleHtml adds one for each drawing).
 * @param {DrawingPage} page
 */
export function addDrawingPage(page) {
  DRAWING_PAGES.push(page);
}
/** The drawings' pages added since the last call, in order: site:pages takes them after each page it builds. */
export function takeDrawingPages() {
  const pages = DRAWING_PAGES;
  DRAWING_PAGES = [];
  return pages;
}

/** @type {Record<string, unknown> | null} */
let ADDRESSES = null;
/**
 * The addresses module, as imported: site.family names its constants. Whatever renders pages hands it over first
 * (site:pages, tokens:site), as it does the footer's words.
 * @param {Record<string, unknown>} addresses
 */
export function setAddresses(addresses) {
  ADDRESSES = addresses;
}

/**
 * The family strip, above the header: each site's link in order (this one marked with aria-current and linked to this
 * site's own root, so it works wherever the site is served), then the "Built with" link. Empty without site.family.
 * @param {string} base
 */
function familyStrip(base) {
  if (!FAMILY) return "";
  if (!ADDRESSES) throw new Error("renderPage: site.family names address constants, but no addresses module was handed over (setAddresses)");
  const address = (/** @type {string} */ name) => {
    const value = /** @type {Record<string, unknown>} */ (ADDRESSES)[name];
    if (typeof value !== "string") throw new Error(`site.family names ${name}, which ${config.addresses?.module ?? "the addresses module"} doesn't export as an address`);
    return value;
  };
  if (!FAMILY.sites.some((/** @type {{ label: string }} */ s) => s.label === FAMILY.current)) throw new Error(`site.family.current is "${FAMILY.current}", which isn't one of its sites' labels`);
  const sites = FAMILY.sites
    .map((/** @type {{ label: string, address: string }} */ s) =>
      s.label === FAMILY.current
        ? `<li><a href="${esc(base) || "./"}" aria-current="true">${esc(s.label)}</a></li>`
        : `<li><a href="${esc(address(s.address))}">${esc(s.label)}</a></li>`
    )
    .join("");
  const built = FAMILY.builtWith ? `
    <a class="site-family__built" href="${esc(address(FAMILY.builtWith.address))}">${esc(FAMILY.builtWith.label)}</a>` : "";
  return `
<nav class="site-family" aria-label="${esc(FAMILY.label)}">
  <div class="site-family__inner">
    <ul>${sites}</ul>${built}
  </div>
</nav>`;
}

/** The strip's styles, in roles: one line at any width (it scrolls inside itself rather than wrap). None without it. */
const familyCss = () =>
  FAMILY
    ? roleStyles(`.site-family { flex: none; background: role(surface); border-bottom: 1px solid role(border); font-size: 12px; line-height: 16px; }
.site-family__inner { max-width: 1120px; margin: 0 auto; padding: 4px 16px; display: flex; align-items: center; gap: 16px; white-space: nowrap; overflow-x: auto; }
.site-family ul { display: flex; gap: 12px; list-style: none; margin: 0; padding: 0; }
.site-family a { color: role(textMuted); text-decoration: none; padding: 2px 0; border-bottom: 2px solid transparent; }
.site-family a:hover { color: role(text); border-bottom-color: role(borderStrong); }
.site-family a[aria-current="true"] { color: role(text); font-weight: 600; border-bottom-color: role(accent); }
.site-family__built { margin-left: auto; }
`)
    : "";

/** The body's class attribute: the text style roles.textBody names, if it names one. */
const bodyClass = () => (config.roles?.textBody ? ` class="${roleCss("textBody")}"` : "");

/**
 * The site's icon (site.icon), as the head's lines: the PNG first, for a browser that doesn't show an SVG icon and for a
 * phone's home screen, then the SVG, which the others choose. The files are copied to the site's root (icon.mjs). No
 * lines without site.icon.
 * @param {string} base
 */
const iconTags = (base) => {
  if (!SITE.icon) return "";
  const png = SITE.icon.png ? `
<link rel="icon" type="image/png" sizes="180x180" href="${esc(base)}icon.png">
<link rel="apple-touch-icon" href="${esc(base)}icon.png">` : "";
  return `${png}
<link rel="icon" type="image/svg+xml" sizes="any" href="${esc(base)}icon.svg">`;
};

/**
 * The document head: title, description, Open Graph tags when `og` is given ({ url, image, imageWidth, imageHeight,
 * imageAlt }: absolute addresses, as link previews need), the site's icon, the fonts, the token CSS, and the shell's
 * styles. A drawing's page (`drawing`) uses the whole width of a phone held sideways, has no description, and asks search
 * engines not to list it: the article is the page to find.
 */
function head({ title, description, base, css, version, og = /** @type {any} */ (undefined), drawing = false }) {
  const fontCss = Object.entries(FONT_FILES)
    .map(([weight, file]) => `@font-face { font-family: "${tokens.typography.fontFamily}"; font-style: normal; font-weight: ${weight}; font-display: swap; src: url("${base}fonts/${file}") format("woff2"); }`)
    .join("\n");
  const ogTags = og
    ? `
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(BRAND)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(og.url)}">
<meta property="og:image" content="${esc(og.image)}">
<meta property="og:image:width" content="${esc(og.imageWidth)}">
<meta property="og:image:height" content="${esc(og.imageHeight)}">
<meta property="og:image:alt" content="${esc(og.imageAlt)}">
<meta name="twitter:card" content="summary_large_image">`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1${drawing ? ", viewport-fit=cover" : ""}">
<title>${esc(title)}</title>
${drawing ? `<meta name="robots" content="noindex">` : `<meta name="description" content="${esc(description)}">`}${ogTags}${iconTags(base)}
<script>${THEME_HEAD_JS}</script>
<style>
${fontCss}
${buildTokenCss(tokens)}
${shellCss(version)}${familyCss()}
${roleStyles(tokenStyles(css))}
</style>
</head>`;
}

const themeSwitch = () => `<div class="theme" role="group" aria-label="Color mode">${SYSTEM_CHOICE ? `
      <button type="button" data-theme="system">System</button>` : ""}${THEMES.map((t) => `
      <button type="button" data-theme="${esc(t.value)}">${esc(t.mode)}</button>`).join("")}
    </div>`;

/**
 * A whole page. `base` is the way back to the site root from the page ("" at the root, "../" one folder
 * down), so every link and the fonts work wherever the site is published. `current` is the NAV id. `css` may name
 * tokens by short name (var(--color-…)) or by role (role(panel)). The footer's words come from setFooter; without
 * `releasesUrl` it has no link to the releases.
 */
export function renderPage({ title, description, base, current, main, css = "", script = "", version, repositoryUrl, releasesUrl = "", og = /** @type {any} */ (undefined) }) {
  const group = navGroupOf(current);
  if (!group) throw new Error(`renderPage: "${current}" isn't a page in NAV`);
  if (!FOOTER) throw new Error("renderPage: no footer words: the page list (site.pages) gives them as `footer`");
  const href = (item) => (item.external === "repository" ? esc(repositoryUrl) : esc(base + item.path) || "./");
  const groups = NAV.map((g) => {
    const here = g === group ? ' aria-current="true"' : "";
    return `<li><a href="${href(g.items[0])}"${here}>${esc(g.label)}</a></li>`;
  }).join("");
  const pages = group.items.map((item) => {
    const here = item.id === current ? ' aria-current="page"' : "";
    return `<li><a href="${href(item)}"${here}>${esc(item.label)}</a></li>`;
  }).join("");
  const nav = `<nav class="site-nav" aria-label="Site">
      <a class="brand" href="${esc(base) || "./"}">${esc(BRAND)}<span>${esc(version)}</span></a>${NAV.length > 1 ? `
      <ul class="site-nav__groups">${groups}</ul>` : ""}
      <ul class="site-nav__pages" aria-label="${esc(group.label)}">${pages}</ul>
    </nav>`;
  return `${head({ title, description, base, css, version, og })}
<body${bodyClass()}>
<a class="skip" href="#main">Skip to content</a>${familyStrip(base)}
<header class="site-header">
  <div class="site-header__inner">
    ${nav}
    ${themeSwitch()}
  </div>
</header>
<main id="main">
${main}
</main>
<footer class="site-footer">
  <div class="site-footer__inner">
    <span>${esc(BRAND)} ${esc(version)}</span>${releasesUrl ? `
    <a href="${esc(releasesUrl)}">Releases</a>` : ""}
    <a href="${esc(repositoryUrl)}">${esc(FOOTER.repository)}</a>${FOOTER.notes.map((note) => `
    <span>${esc(note)}</span>`).join("")}
  </div>
</footer>
<script>${THEME_JS}${script}</script>
</body>
</html>
`;
}

/**
 * A drawing's page, in roles: the drawing from edge to edge with nothing beside it, under a link back one slim line high
 * that scrolls away with the page, and the caption below. Only the words keep clear of a phone's rounded corners and
 * camera (safe-area-inset); the drawing doesn't give up any width to them.
 */
const DRAWING_CSS = `
.drawing { max-width: none; margin: 0; padding: 0; }
.drawing h1 { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.drawing__back, .drawing .article-figure figcaption { padding-left: max(16px, env(safe-area-inset-left)); padding-right: max(16px, env(safe-area-inset-right)); }
.drawing__back { display: block; width: fit-content; max-width: 100%; height: 44px; line-height: 44px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drawing__back:focus-visible { outline-offset: -2px; }
.drawing .article-figure { margin: 0; }
.drawing .article-figure svg { display: block; width: 100%; height: auto; }
.drawing .article-figure figcaption { margin: 0; padding-top: 16px; padding-bottom: 32px; }
`;

// The link back is the browser's Back when the reader came from the article, so they return to the same place at the
// same zoom; otherwise (the address opened directly, or in a new tab) it goes to the drawing's place in the article.
const DRAWING_JS = `
(() => {
  const back = document.querySelector(".drawing__back");
  back.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (history.length < 2 || document.referrer.split("#")[0] !== back.href.split("#")[0]) return;
    event.preventDefault();
    history.back();
  });
})();
`;

/**
 * A page that holds only one of an article's drawings, with no header or footer. `drawing` is what articleHtml handed over
 * (DrawingPage), `base` the way back to the site root from this page, `article` the way back to the article ("../").
 * @param {{ drawing: DrawingPage, base: string, article: string, version: string }} page
 */
export function renderDrawingPage({ drawing, base, article, version }) {
  return `${head({ title: drawing.title, description: "", base, css: drawing.css + DRAWING_CSS, version, drawing: true })}
<body${bodyClass()}>
<main id="main" class="drawing">
<h1>${esc(drawing.heading)}</h1>
<a class="drawing__back" href="${esc(article)}#${esc(drawing.anchor)}">${esc(DRAWINGS.back)} ${esc(drawing.article)}</a>
${drawing.main(article)}
</main>
<script>${DRAWING_JS}</script>
</body>
</html>
`;
}

const FRAME_CSS = `
html, body { height: 100%; }
body { display: flex; flex-direction: column; }
.frame-bar { flex: none; border-bottom: 1px solid role(border); background: role(panel); }
.frame-bar__inner { padding: 8px 16px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.frame-bar h1 { margin: 0; font-size: 13px; line-height: 20px; font-weight: 400; }
.frame-bar .links { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; }
.frame-bar .note { margin: 0; font-size: 13px; color: role(textMuted); max-width: none; flex-basis: 100%; }
.frame-main { flex: 1 1 auto; min-height: 0; display: flex; max-width: none; margin: 0; padding: 0; }
.frame-main iframe { flex: 1 1 auto; width: 100%; min-height: 480px; border: 0; display: block; }
`;

/**
 * A page that is one framed screen: a slim bar (the brand, a line of text, links, and the color-mode switch) above
 * an iframe that fills the rest of the window. `bar` (the page's h1, set small), `note` (an optional line under it) and
 * `links` are HTML; `frame` is { src, title }. `css` as for renderPage.
 */
export function renderFramePage({ title, description, base, bar, note = "", links, frame, css = "", script = "", version, og = /** @type {any} */ (undefined) }) {
  return `${head({ title, description, base, css: FRAME_CSS + css, version, og })}
<body${bodyClass()}>
<a class="skip" href="#main">Skip to the example</a>${familyStrip(base)}
<header class="frame-bar">
  <div class="frame-bar__inner">
    <a class="brand" href="${esc(base) || "./"}">${esc(BRAND)}<span>${esc(version)}</span></a>
    <h1>${bar}</h1>
    <div class="links">${links}</div>
    ${themeSwitch()}
    ${note ? `<p class="note">${note}</p>` : ""}
  </div>
</header>
<main id="main" class="frame-main">
<iframe src="${esc(frame.src)}" title="${esc(frame.title)}"></iframe>
</main>
<script>${THEME_JS}${script}</script>
</body>
</html>
`;
}
