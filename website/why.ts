// Foundry's website: why a design system, for a product owner. Lead time and reliability first; consistency as their
// result, since copies changed separately drift apart. Cost vs. benefit: a design system change is the slower path for
// the feature in front of you, so the design system has to earn its cost: a timeline of one shared need met three ways
// at the top of that section, and a panel of three later changes made to copies and to one shared component at the top
// of the next, both labeled as illustrative relative timing, not measured. Then what Foundry automates. No measured
// results and no percentages: none have been measured for Foundry.

import type { ArticlePage } from "../format/article";
import { pageUrl } from "./links";
import { MAINTENANCE_ALT, MAINTENANCE_WIDTH, TIMELINE_ALT, TIMELINE_WIDTH, maintenanceSvg, timelineSvg } from "./figures/timeline";

export const whyPage: ArticlePage = {
  title: "Why a design system",
  lead:
    "For a product owner, a design system is about lead time and reliability: how soon a need that several products " +
    "share reaches each of them, and how safely every later change does. Consistency follows from both.",
  sections: [
    {
      id: "cost-benefit",
      heading: "Cost vs. benefit",
      blocks: [
        {
          kind: "figure",
          svg: timelineSvg(),
          caption:
            "Illustrative relative timing, not measured: one shared need, a toggle, say, that products A, B and C need in " +
            "turn, met three ways.",
          alt: TIMELINE_ALT,
          minWidth: TIMELINE_WIDTH,
        },
        {
          kind: "paragraph",
          text:
            "A design system change is the slower path for the feature in front of you. The change is reviewed by the " +
            "people who own what it touches before it's merged, and a product can use it only once it's released. So " +
            "teams tend to work around it by building their own, and a design system has to earn its cost. It earns it " +
            "when the same need comes up again, and with every change after that.",
        },
        {
          kind: "paragraph",
          text:
            "The drawing assumes that a local build takes half as long as a design system change, that promoting an " +
            "existing candidate takes about as long as a local build, and that feature work is the same in every row.",
        },
        {
          kind: "paragraph",
          text:
            "Building its own is fastest for each product the first time, and it stays that way: every product pays for " +
            "its own build, and nothing it builds is checked. Changing the design system first puts the change on A's " +
            "critical path, and then B and C take just their feature. A local candidate lets A ship as soon as building " +
            "its own would, and the design system work is done once a second product needs it. Whether B waits for the " +
            "promotion or uses A's local version meanwhile depends on the organization.",
        },
      ],
    },
    {
      id: "later-changes",
      heading: "Every later change",
      blocks: [
        {
          kind: "figure",
          svg: maintenanceSvg(),
          caption:
            "Illustrative relative timing, not measured: three later changes, a brand color change, an accessibility fix " +
            "and a framework upgrade, made to three local copies and to one shared component.",
          alt: MAINTENANCE_ALT,
          minWidth: MAINTENANCE_WIDTH,
        },
        {
          kind: "paragraph",
          text:
            "With copies, the cost of keeping them up grows with the number of copies times the number of changes. With " +
            "one shared component, it grows with the number of changes, plus a small step for each product to take the " +
            "new version. Every check a design system runs on a component has to be repeated for each copy, or skipped. " +
            "Once a local candidate is promoted, its products have the shared component's profile.",
        },
      ],
    },
    {
      id: "consistency",
      heading: "Consistency, as a result",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Copies changed separately drift apart: one product has the new brand color and another doesn't yet, one copy " +
            "has the accessibility fix and the others don't. A shared component is changed once, so the products on the " +
            "same release agree, and a designer's Figma library and an engineer's components follow the same definitions.",
        },
      ],
    },
    {
      id: "automates",
      heading: "What Foundry automates",
      blocks: [
        {
          kind: "list",
          items: [
            "One set of definitions, every build: a change to the definitions reaches the token CSS, the files for AI tools and the docs site through Foundry's commands, and the Figma library through the design system's plugin, which a person runs in Figma. Engineering writes the component code to follow the definitions.",
            "Checks on every change: a change that breaks the definitions fails its checks: the code and the files for AI tools on the pull request, the Figma library when a person builds it. So reviewers spend their time on what only people can judge.",
            "Releases as tags: a release is a tagged version, made once a change is merged and the library is published; each product pins one and moves to the next when it chooses.",
            "The design system for AI tools: its MCP server and its machine-readable files give an AI tool the components, tokens and guidelines, so it can find what exists before it builds something new.",
          ],
        },
        {
          kind: "paragraph",
          text: "None of this decides what the design system should hold. People still decide that; the checks hold the Figma library, the code and the files for AI tools to what they decided.",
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
            { label: "Using the design system", url: pageUrl("product"), note: "What an application gets when it installs a design system, and how a product builds its screens with it." },
            { label: "The home page", url: `${pageUrl("home")}#family`, note: "The design systems built with Foundry, and the sample products that shaped them." },
          ],
        },
      ],
    },
  ],
};
