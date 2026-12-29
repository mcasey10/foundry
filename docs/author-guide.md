# Making a design system with Foundry

This guide is for someone making a design system with Foundry: setting up its folders and config, writing its
tokens, definitions and words, running the commands, and adding components. It works the same whether you type
every command yourself or work with an AI coding tool; where a step suits an AI tool well, the guide says so.

Every example comes from Tinplate, the small made-up design system in [`examples/tinplate/`](../examples/tinplate/),
or uses obviously made-up values. Tinplate is in Foundry's repository, not in the installed package, so the links to
its files open in the repository. Read [the README](../README.md) first for what Foundry is, what it isn't, and its
limits today.

## Contents

1. [How it fits together](#how-it-fits-together)
2. [Install Foundry](#install-foundry)
3. [The folders a design system needs](#the-folders-a-design-system-needs)
4. [foundry.config.json, field by field](#foundryconfigjson-field-by-field)
5. [Tokens and collections](#tokens-and-collections)
6. [Definitions and the contract](#definitions-and-the-contract)
7. [Content modules](#content-modules)
8. [Commands](#commands)
9. [The website](#the-website)
10. [The React target](#the-react-target)
11. [The Angular target](#the-angular-target)
12. [The Figma plugin](#the-figma-plugin)
13. [Composites](#composites)
14. [The checks](#the-checks)
15. [Releases](#releases)
16. [Designing a new component](#designing-a-new-component)

## How it fits together

A design system keeps one set of definitions:

- **the token file**: colors, sizes and text styles, with their modes and a description for each;
- **the component definitions**: each component's Figma variant properties and component properties, as plain
  data;
- **the contract**: what each component takes and reports in code beyond its Figma properties;
- **the documentation and guidance tables**: each component's description and usage, and the guidelines and
  patterns.

From these, the design system's **Figma plugin**, built on Foundry's machinery, builds the Figma library: the
variables, the text styles, and each component's variants and properties. The design system's own plugin code
draws each component. Its **React components**, which you write, follow the same definitions. Foundry's
**checks** fail when either side drifts: the plugin's library checks compare each built component with its
definition, and `check:parity` compares each React component with its definition and contract.

Foundry also writes what's derived from the same sources: the token CSS, the files and MCP server for AI tools,
the website, the code package, and the generated parts of your documents. Your **words** (every sentence those
outputs show) live in your own content modules, never in Foundry.

The Figma file is an output. Change the tokens, the definitions or the plugin code and build again; an edit made
by hand to something the plugin owns is put back on the next build.

## Install Foundry

Foundry is installed from its Git repository, at a tag, as a development dependency at the design system's root:

```bash
npm install --save-dev git+https://github.com/mcasey10/foundry.git#v0.1.0
```

You need Node 20.19 or later and Git. The design system must be a Git working tree (run `git init` if it isn't;
nothing needs committing): `check:urls`, `check:terms` and `check:paths` list its files with `git ls-files`.

The tag appears in your `package.json` and, with the commit it points to, in your `package-lock.json`. To move to
another version, change `package.json` and run `npm install`; [the README](../README.md#install) lists every place
the tag is named.

Call Foundry from your npm scripts, which keep your own names:

```json
"scripts": {
  "contrast": "foundry contrast",
  "check:tokens": "foundry check:tokens"
}
```

Tinplate lives inside Foundry's repository, so it calls `node ../../bin/foundry.mjs` instead of `foundry`, and its
content modules import Foundry's formats by relative paths. It isn't part of the package (`files` in Foundry's
`package.json` leaves `examples/` out): read it in the repository. Installed as a package, the same imports are
`@mcasey10/foundry/format/ai`, `@mcasey10/foundry/site/types` and so on.

## The folders a design system needs

Tinplate's layout, which is the smallest that every command applies to:

```
tinplate/
├── foundry.config.json   Everything Foundry needs to know (next section)
├── package.json          The version (designSystem.versionFrom) and the npm scripts
├── CHANGELOG.md          Every release; the AI export reads the latest version and date from it
├── README.md             With a generated block (docs:sync)
├── LICENSE
├── tokens/
│   └── tokens.json       The token file
├── definitions/          Plain data, no Figma or React code
│   ├── components.ts     The component definitions (exports COMPONENTS)
│   ├── contract.ts       The contract (exports CONTRACT)
│   ├── docs.ts           The documentation registry
│   ├── guidelines.ts     Guidelines and patterns
│   └── addresses.ts      Every address, written once
├── content/              Your words, one module per output
│   ├── ai.ts             The AI export's words and sources
│   ├── mcp.ts            The MCP server's profile
│   ├── docs-sync.ts      The generated parts of documents
│   └── site/
│       ├── pages.ts      The website's pages
│       └── tokens.ts     The token reference's words
├── react/                The React target: its own package.json, src/, Vite and declaration configs
│   └── src/
│       ├── Button.tsx, Button.css, Badge.tsx, Badge.css
│       ├── coded.ts      The coded table
│       ├── index.ts      The package's public API
│       └── examples/     Example screens, written against the package
├── plugin/               The Figma plugin: manifest.json, package.json, src/main.ts
├── mcp/                  The MCP server's package: package.json and test/fixture.json
├── ai/                   The AI export (generated, committed)
└── docs/diagrams/        Mermaid sources and their rendered SVGs (committed)
```

The names of the folders are yours: every path Foundry reads comes from the config. Keep one rule:
`definitions/` imports nothing from `plugin/` or `react/`, so every build can read the same tables.

Generated outputs that aren't committed belong in `.gitignore`: the token CSS, the built site, the package
folder, the MCP server's `data/` and `dist/`, the plugin's `dist/`, Storybook's build and the accessibility report.
Tinplate's [`.gitignore`](../examples/tinplate/.gitignore) is a starting point. Check that no ignore line hides a
source folder: a bare `site/` line would also hide `content/site/`; write `/site/` instead.

## foundry.config.json, field by field

[`config/schema.json`](../config/schema.json) is the format (format 1) and [`config/types.ts`](../config/types.ts)
the same shape for TypeScript. Every command validates the config first and stops, before writing anything, on
any problem. Paths are relative to the folder that holds the config. A command whose optional section is missing
says which in one line. Run `foundry check:config` after editing it. Tinplate's
[config](../examples/tinplate/foundry.config.json) uses every section. It runs Foundry's commands by name, so its
`commands` has one entry, the plugin's bundle, which its build diagrams draw.

Point the config at the schema so your editor checks it as you type:
`"$schema": "node_modules/@mcasey10/foundry/config/schema.json"`.

### `format` and `designSystem` (required)

| Field | What it says | Tinplate |
|---|---|---|
| `format` | The config format; 1 today | `1` |
| `designSystem.name` | The name every output uses | `"Tinplate"` |
| `designSystem.id` | Lowercase, letters, digits and hyphens | `"tinplate"` |
| `designSystem.tagline` | One line, optional | `"A tiny design system for trying Foundry"` |
| `designSystem.versionFrom` | The file whose `version` is the design system's version | `"package.json"` |
| `designSystem.versionedParts` | Folders released with it, each with a `package.json` whose version must agree (`check:tokens`) | `["react", "mcp", "plugin"]` |
| `designSystem.sampleProduct` | Optional: the design system's sample product, a product built with it to show it in use: `{ name, status }`, `status` `"done"` or `"coming"`, or `{ "status": "absent" }`. The build diagrams' Build 2 names it | — (none) |

### `tokens` (required)

| Field | What it says |
|---|---|
| `file` | The token file |
| `prefix` | The code prefix every CSS name carries: `tin` gives `--tin-color-ink` |
| `namesModule` | Optional: your own copy of the name rule, for code that can't import Foundry; `check:tokens` confirms it gives Foundry's names |
| `collections` | One entry per collection, in build order: see [Tokens and collections](#tokens-and-collections) |
| `typography` | Optional: `{ group }`, the text styles' group. Without it there are no text styles, font family or text classes |
| `dtcg` | Optional, for `tokens:dtcg`: `out` (the file, `dist/tokens.dtcg.json` without it), `content` (the module of the file's words, a `DtcgContent`; without it, the AI export's content gives them) and `extensionKey` (without it, `ai.extensionKey`) |
| `contrast` | Optional: `{ group, collection, levels }`: the group of contrast rules, the collection whose modes they're checked in, and each level's minimum ratio (`null` reports a pair without enforcing it) |

### `css` (required)

| Field | What it says |
|---|---|
| `header` | The token CSS's first line, written as is |
| `rootOrder` | The collections inside `:root`, in order |
| `groups` | Per collection: `name`, the CSS name pattern (`"color/{name}"` gives `--tin-color-ink`); `comment`; and `modes`, how each mode is selected |
| `fontFamilyVar`, `fontFallback`, `monoFallback`, `textClass` | With text styles: the font variable, the fallback stacks, and the text class pattern |
| `containerQueries` | Optional: `{ group, match }`. `check:css` then reads every `@container` condition, and each length in one must be the px value of a token in `group` whose name matches `match`. Without it, container conditions aren't read. See [Container widths](#container-widths) |

A mode selector is any of: `root: true` (on `:root`), `attribute` (`{ name, value }`), `media` (a media query),
`class` (a pattern with `{mode}`), and a `comment`. Tinplate's Light is on `:root` and on `[data-mode="light"]`;
its Dark is on `[data-mode="dark"]` and under `(prefers-color-scheme: dark)`.

### `figma`

| Field | What it says |
|---|---|
| `plugin` | The plugin's `name`, `id`, optional `key` and `logPrefix`, and its menu `commands` (`{ name, command }`, in order); `check:plugin` compares the committed manifest with these. Optional `nameFile: true`: the build's first console line is `<logPrefix> Building "<file name>"` and its notification starts `<file name>: ` |
| `pinModes` | The mode each collection is pinned to on generated frames: `{ "theme": "Light" }` |
| `pages` | The library pages, in order |
| `redrawnPages` | Pages deleted and drawn again on every build |
| `componentsPage` | The page that holds the components |
| `componentPages` | Optional, instead of `componentsPage` (the two are exclusive): a page per category. `pages` (the component pages, in order), `previous` (pages that held components before, emptied and then deleted), `categories` (a page for each component whose name has no folder) and `layout: "annotated"` (a header card, an examples row and an annotation block per component). See [Opt-in parts of the plugin](#opt-in-parts-of-the-plugin) |
| `testPage` | Optional: a page for checks, the last library page, never redrawn, holding instances only |
| `codeSyntax` | Optional: `{ "web": true }` gives every published variable its CSS custom property as its Web code syntax, and a library check confirms it |
| `componentSections`, `guidanceColumn`, `annotationLayout`, `stackSetsWiderThan`, `variantLabels`, `pageGroups`, `guidance` | Optional layouts for the annotated component pages and the page list, each off without its key. See [Opt-in layouts (pre.11)](#opt-in-layouts-pre11) |
| `screen` | A screen layout for templates and examples: `width`, `height`, `columns`, and the `gutter` token |
| `examples` | Example pages, each `{ id, page, command }`, built by their own menu command |

Each optional key changes nothing when it's absent: a design system that names none of them builds as before, with the
same console lines and notification.

### `roles`

The token each part of a generated page is styled with, as `"<group>/<name>"`; a text style as
`"<typography group>/<style>"`. The website's page shell and token reference use them, so they look like the
design system, and so does Foundry's drawing in the Figma plugin (its documentation pages and helpers; the plugin's
entry hands `roles` to `runPlugin`). Every role is optional until a page uses it: a page that needs one the config
doesn't name stops and says which.

| Role | Where the page uses it | Tinplate |
|---|---|---|
| `surface`, `panel`, `raised`, `hover` | The page's background; panels and the header; the skip link; code and its blocks | `theme/page` for all four |
| `border`, `borderStrong` | Rules and table lines; buttons and the skip link | `theme/outline` |
| `text`, `textMuted` | Body text; secondary text | `theme/ink`, `theme/ink-muted` |
| `accent`, `onAccent` | Links and the chosen color mode's button; text on that button | `theme/brand`, `theme/on-brand` |
| `focus` | The focus ring | `theme/outline` |
| `positive`, `critical` | A passing and a failing result in the token reference's contrast table | `theme/good`, `theme/bad` |
| `radiusXs`, `radiusSm`, `radiusMd` | Corner radii: code, controls, panels | `space/round` |
| `textBody` | The text style whose class the body carries | — (no text styles) |
| `mono` | The text style whose font code is set in; without it, `css.monoFallback` | — |

The website's page renderers (`site/render/`: setup blocks, the audience matrix, excerpts, the step-through, the
replay, diagrams and article pages) and the family strip style with the roles above and these, each only on a page
that uses it:

| Role | Where the renderers use it | Tinplate |
|---|---|---|
| `radiusPill` | The audience matrix's "how you get it" labels | `space/round` |
| `textDisabled`, `surfaceDisabled` | A disabled Previous or Next button in a step-through | — (no step-through) |
| `hairline` | The 1px box that holds text shown only to screen readers (the audience matrix) | — (no audience matrix) |
| `accentSubtle` | An article drawing's highlighted boxes (`accent-subtle`) | `theme/page` |
| `kind1`, `kind2`, … `kind99` | The kinds of box an article drawing marks (`kindN-outline`, `kindN-fill`): each a color of your own, at least 3:1 against `surface` and `panel` in every color mode ([Article pages](#article-pages)) | `theme/brand`, `theme/good`, `theme/ink-muted`, `theme/bad`, `theme/ink` |

The Figma plugin's documentation pages and drawing helpers use the roles above (`surface` is a page's background,
`panel` a panel's, `hover` a table header's; `text`, `textMuted`, `accent`, `border`, `focus`, the radii and
`textBody`) and these:

| Role | Where Foundry's Figma drawing uses it | Tinplate |
|---|---|---|
| `accentSubtle` | Number badges; the size and radius samples | `theme/page` |
| `note` | A note's text, such as the one under the type specimens | — |
| `positiveBorder`, `criticalBorder` | The edge of a "do" and a "don't" example (their icon and word are `positive` and `critical`) | — |
| `toneSubtle`, `toneStrong` | A stage's fill and text in a stage diagram, with `{tone}` for the stage's tone (`"color/status/{tone}-subtle"`) | — |
| `radiusPill` | Number badges; the cover's version pill | `space/round` |
| `space2xs`, `spaceXs`, `spaceSm`, `spaceMd`, `spaceLg`, `spaceXl`, `space2xl`, `space3xl` | Gaps and paddings, smallest first (Sterling: 2, 4, 6, 8, 12, 16, 24, 32; `space3xl` is the gap beside a pattern's composition) | `space/small` to `space/large` (no `space3xl`: no Patterns page) |
| `pagePadding` | A documentation page's padding and the gap between its sections | `space/large` |
| `barHeight` | The height of a spacing bar on the Foundations page | `space/large` |
| `textDisplay`, `textTitle`, `textHeading`, `textBodyStrong`, `textLink`, `textLabel`, `textCaption` | A page's title, a section's title, a panel's heading, strong text, links, labels, captions | — (no text styles: text uses Figma's default font) |

The pages' own CSS can name a role as `role(panel)`, and the body font as `role(font)` (the text styles' font
family, or `css.fontFallback` without text styles).

### `site`

| Field | What it says |
|---|---|
| `out` | The built site's folder |
| `brand` | The name in the page header |
| `themeStorageKey` | Where the page remembers the reader's color mode choice |
| `colorCollection` | The collection whose modes the color switch offers. Each mode needs an `attribute` in `css.groups`: the switch sets it on the page (Tinplate's `data-mode`), and `check:site` reads it |
| `fonts` | Optional: `{ from, files, license? }`: web font files (`files` by weight, in the folder `from`) copied into the site, with their license |
| `icon` | Optional: `{ svg, png? }`, the site's icon on a browser's tab. `png` is the icon at 180 × 180, for a browser that doesn't show an SVG icon and for a phone's home screen; give it a solid background and space around the drawing, since iOS fills transparent areas with black. `site:pages` and `tokens:site` copy them to the site's root as `icon.svg` and `icon.png`, and every page names them. Without it, no page names an icon |
| `nav` | The navigation: one group or more, each with items (`path` inside the site, or `external` naming an address). The header shows the groups' names, then the items of the current page's group; with one group, only its items |
| `pages` | Optional: the module that lists your pages (`PageList`). Without it, `site` builds no pages and the token reference takes its footer from its own words ([A token reference without other pages](#a-token-reference-without-other-pages)) |
| `tokenSite` | Optional: the module of the token reference's words (`TokenSiteCopy`); its `lead` is given the site's color modes as a list. Without it, `site` builds no token reference ([A site without a token reference](#a-site-without-a-token-reference)) |
| `fillColumn` | Optional: with `true`, text fills its column on every page (Widths, in [Article pages](#article-pages)). Without it, text stops at 72 characters |
| `storybook` | `{ target, path, env?, scan? }`: the target whose Storybook is built into the site, and where. With `scan: true`, `check:terms` and `check:paths` read the built Storybook too ([The checks](#the-checks)) |
| `buildDiagrams` | Optional: `{ target, kinds, ci? }`, How it's built's two detailed diagrams, drawn from this config ([Build diagrams](#build-diagrams)) |
| `copy` | Folders copied into the site, `{ from, to }`: Tinplate copies `ai/` and its pictures |
| `decks` | A folder of slide decks; each PDF is published |
| `llmsTxt` | Where llms.txt is written in the site |
| `check` | `{ pages, phoneWidth }`: the pages `check:site` opens, and the width that must not scroll sideways |
| `family` | Optional: the strip above every page that links a family of sites, `{ label, sites, current, builtWith? }` ([The family strip](#the-family-strip)) |

### `docs`, `addresses`

| Field | What it says |
|---|---|
| `docs.sync` | The module that lists the generated parts of your documents (`DocsFile[]`) |
| `addresses.module` | The one module where every address is written |
| `addresses.pluginModule` | Optional: a second module, for the addresses the Figma plugin bundles |
| `addresses.pages` | The constants naming pages a document may link |
| `addresses.website`, `repository`, `raw`, `community`, `viewOnly` | The constants naming each kind of address; each is optional, and one you leave out isn't looked for |
| `addresses.maintainerDocs` | The only documents that may link the view-only Figma file |

No address is written in the config itself: the config names the constants, and `check:urls` reads them from the
module.

### `ai`, `mcp`

| Field | What it says |
|---|---|
| `ai.out` | The export's folder |
| `ai.files` | The files it writes, in order |
| `ai.extensionKey` | The key of your own data in each DTCG token's `$extensions`: `"com.example.tinplate"` |
| `ai.content` | The export's content module (`AiContent`) |
| `ai.codeTargets` | The code targets the export describes, each in a block under its kind: `["react"]` gives each entry a `react` block (props), `["angular"]` an `angular` block (see [The Angular target](#the-angular-target)). The first is the one the index's package describes |
| `mcp.folder` | The server's package folder |
| `mcp.serverName` | The name an MCP client registers it under |
| `mcp.releaseFile` | The file name a release attaches it as: `"tinplate-mcp.js"` |
| `mcp.profile` | The server's profile module (`McpProfile`) |
| `mcp.fixture` | Your test fixture for `mcp:test` |
| `mcp.codeBlock` | The block of each component entry the tools read and name the component by: `"react"` or `"angular"`. A summary in `list_components` gives the component's name in code under this key |

### `targets`

One entry per code target, by name, of the kind `"react"` or `"angular"`. See [The React target](#the-react-target) and
[The Angular target](#the-angular-target). `check:parity` reads the first target with a coded table, and `check:css`
the first with a `css` section, each by that target's kind; the Storybook checks read the first with a `storybook`.

| Field | What it says |
|---|---|
| `kind`, `folder` | `"react"` or `"angular"`, and the target's folder |
| `index` | The file whose exports are the package's public API |
| `coded` | The coded table (exports `CODED`; an Angular entry may also list `nativeInputs`) |
| `definitions`, `contract` | The definitions and contract the components follow |
| `package` | What `package` builds. A React target: `name`, `description`, `readme`, `license`, `types`, `peerDependencies`, `dependenciesFromTarget`, `out`, `prepare` (the target's npm scripts run first), `vite`, `declarations`, `styles`, `builtCss`, and optional `fonts` (`{ css, from, license }`). An Angular target: `name`, `description`, `readme`, `license`, `out`, `ngPackage` (the ng-package.json; its `dest` must be `out`), `styles`, and optional `tsconfig`, `prepare`, `fonts`, `peerDependencies` (see [The Angular target](#the-angular-target)). A config that matches neither form names what the closer one lacks |
| `storybook` | `static` (the built Storybook), `colorCollection`, `colorGlobal` (the Storybook global that sets the color mode, `theme` unless it says otherwise), `densityCollection` (optional: `check:a11y` also runs every density mode; see [The React target](#the-react-target)), `densityGlobal` (the global that sets it, `density` unless it says otherwise), `viewport`, `a11y` (`disabledRules`, `report`), `interactionsTag`, `docs` (the documentation registry), `docsTarget` (`"figma"` or `"storybook"`: where documentation links point) and `docsUrl` (the name of the address constant in `addresses.module` they point into), both optional (see [Definitions and the contract](#definitions-and-the-contract)), `iconDocs`, `docsTitle` (the title the components' Docs pages sit under, e.g. `"Components/"`; the registry passes it to `storybookDocs`) |
| `css` | `{ scan, tokens, skip }`: what `check:css` scans, the token CSS it reads, and files it skips |
| `examples` | `{ folder, allowImports, allowClassPrefixes }`: what `check:examples` allows, in a React or an Angular target (the first target that has `examples`) |

### `checks`

| Field | What it says |
|---|---|
| `on` | A list of the checks the design system runs. Foundry 0.1.0 doesn't read it |
| `terms.banned`, `terms.restricted` | Where each list comes from: an `argument` (`--banned`) and an `environment` variable (`TINPLATE_BANNED_TERMS`); `restricted.allowedIn` names the files a restricted term may appear in |
| `terms.paths` | `allowedFolders` and `userName`, each from an argument or environment variable; `notChecked`, folders `check:paths` skips. (`paths.allowedIn` is gone since 0.1.0-pre.5: a config that still has it fails `check:config`; remove it) |
| `plugin.manifest` | The committed plugin manifest `check:plugin` reads |

The lists themselves never go in the repository: see [The checks](#the-checks).

### `commands` (how messages name commands)

How your design system runs the commands Foundry's messages name, when that isn't `foundry <command>`. A message
that tells you what to run ("ai/components.json is out of date: run … and commit the result") names a Foundry
command as `foundry export:ai` unless this map gives another line for it. A design system that runs Foundry through
npm scripts maps each command to its script:

```json
"commands": { "export:ai": "npm run export:ai", "diagrams": "npm run diagrams", "build-storybook": "npm run build-storybook" }
```

A key is a Foundry command; `build-storybook`, the target's Storybook build, run in the target's folder (Foundry has
no command for it: without an entry it's named `storybook build`); or `build-plugin`, the plugin's bundle, run in the
plugin's folder (only the build diagrams name it). `check:config` fails on any other key. Each line is used as it is,
with no arguments added, so give the whole line, as it's typed where the message appears: `check:css` says what to
run in the target's folder to write its token CSS (`foundry tokens:css <css.tokens>` without an entry), and the
MCP exchange says what to run in `mcp.folder`. The map changes messages and the lines the
[build diagrams](#build-diagrams) draw; the stamp in each rendered diagram takes its command from
`diagrams.stampCommand`.

### `diagrams`

| Field | What it says |
|---|---|
| `themed` | The folder of diagrams rendered once per color mode, in your token colors |
| `theme` | Mermaid's theme variables, each mapped to a color token: `"text": "ink"` |
| `stampLabel` | The name in each SVG's stamp |
| `stampCommand` | The command each SVG's stamp names ("… by foundry diagrams."): `foundry diagrams` unless it says otherwise. Changing it changes every stamp, so re-render after |
| `mermaidCli` | The pinned Mermaid CLI, run through npx: `"@mermaid-js/mermaid-cli@12.0.0"` |
| `font` | The diagrams' font |
| `plain` | `{ config, css }`: Mermaid's config and CSS for diagrams that aren't themed |

### `release`

| Field | What it says |
|---|---|
| `assets` | The file names a release attaches, by kind |
| `changelog`, `placeholder` | The changelog (`CHANGELOG.md` by default) and the placeholder used until the release date is set (`RELEASE-DATE` by default; Tinplate's is `DATE-TO-COME`) |
| `placeholderFiles` | Files and folders `check:release-date` searches for the placeholder |
| `demoKit` | The demo kit: a folder that holds what a team outside the design system would have, for testing what you publish. `template` (the app scaffold and the session's settings), `package` (the folder holding the package tarball, named as `release.assets.package` says), `tarballPlaceholder` (the word in the template's `package.json` the tarball's name replaces), `out`, `readme`, `localSettings` and `localExample` (below), and optional `prepare` (npm scripts run first, `{ folder, script }`), `data` (the example's data file), `image` with `imageAs` (the designer's screen and its place in the kit: each needs the other) and `files` (anything else, `{ from, to }`: a file, or a folder copied whole, from the repository to its place in the kit) |
| `replay` | The replay record of a demo session: `record`, `label`, and its words, from a `content` module or the `prompt` and `about` fields |

**The demo kit's local settings** (`demoKit.localSettings`, a JSON file you never commit; `localExample` is the
committed example to copy it from) hold what is this computer's own: `denyPaths` and `denyFiles`, the folders and files
the session's settings deny it (each an absolute path with a leading double slash, `//c/…`); `files`, files or folders
from outside the repository (`{ from, to }`, `from` an absolute path: private pictures, say); and `out`, an absolute
path outside the repository where the kit is built instead of `demoKit.out`. A kit with files from outside the
repository must be built outside it too, so they never sit in the repository's folder. A kit built outside carries a
`.foundry-demo-kit` file, and `demo:kit` never deletes a folder that isn't empty and lacks it.

## Tokens and collections

The token file is JSON. Each collection is a group at the top level, described in the config's
`tokens.collections`:

| Field | What it says |
|---|---|
| `group` | The group's key in the token file |
| `name` | The Figma collection's name |
| `type` | `color` or `dimension`. One type per collection: colors and sizes can't share one |
| `shape` | `flat`: name → value, or name → `{ mode: value }`. `ramps`: group → ramp → step → value |
| `modes` | `"$modes"` to read the group's own `$modes` list, or a fixed list such as `["Value"]` for a collection with one mode |
| `defaultMode` | The mode on `:root` and in generated pages; `"first"` for the first mode |
| `aliases` | The collections a value may alias, by `{name}` |
| `aliasesRequired` | Every value must be an alias, never a raw number |
| `published` | Shown in Figma and described in `$descriptions`; `false` hides the collection from publishing (for primitives) |
| `figmaScopes` | Which Figma property pickers offer the variables; the first rule whose `match` fits a name wins, and the last rule has no `match` |

Tinplate has two collections. **Theme** is flat with two modes:

```json
"theme": {
  "$modes": ["Light", "Dark"],
  "$descriptions": { "ink": "Body text." },
  "ink": { "Light": "#26272B", "Dark": "#ECEBE6" }
}
```

**Space** is flat with one mode (`"modes": ["Value"]`): `"small": 4`, `"large": 12`, and so on, and one container
width, `"container/480": 480` (below).

A design system with primitives keeps them in a `ramps` collection with `published: false`, and its semantic
colors alias them. With made-up names:

```json
"palette": { "teal": { "100": "#D7F0EC", "700": "#1E5F57" } },
"theme":   { "$modes": ["Light", "Dark"], "link": { "Light": "{teal/700}", "Dark": "{teal/100}" } }
```

Here `theme`'s entry in the config has `"aliases": ["palette"]`. A collection with `aliasesRequired` takes only
aliases: add a step to the scale it aliases rather than a raw value. `check:tokens` fails on a raw value there, with
one line naming the token.

Other parts of the file:

- `$meta.version` must equal the design system's version (`check:tokens`).
- Every published token needs a description in its group's `$descriptions` (`check:tokens`); a description left
  over for a removed token fails too. The plugin writes it to the Figma variable.
- `contrast.rules` lists pairs to check, each with a `name`, a `level`, and lists of `foreground` and
  `background` tokens. Each rule expands to every foreground × background pair, in every mode of the collection
  named in `tokens.contrast`. Add a rule whenever a component puts a new text color on a new background.
- With `tokens.typography`, its group holds `fontFamily` and `styles` (each with `fontSize`, `lineHeight`,
  `fontStyle` as Figma names it, and `letterSpacing`; optionally `textDecoration: "underline"`, `textCase` as Figma
  names it (`UPPER`, `LOWER`, `TITLE`), `tabularFigures`, its own `fontFamily` and a `description`). An italic style
  is a font style: `"Italic"`, `"Bold Italic"`. The CSS text class gets `font-style: italic` and `text-transform`
  from them, and the DTCG token `$extensions.fontStyle` and `$extensions.textCase`.

After any token change, run `contrast` and `check:tokens`; both must exit 0.

### Container widths

A container query's width can't be a custom property: CSS doesn't allow `var()` in an `@container` condition. To keep
those widths on the scale anyway, make them tokens and name them in `css.containerQueries`; `check:css` then matches
every length in every container condition against their values. Tinplate's:

```json
"css": { "containerQueries": { "group": "space", "match": "^container/" } }
```

```json
"space": { "$descriptions": { "container/480": "The container width below which a button fills its container." }, "container/480": 480 }
```

```css
/* container/480: in a container narrower than that, a button fills it. */
@container (width < 480px) {
  .tin-button { width: 100%; }
}
```

- A condition's length passes when it's in px and equals a matching token's value (any mode's, for a token with
  modes). `470px`, or `30rem` (the tokens are in px), fails with the file, the line, the condition and the widths it
  could be: `src/Button.css:12  @container (width < 470px)  — "470px" is not a container token's width
  (container/480: 480px)`.
- A comment beside the query names the token, for the reader; the check reads only the condition. A container's name
  (`@container card (…)`) isn't a length.
- The count line adds `and N container queries against M container tokens`; without the key it's as before.
- The tokens are ordinary ones: they get variables (give them a `figmaScopes` rule, such as `WIDTH_HEIGHT`), CSS
  custom properties and descriptions like the rest. Both code targets read conditions the same way, in `.css` files
  and, for Angular, in inline `styles`.

## Definitions and the contract

**The component definitions** (format: [`format/components.ts`](../format/components.ts)) are one table: each
component's Figma variant properties, their values, and its component properties with their types and defaults.
Tinplate's [`definitions/components.ts`](../examples/tinplate/definitions/components.ts):

```ts
export const COMPONENTS = {
  Button: {
    variants: { Kind: ["primary", "secondary"], State: ["default", "hover", "pressed", "focus", "disabled"] },
    properties: [],
  },
  Badge: {
    variants: {},
    properties: [{ name: "Text", type: "TEXT", default: "New" }],
  },
} as const satisfies Record<string, ComponentDef>;
```

It also exports `VariantValue<"Button", "Kind">`, the type a React component uses for each variant prop. A design
system may keep its own copy of Foundry's types in this file, so its package never imports Foundry; Foundry reads
the table by shape.

Name properties the way they'll read in Figma, in sentence case; each maps to a camelCase prop in code
(`Show icon` ↔ `showIcon`). So a name holds only letters, digits and spaces, and starts with a letter: `Sell amount
read-only` would become `sellAmountRead-only`, which isn't a code name. `check:parity`, `export:ai` and `angular:stub`
fail first on such a name, with one line naming the property. State, slots and a property the contract marks
`notInCode` (a Figma-only property) aren't converted, so their names are exempt. A useful vocabulary: Kind for the visual style, Tone for a semantic color, Size for
dimensions, State for the element's UI state, Status for a condition of the data, and `Show …` for every boolean.

**The contract** (format: [`format/contract.ts`](../format/contract.ts)) says what each component takes and
reports in code beyond its Figma definition, under target-neutral names:

- `stateInputs`: State parts that code expresses with an input (`selected`, `validation`). Hover, pressed and
  focus are CSS in every target and never appear; `disabled` is implied.
- `notInCode`: Figma properties with no counterpart in code, each with the reason.
- `members`: inputs (data or settings the application passes), events (what the component reports, named for
  what happened), and slots (content placed inside), each with a note.
- `host`: the native element the component must be, when its meaning depends on it (`"tr"` for a table row,
  `"table"` for a table). The Angular target puts the component's selector on that element (see
  [Composites](#composites)); React ignores it. A design system that keeps its own copy of the contract's types adds
  `host?: string` to its copy.

Tinplate's Button reports an event, `press`, and takes a slot, `label`; its Badge takes an input, `tone`. The React
mapping ([`targets/react/mapping.ts`](../targets/react/mapping.ts)) turns these into props: an event `press` is
`onPress`, the default slot is `children`, and a State part in `stateInputs` is the input it names. The Angular
mapping ([`targets/angular/mapping.ts`](../targets/angular/mapping.ts)) keeps the event's name (`press` is an
`output()`), makes an input `x` with an event `xChange` one `model()`, and turns slots into `<ng-content>`.

**The documentation registry** (format: [`format/docs.ts`](../format/docs.ts)) gives each component a
`description` (exactly one sentence), `details`, `use` and `dont`, and `related` guidance (a guideline section, a
pattern, or a URL). It also exports `storybookDocsId`, the id of a component's Docs page, and it may export where
documentation links point (`DOCS_TARGET`, `"figma"` or `"storybook"`) and the Storybook address (`STORYBOOK_URL`).
`check:docs` reads where the links point from the config first, `storybook.docsTarget`, else the registry's
`DOCS_TARGET`; and the address from the config first, the constant `storybook.docsUrl` names in `addresses.module`,
else the registry's `STORYBOOK_URL`. When the config and the registry both give where the links point, they must
agree. Tinplate sets both in its config. To make it, pass the target's `storybook.docsTitle` and
`iconDocs` to `storybookDocs` (`format/docs.ts`): each component's page is titled `docsTitle` and its name, and every
name in `iconDocs`'s folder shares that one page. Foundry has no default title. Every published component needs an
entry. Descriptions are for people: no check or build reads meaning from them.

**Guidelines and patterns** (format: [`format/guidelines.ts`](../format/guidelines.ts)): each section's summary,
rules and do / don't pairs; each pattern's summary, when to use it, and numbered steps.

**Addresses**: every address in one module, as constants. Tinplate's are on `example.com`.

## Content modules

Every sentence an output shows that belongs to the design system lives in a content module. Each module
default-exports one value of a format Foundry defines, and `foundry typecheck` checks each one against its
format, whether or not the module declares its type.

| Config field | Format | What it holds |
|---|---|---|
| `ai.content` | `AiContent` ([`format/ai.ts`](../format/ai.ts)) | The sources the export is built from (definitions, contract, documentation, guidance, and the icons, if there are any), the addresses it links, and every description, note and llms.txt section |
| `mcp.profile` | `McpProfile` ([`format/mcp.ts`](../format/mcp.ts)) | The instructions a client gets on connecting, each tool's title, description and argument descriptions, the `--version` label, and reply texts |
| `tokens.dtcg.content` | `DtcgContent` ([`format/ai.ts`](../format/ai.ts)) | The DTCG token file's words: its description, each group's description and the CSS note (without the module, `tokens:dtcg` takes them from `ai.content`) |
| `docs.sync` | `DocsFile[]` ([`docs/types.ts`](types.ts)) | For each document, its rules: `block` (replace what's between `<!-- generated: name -->` and `<!-- /generated: name -->`), `every` (replace every match, with a minimum count), `line` (replace the one matching line). Each rule gets the version, the counts and the addresses |
| `site.pages` | `PageList` ([`site/types.ts`](../site/types.ts)) | Your pages, in order: each with an `id`, an `out` file and a `build(ctx)`, optionally `copies` and `excerpts`; and the `footer` every page shows (the label of the link to the repository, and the lines after it); optionally `drawings`, your own words around drawings ([A drawing's own page](#a-drawings-own-page)) |
| `site.tokenSite` | `TokenSiteCopy` ([`site/types.ts`](../site/types.ts)) | The token reference's title, lead, type samples, and its sections in order, each with its menu label, heading and paragraph |
| `release.replay.content` | `ReplayContent` ([`format/replay.ts`](../format/replay.ts)) | The replay record's `about` and the prompt it links |

**Icons are optional.** A design system with icons hands the export `sources.icons`, the documentation they share
(`sources.iconDoc`) and their React component (`icon`); the export gives them one shared Icon entry, and the MCP server
an icons' category (the profile's `categories.last`) and the replies `messages.iconCount` and `messages.iconSnippet`.
Without icons, leave all of these out: the export has no Icon entry, and the server no icons' category and no icon in
any reply. Tinplate has none.

The Figma documentation pages' words have a format too, `FigmaContent` ([`format/figma.ts`](../format/figma.ts)), with
one optional part per page (`foundations`, `readme`, `cover`, `components`, `guidelines`, `patterns`): the plugin's
entry imports the module and passes each part to that page's builder, so no config field names it, and the plugin's
own type-check checks it (see [The Figma plugin](#the-figma-plugin)). Write the module as `const content = { … }
satisfies FigmaContent`, so the parts you give stay defined in its type. Words that need the design system's name,
tagline or version can be functions of them (`` ({ version }) => `Version ${version}` ``).

Two more formats are for words shown on pages and in documents: setup instructions
([`format/setup.ts`](../format/setup.ts): Where, You need, Do, Scope, It worked if, Next, If it didn't) and an
audience matrix ([`format/audiences.ts`](../format/audiences.ts)). A page draws them with the renderers in
`site/render/`.

Tinplate's [`content/docs-sync.ts`](../examples/tinplate/content/docs-sync.ts) keeps one sentence of its README
true:

```ts
{
  kind: "every",
  pattern: /Tinplate has \d+ components, and its colors pass \d+ contrast checks in each mode\./g,
  wording: ({ counts }) => `Tinplate has ${counts.components} components, and its colors pass ${counts.contrastPairs} contrast checks in each mode.`,
  least: 1,
}
```

A page is HTML written with the page shell (`renderPage` in `site/shell.mjs`), styled with the config's
[`roles`](#roles). Text on a page that quotes a source file should be an **excerpt**: read from the file by a
selector when the site builds, failing unless it matches exactly once (`site/excerpts.ts`). Tinplate's home page
shows its contract this way.

The token reference (`tokens:site`) builds each section you list from the collections in `tokens.collections`:
`color` shows each flat color collection in every mode, with the alias each value names; `primitives` the color
ramps; `scales` the dimension collections with one mode (a token whose `figmaScopes` give it `CORNER_RADIUS` is drawn
as a radius); `density` the dimension collections with modes, with what each value aliases and how CSS chooses each
mode; `type` the text styles; `contrast` every pair of the contrast rules. Tinplate lists `color`, `scales` and
`contrast`:

```ts
{ id: "scales", label: "Space", heading: "Space", intro: "Gaps, padding, the corner radius and line widths, in pixels." },
```

A section whose paragraph shows values takes a function: `density` gets the default mode and how to choose each
other one, `type` the font family, `contrast` the counts.

## Commands

Run each from anywhere inside the design system. Most read the config and the files it names; "writes" lists what
each changes. Commands marked *Chrome* open headless Chrome (set `CHROME_PATH` if it isn't found). A message that
says what to run names a command as `foundry <command>`, or as [`commands`](#commands-how-messages-name-commands) gives it.

### Config

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `check:config` | The config | Nothing | After editing the config |
| `typecheck` | Foundry's code and declarations; your content modules (in Foundry's own checkout, also every `.ts` file under `plugin/`, with Figma's typings) | Nothing | After changing a content module, and before committing |

### Tokens

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `tokens:css [file]` | The token file, `css` | `dist/tokens.css`, or the file given (the React target writes its own copy this way) | Before anything that uses the token CSS |
| `tokens:dtcg [file]` | The token file, `tokens.dtcg` (or `ai.content` and `ai.extensionKey`) | `tokens.dtcg.out` (`dist/tokens.dtcg.json` without it), or the file given: the tokens in the DTCG format, the same file as the AI export's `tokens.dtcg.json` | For JSON tokens without the AI export |
| `contrast` | The token file's contrast rules | Nothing; exits 1 on a failure | After any color change |
| `contrast:failures` | The same | Nothing; lists only failures | To see what failed |
| `check:tokens [file]` | The token file, `versionFrom`, `versionedParts`, `namesModule` | Nothing | After any token change and any version change |
| `diagrams [file.mmd]` | Mermaid sources under `docs/`, `diagrams`, the color tokens | An SVG beside each source (one per color mode for a themed one), stamped with a hash of what it was made from. Downloads the pinned Mermaid CLI on the first run | After editing a diagram, or a color a themed diagram uses |
| `check:diagrams` | The same | Nothing | Before committing |

### AI tools

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `export:ai` | `ai.content` and everything it hands over, the token file, the changelog, the target's package name | `ai.out`: `index.json`, `components.json`, `tokens.dtcg.json` (DTCG), `guidelines.json` | After changing tokens, definitions, guidance, the coded table or the version; commit the result |
| `check:ai` | The same, the committed export, the built Storybook (when there is one) | Nothing | Before committing |
| `mcp:build [--data-only]` | The export, `mcp.profile`, the config | `mcp.folder`/`data/` (a copy of the export) and `mcp.folder`/`dist/server.js` | After `export:ai` |
| `mcp:typecheck` | The server, your profile, the export copy | Nothing | After changing the profile |
| `mcp:test` | The built server, `mcp.fixture` | Nothing | After `mcp:build` |
| `mcp:show` | The built server | Nothing; prints each tool's description and two sample replies | When reviewing the server's wording |

### Website and documents

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `tokens:site` | The token file, `site.tokenSite`, the fonts, the page list's footer (or the token reference's own), the AI export's addresses (or, without it, the addresses module) | The token reference (`site.out`/`tokens/`), the token CSS beside it, the font files | As part of `site` |
| `site:pages` | `site.pages` (and, for a page with the build diagrams, the files their names check reads) | Your pages, a page for each drawing in an article, and the files they copy | When working on a page |
| `site` | Everything above, the target's Storybook, `site.copy`, `site.decks` | The whole site in `site.out`, with llms.txt | Before `check:site`, and in the workflow that publishes |
| `site:serve [port]` | The built site | Nothing; serves it at http://localhost:6008, each file with its type (`.jpg` and `.jpeg` as JPEG pictures) | To look at it |
| `check:site` (*Chrome*) | The built site, `site.check` | Nothing | After `site` |
| `check:excerpts` | Each page's excerpts and their sources | Nothing | After changing a file a page quotes |
| `docs:sync` | `docs.sync`, the version, the counts, the addresses | The generated parts of the listed documents | After a change that alters a count or the version |
| `check:docs-sync` | The same | Nothing | Before committing |

### Code targets

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `check:parity` | The code target (the first with `coded`): the coded table, definitions, contract, the components' sources (and, for Angular, their templates) | Nothing | After changing a definition, the contract or a component |
| `check:css` | The code target's `css` (React: `.css` files and inline styles; Angular: `.css` files, inline `styles` and templates) | Nothing | After changing component CSS or a template |
| `angular:stub "<Figma name>" [--out <folder>]` | `targets.angular`: the definitions, contract, `storybook.docs` and `docsTitle` | A new component's `.ts`, `.html`, `.css` and `.stories.ts` (never over an existing file) | When you start coding a defined component in Angular |
| `check:examples` | The first target with `examples` (React's, or Angular's: see [The Angular target](#the-angular-target)) | Nothing | After changing an example screen |
| `check:a11y [part of a story id]` (*Chrome*) | The built Storybook (React or Angular) | The accessibility report | After building Storybook |
| `check:interactions` (*Chrome*) | The built Storybook, stories with the interactions tag (none: one line, exit 0), run with the window's focus emulated | Nothing | After building Storybook |
| `check:docs` | The built Storybook's index, `storybook.docsTarget` and `docsUrl`, the documentation registry (and the shape of any entry's `annotations`: counts, notes, summary, settings) | Nothing | After building Storybook |
| `package` | The first target with a `package`: React's (`prepare`, Vite, the declaration config) or Angular's (`prepare`, then the target's own ng-packagr from `ngPackage`) | The package folder and its tarball | Before a release, and to test an install |

### Figma plugin

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `check:plugin` | `figma`, the committed manifest, the token file, and where documentation links point (`docsTarget`, else the registry's `DOCS_TARGET`): links into the Figma file need the manifest's `enablePrivatePluginApi`. With `componentPages` or `testPage`, the page plan from the definitions table; with `codeSyntax.web`, every published collection's CSS name | Nothing | After changing the manifest, the pages, the collections or where links point |
| `test:plugin` | Nothing of the design system | Nothing | Foundry's own pure tests, in Node; CI runs them |
| `figma:fingerprint <file key>` | `figma.pages` | Nothing; prints a call for an AI tool connected to Figma's MCP server, whose read-only code fingerprints every library page, variable and text style | Before and after a build in a duplicate file |
| `figma:fingerprint compare <before.json> <after.json>` | Two saved fingerprints | Nothing | To compare them |

### Repository

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `check:release-date` | `release` | Nothing | Before any push |
| `check:urls` | The addresses module, every tracked file | Nothing | After adding a link or an address |
| `check:decks [--banned <file>] [deck …]` | Every `.pptx` and `.pdf` | Nothing | After changing a deck |
| `check:terms` | Every text file and the built site (its Storybook too, with `site.storybook.scan`), with your lists | Nothing; never prints a term | Before committing |
| `check:paths` | The same, with your folder list and user name | Nothing | Before committing |

### Demo and replay

These are for testing what you publish from outside the repository: an AI session builds a screen with only the
package and the MCP server, and the record of it can be shown on the website.

| Command | Reads | Writes | Run it |
|---|---|---|---|
| `demo:kit` | `release.demoKit` and its local settings | The demo kit folder | Before a demo session |
| `demo:transcript <transcript.jsonl> [--json]` | A session's transcript | Nothing; prints its MCP calls and an audit of what it reached | After a demo session |
| `demo:extract <transcript.jsonl> --banned <file>` | A transcript, `release.replay`, `mcp.codeBlock` (the code block of a component's answer the record keeps: `react` without it) | The replay record | After a demo session you want to show |
| `check:demo-session` | The replay record, the export's addresses | Nothing | Before committing a record |

`demo:extract` leaves out a note or a sentence that names a local path or a local server, and writes nothing if one is
left; `check:demo-session` fails on one. Both read the text as a person would: a drive is one letter at the start of a
word, so `https://` isn't one, nor is "For example:" at the end of a line. Never commit a transcript of a real session
(Tinplate's is made up); a demo kit's local settings stay outside the repository too.

## The website

`site` builds a design system's website in Foundry's page shell: its pages (`site.pages`) and its token reference
(`site.tokenSite`), either of which a site can do without, and, if it names one, its code target's Storybook. Every page
is styled with the config's `roles`, so each site looks like its own design system, in each of its color modes;
`check:site` checks the result.

### Article pages

An explanatory page (how the design system is built, why a decision was made, a walk-through) is written once as
data, an `ArticlePage` (`format/article.ts`): a title, a lead, an optional list of its sections (`contents`, the label
screen readers hear), and sections, each a heading and its blocks:

| Block | What it shows |
|---|---|
| `paragraph` | A paragraph |
| `list`, `steps` | A list, and numbered steps |
| `note` | A note set apart from the text, with an optional label shown first |
| `links` | Links, each with an optional line under it |
| `excerpt` | Text read from a file (`site/excerpts.ts` reads it), captioned with where it comes from; one read from a commit needs `commitUrl`. An optional `id` gives it an anchor, so a drawing's box can open it |
| `closed` | Any of the blocks above, closed under one line (below) |
| `figure` | A drawing (`svg`, written inline) or an image file (`image`, its address from the site's root), with a caption and `alt`, the text a screen reader reads instead. A drawing may also take `minWidth` and `links` (below) |
| `pair` | Two pictures side by side, or a picture and a text, each with its caption (below) |

Text may use backticks for code; an address in parentheses becomes a link, and an address on the website itself is
made relative, as in a setup block. A page module draws the article with `articleHtml` and passes `ARTICLE_CSS`
(`site/render/article.ts`), or `articleCss(page)` when the page uses one of the opt-in parts below. Tinplate's "How
it's built" page (`content/site/pages.ts`) is one; it shows the build diagrams, which draw kinds of box:

```ts
build: (ctx) =>
  renderPage({
    title: "How Tinplate is built", description: "…", base: "../", current: "about", version: ctx.version,
    repositoryUrl: ctx.addresses.REPOSITORY_URL as string,
    main: articleHtml(about(ctx), { base: "../" }),
    css: articleCss(about(ctx)),
  }),
```

**A drawing takes the site's theme.** It names no color: each shape carries a figure class, which `ARTICLE_CSS` styles
with the site's roles, so the same drawing reads in any site's theme and in every color mode.

| Class | For | Styled with |
|---|---|---|
| `ink` | Text and solid marks | `text` |
| `muted` | Secondary text | `textMuted` |
| `line` | Lines, arrows and outlines (no fill) | `borderStrong` |
| `panel` | Boxes | `panel`, with a `border` edge |
| `accent` | Marks in the accent color; with `line`, an accent line | `accent` |
| `accent-subtle` | Highlighted boxes | `accentSubtle`, with an `accent` edge |

`articleProblems` lists what breaks the format, and `articleHtml` stops on the first with one line: a drawing that
writes a color (`fill`, `stroke`, anything but `none`), has a style or a script, has no `viewBox`, gives itself a
`role` or `aria-label` (the figure's `alt` does that), or has a shape without a figure class; a figure without `alt`
or a caption, or with both a drawing and an image; a section without blocks; an anchor used twice. The rest of the
article uses `text`, `textMuted`, `accent`, `hover`, `border`, `panel` and `radiusMd`.

**The opt-in parts.** Each of these is used only by a page that asks for it; a page that uses none has nothing of them.
A page that uses any of them passes `articleCss(page)` as its CSS instead of `ARTICLE_CSS`: `ARTICLE_CSS` and the rules
for the parts that page uses, and only those. Tinplate's Figures page (`figures/`) uses each.

| Part | How a page asks for it | What it gives |
|---|---|---|
| Kinds of box | A drawing's `kindN-outline` and `kindN-fill` classes, with `roles.kindN` in the config | A small set of distinct colors for the kinds of box a drawing's key names. `kindN-outline` is an outline in the kind's color (no fill; on a `panel` box, the panel's fill with the kind's edge; with `line`, a line in it), `kindN-fill` a solid mark in it (a key's swatch). The meaning of each kind is the drawing's own, given by its key |
| Linked boxes and cards | `links` on a figure: `{ box, target, label, heading? }[]`; `id` on an excerpt | Each listed box of the drawing becomes a link laid over it, named by `label` for screen readers (it adds no text on top); the drawing is hidden from screen readers and its `alt` kept as visually hidden text. `box` is the id of a `<rect>` with numbers for `x`, `y`, `width` and `height`, in the drawing's own coordinates (not inside a transform). `target` is `#id` (an excerpt's `id` or a section's anchor on the page), an `https://` address, or a path from the site's root (`tokens/`). While the pointer is over a box it takes the accent color (2px), and its `heading` (the id of a `<text>`) is underlined; Tab shows the shell's focus outline around it |
| The pop-up | `ARTICLE_SCRIPT` as the page's `script`, with linked boxes | A click on a box whose link goes to an excerpt on the page opens that excerpt in a dialog, moved there and put back when it closes; focus goes to the dialog's Close button and back to the box; Escape or a click outside closes it. An excerpt inside a closed block opens the same way, and the block stays as it was. Without the script, the link goes to the excerpt below |
| A wide drawing | `minWidth` on a figure with a drawing: the narrowest it is shown, in CSS pixels | On a narrower screen its frame scrolls sideways instead of shrinking it: the frame becomes a focusable region named by the caption, and a line above it says to scroll sideways, shown only while the frame is too narrow for the drawing. Use it only for a wide, short drawing, whose words a phone would shrink past reading; leave a tall drawing without it: on a phone it's read on [its own page](#a-drawings-own-page) |
| Two pictures side by side | A `pair` block: two items, at least one a picture (`image`, `alt`, `caption`, optional `url`); the other may be text (`text`, optional `caption`), which takes the picture's shape | Two columns of at most 280px, one under the other below 640px |
| The contents closed under one line | `collapseContents: true`, with `contents` | The list of sections closed under one line, its label, which opens it on a click, Enter or Space (a native `details`, so it works without JavaScript) |
| Two sections side by side | `beside: true` on the second section | The section sits beside the one before it, in two equal columns 32px apart, and under it in a window narrower than 900px (`STACK_WIDTH`, `format/article.ts`: give a page's own two-column block the same width, so the page changes its layout once). Both stay sections, in the page's order, each a region named by its heading. Pairs only, and neither section holds a figure, which keeps the column's width |
| Part of a section closed under one line | A `closed` block: `label`, `blocks` | Its blocks closed under its label, which opens and closes them on a click, Enter or Space (a native `details`). It holds paragraphs, lists, steps, notes, links and excerpts: no figure, no pair, no closed block. A box may open an excerpt inside it in the pop-up; without JavaScript the box's link goes to the excerpt, and the browser opens the block to show it |

**Widths.** Text fills its column unless something beside it gives a visible reason to be narrower. With
`site.fillColumn: true`, the lead, paragraphs, lists, notes and captions are as wide as the column they are in, on every
page, the token reference too; without it, they stop at 72 characters. Tables, frames and drawings fill the column either
way. A drawing scales to its figure's frame, and its linked boxes with it, so don't cap or center one in a site's own CSS;
a caption is as wide as its figure. The column is at most 1,088px wide, where a line of 14px text holds about 160
characters: put short texts that belong together side by side (`beside`), where a line holds about 75.

**A kind needs 3:1.** Whenever a page draws a kind, the renderer checks every kind the config names, in every color
mode, against the page's background (`surface`) and the figure's frame (`panel`), and stops the page's build on one
under 3:1 (an outline's contrast, WCAG's non-text contrast), with one line naming the kind, its token and color, the
background and the mode. A translucent color is refused, since its contrast depends on what is under it. A kind is
never text: text stays `ink` or `muted` (`drawingProblems` refuses a `<text>` in a kind's class). Whether the kinds are
distinct enough is your call; each kind needs its key entry, and the drawing's `alt` says which boxes are which, so
color is never the only sign.

**`check:site` works each part by keyboard**, as a reader would, in every color mode: Tab reaches a collapsed contents
line, Enter opens it and Tab then reaches its first link; each linked box's link sits within 1.5px of its box, Tab
reaches the first, and Enter opens its excerpt in the pop-up (focus on Close, Escape puts the excerpt back and focus
on the box) or goes to its anchor; at phone width a wide drawing's frame scrolls inside itself, has `tabindex="0"`,
Tab reaches it, and an arrow key scrolls it. Tab reaches each closed block's line, and Enter opens and closes it; each box
whose excerpt is inside one opens it in the pop-up and leaves the block and the page's address as they were, closed or
open, and, as a plain link, opens the block and shows the excerpt. The accessibility runs as without JavaScript open every
closed block, so what is inside is checked too. Two sections side by side are beside each other at 1280 and one under
the other at phone width, and each is a region to a screen reader. A pair's links are followed with the page's other
links. Its summary line counts each part it checked.

#### A drawing's own page

A phone shows an article's drawing too small to read, or only part of it. So every drawing also gets a page that holds
only it, and in a narrow or low window (under 900px wide, or at most 500px high, as a phone held sideways is) a link
under the drawing opens that page: "View full size". **There is nothing to opt in to:** a design system gets these pages
when it moves to Foundry 0.1.1. `site:pages` adds one file for each drawing (`svg`) in an article, none for an image
file, and says how many: Tinplate's site has 7, Foundry's own 11. In a larger window the articles look as they did,
except that a drawing with `minWidth` has the line above it while its frame scrolls.

- **Where:** in a folder beside the article, named by the drawing's section and its place among the section's figures:
  the first in the section `path` of `/team/` is at `/team/path-figure-1/`. `site:pages` stops if another page has that
  address. `articleHtml` hands the pages over, and only `site:pages` writes them, so draw an article once in its page's
  `build`.
- **Its size** comes from the window alone, as if nothing else were on the page: the largest of the window's width, the
  drawing's `minWidth`, and the width at which the drawing is as high as the window (never more than its own size for
  that). There is no margin, border or frame around it. The browser's own zoom works on it.
- **The rest of the page:** the section's heading, visually hidden, as the only heading; the link back, a line 44px high
  that scrolls away with the page; the drawing, with the same text alternative and linked boxes as in the article; and
  its caption below. It keeps the reader's color mode. It has no header or footer, and asks search engines not to list
  it. Its CSS is Foundry's: a rule for drawings in a page's own CSS doesn't reach it.
- **Going back** returns the reader to the same place with focus on "View full size", by the link or by the browser's
  Back; when the phone was turned in between, that link is in view. When the page was opened directly, the link goes to
  the drawing's place in the article. Without JavaScript the links work, and the link back always goes to that place.
- **The words** are in one place, `DRAWING_WORDS` in `site/shell.mjs`. Change any of them in the page list, beside
  `footer`; `back` comes before the article's title:

```ts
drawings: { open: "View full size", scroll: "Scroll sideways to see the whole drawing.", back: "Back to" },
```

`check:site` opens each drawing's page as a reader does, at phone width and at a phone's held sideways, and goes back:
by the link, by the browser's Back, after the phone is turned, and from the page opened directly. It checks the
drawing's size and place, that the line above a wide drawing shows exactly while its frame scrolls, and every link, and
runs axe on the page in every color mode.

### Build diagrams

How a design system is built and used, in two detailed diagrams drawn by Foundry from the config, so a How it's built
page can't drift from the design system's own scripts, CI and release: **Build 1 in detail** (the specifications; Design
writing the Figma drawing code and Engineering the components; the builds in the order of Foundry's overview, each
outlined by who runs it and naming the line that runs it; when CI runs them again, and what it checks; the run of the
library command in a test copy of the Figma file, with Foundry's machinery inside it; the reviews, whose reviewers
compare how the Figma library and Storybook look; merge, then release; the design system, released) and
**Build 2 in detail** (the design system, released; the request, the design and the sample data from the product's
people; an AI tool or a developer builds the screen; the review, with fixes as rework and gaps to the product's backlog
or the design system's; the product screen, accepted, or still to come). Each is an article figure, with its text
alternative and caption written from the same facts. Tinplate's How it's built page shows its own.

Opt in with `site.buildDiagrams`, and put the two figures in your article:

```json
"buildDiagrams": {
  "target": "react",
  "ci": ".github/workflows/ci.yml",
  "kinds": { "designSystem": 1, "product": 4, "build": 3, "people": 2, "band": 5 }
}
```

```ts
import { buildDiagrams } from "@mcasey10/foundry/site/build-diagrams";

const { buildOne, buildTwo } = buildDiagrams(ctx); // ctx: the page module's SiteContext
// …, blocks: [buildOne, buildTwo], … and css: articleCss(page)
```

- **`target`** is the code target they draw (its package, its components' folder, its kind's name).
- **`kinds`** gives the kind (`roles.kindN`) of each of the five marks: `designSystem` (its specifications and what it
  releases), `product` (the product's people and what they bring), `build` (a build and its review), `people` (what
  people write, review or release: the merge and the release are a band across the drawing, in this kind's outline) and
  `band` (what CI runs automatically: its band). Build 1's key says who does each step with them: "Written, reviewed or
  released by people", "Run automatically by CI". Five different kinds, each checked at 3:1 like any kind. Something
  still to come has a muted fill and no outline.
- **`ci`** (optional) is the CI workflow (`.github/workflows/ci.yml`). Its `on:` gives when CI runs, in words ("on
  every pull request, every push to main or ci, and on demand": `pull_request`, `push` with its branches and tags,
  `schedule` and `workflow_dispatch`; another event stops the build), and its steps say which builds CI runs, in which
  folder, so the band says what CI does differently (it bundles the plugin but no one runs it in Figma; it checks the
  files for AI tools with `check:ai` rather than rebuilding them). The band also names what CI checks against the
  specifications, from the checks its steps run: the components (`check:parity`), Storybook (`check:docs`), the files
  for AI tools (`check:ai`) and the MCP server (`mcp:test`). It never says every output is checked: no check in CI
  compares the token CSS or the plugin's bundle with the specifications (the library checks run in Figma). Without
  `ci`, no CI band.

Three things the drawing says are the process this guide describes ([Releases](#releases)), not read from the config: a
person runs the library command in a test copy of the Figma file before the library file; a change is merged into `main`;
and at release a person runs the plugin again, in the library file itself, and publishes the library, while the others are
released from the tag. It doesn't say who the library is published to, which each design system decides.

**Where each name comes from.** The design system's name and `designSystem.sampleProduct`; the specifications from
the target's `definitions` folder, `tokens.file` and the config file; the Figma drawing code's folder from the plugin's
(`checks.plugin.manifest`'s folder, then `src/`); the components' folder from the target's `index`; the package's name
from the target's `package.name`; the MCP server's from `mcp.serverName`; the library command from
`figma.plugin.commands` (the one whose `command` is `library`); what it builds from what the config names (text styles
only with `tokens.typography`, pages only with `figma.pages`); whether anything is released from the changelog
(`release.changelog`): a version heading without the placeholder (`release.placeholder`). Each build's line comes from
[`commands`](#commands-how-messages-name-commands): Foundry's five (`tokens:css`, `site`, `export:ai`, `mcp:build`,
`package`) as `commands` gives them, else `foundry <command>`; the plugin's bundle from `build-plugin` and Storybook's
build from `build-storybook`, both required. Storybook is drawn only when `site.storybook.target` is the drawn target;
the drawings need `figma.plugin`, `checks.plugin.manifest`, `ai`, `mcp` and the target's `package`, `definitions` and
`index`, and stop with one line naming what's missing.

**Every name they show is checked when the page builds.** A line `npm run <script>` must be a script in the
`package.json` of the folder it runs in (the root; the plugin's folder; the target's folder), and for Foundry's own
builds the script must run that Foundry command (`foundry tokens:css`), since the drawing outlines it as Foundry's; the
plugin's and Storybook's scripts must not. A line `foundry <command>` must be that build's own command. Every folder
and file shown must exist. A name that isn't there stops the page's build (`site:pages`, `site`) with the name, where
it's drawn and why: `build diagrams: a name the drawings show isn't there: "npm run tokens-css" (Build 1: Token CSS):
package.json has no script "tokens-css"`. `buildDiagrams` also returns every name it checked (`names`), with what
shows it's there.

The drawings are 920 wide and tall, so leave them without `minWidth`: on a phone they shrink to the column and are
read on [their own pages](#a-drawings-own-page).

### A framed story

`renderFramePage` (`site/shell.mjs`) makes a page that is one framed screen: a slim bar over a Storybook story that fills
the window. `FRAME_THEME_JS(src, modes)` (`site/render/frame.ts`), as the page's `script`, makes the story follow the
page's color switch: it opens the story again with the mode in its address. For a story a reader works in (an
application, a form), that loses what they did, so opt in to changing the mode in place:

```ts
script: FRAME_THEME_JS(src, ctx.modes, { inPlace: "app-root" }),
```

`inPlace` is a CSS selector of an element that is in the story once it is drawn. From then on the page sends the story
what Storybook's own toolbar sends, so the story stays as the reader left it; until then the mode goes in the address,
as without the option. The story must be on the same site as the page, as a Storybook built into the site is.
`check:site` then works the color switch on that page, and fails if the story is opened again or doesn't show the mode.
Tinplate's Framed story page uses it, with a stand-in for the story, since Tinplate has no Storybook.

### The family strip

Sites that belong together (design systems built with Foundry, say) can share a slim strip above every page's
header: each site's link in order, this site's marked as current (`aria-current`), and a "Built with" link.
`site.family`, as Tinplate opts in:

```json
"family": {
  "label": "Sites built with Foundry",
  "sites": [
    { "label": "Foundry", "address": "FOUNDRY_SITE_URL" },
    { "label": "Tinplate", "address": "WEBSITE_URL" }
  ],
  "current": "Tinplate",
  "builtWith": { "label": "Built with Foundry", "address": "FOUNDRY_SITE_URL" }
}
```

- Each `address` is the name of a constant in the addresses module, never an address. `label` names the strip for
  screen readers; `builtWith` is optional.
- The shell draws the strip on every page, the token reference and a framed page included (`site:pages` and
  `tokens:site` hand it the addresses module). This site's own link goes to the site's root, so it works wherever the
  site is served. It's one line at any width, styled with `surface`, `border`, `text`, `textMuted`, `borderStrong`
  and `accent`.
- `check:urls` fails if a constant isn't an https address in the module, or if the site marked current isn't the one
  `addresses.website` names. `check:site` fails if a page's strip doesn't list the sites in order with the "Built
  with" link last, marks another site, or isn't one line that fits at phone width. axe checks it with the rest of the
  page in every color mode; its links to the other sites aren't followed.
- Without `site.family`, no strip, and the pages are as before.

### A token reference without other pages

A design system may publish its token reference alone. Without `site.pages`, `tokens:site` takes the footer's words
from the token reference's own words (`footer` in `site.tokenSite`, a `SiteFooter`), and `site` skips the pages.
Without the AI export (no `ai`), the footer's repository link comes from `addresses.repository`, and there is no
releases link; `site` builds the MCP server only when the config has an `mcp` section. The lead is given the site's
color modes as a list, whatever they're called (and the first two as `light` and `dark`, as before):

```ts
lead: ({ modes, version }) => `Version ${version}, in ${modes.join(" and ")}.`,
```

### A site without a token reference

A site may leave the token reference out: one that explains something and has no design tokens to show, like Foundry's
own (`website/` in its repository). Without `site.tokenSite`, `site` writes your pages, the fonts they load
(`site.fonts`, with their license) and the folders it copies, but no `tokens/` and no `tokens.css`; every page carries
its token CSS itself. `tokens:site` says there is none to write and exits 1. The site still needs a token file, since the
pages are styled with the config's `roles`, and `site.pages`.

### A website for an Angular design system

Nothing in the website is React's. `site.storybook.target` names the Angular target, and `site` runs its
`build-storybook` script with `--output-dir` pointing into the site (one command line, the folder quoted, so a path
with a space works). The shell, the renderers, the token reference and
article pages style with roles; the diagram renderer and `check:site` read the color modes from `css`. What to know:

- **Color modes without a media query** (two themes chosen only by the color switch, say, both light) work: the
  diagram CSS shows a mode's files only when its attribute is set, the root mode's by default, and `check:site` chooses
  each such mode with its button in the color switch, as a reader does, before axe runs. Modes with a media query are
  checked as before: the reader's system preference is emulated.
- **The color switch offers "System" only when the system can choose:** when some mode has a media query. Without
  one, the switch shows just the modes and starts on the default (the mode on `:root`). In every case its pressed
  button (`aria-pressed`, which screen readers announce) is the mode on screen, and `check:site` checks that in every
  mode.
- **The shell needs roles the Figma plugin may not:** `raised` (the skip link) and `hover` (code, and its blocks). A
  role a page needs and the config lacks stops the build with one line naming it.
- **Muted text sits on `hover`** where a token reference's intro shows code, so choose a `hover` on which `textMuted`
  passes in every mode, or axe fails that page in `check:site`.
- The AI export, the MCP server and the package describe and build Angular components too (see
  [The Angular target](#the-angular-target)); an export with icons still needs a React code target.

## The React target

You write the components. Foundry checks that they follow the definitions and contract, and builds the package.

- **One component per file**, with its CSS and stories. Type each variant prop with `VariantValue<"Name", "Axis">`
  from your definitions: `check:parity` requires it.
- **No `state` prop.** Hover, pressed and focus are CSS (`:hover`, `:active`, `:focus-visible`); disabled is the
  `disabled` prop; other State parts are the inputs `stateInputs` names.
- **The coded table** maps each component's Figma name to its React component and source file. Tinplate's
  [`react/src/coded.ts`](../examples/tinplate/react/src/coded.ts):

  ```ts
  export const CODED = {
    Button: { component: "Button", source: "src/Button.tsx" },
    Badge: { component: "Badge", source: "src/Badge.tsx" },
  };
  ```

  `check:parity` fails if a defined component isn't in it.
- **Tokens only.** CSS uses the token custom properties and text classes, with the code prefix, never a raw
  color, length or font value: `check:css`. A container query's width, which can't be a custom property, is matched
  against your container tokens when the config names them ([Container widths](#container-widths)). An example (a file
  in `examples.folder`) may also have custom properties of its own, named in lower case without the code prefix
  (`--confirm-gap`), each defined in the file that uses it; their values are tokens too. A component may not.
- **The public API** is the file `targets.react.index` names. Example screens import only the package's name and
  React (`check:examples`), never a component's internal class names.
- **Storybook** is the target's own (its version and config are yours). Foundry's checks read the built
  Storybook of the target that has `storybook` in the config: `check:a11y` runs axe on every story in every mode of
  the color collection, `check:interactions` runs every story with a play function (with none, it says so in one
  line and exits 0), and `check:docs` checks that each component has its Docs page. `check:interactions` emulates
  the window's focus: a headless page doesn't have it, so without the emulation the browser fires no blur, focusout
  or change when the focus moves, and a field that formats its value when it loses focus couldn't be tested as a
  person uses it.
- **The density loop** is opt-in. With `storybook.densityCollection` (a collection whose modes are classes in
  `css.groups`), `check:a11y` runs every story in every color mode × every density mode, sets each with the
  `densityGlobal` global, confirms the story rendered with that mode's class (or none, for the mode on `:root`), and
  adds `density` to each entry of the report. Without the field, the jobs, the report and the summary are as before.
- **Storybook helpers.** Your `.storybook/` files can be short calls to Foundry's:
  - `main.ts` spreads `storybookMain` (`@mcasey10/foundry/targets/storybook/main.mjs`): the Docs, Accessibility and
    pseudo-states addons, telemetry and onboarding off.
  - `preview.tsx` calls `storybookPreview({ config, tokens })` (`targets/storybook/preview.mjs`): the color and
    density toolbars from the config's collections, the shared parameters, and `applyModes(globals)`, which sets the
    color attribute, the body text class and the density class the way an application would.
  - `manager.ts` calls `storybookManager({ addons, create, designSystem, version })`
    (`targets/storybook/manager.mjs`): the sidebar title `<name> <version>`, kept as the browser tab's title.
  - The stories' shared module takes the Docs text, controls, defaults and forced states from
    `targets/storybook/stories.ts` (`docsText`, `argTypes`, `defaultArgs`, `stateProps`, `FORCED_STATES`,
    `variantGrid`), and React's "All variants" table from `targets/react/stories.ts` (`variantsTable`, given React's
    `createElement`, so Foundry needs no React of its own).
  - **Stacked variants** are opt-in, by call: for a component too wide for a column per State (a table row as wide
    as its list), `stackedGrid(variantGrid(def), "Fund row")` gives the same variants and props one per row, each
    headed by its values (`active · hover`), under one column. Draw it with `variantsTable` as usual. Both story
    modules export it (`targets/react/stories.ts`, `targets/angular/stories.ts`); Figma's variant set keeps its own
    layout.
- **Testing hover.** The pseudo-states add-on forces hover, pressed and focus for the eye, in "All variants". It
  applies them only after a story's play function has finished, so no play function can see them, and a play function
  can't trigger `:hover` itself. To test what hover looks like, read the component's own hover rule from the page's
  style sheets (`document.styleSheets`) and check its declared value, not the hovered element's computed style.
- **The package** (`package`) runs the target's Vite and declaration configs in its folder, joins the token CSS
  and the components' CSS into `dist/styles.css`, copies web fonts when `package.fonts` names them, writes
  `package.json`, and packs a tarball. Install it from the tarball or a release address; Foundry doesn't publish
  to a registry.

If Figma and code must differ (a property with no prop, a prop with no property), record it in the contract
(`notInCode`, `members`) with the reason, and say why in your documentation.

## The Angular target

The same rules as React's, in Angular's forms: you write standalone components with signal inputs, Foundry checks that
they follow the definitions and contract, its story helpers build their stories from the same tables, the AI export and
the MCP server describe them, `package` builds their tarball with your own ng-packagr, and `check:examples` reads your
example screens.

**The mapping** ([`targets/angular/mapping.ts`](../targets/angular/mapping.ts)):

| From | In Angular |
|---|---|
| A variant property except State (`Kind`) | `input()` typed `VariantValue<"Controls/Button", "Kind">`, named in camelCase (`kind`) |
| State: hover, pressed, focus | CSS (`:hover`, `:active`, `:focus-visible` or `:focus-within`), never an input |
| State: disabled | The input `disabled`, declared with `transform: booleanAttribute` |
| State: another part (`error`) | The input `stateInputs` names (`invalid`) |
| A text, boolean or instance-swap property (`Show label`) | `input()` (`showLabel`) |
| A slot property, or the contract's default slot | `<ng-content>` in the template |
| The contract's named slot (`emptyState`) | `<ng-content select="[empty-state]">` |
| The contract's input | `input()` |
| The contract's event (`press`) | `output()` under its own name (`press`, not `onPress`) |
| An input `x` with the event `xChange` | One `model()`, bound as `[(x)]` |
| The component | The selector `<prefix>-<last segment in kebab case>` (`cu-text-field`), the class in PascalCase (`TextField`), and the files `text-field.ts`, `.html`, `.css` and `.stories.ts` |
| The contract's `host` (`"tr"`) | The selector as an attribute on that element (`tr[cu-fund-row]`), used as `<tr cu-fund-row>` |

- **The coded table** maps each component's Figma name to its class and source file, like React's. An entry may list
  `nativeInputs`: inputs that pass a native attribute to the element inside (`name`, `autocomplete`), allowed without a
  definition or contract entry.
- **`check:parity`** reads each component's own declarations from its source and its template (React's compares the
  props the mapping derives): the exported class, the selector, each expected member in its form, every variant input
  typed `VariantValue<…>`, `disabled` with `booleanAttribute`, the slots' `<ng-content>`, no `state` input, no
  `@Input()` or `@Output()` decorator (declare members with `input()`, `model()` and `output()`, which it reads), and
  nothing declared beyond the definition, the contract and `nativeInputs`. The contract's rules are checked as for
  React.
- **`check:css`** applies the stylesheet rules to `.css` files, each string of a component's inline `styles`, and each
  static `style="…"` in a template (a `.html` file, or a `template` string in a component or a story). It also fails on
  a fixed unit in a style binding (`[style.width.px]`) and on a quoted raw value in `[style.…]`, `[style]`, `[ngStyle]`
  or `[attr.style]`. With `css.containerQueries`, it reads container conditions in `.css` files and inline `styles`
  ([Container widths](#container-widths)). An example's own custom properties count as defined as in React, in the file
  that defines them: in its stylesheet, in a component's inline `styles`, template (`[style.--cards]`) or code.
- **`angular:stub "<Figma name>"`** starts a component: the four files in `src/<file name>/` of the target's folder (or
  under `--out`), every member typed from the definition and contract (a contract input as `input<unknown>()`, for you
  to type), a template with the component's class and its text inputs, and stories with the Docs text, controls, a
  Default story and "All variants". With the contract's `host`, the selector is `tr[cu-fund-row]` and the template
  starts with what that element may hold (a row's `<td>`); for a host that needs elements around it (a row, a row
  group, a cell, a list item), the Default story renders the component inside them (`hostTemplate`), as "All variants"
  does. As written, they pass `check:parity`, `check:css` and a
  strict template type-check once the component is in the coded table. It never overwrites a file: if any of the
  four exists, it writes none.
- **`check:examples`** (with `targets.<id>.examples` on the Angular target: `folder`, `allowImports`,
  `allowClassPrefixes`) reads each example's `.ts`, `.html` and `.css` files (not its stories), as a team outside the
  design system would build the screen, from the package alone:
  - imports: only what `allowImports` lists (a name, or `"name/*"`) and the example's own files, as React's rule; a
    template or stylesheet a component names (`templateUrl`, `styleUrl`, `styleUrls`) must be inside the example;
  - templates (`.html` files and inline `template`s): an element or attribute with the code prefix (`tokens.prefix`)
    is allowed only as a component's selector, from the coded table and the contract's `host` (`cu-button`, or
    `tbody[cu-fund-row]` on its own element); anything else with the prefix (a class in `class`, `[class]`,
    `[class.…]` or `ngClass`, or text) is a component's own class name, unless `allowClassPrefixes` allows it;
  - stylesheets (`.css` files and inline `styles`): a selector may place a component by its element or attribute; a
    prefixed class is a component's own unless allowed; token custom properties (`var(--cu-…)`) never match;
  - code: a prefixed string is a class name, unless it is a component's selector name.

  It names each problem on its own line, and stops with one line when the target has no coded table.
- **Type-check** with `ngc -p <tsconfig>` and `strict`, `strictTemplates` and `noEmit`, the stories too. Foundry's
  story helpers are TypeScript in the package: list `targets/angular/stories.ts`, `targets/angular/mapping.ts`,
  `targets/storybook/stories.ts` and `targets/react/mapping.ts` under `node_modules/@mcasey10/foundry/` in the
  Storybook tsconfig's `include`, with your `definitions/`, so Angular's webpack build compiles them.
- **Storybook for Angular** (`@storybook/angular`, through `angular.json`'s builders, with `compodoc: false`) needs
  three settings, which the story helpers ([`targets/angular/stories.ts`](../targets/angular/stories.ts)) give:
  1. **Docs extractors off:** spread `ANGULAR_PREVIEW` into the options of `storybookPreview` (it sets
     `docsExtractors: false`). Without compodoc, Storybook's extractor reads the component's class name, which a
     production build minifies away, and every story throws. The Docs text comes from the registry (`docsText`).
  2. **An action for every event:** `angularArgTypes(def, contract)` gives the controls and declares each `output()`
     and each model's `<name>Change` an action. Storybook's Angular renderer binds only args that have a control or an
     action, so without one a handler (a play function's `fn()`) never reaches the component.
  3. **Forced states one level down:** `FORCED_STATES` names the host's first child (`[data-state~="hover"] > *`),
     because the pseudo-states addon forces a state only on the element its selector matches, and the host carries
     `data-state`. Focus forces both `:focus-visible` and `:focus-within` there, so a component whose focusable element
     sits inside that child (a field's `<input>`) styles its focus from the child with `:focus-within`. These forced
     states are for the eye; a play function tests hover through the style rules, as in React (Testing hover, under
     [The React target](#the-react-target)).
- **"All variants"**: `variantsTemplate({ grid: angularVariantGrid(def, contract), selector, inputs })` returns a
  story's `{ template, props }`: one column per State and one row per combination of the other variant properties,
  each cell's inputs bound from the story's props, and `data-state` as an attribute. Map axes that aren't inputs in
  `inputs` (a Content axis of `"placeholder"` becomes an empty `value`, for instance). Pass a host component's
  selector as it is (`"tr[cu-fund-row]"`): each cell then wraps the row in `<table><tbody>`, so the grid is valid
  HTML and passes axe. For a wide component, pass `stackedGrid(angularVariantGrid(def, contract), "Fund row")` as
  the grid: one variant per row, as in React.
- **Density in stories.** The opt-in density loop sets the density global on every story. A story that pins its own
  `density` global overrides it and fails the loop's check; to show a density inside a story, put that density's class
  on an element in the story's template instead.
- **The AI export's Angular block.** With `ai.codeTargets: ["angular"]`, each entry of `components.json` gets an
  `angular` block in place of React's `react` block, from the same mapping, so it says what `check:parity` checks:
  `component` (the class), `selector` (and `host`, with the contract's host), `package`, `import` and `source`; then
  `inputs` (variants with their values, properties with their defaults, State parts as `kind: "state"` with their
  values, the contract's inputs as `code-only` with their notes, and the coded table's `nativeInputs` as `native`),
  `models` (each with its `event`, `<name>Change`, and the event's note), `outputs`, `content` (the slots, a named one
  with its `select`), `states` (each Figma State value in code: `:hover`, `input disabled`, …) and `figmaOnly`.
  `check:ai` checks that each source exports its class and the target's `index` exports it. Set `mcp.codeBlock` to
  `"angular"` and the MCP server reads these blocks: `list_components` names each component's class under
  `"angular"`, `get_component` finds a component by its class, and `search` reads its inputs, models and outputs. The
  shared Icon entry is React's: an export with icons and an Angular code target stops with one line.
- **The package** (`package`, with `targets.<id>.package` in the Angular form) runs the target's `prepare` scripts,
  then the target's own ng-packagr (a devDependency of the target's folder, in the version that matches its Angular;
  Foundry has none) on the ng-package.json `ngPackage` names, with `-c` and `tsconfig` when it names one. The
  ng-package.json's `dest` must be the package's `out` (it stops with one line otherwise, and when ng-packagr isn't
  installed). Then Foundry joins `styles` into `styles.css` at the package's root (the components' own CSS is inlined
  by the compiler), copies the fonts beside `fonts.css` when `fonts` names them, rewrites `package.json` (your name,
  version, license and description, `private`, ng-packagr's entry fields, `./styles.css` and `./fonts.css` in
  `exports`, `peerDependencies`), copies the readme and license, and packs `<name>-<version>.tgz`. An application lists
  `node_modules/<name>/fonts.css` and `node_modules/<name>/styles.css` in `angular.json`'s `styles` and sets the theme
  on its root element. ng-packagr takes the entry file's folder as the compilation's root, so components that import
  files outside that folder (your definitions) need an entry file in a folder that holds both.

## The Figma plugin

Each design system has its own plugin, built into one bundle (`plugin/dist/code.js`) with its own esbuild. Its
entry, `src/main.ts`, calls Foundry's `runPlugin` with:

- its config's `designSystem`, `tokens`, `figma` and `roles` sections, its token file and version;
- its definitions, documentation registry and icon glyphs;
- the builders of its library pages, in order, and of its examples;
- its own rows of the library checks.

Tinplate's [`plugin/src/main.ts`](../examples/tinplate/plugin/src/main.ts) shows every required argument. Foundry
builds the variables from `tokens.collections` and the text styles from `tokens.typography`, and has builders for the
documentation pages (below); drawing components, and any page of your own, is the design system's code, using
Foundry's helpers (`plugin/core/helpers.ts`, `plugin/core/ensure.ts`, `plugin/core/docBlocks.ts`). The helpers
`color()`, `space()`, `density()` and `size()` find a variable in the collection of the token group `color`,
`spacing`, `density` or `size`; Foundry's own drawing takes its tokens and text styles from the config's [`roles`](#roles)
(`plugin/core/roles.ts`). `bindStroke` binds a stroke weight to the size collection's `stroke/*` variable with that
value (`stroke/control` at 1.5 binds a 1.5px stroke), and leaves other weights literal.

**The Foundations page** is Foundry's: `buildFoundations(kit, page, content, hooks)` from
`plugin/library/pages/foundations.ts`, with the words from your `FigmaContent` (`format/figma.ts`). Its sections, in
the order your words list them:

| Section | What it draws |
|---|---|
| `colors` | A color collection's tokens as swatches, one panel per mode side by side (each pinned to its mode), each swatch with its value and the alias; grouped by name prefixes you give |
| `ramps` | A ramps collection as rows of swatches |
| `typography` | Every text style with its size, line height and font style (and text case) beside a sample; optional samples per style and a note |
| `scales` | Panels of dimension tokens, each drawn as its Figma scopes say: a gap as a bar, a corner radius as a rounded square, a stroke width as an outlined sample, a width or height as a square (a bar when wider than 64), anything else as its value |
| `modes` | A moded collection that aliases others (density), one panel per mode: each token with the name it aliases and its value, then your own sample (`hooks.modeSample`, by the collection's token group) |

Tinplate's [`content/figma.ts`](../examples/tinplate/content/figma.ts) lists a `colors` and a `scales` section.

**The other documentation pages** are Foundry's too, each in `plugin/library/pages/`, with its part of your
`FigmaContent` and, where the page shows your components, hooks that draw your part. Register the ones you build in
your entry's `pages`, each named in `figma.pages`:

| Page | Builder | What Foundry draws | Your part |
|---|---|---|---|
| Read me | `buildReadme(kit, page, content)` (`readme.ts`) | Your design system's name, a line under it (`subtitle`) and the intro; then titled panels of `links` (a term, the link shown without its scheme, a note), `definitions`, numbered `steps`, or a `paragraph` with linked parts; a footer | Words only |
| Cover | `buildCover(kit, page, content, hooks)` (`cover.ts`) | One frame of your `width` × `height`: an eyebrow, your name and tagline (`designSystem`), the version in an outlined pill, a link, and a credit at the bottom left, in the text styles' font family at the sizes you give; pinned to `pinModes` (or `figma.pinModes`); set as the file's thumbnail | `hooks.montage(kit, root)`: what sits beside the name (Sterling: live components) |
| Components | `buildComponentsPage(kit, page, content, hooks)` (`components.ts`) | The page's frame and header, updated in place (never redrawn, so instances stay linked); each section's title and description (`sections`, by title); each component's usage note from the documentation registry ("Use when", "Don't use when", the full guidance), and a details line in sections with more than one component | `hooks.sections(scaffold)`: build your components into `scaffold.section(index, title)` and add `scaffold.usage(section, index, name)` after each; it returns what the later pages need (Sterling: its components). `hooks.after`: anything after the details lines |
| Guidelines | `buildGuidelines(kit, page, content, hooks)` (`guidelines.ts`) | The header; a panel per section (`scaffold.section` with a guideline's name and summary); do / don't pairs by their place in a guideline's list (`scaffold.pair`); "Related" rows (`scaffold.related`); then "Component usage" (`componentUsage`): one entry per component in the documentation registry, with a preview from the Components page | `hooks.sections(scaffold)`: your sections' rules and the examples for each pair; `hooks.icons`: the icon components the pairs take `circle-check` and `circle-x` from |
| Patterns | `buildPatterns(kit, page, content, patterns)` (`patterns.ts`) | The header; per pattern (a `PatternDoc` from your guidelines), its frame with the summary, "use" and "don't use", a composition beside its numbered notes; `scaffold.marker(p, parent, n)` puts step n's label above a region | Each pattern's `draw(p, scaffold)`: the composition, built into `p.canvas` |

Everything these pages draw with is one of your `roles`; Patterns also uses `space3xl`. The pages a design system
gives words for are the pages it registers: Tinplate registers Foundations and the Read me. Your own pages can use the
same scaffold (`plugin/library/docPage.ts`): `docPage` starts a page (its root frame, drawn where the old one stood, with
a width, a gap role, a layout or modes of its own if you pass them), `docHeader` or `pageHeader`, `section` and `panel`
draw the parts, `pageFooter` closes it, `docPageDone` logs it, `docFacts` and `words` give the name, tagline and
version your words may use, and `trackedFrame` with `markTemplate` keeps a template's frame by node ID.

Optional arguments (Tinplate leaves out all but `roles`):

| Argument | What it gives |
|---|---|
| `definitions.file`, `docs.file` | The definitions table's and the documentation registry's files, as the target names them (`definitions`, `storybook.docs`). The library checks' messages name them; without them they say "the definitions table" and "the documentation registry" |
| `roles` | The config's `roles`, for Foundry's drawing (Tinplate passes them). Without them, a builder that draws with a role stops and says which |
| `css` | The config's `css` section (its `rootOrder` and each group's `name` are read). Needed with `figma.codeSyntax.web`, which names each variable's CSS custom property; without it that build stops and says so. Tinplate passes it |
| `icons.prefix` | The icon components' name prefix: a glyph `star` becomes the component `Icon/star` with `"Icon/"`. Needed when there are glyphs; the library checks skip the components it names |
| `linkInstances` | Which instances hold link text, for `followLinkStyles` and the check after a build that link text in instances follows its component: `sets` (instances of a component set, `{ set, text }`) and `byLayers` (instances of a component with all of these layers among its direct children, `{ layers, text }`); `text` is the link text layer. The first rule that fits wins. Without it, no instance's text is a link |

Before anything is built, `runPlugin` checks that every page the registry builds (`pages`) is one of
`figma.pages`. If one isn't, the run stops at once and the notification says which page.

The manifest is yours: give the plugin its own name and id (`check:plugin` compares them with `figma.plugin`) and
no network access (`"networkAccess": { "allowedDomains": ["none"] }`).

**Documentation links.** "Build library" gives each published component a documentation link: to its Storybook Docs
page, or, when the links point into the Figma file, to its entry on the Guidelines page. In Figma a component's
documentation link shows in Dev Mode, not in Design mode's properties panel; Design mode shows the component's
description in Assets, when you click it. A link into the file needs the file's key, and Figma gives a plugin the
key only when its manifest sets `"enablePrivatePluginApi": true`, so `check:plugin` fails without it. Guidelines is
redrawn on every build, so its entries get new node ids and every link into it changes with them: compare two
builds' fingerprints with each file's key and node ids normalized.

**How builds stay safe.** Rerunning a build updates everything by name and never duplicates it:

- Components, variants, layers and properties are found by name and updated in place, so every instance stays
  linked and keeps its overrides. Layer names are an API: renaming one resets that override on every instance.
- To rename a component, variant value or property, use the rename support in `plugin/core/ensure.ts`
  (`previousNames`, `legacyVariantName`), which renames the existing node.
- `figma.redrawnPages` lists the pages your builders delete and draw again on every build; the link check skips
  them. Foundry's page scaffold redraws a documentation frame at the spot where it stood (`docPage`), and tracks
  template and example frames by node ID (`trackedFrame`), so a duplicate a designer makes is never touched. Your
  builders should do the same.
- A design system with no components yet has no `figma.componentsPage` (nor `figma.componentPages`): "Build
  library" then applies no documentation links, and its checks cover the variables.
- A link check records every instance before the build and compares after: any instance that lost or changed its
  main component is reported.
- Every fill, stroke, padding, gap and radius is bound to a variable. Bind a focus ring as an absolutely
  positioned layer so it never shifts layout.
- Never write a text decoration on a layer bound to a text property: Figma copies it, with that variant's text
  style, to every variant that shares the property. Put the decoration in a text style instead.

**Building it.** In the plugin's folder, `npm run build` (Tinplate's: `esbuild src/main.ts --bundle
--outfile=dist/code.js --target=es2017`). In the Figma desktop app, **Plugins → Development → Import plugin from
manifest…** and choose `plugin/manifest.json`; then run its menu commands. Figma loads the bundle fresh on every
run.

**Build in a duplicate file first.** Never try a change on the file you publish from. Duplicate it, build there,
read the notification (its checks must pass and the link check must report no changed instance), and look at
what changed in every mode. When a change should leave the Figma output alone but changes the bundle, prove it:
fingerprint the duplicate before and after the build (`figma:fingerprint`) and compare; every row must match.
Only then build the published file.

**Reading a file through Figma's MCP server.** Code an AI tool runs through Figma's MCP server (a fingerprint, a
read-only check) runs with `figma.skipInvisibleInstanceChildren` set to `true`. A hidden layer inside an instance
is then out of reach by every route: `children`, `findOne`, `findAll`, `findAllWithCriteria` and `getNodeByIdAsync`
all skip it. A main component's own hidden layers are still there, and a plugin run (Build library, its checks)
sees every layer. A read that needs the hidden layers inside instances sets `figma.skipInvisibleInstanceChildren =
false` first: the setting belongs to that call, not to the file, and changes nothing in it. `figma:fingerprint`'s
code leaves it as the server sets it, so its rows have no hidden layers inside instances; compare fingerprints made
the same way. Its code also reads each library page twice and counts only the second reading: in Figma, the inner
layers of an instance that are hidden in its main component have been seen to appear only once something has read
them, so a first reading can miss layers that a second finds.

### Opt-in parts of the plugin

Each part below is off until the config names its key or your code calls it. A design system that does neither builds
exactly as before: the same pages, console lines and notification. Tinplate opts in to all of them, so its
[config](../examples/tinplate/foundry.config.json), [`plugin/src/components.ts`](../examples/tinplate/plugin/src/components.ts)
and [`definitions/docs.ts`](../examples/tinplate/definitions/docs.ts) show each in use.

**Component pages by category** (`figma.componentPages`, instead of `componentsPage`). Each component goes on the page
of its category: the folder of its name (`"Data/Fund row"` is in `Data`), or, for a name with no folder, the page
`categories` gives it (Tinplate's `"Button": "Actions"`). `check:plugin` plans the pages from the definitions table and
names each fault: both page keys set, a category with no page, a page with no component, a component page that isn't a
library page or is redrawn. In your Components builder, `scaffold.section(index, title, page)` puts a section on its
page. A component found on another component page or on a `previous` page is moved into its section, never recreated:
it keeps its id, its key and every instance's link (the link check counts it kept, and its console line adds "N moved"
only when N > 0). Frames you made beside a component move with it through `ensureFrame(…, { previousParents })`
(`scaffold.previous()` gives the old sections). A `previous` page left with only the scaffold's frames is deleted; one
still holding anything else is kept, with a warning: a designer's own frame is never removed.

**The annotated layout** (`componentPages.layout: "annotated"`). Each section gets three parts, all updated in place:

- a **header card** (`scaffold.header(section, index, name)`, the frame "Header/<name>") in place of the usage note:
  the category, the status, "built from" (the main components of the set's nested instances, read from the build, so
  it never drifts), the variants, a summary, "Use when" and "Don't use when", and the guidance link, the section's only
  link;
- an **examples row** (`scaffold.examples(section, index, name)`, "Examples/<name>"), which your builder fills with
  named instances: annotations point at them by name;
- an **annotation block** ("Annotations/<name>"), for a component whose documentation entry has `annotations`.

The words (`components.header`, `examples`, `annotations`, `statuses`) are in your `FigmaContent`.

**Annotations** are an optional field of a documentation registry entry (`ComponentAnnotations`, in
[`format/docs.ts`](../format/docs.ts)), not of the definitions: they're documentation, and the definitions stay the
contract the parity checks compare with code. An entry gives its `status` (one of `components.statuses`), a `summary`
of one or two sentences, the `example` its markers sit on, 3 to 6 `markers` (each a layer path from the example's root,
`"Name#2"` for the second layer of a name, and a note), 2 to 3 `settings` (each a property or variant property of the
definition), a do / don't `pair` of examples, 1 to 3 `accessibility` lines, 1 to 3 `wording` lines, and optionally a
`guideline`, where the card's link points. Each note is one line of at most 120 characters. The block draws numbered
markers above a copy of the example (their lines stop above its top edge), the notes, the settings, accessibility and
wording, and the pair, each side with a check or cross glyph and its word, so color is never the only signal. The
lists are 32 times their font size wide on every component, rounded up to 8 px (384 px at 12 px, 448 at 14: about 70
characters a line), so the block is never narrower than that plus its padding, and a wide component's notes don't run
on; each do / don't note is as wide as its example, but at least 280 px and at most the lists' width (`notesWidth`,
`annotationWidths`, `plugin/core/plan.ts`). Nothing is written to Dev Mode's annotations. `check:docs` checks the counts, the notes' length, the summary and the settings;
the library checks walk each marker's path in the built example and name the step where it stops (a wrong name, a
hidden layer). A "Don't" example is a deliberate misuse: your own check rows skip anything inside a frame named "Don't"
(`isDontExample(node)`).

**The test page** (`figma.testPage`): the last library page, never redrawn, for checks such as a theme-and-density grid.
`scaffold.test(name)` gives the frame "Test/<name>" on it. It holds instances only: a library check fails if a main
component sits there (Figma publishes components, not pages).

**Web code syntax** (`figma.codeSyntax: { "web": true }`). Every published variable's Web code syntax, which Dev Mode
shows a developer, becomes its CSS custom property, written as `var(--tin-space-container-480)` by the rule
`tokens:css` uses (`tokens.prefix`, each group's `css.groups` name). It's written only where it differs; an unpublished
variable's is removed. Pass the config's `css` to `runPlugin`. `check:plugin` fails if a published collection's group
has no CSS name (no `css.groups` entry, or not in `css.rootOrder`). The build adds one console line,
`Web code syntax (CSS custom properties): 15 published variables, 0 written`, which names any variable whose code
syntax differed (edited by hand in Figma, say) before it was rewritten; a library check then confirms every published
variable's equals its CSS name and no unpublished one has any. Figma keeps code syntax through every later edit of the
variable (its value, description, scopes, name), so a rebuild with nothing changed writes none.

**The build names its file** (`figma.plugin.nameFile`): the first console line and the notification start with the
file's name, so a build's record says which file it ran in.

**Exports for your specs**, each used only if you call it:

| Export | What it does |
|---|---|
| `relayoutVariants(set, columnProp)` (`plugin/core/ensure.ts`) | Lays a set's variants out again by the rule `ensureComponentSet` uses. Call it after you add content that grows variants once the set exists (slots made after the set): otherwise a first build leaves the grown variants overlapping the rows below until a rebuild |
| `resetInstance(instance)` | `removeOverrides()`: layer, size and nested-instance overrides go; the content of the instance's own slots and its own property values stay (content it holds in a nested instance's slot goes: see [Composites](#composites), "Don't reset an instance that holds content in a nested instance's slot"); the instance's own name is written again (the reset gives it its main's name). Then write every property and value you mean (`setProps`), so a rebuild leaves a preview exactly as the plugin writes it |
| `mainOf(instance)` | The instance's main component, read with `getMainComponentAsync` (dynamic-page refuses the synchronous `mainComponent`) |
| `isDontExample(node)` (`plugin/core/helpers.ts`) | True inside a frame named "Don't": for check rows that read instances |

A check row (`ComponentCheck.problems`) may return a promise, so it can read each instance's main where it walks it,
with `mainOf`; the library checks await it. Synchronous rows work as before.

**To opt in:** add the keys to `foundry.config.json` and run `check:config` and `check:plugin`; give the words the new
parts draw in your `FigmaContent`; for the annotated layout, fill each examples row with named instances and add
`annotations` to the entries you want annotated (`check:docs`); for Web code syntax, pass `css` to `runPlugin`. Then
build in a duplicate file first: the first build moves components and draws the new frames, and the rebuild must
create nothing.

### Opt-in layouts (pre.11)

Seven more `figma` keys, a role, and three exports for the cover, each off without its key: with all of them off, the
plugin draws exactly what it drew before (the same operations on the document). Every number they write comes from a
pure function in [`plugin/core/plan.ts`](../plugin/core/plan.ts), tested by `test:plugin`, and each has a library check
(`plugin/library/pre11Checks.ts`) whose pure core is tested with the cases that must fail. `check:plugin` checks the
keys together (`pre11ConfigProblems`): sections, cards, the two-column block and variant labels need
`componentPages.layout: "annotated"`; guidance in sections needs the sections; page groups list `figma.pages` exactly.
It also names, one line for each, every role a switched-on layout draws with that `roles` doesn't define
(`layoutRoleProblems`, from `LAYOUT_ROLES`; text-style roles only when the design system has text styles; the cards
need `card` or `panel`), so a missing role stops the check, not the build. A test keeps `LAYOUT_ROLES` in step with the
roles `sections.ts` and `cards.ts` name.
Tinplate turns on every one it can show (it has no cover and no Guidelines page).

| Key | What it draws | Library check |
|---|---|---|
| `componentSections: true` | Each component's documentation in its own top-level Figma section, named after its leaf name ("Fund row"), 40 px at the sides and bottom and 72 at the top around its row, 160 px apart under the page frame (`sectionPlaces`); the section is filled with the `surface` role and pinned to `pinModes`. The row: the title, then the guidance column and the right column (the set, the examples row, the annotation block), 64 px apart; the title `space2xl` over the columns, the cards `spaceXl` apart, the right column's parts `space3xl` apart. `scaffold.section()` returns the right column; the header card or cards go in the guidance column. The set, and pre.10's examples row and annotation block, are moved in, never recreated; your own frames move with `ensureFrame(…, { previousParents: scaffold.previous(title) })`, which also gives pre.10's section frames on the page, and an emptied one is removed (Figma won't hold a section in a frame, and a section appended to one stays on the page without a word). The page frame holds "<Category> — Contents" (`components.contents.heading`, with `{category}`), the page's intro at 720 px, and one line per component: its name (200 px), linked to its section, and its one-line description (520 px) | Each documented component in exactly one section of its leaf name, at the page's top level, its id the one it had before the build; sections don't overlap; every contents line a NODE link to its section |
| `guidanceColumn: "cards"` | Four cards in place of the header card, each only when it has something: Description (the summary, then category, status and built from), Definition (the variants with a note per value, a foot line, the properties, then parts, behavior and layout as bullet lines), Usage guidance (use when, don't use when, related) and In code (its bullet lines, then the Storybook link when the documentation links point there). Label and value pairs are two columns (`CARD_LABELS`): the facts and the usage lines with a muted label 120 px wide; in the Definition, under small muted sub-headings (`variants`, `properties`, `parts`, `behavior`, `layout`), an axis with notes (its name in bold above) and the properties as tables with a hairline above each row, the value or property 200 px wide (an axis without notes is a bullet list). A property with a note shows its type name after it (`propertyTypes`); the others are grouped by type, a row a type, their list under the type's name when it doesn't fit beside it on one line (`rowStacks`). The value fills the rest, `spaceXl` from its label. Cards have `spaceXl` padding and `spaceMd` between their parts. Their words: `components.cards`; their fill: the `card` role, else `panel`. The registry's optional `definition` and `code` (format/docs.ts `DocDefinition`) fill them; without `definition` the card lists the variants and properties from the definitions, then `details` word for word (`guidanceCards`). `check:docs` checks each `definition` (`definitionProblems`: every note names a real value or property, no empty line, each value and property shown once) | The cards are this build's, from the registry: each text (a two-column block read as its rows, "label, tab, value"), its bullet lines (Figma resets them when the characters change, so they're written after the characters on every build) and its width |
| `annotationLayout: "two-column"` | The annotation block's notes beside numbered circles, 448 px wide, on the left; key settings, accessibility and wording in a right column that starts at the example's center line, never closer than 32 px to the notes, 448 to 720 px wide (`annotationColumns`); key settings as two columns, each property 160 px wide and strong, then its note, a hairline above each row; do and don't stacked under a wide example, side by side for a tall one. No center line is drawn | The right column starts where `annotationColumns` says, within 1 px |
| The registry's `sideMarkers` (in `annotations`, 0 to 6) | Markers down the example's left side in a 40 px strip beside the copy, each at its layer's vertical center (`markerEdges`), numbered after the top markers; their notes follow. `check:docs` checks them with the markers | Each side marker's path walks to its layer, as the top markers' do |
| `stackSetsWiderThan: <px>` | A set whose variant grid would be wider is laid out in one column (`stackedColumnProp`) | Every set's variants don't overlap and sit inside its 16 px padding (`setLayoutProblems`) |
| `variantLabels: true` | Each component in a frame "Variants/<name>" (no auto layout) with a "Labels" frame redrawn on every build: the column property's name and a label above each column, 24 px over the set; the row properties' names in the corner and a label left of each row, 12 px from the set, level with the row's top line; a row of several properties reads "Axis=value, Axis=value"; a single variant gets none (`variantLabels`). When a column's label would come closer than 8 px to the next column, the column labels alternate over two lines, each still at its column's start (`columnLabelsCrowded`). The set is moved in, never recreated | Each component in its Variants frame; its labels are the definitions', each column label at its column's start and each row label centered within its row, none over the set, no two overlapping |
| `pageGroups: [{ label?, pages }]` | The library pages in groups: a page divider before each group after the first, and an empty label page "❖ <LABEL>" before a labelled group of two or more pages (`pageOrder`). Dividers are matched by position: one found further on is moved up, else one is made | The page list starts with the planned order; every label page is empty |
| `guidance: "sections"` | Each component's guidance lives in its section: the Guidelines page draws your own sections only (its hook), no "Component usage", and a documentation link to a component's guidance (`{ page: "Guidelines", component }`) opens its section | Every documented component's guidance column is in its own section; a link into the file opens that section |

**The cover** (`plugin/library/pages/cover.ts`), for your `montage` hook: `placeScaled(root, instance, { right, vpad,
height? })` scales a fresh instance to the cover's height less `vpad` above and below with `rescale` (so it stays
linked; `rescale` multiplies, so an instance already scaled is refused) and puts it `right` from the right edge
(`scaledPlacement`); `callouts(kit, root, instance, parts)` gives each `{ layer, label, line? }` a numbered 32 px circle
at the layer's vertical center, a 40 px line to the card and a right-aligned label (and a muted line) 440 px wide on
the left (`calloutPlaces`; a callout that would reach the title block, as far as its widest line reaches (`reachRight`),
is a library-check failure). The cover's `tagline.wrap: true` (in its words, `CoverContent`) sets the tagline at
`titleWidth`, so it wraps inside the title block instead of running at its natural width; without it the tagline is as
before. The cover's library check confirms its size, that the instance is linked, and that every callout found its
layer.

### Reading a build's console

A build is judged by the plugin's own lines: those starting with its `logPrefix`, the run report, and the notification.
Figma writes its own messages to the same console: connection drops and reconnects (MultiplayerSession, afterJoinEnd
PageSyncing, with an avatar CORS line and a wasm stack), `[jsvm-cpp] main called …`, `Unrecognized feature:
'local-network-access'`, LaunchDarkly, `[Local fonts] using agent`, and `Canvas2D: Multiple readback operations using
getImageData are faster with the willReadFrequently attribute set to true` from its renderer. None of them comes from
the plugin, and none changes a result; a build whose own lines are as expected is fine with any number of them.

When you write down what a build should do before running it (an expected list), follow every change to every place
it shows:

- every words or documentation change since the last build, to every page that draws it: the component pages' usage
  notes or header cards as well as Guidelines;
- every changed main component, to every instance of it on every page, Guidelines' previews included;
- the size overrides Figma records on an instance that grows (a wrapping sentence makes `height` and `width` overrides
  appear), which a fingerprint lists.

## Composites

A composite is a component built from others: a table row that holds a checkbox, an amount input and a badge, or a
dialog that holds buttons. Nothing about nesting goes in the definitions: each component's definition lists only its
own variants and properties, and the library checks compare each set's own properties. Nesting lives in the plugin
specs and in the code templates.

**In the plugin specs.** Build the leaves first and pass their sets to the composite (Sterling's Dialog takes
Button's and Icon button's). In the composite's spec:

- **Nested instances.** Place one with `ensureInstance(parent, name, variantOf(set, props))`: the next build finds it
  by its layer name, so keep the name stable. Set its properties with `setProps`, which writes only values that
  differ. Values set on a nested instance inside the component reach every instance of the composite as their
  defaults, not as those instances' overrides.
- **Exposed instances.** Mark a nested instance a designer should set from the composite's instances with
  `isExposedInstance = true`: its properties then show in the properties panel under the composite's own. Exposure
  is only about the panel; a plugin can set any nested instance's properties.
- **What a property can reference.** A component property can reference a layer of the component itself, or a
  nested instance itself (its `visible`, or its `mainComponent` for an instance-swap property), but never a layer
  inside a nested instance: Figma refuses ("Cannot set component property references on instance sublayer"). To
  change something inside a nested instance from the composite, expose the nested instance, so its own properties do
  it, or show, hide or swap the nested instance whole. `reference()` finds its layer by name anywhere in the
  component, so give it the name of a layer of the component or of a nested instance, never of a layer inside one.
- **Slots.** `createSlot()` makes a `SLOT` layer, 100 × 100 and fixed, with no auto layout until you give it some,
  and Figma adds a slot property for it by itself, with no default. Name the layer and give it its default content
  (Sterling's Dialog body). Content a designer places in an instance's slot isn't one of its overrides.
- **Variants and modes reach inside.** A variant property set on a nested instance swaps its layers for the other
  variant's, and a text override on it survives the swap. An explicit variable mode on an instance (Density
  Compact, say) reaches every nested instance, and their sizes follow.
- **Ids.** A layer inside an instance has a composite id (`I<instance id>;<the layer's id in its main>`, one part per
  level), and a slot's default content is given new ids once the slot is edited. Never store or compare these ids
  across builds, and never key anything by a slot-content node's id even within one build: in the build that places
  rows in an instance's slot, the slot's `children` give the rows' plain ids while a page search
  (`findAllWithCriteria`) gives composite ids for the same rows (from the next build, both give the composite ones).
  A cache filled by one route and read by the other misses on first builds only. So a check reads each instance's
  main component from the node it walks (`mainOf`, in an async check row), never through ids gathered elsewhere.
- **Moving components.** A component or component set moved to another page, or into a frame there, keeps its id,
  its key and every instance's link, so moving is safe for a published library (Foundry's component pages by category
  move them this way).
- **Resetting an instance.** `removeOverrides()` removes layer, size and nested-instance overrides, and keeps the
  content placed in its slots and the instance's own component property values. So a plugin that resets a preview
  still writes every property it means (a value set by hand would survive the reset), and needn't refill its slots.
  When slot content sets an instance's size, `height` and `width` stay listed among its overrides. It also gives the
  instance its main component's name back ("Kind=primary, State=default" for an example named "Primary"), so a plugin
  that finds its instances by name writes the name again after the reset (`resetInstance` does).
- **Don't reset an instance that holds content in a nested instance's slot.** What a reset keeps is the content of the
  instance's *own* slots. Content it holds in a slot of an instance nested inside it (its own copy of that slot's
  content, such as words written into a nested menu) is an override, and the reset removes it. In some long-lived
  files, never in a clean one, Figma then went on listing the removed layers in that slot, after an `await` and in the
  next build as well, and the build failed when it read them ("The node … does not exist"). The cause isn't known, and
  a fresh file doesn't show it, so a test there proves nothing. For such an instance, write only the words that differ
  and don't reset it, as builds did before resets were used. The cost: a hand edit inside that nested slot survives a
  rebuild.

**In code (Angular).** A composite's template uses its children's selectors. `check:parity` reads each component on
its own, so a composite's parity covers only its own members. When a composite's meaning depends on its element, as
a row's does in a table, give its contract a `host`:

- `host: "tr"` makes the selector `tr[cu-fund-row]`: the application writes `<tr cu-fund-row>` in its own `<tbody>`,
  and the browser and screen readers see one real table, with its row and column headers. `host: "table"` does the
  same for a table (`table[cu-lot-details-table]`): its template starts with its `<thead>` or `<tbody>`, and it can
  take its rows through `<ng-content>`.
- `check:parity` wants that selector, and `angular:stub` writes it, with a template that starts with what the
  element may hold (a row's `<td>`; a table's `<tbody><tr><td>`) and no `display` on the host, which keeps its own.
- The "All variants" story wraps each row in `<table><tbody>` in its cell (pass the host selector to
  `variantsTemplate`), so each cell is valid HTML and passes axe. Any other story of the component does the same with
  `hostTemplate(selector, argsToTemplate(args))` (`argsToTemplate` is Storybook's): `<table><tbody><tr cu-fund-row …>`
  for a row, and a row group (`host: "tbody"`) in a `<table>`. `angular:stub`'s Default story is written that way.
- A component without a host keeps its element selector (`cu-button`), and every output is as before. React ignores
  `host`.

**Testing plugin code without Figma.** Foundry ships no mock of Figma's plugin API. If you test your plugin against
one, trust it only on paths a real Figma run has exercised: a mock easily differs from Figma on exactly what
composites use. A mock written for one design system, for instance, at first:

- always gave a file key, so a manifest without `enablePrivatePluginApi` passed;
- copied nested instances as plain layers with plain ids, with no exposed instances, no slots and no overrides;
- accepted a property reference on a layer inside a nested instance, which Figma refuses;
- stored a variant change on a nested instance without swapping its layers;
- resolved no variable modes, laid nothing out and had no font metrics, so sizes and widths came from formulas;
- kept documentation links' targets fixed, where Figma's change with every redrawn Guidelines page;
- didn't copy a text property's default onto the layers bound to it.

And these are Figma's facts that such a mock must follow, each learned from a real build (Foundry's CI has no Figma,
so it can't check them):

- **Dynamic-page refuses synchronous reads.** Under `"documentAccess": "dynamic-page"`, a synchronous call such as
  `instance.mainComponent` throws; use `getMainComponentAsync()` (`mainOf`) and the other `…Async` reads.
- **Slot content has composite ids.** Content placed in an instance's slot is inside the instance, so its ids are
  composite (and plain ones through the slot's `children` in the build that places it: see Ids, above).
- **The sandbox has no `Intl`.** `toLocaleString` ignores its locale and options there, so format numbers and dates
  yourself.
- **A frame can't be 0 tall.** A width or height below 0.0001 is stored as 0.0001; a layer meant to take no space is
  hidden or removed instead.
- **An instance draws a variable-bound paint at the variable's alpha.** A stroke or fill bound to a color variable is
  drawn in an instance with the variable's color and alpha, not the paint's own opacity; for a translucent line, bind
  a translucent variable.

When a spec does something new, run a small probe plugin in a throwaway duplicate of a file first (one such probe
built a single composite with each of these), and read what Figma did before teaching the mock.

## The checks

Foundry's checks fall into four groups:

- **Tokens:** `contrast`, `check:tokens`, `check:diagrams`.
- **Definitions against outputs:** the plugin's library checks (in Figma), `check:parity`, `check:ai`,
  `check:docs`, `check:docs-sync`, `check:plugin`, `mcp:test`.
- **Code quality:** `check:css`, `check:examples`, `check:a11y`, `check:interactions`, `check:site`,
  `check:excerpts`.
- **What you publish:** `check:urls`, `check:terms`, `check:paths`, `check:decks`, `check:release-date`,
  `check:demo-session`.

Run them all before every commit, and in CI on every push. The ones marked *Chrome* need a browser. Foundry's
own CI runs Tinplate on Linux with Node 20.20.2 and Node 24.22.2, the Angular target's tests
(`npm run test:angular`, on Pewter, a made-up design system written to a temporary folder), its pure tests
(`foundry test:plugin`: the plugin's page planning, variant grid, annotations, header card and Web code syntax, and
the code targets' container conditions and stacked story grid), which need no design system and no Figma, the
website's tests (`npm run test:site`: the article format and its renderer, the build diagrams, the page shell,
`site` without a token reference, `site:serve` and the Storybook scan, against Tinplate's config and made-up design
systems), and the release tools' tests (`npm run test:release`: `demo:kit`, `demo:extract` and `check:demo-session`, in
made-up design systems, and the helper that writes and removes those). It also builds Foundry's own website and runs
`check:site` on it.

**Term and path lists stay outside the repository.** `check:terms` fails if a banned term appears anywhere, or a
restricted term outside the files allowed to hold it, in every text file and the built site. `check:paths` fails
on a local path (a drive path, a share, a home or user folder) or your user name, except inside the folders you
allow. The lists are plain files, one entry per line, that you keep somewhere outside the repository, so the
check itself never publishes what it looks for. Give them by argument or by environment variable, as
`checks.terms` says:

```bash
foundry check:terms --banned <list file> --restricted <list file>
```

```bash
foundry check:paths --allowed-folders <list file> --user-name <name>
```

With `"environment": "TINPLATE_BANNED_TERMS"` in the config, setting that variable is enough. `check:terms` never
prints a term it found. `check:decks` reads the banned list the same way.

**The built Storybook, too** (`site.storybook.scan: true`). A Storybook's builder can write the build folder's path
into its bundles and source maps (a module named after a path, an entry's absolute `require`), which the repository's
files don't show. With `scan`, `check:terms` and `check:paths` also read the built Storybook's `.html`, `.txt`,
`.json`, `.css`, `.js`, `.mjs` and `.map` files, and their summary says "with its Storybook (N files)". There, a term
counts only as a whole word (the same letters inside a longer word of Storybook's own code don't), and `check:paths`
also finds a module named for its path (`<drive>_Users_<name>_`); it doesn't count a drive letter after a backslash, the
browsers' fake path, a single backslash after a colon in a script or JSON (a string's escape), or a "share" whose
backslashes aren't doubled. Build the Storybook you scan in a folder your allowed list names (CI's is the runner's),
as with every other local path. Without `scan`, or with `false`, the built Storybook isn't read.

**Writing the words.** Write for the person who uses the component, in plain words. A description is one
sentence saying what the thing is; "use" and "don't" say when to choose it and what to choose instead. Name things
the way Figma shows them: the property (`Show icon`), the value (`State = focus`). Use made-up data everywhere:
names, records and addresses (`example.com` is reserved for examples).

## Releases

A release changes the version, regenerates what carries it, and sets the date last.

1. **Choose the version.** For a design system, what matters is what happens to a file that already uses it:
   - major: existing instances lose something or change meaning (a removed component, variant, property or token;
     a renamed layer that instances override; a property value that now means something else). A rename done
     with the rename support keeps instances linked but still changes the name people and code see: major;
   - minor: something new, and nothing existing changes (a new component, variant, property, token, guideline or
     pattern);
   - patch: a fix that keeps the same components and names.
2. **Set it** in `versionFrom`, in each of `versionedParts`, and in the token file's `$meta.version`.
   `check:tokens` fails if they disagree.
3. **Write the changelog entry** under the heading `## [<version>] - <placeholder>` (Tinplate's placeholder is
   `DATE-TO-COME`). The AI export copies the version and date from it.
4. **Regenerate:** `export:ai`, `mcp:build`, `docs:sync`; commit the result.
5. **Set the date last:** replace the placeholder in the changelog, regenerate again, and run every check.
   `check:release-date` fails while the placeholder is anywhere in `release.placeholderFiles`; it must pass before
   a push.
6. **Build the Figma file** (duplicate first, then the published file) and publish the library from Figma.
7. **Tag the release** and attach what users download: the package tarball and the MCP server, named as
   `release.assets` and `mcp.releaseFile` say.

Foundry's own versions follow semantic versioning too. While it is 0.x, a minor version can change the config or
content formats; its changelog says how to adapt.

## Designing a new component

A design system following one set of definitions still needs someone to design each component. This section is
the process, step by step.

### Where the source lives

A Figma-first flow designs in Figma and then rebuilds the result in code. With Foundry you define first, and both
sides follow the definition. Either way an AI tool can do much of the building: an AI coding tool on the
definitions and code, or an AI assistant inside Figma in a Figma-first flow. The difference is where the source
lives. A Figma-first flow keeps the Figma file as the source and keeps code in step by hand. With Foundry the
design system keeps one set of definitions, its plugin builds the Figma library from them, its React or Angular
components follow them, and checks fail when the two drift.

The strongest version combines both: shape the component in Figma, by hand or with an AI assistant there, capture
the result as the definition, then build both sides from it and check them.

### Who designs the visuals

In Sterling so far, an AI coding tool (Claude Code) proposed each component's visuals as plugin code that draws
it, and the maintainer directed and approved them in review; nothing was sketched by hand first. That works for
conventional components with well-known patterns: a numeric input, a date field, a toggle. For anything visual,
new or distinctive (a date picker's calendar, say), a designer draws it first.

Two kinds of designer are involved, and they are often different people. A product designer working on a product
shouldn't have to invent the component library at the same time. A component designer (visual craft) and an
interaction designer (behavior) are often different specialists too. An AI tool can speed up the component work,
possibly at some cost to visual quality: review its renders closely.

### The steps

1. **Start from a need in a screen.** Design the screen and list what the design system doesn't cover. Keep the
   needs in one place, a backlog, with a path from the backlog to a proposal.
2. **System component or one-off?** If it's general, or likely to be needed in more than one place, it belongs
   in the design system. Otherwise it stays in the screen. Promote a one-off when a second screen needs it: propose
   it as in step 4, then replace the copies with the system component.
3. **Design the visuals.** Choose one of two modes:
   - *A designer draws first* (the default for anything visual or new). The designer explores in a Figma working
     file, never the library file: the plugin rebuilds the library and would overwrite it. Review and agree the
     design there.
   - *An AI tool proposes, a designer directs* (for conventional components). The AI tool builds a first version
     from the spec; the designer reviews renders and asks for changes. One option, not yet tried with Foundry: an
     AI assistant inside Figma produces the first version in the working file, so the designer can adjust it on
     the canvas.
4. **Write the spec.** Its purpose, and when to use it and when not to; its anatomy, variants, properties and
   every state; keyboard behavior and accessibility; its content (long text, large numbers, empty values); any new
   tokens. Until you keep specs elsewhere, the definition, the contract and the documentation entry together are
   the spec.
5. **Capture the design as the definition.** Write the definition, the contract, the documentation entry and any
   tokens (with descriptions and contrast rules). An AI coding tool can read the designer's Figma frame through
   Figma's MCP server and draft the definition, the plugin spec and the code from it; the designer reviews the
   draft.
6. **Build both sides.** The Figma component through the plugin, built in a duplicate file and fingerprinted; the
   coded component (React, or Angular from `angular:stub`) with stories for every state and its entry in the coded
   table and the public API. Then
   regenerate: `export:ai`, `mcp:build`, `docs:sync`.
7. **Check.** `check:parity`, `contrast`, `check:css`, `check:a11y` in every color mode, `check:interactions`,
   `check:docs`, `check:ai`, `mcp:test`, and the plugin's library checks. Compare the plugin's component with the
   designer's drawing, and the coded component's "all variants" story with the Figma variant set.
8. **Validate in a screen.** Use the component in the screen that needed it, in Figma and in code. Optionally, test
   whether its guidance is clear: give an AI tool only the package and the MCP server and ask it to build the
   screen (the demo kit is made for this).
9. **Release** it as a minor version.
