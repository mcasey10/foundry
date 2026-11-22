// Accessibility run: opens every story of the code target's built Storybook in headless Chrome, in every color
// mode (and, if the config asks, every density), and runs axe-core on it. Exits 1 if any story has a violation, or
// doesn't render.
//
// It checks what the Accessibility panel checks, on every story at once: the story itself (#storybook-root),
// against axe's default rules. Rules about whole pages are off, because a story is a fragment (Sterling: region,
// landmark-one-main, and page-has-heading-one). Docs pages aren't run; they show the same stories.
// From foundry.config.json (targets.<id>.storybook, of the target that has one): the built Storybook (static), the
// collection whose modes are the color modes (colorCollection), the Storybook global that sets one (colorGlobal,
// "theme" unless it says otherwise), the browser size (viewport), the rules turned off and the report (a11y). The
// attribute a story's page sets for a mode, its values and the color scheme that selects each come from `css`
// (colorModesOf).
// The density loop, opt-in: with densityCollection (a collection whose modes are classes in `css`), every story runs
// in every color mode × every density mode, set by the global densityGlobal ("density" unless it says otherwise). Each
// run confirms the density was applied (the mode's class on an ancestor of the story, or none for the mode on :root),
// and each report entry gains its `density`. Without densityCollection, the runs, the report and the summary are a
// color-only run's.
//
// Usage: foundry check:a11y [part of a story id]   (needs the built Storybook: run the target's Storybook build first)
// Chrome: CHROME_PATH, or the usual install location. The run writes the report (not committed).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import WebSocket from "ws";
import { startChrome } from "../../lib/chrome.mjs";
import { storybookTarget } from "../target.mjs";
import { commandLine } from "../../config/load.mjs";
import { classModesOf, collectionOf, colorModesOf, loadTokens } from "../../tokens/load.mjs";

const found = storybookTarget();
if (!found) {
  console.error("foundry.config.json has no target with a Storybook (targets.<id>.storybook): there is no Storybook to check.");
  process.exit(1);
}
const { config, target, path, fromFolder } = found;
const STORYBOOK = target.storybook;
const site = path(STORYBOOK.static);
if (!existsSync(join(site, "index.json"))) {
  console.error(`${fromFolder(STORYBOOK.static)}/ is missing. Run \`${commandLine(config, "build-storybook", "storybook build")}\` first.`);
  process.exit(1);
}
const TOKENS = loadTokens();
const COLOR_MODES = colorModesOf(TOKENS, collectionOf(STORYBOOK.colorCollection));
const THEMES = COLOR_MODES.modes.map((m) => m.mode);
const GLOBAL = STORYBOOK.colorGlobal ?? "theme";
// The density loop (opt-in): each density mode and its class (null for the mode on :root).
const DENSITY_MODES = STORYBOOK.densityCollection ? classModesOf(TOKENS, collectionOf(STORYBOOK.densityCollection)) : null;
const DENSITY_GLOBAL = STORYBOOK.densityGlobal ?? "density";
const DENSITY_CLASSES = (DENSITY_MODES ?? []).map((m) => m.className).filter(Boolean);
const PAGE_RULES_OFF = STORYBOOK.a11y.disabledRules;
const [WIDTH, HEIGHT] = STORYBOOK.viewport;
const TABS = 4;
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const stories = Object.values(JSON.parse(readFileSync(join(site, "index.json"), "utf8")).entries).filter((entry) => entry.type === "story");
const only = process.argv[2]; // optional: a part of a story id, to run a few stories
const jobs = stories
  .filter((story) => !only || story.id.includes(only))
  .flatMap((story) => THEMES.flatMap((theme) => (DENSITY_MODES ? DENSITY_MODES.map(({ mode: density }) => ({ story, theme, density })) : [{ story, theme }])));

// ------------------------------------------------------------ a static server for the built Storybook

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff", ".ico": "image/x-icon" };
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^[/\\]+/, "") || "index.html";
  try {
    const body = readFileSync(join(site, path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const origin = `http://127.0.0.1:${server.address().port}`;

// ------------------------------------------------------------ Chrome, driven over the DevTools protocol

const chrome = startChrome({ name: "a11y", width: WIDTH, height: HEIGHT });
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

/** Opens one story in one theme (and density) and returns its violations, or an error if it didn't render. */
async function check(tab, { story, theme, density }) {
  // The system preference matches the theme too, so a story that follows the system (an example screen with its
  // own color-mode setting) is checked in the mode asked for, not in the browser's default Light.
  const { value, scheme } = COLOR_MODES.modes.find((m) => m.mode === theme);
  await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] });
  const globals = `${GLOBAL}:${theme}${density ? `;${DENSITY_GLOBAL}:${density}` : ""}`;
  await tab.send("Page.navigate", { url: `${origin}/iframe.html?id=${story.id}&viewMode=story&globals=${globals}` });
  // Confirm the mode: the root's attribute (data-theme) if something set it, otherwise the system preference.
  const modeCheck = COLOR_MODES.current;
  let state = "";
  for (let waited = 0; waited < 20000 && state !== "ready" && state !== "error"; waited += 100) {
    await sleep(100);
    state = await tab
      .evaluate(
        `document.body.classList.contains("sb-show-errordisplay") ? "error"
          : document.body.classList.contains("sb-show-main") && document.getElementById("storybook-root")?.childElementCount > 0 ? "ready" : ""`
      )
      .catch(() => "");
  }
  if (state !== "ready") return { error: state === "error" ? "the story threw an error" : "the story didn't render in 20 seconds" };
  // Fonts, and the forced hover / focus / pressed states, settle just after the story renders.
  await tab.evaluate("document.fonts.ready.then(() => new Promise((done) => setTimeout(done, 350)))");
  const mode = await tab.evaluate(modeCheck);
  if (mode !== value) return { error: `rendered in ${mode}, not ${theme}: something on the page overrode the color mode` };
  if (density) {
    // Confirm the density: the density classes on the story's ancestors, from #storybook-root up to the root element.
    const want = DENSITY_MODES.find((m) => m.mode === density).className;
    const shown = await tab.evaluate(
      `(() => { const all = ${JSON.stringify(DENSITY_CLASSES)}, on = new Set(); for (let el = document.getElementById("storybook-root"); el; el = el.parentElement) for (const c of all) if (el.classList.contains(c)) on.add(c); return [...on]; })()`
    );
    const ok = want ? shown.length === 1 && shown[0] === want : shown.length === 0;
    if (!ok) return { error: `rendered with ${shown.length ? shown.join(" and ") : "no density class"}, not ${density} (${want ?? "no class"}): the density wasn't applied` };
  }
  await tab.evaluate(axeSource);
  const run = `axe.run(document.getElementById("storybook-root"), { rules: ${JSON.stringify(Object.fromEntries(PAGE_RULES_OFF.map((rule) => [rule, { enabled: false }])))} })
    .then((results) => results.violations.map((v) => ({ rule: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => ({ target: n.target.join(" "), summary: (n.failureSummary || "").split("\\n").slice(1).join(" ").trim() })) })))`;
  // Storybook's own Accessibility panel runs axe when a story renders, and axe runs one check at a time.
  for (let attempt = 0; ; attempt++) {
    try {
      return { violations: await tab.evaluate(run) };
    } catch (error) {
      if (attempt >= 40 || !String(error.message).includes("already running")) throw error;
      await sleep(250);
    }
  }
}

const results = [];
let failed = 0;
try {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: Math.min(TABS, queue.length) }, async () => {
      const tab = await openTab();
      for (let job = queue.shift(); job; job = queue.shift()) {
        const outcome = await check(tab, job).catch((error) => ({ error: String(error.message ?? error).split("\n")[0] }));
        results.push({ story: job.story.id, title: `${job.story.title} › ${job.story.name}`, theme: job.theme, ...(job.density ? { density: job.density } : {}), ...outcome });
      }
      tab.close();
    })
  );
} finally {
  chrome.kill();
  server.close();
}

const densityOrder = (result) => (DENSITY_MODES ? DENSITY_MODES.findIndex((m) => m.mode === result.density) : 0);
results.sort((a, b) => a.story.localeCompare(b.story) || a.theme.localeCompare(b.theme) || densityOrder(a) - densityOrder(b));
for (const result of results) {
  const where = result.density ? `${result.theme}, ${result.density}` : result.theme;
  if (result.error) {
    failed++;
    console.error(`  ✗ ${result.title} (${where}): ${result.error}`);
  }
  for (const violation of result.violations ?? []) {
    failed++;
    console.error(`  ✗ ${result.title} (${where}): ${violation.rule} [${violation.impact}] — ${violation.help}, ${violation.nodes.length} element(s)`);
    for (const node of violation.nodes.slice(0, 3)) console.error(`      ${node.target}${node.summary ? ` — ${node.summary}` : ""}`);
  }
}
writeFileSync(path(STORYBOOK.a11y.report), JSON.stringify(results, null, 2));
const clean = results.filter((result) => !result.error && !result.violations?.length).length;
const densities = DENSITY_MODES ? ` × ${DENSITY_MODES.length} density modes (${DENSITY_MODES.map((m) => m.mode).join(", ")})` : "";
console.log(`${stories.length} stories × ${THEMES.length} color modes (${THEMES.join(", ")})${densities}: ${clean} of ${results.length} clean — ${failed} problem(s).`);
process.exit(failed ? 1 : 0);
