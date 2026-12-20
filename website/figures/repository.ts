// From one person to a team: what carries over. On the left, two boxes, One person (a designer directing Claude Code,
// with a planning chat) and A team (designers and engineers, each with their own AI tools), each with an arrow into one
// box on the right, the repository, with four rows: Specifications, Checks, Instructions and Decisions, each with what
// it holds. The conversations aren't drawn: they stay with whoever had them (the caption says so). Small and wide, so
// it shows at about the scale of the other drawings; drawn with roles.ts's helpers in the article format's figure
// classes (format/article.ts), so it takes any site's theme.

import { lines, marker, text } from "./roles";

/** The two ways of working, as drawn: a title and its lines. */
export const WAYS = [
  { name: "One person", note: ["a designer directing Claude Code,", "with a planning chat"] },
  { name: "A team", note: ["designers and engineers, each", "with their own AI tools"] },
];

/** The repository's rows: what each holds. */
export const CARRIES = [
  { name: "Specifications", note: "what to build" },
  { name: "Checks", note: "what must stay true" },
  { name: "Instructions", note: "what an AI tool reads first" },
  { name: "Decisions", note: "what was decided, and why" },
];

export const REPOSITORY_TITLE = "The repository: what carries over";

const W = 900;
const WAY = { x: 16, y: 16, w: 284, h: 92, gap: 24 };
const REPO = { x: 400, y: 16, w: W - 416, head: 50, row: 38, nameX: 24, noteX: 190 };

/** The drawing. `id` keeps its arrowheads' ids apart when a page shows it more than once. */
export function repositorySvg(id: string): string {
  const arrow = `${id}-arrow`;
  const out: string[] = [];
  WAYS.forEach((w, i) => {
    const y = WAY.y + i * (WAY.h + WAY.gap);
    const mid = WAY.x + WAY.w / 2;
    const my = y + WAY.h / 2;
    out.push(`<rect class="panel" x="${WAY.x}" y="${y}" width="${WAY.w}" height="${WAY.h}" rx="8"/>`);
    out.push(text(mid, y + 30, w.name, { size: 16, weight: 600 }));
    out.push(lines(mid, y + 54, w.note, 18, { cls: "muted", size: 14 }));
    out.push(`<path class="line" d="M${WAY.x + WAY.w} ${my} L${REPO.x - 2} ${my}" marker-end="url(#${arrow})"/>`);
  });
  const h = REPO.head + CARRIES.length * REPO.row + 8;
  out.push(`<rect class="panel" x="${REPO.x}" y="${REPO.y}" width="${REPO.w}" height="${h}" rx="8"/><rect class="line" x="${REPO.x}" y="${REPO.y}" width="${REPO.w}" height="${h}" rx="8" stroke-width="2"/>`);
  out.push(text(REPO.x + REPO.w / 2, REPO.y + 32, REPOSITORY_TITLE, { size: 16, weight: 600 }));
  CARRIES.forEach((c, i) => {
    const top = REPO.y + REPO.head + i * REPO.row;
    out.push(`<path class="line" d="M${REPO.x + 12} ${top} L${REPO.x + REPO.w - 12} ${top}"/>`);
    out.push(text(REPO.x + REPO.nameX, top + 25, c.name, { size: 15, weight: 600, anchor: "start" }));
    out.push(text(REPO.x + REPO.noteX, top + 25, c.note, { cls: "muted", size: 15, anchor: "start" }));
  });
  const bottom = Math.max(REPO.y + h, WAY.y + 2 * WAY.h + WAY.gap) + 16;
  return `<svg viewBox="0 0 ${W} ${bottom}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

/** The drawing's width, the narrowest it's shown: on a phone its frame scrolls. */
export const REPOSITORY_WIDTH = W;

export const REPOSITORY_ALT =
  `On the left, two boxes: ${WAYS.map((w) => `${w.name}, ${w.note.join(" ")}`).join("; and ")}. An arrow from each leads ` +
  `into one box on the right, ${REPOSITORY_TITLE}, with four rows: ${CARRIES.map((c) => `${c.name}, ${c.note}`).join("; ")}.`;

/** The figure's caption. */
export const REPOSITORY_CAPTION = "Conversations stay with whoever had them; the repository is what everyone shares.";
