// Generated from shell.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/** The font files the site serves, by weight (copied by the token site into site/fonts/). */
export declare const FONT_FILES: any;
export declare const esc: (s: any) => string;
/** Page styles written with short token names (var(--color-…)); they get the design system's prefix here (tokens.prefix). */
export declare const tokenStyles: (css: any) => any;
/**
 * The site's navigation: two groups, each with its pages in order. `path` is relative to the site root; `external`
 * marks an item that isn't on this website (its address is passed to renderPage). A group's link opens its first page.
 * The header shows both groups, then the pages of the current page's group.
 */
export declare const NAV: any;
/** The group a page (a NAV item id) belongs to. */
export declare const navGroupOf: (current: any) => any;
/**
 * A whole page. `base` is the way back to the site root from the page ("" at the root, "../" one folder
 * down), so every link and the fonts work wherever the site is published. `current` is the NAV id.
 */
export declare function renderPage({ title, description, base, current, main, css, script, version, repositoryUrl, releasesUrl, og }: {
    base: any;
    css?: string | undefined;
    current: any;
    description: any;
    main: any;
    og?: any;
    releasesUrl: any;
    repositoryUrl: any;
    script?: string | undefined;
    title: any;
    version: any;
}): string;
/**
 * A page that is one framed screen: a slim bar (the brand, a line of text, links, and the color-mode switch) above
 * an iframe that fills the rest of the window. `bar` (the page's h1, set small), `note` (an optional line under it) and
 * `links` are HTML; `frame` is { src, title }.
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
