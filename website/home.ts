// Foundry's website: the home page. One sentence on what Foundry is; the family drawing (Foundry, the design systems built
// with it, and their sample products), each box but Foundry's a link with a small screenshot, and the credit line; then how
// Foundry was made, by one person directing AI tools, and what a team would share, with a small drawing of what carries
// over (the repository) and one line for each part of it, each linked to where it's explained; then each design system and
// the sample product that shaped it, and the test system, which has none. What isn't built yet is the creation page's
// Roadmap. The site's menu lists every page, so the home page has no page list.

import type { ArticlePage } from "../format/article";
import { AUTHOR_GUIDE_URL, POOL_LOANS_URL, VANTAGE_SESSION_URL, VANTAGE_URL } from "./addresses";
import { pageUrl } from "./links";
import { FAMILY_ALT, familyLinks, familySvg } from "./figures/family";
import { REPOSITORY_ALT, REPOSITORY_CAPTION, REPOSITORY_WIDTH, repositorySvg } from "./figures/repository";

export const homePage: ArticlePage = {
  title: "Foundry",
  lead:
    "Foundry builds a design system's Figma library, its documentation and its files for AI tools from one set of " +
    "specifications, packages the component code written to follow them, and checks that the library, the code and the files for AI tools " +
    "still follow them.",
  sections: [
    {
      id: "family",
      heading: "Foundry and the design systems built with it",
      blocks: [
        {
          kind: "figure",
          svg: familySvg("family"),
          caption:
            "The family: Foundry, the three design systems built with it, and a product built with each of the first two. " +
            "Select a box to open it: the design systems' websites, the two products running live with fictional data, and " +
            "Tinplate's files. Tinplate has no product: it proves the checks.",
          alt: FAMILY_ALT,
          links: familyLinks("family"),
        },
        { kind: "paragraph", text: "Foundry, Sterling, and Copper were each designed and built with Claude Code, under my direction." },
      ],
    },
    {
      id: "one-person",
      heading: "From one person to a team",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Sterling and Copper, the two design systems built with Foundry, were each made by one designer directing AI " +
            "tools in conversations. A planning conversation reviewed each step before it was built. Claude Code sessions " +
            "did the building and testing of each step from a written brief.",
        },
        { kind: "paragraph", text: "Teams typically have conversations with each other and use AI tools independently to assist with their work." },
        {
          kind: "figure",
          svg: repositorySvg("carries"),
          caption: REPOSITORY_CAPTION,
          alt: REPOSITORY_ALT,
          minWidth: REPOSITORY_WIDTH,
        },
        {
          kind: "paragraph",
          text:
            "Design system management requires coordination from multiple inputs, and Foundry defines the point of " +
            "coordination through a repository that is shared by design and engineering:",
        },
        {
          kind: "links",
          links: [
            { label: "Specifications", url: pageUrl("creation"), note: "What to build: the component definitions, tokens, docs and guidelines a design system follows." },
            { label: "Checks", url: `${pageUrl("team")}#build`, note: "What must stay true: tests that fail when the Figma library, the code or the files for AI tools no longer follow the specifications." },
            { label: "Instructions", url: AUTHOR_GUIDE_URL, note: "What an AI tool reads before it starts: each design system's `CLAUDE.md`, and Foundry's author guide." },
          ],
        },
        {
          kind: "paragraph",
          text:
            "Decisions: what was decided, and why, so the next person builds on it instead of reopening it. Foundry has no " +
            "format for these yet. For Sterling and Copper, the detailed record was kept outside the repository; the " +
            "changelogs and commit messages are in it.",
        },
        {
          kind: "paragraph",
          text:
            "Two people who ask their AI tools for the same change in different words get work shaped by the same " +
            "instructions, and whatever breaks the definitions fails the same checks.",
        },
      ],
    },
    {
      id: "sterling",
      heading: "Sterling and the Pool loans screen",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Sterling is a design system for data-dense applications: design tokens, a Figma library, the same components " +
            "in React, and files and an MCP server for AI tools, from one set of definitions. Its sample product is Pool " +
            "loans, a screen for building a pool of loans, with a filter panel, a grid of loans, a bulk action bar and a " +
            "pool summary. The screen shaped what Sterling holds.",
        },
        {
          kind: "paragraph",
          text:
            "The Pool loans screen was built in a demo session. Sterling supplied the components and the guidance; the " +
            "design and the sample data came from the user; Claude Code drafted the request, and the user reviewed it; " +
            "Claude Code did the building. Sterling's website shows the AI's draft as it was delivered, and the screen " +
            "after review, corrected one change at a time.",
        },
        { kind: "links", links: [{ label: "Try Pool loans", url: POOL_LOANS_URL, note: "The live example, on Sterling's website. Its loans are fictional." }] },
      ],
    },
    {
      id: "copper",
      heading: "Copper and Vantage",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Copper is a design system for investment account screens, in two light themes, with its components in " +
            "Angular. It is built with Foundry as Sterling is: its own Figma plugin builds the library on Foundry's " +
            "machinery, its Angular components are checked against the same kind of definitions, and Foundry's commands " +
            "make its files and MCP server for AI tools, its package and its website.",
        },
        {
          kind: "paragraph",
          text:
            "Vantage is Copper's sample product, a tool for selling from an investment account. Copper's components were made " +
            "for Vantage's screens. Claude Code built all of Vantage's screens in one session. Copper supplied the components " +
            "and the guidance. The design, the sample data and the tax engine came from the user's earlier app; Claude Code " +
            "drafted the request from the user's product documents, and the user reviewed it. Claude Code did the building. " +
            "Copper's website replays the session, and shows the AI's draft and what its review changed.",
        },
        {
          kind: "links",
          links: [
            { label: "Try Vantage", url: VANTAGE_URL, note: "The live example, on Copper's website. Its accounts, funds and figures are fictional." },
            { label: "Watch it build", url: VANTAGE_SESSION_URL, note: "The session, step by step: the request, what it looked up, and what it built." },
          ],
        },
      ],
    },
    {
      id: "tinplate",
      heading: "Tinplate, the test system",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Tinplate is a small, made-up design system inside Foundry's own repository, with no product: a few colors in " +
            "Light and Dark, a Button and a Badge, in React and as a Figma plugin. Foundry's CI runs its commands on " +
            "it and checks the results, so a change to Foundry is tested on a design system before either real one " +
            "moves to it.",
        },
      ],
    },
  ],
};
