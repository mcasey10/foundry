// Generated from target.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/**
 * The first target of a kind, or null if the config has none.
 * @param {string} kind "react"
 */
export declare function codeTarget(kind: string, options?: {}): {
    root: string;
    config: any;
    id: string;
    target: any;
    /** The target's folder, absolute. */
    folder: string;
    /** A config path, absolute. */
    path: (file: any) => string;
    /** A config path as seen from the target's folder, with forward slashes ("ui/src/styles/tokens.css" → "src/styles/tokens.css"). */
    fromFolder: (file: any) => string;
} | null;
/** The first target that has a Storybook (`targets.<id>.storybook`), or null if none has one. */
export declare function storybookTarget(options?: {}): {
    root: string;
    config: any;
    id: string;
    target: any;
    /** The target's folder, absolute. */
    folder: string;
    /** A config path, absolute. */
    path: (file: any) => string;
    /** A config path as seen from the target's folder, with forward slashes ("ui/src/styles/tokens.css" → "src/styles/tokens.css"). */
    fromFolder: (file: any) => string;
} | null;
