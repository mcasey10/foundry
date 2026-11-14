// Generated from load.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
export declare const CONFIG_FILE = "foundry.config.json";
/** The config formats this Foundry reads. */
export declare const FORMATS: number[];
export declare const SCHEMA_FILE: string;
/** A config that can't be used: where it is, and every problem found. */
export declare class ConfigError extends Error {
    file: any;
    problems: any;
    constructor(file: any, problems: any);
}
/** The nearest foundry.config.json at or above a folder, or null. */
export declare function findConfig(from?: string): string | null;
/** Every way a value breaks a schema, as "path: problem" lines; empty when it doesn't. */
export declare function validate(value: any, schema: any, root?: any, path?: string): any;
/**
 * The design system's config: { file, root, config }. The file is `options.config`, else the FOUNDRY_CONFIG
 * environment variable (set by bin/foundry.mjs for the command it runs), else the nearest foundry.config.json at
 * or above the working folder. `root` is the folder that holds it: every path in the config is relative to it.
 * Throws a ConfigError if there is none, or it isn't valid.
 */
export declare function loadConfig(options?: {}): {
    file: string;
    root: string;
    config: any;
};
/** A path from the config, as an absolute path. */
export declare const fromRoot: (root: any, path: any) => string;
/**
 * How a message names a command: the line the design system gives for it (`commands` in foundry.config.json, e.g.
 * "export:ai" → "npm run export:ai"), else `fallback`: "foundry <name>" for a Foundry command, or what a step that
 * isn't Foundry's is called without an entry (the target's Storybook build: "storybook build").
 */
export declare function commandLine(config: any, name: any, fallback?: string): any;
