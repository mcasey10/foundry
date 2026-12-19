// The framed story's script (site/render/frame.ts), run in a stand-in for a page: without `inPlace`, the text is as it
// was and a new mode opens the story again by its address; with it, a story that is drawn gets the mode on Storybook's
// channel and its address stays, and one that isn't drawn yet, or is on another site, gets it in the address. Runs
// against Tinplate's config (run.mjs): Light and Dark on data-mode, Dark also by the system's preference.

import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { FRAME_THEME_JS } from "../render/frame";

const SRC = "../storybook/iframe.html?id=screens--order&viewMode=story";

test("without inPlace, the script is as it was", () => {
  assert.equal(
    FRAME_THEME_JS(SRC, ["Light", "Dark"]),
    `
(() => {
  const frame = document.querySelector(".frame-main iframe");
  const modes = ["Light","Dark"];
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const mode = () => {
    const set = document.documentElement.dataset.mode;
    return (set ? set === "dark" : dark.matches) ? modes[1] : modes[0];
  };
  let shown = modes[0];
  const follow = () => {
    if (mode() === shown) return;
    shown = mode();
    frame.src = "${SRC}" + "&globals=theme:" + shown;
  };
  document.addEventListener("themechange", follow);
  dark.addEventListener("change", follow);
  follow();
})();
`,
  );
});

/** Runs a script in a page whose frame holds `story` (null: on another site), and returns what it does. */
function framed(script: string, story: { drawn: boolean; channel: boolean } | null) {
  const sent: unknown[] = [];
  const listeners: (() => void)[] = [];
  const root = { dataset: {} as Record<string, string> };
  const frame = {
    src: "as written",
    dataset: {} as Record<string, string>,
    contentDocument: story && { querySelector: (selector: string) => (story.drawn && selector === "app-root" ? {} : null) },
    get contentWindow() {
      if (!story) throw new Error("a frame on another site can't be read");
      return story.channel ? { __STORYBOOK_ADDONS_CHANNEL__: { emit: (...message: unknown[]) => sent.push(JSON.parse(JSON.stringify(message))) } } : {};
    },
  };
  runInNewContext(script, {
    document: { documentElement: root, querySelector: () => frame, addEventListener: (_: string, f: () => void) => listeners.push(f) },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
  });
  const choose = (mode: string) => {
    root.dataset.mode = mode;
    for (const f of listeners) f();
  };
  return { frame, sent, choose };
}

test("inPlace: a story that is drawn gets each mode on the channel, and its address stays", () => {
  const page = framed(FRAME_THEME_JS(SRC, ["Light", "Dark"], { inPlace: "app-root" }), { drawn: true, channel: true });
  assert.equal(page.frame.dataset.themeInPlace, "app-root", "check:site finds the page by it");
  page.choose("dark");
  page.choose("dark");
  page.choose("light");
  assert.deepEqual(page.sent, [["updateGlobals", { globals: { theme: "Dark" } }], ["updateGlobals", { globals: { theme: "Light" } }]]);
  assert.equal(page.frame.src, "as written");
});

test("inPlace: until the story is drawn, without a channel, or on another site, the mode goes in the address", () => {
  for (const story of [{ drawn: false, channel: true }, { drawn: true, channel: false }, null]) {
    const page = framed(FRAME_THEME_JS(SRC, ["Light", "Dark"], { inPlace: "app-root" }), story);
    page.choose("dark");
    assert.equal(page.frame.src, `${SRC}&globals=theme:Dark`);
    assert.deepEqual(page.sent, []);
  }
});

test("without inPlace, a story that is drawn is opened again in the new mode", () => {
  const page = framed(FRAME_THEME_JS(SRC, ["Light", "Dark"]), { drawn: true, channel: true });
  page.choose("dark");
  assert.equal(page.frame.src, `${SRC}&globals=theme:Dark`);
  assert.deepEqual(page.sent, []);
});
