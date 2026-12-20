// Foundry's website: two changes followed through the team workflow, each traced on the overview. One real change from a
// design system's history, told as it happened and then as it would go on a team (the design system management workflow,
// design driven); and one hypothetical change, labeled as such (engineering driven), with a second hypothetical that
// shows where Engineering's part ends. The steps they follow are the team page's.

import type { ArticlePage } from "../format/article";
import { pageUrl } from "./links";
import { overviewAlt, overviewSvg, type OverviewTrace } from "./figures/overview";

const BADGE: OverviewTrace = {
  entry: "product",
  evaluated: ["recommended: change the", "design system; the", "product owner agreed"],
  specs: ["definitions", "tokens", "docs"],
  sources: "changed: tokens, a contrast rule, definition, docs",
  design: "changed: the fills for the new tones",
  engineering: "changed: icons, styles, a story",
  released: ["figma", "css", "site", "ai", "mcp", "package", "storybook"],
};

const UPGRADE: OverviewTrace = {
  entry: "inside",
  specs: ["words", "config"],
  sources: "changed: the Angular version they name",
  engineering: "changed: Angular and Storybook versions",
  released: ["package", "storybook", "site"],
};

export const examplesPage: ArticlePage = {
  title: "Examples",
  lead:
    "Two changes followed through the team workflow, each traced on its overview: one a designer made in Copper, told " +
    "as it happened, and one an engineer might make, a hypothetical.",
  contents: "On this page",
  collapseContents: true,
  sections: [
    {
      id: "designer-change",
      heading: "A designer's change, as it happened: new tones for Badge",
      blocks: [
        {
          kind: "figure",
          svg: overviewSvg("badge", BADGE),
          caption:
            "Design system management workflow, design driven: the Badge change on a team, traced on the overview. From " +
            "one product's backlog, evaluated, into the design system backlog; three of the specifications changed, the " +
            "component definition, the tokens and the docs; both writers changed their part, Design the Figma drawing " +
            "code and Engineering the component code; every build ran, both reviews looked at it, and then every element " +
            "of the design system was released.",
          alt: overviewAlt(BADGE),
        },
        {
          kind: "paragraph",
          text:
            "Copper's components and their variants grew as each screen of its sample product was designed, which is how " +
            "it would happen on a product team. The fund selection screens came first, and Copper's Badge, a small pill " +
            "that flags something about a fund or an order, was made for them with one tone, warning: amber, for something " +
            "to act on, such as a holding period. Its label always says what it means, so color is never the only sign. " +
            "The order screens came next, and they needed calmer flags, for an order that's processing and one that's done.",
        },
        { kind: "paragraph", text: "What happened:" },
        {
          kind: "steps",
          items: [
            "The designer asked the AI tool for the new tones. It proposed three, neutral, info and success, each a solid fill with white text, and measured each pair against the 4.5:1 contrast badge text needs, in both themes. The lowest was 4.56:1. The designer accepted them as proposed.",
            "One change made it everywhere, in a single commit: three new colors in the token file, each with its description, and a contrast rule for them; in the definition, Tone grew from one value to four and Icon from two to four (information and a check joined warning and clock), so Badge has 16 variants; its documentation; the Figma drawing code for the new fills; and in the Angular component, the two icons, a style for each tone, and a story that checks each tone's fill and ink.",
            "The checks ran: contrast for the three new pairs in both themes, the Angular component against its definition, and, in the Figma build, the plugin's library checks reading every Badge's fill, ink and icon. The two warning variants kept their names, so badges already placed in design files stayed linked.",
            "The designer looked at the 16 variants in the Figma build and in Storybook, and questioned how the text sat beside the icon in code. Measured, it was centered, and a test now holds it there.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "On a team, the same change would take the path one feature request takes, on the team workflow page. " +
            "Feature request: the product owner for the order " +
            "screens asks for flags for an order that's processing and one that's done. Evaluate: Badge has one tone, " +
            "warning, and making do would flag a processing order as something to act on, while a local candidate would " +
            "copy Badge; so Design and Engineering recommend changing the design system, and the product owner agrees. " +
            "Backlog: the change goes into the design system backlog, and the order screens' item stays open until it's " +
            "released. Explore: Design works out the three tones and measures their contrast. Write: Design writes the " +
            "tokens, the contrast rule, the documentation and the Figma drawing code, Design and Engineering the definition's new " +
            "values, and Engineering the icons, the styles and the story; one of them opens the pull request. Checks: " +
            "Foundry's checks run on it in CI. Review: Design looks at the 16 variants in Storybook as they're written, " +
            "then builds them into a test copy of the Figma library and compares the two, contrast included; Engineering " +
            "reviews the code in the pull request. Release: a person runs Build library in the library file, where its " +
            "library checks read every Badge, checks the library and publishes it; then the release is tagged. Build the " +
            "feature: the order screens use the new tones. Accept: the product owner accepts the order screens' flags, and " +
            "their item closes.",
        },
      ],
    },
    {
      id: "engineer-change",
      heading: "An engineer's change, a hypothetical: an Angular upgrade",
      blocks: [
        {
          kind: "figure",
          svg: overviewSvg("upgrade", UPGRADE),
          caption:
            "Design system management workflow, engineering driven. Hypothetical: the Angular upgrade, traced on the " +
            "overview: found inside the design system and taken straight to its backlog; in the specifications, only the " +
            "Angular version that the config and the install page name changed; Engineering changed the component code; " +
            "Storybook's review looked at it, then a new package, Storybook and docs site were released.",
          alt: overviewAlt(UPGRADE),
        },
        {
          kind: "note",
          label: "Hypothetical",
          text:
            "This change hasn't been made. The need is real: Copper's Storybook builds through Angular's webpack support, " +
            "which Angular has deprecated, and moving off it comes with Copper's next Angular upgrade.",
        },
        {
          kind: "paragraph",
          text:
            "It's a design system item only. No product asked for it and no product's users would see it, so it takes the " +
            "direct route, straight to the design system backlog, with no product backlog involved:",
        },
        {
          kind: "steps",
          items: [
            "Feature request and Evaluate. None: the need is found inside the design system, so it goes straight to the backlog.",
            "Backlog. Design and Engineering, who own the design system backlog, decide when it's done.",
            "Explore. Skipped: the change has no visible effect.",
            "Write. An engineer, with or without an AI tool, moves Copper to the next Angular version and a Storybook release that supports it, off the deprecated build path, updates the version the config and the install page name, and opens the pull request. The definitions, the tokens, the docs and the Figma drawing code aren't touched.",
            "Checks. Foundry's checks run in CI. They show that no component's definition changed: parity, the token-only CSS check, axe on every story, every interaction test, the files for AI tools unchanged, and the package still builds.",
            "Review. Engineering's code review in the pull request. No designer reviews the components, because no definition changed. Since no check compares pictures of stories yet, the reviewer also looks through Storybook.",
            "Release. Merge. Nothing in the Figma library changed, so there's nothing to rebuild or publish. Then the tag: a new package, and the docs site with its new Storybook, are released from it. Products upgrade when each chooses, and see no difference.",
            "Build the feature and Accept. None: no product item waits on it.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "A second hypothetical shows where Engineering's part ends. Say a product needs a loading state on Button, for " +
            "an action that takes a moment, and Design and Engineering recommend adding it to the design system. That is " +
            "a new input, so it changes Button's component definition, which Design and Engineering own together. Design " +
            "reviews it, because the Figma component gains a state the plugin must draw, and because how the busy state " +
            "is announced is part of accessibility; its wording comes from the product that needs it. An engineer can " +
            "write the whole change, but can't merge it alone.",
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
            { label: "Team workflow", url: pageUrl("team"), note: "The overview these changes are traced on, and the ten steps of the path one feature request takes." },
            { label: "Using the design system", url: pageUrl("product"), note: "What an application gets when it installs a design system, and how a product builds its screens with it." },
          ],
        },
      ],
    },
  ],
};
