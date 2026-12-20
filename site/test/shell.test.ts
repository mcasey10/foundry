// The page shell's family strip (site.family) and the diagram CSS from the color modes (site/render/diagram.ts). Runs
// against Tinplate's config (run.mjs): its strip links Foundry's site and its own, and its modes are Light (on :root)
// and Dark (also chosen by the operating system's preference).

import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { DESIGN_SYSTEM } from "../../tokens/load.mjs";
import { FILL_COLUMN, renderFramePage, renderPage, roleStyles, setAddresses, setFooter, textLimit } from "../shell.mjs";
import { DIAGRAM_CSS, diagramCss } from "../render/diagram";

// Tinplate's addresses module, read through its config at run time (Tinplate isn't in the package, which ships these tests).
const ADDRESSES: Record<string, string> = await import(pathToFileURL(resolve(DESIGN_SYSTEM.root, DESIGN_SYSTEM.config.addresses.module)).href);

const page = (base: string, current = "home") =>
  renderPage({ title: "T", description: "D", base, current, main: "<h1>T</h1>", version: "1.0.0", repositoryUrl: ADDRESSES.REPOSITORY_URL });

test("with site.family and no addresses module handed over, a page stops with one line", () => {
  setFooter({ repository: "Code", notes: [] });
  assert.throws(() => page(""), { message: "renderPage: site.family names address constants, but no addresses module was handed over (setAddresses)" });
});

test("the strip: after the skip link, before the header; the sites in order, this one marked, then Built with", () => {
  setAddresses({ ...ADDRESSES });
  const html = page("../", "tokens");
  const strip = `
<nav class="site-family" aria-label="Sites built with Foundry">
  <div class="site-family__inner">
    <ul><li><a href="https://foundry.example.com/">Foundry</a></li><li><a href="../" aria-current="true">Tinplate</a></li></ul>
    <a class="site-family__built" href="https://foundry.example.com/">Built with Foundry</a>
  </div>
</nav>`;
  assert.ok(html.includes(`<a class="skip" href="#main">Skip to content</a>${strip}\n<header class="site-header">`));
  assert.ok(page("").includes(`<a href="./" aria-current="true">Tinplate</a>`), "at the root, this site's link is ./");
  assert.match(html, /\.site-family \{ flex: none; background: var\(--tin-color-page\);/);
  const body = html.slice(html.indexOf("<body"));
  assert.equal((body.match(/aria-current="true"/g) ?? []).length, 1, "the strip's site only: Tinplate's menu has one group");
});

test("a menu of one group shows its pages and not its name, which still names the list for screen readers", () => {
  setAddresses({ ...ADDRESSES });
  const html = page("../", "tokens");
  assert.ok(!html.includes('<ul class="site-nav__groups">'));
  assert.ok(html.includes(`<a class="brand" href="../">Tinplate<span>1.0.0</span></a>
      <ul class="site-nav__pages" aria-label="Tinplate"><li><a href="../">Home</a></li><li><a href="../tokens/" aria-current="page">Tokens</a></li>`));
});

test("modes with a media query keep the System choice, and the switch starts on it", () => {
  const html = page("");
  assert.ok(html.includes(`<div class="theme" role="group" aria-label="Color mode">
      <button type="button" data-theme="system">System</button>
      <button type="button" data-theme="light">Light</button>
      <button type="button" data-theme="dark">Dark</button>
    </div>`));
  assert.ok(html.includes(`setTheme(root.getAttribute("data-mode") || "system", false);`));
});

test("a framed page has the strip above its bar", () => {
  const html = renderFramePage({ title: "T", description: "D", base: "../", bar: "Bar", links: "", frame: { src: "x.html", title: "X" }, version: "1.0.0" });
  assert.ok(/Skip to the example<\/a>\n<nav class="site-family"[\s\S]*<\/nav>\n<header class="frame-bar">/.test(html));
});

test("a constant site.family names that the module doesn't export stops the page", () => {
  const { FOUNDRY_SITE_URL: _, ...rest } = ADDRESSES;
  setAddresses(rest);
  assert.throws(() => page(""), { message: "site.family names FOUNDRY_SITE_URL, which definitions/addresses.ts doesn't export as an address" });
  setAddresses({ ...ADDRESSES });
});

test("code and pre take the full text color on their fill, so code in muted text is never muted on the tint", () => {
  setAddresses({ ...ADDRESSES });
  const html = page("");
  const [text, mono, hover] = ["text", "mono", "hover"].map((role) => roleStyles(`role(${role})`));
  assert.ok(html.includes(`\ncode { font: 13px/18px ${mono}; color: ${text}; background: ${hover}; border-radius: `), "code");
  assert.ok(html.includes(`\npre { margin: 0 0 12px; padding: 12px 16px; color: ${text}; background: ${hover}; border: `), "pre");
  assert.ok(html.includes(`\n.lead { font-size: 16px; color: ${roleStyles("role(textMuted)")}; }`), "the lead stays muted");
});

test("paragraphs fill the column with site.fillColumn, and stop at 72 characters without it", () => {
  setAddresses({ ...ADDRESSES });
  assert.equal(FILL_COLUMN, true, "Tinplate sets it");
  assert.ok(page("").includes("\np { margin: 0 0 16px; }\n"));
  assert.equal(textLimit(false), " max-width: 72ch;");
  assert.equal(textLimit(), "");
});

// The diagram CSS before pre.12, for light and dark on data-theme with dark also chosen by the system: diagramCss must
// give it byte for byte (in roles, as the renderers now write it).
const LIGHT_DARK = `
.diagram { margin: 24px 0; }
.diagram-frame { overflow-x: auto; border: 1px solid role(border); border-radius: role(radiusMd); background: role(panel); }
.diagram-frame:focus-visible { outline: 2px solid role(focus); outline-offset: 2px; }
.diagram img { display: block; width: 100%; height: auto; }
/* The diagram and its full-size link in the page's color mode: the system's, unless the switch sets one. */
.diagram .for-dark { display: none; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .diagram .for-light { display: none; }
  :root:not([data-theme="light"]) .diagram img.for-dark { display: block; }
  :root:not([data-theme="light"]) .diagram a.for-dark { display: inline; }
}
:root[data-theme="dark"] .diagram .for-light { display: none; }
:root[data-theme="dark"] .diagram img.for-dark { display: block; }
:root[data-theme="dark"] .diagram a.for-dark { display: inline; }
/* On a narrow screen the diagram keeps a readable size, and its frame scrolls sideways. */
@media (max-width: 720px) { .diagram img { width: 760px; max-width: none; } }
.diagram figcaption { margin-top: 8px; font-size: 13px; color: role(textMuted); }
`;

test("diagram CSS: light and dark with a media query give the rules as before, byte for byte", () => {
  const modes = { attribute: "data-theme", modes: [{ mode: "Light", value: "light", media: null }, { mode: "Dark", value: "dark", media: "(prefers-color-scheme: dark)" }] };
  assert.equal(diagramCss(modes, "Light"), LIGHT_DARK);
  assert.equal(DIAGRAM_CSS, LIGHT_DARK.replaceAll("data-theme", "data-mode"), "Tinplate's modes, on its data-mode attribute");
});

test("diagram CSS: two modes without a media query get attribute rules only, the root mode the default", () => {
  const modes = { attribute: "data-theme", modes: [{ mode: "Patina", value: "patina", media: null }, { mode: "Reference", value: "reference", media: null }] };
  const css = diagramCss(modes, "Patina");
  assert.ok(css.includes(`/* The diagram and its full-size link in the page's color mode: the system's, unless the switch sets one. */
.diagram .for-reference { display: none; }
:root[data-theme="reference"] .diagram .for-patina { display: none; }
:root[data-theme="reference"] .diagram img.for-reference { display: block; }
:root[data-theme="reference"] .diagram a.for-reference { display: inline; }
/* On a narrow screen`));
  assert.doesNotMatch(css, /prefers-color-scheme/);
});

test("diagram CSS: a third mode is hidden by default and keeps the system's mode from applying when chosen", () => {
  const modes = {
    attribute: "data-theme",
    modes: [{ mode: "Light", value: "light", media: null }, { mode: "Dark", value: "dark", media: "(prefers-color-scheme: dark)" }, { mode: "Dim", value: "dim", media: null }],
  };
  const css = diagramCss(modes, "Light");
  assert.ok(css.includes(".diagram .for-dark { display: none; }\n.diagram .for-dim { display: none; }\n@media (prefers-color-scheme: dark) {\n  :root:not([data-theme=\"light\"]):not([data-theme=\"dim\"]) .diagram .for-light { display: none; }"));
  assert.ok(css.includes(`:root[data-theme="dim"] .diagram .for-light { display: none; }\n:root[data-theme="dim"] .diagram .for-dark { display: none; }\n:root[data-theme="dim"] .diagram img.for-dim { display: block; }`));
});
