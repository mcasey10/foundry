// Generated from load.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/** The design system: { file, root, config }, from the nearest foundry.config.json (or FOUNDRY_CONFIG). */
export declare const DESIGN_SYSTEM: {
    file: string;
    root: string;
    config: any;
};
export declare const DEFAULT_TOKENS_PATH: string;
/** Minimum ratio per rule level; exempt pairs are reported only. */
export declare const THRESHOLDS: any;
export declare function loadTokens(path?: string): any;
/** Entries of a token group without "$" metadata keys. */
export declare const entries: (group: any) => [string, any][];
/** A collection of the config, by its group in the token file. */
export declare function collectionOf(group: any): any;
/** A collection's modes: its group's $modes, or the fixed list the config gives. */
export declare const modesOf: (tokens: any, collection: any) => any;
/** The mode a collection's values default to. */
export declare const defaultModeOf: (tokens: any, collection: any) => any;
/**
 * How a page shows a moded collection's modes (its `css.groups` selectors), for code that sets or reads the color
 * mode: the attribute every mode sets on the root element (`data-theme`), and per mode, in order, the attribute's
 * value, its media query (if any), and the color scheme (`prefers-color-scheme`) that selects it when the attribute
 * isn't set. A mode with no media query is "light", or "dark" when another mode's query is the light one.
 * @returns {{ attribute: string, modes: { mode: string, value: string, media: string | null, scheme: string }[], current: string }}
 *   `current` is a browser expression for the value of the mode a page is in: the attribute's, else that of the mode
 *   whose media query matches, else the default mode's.
 */
export declare function colorModesOf(tokens: any, collection: any): {
    attribute: string;
    modes: {
        mode: string;
        value: string;
        media: string | null;
        scheme: string;
    }[];
    current: string;
};
/** The collection the contrast rules test, and whose aliases resolveColor follows. */
export declare const COLOR: any;
/** { "neutral/50": "#F7F8FA", ... } */
export declare function flattenPrimitives(tokens: any): {};
/** "{blue/600}" → "blue/600"; anything else → null. */
export declare const aliasOf: (raw: any) => string | null;
/** Resolves a Color token for a mode to { hex, alias }. */
export declare function resolveColor(tokens: any, primitives: any, name: any, mode: any): {
    hex: any;
    alias: null;
} | {
    hex: any;
    alias: string;
};
export declare function luminance(hex: any): number;
export declare function contrast(a: any, b: any): number;
/** The contrast rules in the token file's contrast group. */
export declare const contrastRules: (tokens: any) => any;
/**
 * Every foreground × background pair of every rule, in every mode of the tested collection:
 * [{ mode, rule, level, min, fg, bg, fgHex, bgHex, ratio, pass, exempt }]
 */
export declare function evaluateContrast(tokens: any): {
    mode: any;
    rule: any;
    level: any;
    min: any;
    fg: any;
    bg: any;
    fgHex: any;
    bgHex: any;
    ratio: number;
    pass: boolean;
    exempt: boolean;
}[];
