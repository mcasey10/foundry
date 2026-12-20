// Foundry's website: the team workflow, how a team maintains and uses a design system built with Foundry. The overview
// first (the design system management workflow, product backlog driven) with what each build reads; roles, not teams:
// Design and Engineering are whoever contributes to the design system; product teams use it, and contribute when a
// local candidate is promoted. Two kinds of backlog with two kinds of owner; stakeholders request features, and a design
// system change is one of three paths a feature can take; organization-wide standards go to the design system backlog
// directly. What people write, the seven builds that make the design system's seven elements and the checks each has,
// the two reviews, branches and pull requests, the path one feature request takes (the feature request workflow), and
// the two routes gaps take after delivery. Two changes followed through it are on the examples page (examples.ts).
// Claims about teams are said as how Foundry is designed to work; what isn't built yet is the creation page's Roadmap.

import type { ArticlePage } from "../format/article";
import { AUTHOR_GUIDE_URL, COPPER_HOW_BUILT_URL } from "./addresses";
import { pageUrl } from "./links";
import { BUILDS, RUN, overviewAlt, overviewSvg } from "./figures/overview";
import { CHANGE_PATH_ALT, changePathSvg } from "./figures/change-path";

export const teamPage: ArticlePage = {
  title: "Team workflow",
  lead:
    "Foundry is designed for a team: designers and engineers all working on the same design system, while product " +
    "managers and other stakeholders request changes through them. This page explains how ownership is divided, and " +
    "how repository changes are managed. The examples page follows two changes through this workflow.",
  contents: "On this page",
  collapseContents: true,
  sections: [
    {
      id: "roles",
      heading: "Roles, and who owns which backlog",
      blocks: [
        {
          kind: "figure",
          svg: overviewSvg("overview"),
          caption:
            "Design system management workflow, product backlog driven: how work reaches the design system, and what " +
            "comes out of it. Feature requests from the product backlogs are evaluated at the top, and most are built " +
            "with what exists; organization-wide standards go straight into the opening, the design system backlog. " +
            "Below it is the Specifications platter, and from it Engineering writes the component code and stories, " +
            "and Design writes the Figma drawing code. Seven builds, outlined as the key shows, each make one element " +
            "of the design system; the Figma library takes two steps: the plugin is bundled, then a person runs its " +
            "Build library command in Figma, with Foundry's machinery inside that run. Every build's arrow passes " +
            "through the CI band: on every pull request, CI runs the builds again, except the run in Figma, and checks " +
            "the files for AI tools rather than rebuilding them. Before anything is merged, people review the Figma " +
            "library and Storybook and compare the two; the other five elements have only their checks. Then the " +
            "change is merged. At the release a person runs Build library in the library file, checks the library and " +
            "publishes it, and only then is the release tagged. Findings go back to whoever wrote the code, as rework within the same change; " +
            "gaps and new needs, found after release, come back round as new requests.",
          alt: overviewAlt(),
        },
        { kind: "paragraph", text: "What each build reads:" },
        {
          kind: "list",
          items: [
            ...BUILDS.flatMap((b) => (b.output === "figma" ? [`${b.name}: ${b.reads}.`, `${RUN.name}: ${RUN.reads}.`] : [`${b.name}: ${b.reads}.`])),
            "Every build: the config.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "This page names roles, not teams. Design and Engineering mean whoever contributes to the design system: a " +
            "central component team in a large organization, or product designers and engineers who also contribute in a " +
            "small one. The usual arrangements are a central team (centralized) or contributors spread across product " +
            "teams (federated), and Foundry works with either. Product teams use the design system, and contribute to it " +
            "when one of their local candidates is promoted.",
        },
        {
          kind: "paragraph",
          text:
            "There are two kinds of backlog, with two kinds of owner. Product owners own their product backlogs. Design " +
            "and Engineering own the design system backlog, which gives them autonomy over its order and over how each " +
            "item is done. Where a product item depends on a design system item, the product item stays open until that " +
            "item is released or a workaround is chosen, and the two owners negotiate over that item.",
        },
      ],
    },
    {
      id: "requests",
      heading: "Feature requests, and the three paths",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Stakeholders, product managers included, request features, not design system changes. Design and " +
            "Engineering identify a design system change while a feature is evaluated, and recommend one of three paths:",
        },
        {
          kind: "list",
          items: [
            "Use what exists, including making do: a text field with a date-format hint instead of a date picker, for example.",
            "Build a local candidate in the product: a component of the product's own, made from the design system's tokens and components, and logged to the design system backlog as a candidate.",
            "Change the design system.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "The product decides whether and when; if the change goes ahead, Design and Engineering decide how. A design " +
            "system change is the slower path for the feature in front of you, so teams tend to work around it, and the " +
            "design system has to earn its cost. The usual shortcut is a one-off component built inside a product; logged " +
            "as a local candidate and promoted when it's needed again, that shortcut becomes a contribution.",
        },
        {
          kind: "paragraph",
          text:
            "Organization-wide standards, such as brand, accessibility policy, content and voice, and legal wording, feed " +
            "the design system backlog directly, without a product backlog. A brand color change is one: no product " +
            "asked for it, and each product gets it with the release it moves to.",
        },
      ],
    },
    {
      id: "slices",
      heading: "What people write",
      blocks: [
        { kind: "paragraph", text: "Who writes and reviews each slice of the repository follows who owns it, as code owners do in a repository:" },
        {
          kind: "list",
          items: [
            "Tokens: Design.",
            "Figma drawing code, which the Figma plugin draws each component from: Design.",
            "Documentation and guidelines, a component's descriptions, guidance and labels: Design.",
            "Component definitions, a component's variants and properties in Figma and its inputs and states in code: Design and Engineering together. A component's API in code is written to follow its definition.",
            "Code, the components in React or Angular, their stories and their tests: Engineering.",
            "Words and site pages, what the website and the documents say: Design.",
            "Config, what Foundry reads about the design system: Engineering, with Design reviewing any change people will see, such as the website's menu or the colors its pages use.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "Accessibility and content appear in two places. As standards inside the design system, they're in its " +
            "documentation and guidelines, which Design writes, and part of accessibility is enforced by Foundry's checks " +
            "on every change: `contrast` checks every text and background pair the token file lists, `check:a11y` runs " +
            "axe on every story, and `check:site` runs axe on the website's pages, each in every color mode. Design " +
            "reviews what the checks can't judge, such as whether a label makes sense read aloud. As outside input, a " +
            "product's own accessibility or content issue arrives through that product's backlog, and an " +
            "organization-wide standard arrives directly. Larger organizations sometimes have dedicated content or " +
            "accessibility specialists, who work through Design the same way.",
        },
        {
          kind: "paragraph",
          text:
            "Only Design and Engineering open pull requests. No one has to use an AI tool: Foundry's checks don't care " +
            "how a change was made, so an engineer who edits a file by hand goes through the same pull request and the " +
            "same checks as a designer whose AI tool wrote the change. The files for AI tools and the MCP server help an " +
            "AI tool when one is used.",
        },
      ],
    },
    {
      id: "build",
      heading: "What is built from it",
      blocks: [
        {
          kind: "paragraph",
          text:
            "What a design system publishes follows one set of definitions, but Foundry doesn't build all of it. " +
            "Engineering writes the component code, with its stories and tests, to follow the definitions, and Design " +
            "writes the Figma drawing code. Seven builds then make the design system's " +
            "seven elements, each build one element (the Figma library in two steps), and each build has its checks:",
        },
        {
          kind: "list",
          items: [
            "Token build. Foundry's `tokens:css` builds the token CSS from the token file. Checks: `contrast` and `check:tokens`.",
            "AI export. Foundry's `export:ai` builds the files for AI tools from the specifications. Check: `check:ai`, which fails if the committed files differ from what the sources give.",
            "MCP build. Foundry's `mcp:build` builds the MCP server from those files. Checks: `mcp:typecheck` and `mcp:test`.",
            "Site build. Foundry's `site` builds the docs site. Checks: `check:site` and `check:excerpts`.",
            "Package build. Foundry's `package` builds the package from the component code. Checks: the type check, `check:parity` and `check:css`, which read the component code itself.",
            "Storybook build. Storybook builds the components and their stories, on Foundry's Storybook setup. Checks: `check:a11y`, `check:interactions` and `check:docs`.",
            "Plugin, in two steps. First, esbuild, run by the design system's own build script, bundles the plugin. Then a person runs its Build library command in Figma, where Foundry's machinery inside it builds the Figma library. Checks: `check:plugin` and the plugin code's type check, then the library checks at the end of Build library.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "Five of the seven elements, the token CSS, the files for AI tools, the MCP server, the docs site and the " +
            "package, have no review of their own once built: only their checks. What goes into them is reviewed in the " +
            "pull request, by whoever owns it. Only Storybook and the Figma library are reviewed by a " +
            "person, before the change is merged: Storybook as each component is written, the Figma library when a " +
            "batch of components is built. Findings from the Storybook review go back to Engineering's writing, and " +
            "from the Figma review to Design's, as rework within the same change.",
        },
        {
          kind: "paragraph",
          text:
            "Both reviewed elements are held to the same definitions, but nothing compares the Figma library with the " +
            "code directly: the two reviews, compared with each other, are where they meet.",
        },
        {
          kind: "paragraph",
          text:
            "The two Figma steps are separate. Figma runs a plugin from two files: `manifest.json`, which the design " +
            "system keeps with its plugin code, and `code.js`, which esbuild creates from the design system's own plugin " +
            "code (its entry file, Figma drawing code, page builders and check rows), Foundry's plugin machinery from the " +
            "installed Foundry, and parts of the specifications. A person then runs the plugin's Build library command in " +
            "Figma, in a Figma file a person created, and Foundry's code inside it, with the design system's own drawing " +
            "code, builds the variables, text styles, components and pages in the open file, then runs the library " +
            "checks, whose result appears in Figma's notification. The library checks are Foundry's rows, such as each " +
            "published component matching its definition, plus the design system's own rows. The plugin has to be " +
            "bundled again before Build library whenever its code or the specifications it reads change.",
        },
        {
          kind: "paragraph",
          text:
            "For a new Angular component, Foundry's `angular:stub` command creates its starting files from the " +
            "definition; Engineering writes the component from there.",
        },
        {
          kind: "paragraph",
          text:
            "Foundry's checks compare the Figma library, the component code and the files for AI tools with the " +
            "definitions. The token CSS is built afresh from the token file every time. The docs site is built afresh too, " +
            "but no check says whether its words are still true: a person reads them.",
        },
        {
          kind: "paragraph",
          text:
            "Nothing in Foundry stops a change whose checks failed from being released. On GitHub, a team can protect its " +
            "main branch so that a failed check blocks the merge. The library checks run in Figma, after the file has " +
            "changed, so a failure there is fixed before the library is published.",
        },
      ],
    },
    {
      id: "pull-requests",
      heading: "Branches and pull requests",
      blocks: [
        {
          kind: "paragraph",
          text:
            "Whatever the tool, a person's own work in progress is scratch work: nothing in it counts until it is " +
            "committed to a branch. A branch is a copy of the repository where one change is made without affecting " +
            "anyone else. A pull request asks for that branch to be merged: the checks run on it, and the owners of what " +
            "it touches review it there, by commenting and approving. The unit of work is a branch and its pull request.",
        },
        {
          kind: "paragraph",
          text:
            "A designer who doesn't write code opens a pull request through an AI tool, or with an engineer who opens " +
            "it. Stakeholders don't open pull requests: they request features, and the product owner accepts each " +
            "feature once the product has built it.",
        },
        {
          kind: "paragraph",
          text:
            "The Figma library is built from the definitions and the Figma drawing code, so a change has to be made in them " +
            "to last: the next build follows them, not edits made only in the library.",
        },
      ],
    },
    {
      id: "path",
      heading: "The path one feature request takes",
      blocks: [
        {
          kind: "figure",
          svg: changePathSvg("path"),
          caption:
            "Feature request workflow: the path of one feature request, in a lane for each who acts: the product owner " +
            "and stakeholders, the design system's Design and Engineering, Foundry's checks, the release, and last the " +
            "product designers and engineers who build the product. Its steps are the ten below, in the same order; " +
            "Evaluate is one box across the product owner's lane and both design system lanes. Use what exists and " +
            "Local candidate go straight to Build the feature; Change the design system goes through the design " +
            "system's steps to Release first. All three end at Accept. Rework stays inside the same piece of work: back " +
            "to Write when a check fails or review asks for changes, back to Build the feature when the product owner " +
            "does. In a small organization the same people may sit in several of these lanes.",
          alt: CHANGE_PATH_ALT,
          minWidth: 1050,
        },
        { kind: "paragraph", text: "A feature request takes up to ten steps; the first two decide whether it needs a design system change:" },
        {
          kind: "steps",
          items: [
            "Feature request. A stakeholder, a product manager included, asks for a feature in a product's backlog.",
            "Evaluate. Design and Engineering look at what the feature needs and recommend one of three paths, and the product decides. Use what exists and Local candidate go straight to Build the feature; a local candidate is also logged to the design system backlog. Change the design system: the request goes on.",
            "Backlog. The change goes into the design system backlog, where Design and Engineering decide its order and how it's done. The product item stays open until the change is released, or until a workaround is chosen.",
            "Explore. Design works the change out in Figma, in a scratch file or a copy of the library, or against the components in Storybook: its tokens, variants, wording and accessibility. A change with no visible effect, such as a build fix, skips this step.",
            "Write. Design and Engineering write the change on a branch, each in the slices they own, with or without an AI tool: the specifications they agree, the component code with its stories and tests, and the Figma drawing code. One of them opens the pull request.",
            "Checks. Foundry's checks run on the pull request in CI. A check that fails sends the change back to Write.",
            "Review. People review what the checks can't judge, in three places: Storybook, as each component is written; the Figma library, when a person builds a batch of components into a test copy with the plugin, compared with Storybook; and Engineering's code review in the pull request. Changes asked for go back to Write.",
            "Release. The pull request is merged. Then, by hand, a person runs the plugin's Build library command in the library file, where its library checks run, checks the library and publishes it. The tag comes last, because it is the one step that can't be redone; the website, the package and the MCP server are released from it. Products upgrade when each chooses.",
            "Build the feature. The product's designers and engineers build it, with or without an AI tool: mockups from the released Figma library, and code from the release. That's the new release if the design system changed for the feature, or the one the product has if it used what exists or a local candidate.",
            "Accept. The product owner accepts the feature, or asks for changes, which go back to Build the feature. A product item that waited for a design system change closes here.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "What goes back, to Write or to Build the feature, is rework inside the same piece of work. A gap the feature " +
            "can't be accepted without stays in scope and is worked as rework, with no new issue in either backlog. A gap " +
            "that doesn't block it becomes a new issue wherever it's found, even in the middle of a change.",
        },
        {
          kind: "paragraph",
          text:
            "Neither Design nor Engineering retests the whole design system by hand. On every pull request, CI runs the " +
            "checks that the design system's own workflow lists. Copper's include:",
        },
        {
          kind: "list",
          items: [
            "`npm run contrast`: every text and background pair the token file lists, in both themes.",
            "`check:tokens`: every published token has a description.",
            "`check:parity`: each Angular component declares what its definition and contract give it.",
            "`check:css`: the components' CSS uses tokens, never a raw value.",
            "`check:a11y`: axe on every story, in both themes and both densities.",
            "`check:interactions`: every story's interaction test passes.",
            "`check:ai`: the files for AI tools still match their sources.",
            "`check:site`: axe on every website page, in both themes; every page fits a phone's width; every link between the pages leads somewhere.",
          ],
        },
        {
          kind: "paragraph",
          text:
            "People review what the checks can't judge. A change to a component definition is reviewed by Design and " +
            "Engineering together. An engineer's change inside a component needs no designer, unless it changes how the " +
            "component looks.",
        },
        {
          kind: "paragraph",
          text:
            "In Copper no one read the AI-written code, and the checks, then the reviews of the results, stood in for " +
            "that; a team would normally add Engineering's code review in the pull request.",
        },
        {
          kind: "note",
          label: "What catches a visual change today",
          text:
            "No check compares pictures of stories yet. A visual change is caught by the designer's test build in Figma " +
            "and by people looking at the stories, and in part by tests that measure, such as one that checks a table " +
            "row's column widths.",
        },
        {
          kind: "paragraph",
          text:
            "The Figma library is the one build a person runs. Figma plugins don't run in CI, so a person runs the " +
            "plugin's Build library command twice: in a Figma file they created, for the review, and at release in the " +
            "library file, which is then published. Its library checks run both times: they fail if a built component " +
            "doesn't match its definition.",
        },
        {
          kind: "paragraph",
          text:
            "Foundry is released by version. Each design system pins one version and moves to another when it chooses: " +
            "before 0.1.0, Copper moved through several versions while Sterling stayed on one. So the team that owns Foundry can change " +
            "it, in its own repository and the same way, without stopping the design systems built on it.",
        },
        {
          kind: "paragraph",
          text:
            "Rolling back is ordinary version control. A change that isn't merged never happened. A merged change is " +
            "reverted like any other commit. Releases are tagged, so a product can stay on the last good version until a " +
            "fix is released.",
        },
      ],
    },
    {
      id: "gaps",
      heading: "Gaps and new needs after delivery",
      blocks: [
        {
          kind: "paragraph",
          text:
            "In the overview above, the dashed line from the design system back to the feature requests is what comes " +
            "back after a release: a gap the product's users can see becomes a new issue in that product's backlog, and " +
            "if it needs a design system change, it is evaluated again like any feature request; a gap only inside the " +
            "design system, such as unclear guidance, a token inconsistency, an AI tool picking the wrong component, or a " +
            "defect the design system's own tests find, goes straight to the design system backlog.",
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
            { label: "Examples", url: pageUrl("examples"), note: "A designer's change, as it happened, and an engineer's, a hypothetical, each followed through this workflow." },
            { label: "How Copper is built", url: COPPER_HOW_BUILT_URL, note: "Copper's sources, its two builds, and the Fund row followed through its files." },
            { label: "Foundry's author guide", url: AUTHOR_GUIDE_URL, note: "Every command and check, and the config a design system writes." },
          ],
        },
      ],
    },
  ],
};
