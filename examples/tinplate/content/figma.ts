// Tinplate's words on its Figma documentation pages: the Read me and Foundations. Its plugin passes them to Foundry's
// page builders.

import type { FigmaContent } from "../../../format/figma";

const content = {
  readme: {
    title: "Read me",
    width: 720,
    subtitle: ({ version }) => `Version ${version}`,
    intro: ({ tagline }) => `${tagline}. Every page here is drawn from tokens/tokens.json by Tinplate's plugin.`,
    sections: [
      {
        kind: "definitions",
        title: "What's in Tinplate",
        rows: [
          ["Variables", "Theme (Light, Dark) and Space."],
          ["Foundations", "Every theme color in both modes, and the space scale."],
        ],
      },
      {
        kind: "steps",
        title: "Changing Tinplate",
        items: [
          "Change tokens/tokens.json.",
          "Build the plugin: npm run build in plugin/.",
          "Run Build library again. This page and Foundations are drawn again where they were.",
        ],
      },
    ],
    footer: "Drawn from tokens/tokens.json each time the plugin builds the library. Change the tokens, not this page.",
  },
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
} satisfies FigmaContent;

export default content;
