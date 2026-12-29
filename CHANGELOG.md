# Changelog

All notable changes to Foundry are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.1] - 2026-12-29

### Added

- A page of its own for every drawing in an article, for phones. In a window under 900px wide or at most 500px high, a
  link under the drawing, "View full size", opens a page that holds only the drawing, from edge to edge, where the
  browser's own zoom works on it. Its size comes from the window alone. "Back to" and the article's title, or the
  browser's Back, returns to the same place, with focus on the link.
  - **Moving to 0.1.1 adds these pages without opting in**: one file for each drawing (`svg`) in the design system's
    articles, at `<the article's folder>/<section>-figure-<n>/index.html`; none for an image file. `site:pages` says how
    many (Tinplate 7, Foundry's own website 11), and stops if one would take another page's address. In a larger window
    the articles look as they did, except for the line above a wide drawing (below).
  - An article's drawing has an id now, `<section>-figure-<n>-drawing`, which must be free on the page.
- A line above a drawing with `minWidth`, "Scroll sideways to see the whole drawing.", shown only while its frame is too
  narrow for it, in a window of any size.
- `drawings` in the page list: the design system's own words for the link, that line and the link back, any of them in
  place of Foundry's.
- `site.icon`, opt-in: the site's icon on a browser's tab, an SVG file and optionally a PNG of 180 × 180. `site:pages` and
  `tokens:site` copy it to the site's root, and every page names it. Without it, no page names an icon. Foundry's own
  website has one now, an anvil.
- `check:site` opens each drawing's page at phone width and at a phone's held sideways and goes back; it checks the
  drawing's size, the line above a wide drawing at four widths and the pages' links, and runs axe on them in every color
  mode.

## [0.1.0] - 2026-12-22

### Added

- The package: `bin/foundry.mjs` (finds, validates and loads `foundry.config.json`, then runs a command), the config
  format (`config/schema.json`, `config/types.ts`, `config/load.mjs`), and the commands `check:config` and
  `typecheck`. Dependencies pinned to exact versions.
- The token pipeline (`tokens/`): `tokens:css`, `contrast`, `contrast:failures`, `check:tokens`, `diagrams`,
  `check:diagrams`, with the shared loader (`load.mjs`), the CSS generator (`css.mjs`) and the name rule for any
  prefix (`names.mjs`). Everything the CSS, the checks and the diagrams name comes from the config.
- The content formats (`format/`: components, contract, docs, guidelines, the AI export's content, the MCP profile)
  and the React mapping (`targets/react/mapping.ts`). `typecheck` also checks the design system's content modules.
- The AI export (`ai/`: `export:ai`, `check:ai`, llms.txt rendering), the DTCG writer (`tokens/dtcg.ts`), and the MCP
  server with its build (`mcp/`: `mcp:build`).
- The checks (`checks/`): `check:release-date`, `check:urls`, `check:decks`, and two new ones, `check:terms` (banned
  and restricted terms) and `check:paths` (local paths and user folders), which read every text file and the built
  site. Their lists come from an argument or an environment variable, never from the repository. `pdfjs-dist` (for
  `check:decks`) and its optional `@napi-rs/canvas` are pinned to exact versions.
- The website (`site/`, `docs/`, `lib/chrome.mjs`): the page shell, the page-module format and runner (`site:pages`),
  the shared renderers, the excerpt engine and `check:excerpts`, the site build (`site`), `site:serve`, `check:site`,
  the token reference (`tokens:site`, words from `site.tokenSite`), `docs:sync` and `check:docs-sync` over the design
  system's table, and the MCP exchange (`mcp/exchange.mjs`) a page can show. The setup-block and audience formats
  (`format/setup.ts`, `format/audiences.ts`). The MCP server package's dependencies are now Foundry's alone.
- The release tools (`release/`, `checks/replay-record.mjs`): `demo:kit`, `demo:extract`, `demo:transcript`,
  `figma:fingerprint` and `check:demo-session`, reading `release.demoKit`, `release.replay`, `mcp.serverName` and
  `figma.pages`.
- The React target (`targets/react/`): `check:parity` (with the parity rules, `parity.ts`), `check:css`,
  `check:examples`, `check:a11y`, `check:interactions`, `check:docs` and `package`, reading `targets.react` (the
  definitions, contract and coded table; the package's fields; the Storybook's folder, color collection, viewport,
  a11y rules, interactions tag and documentation registry; what the CSS and examples checks scan and allow). The
  target's own Vite, tsc and Storybook still run in its folder.
- The Figma plugin's machinery (`plugin/`): `runPlugin` (`main.ts`), `core/` (the variable builder over
  `tokens.collections`, text styles, in-place builders, node and documentation helpers, the screen grid, the link
  check, the run report) and `library/` ("Build library", documentation links, the library checks, icons, the
  read-only loader), reading `figma` and `tokens` from the config and everything else from the design system's entry.
  `check:plugin` (`plugin/check.mjs`): the plugin's committed manifest against `figma.plugin`, and the parts of the
  config the plugin reads at run time (pages, examples, pinned modes, aliases). The documentation and guidelines
  formats gain their helpers (`format/docs.ts`, `format/guidelines.ts`) and type parameters for a design system's
  section and pattern names.
- Type declarations (`.d.mts`) beside the `.mjs` modules TypeScript code imports (`ai/llms.mjs`, `config/load.mjs`,
  `site/shell.mjs`, `targets/react/target.mjs`, `tokens/load.mjs`, `tokens/names.mjs`), written by TypeScript from the
  modules (`lib/declarations.mjs`, `npm run declarations`). A design system's strict type-check no longer needs
  `maxNodeModuleJsDepth` to read them under `node_modules/`. `typecheck` fails if one is out of date
  (0.1.0-pre.2).
- `release.replay.content`: a module whose default export (`format/replay.ts`) gives the replay record's `about` and the
  prompt it links; each falls back to `release.replay`'s field of the same name, so either place gives the same record.
  `demo:extract` writes them from there, and `check:demo-session` now checks the record has them (it runs through tsx,
  to read the module) (0.1.0-pre.2).
- The author guide (`docs/author-guide.md`): making a design system with Foundry, with Tinplate for every example.
  It covers the folders a design system needs, `foundry.config.json` field by field, tokens, definitions and the
  contract, content modules, what each command reads and writes, the React target, the Figma plugin, the checks,
  releases, and designing a new component (0.1.0-pre.3).
- A CI workflow (`.github/workflows/tinplate.yml`): Tinplate's `run/runall.sh` on Ubuntu 24.04 with Node 20.20.2, on
  pushes to `main`, tags and pull requests, and with Foundry installed as a package on tags and manual runs. No
  secrets; the three actions are pinned by commit (0.1.0-pre.4).
- `runall.sh --expect <file>` checks every line of the results against the exit codes in `run/expected.tsv` (new) and
  exits 1 if one differs or is missing. `DIAGRAMS=check` keeps the committed diagrams and runs only `check:diagrams`,
  for a computer without the diagrams' font (0.1.0-pre.4).
- `roles` in `foundry.config.json`: the token each part of a generated page is styled with ("color/surface/panel";
  a text style as "typography/Body"). The page shell and the token reference style with them instead of Sterling's
  token names, and a page's own CSS can name one as `role(panel)`. A page that needs a role the config doesn't name
  stops and says which (0.1.0-pre.5).
- `targets.<target>.storybook.colorGlobal`: the Storybook global that sets the color mode, for `check:a11y` and the
  framed story's page (`site/render/frame.ts`); `theme` unless it says otherwise (0.1.0-pre.5).
- `site.fonts.license`: the font license copied into the site's `fonts/` beside the font files (0.1.0-pre.5).
- `commands` in `foundry.config.json`: how the design system runs a command its messages name, a Foundry command
  (`"export:ai": "npm run export:ai"`) or the target's Storybook build (`build-storybook`). Without an entry a message
  names a Foundry command as `foundry <command>`. `check:config` fails on a key that is neither (0.1.0-pre.5).
- `diagrams.stampCommand`: the command the stamp in each rendered diagram names, `foundry diagrams` unless it says
  otherwise (0.1.0-pre.5).
- An MCP framework test for a design system with no icons: the tools on Quill without its Icon entry, in their own
  process (`mcp/test/no-icons.ts`, `synthetic/profile-no-icons.ts`) (0.1.0-pre.5).
- `targets.<target>.storybook.docsTitle`: the title the components' Storybook Docs pages sit under. The documentation
  registry passes it, with `iconDocs`, to `storybookDocs` (`format/docs.ts`), which gives its `storybookDocsId`
  (0.1.0-pre.6).
- Optional `runPlugin` arguments for what the plugin machinery used to take from Sterling: `linkInstances` (which
  instances hold link text: by component set, or by layers), `icons.prefix` (the icon components' name prefix), and
  `definitions.file` and `docs.file` (named in the library checks' messages) (0.1.0-pre.6).
- `runPlugin` checks that every page the registry builds is in `figma.pages` before it builds anything, and stops
  with one line naming the page if one isn't (0.1.0-pre.6).
- `foundry tokens:dtcg [file]`: the token file in the DTCG format without a code target, by the same writer as the AI
  export's `tokens.dtcg.json` (the two files are byte for byte the same). `tokens.dtcg` in the config gives its file
  (`dist/tokens.dtcg.json` unless it says otherwise), the module of its words (`content`, a `DtcgContent`, which
  `typecheck` checks; else the AI export's content) and its extension key (else `ai.extensionKey`). The words' type is
  now its own interface, `DtcgContent` in `format/ai.ts`, and `AiContent`'s `dtcg` is one (0.1.0-pre.7).
- Text styles take a `textCase` (Figma's names: `UPPER`, `LOWER`, `TITLE`, or `ORIGINAL`): the CSS text class gets
  `text-transform`, the DTCG token `$extensions.textCase`, and the Figma text style its text case (its description
  says "uppercase"). An italic font style ("Italic", "Bold Italic") gives the CSS text class `font-style: italic`, with
  the weight from the rest of the name, and the DTCG token that weight and `$extensions.fontStyle: "italic"`; the
  Figma style has that font style, as before (0.1.0-pre.7).
- The documentation page scaffold (`plugin/library/docPage.ts`): `docPage` (the page's root frame, redrawn where the
  old one stood, with the pinned modes) and `docPageDone`, `docHeader`, `section`, `panel`; and `trackedFrame` with
  `markTemplate`, for a template's frame found again by its node ID, so duplicates are never touched (0.1.0-pre.7).
- The Foundations page (`plugin/library/pages/foundations.ts`, `buildFoundations`), built from the config's
  collections and text styles: color swatches per mode with their values and aliases, ramps, type specimens,
  dimension scales (each token drawn as its Figma scopes say), and moded alias collections with the design system's
  own sample (the `modeSample` hook). Its words come from the new Figma pages' content format (`format/figma.ts`,
  `FigmaContent`), which the plugin's entry passes in. Tinplate's plugin builds its Foundations page with it, so its
  `figma.pages` lists Foundations before Components and its stand-in page builder is gone (0.1.0-pre.7).
- `roles` gains the roles Foundry's Figma drawing uses: `accentSubtle`, `note`, `positiveBorder`, `criticalBorder`,
  `toneSubtle` and `toneStrong` (with `{tone}`), `radiusPill`, the spacing steps `space2xs` to `space2xl`,
  `pagePadding`, `barHeight`, and the text styles `textDisplay`, `textTitle`, `textHeading`, `textBodyStrong`,
  `textLink`, `textLabel` and `textCaption`. `runPlugin` takes the config's `roles` (optional; a page that needs a role
  the config doesn't name stops and says which) (0.1.0-pre.7).
- The other Figma documentation pages, each with its words in `FigmaContent` and hooks for the design system's own
  drawing (`plugin/library/pages/`): the Read me (`readme.ts`, `buildReadme`: links, definitions, steps and paragraphs
  with linked parts, on the documentation blocks); the Cover (`cover.ts`, `buildCover`: the name and tagline from
  `designSystem`, the version, a link and a credit at the sizes the words give, pinned modes, the file's thumbnail, and
  a `montage` hook); the Components page's scaffold (`components.ts`, `buildComponentsPage`: the frame and header in
  place, section titles and descriptions, and each component's usage note and details line from the documentation
  registry, with `sections` and `after` hooks); the Guidelines page's (`guidelines.ts`, `buildGuidelines`: section
  panels, do / don't pairs by index, "Related" rows and "Component usage" from the registry, with a `sections` hook);
  and the Patterns page's (`patterns.ts`, `buildPatterns`: pattern frames, numbered markers and notes from the
  guidelines format, with a `draw` hook per pattern). Tinplate's plugin builds a Read me with its own words, so its
  `figma.pages` lists it first (0.1.0-pre.7).
- `FigmaContent` gains `readme`, `cover`, `components`, `guidelines` and `patterns` (every part optional: a design system
  gives the pages it builds), and words that are functions of the design system's name, tagline and version (`Words`,
  `DocFacts`). The page scaffold gains `pageHeader`, `pageFooter`,
  `docFacts`, `words` and `shownUrl`, and `docPage` takes a width, a gap role, a layout and pinned modes of its own;
  `pinModes()` takes modes by token group. `roles` gains `space3xl` (the gap beside a pattern's composition)
  (0.1.0-pre.7).
- Storybook helpers (`targets/storybook/`): `storybookMain` (`main.mjs`: the shared addons and settings),
  `storybookPreview` (`preview.mjs`: the color and density toolbars from the config's collections, the shared
  parameters, and `applyModes`), `storybookManager` (`manager.mjs`: the sidebar and tab title), and the stories'
  shared parts (`stories.ts`: `docsText`, `argTypes`, `defaultArgs`, `stateProps`, `FORCED_STATES`, `variantGrid`).
  React's "All variants" table is `variantsTable` (`targets/react/stories.ts`), which takes React's `createElement`
  from the caller. `tokens/modes.mjs` holds the mode helpers a browser can load (`classModes` is new) (0.1.0-pre.8).
- `codeTarget(kind)` and `storybookTarget()` (`targets/target.mjs`) find a code target by its kind, and the target
  that has a Storybook; `reactTarget()` uses the first (0.1.0-pre.8).
- The opt-in density loop: with `targets.<target>.storybook.densityCollection` (and `densityGlobal`, `density` unless
  it says otherwise), `check:a11y` runs every story in every color mode × every density mode, confirms each density
  was applied, and adds `density` to each report entry. Without the field nothing changes (0.1.0-pre.8).
- `targets.<target>.storybook.docsTarget` and `docsUrl`: where documentation links point and the address constant
  they point into, for `check:docs` (0.1.0-pre.8).
- `typecheck` in Foundry's own checkout also checks every `.ts` file under `plugin/` with Figma's typings
  (`tsconfig.plugin.json`, the devDependency `@figma/plugin-typings`); an installed copy skips it with one line
  (0.1.0-pre.8).
- A second in-place Tinplate job in CI, on Node 24.22.2 and npm 11.19.1 (0.1.0-pre.8).
- The Angular target (`targets/angular/`): the mapping (`mapping.ts`: camelCase inputs, State as CSS, `disabled` with
  `booleanAttribute` and `stateInputs`, events as `output()` under their own names, an input with its `<x>Change`
  event as one `model()`, slots as `<ng-content>`, the selector `<prefix>-<kebab leaf>`); `check:parity` for Angular
  (`parity.ts`, `check-parity.ts`), which reads each component's declarations and template; `check:css` for Angular
  (`check-css.mjs`): `.css` files, inline `styles`, and templates' style attributes and bindings; `foundry
  angular:stub "<Figma name>"` (`stub.ts`), which writes a component's `.ts`, `.html`, `.css` and `.stories.ts`, typed
  from its definition and contract, and never overwrites a file; the story helpers (`stories.ts`): `ANGULAR_PREVIEW`
  (Storybook's Docs extractors off), `angularArgTypes` (an action for every event), `angularDefaultArgs`,
  `FORCED_STATES` (one level down, with `:focus-within`), `angularVariantGrid` and `variantsTemplate` (the "All
  variants" grid as an Angular template and its props). A coded-table entry may list `nativeInputs` (0.1.0-pre.8).
- The Angular target's tests (`targets/angular/test/`, `npm run test:angular`): every mapping rule, every parity rule,
  `check:css`, the story helpers and `angular:stub`, on Pewter, a made-up design system; and a CI step that runs them in
  both in-place jobs (0.1.0-pre.8).
- A contract's `host` (`format/contract.ts`): the native element a component must be (`"tr"`, `"table"`). In Angular
  the selector becomes an attribute on that element (`tr[cu-fund-row]`), so a row stays a row inside its table:
  `check:parity` wants that selector, `angular:stub` writes it with a template that starts with what the element may
  hold (a row's cell; a table's body, row and cell) and leaves the host's display alone, and `variantsTemplate` puts a
  row inside a table and a body in its "All variants" cell. React ignores the field; the contract rules check that it
  is an element name (0.1.0-pre.9).
- Component pages by category (`figma.componentPages`: `pages`, `previous`, `categories`, `layout`): a page per
  category, a component's category being its name's folder (or, for a name without one, its entry in `categories`).
  A component set or component found on another component page or on a `previous` page is moved, not recreated, so
  its key, id and every instance stay; a `previous` page is emptied of the scaffold's own frames and deleted only when
  nothing else is left on it. `check:plugin` plans the pages from the definitions and fails on a category without a
  page, a page without a component, a component page not in `figma.pages` or in `figma.redrawnPages`, and both
  `componentPages` and `componentsPage` set. Without the key nothing changes (0.1.0-pre.10).
- The annotated layout (`figma.componentPages.layout: "annotated"`): each section opens with a header card (category,
  status, "Built from" read from the built component, variants, summary, use and don't use, the guidance link once),
  then an examples row, then an annotation block (numbered markers whose lines stop above the example's top edge,
  notes, settings, accessibility, wording, and a do / don't pair; the lists 32 times their font size wide on every
  component, about 70 characters a line, and each pair note as wide as its example, from 280 px to the lists' width).
  The scaffold's `header`, `examples` and `annotations` draw them; the words come from `content.components` (`pages`,
  `statuses`, `header`, `examples`, `annotations`, `test`, all optional) (0.1.0-pre.10).
- `annotations` in the documentation registry (`ComponentDoc.annotations`, `format/docs.ts`): status, a summary of at
  most two sentences, the example, 3–6 markers (a layer path and a note), 2–3 settings (a property and a note), a do /
  don't pair, 1–3 accessibility and 1–3 wording lines, each note one line of at most 120 characters, and an optional
  `guideline` (where the header card's guidance link points; the entry's `docs` target by default). `check:docs`
  checks the shape and that each setting names a property of the component; the library checks walk every marker's
  path through the built example and name the step that fails (0.1.0-pre.10).
- A test page (`figma.testPage`): the last library page, never redrawn, holding the scaffold's `test` frames of
  instances; the library checks fail if a main component sits on it (0.1.0-pre.10).
- `figma.plugin.nameFile`: the build's first console line and its notification name the Figma file (0.1.0-pre.10).
- In `plugin/core/ensure.ts`: `relayoutVariants` (lays a component set's variants out again after a later change),
  `resetInstance` (`removeOverrides()`, for an example or preview instance before its properties are written; it
  writes the instance's own name again, since the reset gives it its main's name), and
  `mainOf` (`getMainComponentAsync()` on the instance itself). The pure parts (the page plan, the variant grid, the
  annotations' shape, the path walk, the marker lines, the header card) are in `plugin/core/plan.ts` (0.1.0-pre.10).
- `foundry test:plugin` (`plugin/test/`, `npm run test:plugin`): the plan's tests in Node, with no Figma and no design
  system, among them the variant grid against pre.9's on 200 generated grids; a CI step runs them in both in-place jobs,
  and `runall.sh` runs the command (0.1.0-pre.10).
- Web code syntax (`figma.codeSyntax: { "web": true }`): every published variable's Web code syntax becomes its CSS
  custom property (`var(--<prefix>-…)`, by `tokens:css`'s rule, `plugin/core/codeSyntax.ts`), written only where it
  differs; an unpublished variable's is removed. One console line counts what was written and names any that differed.
  A library check compares every variable's with its CSS name; `check:plugin` fails on a published collection with no
  CSS name. The plugin's entry passes the config's `css` to `runPlugin`. Without the key nothing is written and every
  line is as before (0.1.0-pre.10).
- Container widths in `check:css` (`css.containerQueries: { group, match }`): every length in an `@container`
  condition, in both code targets' stylesheets (Angular's inline `styles` too), must be the px value of a matching
  token, or the check names the file, the line, the condition and the container widths (`targets/css-rules.mjs`,
  `containerWidths`, `containerProblems`). The count line adds the queries only with the key; without it, container
  conditions aren't read, as before (0.1.0-pre.10).
- `stackedGrid(grid, heading)` (`targets/storybook/stories.ts`, re-exported by the React and Angular story modules): a
  variant grid's variants one per row under one heading, for an "All variants" story of a component too wide for a
  column per State. Opt-in by call; it gives the same rows as Copper's own helper on all 36 of Copper's components
  (0.1.0-pre.10).
- The author guide: every opt-in part of pre.10 and how a design system opts in (the config keys, the annotated
  layout, annotations, the test page, Web code syntax, container widths, the stacked grid, the new exports, async
  check rows); Figma's facts that a mock must follow (dynamic-page refuses synchronous reads; slot content has
  composite ids, plain through `children` in the build that places it; no `Intl`; no 0-tall frame; a variable-bound
  paint drawn in an instance at the variable's alpha), that moved components keep their ids and keys, and what
  `removeOverrides()` keeps and that it gives an instance its main's name; reading a build's console (Figma's own lines; a build judged by the plugin's own);
  testing hover through the style rules; and following every change to every page and instance in an expected list
  (0.1.0-pre.10).
- Opt-in layouts for the annotated component pages and the page list, each off without its key, so a design system
  that names none of them builds exactly as before (0.1.0-pre.11):
  - `figma.componentSections`: each component's documentation in its own top-level Figma section named after its leaf
    name, its set (and pre.10's examples row and annotation block) moved in, never recreated; the page frame holds
    "<Category> — Contents" (`components.contents.heading`), the intro and a contents line per component linked to its
    section (`plugin/library/pages/sections.ts`); the row's spacing from the roles (`space2xl`, `spaceXl`,
    `space3xl`);
  - `figma.guidanceColumn: "cards"`: the guidance column in four cards (Description, Definition, Usage guidance, In
    code; `components.cards`, the optional `card` role), from the registry's new optional `definition` and `code`
    fields (`DocDefinition`), falling back to `details` (`plugin/library/pages/cards.ts`); label and value pairs as
    two columns (`CARD_LABELS`); the Definition's sub-headings, its tables with a hairline above each row, and its
    properties without notes grouped by type (the words `components.cards.variants` and `propertyTypes`); `check:docs`
    checks each `definition`;
  - `figma.annotationLayout: "two-column"`: the annotation block's notes beside numbered circles and its right column at the
    example's center line, 448 to 720 px wide, key settings as two columns with rules; the registry's optional
    `sideMarkers` (0 to 6) down the example's side;
  - `figma.stackSetsWiderThan`: a set wider than this is laid out in one column;
  - `figma.variantLabels`: each set's columns and rows labelled outside it, in a "Variants/<name>" frame; crowded
    column labels alternate over two lines;
  - `figma.pageGroups`: page dividers and "❖ <LABEL>" label pages between groups of library pages;
  - `figma.guidance: "sections"`: guidance in each component's section; no "Component usage" on the Guidelines page,
    and links to a component's guidance open its section;
  - the cover helpers `placeScaled` and `callouts` for a montage hook, the callouts kept clear of the title block as far
    as its widest line reaches (`reachRight`), and the tagline's optional `wrap`, which sets it at `titleWidth`.

  Every number comes from a pure function in `plugin/core/plan.ts` (`sectionPlaces`, `contentsList`, `guidanceCards`,
  `definitionProblems`, `annotationColumns`, `markerNumbers`, `stackedColumnProp`, `variantLabels`,
  `columnLabelsCrowded`, `pageOrder`, `scaledPlacement`, `calloutPlaces`), tested in `plugin/test/pre11.test.ts`; each layout has a library check
  (`plugin/library/pre11Checks.ts`) whose pure core is tested with the cases that must fail, and `check:plugin` checks
  the keys together (`pre11ConfigProblems`) and fails, one line for each, on a role a switched-on layout draws with
  that `roles` doesn't define (`layoutRoleProblems`; `LAYOUT_ROLES`, which a test keeps in step with the layouts'
  code). The author guide documents them.
- Article pages (0.1.0-pre.12): `ArticlePage` (`format/article.ts`), a page of explanation written as data: a title, a
  lead, an optional contents list and sections of blocks (paragraph, list, steps, note, link list, excerpt, figure).
  `articleHtml` and `ARTICLE_CSS` (`site/render/article.ts`) draw it in the page shell, styled by `roles`. A figure is
  an image or a drawing whose shapes use the figure classes (`ink`, `muted`, `line`, `panel`, `accent`,
  `accent-subtle`) instead of colors, so it takes any site's theme; `articleProblems` and `drawingProblems` list what
  breaks the format, and the renderer stops on the first. Used only by a page that calls it. Tinplate has one, "How
  it's built", with a small drawing.
- The family strip (0.1.0-pre.12): `site.family` (the sites in order, each a label and the name of an address constant;
  this site; an optional "Built with" link). The shell draws a slim strip above every page's header, the token
  reference's and a framed page's too, with this site marked by `aria-current`; one line at phone width. `setAddresses`
  hands the shell the addresses module (`site:pages` and `tokens:site` call it). `check:urls` reads the constants;
  `check:site` checks each page's strip, in order, marked, and on one line at phone width. Without the key, no strip.
  Tinplate opts in, to `example.com` addresses.
- `npm run test:site` (`site/test/`): the article format, the strip and the diagram CSS, against Tinplate's config; CI's
  in-place jobs run it (0.1.0-pre.12).
- The author guide: "The website" (article pages, the family strip, a token reference without other pages, a website
  for an Angular design system), the renderers' roles, and a warning not to reset an instance that holds content in a
  nested instance's slot, which failed in some long-lived Figma files (0.1.0-pre.12).
- The AI export's Angular block (0.1.0-pre.12): with `ai.codeTargets` naming an Angular target, each entry of
  `components.json` gets an `angular` block (`angularBlock`, `targets/angular/mapping.ts`): the class, selector and host,
  package, import line and source; inputs, models, outputs and content slots, each with the Figma property it stands
  for (or the contract's note); how each Figma State value is expressed; the Figma-only properties. `check:ai` checks
  that each source exports its class and the target's index exports it. Every target `ai.codeTargets` lists gets its
  block, under its kind; React's block is unchanged. An export with icons and an Angular target stops with one line:
  the shared Icon entry is React's. `npm run test:angular` tests the block and runs `export:ai` and `check:ai` on its
  made-up design system.
- An Angular package (0.1.0-pre.12): `package` builds the first target that has a `package`, by its kind. An Angular
  target's (`targets/angular/package.mjs`, the config's Angular form: `ngPackage`, `styles`, and optional `tsconfig`,
  `prepare`, `fonts`, `peerDependencies`) runs the target's own ng-packagr (a devDependency of its folder; Foundry has
  none), joins the stylesheets into `styles.css`, copies the fonts beside `fonts.css`, writes `package.json` and packs
  `<name>-<version>.tgz`. It stops with one line when the ng-package.json's `dest` isn't the package's `out`, or
  ng-packagr isn't installed. `npm run test:angular` tests it with a stand-in for ng-packagr.
- `check:examples` for an Angular target (0.1.0-pre.13): it runs the check of the first target with `examples`, by its
  kind (`targets/check-examples.ts`); React's is unchanged. An Angular example (`targets/angular/examples.ts`,
  `check-examples.ts`; its `.ts`, `.html` and `.css` files, not its stories) imports only what `allowImports` lists and
  its own files, as React's rule, with its `templateUrl` and `styleUrl(s)` inside it; in its templates a name with the
  code prefix must be a component's selector (from the coded table and the contract's `host`), and any other (a class,
  text) is a component's own class name unless `allowClassPrefixes` allows it; its stylesheets may place a component by
  its selector, and token custom properties never match. It stops with one line without a coded table.
- The demo kit's own files (0.1.0-pre.13): `release.demoKit.files` (`{ from, to }`, a file or a folder copied whole)
  beside the data and the design, which become optional (`image` needs `imageAs`: the config validator reads
  `dependentRequired`). The local settings may add `files` from outside the repository and an `out` outside it; a kit
  with such files is always built outside, and a kit outside carries `.foundry-demo-kit`, so a later build deletes only
  a folder it made.
- `site.storybook.scan` (0.1.0-pre.13): `check:terms` and `check:paths` also read the built Storybook (its `.html`,
  `.txt`, `.json`, `.css`, `.js`, `.mjs` and `.map` files), where a bundler can write the build folder's path, and say
  so in their summary. There a module named for its path is a user folder too; what only looks like a path in its code
  (after a backslash, the browsers' fake path, a string's escape) isn't; and a term counts only as a whole word.
  Without the key, or `false`, it isn't read.
- `npm run test:release` (`release/test/`, 0.1.0-pre.13): `demo:kit` and `demo:extract`, each in a made-up design
  system written to a temporary folder (`release/test/temp-ds.ts`); CI's in-place jobs run it.
- Kinds of box in article drawings (0.1.0-pre.13): `roles.kind1` … `kind99`, each a color token of the design
  system's own, drawn by the figure classes `kindN-outline` (an outline; on a `panel` box, the panel's fill with the
  kind's edge) and `kindN-fill` (a solid mark: a key's swatch). `drawingProblems` accepts them and refuses a `<text>`
  in one; `articleProblems` refuses a kind the config doesn't name. Whenever a page draws a kind, the renderer checks
  every kind the config names at 3:1 or more against `surface` and `panel` in every color mode, and stops the page's
  build on one that isn't, or that is translucent, with one line (`site/render/kinds.ts`).
- More opt-in parts of article pages (0.1.0-pre.13), each used only by a page that asks for it; such a page passes
  `articleCss(page)`, `ARTICLE_CSS` and the rules for the parts it uses, and a page that uses none renders as before:
  - a drawing whose boxes are links (`links` on a figure: a `<rect>`'s id, a target, a label, an optional heading to
    underline): a link laid over each box, named for screen readers, the accent color on hover and the shell's focus
    outline; an excerpt's `id` is its anchor; with `ARTICLE_SCRIPT` as the page's script, a box that goes to an excerpt
    opens it in a dialog (focus on Close and back; Escape or a click outside closes it);
  - a wide drawing that scrolls sideways in its own frame (`minWidth`), a focusable region named by its caption: for
    wide, short drawings;
  - two pictures side by side, or a picture and a text (a `pair` block), one under the other on a phone;
  - the contents list closed under one line (`collapseContents`), a native `details`.
  `check:site` works each by keyboard in every color mode: the contents line opens and Tab reaches its first link; each
  box's link sits within 1.5px of its box, and Enter opens its excerpt in the dialog (or goes to its anchor), Escape
  puts it back; at phone width a wide drawing's frame scrolls inside itself, has `tabindex="0"` and scrolls by an arrow
  key. Tinplate has a Figures page that uses each.
- How it's built's build diagrams (0.1.0-pre.13), opt-in with `site.buildDiagrams` (`site/build-diagrams.ts`, drawn by
  `site/render/build-diagrams.ts`): Build 1 in detail (the specifications, who writes what, the builds in the order of
  Foundry's overview, each outlined by who runs it and naming the line that runs it, when CI runs them again, the run of
  the library command in Figma, the reviews, merge and release) and Build 2 in detail (the release, what the product's
  people bring, the build of a screen, its review, the screen accepted or still to come), as article figures with their
  text alternatives and captions, every name from the config: the design system's, its target's package, its MCP
  server's, the library command, each build's line (`commands`, with `build-storybook` and a new key, `build-plugin`),
  the CI workflow's triggers and steps (`site.buildDiagrams.ci`), whether anything is released (the
  changelog), and the sample product (`designSystem.sampleProduct`, new: its name and whether it's done or coming, or
  absent). The five marks are kinds of the config's (`site.buildDiagrams.kinds`). Every command, file and package they
  show is checked when the page builds: a script that isn't in its folder's `package.json`, a Foundry build whose
  script doesn't run that Foundry command, or a folder that isn't there stops the build with the name. Tinplate's How
  it's built page shows its own.
- A framed story that changes color mode in place (0.1.0-pre.14), opt-in: `FRAME_THEME_JS(src, modes, { inPlace })`
  sends a story that is drawn the mode as Storybook's own toolbar does, instead of opening it again, so what a reader did
  in it stays. `check:site` works the color switch on such a page and fails if the story is opened again or doesn't show
  the mode. Without the option the script is as before. Tinplate's new Framed story page uses it, with a stand-in for
  the story.
- `site.fillColumn` (0.1.0-pre.14), opt-in: text fills its column on every page (the lead, paragraphs, lists, notes and
  captions), as tables and drawings do. Without it, text stops at 72 characters and every page is as before. The author
  guide says when text should be narrower, and not to cap or center a drawing.
- Two more opt-in parts of article pages (0.1.0-pre.14), each used only by a page that asks for it:
  - two sections side by side (`beside` on the second), one under the other in a window narrower than 900px
    (`STACK_WIDTH`); both stay sections, each a region with its heading's name;
  - part of a section closed under one line (a `closed` block: text and excerpts), a native `details` that opens and
    closes on its own. With `ARTICLE_SCRIPT`, a drawing's box opens an excerpt inside it in the pop-up and leaves the block
    as it was; without JavaScript, the box's link opens the block at the excerpt.
  `check:site` checks each: the closed block's line by keyboard, every box whose excerpt is inside one, with the block
  closed, open, and as a plain link; the pairs beside each other at 1280 and under each other at phone width, and their
  regions. Its accessibility runs as without JavaScript open every closed block. Tinplate sets `fillColumn`, and its
  Figures page uses both.
- A site without a token reference (after 0.1.0-pre.14): without `site.tokenSite`, `site` writes the pages, the fonts they
  load with their license (`site/fonts.mjs`, which `tokens:site` uses too) and the copied folders, and no token reference;
  it used to stop. `tokens:site` by itself says in one line that there is none to write. With `site.tokenSite` both are as
  before. `npm run test:site` tests it in a made-up design system.
- Foundry's own website (`website/`, after 0.1.0-pre.14): six pages that say what Foundry does and why, built by Foundry's
  own commands. It isn't in the package. Its typeface, Inter 3.19.3 (`inter-ui`), is a development dependency. A CI job
  builds it and runs `check:site` on it. A second workflow (`.github/workflows/pages.yml`) builds, checks and scans it too,
  and publishes it to GitHub Pages only from a run started by hand on a release tag; pushing a tag never publishes it.
- A link-preview picture for the website's home page (`website/images/preview.png`, 1200 × 630): Foundry's name and
  tagline beside the family drawing. The tagline is now "Design systems from one set of definitions", and the
  package's description says the same (after 0.1.0-pre.14).

### Changed

- The README is rewritten: what Foundry is and isn't, who it's for, what it builds from a design system's
  definitions, its limits today, how to install it, a quick start with Tinplate, and the commands by area. Its
  reference sections moved into the author guide. `LICENSE-docs.md` now covers the author guide (0.1.0-pre.3).
- The README's limits say what CI covers, and its quick start runs `runall.sh` with `--expect` (0.1.0-pre.4).
- `runall.sh` names each command's log with the id's colons as hyphens (`logs/check-a11y.txt` for `check:a11y`),
  since a CI artifact can't hold a file name with a colon. The ids in `results.tsv` and `expected.tsv` are unchanged
  (0.1.0-pre.4).
- Text styles are optional: without `tokens.typography`, the token CSS has no font family and no text style classes,
  `check:tokens` checks no text style names, and the DTCG file has no typography group.
- Icons and the code target's Storybook are optional in the AI export and its checks: the shared Icon entry links a
  Storybook Docs page only when the target names one (`storybook.iconDocs`); `check:ai` checks that entry only when
  there are icons, with the target's `iconDocs` in place of a fixed page, and reads the built Storybook only when the
  target has one; `check:docs` adds the icons' page only when there is one.
- A command whose optional section of `foundry.config.json` is missing says which in one line and exits 1, instead
  of stopping with a TypeError: `diagrams` and `check:diagrams` (`diagrams`), `check:demo-session` and `demo:extract`
  (`release.replay`), `demo:kit` (`release.demoKit`), `check:a11y`, `check:interactions` and `check:docs`
  (`targets.react.storybook`). `check:site` asks for the built Storybook's index only when the site has a Storybook
  (`site.storybook`).
- Fewer of Sterling's assumptions in the checks and the package (0.1.0-pre.2):
  - `typecheck` checks each content module's default export against its format, whether or not the module declares
    its type (an untyped module used to pass whatever it held).
  - The MCP server's package block (`index.json`'s `package`) is the design system's own: the server and the profile's
    instructions need only its `name`. The fixture's `package.install` is optional, and is either the line itself or
    an address function with an optional `prefix` (`"npm install "` unless it says otherwise).
  - `check:urls`: each of the five kinds of address is optional (one the config doesn't name isn't looked for, and the
    summary says so), so are `addresses.pages` and `maintainerDocs`; the repository's address may end in a slash; the
    view-only file's id is the path segment after `/design/`, `/file/` or `/proto/`; a missing address constant, a
    view-only address with no file id, or raw files outside the repository's path stop it with one line.
  - `check:urls`, `check:terms` and `check:paths` say in one line that the design system isn't a Git working tree,
    instead of stopping with Git's own error.
  - `check:terms` and `check:paths` take `--banned`, `--restricted`, `--allowed-folders` and `--user-name` when the
    config names no argument for a list.
  - The package's web fonts (`package.fonts`) are optional: without them it has no `fonts.css`, no `fonts/` and no
    `"./fonts.css"` export.
  - The AI export takes the package name from the target's own `package.json` when the target names no package, and
    the release date from `CHANGELOG.md` with the placeholder `RELEASE-DATE` when `release` names neither; a missing
    changelog or package name stops it with one line. `check:release-date` reads the same placeholder default.
  - `check:site` reads the built Storybook at `site.storybook.path` and the AI export from the site's copy of `ai.out`
    (else `ai.out` itself), instead of the fixed `storybook/` and `ai/`.
  - `check:excerpts` prints one line when no page has excerpts.
- The token reference (`tokens:site`) builds its sections from the config's collections (their type, shape, modes,
  aliases and Figma scopes) instead of Sterling's group names, and takes every section's menu label, heading and
  paragraph from `site.tokenSite`: `sections` is now a list of sections with their words. It works on Tinplate
  (0.1.0-pre.5).
- The page shell's footer words (the repository link's label and the lines after the links) come from the page list
  (`site.pages`: `footer`); the token reference reads the same list. The footer leaves out the link to the releases
  when a page gives no address for it (the token reference's comes from the export's `links.releases`) (0.1.0-pre.5).
- The color switch sets the attribute `css` gives the color collection's modes (Tinplate's `data-mode`) instead of
  `data-theme`. `check:site`, `check:a11y` and the framed story's page read that attribute and its values, and
  emulate each mode's color scheme from its media query (0.1.0-pre.5).
- `site.fonts.from` is the folder that holds the font files (it was the package folder above a fixed subfolder), and
  `site.fonts` is optional (0.1.0-pre.5).
- `tsEntry` (excerpts) also matches an entry with an unquoted key (`Button: {`) (0.1.0-pre.5).
- Tinplate's `run/expected.tsv`: `tokens:site`, `site` and `check:site` now exit 0. The README's quick start and
  limits say so (0.1.0-pre.5).
- Icons are optional in the AI export's content, the export, `check:ai` and the MCP server: a design system with no
  icons leaves out `sources.icons`, `sources.iconDoc` and `icon`, and its profile `categories.last`,
  `messages.iconCount` and `messages.iconSnippet`; its export then has no Icon entry, and its server no icons' category
  and no icon in any reply. Tinplate's export loses its empty Icon entry and its MCP fixture the "Icon" category
  (0.1.0-pre.5).
- Messages that say what to run name the command as `commands` gives it, else `foundry <command>` (`storybook build`
  for the target's Storybook build), instead of Sterling's npm scripts: `check:ai`, `check:diagrams`,
  `check:docs-sync`, `check:css`, `check:a11y`, `check:interactions`, `check:docs`, `check:site`, `site:serve` and the
  MCP exchange (0.1.0-pre.5).
- The stamp in each rendered diagram names `diagrams.stampCommand` ("by foundry diagrams" by default; it was always
  "by npm run diagrams"), and Tinplate's two diagrams are stamped that way (0.1.0-pre.5).
- The temporary folders `diagrams` and the Chrome checks make start with the design system's code prefix
  (`tokens.prefix`) instead of `stl` (0.1.0-pre.5).
- `check:parity` names the contract's fields in its messages (`stateInputs`, `members`) instead of the coded
  component's (`stateProps`, `codeOnly`) (0.1.0-pre.5).
- The fingerprint code's header (`release/figma-fingerprint.js`) says "a design system's Figma file", and
  `figma:fingerprint` writes the design system's name into it; it is a comment, so no fingerprint changes
  (0.1.0-pre.5).
- `storybookDocsId` and `storybookDocsUrlAt` are gone from `format/docs.ts`: `storybookDocs(docsTitle, iconDocs)`
  gives both, with the title and the icons' shared page from the target's Storybook settings instead of a fixed
  `Components/` title and `Icon/` folder (0.1.0-pre.6).
- Fewer of Sterling's names in the plugin machinery (0.1.0-pre.6):
  - `color()`, `space()`, `density()` and `size()`, the stroke scale and `widthOf` find their collection by token
    group (`tokens.collections`) instead of by Sterling's collection names.
  - Link text in instances follows `linkInstances` instead of a fixed link component and bulk action bar; icon
    components take `icons.prefix` instead of a fixed `Icon/`.
  - Messages name the config's token file (`tokens.file`) and the files `definitions.file` and `docs.file` give,
    instead of `tokens.json`, `tokens/tokens.json`, `definitions/components.ts` and `docRegistry.ts`. An alias that
    resolves to nothing is reported as an unknown alias, not an unknown primitive.
  - A text style's description names the token file from `tokens.file`; for a file named `tokens.json` it reads as
    before.
- Foundry's drawing in the plugin uses the config's `roles` instead of Sterling's token and text style names
  (`plugin/core/roles.ts`: `roleVar`, `roleStyle`): the documentation blocks (`plugin/core/docBlocks.ts`), a component
  set's frame and the focus ring (`plugin/core/ensure.ts`), the icon grid, and `text()`'s default color. `text()` and
  `ensureText()` also take a variable as the color, `para()`'s style and color default to the `textBody` and
  `textMuted` roles, and `text()` with the style `""` (a design system without text styles) uses Figma's default font
  without a warning (0.1.0-pre.7).
- The stroke scale binds a stroke weight to the `stroke/*` variable whose value it equals (a 1.5px `stroke/control`
  too), instead of reading the width from a name `stroke/<integer>` (0.1.0-pre.7).
- "Build library" works without `figma.componentsPage` (a design system with no components yet): there are no
  documentation links to apply, and the library checks cover the variables (0.1.0-pre.7).
- `examples/` is no longer in the package: `files` in `package.json` lists what is. Tinplate is read and run from a
  clone of the repository (0.1.0-pre.8).
- `check:a11y`, `check:interactions` and `check:docs` moved to `targets/storybook/` and read the target that has a
  Storybook, instead of `targets.react` (0.1.0-pre.8).
- `check:docs` reads where documentation links point from `storybook.docsTarget`, else the registry's `DOCS_TARGET`,
  and the address from the constant `storybook.docsUrl` names, else the registry's `STORYBOOK_URL`; when both give
  where the links point, they must agree (0.1.0-pre.8).
- `check:interactions` prints one line and exits 0 when no story has the interactions tag (it used to fail). Tinplate's
  `run/expected.tsv` says so (0.1.0-pre.8).
- `check:tokens` fails on a raw value in a collection with `aliasesRequired`, with one line naming the token (only
  `tokens:dtcg` used to catch it). Its passing summary is unchanged (0.1.0-pre.8).
- `runall.sh --package` pins only the scratch copy's non-dev entries to Foundry's lockfile (0.1.0-pre.8).
- `check:parity` and `check:css` run the check of the design system's code target by its kind (`targets/check-parity.ts`,
  `targets/check-css.mjs`): React's as before, or Angular's. The stylesheet rules are shared (`targets/css-rules.mjs`);
  React's results are unchanged (0.1.0-pre.8).
- The shared story helpers read `def.variants["State"]` with brackets, so a design system's stories compile them with
  `noPropertyAccessFromIndexSignature` (Angular's strict settings) (0.1.0-pre.8).
- `check:plugin` fails, with one line, when the documentation links point into the Figma file (`docsTarget` "figma",
  or the registry's `DOCS_TARGET` where the config has none) and the manifest doesn't set `enablePrivatePluginApi`:
  without it Figma gives the plugin no file key, so the links can't be made. It runs through tsx, to read a
  TypeScript registry; its summary line is unchanged (0.1.0-pre.9).
- `check:interactions` runs every story with the window's focus emulated, so blur, focusout and change fire when the
  focus moves, as in a focused browser (a headless page has no window focus, and they never fired). A field that
  formats its value on blur can now be tested by leaving it (0.1.0-pre.9).
- The author guide: a Composites section (nesting in plugin specs, exposed instances, what a component property can
  and can't reference, slots, the contract's `host` in Angular, and what a mock of Figma's plugin API can't show);
  documentation links show in Dev Mode, and links into the Figma file need `enablePrivatePluginApi`; the contract's
  `host`, `check:plugin`'s flag rule and `check:interactions`' focus emulation where each is described (0.1.0-pre.9).
- `angular:stub`'s Default story renders a component whose host needs elements around it (a row, a row group, a cell,
  a list item) inside them, as "All variants" does, never as a bare `<tr>` in Storybook's root: `render` with
  `hostTemplate` (`targets/angular/stories.ts`, new), which gives one element in what its host needs and which
  `variantsTemplate` now uses for its cells. Without a host, or with a table, the stub's files are byte for byte as
  before (0.1.0-pre.9).
- A property name that doesn't convert to a code name (a period, a hyphen, a first word that starts with a digit:
  "Sell amount read-only" would be `sellAmountRead-only`) fails first, with one line naming the property, in
  `check:parity` (both targets; it then stops), `export:ai` and `angular:stub` (`codeNameProblems`,
  `targets/react/parity.ts`). In a React target it used to pass `check:parity` unnoticed. Variant properties count,
  except State; slots, and properties the contract marks `notInCode` (they have no code name), are exempt. Valid names
  give the same output as before (0.1.0-pre.9).
- The author guide: code run through Figma's MCP server has `figma.skipInvisibleInstanceChildren` on, so hidden layers
  inside instances can't be read until the call turns it off; `figma:fingerprint`'s rows leave them out (0.1.0-pre.9).
- The library checks are async: a component's check rows may return a promise (`ComponentCheck.problems`), so a row
  can read an instance's main component with `getMainComponentAsync()` on the node itself, and drawing problems the
  build noted (an unknown status, a long summary) start the failures. Their console line adds a clause only when
  `figma.testPage` or the annotated layout is set (0.1.0-pre.10).
- A component set's variants are laid out by `variantLayout` (`plugin/core/plan.ts`, the same arithmetic) and a
  variant is moved or resized only where its values differ, so a rebuild with nothing new writes nothing
  (0.1.0-pre.10).
- The link check counts an instance kept on a different page as moved, and says so only when there is one; documentation
  links are applied on every component page (0.1.0-pre.10).
- The variant grid's test of an account group's re-layout uses the heights Figma recorded for Copper's first build and
  rebuild (rows 80 apart before the slots, then at 16, 96, 176, 422, 668, 748, 828 and 1074), and a dialog's (rows
  152 apart, then at 16, 204 and 392) joins it (0.1.0-pre.10).
- Tinplate opts in to Web code syntax and container widths: one container token (`space/container/480`, scoped to
  widths and heights in Figma) and one container query in its Button's CSS (0.1.0-pre.10).
- `variantLayout` is drawn from `variantGrid`, which also gives the grid's columns, rows and their starts (the variant
  labels read them); its positions and sizes are unchanged (0.1.0-pre.11).
- Tinplate opts in to every pre.11 layout it can show: component sections, cards (Button with a `definition` and `code`,
  Badge falling back to `details`), the two-column annotation block with one side marker, stacking at 1440, variant labels,
  page groups (a "❖ COMPONENTS" label page) and guidance in sections. Its own check row finds Button's examples row
  in the section. It has no cover and no Guidelines page, so the cover helpers and the Guidelines part aren't shown
  (0.1.0-pre.11).
- The page renderers in `site/render/` (setup blocks, the audience matrix, excerpts, the step-through, the replay,
  diagrams) style with `roles` instead of Sterling's token names: 39 values. Three roles are new and optional,
  `textDisabled`, `surfaceDisabled` (a step-through's disabled buttons) and `hairline` (the 1px box of text shown only
  to screen readers); a design system whose pages use those renderers names them, or the page stops with one line
  naming the role. For a design system that maps the roles to the tokens the renderers named before, every page is
  byte for byte the same (0.1.0-pre.12).
- The diagram renderer's CSS (`DIAGRAM_CSS`, now from `diagramCss`) comes from the site's color modes (`colorModesOf`)
  instead of a fixed `data-theme` light and dark: the same bytes for two modes whose second has a media query, and
  attribute rules only for modes without one, the root mode the default (0.1.0-pre.12).
- The token reference without a page list: with no `site.pages`, its footer comes from the token reference's own words
  (`TokenSiteCopy.footer`), and `site` skips `site:pages`; with no AI export (`ai`), the footer's repository link comes
  from `addresses.repository`. Its `lead` is also given the site's color modes as a list (`modes`), as well as the
  first two as `light` and `dark` (0.1.0-pre.12).
- `check:site` chooses a color mode that no media query selects with its button in the color switch, as a reader does,
  when emulating the reader's color scheme doesn't reach it; modes with a media query are checked as before. It also
  fails when the switch's pressed button (`aria-pressed`) isn't the mode on screen, in any mode (0.1.0-pre.12).
- The color switch offers "System" only when some color mode has a media query; without one it shows just the modes
  and starts on the default (the mode on `:root`), pressed. Sites with a media-query mode are unchanged
  (0.1.0-pre.12).
- `resetInstance`'s comment says what a reset keeps: the content of the instance's own slots, not its copy of a nested
  instance's slot content (0.1.0-pre.12).
- README, "Limits today": the website no longer assumes Sterling's token names, its light and dark, or a page list
  (0.1.0-pre.12).
- The MCP server names the code block by `mcp.codeBlock` everywhere: `list_components`' summaries and the icons'
  summary give the component's name in code under that key, a requested icon's snippet too, and `search` reads an
  Angular block's inputs, models, outputs and slots as it reads React's props. With `"react"`, every reply is as before
  (0.1.0-pre.12).
- `package`'s config takes React's form or the Angular form; a config that matches none of a field's allowed forms
  now names what the closest form lacks, after "matches none of the allowed forms" (0.1.0-pre.12).
- README and the author guide: Angular gets a package and an AI block; `ai.codeTargets`, `mcp.codeBlock` and the two
  package forms (0.1.0-pre.12).
- The MCP server's dependencies (0.1.0-pre.13): `@modelcontextprotocol/sdk` 1.32.2 and `ws` 8.23.3, and, within their
  ranges, `cross-spawn` 7.1.2, `body-parser` 2.4.0, `hono` 4.13.27, `@hono/node-server` 2.1.13, `fast-uri` 3.1.9 and
  `qs` 6.17.2: `npm audit` finds nothing in Foundry's dependencies.
- `demo:extract` keeps the code block of a component's answer that `mcp.codeBlock` names, `react` without it
  (0.1.0-pre.13).
- The page shell gives `code` and `pre` the full text color, so code inside muted text keeps its contrast on its fill
  (0.1.0-pre.13).
- Tinplate names two more kinds (`theme/bad`, `theme/ink`), its How it's built page shows its build diagrams, and its
  `commands` names its plugin's bundle (`build-plugin`) (0.1.0-pre.13).
- README, "Limits today": `check:examples` reads an Angular target's examples too; its quick start counts 49 lines in
  `results.tsv`, six of them exit 1 on purpose (0.1.0-pre.13).
- The author guide, for 0.1.0-pre.13: the Angular target's `check:examples`; the demo kit's files and local settings;
  the replay's code block; `site:serve`'s `.jpg`; the Storybook scan; the kinds; the article pages' opt-in parts and
  their `check:site` steps; the build diagrams; `designSystem.sampleProduct`, `site.buildDiagrams` and `commands`'
  `build-plugin`; `test:site` and `test:release`.
- Build 1's drawing and its text alternative (0.1.0-pre.14): the line between the two reviews says what is compared ("the
  reviewers compare how they look"); the library command is run in a test copy of the Figma file; the release band says
  what a person does in Figma and what is released from `main`, in the people's outline; the key says who does each step
  ("Written, reviewed or released by people", "Run automatically by CI"), with no CI entry without a CI band; and the CI
  band names what CI checks against the specifications, read from the checks the workflow runs (`check:parity`,
  `check:docs`, `check:ai`, `mcp:test`). Tinplate has a CI workflow for its drawing to read.
- `check:css`: in an example (the target's `examples.folder`), a custom property of its own, named without the code
  prefix, counts as defined in the file that defines it; its value is checked like any other. For components, and for
  names with the prefix, nothing changes. Tinplate's example has one (0.1.0-pre.14).
- Tinplate has a replay record (`release.replay`), written from its made-up transcript, so its run covers `demo:extract`
  and `check:demo-session`: both now exit 0 in `run/expected.tsv` (0.1.0-pre.14).
- The author guide, for 0.1.0-pre.14: `site.fillColumn` and the page widths, two sections side by side, the closed block,
  and their `check:site` steps.
- A navigation of one group no longer shows the group's name in the page header, where it stood beside the brand and read
  as a second name: only its pages are shown, and the name still names their list for screen readers. `check:site` checks
  it. A navigation of two groups or more is as before. Tinplate has one group, so its pages show the change (after
  0.1.0-pre.14).
- README: the three design systems built with Foundry so far, React or Angular throughout, `tokens:dtcg` and `test:plugin`
  in the commands, and several limits and counts corrected against the code (after 0.1.0-pre.14).
- Build 1's drawing, its text alternative and the author guide say the other builds are released from the tag, not from
  what's on `main` (after 0.1.0-pre.14).
- README, "Limits today", as the website's Roadmap says: no start command, no plugin build of Foundry's own, the Figma
  library built by a person, no Figma Code Connect files, nothing that checks a product's own screens, and features for
  team use on the backlog (after 0.1.0-pre.14).
- Tinplate's React folder uses Vite 8.4.4: 8.3.4's development server had a published advisory. `npm audit` now finds
  nothing in any of Foundry's three lockfiles (after 0.1.0-pre.14).

### Deprecated

- `checks.terms.paths.allowedIn` is no longer read: `check:paths`' own rules already allowed every path those files
  held. The schema still accepts it so a config that has it loads, and `check:config` notes it; remove it from the
  config (0.1.0-pre.2).

### Removed

- `checks.terms.paths.allowedIn` (deprecated in 0.1.0-pre.2) is gone from the schema and the types: a config that still
  has it fails `check:config` (0.1.0-pre.5).

### Fixed

- Foundry works when it's installed as a package, under the design system's `node_modules/`, as well as at a
  repository's root (found after `v0.1.0-pre`):
  - `mcp:build` lists only real dependencies as packages in `dist/build.json`: Foundry's own files are no longer
    counted as a package when they sit under `node_modules/`, and a package is the last `node_modules/` folder in a
    path, wherever npm put it.
  - `typecheck` and `mcp:typecheck` find `@types/node` where it actually resolves from, in Foundry's own
    `node_modules/` or the installer's, when npm hoists it; and they read Foundry's own `.mjs` files for types under
    `node_modules/` too, where TypeScript reads no JavaScript by default (`lib/tsconfig-options.mjs`).
  - `mcp:test` and `mcp:show` resolve the server's aliases (`@foundry-mcp/*`) with a Node resolve hook
    (`mcp/alias-hooks.mjs`), since tsx doesn't apply tsconfig paths to files under `node_modules/`.
    `mcp/test/synthetic/tsconfig.json` is gone: Quill's aliases are set in `mcp/test/run.mjs`.
- `runall.sh --package` writes the scratch copy's lockfile in npm's own key order, so a later `npm install` leaves it
  as it is (it used to move each pinned entry's `"dev": true`) (0.1.0-pre.4).
- `site`'s closing line lists what it wrote without a stray comma when the site copies no folders and has no decks or
  llms.txt (0.1.0-pre.12).
- `site` runs the target's Storybook build as one command line, its output folder quoted, so Node 24 no longer warns
  about arguments passed to a shell (`DEP0190`, on Windows) and a folder with a space still works (0.1.0-pre.12).
- `site:serve` sends `.jpg` and `.jpeg` files as `image/jpeg` (0.1.0-pre.13).
- `site:serve` runs its server in the `foundry` process itself, so whatever stops `foundry site:serve` stops the server:
  on Linux and macOS a server run as a child outlived a `foundry` ended by a signal, still holding its port. Its test
  checks that the port is free once the process has stopped (0.1.0-pre.13).
- Foundry's test scripts (`test:angular`, `test:plugin`, `test:release`, `test:site`, `mcp:test`) run each test file
  under a two-minute limit (`lib/test-files.mjs`): a file still running then fails, instead of running until CI's job
  limit (0.1.0-pre.13).
- The tests' temporary folders are removed even when a process the test ran in one has only just stopped: on Windows
  the removal tries again for about five seconds instead of failing with EPERM (`release/test/temp-ds.ts`,
  0.1.0-pre.13).
- `demo:extract` and `check:demo-session` no longer take `https://`, or a word and a colon at the end of a line ("For
  example:"), for a Windows path: they read the record's text decoded, not its JSON, and a drive is one letter at the
  start of a word. Both use one rule (`release/local-text.ts`), so a record the first writes has nothing local the second
  finds (0.1.0-pre.14).
- `check:site` checks a link-preview picture (og:image) on a site with no AI export: the site's address comes from the
  constant `addresses.website` names in the addresses module, read through tsx (`site/preview-images.mjs`). Such a
  picture used to fail as one it couldn't check. With the export, the address comes from its index.json, as before
  (after 0.1.0-pre.14).
- `figma:fingerprint`'s code reads each library page twice and counts only the second reading. In Figma, an instance's
  inner layers that are hidden in its main component have been seen to appear only once something has read them, so a
  first reading could miss them and two fingerprints of an unchanged file could differ. A test runs the code against a
  stand-in for Figma's plugin API (after 0.1.0-pre.14).
