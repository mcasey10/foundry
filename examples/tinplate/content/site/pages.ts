// Tinplate's website: the home page, which shows Tinplate's contract as written in its source; an article page
// (format/article.ts) on how it's built, with a small drawing in the figure classes and the two detailed build
// diagrams Foundry draws from Tinplate's config (site/build-diagrams.ts); an article page of figures that uses each
// of the format's opt-in parts (kinds of box, linked boxes and cards, a closed block, two sections side by side, a wide
// drawing, pairs, and the collapsed contents line), so Tinplate's checks show each one in Light and Dark; and a framed
// page whose story changes color mode in place. On every page, text fills its column (site.fillColumn).

import { renderFramePage, renderPage, esc } from "../../../../site/shell.mjs";
import { FRAME_THEME_JS } from "../../../../site/render/frame";
import { codeSymbol, readText, runExcerpts, tsEntry } from "../../../../site/excerpts";
import { ARTICLE_SCRIPT, articleCss, articleHtml } from "../../../../site/render/article";
import type { ArticlePage } from "../../../../format/article";
import type { PageList, SiteContext } from "../../../../site/types";
import { buildDiagrams } from "../../../../site/build-diagrams";

const contract = (ctx: SiteContext) => codeSymbol(readText(ctx.root, "definitions/contract.ts"), "export const CONTRACT", "Tinplate's contract");
const definition = (ctx: SiteContext, name: string) => tsEntry(readText(ctx.root, "definitions/components.ts"), name, `Tinplate's ${name} definition`);

/** Tokens and definitions in, a React target and a Figma library out: boxes, arrows, and their labels. */
const FLOW = `<svg viewBox="0 0 520 132" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="tin-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path class="line" d="M1 1 L7 4 L1 7"/></marker></defs>
  <rect class="accent-subtle" x="8" y="12" width="128" height="44" rx="6"/>
  <text class="ink" x="72" y="39" text-anchor="middle" font-size="14">Tokens</text>
  <rect class="accent-subtle" x="8" y="76" width="128" height="44" rx="6"/>
  <text class="ink" x="72" y="103" text-anchor="middle" font-size="14">Definitions</text>
  <rect class="panel" x="196" y="44" width="128" height="44" rx="6"/>
  <text class="ink" x="260" y="71" text-anchor="middle" font-size="14">Foundry</text>
  <rect class="panel" x="384" y="12" width="128" height="44" rx="6"/>
  <text class="ink" x="448" y="39" text-anchor="middle" font-size="14">React</text>
  <rect class="panel" x="384" y="76" width="128" height="44" rx="6"/>
  <text class="ink" x="448" y="103" text-anchor="middle" font-size="14">Figma library</text>
  <path class="line" d="M136 34 C166 34 166 66 192 66" marker-end="url(#tin-arrow)"/>
  <path class="line" d="M136 98 C166 98 166 66 192 66" marker-end="url(#tin-arrow)"/>
  <path class="line accent" d="M324 66 C354 66 354 34 380 34" marker-end="url(#tin-arrow)"/>
  <path class="line accent" d="M324 66 C354 66 354 98 380 98" marker-end="url(#tin-arrow)"/>
</svg>`;

/** Build 1 and Build 2 in detail, drawn by Foundry from Tinplate's config. */
const detailed = (ctx: SiteContext) => {
  const { buildOne, buildTwo } = buildDiagrams(ctx);
  return [buildOne, buildTwo];
};

const about = (ctx: SiteContext): ArticlePage => ({
  title: "How Tinplate is built",
  lead: "Tinplate is made up, for trying Foundry: a dozen tokens and two components, built the way a real design system is.",
  contents: "On this page",
  sections: [
    {
      heading: "From two files to every output",
      blocks: [
        { kind: "paragraph", text: "Everything starts from `tokens/tokens.json` and `definitions/components.ts`. Foundry reads both and writes the rest." },
        {
          kind: "figure",
          svg: FLOW,
          caption: "The tokens and the definitions go in; Foundry builds the React target and the Figma library from them.",
          alt: "Tokens and Definitions point to Foundry, which points to React and to the Figma library.",
        },
      ],
    },
    {
      heading: "The two builds in detail",
      blocks: [
        { kind: "paragraph", text: "Foundry draws these two from Tinplate's config, and checks that every command, file and package they name is there." },
        ...detailed(ctx),
      ],
    },
    {
      heading: "Building it",
      blocks: [
        { kind: "steps", items: ["Change a token or a definition.", "Run the checks: every output is rebuilt and compared.", "Look at the result on this site and in Figma."] },
        { kind: "note", label: "Made up", text: "Nothing here is a real product. Its addresses are on example.com, which is reserved for examples." },
      ],
    },
    {
      heading: "Where to look",
      blocks: [
        { kind: "list", items: ["The token reference shows every value in Light and Dark.", "The home page shows the contract as written in its source."] },
        {
          kind: "links",
          links: [
            { label: "The tokens", url: `${ctx.addresses.WEBSITE_URL}tokens/`, note: "Every token, with its custom property." },
            { label: "Home", url: ctx.addresses.WEBSITE_URL as string },
          ],
        },
      ],
    },
  ],
});

/** Three kinds of box (Tinplate's kind1, kind2, kind3), each named under its box too, and a key. */
const KINDS = `<svg viewBox="0 0 640 160" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="kinds-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path class="line" d="M1 1 L7 4 L1 7"/></marker></defs>
  <rect class="panel kind1-outline" x="16" y="16" width="176" height="64" rx="6" stroke-width="2"/>
  <text class="ink" x="104" y="44" text-anchor="middle" font-size="15">Tokens</text>
  <text class="muted" x="104" y="64" text-anchor="middle" font-size="12">written by people</text>
  <rect class="panel kind2-outline" x="232" y="16" width="176" height="64" rx="6" stroke-width="2"/>
  <text class="ink" x="320" y="44" text-anchor="middle" font-size="15">Token CSS</text>
  <text class="muted" x="320" y="64" text-anchor="middle" font-size="12">built by Foundry</text>
  <rect class="panel kind3-outline" x="448" y="16" width="176" height="64" rx="6" stroke-width="2"/>
  <text class="ink" x="536" y="44" text-anchor="middle" font-size="15">check:css</text>
  <text class="muted" x="536" y="64" text-anchor="middle" font-size="12">run as a check</text>
  <path class="line" d="M192 48 L228 48" marker-end="url(#kinds-arrow)"/>
  <path class="line" d="M408 48 L444 48" marker-end="url(#kinds-arrow)"/>
  <text class="muted" x="16" y="116" font-size="12">Key</text>
  <rect class="kind1-fill" x="16" y="126" width="14" height="14" rx="2"/>
  <text class="ink" x="38" y="138" font-size="13">Written by people</text>
  <rect class="kind2-fill" x="232" y="126" width="14" height="14" rx="2"/>
  <text class="ink" x="254" y="138" font-size="13">Built by Foundry</text>
  <rect class="kind3-fill" x="448" y="126" width="14" height="14" rx="2"/>
  <text class="ink" x="470" y="138" font-size="13">Run as a check</text>
</svg>`;

/** Three boxes that are links: two open a definition below, one goes to a section above. */
const FILES = `<svg viewBox="0 0 640 104" xmlns="http://www.w3.org/2000/svg">
  <rect id="files-button" class="panel kind1-outline" x="16" y="16" width="184" height="72" rx="6" stroke-width="2"/>
  <text id="files-button-title" class="ink" x="108" y="48" text-anchor="middle" font-size="15">Button</text>
  <text class="muted" x="108" y="68" text-anchor="middle" font-size="12">its definition</text>
  <rect id="files-badge" class="panel kind1-outline" x="228" y="16" width="184" height="72" rx="6" stroke-width="2"/>
  <text id="files-badge-title" class="ink" x="320" y="48" text-anchor="middle" font-size="15">Badge</text>
  <text class="muted" x="320" y="68" text-anchor="middle" font-size="12">its definition</text>
  <rect id="files-kinds" class="panel" x="440" y="16" width="184" height="72" rx="6"/>
  <text class="ink" x="532" y="48" text-anchor="middle" font-size="15">Kinds of box</text>
  <text class="muted" x="532" y="68" text-anchor="middle" font-size="12">the section above</text>
</svg>`;

/** Two cards, each one link to another page of the site, its heading drawn large. */
const CARDS = `<svg viewBox="0 0 640 136" xmlns="http://www.w3.org/2000/svg">
  <rect id="card-tokens" class="panel" x="16" y="16" width="296" height="104" rx="8"/>
  <text id="card-tokens-title" class="ink" x="36" y="58" font-size="20">The tokens</text>
  <text class="muted" x="36" y="88" font-size="13">Every value, in Light and Dark</text>
  <rect id="card-about" class="panel" x="328" y="16" width="296" height="104" rx="8"/>
  <text id="card-about-title" class="ink" x="348" y="58" font-size="20">How it's built</text>
  <text class="muted" x="348" y="88" font-size="13">From two files to every output</text>
</svg>`;

/** A wide, short drawing: six steps in a row, too small to read when shrunk to a phone's width. */
const STEPS = ["Tokens", "Token CSS", "Files for AI tools", "MCP server", "Package", "Website"];
const WIDE = `<svg viewBox="0 0 960 88" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="wide-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path class="line" d="M1 1 L7 4 L1 7"/></marker></defs>
${STEPS.map((step, i) => {
  const x = 12 + i * 162;
  const box = `  <rect class="panel" x="${x}" y="16" width="132" height="56" rx="6"/>
  <text class="ink" x="${x + 66}" y="49" text-anchor="middle" font-size="13">${step}</text>`;
  return i < STEPS.length - 1 ? `${box}\n  <path class="line" d="M${x + 132} 44 L${x + 158} 44" marker-end="url(#wide-arrow)"/>` : box;
}).join("\n")}
</svg>`;

const BUTTON = { src: "pictures/button.svg", width: 400, height: 250 };
const BADGE = { src: "pictures/badge.svg", width: 400, height: 250 };

const figures = (ctx: SiteContext): ArticlePage => ({
  title: "Figures",
  lead: "Each figure here uses one of the article format's opt-in parts, so Tinplate's checks show each in Light and Dark.",
  contents: "On this page",
  collapseContents: true,
  sections: [
    {
      heading: "Kinds of box",
      blocks: [
        { kind: "paragraph", text: "Tinplate names three kinds of box in its config, each one of its own colors. A box's outline and the key's swatch show its kind, and the words under each box say it too." },
        {
          kind: "figure",
          svg: KINDS,
          caption: "Tokens, written by people, become the token CSS, built by Foundry, which check:css reads.",
          alt: "Three boxes in a row, joined by arrows: Tokens, outlined as written by people; Token CSS, outlined as built by Foundry; and check:css, outlined as run as a check. A key under them names the three kinds.",
        },
      ],
    },
    {
      heading: "Boxes that open their files",
      blocks: [
        { kind: "paragraph", text: "Each box is a link. Button opens its definition, shown below, and Badge its own, from the closed line under that; Kinds of box goes to that section." },
        {
          kind: "figure",
          svg: FILES,
          caption: "Select a box to read its file.",
          alt: "Three boxes: Button and Badge, each with its definition, and Kinds of box, the section above.",
          links: [
            { box: "files-button", target: "#button-definition", label: "Button's definition", heading: "files-button-title" },
            { box: "files-badge", target: "#badge-definition", label: "Badge's definition", heading: "files-badge-title" },
            { box: "files-kinds", target: "#kinds-of-box", label: "Kinds of box" },
          ],
        },
        { kind: "excerpt", id: "button-definition", source: "definitions/components.ts", label: "Button's definition", text: definition(ctx, "Button") },
        {
          kind: "closed",
          label: "Badge's definition",
          blocks: [
            { kind: "paragraph", text: "This part stays closed until its line is selected. The Badge box shows the excerpt without opening it." },
            { kind: "excerpt", id: "badge-definition", source: "definitions/components.ts", label: "Badge's definition", text: definition(ctx, "Badge") },
          ],
        },
      ],
    },
    {
      heading: "When to use Button",
      blocks: [{ kind: "list", items: ["Someone does something: saves, sends, cancels.", "One primary Button in a row; the others are secondary.", "Its words say what happens when it is pressed."] }],
    },
    {
      heading: "When to use Badge",
      beside: true,
      blocks: [
        { kind: "paragraph", text: "This section and the one before it sit side by side, and one under the other in a narrow window." },
        { kind: "list", items: ["Something has a state worth a word: new, unsaved.", "Its text says the state, so its color is never the only sign."] },
      ],
    },
    {
      heading: "Cards",
      blocks: [
        {
          kind: "figure",
          svg: CARDS,
          caption: "Each card is one link, named by its heading.",
          alt: "Two cards: The tokens, every value in Light and Dark; and How it's built, from two files to every output.",
          links: [
            { box: "card-tokens", target: "tokens/", label: "The tokens", heading: "card-tokens-title" },
            { box: "card-about", target: "about/", label: "How it's built", heading: "card-about-title" },
          ],
        },
      ],
    },
    {
      heading: "A wide drawing",
      blocks: [
        { kind: "paragraph", text: "On a phone this drawing keeps its width and its frame scrolls sideways, as the line above it says, so its words stay readable. Like every drawing here, it also has a page of its own, which the link under it opens in a narrow or low window." },
        {
          kind: "figure",
          svg: WIDE,
          minWidth: 960,
          caption: "Six outputs, in the order Tinplate builds them.",
          alt: `Six boxes in a row, joined by arrows: ${STEPS.join(", ")}.`,
        },
      ],
    },
    {
      heading: "Side by side",
      blocks: [
        {
          kind: "pair",
          items: [
            { image: BUTTON, alt: "A Save button, in Tinplate's brand color.", caption: "Button. Select it for the picture alone.", url: BUTTON.src },
            { image: BADGE, alt: "A New badge, in Tinplate's good color.", caption: "Badge." },
          ],
        },
        {
          kind: "pair",
          items: [
            { image: BADGE, alt: "A New badge, in Tinplate's good color.", caption: "Badge, in Light." },
            { text: "No picture of Badge in Dark yet: this text holds its place, in the same frame and shape.", caption: "Badge, in Dark." },
          ],
        },
      ],
    },
  ],
});

/**
 * A stand-in for a Storybook story: Tinplate has no Storybook, and site:pages writes this page itself. It does the two
 * things of a story's that a framed page uses: it takes its color mode from its address (globals=theme:Dark), and, once
 * open, from the channel ("updateGlobals"), keeping what was typed into it.
 */
const STORY = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Order: a stand-in story</title>
<link rel="stylesheet" href="../../tokens.css">
<style>
body { margin: 0; padding: var(--tin-space-large); background: var(--tin-color-page); color: var(--tin-color-ink); font: 14px/1.5 sans-serif; }
</style>
</head>
<body>
<main id="story">
<h1>Order</h1>
<p><label>Note <input name="note"></label></p>
</main>
<script>
(() => {
  const show = (mode) => document.documentElement.setAttribute("data-mode", mode.toLowerCase());
  show(/globals=theme:(\\w+)/.exec(location.search)?.[1] ?? "Light");
  window.__STORYBOOK_ADDONS_CHANNEL__ = { emit: (event, { globals }) => { if (event === "updateGlobals") show(globals.theme); } };
})();
</script>
</body>
</html>
`;
const STORY_SRC = "story/index.html?viewMode=story";

const list: PageList = {
  pages: [
    {
      id: "home",
      out: "index.html",
      build: (ctx) =>
        renderPage({
          title: "Tinplate",
          description: "A tiny made-up design system, built with Foundry.",
          base: "",
          current: "home",
          version: ctx.version,
          repositoryUrl: ctx.addresses.REPOSITORY_URL as string,
          releasesUrl: `${ctx.addresses.REPOSITORY_URL}/releases`,
          main: `<h1>Tinplate</h1>\n<p>Two components and a dozen tokens. <a href="tokens/">The tokens</a>.</p>\n<pre><code>${esc(contract(ctx))}</code></pre>`,
        }),
      excerpts: { what: "Tinplate's home page: its contract excerpt", problems: (ctx) => runExcerpts([() => contract(ctx)]) },
    },
    {
      id: "about",
      out: "about/index.html",
      build: (ctx) =>
        renderPage({
          title: "How Tinplate is built",
          description: "How Tinplate's outputs come from its tokens and definitions.",
          base: "../",
          current: "about",
          version: ctx.version,
          repositoryUrl: ctx.addresses.REPOSITORY_URL as string,
          releasesUrl: `${ctx.addresses.REPOSITORY_URL}/releases`,
          main: articleHtml(about(ctx), { base: "../" }),
          css: articleCss(about(ctx)),
        }),
    },
    {
      id: "figures",
      out: "figures/index.html",
      build: (ctx) =>
        renderPage({
          title: "Figures",
          description: "Tinplate's figures: kinds of box, linked boxes and cards, a wide drawing, and pictures side by side.",
          base: "../",
          current: "figures",
          version: ctx.version,
          repositoryUrl: ctx.addresses.REPOSITORY_URL as string,
          releasesUrl: `${ctx.addresses.REPOSITORY_URL}/releases`,
          main: articleHtml(figures(ctx), { base: "../" }),
          css: articleCss(figures(ctx)),
          script: ARTICLE_SCRIPT,
        }),
      excerpts: { what: "Tinplate's figures page: its two definitions", problems: (ctx) => runExcerpts([() => definition(ctx, "Button"), () => definition(ctx, "Badge")]) },
    },
    {
      id: "framed",
      out: "framed/index.html",
      build: (ctx) =>
        renderFramePage({
          title: "A framed story: Tinplate",
          description: "A framed story that follows the page's color mode without opening again.",
          base: "../",
          version: ctx.version,
          bar: "<strong>A framed story:</strong> type a note, then change the color mode. The note stays.",
          note: "A stand-in for a Storybook story, since Tinplate has no Storybook.",
          links: `<a href="../">Back to Tinplate</a>`,
          frame: { src: STORY_SRC, title: "Order, a stand-in story" },
          script: FRAME_THEME_JS(STORY_SRC, ctx.modes, { inPlace: "#story" }),
        }),
    },
    { id: "framed", out: "framed/story/index.html", build: () => STORY },
  ],
  done: "Wrote Tinplate's four pages, and the stand-in story one of them frames.",
  footer: { repository: "Code", notes: ["Tinplate is made up, for trying Foundry."] },
};

export default list;
