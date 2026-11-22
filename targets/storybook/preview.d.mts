// Generated from preview.mjs by lib/declarations.mjs (npm run declarations in Foundry): never edit it by hand.
export type PreviewOptions = {
    /**
     * foundry.config.json
     */
    config: any;
    /**
     * the token file
     */
    tokens: any;
    /**
     * the collection whose modes the Theme toolbar offers: the Storybook target's
     * `storybook.colorCollection`, else the contrast collection
     */
    colorCollection?: string;
    /**
     * the collection whose modes the Density toolbar offers: the target's
     * `storybook.densityCollection`, else the token group `density` if there is one; null for none
     */
    densityCollection?: string | null;
    /**
     * the global that sets the color mode: the target's `colorGlobal`, else "theme"
     */
    colorGlobal?: string;
    /**
     * the global that sets the density: the target's `densityGlobal`, else "density"
     */
    densityGlobal?: string;
    /**
     * the text style the body takes: the `textBody` role's, if the config has one
     */
    bodyText?: string | null;
    /**
     * false turns off Storybook's own Docs extractors (argTypes and the component's
     * description), for a framework whose extractors need data the design system doesn't give (Angular without
     * compodoc): the Docs text and controls come from the definitions instead
     */
    docsExtractors?: boolean;
};
/**
 * @typedef {object} PreviewOptions
 * @property {any} config foundry.config.json
 * @property {any} tokens the token file
 * @property {string} [colorCollection] the collection whose modes the Theme toolbar offers: the Storybook target's
 *   `storybook.colorCollection`, else the contrast collection
 * @property {string | null} [densityCollection] the collection whose modes the Density toolbar offers: the target's
 *   `storybook.densityCollection`, else the token group `density` if there is one; null for none
 * @property {string} [colorGlobal] the global that sets the color mode: the target's `colorGlobal`, else "theme"
 * @property {string} [densityGlobal] the global that sets the density: the target's `densityGlobal`, else "density"
 * @property {string | null} [bodyText] the text style the body takes: the `textBody` role's, if the config has one
 * @property {boolean} [docsExtractors] false turns off Storybook's own Docs extractors (argTypes and the component's
 *   description), for a framework whose extractors need data the design system doesn't give (Angular without
 *   compodoc): the Docs text and controls come from the definitions instead
 */
/**
 * The toolbar's globals, the decorator's applyModes(), and the shared parameters.
 * @param {PreviewOptions} options
 * @returns {{ globalTypes: Record<string, any>, initialGlobals: Record<string, string>, parameters: Record<string, any>, applyModes: (globals: Record<string, any>, doc?: any) => void }}
 */
export declare function storybookPreview(options: PreviewOptions): {
    globalTypes: Record<string, any>;
    initialGlobals: Record<string, string>;
    parameters: Record<string, any>;
    applyModes: (globals: Record<string, any>, doc?: any) => void;
};
