// The shared part of a design system's Storybook manager (.storybook/manager.*): the sidebar's title (the design
// system's name and version), the title's link, and a browser tab that reads the same as the title. Storybook's own
// modules are passed in (addons from storybook/manager-api, create from storybook/theming): they resolve from the
// design system's Storybook, not from Foundry.

/**
 * @param {{ addons: { setConfig: (config: any) => void }, create: (options: any) => any, designSystem: { name: string }, version: string, brandUrl?: string }} options
 *   `designSystem` is foundry.config.json's; `brandUrl` is where the title links (none if empty)
 * @returns {string} the title
 */
export function storybookManager({ addons, create, designSystem, version, brandUrl }) {
  const title = `${designSystem.name} ${version}`;
  addons.setConfig({
    theme: create({ base: "light", brandTitle: title, brandUrl: brandUrl || undefined, brandTarget: "_self" }),
  });
  // The browser tab reads the same as the title in the sidebar. Storybook's own page title is "storybook - Storybook",
  // and it may set its own again, so keep it.
  const doc = /** @type {any} */ (globalThis).document;
  const keepTitle = () => {
    if (doc.title !== title) doc.title = title;
  };
  keepTitle();
  new (/** @type {any} */ (globalThis).MutationObserver)(keepTitle).observe(doc.head, { subtree: true, childList: true, characterData: true });
  return title;
}
