// Design system creation: a simplified hourglass, top down, for a first look before the team workflow's overview. At the
// top, where the decisions come from: an existing product, or design exploration. They feed the top tier, where the
// specifications are drafted, with or without an AI tool; its opening is where they're reviewed and approved. An arrow
// leads down into the Specifications platter (the overview's five boxes). From it, Design writes the Figma drawing code
// and Engineering writes the component code and stories, each with or without an AI tool. Both narrow into Foundry, which
// builds and checks, and that widens into the bottom tier, the design system, with its seven elements. No backlogs, no
// reviews, no way back: the team workflow's overview adds those.
//
// Drawn flat (ellipses and straight lines), with the marks of roles.ts, in the article format's figure classes
// (format/article.ts), so it takes any site's theme. Every box is labeled.

import { foundryBox, lines, marker, n, roleBar, text } from "./roles";
import { BUILDS, SPECS, WRITERS } from "./overview";

const W = 1100;
const CX = 550;
const SOURCES = [
  { name: "An existing product", note: ["the decisions already exist"], x: 250 },
  { name: "Design exploration", note: ["in Figma or prototypes"], x: 610 },
];
const SRC = { y: 20, w: 240, h: 64 };
const DRAFTED = ["drafted, with or", "without an AI tool"];
const APPROVED = ["approved by the people", "who own the decisions"];
// The top tier and its opening.
const T = { cy: 240, rx: 420, ry: 84, rim: 14 };
const OPEN = { rx: 150, ry: 36 };
// The Specifications platter and its five boxes.
const S = { cy: 480, rx: 500, ry: 110, rim: 14 };
const SPEC_BOX = { w: 160, h: 80, gap: 12, y: 432 };
// The writers.
const WR = { y: 650, h: 88, design: { x: 140, w: 280 }, engineering: { x: 680, w: 280 } };
// Foundry, at the neck.
const F = { w: 320, y: 800, h: 70 };
// The bottom tier, the design system, and its seven elements in two rows.
const B = { cy: 1040, rx: 470, ry: 110, rim: 14 };
const EL = { w: 170, h: 40, gap: 14 };

/** The top face's y at x, on an ellipse (top half). */
const yOn = (x: number, cx: number, cy: number, rx: number, ry: number) => cy - ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));

/** A flat platter seen at an angle: the rim (a band under the top face) and the top face. */
function disc(cy: number, rx: number, ry: number, rim: number): string {
  const l = CX - rx;
  const r = CX + rx;
  return (
    `<path class="panel" stroke-width="1.5" d="M${l} ${cy} L${l} ${cy + rim} A${rx} ${ry} 0 0 0 ${r} ${cy + rim} L${r} ${cy} A${rx} ${ry} 0 0 1 ${l} ${cy} Z"/>` +
    `<ellipse class="panel" stroke-width="1.5" cx="${CX}" cy="${cy}" rx="${rx}" ry="${ry}"/>`
  );
}

/** The drawing. `id` keeps its arrowheads' ids apart when a page shows it more than once. */
export function creationSvg(id: string): string {
  const arrow = `${id}-arrow`;
  const out: string[] = [];
  const a = (d: string) => out.push(`<path class="line" d="${d}" marker-end="url(#${arrow})"/>`);

  // Where the decisions come from, each with an arrow into the top tier.
  SOURCES.forEach((s) => {
    out.push(`<rect class="panel" x="${s.x}" y="${SRC.y}" width="${SRC.w}" height="${SRC.h}" rx="8"/>`);
    out.push(text(s.x + SRC.w / 2, SRC.y + 27, s.name, { size: 14, weight: 600 }));
    out.push(lines(s.x + SRC.w / 2, SRC.y + 46, s.note, 16, { cls: "muted", size: 12 }));
    const mid = s.x + SRC.w / 2;
    a(`M${mid} ${SRC.y + SRC.h} L${mid} ${n(yOn(mid, CX, T.cy, T.rx, T.ry) - 2)}`);
  });
  out.push(text(CX, SRC.y + SRC.h / 2 + 5, "or", { cls: "muted", size: 13 }));

  // The top tier: the specifications drafted, with their review and approval as its opening.
  out.push(disc(T.cy, T.rx, T.ry, T.rim));
  out.push(text(CX, T.cy - 50, "Specifications drafted", { size: 14, weight: 600 }));
  out.push(lines(CX - 290, T.cy - 4, DRAFTED, 16, { size: 13 }));
  out.push(lines(CX + 290, T.cy - 4, APPROVED, 16, { size: 13 }));
  out.push(`<ellipse class="panel" cx="${CX}" cy="${T.cy}" rx="${OPEN.rx}" ry="${OPEN.ry}"/><ellipse class="line" stroke-width="2" cx="${CX}" cy="${T.cy}" rx="${OPEN.rx}" ry="${OPEN.ry}"/>`);
  out.push(text(CX, T.cy + 5, "Reviewed and approved", { size: 13, weight: 600 }));

  // Down into the Specifications platter.
  a(`M${CX} ${T.cy + OPEN.ry} L${CX} ${S.cy - S.ry - 2}`);
  out.push(disc(S.cy, S.rx, S.ry, S.rim));
  out.push(text(CX, S.cy - S.ry + 32, "Specifications", { size: 15, weight: 600 }));
  const specX0 = CX - (SPECS.length * SPEC_BOX.w + (SPECS.length - 1) * SPEC_BOX.gap) / 2;
  SPECS.forEach((s, i) => {
    const x = specX0 + i * (SPEC_BOX.w + SPEC_BOX.gap);
    out.push(`<rect class="panel" x="${x}" y="${SPEC_BOX.y}" width="${SPEC_BOX.w}" height="${SPEC_BOX.h}" rx="8"/>`);
    out.push(text(x + SPEC_BOX.w / 2, SPEC_BOX.y + (s.note.length ? 24 : SPEC_BOX.h / 2 + 5), s.name, { size: 12, weight: 600 }));
    out.push(lines(x + SPEC_BOX.w / 2, SPEC_BOX.y + 42, s.note, 14, { cls: "muted", size: 11 }));
  });

  // The writers, each from the platter, marked with their role's line.
  const under = (x: number) => S.cy + S.rim + S.ry * Math.sqrt(Math.max(0, 1 - ((x - CX) / S.rx) ** 2));
  for (const r of ["design", "engineering"] as const) {
    const { x, w } = WR[r];
    const cx = x + w / 2;
    a(`M${n(cx)} ${n(under(cx))} L${n(cx)} ${WR.y - 2}`);
    out.push(`<rect class="panel" x="${x}" y="${WR.y}" width="${w}" height="${WR.h}" rx="8"/>`);
    out.push(roleBar(r, x + 12, WR.y + 14, WR.h - 28, true));
    out.push(lines(cx + 6, WR.y + 24, WRITERS[r].name, 17, { size: 13, weight: 600 }));
    out.push(text(cx + 6, WR.y + 66, "with or without an AI tool", { cls: "muted", size: 12 }));
  }

  // Both narrow into Foundry, which builds and checks.
  const fl = CX - F.w / 2;
  const fr = CX + F.w / 2;
  out.push(`<path class="line" d="M${WR.design.x + WR.design.w / 2} ${WR.y + WR.h} L${fl + 40} ${F.y}"/>`);
  out.push(`<path class="line" d="M${WR.engineering.x + WR.engineering.w / 2} ${WR.y + WR.h} L${fr - 40} ${F.y}"/>`);
  out.push(foundryBox(fl, F.y, F.w, F.h));
  out.push(text(CX, F.y + 27, "Foundry builds and checks", { size: 15, weight: 600 }));
  out.push(text(CX, F.y + 48, "seven builds, each with its checks", { cls: "muted", size: 12 }));

  // Widening into the bottom tier: the design system and its seven elements.
  out.push(`<path class="line" d="M${fl} ${F.y + F.h} L${CX - B.rx} ${B.cy}"/>`, `<path class="line" d="M${fr} ${F.y + F.h} L${CX + B.rx} ${B.cy}"/>`);
  out.push(disc(B.cy, B.rx, B.ry, B.rim));
  a(`M${CX} ${F.y + F.h} L${CX} ${B.cy - B.ry + 8}`);
  out.push(text(CX, B.cy - 58, "The design system", { size: 15, weight: 600 }));
  const rows = [BUILDS.slice(0, 4), BUILDS.slice(4)];
  rows.forEach((row, r) => {
    const x0 = CX - (row.length * EL.w + (row.length - 1) * EL.gap) / 2;
    row.forEach((b, i) => {
      const x = x0 + i * (EL.w + EL.gap);
      const y = B.cy - 34 + r * (EL.h + 10);
      out.push(`<rect class="panel" x="${x}" y="${y}" width="${EL.w}" height="${EL.h}" rx="6"/>`);
      out.push(text(x + EL.w / 2, y + 25, b.element, { size: 12, weight: 600 }));
    });
  });

  const bottom = B.cy + B.ry + B.rim + 16;
  return `<svg viewBox="0 0 ${W} ${bottom}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

export const CREATION_ALT =
  "A simplified hourglass, drawn top down. At the top, two boxes joined by or: " +
  `${SOURCES.map((s) => `${s.name} (${s.note.join(" ")})`).join(", and ")}, each with an arrow into the top tier, a wide ` +
  `platter: Specifications drafted. On one side, ${DRAFTED.join(" ")}; on the other, ${APPROVED.join(" ")}. Its ` +
  "opening, in the middle: Reviewed and approved. An arrow leads from the opening down into " +
  `a platter named Specifications, holding five boxes: ${SPECS.map((s) => `${s.name}${s.note.length ? ` (${s.note.join(" ")})` : ""}`).join("; ")}. ` +
  `From the platter, two arrows lead to the writers, each with or without an AI tool: ${WRITERS.design.name.join(" ")}, ` +
  `marked with Design's line, and ${WRITERS.engineering.name.join(" ")}, marked with Engineering's line. Both narrow into ` +
  "Foundry builds and checks: seven builds, each with its checks. That widens into the bottom tier, The design system, " +
  `holding seven elements: ${BUILDS.map((b) => b.element).join(", ")}.`;
