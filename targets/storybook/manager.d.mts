// Generated from manager.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
/**
 * @param {{ addons: { setConfig: (config: any) => void }, create: (options: any) => any, designSystem: { name: string }, version: string, brandUrl?: string }} options
 *   `designSystem` is foundry.config.json's; `brandUrl` is where the title links (none if empty)
 * @returns {string} the title
 */
export declare function storybookManager({ addons, create, designSystem, version, brandUrl }: {
    addons: {
        setConfig: (config: any) => void;
    };
    create: (options: any) => any;
    designSystem: {
        name: string;
    };
    version: string;
    brandUrl?: string;
}): string;
