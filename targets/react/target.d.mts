// Generated from target.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
export declare function reactTarget(options?: {}): {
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
};
