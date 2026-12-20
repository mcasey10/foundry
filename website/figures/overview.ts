// The overview: how work reaches a design system and what comes out of it, drawn top down with flat platters, boxes and
// arrows. Above, outside the flow: the product backlogs, each with an arrow into the top tier, and the organization-wide
// standards, whose arrow goes straight into its opening. The top tier: feature requests, evaluated; most are built with
// what exists, and Design and Engineering recommend while the product decides. Its opening is the design system
// backlog, with an arrow down into the Specifications platter: component definitions, tokens, docs and guidelines,
// words and site pages, config. From the platter as a whole: Engineering writes the component code and stories, and
// Design writes the Figma drawing code, with or without an AI tool. Between the platters, seven builds, each with one
// arrow to the one element it creates: the package and Storybook from the component code; the token CSS, the files for
// AI tools and the docs site read directly from the specifications, and the MCP server from those files; the Figma
// library from the Figma drawing code, in two steps: the plugin is bundled (esbuild, run by the design system's own
// build script), then a person runs its Build library command in Figma, with Foundry's machinery drawn inside that run.
// Foundry's own commands are outlined dashed; another program running on Foundry's setup or machinery, dotted; a
// program with no part of Foundry, run by the design system's own script, solid. Just below the builds, a band that
// every build's arrow passes through: each runs again in CI on every pull request, but CI only bundles the plugin, and
// it checks the files for AI tools rather than rebuilding them. Then the two reviews, before anything is merged: the
// Figma library as built in the run, on the left under it, and Storybook, on the right under its build, compared with
// each other, each sending its findings back to its own writer; the other five builds have checks but no person
// reviewing them, so their arrows pass straight down between the two reviews. Below them, a second band that every
// arrow passes through: merge, then release, where a person runs Build library in the library file, checks it and
// publishes it, and only then is the release tagged. The bottom platter is the design system, released, seven elements,
// each with its arrow from that band; a dashed line returns from it to the top tier: gaps and new needs.
//
// With a trace, it shows one change: where it came in, which specifications changed, what each writer changed, which
// reviews looked at it, and what was released, outlined and joined in the text color; whatever wasn't involved is faded.
// Drawn in the article format's figure classes (format/article.ts), with the marks of roles.ts.

import { TRACED, faded, foundryBox, lines, marker, n, roleBar, text } from "./roles";

export type Output = "figma" | "css" | "site" | "ai" | "mcp" | "package" | "storybook";
export type Spec = "definitions" | "tokens" | "docs" | "words" | "config";

/** The Specifications platter's five boxes, in the order they're drawn. */
export const SPECS: { spec: Spec; name: string; note: string[] }[] = [
  { spec: "definitions", name: "Component definitions", note: ["variants, properties,", "contract, with their", "sample data and icons"] },
  { spec: "tokens", name: "Tokens", note: ["the token file"] },
  { spec: "docs", name: "Docs and guidelines", note: [] },
  { spec: "words", name: "Words and site pages", note: [] },
  { spec: "config", name: "Config", note: ["what Foundry reads about", "the design system"] },
];

/** What each writer writes from the specifications. */
export const WRITERS = {
  design: { name: ["Design writes", "Figma drawing code"] },
  engineering: { name: ["Engineering writes", "component code and stories"] },
};

/** What a build reads from, as drawn: a writer's code, or the specifications directly, or another build's element. */
type From = "design" | "engineering" | "direct" | "ai";

/**
 * A build's outline: `foundry`, one of Foundry's own commands (dashed); `machinery`, another program running on
 * Foundry's setup or machinery (dotted); `own`, another program with no part of Foundry, run by the design system's own
 * script (solid).
 */
export type Outline = "foundry" | "machinery" | "own";

/**
 * The seven builds, left to right, each above the one element it creates (the Figma library's is the plugin's bundle,
 * followed by RUN below the CI band; the Figma library and Storybook each pass through their review before release).
 * `reads` and `checks` are the page's words for what each build reads and which checks follow it.
 */
export const BUILDS: { output: Output; name: string; note: string[]; outline: Outline; from: From; element: string; reads: string; checks: string }[] = [
  {
    output: "figma",
    name: "Bundle the plugin",
    note: ["esbuild, run by the", "design system's own", "build script"],
    outline: "own",
    from: "design",
    element: "Figma library",
    reads:
      "the design system's own plugin code (its entry file, Figma drawing code, page builders and check rows), Foundry's " +
      "plugin machinery from the installed Foundry, and parts of the specifications: the component definitions, the docs " +
      "and guidelines, the tokens, the Figma words and the config",
    checks: "`check:plugin` and the plugin code's type check",
  },
  {
    output: "css",
    name: "Token build",
    note: ["foundry tokens:css"],
    outline: "foundry",
    from: "direct",
    element: "Token CSS",
    reads: "the tokens",
    checks: "`contrast` and `check:tokens`",
  },
  {
    output: "site",
    name: "Site build",
    note: ["foundry site"],
    outline: "foundry",
    from: "direct",
    element: "Docs site",
    reads: "the words and site pages, with the parts of the other specifications they import, and the tokens; it also takes in Storybook and the files for AI tools",
    checks: "`check:site` and `check:excerpts`",
  },
  {
    output: "ai",
    name: "AI export",
    note: ["foundry export:ai"],
    outline: "foundry",
    from: "direct",
    element: "Files for AI tools",
    reads: "the component definitions, the docs and guidelines, the words and the tokens; also the component code's table of coded components, and the changelog for the release date",
    checks: "`check:ai`",
  },
  {
    output: "mcp",
    name: "MCP build",
    note: ["foundry mcp:build,", "from those files"],
    outline: "foundry",
    from: "ai",
    element: "MCP server",
    reads: "the files for AI tools and the MCP server's words",
    checks: "`mcp:typecheck` and `mcp:test`",
  },
  {
    output: "package",
    name: "Package build",
    note: ["foundry package"],
    outline: "foundry",
    from: "engineering",
    element: "Package",
    reads: "the component code, with the parts of the component definitions it imports, and the tokens",
    checks: "the type check, `check:parity` and `check:css`, which read the component code itself",
  },
  {
    output: "storybook",
    name: "Storybook build",
    note: ["Storybook, on", "Foundry's setup"],
    outline: "machinery",
    from: "engineering",
    element: "Storybook",
    reads: "the component code and stories, with the parts of the specifications they import, and the tokens",
    checks: "`check:a11y`, `check:interactions` and `check:docs`",
  },
];

/**
 * The Figma library's second step, below the CI band in the plugin's column: a person runs the bundled plugin's Build
 * library command in Figma, and Foundry's machinery inside it builds the library and runs the library checks. Outlined
 * as a program on Foundry's machinery; the machinery is drawn inside it, not as a step of its own.
 */
export const RUN = {
  name: "Run Build library in Figma",
  note: ["a person runs it in Figma desktop,", "in a Figma file a person created"],
  machinery: { name: "Foundry's plugin machinery", note: ["builds the variables, text styles,", "components and pages, then runs", "the library checks"] },
  reads: "the bundled plugin, and the open Figma file, whose variables, text styles, components and pages it builds or updates by name",
  checks: "the library checks, at the end of the run; their result appears in Figma's notification",
};

/** The band across the build row, just below the builds: every build's arrow passes through it. */
export const CI_BAND = {
  name: "Run again in CI on every pull request",
  note: "CI bundles the plugin, but a person runs its Build library command in Figma. CI checks the files for AI tools rather than rebuilding them.",
};

/**
 * The two reviews, before the merge: the Figma library's below the run (the library as built in the file a person
 * created), Storybook's below its build; and the writer each one's findings go back to.
 */
export const REVIEWS = {
  figma: { name: "Review", note: "when a batch is built", writer: "design" as const },
  storybook: { name: "Review", note: "as each component is written", writer: "engineering" as const },
};

/** The band below the reviews: every arrow passes through it on its way to the released design system. */
export const RELEASE_BAND = {
  name: "Merge, then release: the library first, the tag last",
  note: "A person runs Build library in the library file, checks it and publishes it. Then the release is tagged, and the other six go out from the tag.",
};

/** The lines under the drawing, after the key. */
export const NOTES = [
  "Each build has its checks.",
  "The component code and the Figma drawing code also import parts of the specifications directly.",
  "The site build also takes in Storybook and the files for AI tools.",
];

/** The key's three outline styles. */
export const KEY: Record<Outline, string> = {
  foundry: "Foundry's own command",
  machinery: "another program, on Foundry's setup or machinery",
  own: "another program, run by the design system's own script",
};
const KEY_DRAWN: Record<Outline, string> = { foundry: "dashed", machinery: "dotted", own: "solid" };

export interface OverviewTrace {
  /** Where the change came in: from a product's backlog (Product A), or found inside the design system. */
  entry: "product" | "inside";
  /** What the evaluation recommended and decided, in short lines (a product entry only). */
  evaluated?: string[];
  /** Which specifications changed; left out if none did. */
  specs?: Spec[];
  /** The change to the specifications, in a few words (shown in the platter). */
  sources?: string;
  /** What Design changed in the Figma drawing code; left out if Design wasn't involved. */
  design?: string;
  /** What Engineering changed in the component code; left out if Engineering wasn't involved. */
  engineering?: string;
  /** What the release changed. */
  released: Output[];
}

const W = 1240;
const CX = 620;
const PRODUCTS = [
  { name: "Product A", x: 170 },
  { name: "Product B", x: 330 },
  { name: "Product C", x: 490 },
];
const BOX = { y: 34, w: 140, h: 50 };
const STANDARDS = { x: 850, y: 26, w: 240, h: 66 };
const LANE = 140; // the height above the top tier where the direct routes run
// The top tier and its opening.
const T = { cy: 262, rx: 420, ry: 92, rim: 14 };
const OPEN = { rx: 140, ry: 36 };
// The Specifications platter and its five boxes.
const S = { cy: 520, rx: 520, ry: 110, rim: 14 };
const SPEC_BOX = { w: 160, h: 80, gap: 12, y: 468 };
// The writers.
const WR = { y: 676, design: { x: 104, w: 240 }, engineering: { x: 845, w: 260 } };
// The seven builds and the seven elements, in columns.
const COL0 = 194;
const STEP = 142;
const CW = 132;
const BUILD = { y: 826, h: 92 };
const BUS_Y = 796;
// The CI band, just below the builds, and the Figma library's second step below it, in the plugin's column (wider than
// a column, on the left, clear of the next column's arrow).
const CI = { y: 936, h: 50, pad: 12 };
const RUN_BOX = { y: 1006, h: 154, w: 244, inset: 12, machineryTop: 72 };
// The reviews, below the run and below the Storybook build; then the release band, as wide as the CI band.
const REV = { y: 1190, h: 54, w: 180 };
const REL = { y: 1272, h: 50 };
// The bottom platter, the design system, released, low enough that its top face clears the release band.
const B = { cy: 1470, rx: 520, ry: 130, rim: 14 };
const EL = { h: 44 };
// The side routes.
const RETURN_X = 16;
const FINDINGS_X = { design: 44, engineering: W - 44 };

const colX = (i: number) => COL0 + i * STEP;
const colOf = (o: Output) => BUILDS.findIndex((b) => b.output === o);

/** The top face's y at x, on an ellipse (top half). */
const yOn = (x: number, cx: number, cy: number, rx: number, ry: number) => cy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
/** A platter's bottom edge (the rim's lower line) at x. */
const yUnder = (x: number, p: { cy: number; rx: number; ry: number; rim: number }) => p.cy + p.rim + p.ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / p.rx) ** 2));

/** A flat platter seen at an angle: the rim (a band under the top face) and the top face. */
function disc(cy: number, rx: number, ry: number, rim: number): string {
  const l = CX - rx;
  const r = CX + rx;
  return (
    `<path class="panel" stroke-width="1.5" d="M${l} ${cy} L${l} ${cy + rim} A${rx} ${ry} 0 0 0 ${r} ${cy + rim} L${r} ${cy} A${rx} ${ry} 0 0 1 ${l} ${cy} Z"/>` +
    `<ellipse class="panel" stroke-width="1.5" cx="${CX}" cy="${cy}" rx="${rx}" ry="${ry}"/>`
  );
}

/**
 * A build's outline: dashed for Foundry's own commands, dotted for another program on Foundry's setup or machinery,
 * solid for a program with no part of Foundry.
 */
const outlineClass = (o: Outline) => (o === "own" ? "line" : "kind1-outline");
const outline = (o: Outline) =>
  o === "foundry" ? ' stroke-dasharray="6 4" stroke-width="1.5"' : o === "machinery" ? ' stroke-dasharray="1.5 3" stroke-linecap="round" stroke-width="2"' : ' stroke-width="1.5"';

/** The drawing. `id` keeps its arrowheads' ids apart when a page shows it more than once. */
export function overviewSvg(id: string, trace?: OverviewTrace): string {
  const arrow = `${id}-arrow`;
  const tracedArrow = `${id}-arrow-traced`;
  const out: string[] = [];
  const a = (d: string, on = false, dash?: string) =>
    `<path class="${on ? TRACED : "line"}"${on ? ' stroke-width="2"' : ""}${dash ? ` stroke-dasharray="${dash}"` : ""} d="${d}" marker-end="url(#${on ? tracedArrow : arrow})"/>`;
  const fadeIf = (cond: boolean, s: string) => (cond ? faded(s) : s);
  const traced = Boolean(trace);
  const released = (o: Output) => !trace || trace.released.includes(o);
  const writerOn = (r: "design" | "engineering") => !trace || Boolean(trace[r]);
  const WH = traced ? 104 : 88;

  // Above the top tier: the product backlogs, each with its arrow into the top tier.
  out.push(fadeIf(traced, text(PRODUCTS[0]!.x, 20, "Product backlogs, each owned by its product owner", { cls: "muted", size: 12, anchor: "start" })));
  PRODUCTS.forEach((p, i) => {
    const mid = p.x + BOX.w / 2;
    const chosen = trace?.entry === "product" && i === 0;
    const parts = [
      `<rect class="${chosen ? "panel kind5-outline" : "panel"}" x="${p.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}" rx="8"${chosen ? ' stroke-width="2.5"' : ""}/>`,
      text(mid, BOX.y + 21, p.name, { size: 13, weight: 600 }),
      text(mid, BOX.y + 38, "backlog", { size: 13, weight: 600 }),
      a(`M${n(mid)} ${BOX.y + BOX.h} L${n(mid)} ${n(yOn(mid, CX, T.cy, T.rx, T.ry) - 2)}`, chosen),
    ];
    out.push(fadeIf(traced && !chosen, parts.join("")));
  });
  // Beside them: the organization-wide standards, straight into the opening.
  const st = STANDARDS;
  const sMid = st.x + st.w / 2;
  const intoX = CX + 130;
  out.push(
    fadeIf(
      traced,
      [
        `<rect class="panel" x="${st.x}" y="${st.y}" width="${st.w}" height="${st.h}" rx="8"/>`,
        text(sMid, st.y + 25, "Organization-wide standards", { size: 13, weight: 600 }),
        text(sMid, st.y + 44, "brand, accessibility, content", { cls: "muted", size: 12 }),
        text((sMid + intoX) / 2, LANE - 8, "skips the evaluation", { cls: "muted", size: 12 }),
      ].join(""),
    ),
  );
  // Its arrow passes over the top tier, so it's drawn after it (below).
  const standardsArrow = fadeIf(traced, a(`M${sMid} ${st.y + st.h} L${sMid} ${LANE} L${intoX} ${LANE} L${intoX} ${n(yOn(intoX, CX, T.cy, OPEN.rx, OPEN.ry) - 2)}`));

  // The top tier: feature requests, evaluated, with the design system backlog as its opening.
  out.push(fadeIf(trace?.entry === "inside", disc(T.cy, T.rx, T.ry, T.rim) + text(CX, T.cy - 56, "Feature requests, evaluated", { size: 14, weight: 600 })));
  out.push(fadeIf(traced, lines(CX - 285, T.cy - 4, ["Most are built with", "what exists"], 16, { size: 13 })));
  out.push(trace?.evaluated ? lines(CX + 285, T.cy - 4, trace.evaluated, 16, { size: 13 }) : fadeIf(traced, lines(CX + 285, T.cy - 4, ["Design and Engineering", "recommend; product decides"], 16, { size: 13 })));
  out.push(`<ellipse class="panel" cx="${CX}" cy="${T.cy}" rx="${OPEN.rx}" ry="${OPEN.ry}"/><ellipse class="line" stroke-width="${traced ? 2.5 : 2}" cx="${CX}" cy="${T.cy}" rx="${OPEN.rx}" ry="${OPEN.ry}"/>`);
  out.push(text(CX, T.cy - 3, "Design system backlog", { size: 13, weight: 600 }));
  out.push(text(CX, T.cy + 13, "owned by Design and Engineering", { cls: "muted", size: 11 }));
  out.push(standardsArrow);

  // Down into the Specifications platter.
  out.push(a(`M${CX} ${T.cy + OPEN.ry} L${CX} ${S.cy - S.ry - 2}`, traced));
  out.push(disc(S.cy, S.rx, S.ry, S.rim));
  out.push(text(CX, S.cy - S.ry + 32, "Specifications", { size: 15, weight: 600 }));
  const specX0 = CX - (SPECS.length * SPEC_BOX.w + (SPECS.length - 1) * SPEC_BOX.gap) / 2;
  SPECS.forEach((s, i) => {
    const x = specX0 + i * (SPEC_BOX.w + SPEC_BOX.gap);
    const changed = trace?.specs?.includes(s.spec) ?? false;
    const box = [
      `<rect class="panel" x="${x}" y="${SPEC_BOX.y}" width="${SPEC_BOX.w}" height="${SPEC_BOX.h}" rx="8"/>`,
      changed ? `<rect class="${TRACED}" x="${x}" y="${SPEC_BOX.y}" width="${SPEC_BOX.w}" height="${SPEC_BOX.h}" rx="8" stroke-width="2.5"/>` : "",
      text(x + SPEC_BOX.w / 2, SPEC_BOX.y + (s.note.length ? 24 : SPEC_BOX.h / 2 + 5), s.name, { size: 12, weight: 600 }),
      lines(x + SPEC_BOX.w / 2, SPEC_BOX.y + 42, s.note, 14, { cls: "muted", size: 11 }),
    ].join("");
    out.push(fadeIf(traced && !changed, box));
  });
  if (trace) out.push(text(CX, SPEC_BOX.y + SPEC_BOX.h + 26, trace.sources ?? "not changed", { size: 12 }));

  // The writers, each from the platter as a whole, marked with their role's line.
  const writerMid = (r: "design" | "engineering") => WR[r].x + WR[r].w / 2;
  for (const r of ["design", "engineering"] as const) {
    const { x, w } = WR[r];
    const cx = writerMid(r);
    const on = writerOn(r);
    const said = trace?.[r];
    const s = [
      a(`M${n(cx)} ${n(yUnder(cx, S))} L${n(cx)} ${WR.y - 2}`, traced && on),
      `<rect class="panel" x="${x}" y="${WR.y}" width="${w}" height="${WH}" rx="8"/>`,
      said ? `<rect class="${TRACED}" x="${x}" y="${WR.y}" width="${w}" height="${WH}" rx="8" stroke-width="2.5"/>` : "",
      roleBar(r, x + 12, WR.y + 14, WH - 28, true),
      lines(cx + 6, WR.y + 22, WRITERS[r].name, 17, { size: 13, weight: 600 }),
      lines(cx + 6, WR.y + 60, ["from the specifications,", "with or without an AI tool"], 15, { cls: "muted", size: 12 }),
      trace ? text(cx + 6, WR.y + 95, said ?? "not involved", { size: 11 }) : "",
    ].join("");
    out.push(fadeIf(!on, s));
  }

  // The direct reads: one trunk from the platter, branching to the builds that read the specifications directly. In a
  // trace it's drawn as part of the change only when a specification changed and a build on it ran.
  const direct = BUILDS.map((b, i) => ({ b, i })).filter(({ b }) => b.from === "direct");
  const directOn = !trace || direct.some(({ b }) => released(b.output));
  const specsChanged = Boolean(trace?.specs?.length);
  const plain = (d: string) => `<path class="line" d="${d}"/>`;
  const tracedLine = (d: string) => `<path class="${TRACED}" stroke-width="2" d="${d}"/>`;
  const trunk: string[] = [];
  const busLeft = Math.min(...direct.map(({ i }) => colX(i)));
  trunk.push(plain(`M${CX} ${S.cy + S.rim + S.ry} L${CX} ${BUS_Y} L${busLeft} ${BUS_Y}`));
  if (specsChanged && directOn) {
    const reach = Math.min(...direct.filter(({ b }) => released(b.output)).map(({ i }) => colX(i)));
    trunk.push(tracedLine(`M${CX} ${S.cy + S.rim + S.ry} L${CX} ${BUS_Y} L${reach} ${BUS_Y}`));
  }
  trunk.push(text(CX + 10, 724, "read directly", { cls: "muted", size: 12, anchor: "start" }));
  for (const { b, i } of direct) trunk.push(fadeIf(traced && !released(b.output), a(`M${colX(i)} ${BUS_Y} L${colX(i)} ${BUILD.y - 2}`, specsChanged && released(b.output))));
  out.push(fadeIf(!directOn, trunk.join("")));

  // The bottom platter, the design system, released, drawn first so the arrows land on it.
  out.push(disc(B.cy, B.rx, B.ry, B.rim));

  // The dotted line that joins the two reviews, drawn before the builds' arrows, which cross it on their way down.
  const revMid = REV.y + REV.h / 2;
  const figmaX = colX(colOf("figma"));
  const storybookX = colX(colOf("storybook"));
  const comparedX = (colX(2) + colX(3)) / 2; // between two arrows, clear of both
  out.push(
    fadeIf(
      !(released("figma") && released("storybook")),
      [
        `<path class="line" stroke-dasharray="1.5 4" stroke-linecap="round" stroke-width="2" d="M${figmaX + REV.w / 2} ${revMid} L${storybookX - REV.w / 2} ${revMid}"/>`,
        text(comparedX, revMid - 7, "compared", { cls: "muted", size: 12 }),
      ].join(""),
    ),
  );

  // The seven builds. The Figma library's goes on to the run, then its review; Storybook's to its review; each of the
  // other five straight down, between the two reviews, to the element it creates.
  const elementTop = B.cy - EL.h / 2 - 2;
  BUILDS.forEach((b, i) => {
    const cx = colX(i);
    const x = cx - CW / 2;
    const on = released(b.output);
    const s: string[] = [];
    if (b.from === "design" || b.from === "engineering") s.push(a(`M${cx} ${WR.y + WH} L${cx} ${BUILD.y - 2}`, traced && on));
    if (b.from === "ai") {
      const ai = colX(colOf("ai"));
      s.push(a(`M${ai + 40} ${BUILD.y} L${ai + 40} ${BUILD.y - 16} L${cx - 22} ${BUILD.y - 16} L${cx - 22} ${BUILD.y - 2}`, traced && on));
    }
    s.push(`<rect class="panel" x="${x}" y="${BUILD.y}" width="${CW}" height="${BUILD.h}" rx="8"/>`);
    s.push(`<rect class="${outlineClass(b.outline)}" x="${x}" y="${BUILD.y}" width="${CW}" height="${BUILD.h}" rx="8"${outline(b.outline)}/>`);
    s.push(text(cx, BUILD.y + 22, b.name, { size: 13, weight: 600 }));
    s.push(lines(cx, BUILD.y + 40, b.note, 15, { cls: "muted", size: 11 }));
    if (b.output === "figma") {
      // The second step, below the CI band: a person runs Build library in Figma, with Foundry's machinery inside it.
      const r = RUN_BOX;
      const rx = cx - r.w / 2;
      s.push(a(`M${cx} ${BUILD.y + BUILD.h} L${cx} ${r.y - 2}`, traced && on));
      s.push(`<rect class="panel" x="${rx}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8"/>`);
      s.push(`<rect class="kind1-outline" x="${rx}" y="${r.y}" width="${r.w}" height="${r.h}" rx="8"${outline("machinery")}/>`);
      s.push(text(cx, r.y + 22, RUN.name, { size: 13, weight: 600 }));
      s.push(lines(cx, r.y + 40, RUN.note, 15, { cls: "muted", size: 11 }));
      s.push(foundryBox(rx + r.inset, r.y + r.machineryTop, r.w - 2 * r.inset, r.h - r.machineryTop - r.inset, 6));
      s.push(text(cx, r.y + r.machineryTop + 19, RUN.machinery.name, { size: 12, weight: 600 }));
      s.push(lines(cx, r.y + r.machineryTop + 35, RUN.machinery.note, 14, { cls: "muted", size: 11 }));
      s.push(a(`M${cx} ${r.y + r.h} L${cx} ${REV.y - 2}`, traced && on));
    } else if (b.output === "storybook") {
      s.push(a(`M${cx} ${BUILD.y + BUILD.h} L${cx} ${REV.y - 2}`, traced && on));
    } else {
      s.push(a(`M${cx} ${BUILD.y + BUILD.h} L${cx} ${elementTop}`, traced && on));
    }
    out.push(fadeIf(!on, s.join("")));
  });

  // The CI band, drawn over the builds' arrows, so each arrow passes through it.
  const ciLeft = colX(0) - CW / 2 - CI.pad;
  const ciRight = colX(BUILDS.length - 1) + CW / 2 + CI.pad;
  out.push(`<rect class="panel" x="${ciLeft}" y="${CI.y}" width="${ciRight - ciLeft}" height="${CI.h}" rx="6" stroke-width="1.5"/>`);
  out.push(text(CX, CI.y + 20, CI_BAND.name, { size: 13, weight: 600 }));
  out.push(text(CX, CI.y + 38, CI_BAND.note, { cls: "muted", size: 12 }));

  // The two reviews, before the merge: each with its arrow on down to its element, and its findings back to its own
  // writer.
  const reviewBox = (o: "figma" | "storybook") => {
    const cx = colX(colOf(o));
    const r = REVIEWS[o];
    const x = cx - REV.w / 2;
    const fx = FINDINGS_X[r.writer];
    const wx = r.writer === "design" ? WR.design.x : WR.engineering.x + WR.engineering.w;
    const edge = r.writer === "design" ? x : x + REV.w;
    const back = r.writer === "design" ? 2 : -2;
    const label = r.writer === "design"
      ? text(fx + 6, 806, "findings", { cls: "muted", size: 12, anchor: "start" })
      : text(fx - 6, 806, "findings", { cls: "muted", size: 12, anchor: "end" });
    return [
      `<rect class="panel" x="${x}" y="${REV.y}" width="${REV.w}" height="${REV.h}" rx="8"/>`,
      text(cx, REV.y + 22, r.name, { size: 13, weight: 600 }),
      text(cx, REV.y + 40, r.note, { cls: "muted", size: 11 }),
      a(`M${cx} ${REV.y + REV.h} L${cx} ${elementTop}`, traced && released(o)),
      a(`M${edge} ${revMid} L${fx} ${revMid} L${fx} ${WR.y + WH / 2} L${wx - back} ${WR.y + WH / 2}`, false, "6 5"),
      label,
    ].join("");
  };
  out.push(fadeIf(!released("figma"), reviewBox("figma")));
  out.push(fadeIf(!released("storybook"), reviewBox("storybook")));

  // The release band, as wide as the CI band and drawn over every arrow below the reviews, so each passes through it.
  out.push(`<rect class="panel" x="${ciLeft}" y="${REL.y}" width="${ciRight - ciLeft}" height="${REL.h}" rx="6" stroke-width="1.5"/>`);
  out.push(text(CX, REL.y + 20, RELEASE_BAND.name, { size: 13, weight: 600 }));
  out.push(text(CX, REL.y + 38, RELEASE_BAND.note, { cls: "muted", size: 12 }));

  // On the bottom platter: the design system's seven elements as separate boxes.
  BUILDS.forEach((b, i) => {
    const cx = colX(i);
    const changed = Boolean(trace) && released(b.output);
    const box = [
      `<rect class="panel" x="${cx - CW / 2}" y="${B.cy - EL.h / 2}" width="${CW}" height="${EL.h}" rx="6"/>`,
      changed ? `<rect class="${TRACED}" x="${cx - CW / 2}" y="${B.cy - EL.h / 2}" width="${CW}" height="${EL.h}" rx="6" stroke-width="2.5"/>` : "",
      text(cx, B.cy + 5, b.element, { size: 12, weight: 600 }),
    ].join("");
    out.push(fadeIf(!released(b.output), box));
  });
  out.push(text(CX, B.cy + 56, "The design system, released", { size: 15, weight: 600 }));

  // The way back: gaps and new needs, from the design system to the top tier (or, traced from inside, into the opening).
  const inside = trace?.entry === "inside";
  const back = inside
    ? a(`M${CX - B.rx} ${B.cy} L${RETURN_X} ${B.cy} L${RETURN_X} ${LANE} L${CX - 130} ${LANE} L${CX - 130} ${n(yOn(CX - 130, CX, T.cy, OPEN.rx, OPEN.ry) - 2)}`, true, "6 5")
    : a(`M${CX - B.rx} ${B.cy} L${RETURN_X} ${B.cy} L${RETURN_X} ${T.cy} L${CX - T.rx - 2} ${T.cy}`, false, "6 5");
  const backLabel = inside ? ["found inside", "the design", "system: straight", "to its backlog"] : ["gaps and", "new needs"];
  out.push(fadeIf(traced && !inside, back + lines(RETURN_X + 8, 318, backLabel, 15, { cls: inside ? "ink" : "muted", size: 12, anchor: "start" })));

  // The key, and the notes under the drawing, below the platter.
  const keyY = B.cy + B.rim + B.ry + 44;
  const keyX: Record<Outline, number> = { foundry: 130, machinery: 370, own: 780 };
  for (const o of ["foundry", "machinery", "own"] as const) {
    out.push(`<rect class="${outlineClass(o)}" x="${keyX[o]}" y="${keyY - 12}" width="36" height="18" rx="4"${outline(o)}/>`);
    out.push(text(keyX[o] + 46, keyY + 2, KEY[o], { cls: "muted", size: 12, anchor: "start" }));
  }
  const notes = trace ? ["One change: where it came in, what it changed, which reviews looked at it, and what was released."] : NOTES;
  out.push(lines(CX, keyY + 34, notes, 18, { cls: "muted" }));
  const bottom = keyY + 34 + (notes.length - 1) * 18 + 16;
  return `<svg viewBox="0 0 ${W} ${bottom}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
    ${marker(tracedArrow, true)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

/** The drawing's text alternative, in reading order. */
export function overviewAlt(trace?: OverviewTrace): string {
  const specs = SPECS.map((s) => `${s.name}${s.note.length ? ` (${s.note.join(" ")})` : ""}`).join("; ");
  const build = (b: (typeof BUILDS)[number]) =>
    b.output === "figma"
      ? `${b.name} (${b.note.join(" ")}), outlined ${KEY_DRAWN[b.outline]}; below it, past the CI band, ${RUN.name} ` +
        `(${RUN.note.join(" ")}), outlined ${KEY_DRAWN.machinery}, with ${RUN.machinery.name} drawn inside it ` +
        `(${RUN.machinery.note.join(" ")}); and from the run, through its review, to ${b.element}`
      : b.output === "storybook"
        ? `${b.name} (${b.note.join(" ")}), outlined ${KEY_DRAWN[b.outline]}, through its review, to ${b.element}`
        : `${b.name} (${b.note.join(" ")}), outlined ${KEY_DRAWN[b.outline]}, to ${b.element}`;
  const byFrom = (f: From) => BUILDS.filter((b) => b.from === f).map(build).join("; ");
  const band = `Just below the builds, a band that every build's arrow passes through: ${CI_BAND.name}. ${CI_BAND.note}`;
  const releaseBand = `Below the reviews, a second band that every arrow passes through: ${RELEASE_BAND.name}. ${RELEASE_BAND.note}`;
  const key = (["foundry", "machinery", "own"] as const).map((o) => `${KEY_DRAWN[o]} outline, ${KEY[o]}`).join("; ");
  if (!trace) {
    return (
      "An overview, drawn top down. Above, outside the flow: three boxes, Product A backlog, Product B backlog and Product " +
      "C backlog, each owned by its product owner, each with an arrow into the top tier; beside them, Organization-wide " +
      "standards (brand, accessibility, content), with an arrow that skips the evaluation and goes straight into the " +
      "opening. The top tier, a wide platter: Feature requests, evaluated. On one side, most are built with what exists; " +
      "on the other, Design and Engineering recommend and the product decides. Its opening, in the middle: the design " +
      "system backlog, owned by Design and Engineering. An arrow leads from the opening down into a platter named " +
      `Specifications, holding five boxes: ${specs}. From the platter as a whole, two arrows lead to the writers, each ` +
      "from the specifications, with or without an AI tool: Design writes Figma drawing code, marked with Design's line, " +
      "and Engineering writes component code and stories, marked with Engineering's line. Seven builds follow, each with " +
      `one arrow to the one element it creates. From the component code: ${byFrom("engineering")}. Straight from the ` +
      `specifications, by one line marked read directly: ${byFrom("direct")}; and from the AI export's files: ${byFrom("ai")}. ` +
      `From the Figma drawing code: ${byFrom("design")}. ${band} Then the two reviews, before anything is merged. Below ` +
      `the run, a box: Review, ${REVIEWS.figma.note}, of the Figma library as built in that file; below the Storybook ` +
      `build, past the CI band, a box: Review, ${REVIEWS.storybook.note}. A dotted line marked compared joins the two ` +
      "reviews. From each review a dashed line marked findings goes back to its own writer: the Figma library's review " +
      "to Design's writing, Storybook's to Engineering's. The other five builds have checks but no person reviewing " +
      `them: their arrows pass straight down between the two reviews. ${releaseBand} At the bottom, a platter, The design ` +
      `system, released, holding the seven elements as separate boxes, each with its arrow from the release band: ` +
      `${BUILDS.map((b) => b.element).join(", ")}. A dashed line marked gaps and new needs returns from the released ` +
      `design system to the top tier. Key: ${key}. ${NOTES.join(" ")}`
    );
  }
  const came =
    trace.entry === "product"
      ? `It came in from Product A's backlog, the other backlogs and the standards faded. ${trace.evaluated ? `In the top tier: ${trace.evaluated.join(" ")}.` : ""}`
      : "It was found inside the design system: the dashed line from the design system goes straight into the design system backlog, and the product backlogs, the standards and the top tier are faded.";
  const changedSpecs = SPECS.filter((s) => trace.specs?.includes(s.spec)).map((s) => s.name);
  const sources = changedSpecs.length ? `Specifications outlined as changed: ${changedSpecs.join(", ")} (${trace.sources ?? ""}); the rest faded.` : "Specifications: not changed, their boxes faded.";
  const role = (r: "design" | "engineering") => `${WRITERS[r].name.join(" ")}: ${trace[r] ?? "not involved, faded"}`;
  const out = BUILDS.filter((b) => trace.released.includes(b.output));
  const figmaOn = trace.released.includes("figma");
  const storybookOn = trace.released.includes("storybook");
  const reviews =
    figmaOn && storybookOn
      ? "Both reviews looked at it, compared with each other: the Figma library's, below the run, and Storybook's."
      : figmaOn
        ? "The Figma library's review looked at it; Storybook's review is faded."
        : storybookOn
          ? "Storybook's review looked at it; the Figma library's review is faded."
          : "Neither review looked at it; both are faded.";
  return (
    `The same overview, for one change. ${came} Through the design system backlog. ${sources} ${role("design")}. ` +
    `${role("engineering")}. Builds that ran, their arrows highlighted: ${out.map((b) => `${b.name}${b.output === "figma" ? ` and ${RUN.name}` : ""}`).join(", ")}. ` +
    `${band} ${reviews} Below the reviews, the band every arrow passes through: ${RELEASE_BAND.name}. Elements released, ` +
    `outlined: ${out.map((b) => b.element).join(", ")}; the rest is faded.`
  );
}
