// Foundry's website: using the design system in a product. Roles, not teams, and no assumption about how an
// organization is set up. Installing: a tree of the files an application gets when it installs a design system, with
// placeholder names (the package, how its styles and fonts are referenced, the MCP server's single file and its
// registration). The application build: the design system usage drawing, from the design system's seven elements to a
// general screen build and its review; then checking what's covered and building with what exists, with the two real
// design systems as the examples; a local candidate, promoted when it's needed again. The three paths a feature can take
// and the routes gaps take after delivery are on the team workflow page (its #requests and #gaps), linked from here.

import type { ArticlePage } from "../format/article";
import { COPPER_SITE_URL, STERLING_SITE_URL } from "./addresses";
import { pageUrl } from "./links";
import { BUILDING_ALT, buildingSvg } from "./figures/build";
import { INSTALL_ALT, INSTALL_WIDTH, installSvg } from "./figures/install";

export const productPage: ArticlePage = {
  title: "Using the design system",
  lead:
    "A product team installs a design system, builds its screens with it and, now and then, finds something the " +
    "design system doesn't have. This page shows what an application gets when it installs one, and follows a screen " +
    "from the request to acceptance.",
  contents: "On this page",
  collapseContents: true,
  sections: [
    {
      id: "installing",
      heading: "Installing",
      blocks: [
        {
          kind: "figure",
          svg: installSvg(),
          caption:
            "What an application gets when it installs a design system built with Foundry, with placeholder names: " +
            "your-app for the application, your-ds for the design system. The package's layout is a React one.",
          alt: INSTALL_ALT,
          minWidth: INSTALL_WIDTH,
        },
        {
          kind: "paragraph",
          text:
            "An application installs a design system from its release. The package comes as a tarball: Foundry's " +
            "`package` builds it, and it's installed from the file or a release's address; Foundry doesn't publish it " +
            "to a package registry. The MCP server, for AI tools, is one more file from the same release.",
        },
        {
          kind: "paragraph",
          text:
            "The application refers to the package's styles once. In a React package, `styles.css` holds the token CSS, " +
            "then every component's CSS, and the application imports it with `fonts.css`, which loads the web fonts when " +
            "the package has them. In an Angular package the components carry their own CSS, `styles.css` and " +
            "`fonts.css` sit at the package's root, and the application lists both in `angular.json`'s `styles`.",
        },
        {
          kind: "paragraph",
          text:
            "The MCP server is a single file that runs with Node on the computer where the AI tool runs. It makes no " +
            "network requests, and answers from its own copy of the design system's files for AI tools. It's registered " +
            "once for a project: in Claude Code, `claude mcp add --scope project` writes it into the project's " +
            "`.mcp.json`; another MCP client takes the command `node` and the file's full path in its own settings.",
        },
      ],
    },
    {
      id: "building",
      heading: "Application build",
      blocks: [
        {
          kind: "figure",
          svg: buildingSvg("building"),
          caption:
            "Design system usage: building a product's screens with a released design system. The package and the MCP " +
            "server go to the screen build; the Figma library goes only to designers, whose mockups go to the screen " +
            "build with the request and sample data; then review, with fixes as rework on the screens, gaps to one of " +
            "two backlogs, and acceptance by the product owner.",
          alt: BUILDING_ALT,
        },
        {
          kind: "links",
          links: [
            { label: "Three paths for a feature", url: `${pageUrl("team")}#requests`, note: "On the team workflow page: use what exists, build a local candidate, or change the design system, and who decides." },
          ],
        },
        {
          kind: "paragraph",
          text:
            "Of a released design system's seven elements, the package and the MCP server go to whoever builds the " +
            "screens: an AI tool, or a developer, who also has the docs site and Storybook to read. The Figma library " +
            "goes only to designers, whose mockups, made from the library, go to the screen build with the request and " +
            "sample data.",
        },
        {
          kind: "paragraph",
          text:
            "A mockup's Figma components and the code components are linked by name (the MCP server takes a component's " +
            "name in Figma and answers with its name in code) and by judgment; nothing maps a mockup to code automatically.",
        },
        {
          kind: "paragraph",
          text:
            "People review the screens against the request and the mockups. Fixes are rework on the screens, inside the " +
            "same piece of work. Gaps go to a product backlog if users can see them, or to the design system backlog if " +
            "they're inside the design system. What a feature can't be accepted without is rework too, and opens no new " +
            "issue. The product owner accepts the result.",
        },
      ],
    },
    {
      id: "coverage",
      heading: "Check what's covered",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Before building anything, look up what exists. A design system built with Foundry answers the same questions " +
            "in three places: its website and Storybook, for people; its files for AI tools, read by address; and its MCP " +
            "server, which an AI tool calls while it works. All three answer from the same definitions.",
        },
        {
          kind: "paragraph",
          text:
            "The MCP server's lookups are the same in every design system built with Foundry: list the components, get one " +
            "with its properties and documentation, list the guidelines, get a guideline or a pattern, get a token or a " +
            "collection of tokens, and search. The first prompt Copper suggests for an AI tool tells it to look up the " +
            "components and the Fund list pattern before it writes any code.",
        },
        {
          kind: "paragraph",
          text: "An AI tool that looks first builds with what exists, instead of inventing a near copy of a component that's already there.",
        },
      ],
    },
    {
      id: "build",
      heading: "Build with what exists",
      blocks: [
        {
          kind: "paragraph",
          text:
            "A screen uses the design system through its public parts only: the components its package exports, the " +
            "tokens' custom properties, and the text style classes. A component's internal class names aren't public, and " +
            "can change in any release.",
        },
        {
          kind: "paragraph",
          text:
            "The application, never a component, chooses the color mode and the density. In Copper the application sets " +
            "`data-theme` on the root element and a density class on an ancestor; Sterling works the same way.",
        },
        {
          kind: "paragraph",
          text:
            "Sterling's example screen, Pool loans, is written against Sterling's package as a product's screen would be, " +
            "and a check holds it to that: `check:examples` fails if the screen imports anything but the package, React " +
            "and its own files, or uses a component's internal classes. Copper's Vantage, a whole app, is held to the same " +
            "in Angular.",
        },
      ],
    },
    {
      id: "candidate",
      heading: "A local candidate",
      blocks: [
        {
          kind: "paragraph",
          text:
            "When a screen needs something the design system doesn't have, the usual shortcut is a one-off component " +
            "built inside the product. A local candidate is that shortcut, logged: made from the design system's tokens " +
            "and smaller components, used on the screens that need it, changed freely while those screens settle, and " +
            "logged to the design system backlog as a candidate.",
        },
        {
          kind: "paragraph",
          text:
            "Sterling's Figma file shows the idea. The loan pooling example's own components sit on the example's page, " +
            "with names that start with an underscore, so they're never published with the library, and they're built " +
            "from the library's variables, text styles and components.",
        },
        {
          kind: "paragraph",
          text:
            "In code, the candidate lives in the product's own folder and keeps to the design system's public parts, so it " +
            "can move into the design system later.",
        },
      ],
    },
    {
      id: "promote",
      heading: "Promoted when it's needed again",
      blocks: [
        {
          kind: "paragraph",
          text:
            "A candidate is worth promoting when real screens have shaped it: its states, its variants and its words have " +
            "stopped changing, and a second screen or a second product wants it. Components come from screens, not the " +
            "other way round. Promoted, the product's shortcut becomes a contribution, and the product team a contributor.",
        },
        {
          kind: "paragraph",
          text:
            "Promotion is a design system change like any other. It brings the screens that use the candidate, and a first " +
            "draft of its definition: its variants and properties, what it takes and reports in code, and its " +
            "documentation. Design and Engineering decide how it's done, and a new definition is reviewed by both, since " +
            "it is a new API. Once it's released, the products that had the candidate move to the shared component.",
        },
        {
          kind: "note",
          label: "Not built yet",
          text:
            "No Foundry command reads a product's component and writes its definition. That step is done by people and " +
            "their AI tools, from the screens.",
        },
        {
          kind: "links",
          links: [
            { label: "Gaps after delivery", url: `${pageUrl("team")}#gaps`, note: "On the team workflow page: the two routes gaps and new needs take once a product ships." },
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
            { label: "Team workflow", url: pageUrl("team"), note: "The three paths a feature request can take, the path one feature request takes, and the routes gaps take after delivery." },
            { label: "Copper's website", url: COPPER_SITE_URL, note: "Copper's components, its tokens, its package for Angular, and its MCP server for AI tools." },
            { label: "Sterling's website", url: STERLING_SITE_URL, note: "Sterling's components in React, with the Pool loans example." },
          ],
        },
      ],
    },
  ],
};
