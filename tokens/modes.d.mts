// Generated from modes.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/**
 * A collection's modes: its group's $modes, or the fixed list the config gives.
 * @param {any} tokens the token file
 * @param {any} collection a collection of the config (tokens.collections)
 * @returns {string[]}
 */
export declare const modesIn: (tokens: any, collection: any) => string[];
/**
 * The mode a collection's values default to.
 * @param {any} tokens
 * @param {any} collection
 * @returns {string}
 */
export declare const defaultModeIn: (tokens: any, collection: any) => string;
/**
 * A collection of the config, by its group in the token file.
 * @param {any} config foundry.config.json
 * @param {string} group
 * @returns {any}
 */
export declare function collectionIn(config: any, group: string): any;
/**
 * How a page shows a moded collection's modes (its `css.groups` selectors), for code that sets or reads the color
 * mode: the attribute every mode sets on the root element (`data-theme`), and per mode, in order, the attribute's
 * value, its media query (if any), and the color scheme (`prefers-color-scheme`) that selects it when the attribute
 * isn't set. A mode with no media query is "light", or "dark" when another mode's query is the light one.
 * @param {any} config foundry.config.json
 * @param {any} tokens the token file
 * @param {any} collection
 * @returns {{ attribute: string, modes: { mode: string, value: string, media: string | null, scheme: string }[], current: string }}
 *   `current` is a browser expression for the value of the mode a page is in: the attribute's, else that of the mode
 *   whose media query matches, else the default mode's.
 */
export declare function colorModes(config: any, tokens: any, collection: any): {
    attribute: string;
    modes: {
        mode: string;
        value: string;
        media: string | null;
        scheme: string;
    }[];
    current: string;
};
/**
 * How a page shows a moded collection's modes with classes (a density): per mode, in order, the class an ancestor
 * carries for it (its `css.groups` selector's `class`, with the code prefix), or null for the mode on `:root`, which
 * needs none.
 * @param {any} config foundry.config.json
 * @param {any} tokens the token file
 * @param {any} collection
 * @returns {{ mode: string, className: string | null }[]}
 */
export declare function classModes(config: any, tokens: any, collection: any): {
    mode: string;
    className: string | null;
}[];
