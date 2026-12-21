// Foundry's website (foundry.config.json, site.pages): its six pages in reading order, each an article
// (format/article.ts) drawn in the page shell at its own folder (links.ts).

import type { ArticlePage } from "../format/article";
import { articleCss, articleHtml } from "../site/render/article";
import { renderPage } from "../site/shell.mjs";
import type { PageList, PageModule } from "../site/types";
import { FOUNDRY_SITE_URL, REPOSITORY_URL } from "./addresses";
import { creationPage } from "./creation";
import { examplesPage } from "./examples";
import { homePage } from "./home";
import { FOLDERS, type PageId } from "./links";
import { productPage } from "./product";
import { teamPage } from "./team";
import { whyPage } from "./why";

/**
 * The home page's link-preview picture, as link previews need it (absolute addresses): images/preview.png, copied into
 * the site with the other pictures, and what it shows.
 */
const HOME_PREVIEW = {
  url: FOUNDRY_SITE_URL,
  image: `${FOUNDRY_SITE_URL}images/preview.png`,
  imageWidth: 1200,
  imageHeight: 630,
  imageAlt:
    "Foundry's name and tagline, Design systems from one set of definitions, beside the family drawing: Foundry, the " +
    "framework, above Sterling, Copper and Tinplate, the design systems built with it, and Pool loans and Vantage, built " +
    "with Sterling and Copper.",
};

/**
 * A page module: the article's title is the page's; `description` is the line link previews and search results show;
 * `og`, the link-preview picture, if the page has one.
 */
const page = (id: PageId, article: ArticlePage, description: string, og?: typeof HOME_PREVIEW): PageModule => ({
  id,
  out: `${FOLDERS[id]}index.html`,
  build: (ctx) => {
    const base = FOLDERS[id] ? "../" : "";
    return renderPage({ title: article.title, description, base, current: id, main: articleHtml(article, { base }), css: articleCss(article), version: ctx.version, repositoryUrl: REPOSITORY_URL, og });
  },
});

const list: PageList = {
  pages: [
    page(
      "home",
      homePage,
      "Foundry builds a design system's Figma library, its documentation and its files for AI tools from one set of specifications, packages the component code written to follow them, and checks that the library, the code and the files for AI tools still follow them.",
      HOME_PREVIEW
    ),
    page(
      "creation",
      creationPage,
      "How a design system is made with Foundry, at its simplest: what Foundry is and what stays the design system's own, where the specifications come from, from an existing product or a new design system, starting today, and the roadmap."
    ),
    page(
      "team",
      teamPage,
      "How Foundry is designed for a team: product backlogs and the design system backlog, and who owns each; feature requests and their three paths; what Design and Engineering write, the seven builds and their checks, branches and pull requests, the path one feature request takes, and gaps and new needs after delivery."
    ),
    page(
      "examples",
      examplesPage,
      "Two changes followed through the team workflow and traced on its overview: a designer's change to Badge in Copper, as it happened, and an engineer's Angular upgrade, a hypothetical."
    ),
    page(
      "product",
      productPage,
      "What an application gets when it installs a design system, building a product's screens with it from the request to acceptance, checking what's covered, and a local candidate promoted when it's needed again."
    ),
    page(
      "why",
      whyPage,
      "For a product owner: lead time and reliability, with consistency as their result; cost vs. benefit, one shared need met three ways; every later change; and what Foundry automates."
    ),
  ],
  done: "Wrote Foundry's six pages.",
  footer: {
    repository: "Source on GitHub",
    notes: ["Code under MIT; documentation under CC BY 4.0.", "Designed and built with Claude Code, under my direction.", "All example data is fictional."],
  },
};
export default list;
