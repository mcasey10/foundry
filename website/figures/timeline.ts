// Two drawings of illustrative relative timing, not measured, for the "Why a design system" page.
//
// The timeline: one shared need (a toggle, say) that products A, B and C need in turn, in three rows on one time axis.
// No design system: each product builds its own (2 units, unchecked) before its feature (3 units), every time. Change
// first: 4 units of design system work, checked by Foundry, before A's feature; B and C take just their feature. Local
// candidate: A builds its own and ships; when B needs it, the candidate is promoted (2 units of design system work)
// before B's feature, and A switches over; C takes just its feature.
//
// The maintenance panel: three later changes (a brand color change, an accessibility fix, a framework upgrade). With
// three local copies, each copy is changed and tested; with one shared component, it's changed and checked once (a bar
// slightly longer than one copy's), and each product takes the new version (a small mark each).
//
// Feature work is a plain box; a local build, unchecked, a tint of the product team's hue under a dashed outline in it;
// design system work, checked by Foundry, a tint of Foundry's hue under a heavier outline, as Foundry is drawn. Each bar is
// also labeled, and each drawing has a legend. Drawn in the article format's figure classes (format/article.ts).

import { n, text } from "./roles";

type Kind = "feature" | "local" | "shared" | "take";
interface Bar { t: number; len: number; kind: Kind; label: string }
interface Row { title: string; sub: string; bars: Bar[]; note?: { t: number; text: string } }

const LABEL_X = 16;
const X0 = 250;
const ROW = { top: 64, h: 66, bar: 30 };

/** One bar: its shape by kind, and its label inside it. */
function bar(x: number, y: number, w: number, h: number, kind: Kind, label: string): string {
  const r = `x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="4"`;
  const shape =
    kind === "local"
      ? `<rect class="kind4-fill" ${r} fill-opacity="0.12"/><rect class="kind4-outline" ${r} stroke-width="1.5" stroke-dasharray="5 3"/>`
      : kind === "shared"
        ? `<rect class="kind1-fill" ${r} fill-opacity="0.12"/><rect class="kind1-outline" ${r} stroke-width="2"/>`
        : `<rect class="panel" ${r} stroke-width="1.5"/>`;
  return shape + (label ? text(x + w / 2, y + h / 2 + 4, label, { size: kind === "take" ? 11 : 12 }) : "");
}

/** The legend: a swatch and its words for each kind shown. */
function legend(y: number, items: { kind: Kind; label: string }[]): string {
  let x = X0;
  return items
    .map((it) => {
      const s = bar(x, y - 11, 28, 16, it.kind, "") + text(x + 36, y + 2, it.label, { size: 12, anchor: "start", cls: "muted" });
      x += 44 + it.label.length * 6.4;
      return s;
    })
    .join("");
}

function rowsSvg(rows: Row[], unit: number, units: number, markers: { t: number; label: string }[]): string {
  const out: string[] = [];
  const right = X0 + unit * units;
  out.push(text(LABEL_X, 22, "Illustrative relative timing, not measured", { size: 13, weight: 600, anchor: "start" }));
  // The markers above the rows, each with a dashed guide down through them.
  const bottom = ROW.top + rows.length * ROW.h;
  for (const m of markers) {
    const x = X0 + m.t * unit;
    out.push(text(x + 4, 48, m.label, { size: 12, weight: 600, anchor: "start" }));
    out.push(`<path class="line" stroke-dasharray="3 4" d="M${n(x)} 54 L${n(x)} ${bottom}"/>`);
  }
  rows.forEach((row, i) => {
    const y = ROW.top + i * ROW.h;
    out.push(`<path class="line" d="M${LABEL_X} ${y} L${right} ${y}"/>`);
    out.push(text(LABEL_X, y + 26, row.title, { size: 13, weight: 600, anchor: "start" }));
    out.push(text(LABEL_X, y + 43, row.sub, { cls: "muted", size: 12, anchor: "start" }));
    const by = y + 10;
    for (const b of row.bars) {
      const h = b.kind === "take" ? 18 : ROW.bar;
      out.push(bar(X0 + b.t * unit + 1, by + (ROW.bar - h) / 2, b.len * unit - 2, h, b.kind, b.label));
    }
    if (row.note) out.push(text(X0 + row.note.t * unit, by + ROW.bar + 18, row.note.text, { cls: "muted", size: 11, anchor: "middle" }));
  });
  out.push(`<path class="line" d="M${LABEL_X} ${bottom} L${right} ${bottom}"/>`);
  return out.join("\n  ");
}

const TIMELINE_ROWS: Row[] = [
  {
    title: "No design system",
    sub: "each builds its own",
    bars: [
      { t: 0, len: 2, kind: "local", label: "local build" },
      { t: 2, len: 3, kind: "feature", label: "A's feature" },
      { t: 8, len: 2, kind: "local", label: "local build" },
      { t: 10, len: 3, kind: "feature", label: "B's feature" },
      { t: 14, len: 2, kind: "local", label: "local build" },
      { t: 16, len: 3, kind: "feature", label: "C's feature" },
    ],
  },
  {
    title: "Change first",
    sub: "on the critical path",
    bars: [
      { t: 0, len: 4, kind: "shared", label: "design system change" },
      { t: 4, len: 3, kind: "feature", label: "A's feature" },
      { t: 8, len: 3, kind: "feature", label: "B's feature" },
      { t: 14, len: 3, kind: "feature", label: "C's feature" },
    ],
  },
  {
    title: "Local candidate",
    sub: "promoted when reused",
    bars: [
      { t: 0, len: 2, kind: "local", label: "local build" },
      { t: 2, len: 3, kind: "feature", label: "A's feature" },
      { t: 8, len: 2, kind: "shared", label: "promotion" },
      { t: 10, len: 3, kind: "feature", label: "B's feature" },
      { t: 14, len: 3, kind: "feature", label: "C's feature" },
    ],
    note: { t: 10, text: "A switches over" },
  },
];
const T_UNIT = 40;
const T_UNITS = 19;
/** The timeline's width, the narrowest it's shown: on a phone its frame scrolls. */
export const TIMELINE_WIDTH = X0 + T_UNIT * T_UNITS + 16;
const T_MARKERS = [
  { t: 0, label: "A needs it" },
  { t: 8, label: "B needs it" },
  { t: 14, label: "C needs it" },
];

/** The timeline drawing. */
export function timelineSvg(): string {
  const bottom = ROW.top + TIMELINE_ROWS.length * ROW.h;
  const body = rowsSvg(TIMELINE_ROWS, T_UNIT, T_UNITS, T_MARKERS);
  const key = legend(bottom + 30, [
    { kind: "feature", label: "Feature work" },
    { kind: "local", label: "Local build, unchecked" },
    { kind: "shared", label: "Design system work, checked by Foundry" },
  ]);
  return `<svg viewBox="0 0 ${TIMELINE_WIDTH} ${bottom + 46}" xmlns="http://www.w3.org/2000/svg">
  ${body}
  ${key}
</svg>`;
}

const describe = (rows: Row[]) =>
  rows
    .map(
      (r) =>
        `${r.title}, ${r.sub}: ` +
        r.bars.map((b) => `${b.label || "a mark"} (${b.kind === "local" ? "local build, unchecked" : b.kind === "shared" ? "design system work, checked by Foundry" : b.kind === "take" ? "taking the new version" : "feature work"}) from ${b.t} for ${b.len}`).join(", ") +
        (r.note ? `; at ${r.note.t}, ${r.note.text}` : ""),
    )
    .join(". ");

export const TIMELINE_ALT =
  "Illustrative relative timing, not measured. A time axis with three markers: A needs it at 0, B needs it at 8, C needs " +
  `it at 14. Three rows, in units of time. ${describe(TIMELINE_ROWS)}. A legend: feature work, a plain box; local build, ` +
  "unchecked, a light plum tint with a dashed outline; design system work, checked by Foundry, a light orange tint with a " +
  "heavier, solid outline.";

const CHANGES = ["Brand color change", "Accessibility fix", "Framework upgrade"];
const M_UNIT = 36;
const M_GROUP = 7;
const M_UNITS = M_GROUP * 2 + 6;
/** The maintenance panel's width, the narrowest it's shown: on a phone its frame scrolls. */
export const MAINTENANCE_WIDTH = X0 + M_UNIT * M_UNITS + 16;
const M_ROWS: Row[] = [
  {
    title: "Three local copies",
    sub: "each changed and tested",
    bars: CHANGES.flatMap((_, g) => ["A", "B", "C"].map((p, i) => ({ t: g * M_GROUP + i * 2, len: 2, kind: "local" as Kind, label: p }))),
  },
  {
    title: "One shared component",
    sub: "changed and checked once",
    bars: CHANGES.flatMap((_, g) => [
      { t: g * M_GROUP, len: 2.5, kind: "shared" as Kind, label: "shared" },
      ...["A", "B", "C"].map((p, i) => ({ t: g * M_GROUP + 2.7 + i * 0.6, len: 0.5, kind: "take" as Kind, label: p })),
    ]),
  },
];

/** The maintenance panel. */
export function maintenanceSvg(): string {
  const bottom = ROW.top + M_ROWS.length * ROW.h;
  const heads = CHANGES.map((c, g) => text(X0 + g * M_GROUP * M_UNIT + 1, 48, c, { size: 12, weight: 600, anchor: "start" })).join("");
  const body = rowsSvg(M_ROWS, M_UNIT, M_UNITS, []);
  const key = legend(bottom + 30, [
    { kind: "local", label: "A local copy, changed and tested" },
    { kind: "shared", label: "The shared component, changed and checked" },
  ]);
  const take = bar(X0, bottom + 51, 14, 14, "take", "") + text(X0 + 22, bottom + 63, "A product takes the new version", { size: 12, anchor: "start", cls: "muted" });
  return `<svg viewBox="0 0 ${MAINTENANCE_WIDTH} ${bottom + 76}" xmlns="http://www.w3.org/2000/svg">
  ${body}
  ${heads}
  ${key}
  ${take}
</svg>`;
}

export const MAINTENANCE_ALT =
  "Illustrative relative timing, not measured. Three later changes side by side: " +
  CHANGES.join(", ") +
  ". Two rows. Three local copies, each changed and tested: for each change, three bars in the local build style, A, B " +
  "and C, each 2 units long. One shared component, changed and checked once: for each change, one bar in the design " +
  "system style, 2.5 units long, then three small neutral marks, A, B and C, each product taking the new version.";
