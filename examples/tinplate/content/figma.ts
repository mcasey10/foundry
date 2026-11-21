// Tinplate's words on its Figma documentation pages. Its plugin passes them to Foundry's page builders.

import type { FigmaContent } from "../../../format/figma";

const content: FigmaContent = {
  foundations: {
    title: "Foundations",
    intro: "Drawn from tokens/tokens.json each time the plugin builds the library. Change the tokens, not this page.",
    sections: [
      {
        kind: "colors",
        collection: "theme",
        title: "Theme",
        description: "Every color, in each mode side by side.",
        groups: [
          { label: "Page and text", prefixes: ["page", "ink"] },
          { label: "Brand", prefixes: ["brand", "on-brand"] },
          { label: "Badges", prefixes: ["good", "bad", "on-tone"] },
          { label: "Lines", prefixes: ["outline"] },
        ],
      },
      {
        kind: "scales",
        title: "Space",
        description: "Gaps and paddings as bars; the corner radius as a rounded square.",
        row: "Space/Row",
        panels: [{ name: "Space/Scale", collection: "space", row: { name: "Space/Samples" } }],
      },
    ],
  },
};

export default content;
