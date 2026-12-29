// `foundry site` on a website with no token reference (no site.tokenSite): it writes the pages, the fonts with their
// license and the copied folders, and no token reference; the pages `site:pages` adds for an article's drawings, and the
// site's icon (site.icon); and the page header's menu with one group and with two. Each runs in a made-up design system of its own (release/test/temp-ds.ts), so the config is the test's.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { BASE_CONFIG, designSystem } from "../../release/test/temp-ds";

const SHELL = pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), "../shell.mjs")).href;
const ARTICLE = pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), "../render/article.ts")).href;
const COLORS = ["surface", "panel", "raised", "hover", "border", "borderStrong", "text", "textMuted", "accent", "accentSubtle", "onAccent", "focus"];
const GUIDE = { id: "guide", label: "Guide", items: [{ id: "home", label: "Start here", path: "" }, { id: "about", label: "About", path: "about/" }] };
const MORE = { id: "more", label: "More", items: [{ id: "code", label: "Code", external: "repository" }] };

/** A page list whose pages hold only their header, in the shell. */
const PAGES = `import { renderPage } from ${JSON.stringify(SHELL)};
const page = (id, path, base) => ({ id, out: path + "index.html", build: (ctx) => renderPage({ title: id, description: id, base, current: id, main: "<h1>" + id + "</h1>", version: ctx.version, repositoryUrl: ctx.addresses.REPOSITORY_URL }) });
export default { pages: [page("home", "", ""), page("about", "about/", "../")], done: "Wrote the pages.", footer: { repository: "Code", notes: [] } };
`;

function website(site: Record<string, unknown>, files: Record<string, string | Uint8Array> = {}) {
  return designSystem(
    {
      css: { ...BASE_CONFIG.css, fontFamilyVar: "font-family", fontFallback: "sans-serif", monoFallback: "monospace", textClass: "text-{name}", rootOrder: ["color", "space"],groups: { color: { name: "color/{name}", comment: "Color", modes: { Light: { root: true, attribute: { name: "data-theme", value: "light" } } } }, space: { name: "space/{name}", comment: "Space" } } },
      tokens: { ...BASE_CONFIG.tokens, collections: [...BASE_CONFIG.tokens.collections, { group: "space", name: "Space", type: "dimension", shape: "flat", modes: ["Value"], defaultMode: "Value", published: true }], typography: { group: "typography" }, contrast: { group: "contrast", collection: "color", levels: { body: 4.5 } } },
      roles: { ...Object.fromEntries(COLORS.map((role) => [role, "color/page"])), ...Object.fromEntries(["radiusXs", "radiusSm", "radiusMd"].map((role) => [role, "space/sm"])) },
      site: { out: "site", brand: "Pewter", themeStorageKey: "pewter-theme", colorCollection: "color", nav: [GUIDE], pages: "pages.mjs", fonts: { from: "fonts", files: { "400": "Body.woff2" }, license: "fonts/OFL.txt" }, copy: [{ from: "pictures", to: "pictures" }], ...site },
      addresses: { module: "addresses.mjs", website: "WEBSITE_URL", repository: "REPOSITORY_URL" },
    },
    {
      "tokens.json": JSON.stringify({ color: { page: "#ffffff" }, space: { sm: 4 }, typography: { fontFamily: "Pewter Sans", styles: { Body: { fontStyle: "Regular", fontSize: 14, lineHeight: 20, letterSpacing: 0 } } }, contrast: { rules: [] } }) + "\n",
      "addresses.mjs": 'export const WEBSITE_URL = "https://pewter.example.com/";\nexport const REPOSITORY_URL = "https://example.com/pewter";\n',
      "pages.mjs": PAGES,
      "fonts/Body.woff2": new Uint8Array([0x77, 0x4f, 0x46, 0x32]),
      "fonts/OFL.txt": "The license.\n",
      "pictures/a.svg": "<svg/>\n",
      ...files,
    }
  );
}

test("site without site.tokenSite: the pages, the fonts with their license and the copied folders, and no token reference", () => {
  const ds = website({});
  try {
    const result = ds.run("site");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Wrote site\/: the pages, fonts\/, pictures\/\.\n$/);
    for (const file of ["index.html", "about/index.html", "fonts/Body.woff2", "fonts/OFL.txt", "pictures/a.svg"]) assert.ok(existsSync(join(ds.dir, "site", file)), file);
    for (const file of ["tokens", "tokens.css"]) assert.ok(!existsSync(join(ds.dir, "site", file)), `no ${file}`);
    assert.ok(readFileSync(join(ds.dir, "site/about/index.html"), "utf8").includes('src: url("../fonts/Body.woff2")'));
  } finally {
    ds.remove();
  }
});

test("site without site.tokenSite, its font files not installed: the note, no fonts folder, and the pages still written", () => {
  const ds = website({ fonts: { from: "elsewhere", files: { "400": "Body.woff2" } } });
  try {
    const result = ds.run("site");
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /The font files aren't in elsewhere, so site\/fonts\/ was skipped/);
    assert.match(result.stdout, /Wrote site\/: the pages, pictures\/\.\n$/);
    assert.ok(existsSync(join(ds.dir, "site/index.html")) && !existsSync(join(ds.dir, "site/fonts")));
  } finally {
    ds.remove();
  }
});

/** Two articles with a drawing each, the second not an index.html, and `more` pages. */
const drawn = (more = "") => `import { renderPage } from ${JSON.stringify(SHELL)};
import { articleCss, articleHtml } from ${JSON.stringify(ARTICLE)};
const svg = '<svg viewBox="0 0 100 40" xmlns="http://www.w3.org/2000/svg"><rect class="panel" x="1" y="1" width="40" height="20"/></svg>';
const article = (title) => ({ title, sections: [{ heading: "Path", blocks: [{ kind: "figure", svg, caption: "A box.", alt: "A box." }] }] });
const page = (id, out, base) => ({ id, out, build: (ctx) => renderPage({ title: id, description: id, base, current: id, main: articleHtml(article(id), { base }), css: articleCss(article(id)), version: ctx.version, repositoryUrl: ctx.addresses.REPOSITORY_URL }) });
export default { pages: [page("home", "index.html", ""), page("about", "about/more.html", "../")${more}], done: "Wrote the pages.", footer: { repository: "Code", notes: [] }, drawings: { back: "Return to" } };
`;

test("site:pages writes a page beside the article for each drawing, and says how many", () => {
  const ds = website({}, { "pages.mjs": drawn() });
  try {
    const result = ds.run("site:pages");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, "Wrote the pages.\nWrote 2 more page(s), one for each drawing in an article.\n");
    const read = (file: string) => readFileSync(join(ds.dir, "site", file), "utf8");
    assert.ok(read("path-figure-1/index.html").includes('<a class="drawing__back" href="../#path-figure-1-drawing">Return to home</a>'));
    assert.ok(read("path-figure-1/index.html").includes('src: url("../fonts/Body.woff2")'));
    assert.ok(read("about/path-figure-1/index.html").includes('<a class="drawing__back" href="../more.html#path-figure-1-drawing">Return to about</a>'));
    assert.ok(read("about/path-figure-1/index.html").includes('src: url("../../fonts/Body.woff2")'));
  } finally {
    ds.remove();
  }
});

test("site:pages stops when a drawing's page would take another page's place", () => {
  const ds = website({}, { "pages.mjs": drawn(`, { id: "taken", out: "path-figure-1/index.html", build: () => "" }`) });
  try {
    const result = ds.run("site:pages");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /site:pages: index\.html has a drawing whose page would be path-figure-1\/index\.html, which is another page already/);
  } finally {
    ds.remove();
  }
});

test("site.icon: every page names it and the files are copied; without it, no page names an icon", () => {
  const files = { "pages.mjs": drawn(), "art/tab.svg": "<svg/>\n", "art/tab.png": new Uint8Array([0x89, 0x50, 0x4e, 0x47]) };
  const pages = { "index.html": "", "about/more.html": "../", "about/path-figure-1/index.html": "../../" };
  for (const [icon, png] of [[undefined, false], [{ svg: "art/tab.svg" }, false], [{ svg: "art/tab.svg", png: "art/tab.png" }, true]] as const) {
    const ds = website(icon ? { icon } : {}, files);
    try {
      const result = ds.run("site:pages");
      assert.equal(result.status, 0, result.stderr);
      for (const [file, base] of Object.entries(pages)) {
        const html = readFileSync(join(ds.dir, "site", file), "utf8");
        const lines = html.split("\n").filter((line) => /rel="[a-z-]*icon"/.test(line));
        assert.deepEqual(lines, [
          ...(png ? [`<link rel="icon" type="image/png" sizes="180x180" href="${base}icon.png">`, `<link rel="apple-touch-icon" href="${base}icon.png">`] : []),
          ...(icon ? [`<link rel="icon" type="image/svg+xml" sizes="any" href="${base}icon.svg">`] : []),
        ], file);
      }
      assert.equal(existsSync(join(ds.dir, "site/icon.svg")), Boolean(icon));
      assert.equal(existsSync(join(ds.dir, "site/icon.png")), png);
    } finally {
      ds.remove();
    }
  }
  const ds = website({ icon: { svg: "art/none.svg" } });
  try {
    const result = ds.run("site:pages");
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /site\.icon\.svg names art\/none\.svg, which isn't there/);
  } finally {
    ds.remove();
  }
});

test("tokens:site without site.tokenSite says so in one line and writes nothing", () => {
  const ds = website({});
  try {
    const result = ds.run("tokens:site");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "foundry.config.json has no site.tokenSite: there is no token reference to write.\n");
    assert.ok(!existsSync(join(ds.dir, "site")));
  } finally {
    ds.remove();
  }
});

test("the header's menu: one group shows only its pages; with two, the groups' names and this one marked", () => {
  for (const nav of [[GUIDE], [GUIDE, MORE]]) {
    const ds = website({ nav });
    try {
      assert.equal(ds.run("site:pages").status, 0);
      const html = readFileSync(join(ds.dir, "site/index.html"), "utf8");
      const groups = '\n      <ul class="site-nav__groups"><li><a href="./" aria-current="true">Guide</a></li><li><a href="https://example.com/pewter">More</a></li></ul>';
      const menu = `<a class="brand" href="./">Pewter<span>0.0.1</span></a>${nav.length > 1 ? groups : ""}
      <ul class="site-nav__pages" aria-label="Guide"><li><a href="./" aria-current="page">Start here</a></li><li><a href="about/">About</a></li></ul>`;
      assert.ok(html.includes(menu), `${nav.length} group(s)`);
    } finally {
      ds.remove();
    }
  }
});
