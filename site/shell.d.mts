// Generated from shell.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/**
 * Whether the operating system can choose a mode: some mode has a media query. Without one, "System" would only mean
 * the default mode, so the switch offers just the modes and starts on the default one (the mode on :root).
 */
export declare const SYSTEM_CHOICE: boolean;
/** The font files the site serves, by weight (copied into site/fonts/ by fonts.mjs); none without site.fonts. */
export declare const FONT_FILES: any;
export declare const esc: (s: any) => string;
/** Page styles written with short token names (var(--color-…)); they get the design system's prefix here (tokens.prefix). */
export declare const tokenStyles: (css: any) => any;
/**
 * A role's CSS (foundry.config.json `roles`: each names a token as "<group>/<name>", "color/surface/panel"):
 * var(--stl-color-surface-panel) for a color or dimension; for a text style, its class (textBody) or its font stack
 * (mono). Two come from the token file when no role names them: `font`, the text styles' font family (css.fontFallback
 * without text styles), and `mono` (css.monoFallback). Stops on any other role the config doesn't name, and on a token
 * the token file doesn't have.
 * @param {string} name
 * @returns {string}
 */
export declare function roleCss(name: string): string;
/** Page styles that name roles as role(panel): each becomes the role's CSS (roleCss). */
export declare const roleStyles: (css: any) => any;
/**
 * Whether text fills its column (site.fillColumn): the lead, paragraphs, lists, notes and captions as wide as the column
 * they are in, as tables and figures always are. Without it, text stops at 72 characters.
 */
export declare const FILL_COLUMN: boolean;
/**
 * The limit on a block of text's width, as the end of its CSS rule: none when text fills its column.
 * @param {boolean} [fillColumn]
 */
export declare const textLimit: (fillColumn?: boolean) => "" | " max-width: 72ch;";
/**
 * The site's navigation: one group or more, each with its pages in order. `path` is relative to the site root; `external`
 * marks an item that isn't on this website (its address is passed to renderPage). A group's link opens its first page.
 * The header shows the groups, then the pages of the current page's group. With one group it shows only its pages: the
 * group's name would stand beside the brand and say nothing (it still names the list for screen readers).
 */
export declare const NAV: any;
/** The group a page (a NAV item id) belongs to. */
export declare const navGroupOf: (current: any) => any;
/**
 * The footer's words (the page list's `footer`: SiteFooter in site/types.ts): the label of the link to the repository,
 * and the lines after the links, as text. Whatever renders pages hands them over first (site:pages, tokens:site).
 * @param {{ repository: string, notes: string[] }} footer
 */
export declare function setFooter(footer: {
    repository: string;
    notes: string[];
}): void;
export type DrawingWords = {
    open: string;
    scroll: string;
    back: string;
};
export type DrawingPage = {
    folder: string;
    anchor: string;
    title: string;
    heading: string;
    article: string;
    css: string;
    main: (article: string) => string;
};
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
export declare const DRAWING_WORDS: Readonly<DrawingWords>;
/**
 * The design system's own words around its drawings (the page list's `drawings`), each in place of Foundry's; without
 * them, Foundry's. site:pages hands them over first, as it does the footer's.
 * @param {Partial<DrawingWords>} [words]
 */
export declare function setDrawingWords(words?: Partial<DrawingWords>): void;
/** The words around drawings, as set. */
export declare const drawingWords: () => DrawingWords;
/**
 * A drawing's page to write beside the article being built (articleHtml adds one for each drawing).
 * @param {DrawingPage} page
 */
export declare function addDrawingPage(page: DrawingPage): void;
/** The drawings' pages added since the last call, in order: site:pages takes them after each page it builds. */
export declare function takeDrawingPages(): DrawingPage[];
/**
 * The addresses module, as imported: site.family names its constants. Whatever renders pages hands it over first
 * (site:pages, tokens:site), as it does the footer's words.
 * @param {Record<string, unknown>} addresses
 */
export declare function setAddresses(addresses: Record<string, unknown>): void;
/**
 * A whole page. `base` is the way back to the site root from the page ("" at the root, "../" one folder
 * down), so every link and the fonts work wherever the site is published. `current` is the NAV id. `css` may name
 * tokens by short name (var(--color-…)) or by role (role(panel)). The footer's words come from setFooter; without
 * `releasesUrl` it has no link to the releases.
 */
export declare function renderPage({ title, description, base, current, main, css, script, version, repositoryUrl, releasesUrl, og }: {
    base: any;
    css?: string | undefined;
    current: any;
    description: any;
    main: any;
    og?: any;
    releasesUrl?: string | undefined;
    repositoryUrl: any;
    script?: string | undefined;
    title: any;
    version: any;
}): string;
/**
 * A page that holds only one of an article's drawings, with no header or footer. `drawing` is what articleHtml handed over
 * (DrawingPage), `base` the way back to the site root from this page, `article` the way back to the article ("../").
 * @param {{ drawing: DrawingPage, base: string, article: string, version: string }} page
 */
export declare function renderDrawingPage({ drawing, base, article, version }: {
    drawing: DrawingPage;
    base: string;
    article: string;
    version: string;
}): string;
/**
 * A page that is one framed screen: a slim bar (the brand, a line of text, links, and the color-mode switch) above
 * an iframe that fills the rest of the window. `bar` (the page's h1, set small), `note` (an optional line under it) and
 * `links` are HTML; `frame` is { src, title }. `css` as for renderPage.
 */
export declare function renderFramePage({ title, description, base, bar, note, links, frame, css, script, version, og }: {
    bar: any;
    base: any;
    css?: string | undefined;
    description: any;
    frame: any;
    links: any;
    note?: string | undefined;
    og?: any;
    script?: string | undefined;
    title: any;
    version: any;
}): string;
