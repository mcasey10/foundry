// The article format (format/article.ts) and its renderer (site/render/article.ts): what the format refuses, and the
// HTML a page gets. Runs against Tinplate's config (run.mjs), which the shell reads for `esc` and the roles.

import assert from "node:assert/strict";
import { test } from "node:test";
import { FIGURE_CLASSES, STACK_WIDTH, articleProblems, drawingKinds, drawingProblems, pageKinds, sectionId, type ArticlePage, type ArticleSection, type TextBlock } from "../../format/article";
import { ARTICLE_CSS, ARTICLE_SCRIPT, RETURN_SCRIPT, articleCss, articleCssWith, articleHtml, drawingWidth, oneFolderDown } from "../render/article";
import { kindContrast, kindContrastOf, kindContrastProblems, siteKinds } from "../render/kinds";
import { DRAWING_WORDS, renderDrawingPage, roleStyles, setDrawingWords, takeDrawingPages, textLimit } from "../shell.mjs";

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
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="brand"/></svg>`), [`uses the class "brand", which isn't a figure class (${FIGURE_CLASSES.join(", ")}, or a kind's: kindN-outline, kindN-fill)`]);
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

// ------------------------------------------------------------ the opt-in parts: each with a page that uses it and one that doesn't

/** A page with every block that isn't an opt-in part, and its HTML. Its drawing has an id and a link to its own page. */
const PLAIN: ArticlePage = {
  title: "Plain",
  lead: "A lead.",
  contents: "On this page",
  sections: [
    {
      heading: "One",
      blocks: [
        { kind: "paragraph", text: "Text." },
        { kind: "excerpt", source: "a.ts", label: "the constant", text: "const a = 1;" },
        { kind: "figure", svg: DRAWING, caption: "A box.", alt: "A box." },
        { kind: "figure", image: { src: "pictures/a.png", width: 10, height: 10 }, caption: "A picture.", alt: "A picture." },
      ],
    },
  ],
};
const PLAIN_HTML = `<article class="article">
<h1>Plain</h1>
<p class="lead">A lead.</p>
<nav class="article-contents" aria-label="On this page"><ul><li><a href="#one">One</a></li></ul></nav>
<section class="article-section" id="one" aria-labelledby="one-title">
  <h2 id="one-title">One</h2>
  <p>Text.</p>
  <figure class="excerpt"><figcaption><code>a.ts</code>: the constant</figcaption><pre><code>const a = 1;</code></pre></figure>
  <figure class="article-figure" id="one-figure-1-drawing"><div class="article-figure__frame">${DRAWING.replace("<svg", `<svg role="img" aria-label="A box."`)}</div><a class="article-figure__open" href="one-figure-1/">View full size<span class="article-figure__name">: One</span></a><figcaption>A box.</figcaption></figure>
  <figure class="article-figure"><div class="article-figure__frame"><img src="pictures/a.png" alt="A picture." width="10" height="10"></div><figcaption>A picture.</figcaption></figure>
</section>
</article>
<script>${RETURN_SCRIPT}</script>`;

test("a page that uses none of the opt-in parts: its HTML exactly, and its CSS is ARTICLE_CSS", () => {
  assert.equal(articleHtml(PLAIN), PLAIN_HTML);
  assert.equal(articleCss(PLAIN), ARTICLE_CSS);
  assert.deepEqual(pageKinds(PLAIN), []);
});

/** Three boxes, one per kind (outline on a panel), and a key: a swatch in each kind's fill, its name in ink. */
const KINDS = `<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg"><rect class="panel kind1-outline" x="0" y="0" width="90" height="40" stroke-width="2"/><rect class="panel kind2-outline" x="100" y="0" width="90" height="40" stroke-width="2"/><path class="line kind3-outline" d="M200 20 L290 20"/><rect class="kind1-fill" x="0" y="60" width="10" height="10"/><text class="ink" x="14" y="69">Ours</text></svg>`;

test("kinds: the classes, the roles they need, and their CSS", () => {
  assert.deepEqual(drawingProblems(KINDS), []);
  assert.deepEqual(drawingKinds(KINDS), [1, 2, 3]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><rect class="kind0-outline"/><rect class="kind1-line"/></svg>`), [
    `uses the class "kind0-outline", which isn't a figure class (${FIGURE_CLASSES.join(", ")}, or a kind's: kindN-outline, kindN-fill)`,
    `uses the class "kind1-line", which isn't a figure class (${FIGURE_CLASSES.join(", ")}, or a kind's: kindN-outline, kindN-fill)`,
  ]);
  assert.deepEqual(drawingProblems(`<svg viewBox="0 0 1 1"><text class="kind2-fill" x="1">A</text></svg>`), ["has a <text> in a kind's class (kind2-fill): text stays ink or muted"]);
  const p = page([{ kind: "figure", svg: KINDS, caption: "c", alt: "a" }]);
  assert.deepEqual(articleProblems(p, { kinds: [1, 2] }), [`"A page", section "One", block 1 (figure): the drawing uses kind3, which the site's config doesn't name (roles.kind3)`]);
  assert.deepEqual(articleProblems(p), []);
  // Tinplate names five kinds (its brand, good, ink-muted, bad and ink colors).
  assert.deepEqual(siteKinds(), [1, 2, 3, 4, 5]);
  assert.match(articleHtml(p), /<rect class="panel kind1-outline"/);
  const css = articleCss(p);
  assert.ok(css.startsWith(ARTICLE_CSS));
  for (const n of [1, 2, 3]) {
    assert.match(css, new RegExp(`\\.article-figure svg \\.kind${n}-outline \\{ fill: none; stroke: role\\(kind${n}\\); \\}`));
    assert.match(css, new RegExp(`\\.article-figure svg \\.panel\\.kind${n}-outline \\{ fill: role\\(panel\\); \\}`));
    assert.match(css, new RegExp(`\\.article-figure svg \\.kind${n}-fill \\{ fill: role\\(kind${n}\\); \\}`));
  }
  assert.doesNotMatch(css, /kind4/);
  assert.match(roleStyles(css), /stroke: var\(--tin-color-brand\)/);
  assert.doesNotMatch(roleStyles(css), /role\(/);
  assert.throws(() => articleHtml(page([{ kind: "figure", svg: `<svg viewBox="0 0 1 1"><rect class="kind6-fill"/></svg>`, caption: "c", alt: "a" }])), {
    message: `articleHtml: "A page", section "One", block 1 (figure): the drawing uses kind6, which the site's config doesn't name (roles.kind6)`,
  });
});

test("kinds: each at least 3:1 against the page and the figure's frame, in every color mode, or the build stops", () => {
  const rows = kindContrast();
  assert.equal(rows.length, 5 * 2 * 2);
  assert.ok(rows.every((r) => r.pass && r.ratio >= 3));
  assert.deepEqual(kindContrastProblems(rows), []);
  const colors = { "t/page": { Light: "#FFFFFF", Dark: "#000000" }, "t/frame": { Light: "#F0F0F0", Dark: "#202020" }, "t/blue": { Light: "#1F4FA0", Dark: "#9CC3E8" }, "t/pale": { Light: "#B0B0B0", Dark: "#B0B0B0" } } as Record<string, Record<string, string>>;
  const weak = kindContrastOf({ roles: { surface: "t/page", panel: "t/frame", kind1: "t/blue", kind2: "t/pale" }, modes: ["Light", "Dark"], color: (t, m) => colors[t][m] });
  assert.deepEqual(kindContrastProblems(weak), [
    "roles.kind2 (t/pale, #B0B0B0) is 2.17:1 against the page background (roles.surface, t/page, #FFFFFF) in Light: a kind needs at least 3:1 in every color mode",
    "roles.kind2 (t/pale, #B0B0B0) is 1.90:1 against the figure's frame (roles.panel, t/frame, #F0F0F0) in Light: a kind needs at least 3:1 in every color mode",
  ]);
  assert.throws(() => kindContrastOf({ roles: { surface: "t/page", panel: "t/frame", kind1: "t/see" }, modes: ["Light"], color: () => "#1F4FA080" }), {
    message: "roles.kind1 names t/see, which is #1F4FA080 in Light: a kind's color must be solid (#RRGGBB)",
  });
});

/** Two boxes and a heading, for linked figures. */
const MAP = `<svg viewBox="10 20 200 100" xmlns="http://www.w3.org/2000/svg"><rect id="box-a" class="panel" x="10" y="20" width="50" height="25"/><text id="head-a" class="ink" x="14" y="34">A</text><rect id="box-b" class="panel" rx="4" x="110" y="70" width="100" height="50"/><g id="group"><rect class="panel" x="1" y="1" width="1" height="1"/></g></svg>`;

test("a drawing whose boxes are links: each link laid over its box, the drawing's alt kept, the pop-up script", () => {
  const p: ArticlePage = {
    title: "Linked",
    sections: [
      {
        heading: "Files",
        blocks: [
          { kind: "figure", svg: MAP, caption: "Two boxes.", alt: "Box A, then box B.", links: [
            { box: "box-a", target: "#the-file", label: "Box A", heading: "head-a" },
            { box: "box-b", target: "tokens/", label: "Box B" },
          ] },
          { kind: "excerpt", id: "the-file", source: "a.ts", label: "the constant", text: "const a = 1;" },
        ],
      },
    ],
  };
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p, { base: "../" });
  assert.match(html, /<figure class="article-figure article-figure--linked" id="files-figure-1-drawing"><div class="article-figure__frame"><p class="article-figure__alt">Box A, then box B\.<\/p><div class="article-figure__map"><svg aria-hidden="true" focusable="false" viewBox=/);
  assert.doesNotMatch(html, /role="img"/);
  assert.match(html, /<li><a class="article-figure__box" href="#the-file" data-box="box-a" style="left: 0%; top: 0%; width: 25%; height: 25%"><span class="article-figure__label">Box A<\/span><\/a><\/li>/);
  assert.match(html, /<li><a class="article-figure__box" href="\.\.\/tokens\/" data-box="box-b" style="left: 50%; top: 50%; width: 50%; height: 50%"><span class="article-figure__label">Box B<\/span><\/a><\/li>/);
  assert.match(html, /<figure class="excerpt" id="the-file"><figcaption>/);
  const css = articleCss(p);
  assert.match(css, /\.article-figure__box \{ position: absolute; display: block; \}/);
  assert.match(css, /\.article-figure__map:has\(a\[data-box="box-a"\]:hover\) #box-a \{ stroke: role\(accent\); stroke-width: 2px; \}/);
  assert.match(css, /\.article-figure__map:has\(a\[data-box="box-a"\]:hover\) #head-a \{ text-decoration: underline; \}/);
  assert.doesNotMatch(css, /#head-b/);
  assert.doesNotMatch(roleStyles(css), /role\(|#[0-9a-f]{3,8}\b/i);
  assert.match(ARTICLE_SCRIPT, /showModal\(\)/);
  assert.match(ARTICLE_SCRIPT, /data-script-added/);
  // The same figure without links renders as a figure always has.
  const plain = articleHtml({ title: "Plain", sections: [{ heading: "Files", blocks: [{ kind: "figure", svg: MAP, caption: "Two boxes.", alt: "Box A, then box B." }] }] });
  assert.match(plain, /<figure class="article-figure" id="files-figure-1-drawing"><div class="article-figure__frame"><svg role="img" aria-label="Box A, then box B\." viewBox=/);
});

test("a linked figure's boxes, headings and targets must be there", () => {
  const at = `"A page", section "One", block 1 (figure)`;
  const fig = (links: { box: string; target: string; label: string; heading?: string }[], svg = MAP) => page([{ kind: "figure", svg, caption: "c", alt: "a", links }]);
  assert.deepEqual(articleProblems(fig([{ box: "nope", target: "https://example.com/", label: "N" }])), [`${at}, link 1: "nope" isn't the id of a <rect> in the drawing with x, y, width and height`]);
  assert.deepEqual(articleProblems(fig([{ box: "group", target: "https://example.com/", label: "G" }])), [`${at}, link 1: "group" isn't the id of a <rect> in the drawing with x, y, width and height`]);
  assert.deepEqual(articleProblems(fig([{ box: "box-a", target: "https://example.com/", label: "A", heading: "box-b" }])), [`${at}, link 1: its heading "box-b" isn't the id of a <text> in the drawing`]);
  assert.deepEqual(articleProblems(fig([{ box: "box-a", target: "#nowhere", label: "A" }])), [`${at}, link 1: its target #nowhere is no excerpt's id or section's anchor on this page`]);
  assert.deepEqual(articleProblems(fig([{ box: "box-a", target: "#one", label: "" }, { box: "box-a", target: "/tokens/", label: "A" }])), [
    `${at}, link 1 has no label`,
    `${at}, link 2: the box "box-a" has a link already`,
    `${at}, link 2: its target "/tokens/" starts with / or #: a path from the site's root starts with its first folder`,
  ]);
  assert.deepEqual(articleProblems(fig([{ box: "box-a", target: "javascript:x()", label: "A" }])), [`${at}, link 1: its target "javascript:x()" isn't an https:// address or a path from the site's root`]);
  assert.deepEqual(articleProblems(fig([])), [`${at} has links, but none`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", image: { src: "a.png", width: 1, height: 1 }, caption: "c", alt: "a", links: [{ box: "a", target: "#one", label: "A" }] }])), [`${at}: links are for a drawing (svg), not an image`]);
  assert.deepEqual(articleProblems(page([{ kind: "excerpt", id: "1st", source: "a", label: "l", text: "t" }])), [`"A page", section "One", block 1 (excerpt): its id "1st" must start with a letter, then letters, digits, - or _`]);
  assert.deepEqual(articleProblems(page([{ kind: "excerpt", id: "one-title", source: "a", label: "l", text: "t" }])), [`"A page", section "One": the excerpt id "one-title" is a section's heading already`]);
});

test("a wide drawing: minWidth gives it a frame that scrolls sideways, named by its caption, and a cue while it does", () => {
  const p: ArticlePage = { title: "Wide", sections: [{ heading: "Path", blocks: [{ kind: "paragraph", text: "x" }, { kind: "figure", svg: DRAWING, caption: "The path.", alt: "A box.", minWidth: 1268 }] }] };
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p);
  assert.match(html, /<figure class="article-figure" id="path-figure-1-drawing" data-min-width="1268"><p class="article-figure__cue">Scroll sideways to see the whole drawing\.<\/p><div class="article-figure__frame article-figure__frame--scroll" tabindex="0" role="region" aria-labelledby="path-figure-1"><svg role="img" aria-label="A box\." style="min-width: 1268px" viewBox=/);
  assert.match(html, /<figcaption id="path-figure-1">The path\.<\/figcaption>/);
  const css = articleCss(p);
  assert.match(css, /\.article-figure__frame--scroll \{ overflow-x: auto; \}/);
  assert.match(css, /\.article-figure__frame--scroll:focus-visible \{ outline: 2px solid role\(focus\); outline-offset: 2px; \}/);
  // The cue: hidden, and shown while the figure is narrower than the drawing with its frame's padding and border.
  assert.match(css, /\.article-figure \.article-figure__cue \{ display: none;/);
  assert.equal(css.match(/@container/g)?.length, 1);
  assert.ok(css.includes(`@container (max-width: 1301.98px) { .article-figure[data-min-width="1268"] .article-figure__cue { display: block; } }`));
  assert.doesNotMatch(ARTICLE_CSS, /cue|@container/);
  // With links too: the min-width goes on the boxes' map, so each link stays over its box.
  const both = articleHtml({ title: "Both", sections: [{ heading: "Map", blocks: [{ kind: "figure", svg: MAP, caption: "c", alt: "a", minWidth: 900, links: [{ box: "box-a", target: "#map", label: "A" }] }] }] });
  assert.match(both, /<div class="article-figure__frame article-figure__frame--scroll" tabindex="0" role="region" aria-labelledby="map-figure-1"><p class="article-figure__alt">a<\/p><div class="article-figure__map" style="min-width: 900px"><svg aria-hidden="true" focusable="false" viewBox=/);
  const at = `"A page", section "One", block 1 (figure)`;
  assert.deepEqual(articleProblems(page([{ kind: "figure", image: { src: "a.png", width: 1, height: 1 }, caption: "c", alt: "a", minWidth: 800 }])), [`${at}: minWidth is for a drawing (svg), not an image`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", svg: DRAWING, caption: "c", alt: "a", minWidth: 0 }])), [`${at}: minWidth must be a positive whole number of pixels, not 0`]);
  assert.deepEqual(articleProblems(page([{ kind: "figure", svg: DRAWING, caption: "c", alt: "a", minWidth: 10.5 }])), [`${at}: minWidth must be a positive whole number of pixels, not 10.5`]);
});

test("every drawing gets a page of its own, and a picture doesn't", () => {
  takeDrawingPages();
  const p: ArticlePage = { title: "Maps & paths", sections: [
    { heading: "Path", blocks: [{ kind: "figure", svg: DRAWING, caption: "The path, in `one` step.", alt: "A box.", minWidth: 1268 }] },
    { heading: "Maps", blocks: [
      { kind: "figure", svg: MAP, caption: "c", alt: "Two boxes.", links: [{ box: "box-a", target: "#path", label: "A" }, { box: "box-b", target: "tokens/", label: "B" }] },
      { kind: "figure", image: { src: "a.png", width: 1, height: 1 }, caption: "c", alt: "a" },
      { kind: "figure", svg: DRAWING, caption: "c", alt: "a" },
    ] },
  ] };
  const html = articleHtml(p, { base: "../" });
  const pages = takeDrawingPages();
  assert.deepEqual(takeDrawingPages(), [], "each is taken once");
  assert.deepEqual(pages.map((d) => [d.folder, d.anchor, d.title]), [
    ["path-figure-1", "path-figure-1-drawing", "Path: Maps & paths"],
    ["maps-figure-1", "maps-figure-1-drawing", "Maps (1): Maps & paths"],
    ["maps-figure-3", "maps-figure-3-drawing", "Maps (3): Maps & paths"],
  ]);
  for (const d of pages) assert.ok(html.includes(`id="${d.anchor}"`) && html.includes(`href="${d.folder}/">View full size`), d.folder);
  const drawing = (i: number) => renderDrawingPage({ drawing: pages[i], base: "../../", article: "../", version: "1.0.0" });
  const path = drawing(0);
  assert.match(path, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>Path: Maps &amp; paths<\/title>\n<meta name="robots" content="noindex">/);
  const body = path.slice(path.indexOf("<body"));
  assert.ok(body.includes(`<main id="main" class="drawing">
<h1>Path</h1>
<a class="drawing__back" href="../#path-figure-1-drawing">Back to Maps &amp; paths</a>
<figure class="article-figure"><div class="article-figure__full" style="width: max(100%, 1268px, min(100px, 250vh))"><svg role="img" aria-label="A box." viewBox=`));
  assert.ok(body.includes("<figcaption>The path, in <code>one</code> step.</figcaption>"));
  assert.doesNotMatch(body, /<header|<footer|<nav|article-figure__frame|article-figure__cue|article-figure__open/);
  // Its CSS reads the drawing's classes from the same rules, with every role resolved.
  assert.doesNotMatch(path, /role\([a-z]/i);
  // The same linked boxes: one on the article goes back to it, a path from the site's root is one folder further away.
  assert.match(drawing(1), /<p class="article-figure__alt">Two boxes\.<\/p>/);
  assert.match(drawing(1), /href="\.\.\/#path" data-box="box-a"[\s\S]*href="\.\.\/\.\.\/tokens\/" data-box="box-b"/);
});

test("a drawing's width on its own page comes from the window, its minWidth and its shape alone", () => {
  assert.equal(drawingWidth(`<svg viewBox="0 0 1240 1744"/>`), "max(100%, min(1240px, 71.101vh))");
  assert.equal(drawingWidth(`<svg viewBox="0 0 1268 692"/>`, 1050), "max(100%, 1050px, min(1268px, 183.237vh))");
});

test("on a drawing's own page, what the drawing names beside the article is one folder up", () => {
  const named = (href: string) => `<svg viewBox="0 0 1 1"><image href="${href}"/></svg>`;
  assert.equal(oneFolderDown(named("images/a.png")), named("../images/a.png"));
  assert.equal(oneFolderDown(named("../images/a.png")), named("../../images/a.png"));
  for (const same of ["#shape", "/a.png", "https://example.com/a.png", "data:image/png;base64,AAAA"]) assert.equal(oneFolderDown(named(same)), named(same));
});

test("the words around drawings are Foundry's, and a design system can change any of them", () => {
  const wide = page([{ kind: "figure", svg: DRAWING, caption: "c", alt: "a", minWidth: 800 }]);
  takeDrawingPages();
  try {
    setDrawingWords({ open: "Open <it>", back: "Return to" });
    const html = articleHtml(wide);
    assert.ok(html.includes(">Open &lt;it&gt;<span") && html.includes(`<p class="article-figure__cue">${DRAWING_WORDS.scroll}</p>`));
    assert.ok(renderDrawingPage({ drawing: takeDrawingPages()[0], base: "../", article: "../", version: "1.0.0" }).includes(">Return to A page</a>"));
  } finally {
    setDrawingWords();
  }
  assert.ok(articleHtml(wide).includes(">View full size<span"));
  takeDrawingPages();
});

test("the id of a drawing's place must be free on the page", () => {
  assert.deepEqual(articleProblems(page([{ kind: "excerpt", id: "one-figure-1-drawing", source: "a", label: "l", text: "t" }, { kind: "figure", svg: DRAWING, caption: "c", alt: "a" }])), [
    `"A page", section "One": the drawing's id "one-figure-1-drawing" is an excerpt's id already`,
  ]);
});

test("a pair: two pictures side by side, or a picture and a text in the same shape", () => {
  const pictures: ArticlePage = { title: "Pair", sections: [{ heading: "Two", blocks: [{ kind: "pair", items: [
    { image: { src: "pictures/a.png", width: 400, height: 250 }, alt: "A.", caption: "The first.", url: "pictures/a.png" },
    { image: { src: "pictures/b.png", width: 400, height: 250 }, alt: "B.", caption: "The second, at (https://example.com/b)." },
  ] }] }] };
  assert.deepEqual(articleProblems(pictures), []);
  const html = articleHtml(pictures, { base: "../" });
  assert.match(html, /<div class="article-pair"><figure class="article-pair__item"><div class="article-pair__frame"><a href="\.\.\/pictures\/a\.png"><img src="\.\.\/pictures\/a\.png" alt="A\." width="400" height="250"><\/a><\/div><figcaption>The first\.<\/figcaption><\/figure><figure class="article-pair__item"><div class="article-pair__frame"><img src="\.\.\/pictures\/b\.png" alt="B\." width="400" height="250"><\/div><figcaption>The second, at \(<a href="https:\/\/example\.com\/b">example\.com\/b<\/a>\)\.<\/figcaption><\/figure><\/div>/);
  const css = articleCss(pictures);
  assert.match(css, /\.article-pair \{ display: grid; grid-template-columns: repeat\(2, minmax\(0, 280px\)\); gap: 16px; margin: 24px 0; \}/);
  assert.match(css, /@media \(max-width: 640px\) \{ \.article-pair \{ grid-template-columns: minmax\(0, 1fr\); \} \}/);
  const withText = articleHtml(page([{ kind: "pair", items: [{ image: { src: "a.png", width: 4, height: 3 }, alt: "A.", caption: "A." }, { text: "Not yet: `soon`." }] }]));
  assert.match(withText, /<div class="article-pair__item"><div class="article-pair__frame"><div class="article-pair__text" style="aspect-ratio: 4 \/ 3"><p>Not yet: <code>soon<\/code>\.<\/p><\/div><\/div><\/div><\/div>/);
  const at = `"A page", section "One", block 1 (pair)`;
  assert.deepEqual(articleProblems(page([{ kind: "pair", items: [{ text: "a" }] }])), [`${at} has 1 items, not 2`, `${at} has no picture`]);
  assert.deepEqual(articleProblems(page([{ kind: "pair", items: [{ image: { src: "a.png", width: 0, height: 3 }, alt: " ", caption: "", url: "/a.png" }, { text: " " }] }])), [
    `${at}, item 1 has no text alternative (alt)`,
    `${at}, item 1 has no caption`,
    `${at}, item 1: its image needs a width and a height`,
    `${at}, item 1: its url "/a.png" starts with / or #: a path from the site's root starts with its first folder`,
    `${at}, item 2 has no text`,
  ]);
});

test("the contents closed under one line, opened by a click or the keyboard", () => {
  const p: ArticlePage = { ...PLAIN, collapseContents: true };
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p);
  assert.match(html, /<p class="lead">A lead\.<\/p>\n<details class="article-contents article-contents--collapsed"><summary>On this page<\/summary><nav aria-label="On this page"><ul><li><a href="#one">One<\/a><\/li><\/ul><\/nav><\/details>\n<section/);
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.equal(html.replace(/<details[\s\S]*<\/details>/, ""), PLAIN_HTML.replace(/<nav class="article-contents"[\s\S]*?<\/nav>/, ""));
  assert.match(articleCss(p), /\.article-contents--collapsed summary \{ width: fit-content; cursor: pointer; color: role\(accent\); \}/);
  assert.deepEqual(articleProblems({ ...PLAIN, contents: undefined, collapseContents: true }), [`"Plain": collapseContents needs contents (the line's label)`]);
  assert.equal(articleCss({ ...PLAIN, contents: undefined }), ARTICLE_CSS);
});

test("text's width: lists, notes and captions stop at 72 characters, or with site.fillColumn fill the column", () => {
  // Tinplate sets fillColumn. Without it, the three rules are as they were, and nothing else differs.
  assert.equal(ARTICLE_CSS, articleCssWith(""));
  assert.doesNotMatch(ARTICLE_CSS, /[;{] max-width/);
  const limited = articleCssWith(textLimit(false));
  assert.ok(limited.includes("\n.article ul, .article ol { margin: 0 0 16px; padding-left: 24px; max-width: 72ch; }\n"));
  assert.ok(limited.includes("\n.article-note { margin: 0 0 16px; padding: 12px 16px; border-left: 3px solid role(accent); background: role(hover); max-width: 72ch; }\n"));
  assert.ok(limited.includes("\n.article-figure figcaption { margin-top: 8px; font-size: 13px; color: role(textMuted); max-width: 72ch; }\n"));
  assert.equal(limited.replaceAll(" max-width: 72ch;", ""), ARTICLE_CSS);
  // A drawing scales to its frame either way.
  assert.ok(ARTICLE_CSS.includes(".article-figure__frame svg, .article-figure__frame img { display: block; width: 100%; height: auto; }"));
});

const para = (heading: string, more: Partial<ArticleSection> = {}): ArticleSection => ({ heading, blocks: [{ kind: "paragraph", text: "x" }], ...more });

test("two sections side by side: both stay sections in their order, in one wrapper, and stack under STACK_WIDTH", () => {
  const p: ArticlePage = { title: "T", contents: "On this page", sections: [para("A"), para("B"), para("C", { beside: true }), para("D"), para("E", { beside: true }), para("F")] };
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p);
  const section = (h: string) => `<section class="article-section" id="${h.toLowerCase()}" aria-labelledby="${h.toLowerCase()}-title">\n  <h2 id="${h.toLowerCase()}-title">${h}</h2>\n  <p>x</p>\n</section>`;
  const two = (a: string, b: string) => `<div class="article-sections">\n${section(a)}\n${section(b)}\n</div>`;
  assert.ok(html.endsWith(`</nav>\n${[section("A"), two("B", "C"), two("D", "E"), section("F")].join("\n")}\n</article>`));
  // Without the wrappers, the page is the one with no pairs: every section is still there, in the same order.
  const plain = articleHtml({ ...p, sections: p.sections.map((s) => ({ ...s, beside: undefined })) });
  assert.equal(html.replaceAll(`<div class="article-sections">\n`, "").replaceAll("\n</div>", ""), plain);
  const css = articleCss(p);
  assert.equal(STACK_WIDTH, 900);
  assert.match(css, /\.article-sections \{ display: grid; grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\); column-gap: 32px;/);
  assert.match(css, /@media \(max-width: 899px\) \{\n  \.article-sections \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.equal(articleCss({ ...p, sections: [para("A")] }), ARTICLE_CSS);
});

test("side by side: a first section, a third in a row and a figure in either half are refused", () => {
  assert.deepEqual(articleProblems({ title: "T", sections: [para("A", { beside: true }), para("B")] }), [`"T", section "A": beside needs a section before it`]);
  assert.deepEqual(articleProblems({ title: "T", sections: [para("A"), para("B", { beside: true }), para("C", { beside: true })] }), [`"T", section "C": beside makes a pair, and "B" is in one already`]);
  const drawn = { blocks: [{ kind: "figure" as const, svg: DRAWING, caption: "c", alt: "a" }] };
  const no = (h: string) => `"T", section "${h}": a section side by side with another holds no figure: a figure keeps the column's width`;
  assert.deepEqual(articleProblems({ title: "T", sections: [para("A", drawn), para("B", { beside: true })] }), [no("A")]);
  assert.deepEqual(articleProblems({ title: "T", sections: [para("A"), para("B", { beside: true, ...drawn })] }), [no("B")]);
});

test("a closed block: a native line that opens and closes it, and a box may open an excerpt inside it", () => {
  const inside: TextBlock[] = [{ kind: "paragraph", text: "The `file`." }, { kind: "excerpt", id: "the-file", source: "a.ts", label: "the constant", text: "const a = 1;" }];
  const figure = { kind: "figure" as const, svg: MAP, caption: "c", alt: "a", links: [{ box: "box-a", target: "#the-file", label: "A" }] };
  const p = page([figure, { kind: "closed", label: "Files & more", blocks: inside }]);
  assert.deepEqual(articleProblems(p), []);
  const html = articleHtml(p);
  assert.ok(html.includes(`  <details class="article-closed"><summary>Files &amp; more</summary>
  <p>The <code>file</code>.</p>
  <figure class="excerpt" id="the-file"><figcaption><code>a.ts</code>: the constant</figcaption><pre><code>const a = 1;</code></pre></figure>
  </details>
</section>`));
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.match(html, /href="#the-file" data-box="box-a"/);
  assert.match(articleCss(p), /\.article-closed > summary \{ width: fit-content; cursor: pointer; color: role\(accent\); \}/);
  assert.doesNotMatch(articleCss(page([figure, inside[1]])), /article-closed/);
});

test("a closed block's label, blocks and ids are checked as a section's are", () => {
  const at = `"A page", section "One", block 1 (closed)`;
  assert.deepEqual(articleProblems(page([{ kind: "closed", label: " ", blocks: [] }])), [`${at} has no label`, `${at} has no blocks`]);
  const wrong = [{ kind: "figure", svg: DRAWING, caption: "c", alt: "a" }, { kind: "closed", label: "L", blocks: [] }, { kind: "list", items: [] }, { kind: "excerpt", id: "1st", source: "a", label: "l", text: "t" }] as unknown as TextBlock[];
  const only = "a closed block holds paragraph, list, steps, note, links, excerpt blocks only";
  assert.deepEqual(articleProblems(page([{ kind: "closed", label: "L", blocks: wrong }])), [
    `${at}, block 1 (figure): ${only}`,
    `${at}, block 2 (closed): ${only}`,
    `${at}, block 3 (list) has no items`,
    `${at}, block 4 (excerpt): its id "1st" must start with a letter, then letters, digits, - or _`,
  ]);
  const same = { kind: "excerpt" as const, id: "same", source: "a", label: "l", text: "t" };
  assert.deepEqual(articleProblems(page([same, { kind: "closed", label: "L", blocks: [same] }])), [`"A page", section "One": the excerpt id "same" is an excerpt's id already`]);
});
