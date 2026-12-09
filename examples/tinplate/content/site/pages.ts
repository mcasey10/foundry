// Tinplate's website: the home page, which shows Tinplate's contract as written in its source, and an article page
// (format/article.ts) on how it's built, with a small drawing in the figure classes.

import { renderPage, esc } from "../../../../site/shell.mjs";
import { codeSymbol, readText, runExcerpts } from "../../../../site/excerpts";
import { ARTICLE_CSS, articleHtml } from "../../../../site/render/article";
import type { ArticlePage } from "../../../../format/article";
import type { PageList, SiteContext } from "../../../../site/types";

const contract = (ctx: SiteContext) => codeSymbol(readText(ctx.root, "definitions/contract.ts"), "export const CONTRACT", "Tinplate's contract");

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
          css: ARTICLE_CSS,
        }),
    },
  ],
  done: "Wrote Tinplate's two pages.",
  footer: { repository: "Code", notes: ["Tinplate is made up, for trying Foundry."] },
};

export default list;
