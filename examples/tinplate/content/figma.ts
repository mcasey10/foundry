// Tinplate's words on its Figma documentation pages: the Read me, Foundations, and its component pages (Actions and
// Status, a page per category, each component in its own section with its guidance cards, examples row and annotation
// block; and the Test page). Its plugin passes them to Foundry's page builders.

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
        description: "Gaps, paddings and the container width as bars; the corner radius as a rounded square.",
        row: "Space/Row",
        panels: [{ name: "Space/Scale", collection: "space", row: { name: "Space/Samples" } }],
      },
    ],
  },
  components: {
    title: "Components",
    description: "Tinplate's components, built from definitions/components.ts. Change the definitions, not these pages.",
    pages: {
      Actions: "Controls that start an action.",
      Status: "Marks that say an item's condition.",
    },
    sections: {
      Button: "Starts an action: primary for the one that moves the task on, secondary for the rest.",
      Badge: "A short word on a fill: the word carries the meaning, the fill repeats it.",
    },
    usage: { use: "Use when", dont: "Don't use when", guidance: "Full guidance" },
    statuses: ["Draft", "Stable"],
    header: { category: "Category", status: "Status", builtFrom: "Built from", variants: "Variants", summary: "Summary", none: "none" },
    examples: { caption: "Examples" },
    annotations: { title: "Annotations", settings: "Key settings", accessibility: "Accessibility", wording: "Wording", do: "Do", dont: "Don't" },
    test: { description: "For checks: every variant in each theme. Holds instances only, no components." },
    contents: { heading: "{category} — Contents" },
    cards: {
      description: "Description",
      definition: "Definition",
      usage: "Usage guidance",
      code: "In code",
      category: "Category",
      status: "Status",
      builtFrom: "Built from",
      properties: "Properties",
      parts: "Parts",
      behavior: "Behavior",
      layout: "Layout",
      use: "Use when",
      dont: "Don't use when",
      related: "Related",
      storybook: "Storybook",
      none: "none",
      variants: "Variants",
      propertyTypes: { TEXT: "Text", BOOLEAN: "Boolean", INSTANCE_SWAP: "Instance", SLOT: "Slot" },
    },
  },
} satisfies FigmaContent;

export default content;
