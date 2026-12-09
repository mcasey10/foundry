// A diagram drawn once per color mode (foundry diagrams: the first mode's file is <name>.svg, each other mode's
// <name>.<mode>.svg). A page shows every file, each with the class for-<mode>, and DIAGRAM_CSS shows the one for the
// page's color mode: the site's color modes (site.colorCollection) as `css` sets them (colorModesOf), so it works for
// modes chosen by the operating system (a media query) and for modes chosen only by the color switch (an attribute).

import { DESIGN_SYSTEM, collectionOf, colorModesOf, loadTokens } from "../../tokens/load.mjs";
import type { FoundryConfig } from "../../config/types";

/** The diagram's files, one per color mode, in the modes' order. */
export const diagramFiles = (name: string, modes: string[]) =>
  modes.map((mode, i) => ({
    theme: mode.toLowerCase(),
    file: i === 0 ? `${name}.svg` : `${name}.${mode.toLowerCase()}.svg`,
  }));

/** The color modes as diagramCss reads them: the attribute each sets, and per mode its value and media query (if any). */
export interface DiagramModes {
  attribute: string;
  modes: { mode: string; value: string; media: string | null }[];
}

/**
 * The CSS that shows each diagram file in its color mode. `rootMode` (the mode on :root, the default) shows without
 * any rule. Each other mode shows when the page's attribute names it, and, when it has a media query, also when the
 * query matches and the attribute names no other mode. Two modes with a media query on the second (light and dark)
 * give the rules Foundry has always written; modes without one get attribute rules only.
 */
export function diagramCss({ attribute, modes }: DiagramModes, rootMode = modes[0]!.mode): string {
  const cls = (mode: string) => `for-${mode.toLowerCase()}`;
  const others = modes.filter((m) => m.mode !== rootMode);
  /** For one mode: hide every other mode's files, show its own. */
  const rules = (selector: string, shown: DiagramModes["modes"][number], indent: string) => [
    ...modes.filter((m) => m !== shown).map((m) => `${indent}${selector} .diagram .${cls(m.mode)} { display: none; }`),
    `${indent}${selector} .diagram img.${cls(shown.mode)} { display: block; }`,
    `${indent}${selector} .diagram a.${cls(shown.mode)} { display: inline; }`,
  ];
  const lines = [
    ...others.map((m) => `.diagram .${cls(m.mode)} { display: none; }`),
    ...others
      .filter((m) => m.media)
      .flatMap((m) => [
        `@media ${m.media} {`,
        ...rules(`:root${modes.filter((o) => o !== m).map((o) => `:not([${attribute}="${o.value}"])`).join("")}`, m, "  "),
        "}",
      ]),
    ...others.flatMap((m) => rules(`:root[${attribute}="${m.value}"]`, m, "")),
  ];
  return `
.diagram { margin: 24px 0; }
.diagram-frame { overflow-x: auto; border: 1px solid role(border); border-radius: role(radiusMd); background: role(panel); }
.diagram-frame:focus-visible { outline: 2px solid role(focus); outline-offset: 2px; }
.diagram img { display: block; width: 100%; height: auto; }
/* The diagram and its full-size link in the page's color mode: the system's, unless the switch sets one. */
${lines.join("\n")}
/* On a narrow screen the diagram keeps a readable size, and its frame scrolls sideways. */
@media (max-width: 720px) { .diagram img { width: 760px; max-width: none; } }
.diagram figcaption { margin-top: 8px; font-size: 13px; color: role(textMuted); }
`;
}

/** The site's color modes (site.colorCollection) and its root mode; without one, light and dark on data-theme, as before. */
function siteModes(): { modes: DiagramModes; root: string } {
  const config = DESIGN_SYSTEM.config as FoundryConfig;
  const group = config.site?.colorCollection;
  if (!group) {
    return {
      modes: { attribute: "data-theme", modes: [{ mode: "Light", value: "light", media: null }, { mode: "Dark", value: "dark", media: "(prefers-color-scheme: dark)" }] },
      root: "Light",
    };
  }
  const collection = collectionOf(group);
  const modes = colorModesOf(loadTokens(), collection);
  const selectors = config.css.groups[collection.group]?.modes ?? {};
  return { modes, root: modes.modes.find((m) => selectors[m.mode]?.root)?.mode ?? modes.modes[0]!.mode };
}

const SITE_MODES = siteModes();

/** For `<figure class="diagram">`, with the files in `<div class="diagram-frame">`: the site's color modes. */
export const DIAGRAM_CSS = diagramCss(SITE_MODES.modes, SITE_MODES.root);
