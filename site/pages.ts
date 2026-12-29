// Builds the website's pages that come from TypeScript: the design system's page modules (foundry.config.json
// `site.pages`; Sterling's are in content/site/), each written in the page shell (shell.mjs). Writes the pages in the
// list's order, each with the list's footer, and after each article the pages that hold one of its drawings each
// (<the article's folder>/<drawing>/index.html, which "View full size" opens); then copies the files each page lists and
// the site's icon, then prints the list's closing line and how many drawings' pages it wrote. The token reference is
// built by tokens/site.mjs.
//
// Usage: foundry site:pages   (a page that shows an MCP exchange needs the server built: foundry mcp:build. `foundry
//                              site` runs both)

import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, posix, resolve } from "node:path";
import { SITE, loadPages } from "./context";
import { writeIcon } from "./icon.mjs";
import { renderDrawingPage, setAddresses, setDrawingWords, setFooter, takeDrawingPages } from "./shell.mjs";
import type { PageList } from "./types";

const site = resolve(SITE.root, SITE.config.site!.out!);
const list: PageList = await loadPages();
setFooter(list.footer);
setAddresses(SITE.addresses);
setDrawingWords(list.drawings);
/** Every file the list writes: a drawing's page never takes another page's place. */
const written = new Set(list.pages.map((page) => posix.normalize(page.out)));
const write = (out: string, html: string) => {
  mkdirSync(dirname(resolve(site, out)), { recursive: true });
  writeFileSync(resolve(site, out), html);
};
let drawings = 0;
for (const page of list.pages) {
  write(page.out, await page.build(SITE));
  // The way back to the article from a drawing's folder: the folder above, or the file in it.
  const article = basename(page.out) === "index.html" ? "../" : `../${basename(page.out)}`;
  for (const drawing of takeDrawingPages()) {
    const out = posix.join(posix.dirname(page.out), drawing.folder, "index.html");
    if (written.has(out)) throw new Error(`site:pages: ${page.out} has a drawing whose page would be ${out}, which is another page already`);
    written.add(out);
    write(out, renderDrawingPage({ drawing, base: "../".repeat(out.split("/").length - 1), article, version: SITE.version }));
    drawings++;
  }
}
for (const page of list.pages) for (const [from, to] of page.copies?.(SITE) ?? []) copyFileSync(resolve(SITE.root, from), resolve(site, to));
writeIcon(SITE.root, SITE.config, site);
console.log(list.done);
if (drawings) console.log(`Wrote ${drawings} more page(s), one for each drawing in an article.`);
