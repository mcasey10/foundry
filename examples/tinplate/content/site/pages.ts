// Tinplate's website: one page, which shows Tinplate's contract as written in its source.

import { renderPage, esc } from "../../../../site/shell.mjs";
import { codeSymbol, readText, runExcerpts } from "../../../../site/excerpts";
import type { PageList, SiteContext } from "../../../../site/types";

const contract = (ctx: SiteContext) => codeSymbol(readText(ctx.root, "definitions/contract.ts"), "export const CONTRACT", "Tinplate's contract");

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
  ],
  done: "Wrote Tinplate's one page.",
  footer: { repository: "Code", notes: ["Tinplate is made up, for trying Foundry."] },
};

export default list;
