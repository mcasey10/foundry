# Foundry

Foundry is a set of command-line tools for keeping a design system's Figma library and its coded components in
step. A design system keeps one set of definitions: its tokens, a table of its components' variants and
properties, its documentation and guidance. A Figma plugin built on Foundry's machinery builds the Figma library
from them, the React or Angular components (which you write) follow the same definitions, and Foundry's checks fail if
the two drift.

A design system describes itself in one file, `foundry.config.json`, at its root. Foundry's commands read it and
assume no name, prefix or token collection of their own.

## What Foundry is, and what it isn't

Foundry is:

- the commands that write the token CSS, the files and MCP server for AI tools, the website and the code
  package, and the checks that hold the Figma library, the code and the files for AI tools to the definitions;
- the machinery a design system's own Figma plugin runs on: variables, text styles, building components in
  place by name, the run report and the library checks;
- a config format and a set of content formats (plain TypeScript types) for the words a design system writes.

Foundry isn't:

- a component library. It has no components, styles or visual design of its own, and it doesn't draw your
  components: your plugin code draws each one in Figma, and you write each one in React or Angular;
- a code generator for components. `check:parity` compares your React or Angular components with the definitions; it
  doesn't write them. For a new Angular component, `angular:stub` writes only the starting files;
- a hosted service or an npm package. You install it from its Git repository, and it runs on your machine and in
  your CI.

## Who it's for

Someone making or maintaining a design system that has a Figma library and React or Angular components, and who
wants both to follow one set of definitions, with checks that say when they don't. You'll need to be comfortable with
Node, TypeScript, Git and a terminal, or to work with an AI coding tool that is. Foundry was designed and built
with Claude Code, under my direction. You can use it with or without one.

## What it builds from a design system's definitions

| From | Foundry builds or checks |
|---|---|
| The token file | The token CSS (custom properties, one selector per mode, text style classes); WCAG contrast of every listed pair in every mode; a description for every published token; versions that agree; diagrams in the token colors; the Figma variables and text styles (through your plugin) |
| The component definitions and contract | The variant and property structure of each Figma component (through your plugin); the parity check of your React or Angular components; the components' entries in the AI export |
| The documentation and guidance tables | Figma descriptions and documentation links; the AI export's guidance; the MCP server's answers; the generated parts of your documents |
| Your words, in content modules | The AI export, llms.txt, the MCP server's descriptions and replies, the website's pages (article pages among them, with drawings in the site's colors) and the token reference |
| Your config, package.json files and CI workflow | Two diagrams of how the design system is built and used, Build 1 and Build 2 in detail, for a How it's built page; every command, folder and file they show is checked when the page builds |
| Your React target | The package tarball; checks that CSS uses tokens only, that examples use only the public API, that every Storybook story passes axe in every color mode, that play functions pass, and that every component has its Docs page |
| Your Angular target | A new component's four files, typed from its definition and contract (`angular:stub`); the package tarball, built by your own ng-packagr with the token CSS and fonts added; each component's block in the AI export (selector, inputs, models, outputs, slots); checks that each component declares what its definition and contract give it, that its CSS, inline styles and templates use tokens only, and the same Storybook checks as React's |
| The repository | Checks that every address is written once, that no banned term or local path is committed, that the release placeholder is gone, and that no slide deck (`.pptx` or PDF) holds a banned term or a local path in its text, speaker notes, comments or metadata, or names an author, editor, company or manager in its metadata |

## Limits today

- **Version 0.x.** The config format (format 1) and the content formats can still change between minor
  versions. Pin a tag, and read the changelog before you move to another.
- **Three design systems built with it so far, all by one person.** Sterling, a design system for data-dense
  applications, in React; Copper, a design system for investment account screens, in Angular; and Tinplate, the small
  made-up design system in this repository's `examples/tinplate/` (not in the package).
- **Two code targets: React and Angular.** The contract format uses target-neutral names, and each target has its
  mapping (`targets/react/mapping.ts`, `targets/angular/mapping.ts`). Angular is newer: `package` builds its tarball
  with the design system's own ng-packagr (never Foundry's), the AI export and the MCP server describe its components,
  and `check:examples` reads its example screens (their imports, and the components by their selectors); an export
  with icons needs a React code target (the shared Icon entry is React's), its stories need Storybook for Angular with
  three settings the story helpers give, and Tinplate has no Angular target, so CI runs the Angular target's synthetic
  tests (`npm run test:angular`, with a stand-in for ng-packagr), not an Angular build. One code target per design
  system: the checks read the first target with a coded table, a `css` section, examples or a Storybook.
- **Tested on Windows, with Node 20 and Node 24, and on Linux only in CI, with Tinplate and Foundry's own
  website.** The [CI workflow](.github/workflows/tinplate.yml) runs Tinplate's `run/runall.sh` on Ubuntu 24.04 on
  pushes to `main` and `ci`, tags, pull requests and by hand, in place with Node 20.20.2 and again with Node 24.22.2 (and with Foundry
  installed as a package too, with Node 20.20.2, on tags and manual runs). It passes only when every command has the
  exit code `run/expected.tsv` gives it and every tracked Tinplate file regenerates byte for byte. It
  doesn't cover `foundry diagrams` on Linux: Tinplate's diagram font isn't on the runner, so it keeps the committed
  diagrams and runs only `check:diagrams`. It skips `check:terms` and `check:paths`, whose lists never leave the
  maintainer's computer. Another job builds Foundry's own website (`website/`, not in the package) with Node 24.22.2 and
  runs `check:site` on it; it publishes nothing.
- **The website takes any design system's look.** The page shell, the page renderers in `site/render/`, article
  pages and the token reference style with the config's `roles` and read the color modes from `css`, including modes
  chosen only by the color switch (no media query). A token reference can stand alone, without other pages or the AI
  export. The author guide's [The website](docs/author-guide.md#the-website) says what each needs.
- **Places that still assume Sterling:**
  - A token collection has one type (color or dimension), so colors and sizes can't share a collection.
  - A do / don't pair (`doDont` in `plugin/core/docBlocks.ts`, and so the Guidelines page's pairs) takes its two
    icons by the names `circle-check` and `circle-x`. The rest of Foundry's drawing styles with the config's `roles`.
    The helpers a design system's own drawing calls, `color()`, `space()`, `density()` and `size()`, read the
    collections of the token groups `color`, `spacing`, `density` and `size`; the width scale is that size
    collection's `size/N`.
  - Documentation links into the Figma file, without `figma.guidance: "sections"`, expect pages named Guidelines and
    Patterns (the documentation format's targets), with the frames and layers Foundry's Components, Guidelines and
    Patterns builders draw for them (`Usage/…` with its `Guidance link`, `Guideline/…`, `Component/…`, `Pattern/…`
    and `Related/…`).
- **No start command.** A new design system begins as a copy of Tinplate or of an existing design system built with
  Foundry, with its specifications replaced by its own. Tinplate isn't in the package, so a copy of it starts from
  this repository.
- **No plugin build of Foundry's own.** The design system's own build script bundles its Figma plugin, with esbuild,
  from its plugin code and Foundry's plugin machinery.
- **The Figma library is built by a person.** Figma plugins don't run in CI, so a person runs the plugin's library
  command, and nothing records who built which file from which commit.
- **No Figma Code Connect files.** Foundry doesn't write them, so Figma doesn't show a component's code from the
  design system's package.
- **Nothing checks a product's own screens.** `check:examples` checks only the example screens kept in the design
  system's repository; screens a product team builds in its own application aren't checked by anything in Foundry.
- **Features for team use are on the backlog.** A design system's CI can build its website and Storybook, but Foundry
  publishes no preview of either for a pull request, so a reviewer builds them on their own computer. Foundry gives no
  code-owner file, pull request template or contribution guide for a team, and no format for a decision record. No
  check compares pictures of stories, so a visual change is caught by people looking. Foundry reads no backlog, a
  product's or the design system's.

## Install

Foundry isn't on a package registry. Add it to the design system's root as a development dependency, from its
repository at a tag:

```bash
npm install --save-dev git+https://github.com/mcasey10/foundry.git#v0.1.1
```

That puts the `foundry` command in `node_modules/.bin/`, so the design system's npm scripts call it by name:

```json
"scripts": {
  "check:tokens": "foundry check:tokens",
  "contrast": "foundry contrast"
}
```

Scripts in a subfolder with its own `package.json` (`npm --prefix react run …`) find it too, since npm puts
every `node_modules/.bin/` above the folder on the path.

Foundry needs Node 20.19 or later and Git. Its direct dependencies are pinned to exact versions; their own
dependencies are resolved when you install, and your lockfile records them.

**Where the tag is named.** To move to another version, change it in every place:

- your `package.json`: the dependency's `#v0.1.1`;
- your `package-lock.json`: the same spec, and the commit the tag points to (`resolved`). Run `npm install`
  after changing `package.json`; don't edit the lockfile by hand;
- in Foundry's repository, the version in its `package.json`, the heading in `CHANGELOG.md`, the install
  command above and the install section of [the author guide](docs/author-guide.md#install-foundry).

## Quick start: Tinplate

`examples/tinplate/` is a complete, made-up design system: nine colors in Light and Dark, six sizes, a Button and
a Badge, in React and as a Figma plugin that builds five library pages. Its addresses are on `example.com`. It reaches
Foundry by relative paths (`../../bin/foundry.mjs`), so it runs from this repository without an install. It isn't in
the package (`files` in `package.json` leaves `examples/` out), so read it and run it from a clone of this repository.

1. Install the dependencies, from the repository's root:

   ```bash
   npm ci
   ```

   ```bash
   npm --prefix examples/tinplate/react ci
   ```

   ```bash
   npm --prefix examples/tinplate/plugin ci
   ```

2. Run a command from Tinplate's folder:

   ```bash
   cd examples/tinplate
   ```

   ```bash
   node ../../bin/foundry.mjs check:config
   ```

   ```bash
   node ../../bin/foundry.mjs contrast
   ```

   ```bash
   node ../../bin/foundry.mjs tokens:css
   ```

3. To run every command that applies to Tinplate, in order, from a clean start, run its script with a log
   folder outside the repository. It deletes Tinplate's generated files first, regenerates them all, and, once
   Tinplate has a commit, checks that every tracked file came back byte for byte:

   ```bash
   examples/tinplate/run/runall.sh --expect examples/tinplate/run/expected.tsv <log folder>
   ```

   It worked if the script ends with "Every line as expected" and exits 0: each of the 49 lines in
   `<log folder>/results.tsv` has the exit code `run/expected.tsv` gives it, and the last, `committed-unchanged`,
   is 0. Four of the lines have exit code 1 on purpose: the two `-before` checks run while the outputs are
   deleted; `figma:fingerprint-compare` compares two fingerprints that differ; and `demo:kit` says that Tinplate's
   config has no section for it.

   `run/runall.sh --package <scratch folder> --expect run/expected.tsv <log folder>` does the same with Foundry
   installed as a package, the way a design system installs it. The script's header lists the environment
   variables it reads; `DIAGRAMS=check` keeps the committed diagrams instead of re-rendering them, for a computer
   without Tinplate's diagram font.

[The author guide](docs/author-guide.md) walks through making a design system with Foundry, using Tinplate for
every example.

## Commands

```
foundry [--config <file>] <command> [args]
```

`foundry` finds `foundry.config.json` by walking up from the working folder (or takes `--config`), validates it
against `config/schema.json`, and runs the command with every argument after its name. A config error stops a
command before it writes anything. Paths in the config are relative to the folder that holds it, so a command
behaves the same from any folder of the design system. `foundry --help` lists every command.

| Area | Commands |
|---|---|
| Config | `check:config`, `typecheck` |
| Tokens | `tokens:css`, `tokens:dtcg`, `contrast`, `contrast:failures`, `check:tokens`, `diagrams`, `check:diagrams` |
| AI tools | `export:ai`, `check:ai`, `mcp:build`, `mcp:typecheck`, `mcp:test`, `mcp:show` |
| Website and documents | `tokens:site`, `site:pages`, `site`, `site:serve`, `check:site`, `check:excerpts`, `docs:sync`, `check:docs-sync` |
| Code targets | `check:parity`, `check:css`, `check:examples`, `check:a11y`, `check:interactions`, `check:docs`, `package`; Angular: `angular:stub` |
| Figma plugin | `check:plugin`, `figma:fingerprint` |
| Repository | `check:release-date`, `check:urls`, `check:decks`, `check:terms`, `check:paths` |
| Demo and replay | `demo:kit`, `demo:extract`, `demo:transcript`, `check:demo-session` |
| Foundry itself | `test:plugin` |

[The author guide](docs/author-guide.md#commands) says what each command reads and writes, and when to run it.

## Rules Foundry keeps

- Foundry imports nothing from the design system. It reaches the design system's content only through paths
  named in `foundry.config.json` or passed on the command line, and the Mermaid diagrams in the design system's `docs/`.
- Every output goes where the design system's config or the command line says, or to a fixed place in the design
  system (`dist/tokens.css`; a diagram's SVGs, beside its source), never into Foundry's folder.
- No addresses and no term lists go in the config: addresses stay in the design system's own modules, which the
  config names, and the lists of banned terms, folders and user names come from an argument or an environment
  variable, kept outside the repository.
- The MCP server it builds has no network access and reads no files at run time.
- Dependencies are pinned to exact versions (`package.json`, `package-lock.json`).

## Licence

The code (the commands, the formats, the MCP server, the plugin machinery, and the example in
`examples/tinplate/`) is under the [MIT License](LICENSE). The documentation is under
[CC BY 4.0](LICENSE-docs.md).

© 2026 Michael Casey
