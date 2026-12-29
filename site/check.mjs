// Website check: opens every page of the built website (site/) in headless Chrome and fails if
//   • a page has an axe violation, in any color mode (the system preference is emulated, as a reader's
//     operating system would set it; a mode that no media query selects, which only the color switch chooses, is set
//     by its attribute, as the switch sets it; and the page is confirmed to be in that mode before axe runs), as it
//     loads and as it is without JavaScript: a page that shows one part at a time shows all of it without, so
//     every part is checked. (Its script marks what it adds, data-script-added, and the list it steps through,
//     data-stepping; the check undoes both. Turning scripts off in Chrome would stop axe too.);
//   • a page's step-through (the AI page, the demo replay) doesn't work by keyboard: Tab reaches Next, Enter and
//     Space work it, and a step's button opens that step;
//   • an article's parts that are worked by keyboard don't work by it: Tab reaches a collapsed contents line, Enter
//     opens it and Tab then reaches its first link; a drawing's linked box sits over its box (every one), Tab reaches
//     the first, and Enter opens its excerpt in the pop-up (focus on Close, Escape puts the excerpt back and focus on
//     the box) or goes to its anchor; and at phone width a wide drawing's frame scrolls inside itself, Tab reaches it
//     and an arrow key scrolls it;
//   • an article's closed block (details.article-closed) is open as the page loads, or Tab and Enter don't open and
//     close it; or a linked box whose excerpt is inside one doesn't open it in the pop-up with the block and the
//     address as they were, closed or open, or, followed as a plain link (as without JavaScript), doesn't open the block
//     and show the excerpt. (axe can't see inside a closed block, so the runs as without JavaScript open each one.);
//   • an article's drawing has no page of its own that works: at phone width and at a phone's held sideways, "View full
//     size" shows (44px high or more), and at 1280 it doesn't; Enter on it opens the page; there the drawing starts at the
//     window's left edge, right under the link back (44px high), as wide as the window alone makes it, with the article's
//     text alternative, one heading, and each linked box over its box; the link back, and the browser's Back, return to
//     the same place with focus on "View full size", in view even when the phone was turned in between; and with the page
//     opened directly, the link back goes to the drawing's place in the article. axe runs on the page in every color
//     mode, chosen by the switch on the article, so the page has to follow the saved choice. Its links are followed with
//     the others;
//   • the cue above a wide drawing doesn't show while its frame scrolls sideways, or shows while it doesn't, at four
//     widths;
//   • two sections side by side (.article-sections) aren't beside each other at 1280, or one under the other at phone
//     width, or either isn't a region with its heading's name to a screen reader;
//   • a framed story that changes mode in place (FRAME_THEME_JS's inPlace) is opened again by the color switch, or
//     doesn't show the mode it chose;
//   • a page scrolls sideways at phone width (site.check.phoneWidth: 375px);
//   • an internal link or anchor goes nowhere: every link on every page is followed to its file, and an
//     anchor (#…) to an element with that id;
//   • a link or frame into Storybook names a story or docs page that the built Storybook doesn't have
//     (its index.json, in site.storybook.path): renaming Examples › Pool loans would otherwise leave /example/ blank;
//   • a page's link-preview picture (og:image) on this website isn't in site/ (the website's address comes from the
//     AI export's index.json: the site's copy of it, the site.copy entry from ai.out, else ai.out itself; with no AI
//     export, from addresses.website in the addresses module: site/preview-images.mjs);
//   • a page's menu doesn't mark its own group and itself, and only those, or doesn't list its group's pages in
//     order (site.nav: NAV in shell.mjs), or a menu of one group shows the group's name. A framed page (/example/) has
//     a slim bar instead of the menu;
//   • the color switch's pressed button (aria-pressed) isn't the mode on screen, in any mode, as loaded: that mode's,
//     or System's while the reader's system chooses (a site whose modes have no media query has no System button;
//     its summary counts these checks);
//   • with site.family, a page's family strip doesn't list the family's sites in order with the "Built with" link
//     last, doesn't mark this site and only it, or isn't one line that fits at phone width. Its links to the other
//     sites are external, so they aren't followed; axe checks it with the rest of the page in every color mode.
// Storybook (site/storybook/) is checked story by story by check:a11y; here only links into it are followed (and
// axe doesn't reach into the frame on /example/, which shows a story).
//
// The pages it opens, the phone width, the site folder and the color modes come from foundry.config.json (`site`); the
// attribute that sets a mode, its values and the color scheme that selects each come from `css` (colorModesOf).
//
// Usage: foundry check:site   (needs the built site: run foundry site at the repo root first)
// Chrome: CHROME_PATH, or the usual install location.

import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize, resolve } from "node:path";
import WebSocket from "ws";
import { startChrome } from "../lib/chrome.mjs";
import { commandLine } from "../config/load.mjs";
import { NAV, SYSTEM_CHOICE } from "./shell.mjs";
import { previewImageProblems, websiteAddress } from "./preview-images.mjs";
import { DESIGN_SYSTEM, collectionOf, colorModesOf, loadTokens } from "../tokens/load.mjs";

const { root, config } = DESIGN_SYSTEM;
const site = resolve(root, config.site.out);
if (!existsSync(join(site, "index.html"))) {
  console.error(`${config.site.out}/ is missing. Run \`${commandLine(config, "site")}\` at the repo root first.`);
  process.exit(1);
}
const COLOR_MODES = colorModesOf(loadTokens(), collectionOf(config.site.colorCollection));
const THEMES = COLOR_MODES.modes.map((m) => m.mode);
const PHONE_WIDTH = config.site.check.phoneWidth;
/**
 * Pages linked before they are built: each is allowed to be missing, and the check says so. The list must be
 * empty before a release: remove a page from it in the change that builds it.
 */
const PENDING = [];
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

// ------------------------------------------------------------ the site, served as GitHub Pages serves it

/** The file a site path serves: a folder serves its index.html. */
function fileFor(path) {
  const file = join(site, normalize(decodeURIComponent(path)).replace(/^[/\\]+/, ""));
  if (existsSync(file) && statSync(file).isDirectory()) return join(file, "index.html");
  return file;
}
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ico": "image/x-icon" };
const server = createServer((request, response) => {
  const url = new URL(request.url, "http://x");
  const file = fileFor(url.pathname);
  if (existsSync(join(site, url.pathname)) && statSync(join(site, url.pathname)).isDirectory() && !url.pathname.endsWith("/")) {
    response.writeHead(301, { location: `${url.pathname}/` });
    return response.end();
  }
  try {
    const body = readFileSync(file);
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${server.address().port}`;

// ------------------------------------------------------------ the pages, and every internal link on them

/** The website's own pages: the ones site.check.pages lists (never Storybook's or the copied folders'). */
const PAGES = [...config.site.check.pages, ...PENDING.filter((p) => existsSync(join(site, p, "index.html")))].filter((p) => existsSync(join(site, p, "index.html")));
/** The pages that hold one drawing each, by the article that links to them ("View full size"), as site paths. */
const DRAWINGS = new Map(
  PAGES.map((page) => {
    const html = readFileSync(join(site, page, "index.html"), "utf8");
    return [page, [...html.matchAll(/<a class="article-figure__open" href="([^"]+)"/g)].map((m) => `${page}${m[1]}`)];
  })
);
const problems = [];
const pending = new Set();
/** Where the site holds the built Storybook (site.storybook.path), with a closing slash: "storybook/". */
const STORYBOOK = (config.site.storybook?.path ?? "storybook/").replace(/\/?$/, "/");
/** Storybook's stories and docs pages, by id, as the built Storybook lists them. */
const storybookIndex = join(site, STORYBOOK, "index.json");
const storyIds = existsSync(storybookIndex) ? new Set(Object.keys(JSON.parse(readFileSync(storybookIndex, "utf8")).entries)) : null;
if (!storyIds && config.site.storybook) problems.push(`${STORYBOOK}index.json is missing: the links into Storybook can't be checked`);
/** The address the site is published at, to find og:image pictures in site/ (site/preview-images.mjs). */
const address = await websiteAddress(root, config, site);
let stories = 0;
const idsOf = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
let links = 0;
// A drawing's page that isn't there is reported once, by the article's link to it.
for (const page of [...PAGES, ...[...DRAWINGS.values()].flat().filter((p) => existsSync(join(site, p, "index.html")))]) {
  const html = readFileSync(join(site, page, "index.html"), "utf8");
  for (const [, raw] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const href = raw.replace(/&amp;/g, "&");
    if (/^(https?:|mailto:|data:)/.test(href)) continue;
    links++;
    const target = new URL(href, `${origin}/${page}`);
    const path = target.pathname.slice(1);
    const pathFolder = path.endsWith("/") || path === "" ? path : null;
    if (PENDING.some((p) => path === p || path.startsWith(p))) {
      if (!existsSync(join(site, path, pathFolder !== null ? "index.html" : ""))) {
        pending.add(path.split("#")[0] || path);
        continue;
      }
    }
    const file = fileFor(target.pathname);
    if (!existsSync(file)) {
      problems.push(`/${page}: "${href}" goes nowhere (${target.pathname})`);
      continue;
    }
    // Into Storybook: iframe.html?id=<id>, or the manager's ?path=/story/<id> or /docs/<id>.
    if (path.startsWith(STORYBOOK) && storyIds) {
      const id = target.searchParams.get("id") ?? /^\/(?:story|docs)\/([^&]+)/.exec(target.searchParams.get("path") ?? "")?.[1];
      if (id) {
        stories++;
        if (!storyIds.has(id)) problems.push(`/${page}: "${href}" names "${id}", which the built Storybook doesn't have (${STORYBOOK}index.json)`);
      }
    }
    if (target.hash && file.endsWith(".html") && !file.startsWith(join(site, STORYBOOK))) {
      const id = decodeURIComponent(target.hash.slice(1));
      if (!idsOf(readFileSync(file, "utf8")).has(id)) problems.push(`/${page}: "${href}" has no element with id "${id}"`);
    }
  }
}

// The menu: each page marks its own group (aria-current="true"; a menu of one group doesn't show it) and itself
// (aria-current="page"), and lists its group's pages in NAV's order.
let menus = 0;
const labelsOf = (html, attr) => [...html.matchAll(new RegExp(`<a [^>]*${attr}[^>]*>([^<]*)</a>`, "g"))].map((m) => m[1]);
for (const group of NAV) {
  for (const item of group.items) {
    if (item.path === undefined || !PAGES.includes(item.path)) continue;
    const html = readFileSync(join(site, item.path, "index.html"), "utf8");
    if (html.includes('class="frame-bar"')) continue;
    const nav = /<nav class="site-nav"[\s\S]*?<\/nav>/.exec(html)?.[0];
    if (!nav) {
      problems.push(`/${item.path}: has no site menu`);
      continue;
    }
    menus++;
    const marked = labelsOf(nav, 'aria-current="true"');
    if (NAV.length === 1) {
      if (nav.includes("site-nav__groups")) problems.push(`/${item.path}: the menu shows its one group's name`);
    } else if (marked.join() !== group.label) problems.push(`/${item.path}: the menu marks the group [${marked.join(", ")}], not "${group.label}"`);
    const here = labelsOf(nav, 'aria-current="page"');
    if (here.join() !== item.label) problems.push(`/${item.path}: the menu marks [${here.join(", ")}], not "${item.label}"`);
    const pages = labelsOf(/<ul class="site-nav__pages"[\s\S]*?<\/ul>/.exec(nav)?.[0] ?? "", "href");
    if (pages.join() !== group.items.map((i) => i.label).join()) problems.push(`/${item.path}: the menu's second row is [${pages.join(", ")}]`);
  }
}

// The family strip (site.family): the sites in order, then the "Built with" link; this site marked, and only it.
const FAMILY = config.site.family ?? null;
let strips = 0;
if (FAMILY) {
  const expected = [...FAMILY.sites.map((s) => s.label), ...(FAMILY.builtWith ? [FAMILY.builtWith.label] : [])];
  for (const page of PAGES) {
    const html = readFileSync(join(site, page, "index.html"), "utf8");
    const strip = /<nav class="site-family"[\s\S]*?<\/nav>/.exec(html)?.[0];
    if (!strip) {
      problems.push(`/${page}: has no family strip (site.family)`);
      continue;
    }
    strips++;
    const labels = labelsOf(strip, "href");
    if (labels.join() !== expected.join()) problems.push(`/${page}: the family strip lists [${labels.join(", ")}], not [${expected.join(", ")}]`);
    const here = labelsOf(strip, 'aria-current="true"');
    if (here.join() !== FAMILY.current) problems.push(`/${page}: the family strip marks [${here.join(", ")}], not "${FAMILY.current}"`);
  }
}

for (const page of PAGES) problems.push(...previewImageProblems(page, readFileSync(join(site, page, "index.html"), "utf8"), address, site));

// ------------------------------------------------------------ Chrome: axe in every color mode, and phone width

const chrome = startChrome({ name: "site", width: 1280, height: 900 });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function openTab() {
  const devtools = await chrome.devtools();
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const target = await (await fetch(`${devtools}/json/new?about:blank`, { method: "PUT" })).json();
      const socket = new WebSocket(target.webSocketDebuggerUrl);
      await new Promise((done, fail) => (socket.once("open", done), socket.once("error", fail)));
      let id = 0;
      const waiting = new Map();
      socket.on("message", (data) => {
        const message = JSON.parse(data);
        if (message.id && waiting.has(message.id)) {
          waiting.get(message.id)(message);
          waiting.delete(message.id);
        }
      });
      const send = (method, params = {}) => new Promise((done) => (waiting.set(++id, done), socket.send(JSON.stringify({ id, method, params }))));
      const evaluate = async (expression) => {
        const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
        if (result?.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "evaluation failed");
        return result?.result?.value;
      };
      await send("Page.enable");
      return { send, evaluate, close: () => socket.close() };
    } catch {
      await sleep(250);
    }
  }
  throw new Error("Chrome didn't start");
}

async function load(tab, url) {
  await tab.send("Page.navigate", { url });
  for (let waited = 0; waited < 15000; waited += 100) {
    await sleep(100);
    if ((await tab.evaluate("document.readyState").catch(() => "")) === "complete") break;
  }
  await tab.evaluate("document.fonts.ready.then(() => true)");
}

/** Presses a key in the page, as a keyboard does. */
async function press(tab, key) {
  const keys = {
    Tab: { code: "Tab", keyCode: 9 },
    Enter: { code: "Enter", keyCode: 13, text: "\r" },
    " ": { code: "Space", keyCode: 32, text: " " },
    Escape: { code: "Escape", keyCode: 27 },
    ArrowRight: { code: "ArrowRight", keyCode: 39 },
  };
  const { code, keyCode, text } = keys[key];
  await tab.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode, text });
  await tab.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode });
  await sleep(50);
}

/** A page's step-through, by keyboard alone. */
async function checkSteps(tab, page) {
  const shown = () => tab.evaluate(`[...document.querySelectorAll(".steps > li")].filter((s) => !s.hidden).map((s) => s.id).join(",")`);
  const current = () => tab.evaluate(`document.querySelector('.stepper [aria-current="step"]')?.textContent ?? ""`);
  await load(tab, `${origin}/${page}`);
  if ((await shown()) !== "step-1") return problems.push(`/${page}: the step-through doesn't open on step 1 alone`);
  let tabs = 0;
  while (!(await tab.evaluate(`document.activeElement?.textContent === "Next"`))) {
    if (++tabs > 300) return problems.push(`/${page}: Tab never reaches Next`);
    await press(tab, "Tab");
  }
  await press(tab, "Enter");
  if ((await shown()) !== "step-2" || !(await current()).startsWith("2.")) problems.push(`/${page}: Enter on Next doesn't open step 2`);
  if (!(await tab.evaluate(`document.activeElement?.id === "step-2-title"`))) problems.push(`/${page}: after Next, focus isn't on the step's heading`);
  await tab.evaluate(`[...document.querySelectorAll(".stepper button")][5].focus()`);
  await press(tab, " ");
  if ((await shown()) !== "step-6" || !(await current()).startsWith("6.")) problems.push(`/${page}: Space on step 6's button doesn't open it`);
  await load(tab, `${origin}/${page}#step-4`);
  if ((await shown()) !== "step-4") problems.push(`/${page}#step-4: the address doesn't open step 4`);
}

/** Presses Tab until `test` (an expression) is true of the focused element; false after 300 presses. */
async function tabTo(tab, test) {
  for (let tabs = 0; !(await tab.evaluate(`(() => { const e = document.activeElement; return Boolean(e && (${test})); })()`)); tabs++) {
    if (tabs > 300) return false;
    await press(tab, "Tab");
  }
  return true;
}

/** An article's collapsed contents line (details.article-contents--collapsed), by keyboard alone. */
async function checkContents(tab, page) {
  await load(tab, `${origin}/${page}`);
  const open = () => tab.evaluate(`document.querySelector("details.article-contents--collapsed").open`);
  if (await open()) problems.push(`/${page}: the collapsed contents line is open as the page loads`);
  if (!(await tabTo(tab, `e.matches("details.article-contents--collapsed > summary")`))) return problems.push(`/${page}: Tab never reaches the contents line`);
  await press(tab, "Enter");
  if (!(await open())) return problems.push(`/${page}: Enter on the contents line doesn't open it`);
  await press(tab, "Tab");
  if (!(await tab.evaluate(`document.activeElement === document.querySelector("details.article-contents--collapsed nav a")`))) problems.push(`/${page}: after the contents line opens, Tab doesn't reach its first link`);
}

/** A drawing's linked boxes (.article-figure--linked): each link over its box, and the first in-page one by keyboard. */
async function checkLinkedFigures(tab, page) {
  await load(tab, `${origin}/${page}`);
  const off = await tab.evaluate(`[...document.querySelectorAll(".article-figure--linked a.article-figure__box")].flatMap((a) => {
    const box = document.getElementById(a.dataset.box);
    if (!box) return [a.dataset.box + ": no element with that id"];
    const [l, b] = [a.getBoundingClientRect(), box.getBoundingClientRect()];
    const far = Math.max(Math.abs(l.left - b.left), Math.abs(l.top - b.top), Math.abs(l.right - b.right), Math.abs(l.bottom - b.bottom));
    return far > 1.5 ? [a.dataset.box + ": its link is " + far.toFixed(1) + "px off the box"] : [];
  })`);
  for (const o of off) problems.push(`/${page}: a linked box, ${o}`);
  const boxes = await tab.evaluate(`document.querySelectorAll(".article-figure--linked a.article-figure__box").length`);
  const first = `e.matches(".article-figure--linked a.article-figure__box[href^='#']")`;
  if (!(await tab.evaluate(`Boolean(document.querySelector(".article-figure--linked a.article-figure__box[href^='#']"))`))) return boxes;
  if (!(await tabTo(tab, first))) {
    problems.push(`/${page}: Tab never reaches a linked box`);
    return boxes;
  }
  const hash = await tab.evaluate(`document.activeElement.hash`);
  await press(tab, "Enter");
  await sleep(100);
  const target = `document.getElementById(decodeURIComponent(${JSON.stringify(hash)}.slice(1)))`;
  const dialog = await tab.evaluate(`(() => { const d = document.querySelector("dialog[open]"); if (!d) return null; const t = ${target};
    return { holds: Boolean(t && d.contains(t)), close: document.activeElement === d.querySelector("button") }; })()`);
  if (dialog) {
    if (!dialog.holds) problems.push(`/${page}: the pop-up doesn't hold the box's excerpt (${hash})`);
    if (!dialog.close) problems.push(`/${page}: when the pop-up opens, focus isn't on its Close button`);
    await press(tab, "Escape");
    await sleep(100);
    const after = await tab.evaluate(`(() => { const t = ${target};
      return { open: Boolean(document.querySelector("dialog")), back: Boolean(t && !t.closest("dialog") && t.closest("main")), focus: document.activeElement?.hash === ${JSON.stringify(hash)} }; })()`);
    if (after.open) problems.push(`/${page}: Escape doesn't close the pop-up`);
    if (!after.back) problems.push(`/${page}: after the pop-up closes, the excerpt isn't back in the page`);
    if (!after.focus) problems.push(`/${page}: after the pop-up closes, focus isn't back on the box`);
    parts.popups++;
  } else if ((await tab.evaluate("location.hash")) !== hash) problems.push(`/${page}: Enter on a linked box neither opens its excerpt nor goes to ${hash}`);
  return boxes;
}

/** An article's closed blocks (details.article-closed), by keyboard, and the linked boxes whose excerpt is inside one. */
async function checkClosed(tab, page) {
  await load(tab, `${origin}/${page}`);
  const open = () => tab.evaluate(`[...document.querySelectorAll("details.article-closed")].map((d) => d.open)`);
  const loaded = await open();
  if (loaded.some(Boolean)) problems.push(`/${page}: a closed block is open as the page loads`);
  for (const i of loaded.keys()) {
    if (!(await tabTo(tab, `e === document.querySelectorAll("details.article-closed")[${i}].querySelector("summary")`))) {
      problems.push(`/${page}: Tab never reaches closed block ${i + 1}'s line`);
      continue;
    }
    for (const want of [true, false]) {
      await press(tab, "Enter");
      if ((await open())[i] !== want) problems.push(`/${page}: Enter on closed block ${i + 1}'s line doesn't ${want ? "open" : "close"} it`);
    }
  }
  // Each box whose excerpt is in a closed block, with the blocks closed, then open: the pop-up, and nothing else.
  const boxes = await tab.evaluate(`[...document.querySelectorAll(".article-figure--linked a.article-figure__box[href^='#']")]
    .filter((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))?.closest("details.article-closed")).map((a) => a.hash)`);
  const where = (/** @type {string} */ hash) => `document.getElementById(decodeURIComponent(${JSON.stringify(hash)}.slice(1)))`;
  const box = (/** @type {string} */ hash) => `document.querySelector(${JSON.stringify(`.article-figure--linked a.article-figure__box[href="${hash}"]`)})`;
  for (const state of [false, true]) {
    await load(tab, `${origin}/${page}`);
    await tab.evaluate(`document.querySelectorAll("details.article-closed").forEach((d) => { d.open = ${state}; })`);
    const blocks = JSON.stringify(await open());
    for (const hash of boxes) {
      const said = `/${page}: the box for ${hash}, its closed block ${state ? "open" : "closed"}`;
      await tab.evaluate(`${box(hash)}.focus()`);
      await press(tab, "Enter");
      await sleep(100);
      const shown = await tab.evaluate(`(() => { const d = document.querySelector("dialog[open]"), t = ${where(hash)}; return Boolean(d && t && d.contains(t) && t.getBoundingClientRect().height > 0); })()`);
      if (!shown) problems.push(`${said}: Enter doesn't show its excerpt in the pop-up`);
      if (JSON.stringify(await open()) !== blocks) problems.push(`${said}: the pop-up changes a closed block`);
      await press(tab, "Escape");
      await sleep(100);
      if (JSON.stringify(await open()) !== blocks) problems.push(`${said}: closing the pop-up changes a closed block`);
      if (await tab.evaluate("location.hash")) problems.push(`${said}: the pop-up changes the page's address`);
      if (!(await tab.evaluate(`Boolean(${where(hash)}?.closest("details.article-closed")) && !document.querySelector("dialog")`))) problems.push(`${said}: after the pop-up closes, the excerpt isn't back in its closed block`);
      parts.closedBoxes += state ? 0 : 1;
    }
  }
  // As without JavaScript: the box's link with no script on it (a copy of it), followed as a browser follows a link.
  for (const hash of boxes) {
    await load(tab, `${origin}/${page}`);
    await tab.evaluate(`(() => { const a = ${box(hash)}, plain = a.cloneNode(true); a.replaceWith(plain); plain.focus(); })()`);
    await press(tab, "Enter");
    await sleep(200);
    const seen = await tab.evaluate(`(() => { const t = ${where(hash)}, r = t.getBoundingClientRect(); return { open: t.closest("details.article-closed").open, there: location.hash === ${JSON.stringify(hash)}, view: r.height > 0 && r.top < innerHeight && r.bottom > 0 }; })()`);
    if (!seen.there || !seen.open || !seen.view) problems.push(`/${page}: without JavaScript, the box for ${hash} doesn't open its closed block and show the excerpt`);
  }
  return loaded.length;
}

/** Where each pair of sections side by side (.article-sections) is drawn: beside each other, or one under the other. */
const besidePlaces = (tab) =>
  tab.evaluate(`[...document.querySelectorAll(".article-sections")].map((w) => { const [a, b] = [...w.children].map((s) => s.getBoundingClientRect());
    return w.children.length !== 2 ? "not two sections" : !a.width || !b.width ? "a section has no box" : Math.abs(a.top - b.top) < 1 && b.left >= a.right ? "beside" : b.top >= a.bottom && Math.abs(a.left - b.left) < 1 ? "under" : "neither"; })`);

/** Two sections side by side, at 1280: beside each other, and each still a region named by its heading. */
async function checkBeside(tab, page) {
  await load(tab, `${origin}/${page}`);
  const places = await besidePlaces(tab);
  places.forEach((p, i) => p !== "beside" && problems.push(`/${page}: pair ${i + 1} of sections isn't side by side at 1280 (${p})`));
  const { result } = await tab.send("Accessibility.getFullAXTree");
  const regions = new Set(result.nodes.filter((n) => !n.ignored && n.role?.value === "region").map((n) => n.name?.value));
  const headings = await tab.evaluate(`[...document.querySelectorAll(".article-sections > .article-section > h2")].map((h) => h.textContent)`);
  for (const h of headings) if (!regions.has(h)) problems.push(`/${page}: the section "${h}", side by side with another, isn't a region to a screen reader`);
  return places.length;
}

/**
 * A framed story that changes mode in place (FRAME_THEME_JS's inPlace, which marks its frame with the selector that says
 * the story is drawn): once it is drawn, each button of the color switch changes the story's mode, and the story is the
 * same one, never opened again.
 */
async function checkFrameTheme(tab, page) {
  const frame = `document.querySelector(".frame-main iframe[data-theme-in-place]")`;
  const until = async (/** @type {string} */ test, /** @type {number} */ limit) => {
    for (let waited = 0; waited < limit; waited += 100) {
      if (await tab.evaluate(`Boolean(${test})`)) return true;
      await sleep(100);
    }
    return false;
  };
  await load(tab, `${origin}/${page}`);
  if (!(await until(`(() => { const f = ${frame}; return f.contentDocument?.querySelector(f.dataset.themeInPlace) && f.contentWindow.__STORYBOOK_ADDONS_CHANNEL__; })()`, 20000))) {
    return problems.push(`/${page}: the framed story never shows "${await tab.evaluate(`${frame}.dataset.themeInPlace`)}", or has no Storybook channel`);
  }
  await tab.evaluate(`void (${frame}.contentWindow.__checkSiteSameStory = true)`);
  for (const { mode, value } of [...COLOR_MODES.modes].reverse().concat(COLOR_MODES.modes.slice(1))) {
    await tab.evaluate(`document.querySelector(${JSON.stringify(`.theme button[data-theme="${value}"]`)}).click()`);
    const shows = await until(`${frame}.contentDocument?.readyState === "complete" && ${frame}.contentWindow.eval(${JSON.stringify(COLOR_MODES.current)}) === ${JSON.stringify(value)}`, 5000);
    if (!shows) problems.push(`/${page}: the framed story doesn't show ${mode} after the color switch`);
    if (!(await tab.evaluate(`${frame}.contentWindow.__checkSiteSameStory === true`))) {
      problems.push(`/${page}: the framed story was opened again when the color switch chose ${mode}, instead of changing in place`);
      break;
    }
  }
  await tab.evaluate(`(() => { try { localStorage.removeItem(${JSON.stringify(config.site.themeStorageKey)}); } catch (e) {} })()`);
  parts.inPlace++;
}

/** At phone width, each wide drawing's frame (.article-figure__frame--scroll) scrolls inside itself, by keyboard too. */
async function checkScrollFrames(tab, page) {
  const frames = await tab.evaluate(`[...document.querySelectorAll(".article-figure__frame--scroll")].map((f) => ({ scroll: f.scrollWidth, view: f.clientWidth, tabindex: f.getAttribute("tabindex") }))`);
  frames.forEach((f, i) => {
    if (f.scroll <= f.view) problems.push(`/${page}: wide drawing ${i + 1}'s frame doesn't scroll at phone width (${f.scroll}px in ${f.view}px)`);
    // Chrome lets Tab reach a box that scrolls; other browsers need the frame's tabindex.
    if (f.tabindex !== "0") problems.push(`/${page}: wide drawing ${i + 1}'s frame has no tabindex="0", so not every browser's keyboard reaches it`);
  });
  if (!(await tabTo(tab, `e.matches(".article-figure__frame--scroll")`))) {
    problems.push(`/${page}: Tab never reaches a wide drawing's frame`);
    return frames.length;
  }
  await press(tab, "ArrowRight");
  await sleep(200);
  if (!((await tab.evaluate(`document.activeElement.scrollLeft`)) > 0)) problems.push(`/${page}: an arrow key doesn't scroll the wide drawing's frame it is on`);
  return frames.length;
}

/** Waits until `test` (an expression) is true in the page, a page being opened included; false after `limit` ms. */
async function waitUntil(tab, test, limit = 5000) {
  for (let waited = 0; waited < limit; waited += 50) {
    if (await tab.evaluate(`Boolean(${test})`).catch(() => false)) return true;
    await sleep(50);
  }
  return false;
}
const window_ = (tab, width, height, mobile = true) => tab.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
/** That the page at a site path is open and drawn. */
const isAt = (path) => `location.pathname === ${JSON.stringify(`/${path}`)} && document.readyState === "complete"`;
const violationsOf = (tab) =>
  tab.evaluate(`axe.run(document, { iframes: false }).then((r) => r.violations.map((v) => ({ rule: v.id, impact: v.impact, help: v.help, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })))`);

/** An article's drawings: the link to each one's own page, that page, and the way back. */
async function checkDrawings(tab, article, drawings) {
  const open = (i) => `document.querySelectorAll("a.article-figure__open")[${i}]`;
  const shown = () => tab.evaluate(`[...document.querySelectorAll("a.article-figure__open")].map((a) => a.getBoundingClientRect().height)`);
  const drawn = await tab.evaluate(`document.querySelectorAll(".article-figure svg").length`);
  if (drawn !== drawings.length) problems.push(`/${article}: ${drawn} drawing(s), and ${drawings.length} link(s) to a drawing's own page`);
  // The link: in a narrow window and in a low one, never in a large one.
  for (const [width, height, want] of [[1280, 900, false], [PHONE_WIDTH, 812, true], [812, PHONE_WIDTH, true]]) {
    await window_(tab, width, height, width < 1000);
    await load(tab, `${origin}/${article}`);
    (await shown()).forEach((h, i) => {
      if (want ? h < 44 : h > 0) problems.push(`/${article}: "View full size" ${i + 1} is ${h}px high at ${width} × ${height}, ${want ? "not 44px or more" : "where it shouldn't show"}`);
    });
  }
  // The cue: exactly while the frame scrolls.
  for (const width of [PHONE_WIDTH, 812, 1024, 1280]) {
    await window_(tab, width, 900, width < 1000);
    await load(tab, `${origin}/${article}`);
    const wrong = await tab.evaluate(`[...document.querySelectorAll(".article-figure[data-min-width]")].map((f) => { const s = f.querySelector(".article-figure__frame--scroll");
      return { over: s.scrollWidth > s.clientWidth, cue: f.querySelector(".article-figure__cue").getBoundingClientRect().height > 0 }; }).filter((f) => f.over !== f.cue)`);
    for (const f of wrong) problems.push(`/${article}: at ${width} wide, a drawing ${f.over ? "scrolls sideways without its cue" : "shows its cue and doesn't scroll sideways"}`);
  }
  for (const [i, drawing] of drawings.entries()) {
    const said = `/${drawing}`;
    for (const [width, height] of [[PHONE_WIDTH, 812], [812, PHONE_WIDTH]]) {
      await window_(tab, width, height);
      await load(tab, `${origin}/${article}`);
      const before = await tab.evaluate(`(() => { const a = ${open(i)}; a.scrollIntoView({ block: "center" }); a.focus({ preventScroll: true });
        const f = a.closest("figure"), s = f.querySelector("svg"), b = s.viewBox.baseVal, min = Number(f.dataset.minWidth ?? 0);
        return { y: scrollY, alt: s.getAttribute("aria-label") ?? f.querySelector(".article-figure__alt").textContent, shown: s.getBoundingClientRect().width,
          want: Math.max(innerWidth, min, Math.min(b.width, (innerHeight * b.width) / b.height)) }; })()`);
      await press(tab, "Enter");
      if (!(await waitUntil(tab, isAt(drawing)))) {
        problems.push(`/${article}: Enter on "View full size" ${i + 1} doesn't open ${said}`);
        break;
      }
      await tab.evaluate("document.fonts.ready.then(() => true)");
      const page = await tab.evaluate(`(() => { const s = document.querySelector(".article-figure svg"), r = s.getBoundingClientRect(), b = document.querySelector(".drawing__back").getBoundingClientRect();
        const off = [...document.querySelectorAll("a.article-figure__box")].filter((a) => { const [l, x] = [a, document.getElementById(a.dataset.box)].map((e) => e.getBoundingClientRect());
          return Math.max(Math.abs(l.left - x.left), Math.abs(l.top - x.top), Math.abs(l.right - x.right), Math.abs(l.bottom - x.bottom)) > 1.5; }).map((a) => a.dataset.box);
        return { left: r.left + scrollX, width: r.width, gap: r.top - b.bottom, back: b.height, headings: document.querySelectorAll("h1, h2, h3").length, off,
          alt: s.getAttribute("aria-label") ?? document.querySelector(".article-figure__alt")?.textContent }; })()`);
      const at = `${said} at ${width} × ${height}`;
      if (Math.abs(page.left) > 0.5) problems.push(`${at}: the drawing starts ${page.left}px from the window's edge`);
      if (Math.abs(page.width - before.want) > 1 || page.width < before.shown - 0.5) problems.push(`${at}: the drawing is ${page.width.toFixed(1)}px wide, not the ${before.want.toFixed(1)}px the window gives it (${before.shown.toFixed(1)}px in the article)`);
      if (Math.abs(page.gap) > 0.5) problems.push(`${at}: the drawing starts ${page.gap}px below the link back, not right under it`);
      if (page.back < 44) problems.push(`${at}: the link back is ${page.back}px high, not 44px or more`);
      if (page.headings !== 1) problems.push(`${at}: ${page.headings} headings, not one`);
      if (page.alt !== before.alt) problems.push(`${at}: its text alternative isn't the article's`);
      for (const box of page.off) problems.push(`${at}: the link for ${box} isn't over its box`);
      // Back, upright by the page's own link and sideways by the browser's: the same place, and focus on the link.
      if (width === PHONE_WIDTH) {
        if (!(await tabTo(tab, `e.matches(".drawing__back")`))) problems.push(`${at}: Tab never reaches the link back`);
        await press(tab, "Enter");
      } else await tab.evaluate("void history.back()");
      const how = width === PHONE_WIDTH ? "the link back" : "the browser's Back";
      if (!(await waitUntil(tab, isAt(article)))) problems.push(`${at}: ${how} doesn't return to /${article}`);
      else if (!(await waitUntil(tab, `Math.abs(scrollY - ${before.y}) <= 2 && document.activeElement === ${open(i)} && !location.hash`, 2000)))
        problems.push(`${at}: ${how} doesn't return to the same place with focus on "View full size"`);
    }
    // The phone turned while the drawing's page is open: back finds the link in view, though the article is laid out anew.
    await window_(tab, PHONE_WIDTH, 812);
    await load(tab, `${origin}/${article}`);
    await tab.evaluate(`(() => { const a = ${open(i)}; a.scrollIntoView({ block: "center" }); a.focus({ preventScroll: true }); })()`);
    await press(tab, "Enter");
    if (await waitUntil(tab, isAt(drawing))) {
      await window_(tab, 812, PHONE_WIDTH);
      await tab.evaluate(`document.querySelector(".drawing__back").focus()`);
      await press(tab, "Enter");
      if (!(await waitUntil(tab, `${isAt(article)} && document.activeElement === ${open(i)} && (() => { const r = ${open(i)}.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`)))
        problems.push(`${said}: after the phone is turned, the link back doesn't return to "View full size", in view and with focus`);
    }
    // Opened directly: the link back goes to the drawing's place in the article.
    await window_(tab, PHONE_WIDTH, 812);
    await load(tab, "about:blank");
    await load(tab, `${origin}/${drawing}`);
    await tab.evaluate(`document.querySelector(".drawing__back").focus()`);
    await press(tab, "Enter");
    if (!(await waitUntil(tab, `${isAt(article)} && location.hash && document.activeElement === ${open(i)} && (() => { const r = ${open(i)}.closest("figure").getBoundingClientRect(); return r.top > -2 && r.top < innerHeight; })()`)))
      problems.push(`${said}, opened directly: the link back doesn't go to the drawing's place in /${article}`);
    // axe, in each mode as the reader chose it on the article, while the system asks for another.
    for (const { mode, value, scheme } of COLOR_MODES.modes) {
      runs++;
      await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme === "dark" ? "light" : "dark" }] });
      await load(tab, `${origin}/${article}`);
      await tab.evaluate(`document.querySelector(${JSON.stringify(`.theme button[data-theme="${value}"]`)}).click()`);
      await load(tab, `${origin}/${drawing}`);
      const now = await tab.evaluate(COLOR_MODES.current);
      if (now !== value) problems.push(`${said}: shows ${now} after the reader chose ${mode} on /${article}`);
      await tab.evaluate(axeSource);
      for (const v of await violationsOf(tab)) problems.push(`${said} (${mode}): ${v.rule} [${v.impact}] — ${v.help}: ${v.nodes.join(", ")}`);
      await tab.evaluate(`(() => { try { localStorage.removeItem(${JSON.stringify(config.site.themeStorageKey)}); } catch (e) {} })()`);
    }
    parts.drawings++;
  }
}

let runs = 0;
let switches = 0;
const parts = { drawings: 0, contents: 0, linked: 0, boxes: 0, popups: 0, scroll: 0, frames: 0, inPlace: 0, closed: 0, closedBoxes: 0, beside: 0 };
try {
  const tab = await openTab();
  for (const page of PAGES) {
    for (const { mode: theme, value, scheme, media } of COLOR_MODES.modes) {
      for (const script of [true, false]) {
        runs++;
        const where = `/${page} (${theme}${script ? "" : ", as without JavaScript"})`;
        await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
        await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
        await load(tab, `${origin}/${page}`);
        let mode = await tab.evaluate(COLOR_MODES.current);
        // A mode no media query selects is chosen only by the color switch: press its button, as a reader does (and
        // forget the choice it saves, so the next page loads as a new reader's would); without a button, set its
        // attribute, as the switch does.
        if (mode !== value && !media) {
          await tab.evaluate(`(() => { const b = document.querySelector(${JSON.stringify(`.theme button[data-theme="${value}"]`)});
            if (b) b.click(); else document.documentElement.setAttribute(${JSON.stringify(COLOR_MODES.attribute)}, ${JSON.stringify(value)});
            try { localStorage.removeItem(${JSON.stringify(config.site.themeStorageKey)}); } catch (e) {} })()`);
          mode = await tab.evaluate(COLOR_MODES.current);
        }
        if (mode !== value) {
          problems.push(`${where}: rendered in ${mode}`);
          continue;
        }
        // The switch's pressed button is the mode on screen (aria-pressed, which screen readers announce): this mode's,
        // or System's while no mode is set and the reader's system chooses.
        if (script) {
          const pressed = await tab.evaluate(`[...document.querySelectorAll('.theme button[aria-pressed="true"]')].map((b) => b.dataset.theme).join(",")`);
          const set = await tab.evaluate(`document.documentElement.getAttribute(${JSON.stringify(COLOR_MODES.attribute)})`);
          const want = set === null && SYSTEM_CHOICE ? "system" : value;
          switches++;
          if (pressed !== want) problems.push(`${where}: the color switch shows [${pressed}] pressed, not ${want}`);
        }
        if (!script)
          await tab.evaluate(`document.querySelectorAll("[data-script-added]").forEach((e) => e.remove());
            document.querySelectorAll("[data-stepping]").forEach((list) => { list.removeAttribute("data-stepping"); [...list.children].forEach((c) => (c.hidden = false)); });
            document.querySelectorAll("details.article-closed").forEach((d) => { d.open = true; });`);
        await tab.evaluate(axeSource);
        for (const v of await violationsOf(tab)) problems.push(`${where}: ${v.rule} [${v.impact}] — ${v.help}: ${v.nodes.join(", ")}`);
      }
    }
    // A page with a step-through (the AI page, the demo replay): by keyboard alone.
    const html = readFileSync(join(site, page, "index.html"), "utf8");
    if (html.includes('class="steps"')) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await checkSteps(tab, page);
    }
    // An article's collapsed contents line and its linked boxes: by keyboard alone.
    if (html.includes("article-contents--collapsed")) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await checkContents(tab, page);
      parts.contents++;
    }
    if (html.includes("article-figure--linked")) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      parts.boxes += await checkLinkedFigures(tab, page);
      parts.linked++;
    }
    // An article's closed blocks, with the boxes whose excerpt is inside one; and its sections side by side.
    if (html.includes('class="article-closed"')) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      parts.closed += await checkClosed(tab, page);
    }
    const beside = html.includes('class="article-sections"');
    if (beside) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      parts.beside += await checkBeside(tab, page);
    }
    // A framed story that changes mode in place (the script's own mark on its frame).
    if (html.includes("frame.dataset.themeInPlace")) {
      await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
      await checkFrameTheme(tab, page);
    }
    // Phone width: nothing may make the page scroll sideways.
    await tab.send("Emulation.setDeviceMetricsOverride", { width: PHONE_WIDTH, height: 812, deviceScaleFactor: 2, mobile: true });
    await load(tab, `${origin}/${page}`);
    const widths = await tab.evaluate("({ scroll: document.documentElement.scrollWidth, view: innerWidth })");
    if (widths.scroll > widths.view) problems.push(`/${page}: scrolls sideways at phone width (${widths.scroll}px content in a ${widths.view}px window)`);
    if (beside) (await besidePlaces(tab)).forEach((p, i) => p !== "under" && problems.push(`/${page}: pair ${i + 1} of sections isn't one under the other at phone width (${p})`));
    // A wide drawing's frame scrolls instead, inside itself.
    if (html.includes("article-figure__frame--scroll")) {
      parts.frames += await checkScrollFrames(tab, page);
      parts.scroll++;
      await load(tab, `${origin}/${page}`);
    }
    // Its drawings' own pages, and the way there and back.
    if (html.includes("article-figure__open")) {
      await checkDrawings(tab, page, DRAWINGS.get(page) ?? []);
      await tab.send("Emulation.setDeviceMetricsOverride", { width: PHONE_WIDTH, height: 812, deviceScaleFactor: 2, mobile: true });
      await load(tab, `${origin}/${page}`);
    }
    // The family strip: one line, all of it in view.
    if (FAMILY) {
      // One line: every link's box overlaps the first link's, top to bottom.
      const strip = await tab.evaluate(`(() => { const s = document.querySelector(".site-family__inner"); if (!s) return null;
        const boxes = [...s.querySelectorAll("a")].map((a) => a.getBoundingClientRect());
        return { below: boxes.filter((b) => b.top >= boxes[0].bottom || b.bottom <= boxes[0].top).length, scroll: s.scrollWidth, view: s.clientWidth }; })()`);
      if (strip && strip.below) problems.push(`/${page}: the family strip isn't one line at phone width (${strip.below} link(s) off the first line)`);
      if (strip && strip.scroll > strip.view) problems.push(`/${page}: the family strip doesn't fit at phone width (${strip.scroll}px in ${strip.view}px)`);
    }
  }
  tab.close();
} finally {
  chrome.kill();
  server.close();
}

for (const problem of problems) console.error(`  ✗ ${problem}`);
const notYet = pending.size ? ` Not built yet, and allowed for now: ${[...pending].map((p) => `/${p}`).join(", ")}.` : "";
// The article parts worked by keyboard, named only on a site that has them.
const articleParts = [
  parts.contents ? `the collapsed contents line on ${parts.contents} page(s)` : "",
  parts.linked ? `${parts.boxes} linked box(es) on ${parts.linked} page(s) (${parts.popups} opened its excerpt in the pop-up)` : "",
  parts.scroll ? `${parts.frames} wide drawing frame(s) at phone width on ${parts.scroll} page(s)` : "",
  parts.drawings ? `${parts.drawings} drawing(s) on a page of its own, there and back` : "",
  parts.closed ? `${parts.closed} closed block(s)${parts.closedBoxes ? ` (${parts.closedBoxes} box(es) open an excerpt inside one)` : ""}` : "",
].filter(Boolean);
console.log(
  `${PAGES.length} pages × ${THEMES.length} color modes (${THEMES.join(", ")}), as loaded and as without JavaScript, and phone width: ${runs} axe runs; ` +
    `the step-throughs by keyboard; ${articleParts.length ? `by keyboard, ${articleParts.join(", ")}; ` : ""}${parts.beside ? `${parts.beside} pair(s) of sections side by side; ` : ""}${parts.inPlace ? `the framed story's mode changed in place on ${parts.inPlace} page(s); ` : ""}the menu on ${menus} pages; ${FAMILY ? `the family strip on ${strips} pages; ` : ""}${SYSTEM_CHOICE ? "" : `the color switch's pressed button in ${switches} runs; `}${links} internal links followed (${stories} of them name a Storybook story or docs page) — ${problems.length} problem(s).${notYet}`
);
process.exit(problems.length ? 1 : 0);
