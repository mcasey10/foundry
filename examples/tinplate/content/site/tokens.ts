// The words of Tinplate's token reference.
import type { TokenSiteCopy } from "../../../../site/types";

const copy: TokenSiteCopy = {
  title: "Tinplate tokens",
  description: "Every Tinplate token, in Light and Dark.",
  heading: "Tokens",
  lead: ({ light, dark, version }) => `Tinplate ${version}, in ${light} and ${dark}.`,
  sections: [
    { id: "color", label: "Color", heading: "Color", intro: "Each color in Light and Dark, with the custom property that holds it." },
    { id: "scales", label: "Space", heading: "Space", intro: "Gaps, padding, the corner radius and line widths, in pixels." },
    {
      id: "contrast",
      label: "Contrast",
      heading: "Contrast",
      intro: ({ pairs, modes, failures }) => `${pairs} pairs in ${modes} modes; ${failures} below their minimum (4.5:1 for text, 3:1 for outlines).`,
    },
  ],
  samples: { text: "Save draft", numeric: "0123456789", mono: "--tin-color-ink" },
};

export default copy;
