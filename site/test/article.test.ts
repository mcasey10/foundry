// The article format (format/article.ts) and its renderer (site/render/article.ts): what the format refuses, and the
// HTML a page gets. Runs against Tinplate's config (run.mjs), which the shell reads for `esc` and the roles.

import assert from "node:assert/strict";
import { test } from "node:test";
import { FIGURE_CLASSES, articleProblems, drawingProblems, sectionId, type ArticlePage } from "../../format/article";
import { ARTICLE_CSS, articleHtml } from "../render/article";
import { roleStyles } from "../shell.mjs";

const DRAWING = `<svg viewBox="0 0 100 40" xmlns="http://www.w3.org/2000/svg"><rect class="panel" x="1" y="1" width="40" height="20"/><text class="ink" x="4" y="14">A</text><path class="line accent" d="M41 10 L60 10"/></svg>`;

const page = (blocks: ArticlePage["sections"][number]["blocks"]): ArticlePage => ({ title: "A page", sections: [{ heading: "One", blocks }] });

test("a page with every kind of block has no problems and renders each", () => {
  const p: ArticlePage = {
    title: "How it's built",
    lead: "In `two` steps.",
    contents: "On this page",
    sections: [
      {
        heading: "First things",
        blocks: [
          { kind: "paragraph", text: "See (https://example.com/a)." },
          { kind: "list", items: ["a", "b"] },
          { kind: "steps", items: ["one", "two"] },
          { kind: "note", label: "Limit", text: "Only one." },
          { kind: "links", links: [{ label: "A", url: "https://example.com/x", note: "the x" }] },
          { kind: "excerpt", source: "a.ts", label: "the constant", text: "const a = 1;" },
          { kind: "figure", svg: DRAWING, caption: "A box.", alt: "A box with A in it." },
          { kind: "figure", image: { src: "pictures/a.png", width: 10, height: 10 }, caption: "A picture.", alt: "A picture of A." },
        ],
      },
      { id: "second", heading: "Second", blocks: [{ kind: "paragraph", text: "End." }] },
    ],
  };
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p, { base: "../" });
  assert.match(html, /^<article class="article">\n<h1>How it's built<\/h1>/);
  assert.match(html, /<p class="lead">In <code>two<\/code> steps\.<\/p>/);
  assert.match(html, /<nav class="article-contents" aria-label="On this page"><ul><li><a href="#first-things">First things<\/a><\/li><li><a href="#second">Second<\/a><\/li><\/ul><\/nav>/);
  assert.match(html, /<section class="article-section" id="first-things" aria-labelledby="first-things-title">\n  <h2 id="first-things-title">First things<\/h2>/);
  assert.match(html, /<ol class="article-steps"><li>one<\/li><li>two<\/li><\/ol>/);
  assert.match(html, /<div class="article-note" role="note"><p><strong>Limit\.<\/strong> Only one\.<\/p><\/div>/);
  assert.match(html, /<ul class="article-links"><li><a href="https:\/\/example\.com\/x">A<\/a><span class="article-links__note">the x<\/span><\/li><\/ul>/);
  assert.match(html, /<figure class="excerpt"><figcaption><code>a\.ts<\/code>: the constant<\/figcaption><pre><code>const a = 1;<\/code><\/pre><\/figure>/);
  assert.match(html, /<svg role="img" aria-label="A box with A in it\." viewBox=/);
  assert.match(html, /<img src="\.\.\/pictures\/a\.png" alt="A picture of A\." width="10" height="10">/);
  assert.match(html, /<figcaption>A box\.<\/figcaption>/);
});

test("section anchors come from the heading unless given, and must be unique", () => {
  assert.equal(sectionId({ heading: "What's in it?", blocks: [] }), "what-s-in-it");
  assert.equal(sectionId({ id: "own", heading: "Any", blocks: [] }), "own");
  const twice: ArticlePage = { title: "T", sections: [{ heading: "Same", blocks: [{ kind: "paragraph", text: "a" }] }, { heading: "Same", blocks: [{ kind: "paragraph", text: "b" }] }] };
  assert.deepEqual(articleProblems(twice), [`"T", section "Same": its anchor #same is used twice`]);
});

test("empty parts are refused", () => {
  assert.deepEqual(articleProblems({ title: "T", sections: [] }), [`"T" has no sections`]);
  assert.deepEqual(articleProblems(page([])), [`"A page", section "One" has no blocks`]);
  assert.deepEqual(articleProblems(page([{ kind: "list", items: [] }])), [`"A page", section "One", block 1 (list) has no items`]);
  assert.deepEqual(articleProblems(page([{ kind: "links", links: [] }])), [`"A page", section "One", block 1 (links) has no links`]);
});

test("a figure needs a text alternative, a caption, and a drawing or an image, not both", () => {
  assert.deepEqual(articleProblems(page([{ kind: "figure", svg: DRAWING, caption: "c", alt: " " }])), [`"A page", section "One", block 1 (figure) has no text alternative (alt)`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", svg: DRAWING, caption: "", alt: "a" }])), [`"A page", section "One", block 1 (figure) has no caption`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", caption: "c", alt: "a" }])), [`"A page", section "One", block 1 (figure) needs a drawing (svg) or an image, not neither`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", svg: DRAWING, image: { src: "a.png", width: 1, height: 1 }, caption: "c", alt: "a" }])), [
    `"A page", section "One", block 1 (figure) needs a drawing (svg) or an image, not both`,
  ]);
});

test("a drawing names no color: only the figure classes, on every shape", () => {
  assert.deepEqual(drawingProblems(DRAWING), []);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="panel" fill="#ff0000"/></svg>`), [`writes fill="#ff0000"; use the figure classes`]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="panel" fill="none"/></svg>`), []);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="panel" style="fill: red"/></svg>`), ["has a style; use the figure classes"]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="brand"/></svg>`), [`uses the class "brand", which isn't a figure class (${FIGURE_CLASSES.join(", ")})`]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><text x="1">A</text></svg>`), ["has a <text> without a figure class"]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="panel"/><script>x()</script></svg>`), ["has a script"]);
  assert.deepEqual(drawingProblems(`<svg width="10"><rect class="panel"/></svg>`), ["has no viewBox, so it can't scale to its frame"]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1" role="img"><rect class="panel"/></svg>`), ["has its own role or aria-label; the figure's alt gives it"]);
  assert.deepEqual(drawingProblems(`<div></div>`), ["doesn't start with <svg", "has no viewBox, so it can't scale to its frame"]);
});

test("the renderer stops on the first problem, with one line", () => {
  assert.throws(() => articleHtml(page([{ kind: "figure", svg: `<svg viewBox="0 0 1 1"><rect fill="red"/></svg>`, caption: "c", alt: "a" }])), {
    message: `articleHtml: "A page", section "One", block 1 (figure): the drawing writes fill="red"; use the figure classes (and 1 more)`,
  });
  assert.throws(() => articleHtml(page([{ kind: "excerpt", source: "a.ts", label: "l", text: "t", commit: "abc1234" }])), {
    message: `articleHtml: "A page": an excerpt from commit abc1234 needs commitUrl`,
  });
});

test("the article's CSS names roles only, and every figure class has a rule", () => {
  assert.doesNotMatch(ARTICLE_CSS, /var\(--|#[0-9a-f]{3,8}\b/i);
  for (const name of FIGURE_CLASSES) assert.match(ARTICLE_CSS, new RegExp(`\\.article-figure svg \\.${name} \\{`));
  assert.doesNotMatch(roleStyles(ARTICLE_CSS), /role\(/);
});
