// Excerpt check: every page that shows excerpts read from files (a page module's `excerpts`; Sterling's AI page) can
// still read them. Fails if a selector finds nothing or more than one thing (a renamed key, entry, or symbol), if
// code has changed since the commit the page says it was delivered in, or if what the page calls (Sterling's: the MCP
// exchange) can't be made. The same selectors run when the page builds; this runs them without building the site.
// One line per page, saying what it covers; one line saying so when no page has excerpts.
//
// Usage: foundry check:excerpts   (Sterling's needs the MCP server built, foundry mcp:build, and the repository's
//                                  history: a CI checkout with fetch-depth: 0)

import { SITE, loadPages } from "./context";
import type { PageList } from "./types";

const list: PageList = await loadPages();
let problemCount = 0;
let checked = 0;
for (const page of list.pages) {
  if (!page.excerpts) continue;
  checked++;
  const problems = await page.excerpts.problems(SITE);

  for (const problem of problems) console.error(`  ✗ ${problem}`);
  console.log(`${page.excerpts.what} — ${problems.length} problem(s).`);
  problemCount += problems.length;
}
if (!checked) console.log(`No page has excerpts (${list.pages.length} page(s) in ${SITE.config.site!.pages}) — 0 problem(s).`);
process.exit(problemCount ? 1 : 0);
