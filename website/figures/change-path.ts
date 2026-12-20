// The path one feature request takes (the feature request workflow), as swimlanes: one lane each for the product owner
// and stakeholders, the design system's Design and Engineering, Foundry's checks, the release, and last the product
// designers and engineers who build the product; and the steps left to right, with the same names in the same order as
// the team page's text: Feature request, Evaluate, Backlog, Explore, Write, Checks, Review, Release, Build the feature,
// Accept. Evaluate is one box across the product owner's lane and both design system lanes, which are next to each
// other. It has three exits: "Use what exists" and "Local candidate" go straight to Build the feature, in the product
// designers' lane (the local candidate is also logged to the design system backlog); "Change the design system" goes
// through the lanes to Release, and from there down to Build the feature. All three end at Accept, where the product
// owner accepts the feature. Rework goes back inside the same piece of work: to Write when a check fails or review asks
// for changes, and to Build the feature when the product owner asks for changes. Beside the release, the one step done
// by hand: a person runs the plugin's Build library command in the library file, checks it and publishes it, before the
// release is tagged.
//
// The lanes are marked with roles.ts's marks. Drawn at the width it needs to be legible on a desktop, in the article
// format's figure classes (format/article.ts), so it takes any site's theme.

import { foundryBar, foundryBox, lines, marker, roleBar, text } from "./roles";

type Lane = "owner" | "builders" | "design" | "engineering" | "checks" | "release";

const LANES: { lane: Lane; name: string[]; sub: string[]; h: number }[] = [
  { lane: "owner", name: ["Product owner", "and stakeholders"], sub: [], h: 116 },
  { lane: "design", name: ["Design system:", "Design"], sub: ["accessibility", "included"], h: 88 },
  { lane: "engineering", name: ["Design system:", "Engineering"], sub: ["the code"], h: 88 },
  { lane: "checks", name: ["Foundry's checks"], sub: ["on the pull request"], h: 84 },
  { lane: "release", name: ["Release"], sub: ["after the reviews"], h: 84 },
  { lane: "builders", name: ["Product designers", "and engineers"], sub: ["who build the", "product"], h: 200 },
];

/**
 * The steps, in the text's order: name (as drawn, in lines), notes, lanes, and column. A step in more than one lane is
 * one box from the first lane's top to the last lane's bottom (Evaluate's three lanes are next to each other).
 */
export const STEPS: { name: string; drawn: string[]; note: string[]; lanes: Lane[]; col: number; dashed?: boolean }[] = [
  { name: "Feature request", drawn: ["Feature", "request"], note: ["a stakeholder", "asks for a", "feature"], lanes: ["owner"], col: 0 },
  { name: "Evaluate", drawn: ["Evaluate"], note: ["Design and", "Engineering", "recommend", "one of three", "paths; the", "product", "decides"], lanes: ["owner", "design", "engineering"], col: 1 },
  { name: "Backlog", drawn: ["Backlog"], note: ["Design and", "Engineering", "order it and", "decide how"], lanes: ["design", "engineering"], col: 3 },
  { name: "Explore", drawn: ["Explore"], note: ["in Figma or", "Storybook;", "can be skipped"], lanes: ["design"], col: 4, dashed: true },
  { name: "Write", drawn: ["Write"], note: ["component", "code and", "Figma", "drawing code,", "on a branch,", "with or", "without an", "AI tool"], lanes: ["design", "engineering"], col: 5 },
  { name: "Checks", drawn: ["Checks"], note: ["on the pull", "request, in CI"], lanes: ["checks"], col: 6 },
  { name: "Review", drawn: ["Review"], note: ["Storybook,", "as each is", "written; the", "Figma library,", "per batch,", "beside it; the", "code review"], lanes: ["design", "engineering"], col: 7 },
  { name: "Release", drawn: ["Release"], note: ["merge first,", "the library", "next, tag last"], lanes: ["release"], col: 8 },
  { name: "Build the feature", drawn: ["Build the", "feature"], note: ["mockups from", "the released", "Figma library,", "code from the", "release, with", "or without an", "AI tool; local", "candidates", "included"], lanes: ["builders"], col: 9 },
  { name: "Accept", drawn: ["Accept"], note: ["the product", "owner accepts", "the feature"], lanes: ["owner"], col: 10 },
];

/** Evaluate's three exits: two go straight to Build the feature, in the product designers' lane; one goes on. */
export const EXITS = {
  use: { name: "Use what exists", note: ["no design system change"] },
  local: { name: "Local candidate", note: ["the product builds its own", "and logs a candidate"] },
  change: { name: "Change the design system" },
};

/** The one step done by hand, beside Release, in lines. */
const BY_HAND = ["a person runs Build library in the", "library file, checks it and publishes", "it, before the tag"];

const LT = 16;
const LABEL = { x: 16 };
const X0 = 196;
const CW = 96;
const NW = 90;
const COLS = 11;
const WIDTH = X0 + CW * COLS + 16;
const laneIndex = (l: Lane) => LANES.findIndex((x) => x.lane === l);
const laneTop = (l: Lane) => LT + LANES.slice(0, laneIndex(l)).reduce((s, x) => s + x.h, 0);
const laneMid = (l: Lane) => laneTop(l) + LANES[laneIndex(l)]!.h / 2;
const colMid = (c: number) => X0 + CW * (c + 0.5);
const stepAt = (name: string) => STEPS.find((s) => s.name === name)!;
/** A box in one lane, centred in it and as tall as its text needs. */
const oneLane = (lane: Lane, rows: number) => {
  const nh = Math.max(70, rows * 15 + 14);
  return { top: laneMid(lane) - nh / 2, bottom: laneMid(lane) + nh / 2 };
};
/** A step's box: x, top, bottom. One lane: centred in it. More: from the first lane's top to the last lane's bottom,
 * inset by 8. */
const box = (name: string) => {
  const s = stepAt(name);
  const x = colMid(s.col) - NW / 2;
  const mid = colMid(s.col);
  if (s.lanes.length > 1) {
    const last = s.lanes[s.lanes.length - 1]!;
    return { x, top: laneTop(s.lanes[0]!) + 8, bottom: laneTop(last) + LANES[laneIndex(last)]!.h - 8, mid };
  }
  return { x, ...oneLane(s.lanes[0]!, s.drawn.length + s.note.length), mid };
};

/** The drawing. `id` keeps its arrowheads' ids apart when a page shows it more than once. */
export function changePathSvg(id: string): string {
  const arrow = `${id}-arrow`;
  const out: string[] = [];
  const right = X0 + CW * COLS;
  const bottom = LT + LANES.reduce((s, l) => s + l.h, 0);
  // The lanes, each with its label cell and its mark.
  for (const l of LANES) {
    const y = laneTop(l.lane);
    out.push(`<rect class="panel" x="${LABEL.x}" y="${y}" width="${right - LABEL.x}" height="${l.h}" rx="0"/>`);
    const mx = LABEL.x + 12;
    if (l.lane === "checks") out.push(foundryBar(mx, y + 14, l.h - 28, true));
    else if (l.lane === "release") out.push(`<rect class="line" x="${mx - 3}" y="${y + 14}" width="6" height="${l.h - 28}" rx="2" stroke-width="1.5"/>`);
    else out.push(roleBar(l.lane === "owner" || l.lane === "builders" ? "product" : l.lane, mx, y + 14, l.h - 28, true));
    const rows = l.name.length + l.sub.length;
    const top = y + l.h / 2 - ((rows - 1) * 16) / 2 + 4;
    out.push(lines(mx + 14, top, l.name, 16, { anchor: "start", size: 14, weight: 600 }));
    out.push(lines(mx + 14, top + l.name.length * 16, l.sub, 16, { cls: "muted", size: 12, anchor: "start" }));
  }
  out.push(`<path class="line" d="M${X0 - 6} ${LT} L${X0 - 6} ${bottom}"/>`);
  // The steps.
  const stepText = (mid: number, top: number, bottom: number, title: string[], note: string[]) => {
    const rows = title.length + note.length;
    const y0 = (top + bottom) / 2 - ((rows - 1) * 15) / 2 + 4;
    title.forEach((t, j) => out.push(text(mid, y0 + j * 15, t, { size: 13, weight: 600 })));
    out.push(lines(mid, y0 + title.length * 15, note, 15, { cls: "muted", size: 12 }));
  };
  STEPS.forEach((s, i) => {
    const b = box(s.name);
    const h = b.bottom - b.top;
    const title = s.drawn.map((t, j) => (j === 0 ? `${i + 1}. ${t}` : t));
    if (s.lanes[0] === "checks") out.push(foundryBox(b.x, b.top, NW, h, 8));
    else out.push(`<rect class="panel" x="${b.x}" y="${b.top}" width="${NW}" height="${h}" rx="8"${s.dashed ? ' stroke-dasharray="5 4"' : ""}/>`);
    stepText(b.mid, b.top, b.bottom, title, s.note);
  });
  const a = (d: string, dashed = false) => out.push(`<path class="line" d="${d}" marker-end="url(#${arrow})"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`);
  const hw = NW / 2;
  const y = laneMid;
  const B = (name: string) => box(name);
  const build = B("Build the feature");
  const evaluate = B("Evaluate");
  // Evaluate's three exits. Two boxes in the product designers' lane, at the bottom, dashed: down from Evaluate, and
  // straight on to Build the feature. The local candidate's box is the upper one, so its line up to Backlog is clear.
  const ex = colMid(2) - hw;
  const ew = CW + NW;
  const pTop = laneTop("builders");
  const local = { y: pTop + 26, h: 64 };
  const use = { y: pTop + 118, h: 44 };
  for (const [e, r] of [[EXITS.local, local], [EXITS.use, use]] as const) {
    out.push(`<rect class="panel" x="${ex}" y="${r.y}" width="${ew}" height="${r.h}" rx="8" stroke-dasharray="5 4"/>`);
    out.push(text(ex + ew / 2, r.y + 18, e.name, { size: 13, weight: 600 }));
    out.push(lines(ex + ew / 2, r.y + 34, e.note, 15, { cls: "muted", size: 12 }));
    a(`M${evaluate.mid} ${evaluate.bottom} L${evaluate.mid} ${r.y + r.h / 2} L${ex - 2} ${r.y + r.h / 2}`);
    a(`M${ex + ew} ${r.y + r.h / 2} L${build.x - 2} ${r.y + r.h / 2}`);
  }
  out.push(text((ex + ew + build.x) / 2, local.y + local.h / 2 - 8, "straight to Build the feature", { cls: "muted", size: 12 }));
  // The local candidate is also logged to the design system backlog: up from its box.
  a(`M${B("Backlog").mid} ${local.y} L${B("Backlog").mid} ${B("Backlog").bottom + 2}`, true);
  out.push(text(B("Backlog").mid + 6, laneTop("release") + 20, "logged as a candidate", { cls: "muted", size: 11, anchor: "start" }));
  // The third exit goes on.
  a(`M${evaluate.mid + hw} ${y("design")} L${B("Backlog").x - 2} ${y("design")}`);
  out.push(lines(colMid(2), y("design") - 24, ["Change the", "design system"], 14, { size: 12, weight: 600 }));
  // The design system's path, in order, then the feature.
  a(`M${B("Feature request").mid + hw} ${y("owner")} L${evaluate.x - 2} ${y("owner")}`);
  a(`M${B("Backlog").mid + hw} ${y("design")} L${B("Explore").x - 2} ${y("design")}`);
  a(`M${B("Backlog").mid + hw} ${y("engineering")} L${B("Write").x - 2} ${y("engineering")}`);
  a(`M${B("Explore").mid + hw} ${y("design")} L${B("Write").x - 2} ${y("design")}`);
  a(`M${B("Write").mid + hw} ${y("engineering")} L${B("Checks").mid} ${y("engineering")} L${B("Checks").mid} ${B("Checks").top - 2}`);
  a(`M${B("Checks").mid + hw} ${y("checks")} L${B("Review").mid} ${y("checks")} L${B("Review").mid} ${B("Review").bottom + 2}`);
  a(`M${B("Review").mid + hw} ${y("engineering") + 20} L${B("Release").mid} ${y("engineering") + 20} L${B("Release").mid} ${B("Release").top - 2}`);
  a(`M${B("Release").mid + hw} ${y("release")} L${build.mid} ${y("release")} L${build.mid} ${build.top - 2}`);
  const acc = B("Accept");
  a(`M${build.mid + hw} ${y("builders") - 12} L${acc.mid - 12} ${y("builders") - 12} L${acc.mid - 12} ${acc.bottom + 2}`);
  // Rework, inside the same piece of work: back to Write, or back to Build the feature.
  const wx = B("Write").mid;
  a(`M${B("Checks").x} ${y("checks") + 18} L${wx + 20} ${y("checks") + 18} L${wx + 20} ${B("Write").bottom + 2}`, true);
  out.push(text(wx + 12, y("checks") + 22, "a check fails", { cls: "muted", size: 12, anchor: "end" }));
  const ry = y("design") + 8;
  a(`M${B("Review").x} ${ry} L${B("Write").x + NW + 2} ${ry}`, true);
  out.push(lines(colMid(6), ry - 24, ["rework: changes", "asked for"], 13, { cls: "muted", size: 11 }));
  const back = y("builders") + 12;
  a(`M${acc.mid + 12} ${acc.bottom} L${acc.mid + 12} ${back} L${build.mid + hw + 2} ${back}`, true);
  out.push(text(acc.mid + 6, back + 18, "changes", { cls: "muted", size: 11, anchor: "end" }));
  // Beside the release: Build library, run by a person in the library file, which is then published (a dashed box: the
  // one step outside CI).
  const rly = y("release");
  const bx = colMid(5) - hw;
  const bw = colMid(7) + hw - bx;
  out.push(`<path class="line" stroke-dasharray="4 3" d="M${bx + bw} ${rly} L${B("Release").x} ${rly}"/>`);
  out.push(`<rect class="panel" x="${bx}" y="${rly - 36}" width="${bw}" height="72" rx="8" stroke-dasharray="5 4"/>`);
  out.push(text(bx + bw / 2, rly - 16, "By hand", { size: 13, weight: 600 }));
  out.push(lines(bx + bw / 2, rly + 1, BY_HAND, 15, { cls: "muted", size: 12 }));
  return `<svg viewBox="0 0 ${WIDTH} ${bottom + 16}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

const laneName = (l: Lane) => LANES[laneIndex(l)]!.name.join(" ");

export const CHANGE_PATH_ALT =
  "Swimlanes, one row each for " +
  LANES.map((l) => `${l.name.join(" ")}${l.sub.length ? ` (${l.sub.join(" ")})` : ""}`).join(", ") +
  `. Ten steps run left to right: ` +
  STEPS.map((s, i) =>
    `${i + 1}. ${s.name}, ${s.lanes.length > 1 ? "one box across" : "in"} the ${s.lanes.map(laneName).join(", ").replace(/, ([^,]*)$/, " and $1")} lane${s.lanes.length > 1 ? "s" : ""} (${s.note.join(" ")})`,
  ).join("; ") +
  `. Evaluate has three exits, two of them down to the ${laneName("builders")} lane at the bottom. ${EXITS.local.name}: a ` +
  `dashed box there, ${EXITS.local.note.join(" ")}, with an arrow straight to Build the feature and a dashed arrow up to ` +
  `Backlog, logged as a candidate. ${EXITS.use.name}: a dashed box under it, ${EXITS.use.note.join(" ")}, with an arrow ` +
  `straight to Build the feature. ${EXITS.change.name}: an arrow on to ` +
  "Backlog, and from there through the lanes to Release, then down to Build the feature. Backlog leads to Explore, drawn " +
  "dashed since it can be skipped, and also straight to Write. Build the feature leads up to Accept, where all three " +
  "exits end. Dashed arrows show rework inside the same piece of work: back to Write when a check fails and when " +
  "changes are asked for in Review, and back down to Build the feature when the product owner asks for changes at Accept. " +
  `Beside Release, a dashed box marked By hand: ${BY_HAND.join(" ")}.`;
