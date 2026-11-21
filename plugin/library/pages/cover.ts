// The Cover page: one frame with the design system's name and tagline (`designSystem`) and its version on the left, the
// design system's montage on the right (a hook), and a credit at the bottom left, pinned to the modes the words name.
// It is set as the file's thumbnail, so it's what people see first. Sizes and the credit come from the design system's
// words (format/figma.ts CoverContent); colors and spacing are the config's roles. Cover type is larger than any text
// style, so each line sets its own size in the text styles' font family. Documentation only, so it is redrawn on every
// build at the same place.

import type { CoverContent, CoverType } from "../../../format/figma";
import { Kit, frame, bindFill, pluginKey } from "../../core/helpers";
import { warn } from "../../core/log";
import { roleVar } from "../../core/roles";
import { typography } from "../../core/tokens";
import { docPage, docPageDone, docFacts, words, shownUrl } from "../docPage";

/** The design system's own drawing on the cover. */
export interface CoverHooks {
  /** Draws the montage into the cover's root frame, after the name block and before the credit. */
  montage?: (kit: Kit, root: FrameNode) => Promise<void>;
}

/** Large cover text: the text styles' font family at the line's size, its color bound to a variable. */
async function coverText(kit: Kit, chars: string, type: CoverType, color: Variable): Promise<TextNode> {
  const family = typography()?.fontFamily;
  if (!family) throw new Error("The cover needs tokens.typography: its type is set in the text styles' font family");
  const t = figma.createText();
  t.setPluginData(pluginKey(), "generated");
  const fontName = { family, style: type.style };
  await figma.loadFontAsync(fontName);
  t.fontName = fontName;
  t.fontSize = type.size;
  t.lineHeight = { unit: "PERCENT", value: 110 };
  t.letterSpacing = { unit: "PERCENT", value: type.letterSpacing ?? 0 };
  t.characters = chars;
  t.name = chars;
  bindFill(t, color);
  return t;
}

/** Draws the Cover page (its frame is `content.title`), sets it as the file's thumbnail and returns its root frame. */
export async function buildCover(kit: Kit, page: PageNode, content: CoverContent, hooks: CoverHooks = {}): Promise<FrameNode> {
  const facts = docFacts();
  const doc = docPage(kit, page, content.title, {
    layout: {
      direction: "HORIZONTAL",
      align: "CENTER",
      justify: "SPACE_BETWEEN",
      padding: { x: content.padding },
      width: content.width,
      height: content.height,
      fill: roleVar(kit, "surface"),
      clip: true,
    },
    pinModes: content.pinModes,
  });
  const root = doc.root;

  // Left: the eyebrow, name, tagline, version and link.
  const title = frame("Title", { gap: roleVar(kit, "space2xl"), width: content.titleWidth });
  root.appendChild(title);
  if (content.eyebrow) title.appendChild(await coverText(kit, content.eyebrow.text, content.eyebrow, roleVar(kit, "accent")));
  // A wrapper keeps the name's nudge out of the auto layout.
  const name = await coverText(kit, facts.name, content.name, roleVar(kit, "text"));
  const nameBox = frame("Name", { width: content.titleWidth, height: name.height });
  title.appendChild(nameBox);
  nameBox.appendChild(name);
  name.layoutPositioning = "ABSOLUTE";
  name.x = -(content.name.nudge ?? 0);
  name.y = 0;
  if (content.tagline && facts.tagline) {
    const after = content.tagline.breakAfter;
    const chars = after ? facts.tagline.replace(` ${after} `, ` ${after}\n`) : facts.tagline;
    title.appendChild(await coverText(kit, chars, content.tagline, roleVar(kit, "textMuted")));
  }
  if (content.version) {
    const version = frame("Version", {
      direction: "HORIZONTAL",
      padding: { x: roleVar(kit, "space2xl"), y: roleVar(kit, "spaceLg") },
      stroke: roleVar(kit, "borderStrong"),
      radius: roleVar(kit, "radiusPill"),
    });
    title.appendChild(version);
    version.appendChild(await coverText(kit, words(content.version.text, facts), content.version, roleVar(kit, "text")));
  }
  if (content.link) {
    const address = await coverText(kit, content.link.label ?? shownUrl(content.link.url), content.link, roleVar(kit, "textMuted"));
    address.textDecoration = "UNDERLINE";
    address.hyperlink = { type: "URL", value: content.link.url };
    title.appendChild(address);
  }

  // Right: the design system's montage.
  if (hooks.montage) await hooks.montage(kit, root);

  // The credit, bottom left, outside the auto layout so it doesn't move the title.
  if (content.credit) {
    const credit = await coverText(kit, content.credit.text, content.credit, roleVar(kit, "textMuted"));
    root.appendChild(credit);
    credit.layoutPositioning = "ABSOLUTE";
    credit.x = content.padding;
    credit.y = content.height - content.padding + (content.credit.offset ?? 0);
  }

  // The cover is the file's thumbnail. It's redrawn on every build (a new node), so it's set again each time.
  try {
    await figma.setFileThumbnailNodeAsync(root);
  } catch (e) {
    warn(`Couldn't set the cover as the file thumbnail: ${(e as Error).message}`);
  }

  docPageDone(content.title, doc);
  return root;
}
