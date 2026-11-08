// Generated from names.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/** "accent/default" → "accent-default" */
export declare const slug: (name: any) => any;
/**
 * The name rule for a prefix: custom properties ("space/8" → "--stl-space-8") and classes ("density-compact" →
 * "stl-density-compact").
 */
export declare function namesFor(prefix: any): {
    prefix: any;
    cssVar: (name: any) => string;
    cssClass: (name: any) => string;
};
