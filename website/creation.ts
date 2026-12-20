// Foundry's website: design system creation. The design system creation drawing first, a simplified hourglass for a
// gradual introduction; what Foundry is and what stays the design system's own, with the three phases of work; where the
// specifications come from, which depends on where a design system begins: an existing product, whose decisions are
// extracted, or a new design system, whose decisions are explored first; an honest note on starting today, with the author
// guide beside it; and the Roadmap, what isn't built yet, each item worded to promise nothing. No claim is made about which
// starting point has or hasn't been tried.

import type { ArticlePage } from "../format/article";
import { AUTHOR_GUIDE_URL } from "./addresses";
import { pageUrl } from "./links";
import { CREATION_ALT, creationSvg } from "./figures/creation";

export const creationPage: ArticlePage = {
  title: "Design system creation",
  lead:
    "How a design system is made with Foundry, at its simplest: where its decisions come from, the specifications " +
    "written from them, and what is built and checked from those.",
  contents: "On this page",
  collapseContents: true,
  sections: [
    {
      id: "overview",
      heading: "Foundry overview",
      blocks: [
        {
          kind: "figure",
          svg: creationSvg("creation"),
          caption:
            "Design system creation, simplified. The decisions come from an existing product or from design " +
            "exploration; the specifications are drafted from them, with or without an AI tool, then reviewed and " +
            "approved. From the Specifications platter, Design writes the Figma drawing code and Engineering writes " +
            "the component code and stories, each with or without an AI tool. Foundry builds and checks, and the result " +
            "is the design system's seven elements. The team workflow's overview adds the backlogs, the reviews and what " +
            "comes back after a release.",
          alt: CREATION_ALT,
        },
      ],
    },
    {
      id: "foundry",
      heading: "What Foundry is, and what stays the design system's",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Foundry is a framework for creating and maintaining design systems from one set of definitions. Foundry's " +
            "parts are its commands and checks, the Figma plugin machinery, the formats a design system's files follow, " +
            "the author guide, the Storybook setup, the site shell, and the MCP server code. What stays the design " +
            "system's own is its definitions, tokens, config, component code, Figma drawing code and docs. A design " +
            "system installs one tagged version of Foundry and runs that copy.",
        },
        { kind: "paragraph", text: "Work on a design system built with Foundry has three phases:" },
        {
          kind: "list",
          items: [
            "Write. People write the sources, with or without an AI tool: the specifications (component definitions, tokens, docs and guidelines, words and site pages, and the config), the component code, and the Figma drawing code.",
            "Build. Seven builds make the design system's seven elements, and each has its checks. Five are Foundry's own commands; Storybook builds on Foundry's Storybook setup; and the design system's Figma plugin, on Foundry's machinery, builds the Figma library in Figma.",
            "Use. Products build screens from the release.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "AI tools take part on both sides. Inside the design system, they help Design and Engineering write what " +
            "Foundry builds from, and Foundry's checks hold the result to the definitions. In a product, they build " +
            "screens from what was released: the components the package exports, the tokens, and the guidance.",
        },
      ],
    },
    {
      id: "starting-point",
      heading: "Starting point for drafting a specification",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Foundry starts once design decisions are written down as specifications. Where those decisions come from " +
            "depends on where you begin:",
        },
        {
          kind: "list",
          items: [
            "Existing product. The decisions already exist in a working product, so drafting extracts them: a person or an AI tool drafts the specifications from the product, and the designer approves them. The suggested approach is to start with the token file, the product's colors, type and spacing, and then take its components one at a time, most used first: each one's variants, properties and states into its definition, with its documentation, checked against the product before it's approved.",
            "New design system. Design exploration comes first, in Figma or prototypes, and specifications are written once decisions settle. The suggested approach is to explore a component until its look and behavior stop changing, then write its definition, tokens and documentation, so the specifications aren't rewritten with every round of exploration.",
          ],
        },
        {
          kind: "note",
          label: "Starting today",
          text:
            "There is no start command. A new design system begins by copying from Tinplate, the small test design " +
            "system in Foundry's repository, or from an existing design system built with Foundry, and replacing its " +
            "specifications with its own.",
        },
        {
          kind: "links",
          links: [
            { label: "Foundry's author guide", url: AUTHOR_GUIDE_URL, note: "Where a new design system starts: installing Foundry, the folders a design system needs, and its config, field by field." },
          ],
        },
      ],
    },
    {
      id: "roadmap",
      heading: "Roadmap",
      blocks: [
        { kind: "paragraph", text: "Not built yet; candidates for future releases." },
        {
          kind: "list",
          items: [
            "The Figma library in CI. Figma plugins don't run there, so a person runs the plugin's Build library command, and nothing records who built which file from which commit.",
            "A preview for each pull request. The website and Storybook are built in CI but not published anywhere to look at, so a reviewer builds them on their own computer.",
            "Code-owner templates. No file assigns reviewers by kind of file, and there's no pull request template.",
            "A contribution guide for a team. Sterling's covers one maintainer's steps; Copper and Foundry have none.",
            "Pictures of stories compared on every pull request. A visual change is caught by people looking.",
            "A format for the decision record. Foundry gives a team none, and no check reads one.",
            "Backlogs. Foundry reads no backlog, product or design system, and nothing links a product item to the design system change it waits for.",
            "A start command. A new design system begins as a copy of Tinplate or of an existing design system.",
            "Tinplate in the installed package. Tinplate is in Foundry's repository, but the package a design system installs leaves it out, so a copy starts from the repository.",
            "A plugin build of Foundry's own. The design system's own build script bundles the plugin, with esbuild, from its own plugin code and Foundry's plugin machinery.",
          ],
        },
      ],
    },
    {
      id: "next",
      heading: "Read next",
      blocks: [
        {
          kind: "links",
          links: [
            { label: "Team workflow", url: pageUrl("team"), note: "Who owns which backlog, what people write, what is built from it, and the path one feature request takes." },
            { label: "Foundry's author guide", url: AUTHOR_GUIDE_URL, note: "Every command and check, and the config a design system writes." },
          ],
        },
      ],
    },
  ],
};
