// The script of a framed page (the shell's renderFramePage) that shows a Storybook story: the story follows the page's
// color mode. Storybook takes it as a global in the address (globals=theme:<mode>; the global's name is the site's
// Storybook target's `storybook.colorGlobal`, "theme" unless it says otherwise). The page's mode is read from the
// attribute the color switch sets (data-theme; from `css`, as colorModesOf gives it). The first mode is the story's
// own default, so the address as written works without JavaScript.
//
// A new address opens the story again, so a story a reader has worked in (an application, a form) loses what they did.
// With `inPlace`, the story changes mode where it is: once it is drawn, the page sends it what Storybook's own toolbar
// sends ("updateGlobals", on the channel of the frame, which is on the same site). Until then, or if the frame is on
// another site, the mode goes in the address as before. `inPlace` is a CSS selector of an element that is in the story's
// document once it is drawn (an application's root element). check:site changes the mode of such a page and fails if the
// story was opened again, or doesn't show the mode.

import { DESIGN_SYSTEM, collectionOf, colorModesOf, loadTokens } from "../../tokens/load.mjs";
import type { FoundryConfig } from "../../config/types";

const config = DESIGN_SYSTEM.config as FoundryConfig;

export const FRAME_THEME_JS = (src: string, modes: string[], { inPlace }: { inPlace?: string } = {}) => {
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
  const address = `frame.src = ${JSON.stringify(src)} + "&globals=${global}:" + shown;`;
  const show = inPlace === undefined
    ? address
    : `const channel = frame.contentDocument?.querySelector(drawn) && frame.contentWindow.__STORYBOOK_ADDONS_CHANNEL__;
    if (channel) channel.emit("updateGlobals", { globals: { ${JSON.stringify(global)}: shown } });
    else ${address}`;
  return `
(() => {
  const frame = document.querySelector(".frame-main iframe");
  const modes = ${JSON.stringify(modes)};
  const dark = matchMedia(${JSON.stringify(of(modes[1]).media ?? "not all")});
  const mode = () => {
    const set = document.documentElement.${read};
    return (set ? set === ${JSON.stringify(of(modes[1]).value)} : dark.matches) ? modes[1] : modes[0];
  };
  let shown = modes[0];${inPlace === undefined ? "" : `
  const drawn = ${JSON.stringify(inPlace)};
  frame.dataset.themeInPlace = drawn;`}
  const follow = () => {
    if (mode() === shown) return;
    shown = mode();
    ${show}
  };
  document.addEventListener("themechange", follow);
  dark.addEventListener("change", follow);
  follow();
})();
`;
};
