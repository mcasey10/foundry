# Foundry's website

Foundry's own website, built by Foundry's own commands: six pages that say what Foundry does and why, each an article
(`format/article.ts`) in the page shell. It has no design tokens to show, so it has no token reference, and its few colors
are in a token file of its own. This folder isn't in the installed package (`files` in `package.json` leaves it out), and
nothing in Foundry imports it.

## Build it and check it

From the repository's root, once its dependencies are installed (`npm ci`; the fonts come from there):

```bash
cd website
```

```bash
node ../bin/foundry.mjs site
```

```bash
node ../bin/foundry.mjs check:site
```

`site` writes `site/`, which Git ignores. `check:site` needs Chrome, installed in its usual place or named by the
`CHROME_PATH` environment variable. To look at the built site, run `node ../bin/foundry.mjs site:serve`. The other checks
that apply: `check:config`, `check:tokens`, `contrast`, `check:urls` and `typecheck`. CI runs `site` and `check:site` on
every push to `main` or `ci`, on tags, on pull requests and by hand.

## What is where

| File | What |
|---|---|
| `foundry.config.json` | The site's config: its colors' roles, its icon, its menu, its fonts, and the strip that links the design systems' sites |
| `tokens.json` | The colors, in Light and Dark, with the contrast each pair needs |
| `addresses.ts` | Every address the site names, written once |
| `links.ts` | Each page's folder |
| `pages.ts` | The pages in reading order, each with the line link previews and search results show, the home page's link-preview picture, and the footer |
| `home.ts` | Start here: what Foundry is, the family, from one person to a team, and the design systems built with it |
| `creation.ts` | Design system creation, ending with the Roadmap: what isn't built yet |
| `team.ts` | Team workflow: how a team maintains and uses a design system |
| `examples.ts` | Two changes followed through the team workflow, each traced on its overview |
| `product.ts` | Using the design system: installing it, and building a product's screens with it |
| `why.ts` | Why a design system |
| `images/` | The family drawing's screenshots, from real renders with fictional data: 800 × 500 JPEGs; and the home page's link-preview picture, `preview.png` (1200 × 630): Foundry's name and tagline beside the family drawing, drawn from the built home page. All copied into the site |
| `icon/` | The site's icon, an anvil: `icon.svg` for a browser's tab; `icon.png` (180 × 180) for a phone's home screen, on a solid background, drawn from `home-screen.svg` |

The drawings are in `figures/`:

| File | What |
|---|---|
| `roles.ts` | The drawings' shared vocabulary: each role's mark, Foundry's mark, a traced change, and the text and shape helpers |
| `family.ts` | Foundry, the design systems built with it, and their sample products, each box but Foundry's a link with a small screenshot |
| `repository.ts` | From one person to a team: what carries over in the repository |
| `creation.ts` | Design system creation, from where the decisions come from to the design system's seven elements |
| `overview.ts` | The team workflow's overview, and the same drawing tracing one change; also what each build reads and its checks, which the team page lists |
| `change-path.ts` | The path one feature request takes, as swimlanes |
| `build.ts` | Building a product's screens with a design system, from its seven elements to acceptance |
| `install.ts` | What an application gets when it installs a design system, as a tree of files with placeholder names |
| `timeline.ts` | One shared need met three ways, and three later changes; both illustrative, not measured |

Each role has one color and one shape in every drawing: Foundry an orange tinted box, Design an indigo bar, Engineering a
teal bar, the product team a plum outline. Every mark is also labeled, so color is never the only sign.
