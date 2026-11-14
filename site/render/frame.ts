// The script of a framed page (the shell's renderFramePage) that shows a Storybook story: the story follows the page's
// color mode. Storybook takes it as a global in the address (globals=theme:<mode>; the global's name is the site's
// Storybook target's `storybook.colorGlobal`, "theme" unless it says otherwise). The page's mode is read from the
// attribute the color switch sets (data-theme; from `css`, as colorModesOf gives it). The first mode is the story's
// own default, so the address as written works without JavaScript.

import { DESIGN_SYSTEM, collectionOf, colorModesOf, loadTokens } from "../../tokens/load.mjs";
import type { FoundryConfig } from "../../config/types";

const config = DESIGN_SYSTEM.config as FoundryConfig;

export const FRAME_THEME_JS = (src: string, modes: string[]) => {
  const { attribute, modes: selected } = colorModesOf(loadTokens(), collectionOf(config.site!.colorCollection!));
  const of = (mode: string) => {
    const found = selected.find((m) => m.mode === mode);
    if (!found) throw new Error(`FRAME_THEME_JS: "${mode}" isn't a mode of site.colorCollection`);
    return found;
  };
  const storybook = config.site?.storybook ? config.targets?.[config.site.storybook.target]?.storybook : undefined;
  const global = storybook?.colorGlobal ?? "theme";
  // A data-* attribute is read as the dataset property it is (data-theme → dataset.theme).
  const read = attribute.startsWith("data-")
    ? `dataset.${attribute.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())}`
    : `getAttribute(${JSON.stringify(attribute)})`;
  return `
(() => {
  const frame = document.querySelector(".frame-main iframe");
  const modes = ${JSON.stringify(modes)};
  const dark = matchMedia(${JSON.stringify(of(modes[1]).media ?? "not all")});
  const mode = () => {
    const set = document.documentElement.${read};
    return (set ? set === ${JSON.stringify(of(modes[1]).value)} : dark.matches) ? modes[1] : modes[0];
  };
  let shown = modes[0];
  const follow = () => {
    if (mode() === shown) return;
    shown = mode();
    frame.src = ${JSON.stringify(src)} + "&globals=${global}:" + shown;
  };
  document.addEventListener("themechange", follow);
  dark.addEventListener("change", follow);
  follow();
})();
`;
};
