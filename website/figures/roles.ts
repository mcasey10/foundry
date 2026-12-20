// The drawings' shared vocabulary: how each role is marked, how Foundry is marked, and the text and shape helpers every
// drawing uses. Each has a hue of its own, a kind of box in the site's config, and a shape: Foundry (kind1) a tinted box,
// Design (kind2) and Engineering (kind3) a solid bar, the product team (kind4) an outlined bar. Every mark is also
// labeled, so a role never rests on its color alone. The accent color is Foundry's, so nothing else is drawn in it: a
// change traced through a drawing is in the text color (kind5). Drawn in the article format's figure classes
// (format/article.ts).

export type Role = "product" | "design" | "engineering";

/** Each owner's bar. The product team owns no part of the repository; its mark is an outline. */
const OWNER_BAR: Record<Exclude<Role, "product">, string> = { design: "line kind2-outline", engineering: "line kind3-outline" };

export const n = (v: number) => String(Math.round(v * 10) / 10);
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export interface TextOptions { cls?: string; size?: number; weight?: number; anchor?: "start" | "middle" | "end" }
export const text = (x: number, y: number, s: string, { cls = "ink", size = 13, weight, anchor = "middle" }: TextOptions = {}) =>
  `<text class="${cls}" x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" font-size="${size}"${weight ? ` font-weight="${weight}"` : ""}>${esc(s)}</text>`;
/** Lines of text, one under another, the first at y. */
export const lines = (x: number, y: number, rows: string[], step: number, o: TextOptions = {}) => rows.map((r, i) => text(x, y + i * step, r, o)).join("");

/** The lines and outlines of a traced change: the text color, and drawn heavier than the rest. */
export const TRACED = "line kind5-outline";

/** An arrowhead marker for a plain line, or a traced change's. */
export const marker = (id: string, traced = false) =>
  `<marker id="${id}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path class="${traced ? TRACED : "line"}" d="M1 1 L7 4 L1 7"/></marker>`;

/** A role's mark, a short bar: solid in its hue, or for the product team an outline in its hue. */
export function roleBar(role: Role, x: number, y: number, length: number, vertical = false): string {
  if (role === "product") {
    return vertical
      ? `<rect class="kind4-outline" x="${n(x - 3)}" y="${n(y)}" width="6" height="${n(length)}" rx="2" stroke-width="2"/>`
      : `<rect class="kind4-outline" x="${n(x)}" y="${n(y - 4)}" width="${n(length)}" height="8" rx="2" stroke-width="2"/>`;
  }
  const d = vertical ? `M${n(x)} ${n(y)} L${n(x)} ${n(y + length)}` : `M${n(x)} ${n(y)} L${n(x + length)} ${n(y)}`;
  return `<path class="${OWNER_BAR[role]}" stroke-width="6" d="${d}"/>`;
}

/** Foundry's mark, a short tinted bar. */
export function foundryBar(x: number, y: number, length: number, vertical = false): string {
  const [w, h, rx, ry] = vertical ? [8, length, x - 4, y] : [length, 8, x, y - 4];
  return `<rect class="kind1-fill" x="${n(rx)}" y="${n(ry)}" width="${n(w)}" height="${n(h)}" rx="2" fill-opacity="0.12"/><rect class="kind1-outline" x="${n(rx)}" y="${n(ry)}" width="${n(w)}" height="${n(h)}" rx="2" stroke-width="2"/>`;
}

/** A box tinted as Foundry is drawn: a light tint of its hue under an outline in it. */
export function foundryBox(x: number, y: number, w: number, h: number, rx = 10): string {
  return `<rect class="kind1-fill" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill-opacity="0.1"/><rect class="kind1-outline" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" stroke-width="2"/>`;
}

/**
 * What a trace leaves out: its shapes and lines faded, and its text set in the muted color at full strength, so the
 * text still meets contrast (faded text wouldn't).
 */
export function faded(s: string, opacity = 0.35): string {
  const texts = s.match(/<text\b[^>]*>[^<]*<\/text>/g) ?? [];
  const shapes = s.replace(/<text\b[^>]*>[^<]*<\/text>/g, "");
  return `${shapes ? `<g opacity="${opacity}">${shapes}</g>` : ""}${texts.map((t) => t.replace(/class="[^"]*"/, 'class="muted"').replace(/ font-weight="\d+"/, "")).join("")}`;
}
