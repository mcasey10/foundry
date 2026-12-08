// The guidance column in four cards (`figma.guidanceColumn: "cards"`, pre.11), in place of the header card: the
// frames "Card/Description", "Card/Definition", "Card/Usage guidance" and "Card/In code" in the column
// "Guidance/<name>", each drawn only when it has something in it, their lines from plan.ts guidanceCards (the
// documentation registry's fields, the definitions table and what the build read). Updated in place: each card and text
// is matched by name, stale ones removed. A block's text is written first, then its width, then its bullet lines (Figma
// resets list options when the characters change, as a probe in real Figma showed), so a rebuild converges. The cards' fill is the role
// `card`, else `panel`.

import type { ComponentsContent } from "../../../format/figma";
import { targetLabel } from "../../../format/docs";
import { Kit, pageOf } from "../../core/helpers";
import { ensureFrame, ensureText, prune } from "../../core/ensure";
import { roleVar, roleStyle } from "../../core/roles";
import { setup } from "../../core/setup";
import { categoryOf, guidanceCards, insideWidth, type CardBlock, type GuidanceCard } from "../../core/plan";
import { noteProblem } from "../../core/problems";

/** A card's width, as the header card's. */
export const CARD_WIDTH = 720;

/** The cards' fill: the role `card`, else `panel` (pre.10's look). */
const cardFill = (kit: Kit) => roleVar(kit, setup().roles?.card ? "card" : "panel");

/** Writes a block's bullets after its characters: every line plain, then the bulleted ones. */
function writeBullets(t: TextNode, bullets: boolean) {
  const end = t.characters.length;
  if (!end) return;
  t.setRangeListOptions(0, end, { type: bullets ? "UNORDERED" : "NONE" });
}

/** One block of a card: its label (if any) and its text, matched by layer name. */
async function drawBlock(kit: Kit, card: FrameNode, block: CardBlock, keep: SceneNode[]) {
  if (block.label) {
    const label = await ensureText(kit, card, `${block.layer} label`, block.label, roleStyle("textBodyStrong"), roleVar(kit, "text"), keep.length);
    if (label.layoutSizingHorizontal !== "FILL") label.layoutSizingHorizontal = "FILL";
    keep.push(label);
  }
  const t = await ensureText(kit, card, block.layer, block.lines.join("\n"), roleStyle("textBody"), roleVar(kit, block.url ? "accent" : "text"), keep.length);
  if (t.layoutSizingHorizontal !== "FILL") t.layoutSizingHorizontal = "FILL";
  writeBullets(t, block.bullets);
  if (block.url) {
    if (t.textDecoration !== "UNDERLINE") t.textDecoration = "UNDERLINE";
    if (JSON.stringify(t.hyperlink) !== JSON.stringify({ type: "URL", value: block.url })) t.hyperlink = { type: "URL", value: block.url };
  }
  keep.push(t);
}

/** Draws a component's cards into its guidance column (in place); returns what was drawn. */
export async function drawCards(kit: Kit, content: ComponentsContent, column: FrameNode, name: string, comp: ComponentNode | ComponentSetNode | undefined, builtFrom: string[]): Promise<GuidanceCard[]> {
  const words = content.cards;
  if (!words) throw new Error('The Components page\'s words have no card labels (components.cards): figma.guidanceColumn "cards" draws with them');
  const { docs, definitions, figma: config } = setup();
  const entry = docs.docFor(name);
  if (!entry) {
    prune(column, []);
    return [];
  }
  const def = definitions.components[name];
  const { cards, problems } = guidanceCards(
    {
      name,
      category: categoryOf(name, config.componentPages?.categories) ?? (comp ? pageOf(comp)?.name : undefined) ?? pageOf(column)?.name ?? "",
      builtFrom,
      variants: def?.variants ?? {},
      properties: def?.properties ?? [],
      doc: entry,
      related: entry.related.map(targetLabel),
      storybook: "url" in entry.docs ? entry.docs.url : undefined,
      statuses: content.statuses,
    },
    words
  );
  for (const p of problems) noteProblem(p);
  const frames: SceneNode[] = [];
  for (const [i, card] of cards.entries()) {
    const f = ensureFrame(column, card.layer, {
      gap: roleVar(kit, "spaceXs"),
      padding: roleVar(kit, "spaceLg"),
      width: CARD_WIDTH,
      fill: cardFill(kit),
      stroke: roleVar(kit, "border"),
      radius: roleVar(kit, "radiusMd"),
    }, i);
    const keep: SceneNode[] = [await ensureText(kit, f, "Title", card.title, roleStyle("textHeading"), roleVar(kit, "text"), 0)];
    for (const block of card.blocks) await drawBlock(kit, f, block, keep);
    prune(f, keep);
    frames.push(f);
  }
  prune(column, frames);
  return cards;
}

/** The cards as drawn in a guidance column, for the cards check: each card's name, and each text's characters, bullets and width. */
export function drawnCards(column: FrameNode) {
  const cards = column.children.filter((c): c is FrameNode => c.type === "FRAME" && c.name.startsWith("Card/"));
  const texts: { card: string; layer: string; characters: string; bullets: boolean[]; width: number }[] = [];
  for (const card of cards) texts.push(...
    (card.children.filter((c) => c.type === "TEXT" && c.name !== "Title" && !c.name.endsWith(" label")) as TextNode[]).map((t) => {
      const lines = t.characters.split("\n");
      let at = 0;
      const bullets = lines.map((l) => {
        const o = t.getRangeListOptions(at, Math.max(at + l.length, at + 1));
        at += l.length + 1;
        return o !== figma.mixed && o.type === "UNORDERED";
      });
      return { card: card.name, layer: t.name, characters: t.characters, bullets, width: t.width };
    })
  );
  // The card's border counts in its layout (strokesIncludedInLayout), so the inside leaves it out too.
  const c = cards[0];
  const inner = c
    ? insideWidth({ width: c.width, paddingLeft: c.paddingLeft, paddingRight: c.paddingRight, strokeWeight: c.strokes.length && typeof c.strokeWeight === "number" ? c.strokeWeight : 0, strokesIncludedInLayout: c.strokesIncludedInLayout })
    : CARD_WIDTH;
  return { cards: cards.map((c) => c.name), texts, inner };
}
