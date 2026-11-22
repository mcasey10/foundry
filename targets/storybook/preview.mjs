// The shared part of a design system's Storybook preview (.storybook/preview.*), for any framework: the Theme and
// Density toolbar (its globals, from the color and density collections' modes), applyModes() for the design system's
// decorator (the color mode's attribute and value from `css`, the default text style's class, the density class),
// and the parameters every design system's stories share. The config and the token file are passed in (JSON imports
// in the preview), so nothing here reads a file: it runs in the browser.

import { classModes, collectionIn, colorModes, defaultModeIn, modesIn } from "../../tokens/modes.mjs";
import { namesFor } from "../../tokens/names.mjs";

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
export function storybookPreview(options) {
  const { config, tokens } = options;
  const storybook = Object.values(config.targets ?? {}).find((/** @type {any} */ target) => target.storybook)?.storybook ?? {};
  const colorGroup = options.colorCollection ?? storybook.colorCollection ?? config.tokens.contrast.collection;
  const densityGroup =
    options.densityCollection !== undefined
      ? options.densityCollection
      : storybook.densityCollection ?? (config.tokens.collections.some((/** @type {any} */ c) => c.group === "density") ? "density" : null);
  const colorGlobal = options.colorGlobal ?? storybook.colorGlobal ?? "theme";
  const densityGlobal = options.densityGlobal ?? storybook.densityGlobal ?? "density";

  const colorCollection = collectionIn(config, colorGroup);
  const color = colorModes(config, tokens, colorCollection);
  const densityCollection = densityGroup ? collectionIn(config, densityGroup) : null;
  const densities = densityCollection ? classModes(config, tokens, densityCollection) : [];

  const { cssClass } = namesFor(config.tokens.prefix);
  const bodyText = options.bodyText !== undefined ? options.bodyText : config.roles?.textBody?.split("/").slice(1).join("/") || null;
  const bodyClass = bodyText && config.css.textClass ? cssClass(config.css.textClass.replace("{name}", bodyText)) : null;

  /** @type {Record<string, any>} */
  const globalTypes = {
    [colorGlobal]: {
      description: "Color mode",
      toolbar: { title: "Theme", icon: "circlehollow", items: color.modes.map((m) => m.mode), dynamicTitle: true },
    },
  };
  /** @type {Record<string, string>} */
  const initialGlobals = { [colorGlobal]: defaultModeIn(tokens, colorCollection) };
  if (densityCollection) {
    globalTypes[densityGlobal] = {
      description: "Density mode",
      toolbar: { title: "Density", icon: "component", items: modesIn(tokens, densityCollection), dynamicTitle: true },
    };
    initialGlobals[densityGlobal] = defaultModeIn(tokens, densityCollection);
  }

  /** @type {Record<string, any>} */
  const parameters = {
    // The canvas background is the design system's own surface color, which follows the Theme toolbar.
    backgrounds: { disable: true },
    layout: "padded",
    // Accessibility violations are errors, not warnings.
    a11y: { test: "error" },
  };
  if (options.docsExtractors === false) parameters.docs = { extractArgTypes: () => null, extractComponentDescription: () => null };

  /**
   * Applies the toolbar's Theme and Density the way an application would: the color mode's attribute on the root
   * element (data-theme="dark"), the default text style's class on the body, and the density's class on the body (the
   * mode on :root needs none).
   * @param {Record<string, any>} globals the story's globals (context.globals)
   * @param {any} [doc] the document (the preview's own by default)
   */
  const applyModes = (globals, doc = globalThis.document) => {
    const theme = String(globals[colorGlobal]);
    const mode = color.modes.find((m) => m.mode === theme);
    if (mode) doc.documentElement.setAttribute(color.attribute, mode.value);
    if (bodyClass) doc.body.classList.add(bodyClass);
    const density = String(globals[densityGlobal]);
    for (const { mode: name, className } of densities) {
      if (className) doc.body.classList.toggle(className, name === density);
    }
  };

  return { globalTypes, initialGlobals, parameters, applyModes };
}
