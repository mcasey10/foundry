// The family: Foundry, the three design systems built with it, and the sample products built with them, top down. Foundry
// above; the design systems below it, each with an arrow from Foundry; under two of them the product built with each, and
// under the test system a line saying it has none. Each box but Foundry's is a card: one link, the whole card its target,
// with its title, one line, and a small screenshot for visual interest rather than detail. On a phone the whole drawing
// shrinks to the screen, so the family is seen at once. Drawn with roles.ts's helpers, in the article format's figure
// classes (format/article.ts); the screenshots are the same in every color mode.

import type { FigureLink } from "../../format/article";
import { COPPER_SITE_URL, POOL_LOANS_URL, STERLING_SITE_URL, TINPLATE_URL, VANTAGE_URL } from "../addresses";
import { esc, foundryBox, marker, n, text } from "./roles";

/** A card: its words, its picture in images/ and what that shows, its link, and its place: a design system, or under one
 * (the same column) the product built with it. */
interface Card { id: string; title: string; note: string; file: string; shows: string; target: string; label: string; column: 0 | 1 | 2; row: 0 | 1 }
const SYSTEMS: Card[] = [
  { id: "system-1", title: "Sterling", note: "a design system, in React", file: "sterling-site.jpg", shows: "Sterling's website", target: STERLING_SITE_URL, label: "Sterling's website", column: 0, row: 0 },
  { id: "system-2", title: "Copper", note: "a design system, in Angular", file: "copper-site.jpg", shows: "Copper's website", target: COPPER_SITE_URL, label: "Copper's website", column: 1, row: 0 },
  { id: "system-3", title: "Tinplate", note: "a test system, in React", file: "tinplate-site.jpg", shows: "Tinplate's token page", target: TINPLATE_URL, label: "Tinplate, in Foundry's repository", column: 2, row: 0 },
];
const PRODUCTS: Card[] = [
  { id: "product-1", title: "Pool loans", note: "a screen built with Sterling", file: "pool-loans.jpg", shows: "the Pool loans screen", target: POOL_LOANS_URL, label: "Pool loans, the live example", column: 0, row: 1 },
  { id: "product-2", title: "Vantage", note: "an app built with Copper", file: "vantage.jpg", shows: "Vantage's sale screen", target: VANTAGE_URL, label: "Vantage, the live example", column: 1, row: 1 },
];
const CARDS = [...SYSTEMS, ...PRODUCTS];

/** Where the pictures are, from the home page: a drawing is written inline, so its addresses are the page's. */
const IMAGES = "images/";
const W = 860;
const FOUNDRY = { x: 310, y: 16, w: 240, h: 68 };
/** A card: its title and line at the top, its screenshot (8:5, as the pictures are) under them. */
const BOX = { w: 220, h: 196, pad: 14, pictureTop: 62 };
const PIC = { w: BOX.w - 2 * BOX.pad, h: ((BOX.w - 2 * BOX.pad) * 5) / 8 };
const TOP = [154, 154 + BOX.h + 56] as const;
const left = (column: number) => 30 + column * 290;
const mid = (column: number) => left(column) + BOX.w / 2;

const boxId = (id: string, card: Card) => `${id}-${card.id}`;

/** The drawing. `id` keeps its ids apart when a page shows it more than once. */
export function familySvg(id: string): string {
  const arrow = `${id}-arrow`;
  const out: string[] = [];
  const a = (d: string) => out.push(`<path class="line" d="${d}" marker-end="url(#${arrow})"/>`);
  // Foundry, and an arrow to each design system built with it.
  const fx = FOUNDRY.x + FOUNDRY.w / 2;
  out.push(foundryBox(FOUNDRY.x, FOUNDRY.y, FOUNDRY.w, FOUNDRY.h));
  out.push(text(fx, FOUNDRY.y + 31, "Foundry", { size: 20, weight: 600 }));
  out.push(text(fx, FOUNDRY.y + 52, "the framework", { cls: "muted", size: 13 }));
  const busY = FOUNDRY.y + FOUNDRY.h + 30;
  out.push(`<path class="line" d="M${fx} ${FOUNDRY.y + FOUNDRY.h} L${fx} ${busY}"/>`);
  out.push(`<path class="line" d="M${mid(0)} ${busY} L${mid(2)} ${busY}"/>`);
  out.push(text(mid(0) + 8, busY - 9, "built with Foundry", { cls: "muted", size: 13, anchor: "start" }));
  for (const { column } of SYSTEMS) a(`M${mid(column)} ${busY} L${mid(column)} ${TOP[0] - 2}`);
  for (const { column } of PRODUCTS) a(`M${mid(column)} ${TOP[0] + BOX.h} L${mid(column)} ${TOP[1] - 2}`);
  for (const c of CARDS) {
    const x = left(c.column);
    const y = TOP[c.row];
    out.push(`<rect id="${boxId(id, c)}" class="panel" x="${x}" y="${y}" width="${BOX.w}" height="${BOX.h}" rx="8"/>`);
    out.push(`<text id="${boxId(id, c)}-title" class="ink" x="${n(mid(c.column))}" y="${y + 28}" text-anchor="middle" font-size="18" font-weight="600">${esc(c.title)}</text>`);
    out.push(text(mid(c.column), y + 48, c.note, { cls: "muted", size: 13 }));
    const px = x + BOX.pad, py = y + BOX.pictureTop;
    out.push(`<image href="${esc(IMAGES + c.file)}" x="${n(px)}" y="${n(py)}" width="${n(PIC.w)}" height="${n(PIC.h)}"/>`);
    out.push(`<rect class="line" x="${n(px)}" y="${n(py)}" width="${n(PIC.w)}" height="${n(PIC.h)}"/>`);
  }
  out.push(text(mid(2), TOP[1] + 28, "No product:", { cls: "muted", size: 14 }));
  out.push(text(mid(2), TOP[1] + 47, "it proves the checks", { cls: "muted", size: 14 }));
  return `<svg viewBox="0 0 ${W} ${TOP[1] + BOX.h + 16}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    ${marker(arrow)}
  </defs>
  ${out.join("\n  ")}
</svg>`;
}

/** Each card's link. */
export const familyLinks = (id: string): FigureLink[] => CARDS.map((c) => ({ box: boxId(id, c), heading: `${boxId(id, c)}-title`, target: c.target, label: c.label }));

export const FAMILY_ALT =
  "Top down. At the top, Foundry, the framework, with lines marked built with Foundry to three design systems: " +
  `${SYSTEMS.map((c) => `${c.title} (${c.note})`).join(", ")}. An arrow ` +
  "leads from Sterling to Pool loans, a screen built with Sterling, and from Copper to Vantage, an app built with Copper. " +
  "Under Tinplate, no box: no product, it proves the checks. A small screenshot in each box but Foundry's illustrates it: " +
  `${CARDS.map((c) => c.shows).join(", ").replace(/, ([^,]*)$/, " and $1")}. Each of those boxes is a link.`;
