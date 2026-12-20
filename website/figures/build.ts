// Design system usage: building a product's screens with a design system, in general (no design system named), top
// down. It starts from the design system, the platter of the overview with its seven elements. The package and the MCP
// server go to the screen build, by an AI tool or a developer; the Figma library goes only to designers, whose mockups,
// made from the library, go to the screen build. The request and sample data are its other inputs. The screens are
// reviewed: fixes are rework on the screens; gaps go to a product backlog if users can see them, or to the design
// system backlog if they're inside the design system; and the product owner accepts the result.
//
// Drawn with roles.ts's helpers, in the article format's figure classes (format/article.ts). Every box is labeled; none is
// marked with a role, since all the people in it are the product's.

import { lines, marker, n, text } from "./roles";
import { BUILDS, type Output } from "./overview";

const W = 900;
const CX = 450;
/** The design system, a platter with its seven elements in two rows. */
const P = { cy: 130, rx: 430, ry: 104, rim: 14 };
const ROWS: Output[][] = [
  ["css", "ai", "site", "storybook"],
  ["package", "mcp", "figma"],
];
const CHIP = { w: 150, h: 36, gap: 12 };
/** The second row's chips, placed over what each feeds: the package and the MCP server over the screen build, the Figma
 * library over the designers. */
const ROW2_X: Partial<Record<Output, number>> = { package: 340, mcp: 520, figma: 750 };
const DESIGNERS = { x: 640, y: 290, w: 220, h: 60 };
const INPUTS = ["A request", "Sample data"];
const IN = { x: 20, y: 396, w: 170, h: 40, gap: 12 };
const BUILD = { x: 270, y: 396, w: 320, h: 92 };
const SCREENS = { x: 270, y: 530, w: 320, h: 48 };
const REVIEW = { x: 270, y: 620, w: 320, h: 60 };
const OUT_Y = 744;
const FIXES = { x: 20, w: 200, h: 60 };
const GAPS = [
  { title: "Users can see it", note: "to a product backlog" },
  { title: "Inside the design system", note: "to the design system backlog" },
];
const GAP = { x: 270, w: 320, h: 52, gap: 10 };
const ACCEPTED = { x: 640, w: 220, h: 60 };

const element = (o: Output) => BUILDS.find((b) => b.output === o)!.element;

/** The drawing. `id` keeps its arrowheads' ids apart when a page shows it more than once. */
export function buildingSvg(id: string): string {
  const arrow = `${id}-arrow`;
  const out: string[] = [];
  const a = (d: string, dashed = false) => out.push(`<path class="line" d="${d}" marker-end="url(#${arrow})"${dashed ? ' stroke-dasharray="6 5"' : ""}/>`);
  const box = (x: number, y: number, w: number, h: number, title: string, note: string[], o: { strong?: boolean; dashed?: boolean } = {}) => {
    out.push(`<rect class="panel" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"${o.strong ? ' stroke-width="2"' : ""}${o.dashed ? ' stroke-dasharray="6 5"' : ""}/>`);
    const top = y + h / 2 - (note.length * 16) / 2 + 4;
    out.push(text(x + w / 2, top, title, { size: 14, weight: 600 }));
    out.push(lines(x + w / 2, top + 18, note, 16, { cls: "muted", size: 12 }));
  };

  // The design system: the platter and its seven elements.
  const l = CX - P.rx;
  const r = CX + P.rx;
  out.push(`<path class="panel" stroke-width="1.5" d="M${l} ${P.cy} L${l} ${P.cy + P.rim} A${P.rx} ${P.ry} 0 0 0 ${r} ${P.cy + P.rim} L${r} ${P.cy} A${P.rx} ${P.ry} 0 0 1 ${l} ${P.cy} Z"/>`);
  out.push(`<ellipse class="panel" stroke-width="1.5" cx="${CX}" cy="${P.cy}" rx="${P.rx}" ry="${P.ry}"/>`);
  out.push(text(CX, P.cy - P.ry + 30, "The design system", { size: 15, weight: 600 }));
  const chipAt: Partial<Record<Output, { x: number; y: number }>> = {};
  const row1W = ROWS[0]!.length * CHIP.w + (ROWS[0]!.length - 1) * CHIP.gap;
  ROWS[0]!.forEach((o, i) => (chipAt[o] = { x: CX - row1W / 2 + i * (CHIP.w + CHIP.gap), y: P.cy - 38 }));
  ROWS[1]!.forEach((o) => (chipAt[o] = { x: ROW2_X[o]! - CHIP.w / 2, y: P.cy + 8 }));
  for (const o of [...ROWS[0]!, ...ROWS[1]!]) {
    const c = chipAt[o]!;
    out.push(`<rect class="panel" x="${n(c.x)}" y="${c.y}" width="${CHIP.w}" height="${CHIP.h}" rx="6"/>`);
    out.push(text(c.x + CHIP.w / 2, c.y + 23, element(o), { size: 12, weight: 600 }));
  }
  const chipBottom = (o: Output) => chipAt[o]!.y + CHIP.h;

  // The Figma library goes only to designers, whose mockups go to the screen build.
  const dx = DESIGNERS.x + DESIGNERS.w / 2;
  a(`M${dx} ${chipBottom("figma")} L${dx} ${DESIGNERS.y - 2}`);
  out.push(text(dx + 8, DESIGNERS.y - 30, "only to designers", { cls: "muted", size: 12, anchor: "start" }));
  box(DESIGNERS.x, DESIGNERS.y, DESIGNERS.w, DESIGNERS.h, "Designers", ["make mockups from the library"]);
  const my = BUILD.y + 60;
  a(`M${dx} ${DESIGNERS.y + DESIGNERS.h} L${dx} ${my} L${BUILD.x + BUILD.w + 2} ${my}`);
  out.push(text((dx + BUILD.x + BUILD.w) / 2 + 6, my - 8, "mockups", { cls: "muted", size: 12 }));

  // The package and the MCP server go to the screen build.
  for (const o of ["package", "mcp"] as const) {
    const x = ROW2_X[o]!;
    a(`M${x} ${chipBottom(o)} L${x} ${BUILD.y - 2}`);
  }

  // The other inputs: the request and sample data.
  out.push(text(IN.x, IN.y - 12, "Inputs", { size: 13, weight: 600, anchor: "start" }));
  INPUTS.forEach((t, i) => {
    const y = IN.y + i * (IN.h + IN.gap);
    out.push(`<rect class="panel" x="${IN.x}" y="${y}" width="${IN.w}" height="${IN.h}" rx="8"/>`);
    out.push(text(IN.x + IN.w / 2, y + 25, t, { size: 13 }));
    a(`M${IN.x + IN.w} ${y + IN.h / 2} L${BUILD.x - 2} ${y + IN.h / 2}`);
  });

  // The screen build, the screens, and review.
  box(BUILD.x, BUILD.y, BUILD.w, BUILD.h, "Screen build", ["by an AI tool, or a developer,", "with the MCP server and the package"], { strong: true });
  const mid = BUILD.x + BUILD.w / 2;
  a(`M${mid} ${BUILD.y + BUILD.h} L${mid} ${SCREENS.y - 2}`);
  box(SCREENS.x, SCREENS.y, SCREENS.w, SCREENS.h, "Screens", []);
  a(`M${mid} ${SCREENS.y + SCREENS.h} L${mid} ${REVIEW.y - 2}`);
  box(REVIEW.x, REVIEW.y, REVIEW.w, REVIEW.h, "Review", ["by people, against the request and mockups"]);

  // Three outcomes: fixes, as rework on the screens; gaps, by two routes; accepted by the product owner.
  const rb = REVIEW.y + REVIEW.h;
  const fx = FIXES.x + FIXES.w / 2;
  a(`M${REVIEW.x} ${REVIEW.y + REVIEW.h / 2} L${fx} ${REVIEW.y + REVIEW.h / 2} L${fx} ${OUT_Y - 2}`);
  box(FIXES.x, OUT_Y, FIXES.w, FIXES.h, "Fixes", ["rework on the screens"]);
  const loopX = FIXES.x + 20;
  out.push(`<path class="line" stroke-dasharray="6 5" d="M${loopX} ${OUT_Y} L${loopX} ${SCREENS.y + SCREENS.h / 2} L${SCREENS.x - 40} ${SCREENS.y + SCREENS.h / 2}"/>`);
  a(`M${SCREENS.x - 40} ${SCREENS.y + SCREENS.h / 2} L${SCREENS.x - 2} ${SCREENS.y + SCREENS.h / 2}`, true);
  out.push(text(loopX + 8, SCREENS.y + SCREENS.h / 2 - 8, "rework", { cls: "muted", size: 12, anchor: "start" }));

  const gy = OUT_Y;
  out.push(`<path class="line" stroke-dasharray="6 5" d="M${mid} ${rb} L${mid} ${gy - 20}"/>`);
  out.push(text(mid + 8, rb + 26, "gaps", { cls: "muted", size: 12, anchor: "start" }));
  const gx = GAP.x - 16;
  out.push(`<path class="line" stroke-dasharray="6 5" d="M${mid} ${gy - 20} L${gx} ${gy - 20} L${gx} ${gy + GAP.h + GAP.gap + GAP.h / 2}"/>`);
  GAPS.forEach((g, i) => {
    const y = gy + i * (GAP.h + GAP.gap);
    a(`M${gx} ${y + GAP.h / 2} L${GAP.x - 2} ${y + GAP.h / 2}`, true);
    box(GAP.x, y, GAP.w, GAP.h, g.title, [g.note]);
  });

  const ax = ACCEPTED.x + ACCEPTED.w / 2;
  a(`M${REVIEW.x + REVIEW.w} ${REVIEW.y + REVIEW.h / 2} L${ax} ${REVIEW.y + REVIEW.h / 2} L${ax} ${OUT_Y - 2}`);
  box(ACCEPTED.x, OUT_Y, ACCEPTED.w, ACCEPTED.h, "Accepted", ["by the product owner"]);

  const bottom = OUT_Y + 2 * GAP.h + GAP.gap;
  return `<svg viewBox="0 0 ${W} ${bottom + 16}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

export const BUILDING_ALT =
  "Top down. At the top, a platter, The design system, holding its seven elements: " +
  `${[...ROWS[0]!, ...ROWS[1]!].map(element).join(", ")}. From the Package and the MCP server, an arrow each down to ` +
  "Screen build, by an AI tool, or a developer, with the MCP server and the package. From the Figma library, an arrow " +
  "marked only to designers down to Designers, who make mockups from the library; from Designers, an arrow marked " +
  `mockups to Screen build. On the left, two more inputs, ${INPUTS.join(" and ")}, each with an arrow into Screen build. ` +
  "From Screen build, an arrow down to Screens, and from Screens to Review, by people, against the request and mockups. " +
  "From Review, three outcomes: on the left, Fixes, rework on the screens, with a dashed arrow back to Screens; in the " +
  `middle, a dashed line marked gaps that splits into two routes, ${GAPS.map((g) => `${g.title}, ${g.note}`).join("; and ")}; ` +
  "on the right, Accepted, by the product owner.";
