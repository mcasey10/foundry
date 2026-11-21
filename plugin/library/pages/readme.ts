// The Read me page, from the design system's words (format/figma.ts ReadmeContent): the design system's name with a
// line under it and the intro, then titled panels of links, definition rows, numbered steps or paragraphs with linked
// parts, and a footer. Drawn with the documentation blocks (plugin/core/docBlocks.ts) and the config's roles.
// Documentation only, so it is redrawn on every build at the same place.

import type { ReadmeContent, ReadmeLink, ReadmeSection } from "../../../format/figma";
import { Kit, frame, text } from "../../core/helpers";
import { para, docSection, definitions, steps, link, linkPart } from "../../core/docBlocks";
import { roleVar, roleStyle } from "../../core/roles";
import { docPage, docPageDone, pageHeader, pageFooter, docFacts, words, shownUrl } from "../docPage";

/** A row of a links section: the term on the left; the link and its note on the right. */
async function linkRow(kit: Kit, parent: FrameNode, row: ReadmeLink) {
  const r = frame(`Row/${row.term}`, { direction: "HORIZONTAL", gap: roleVar(kit, "spaceXl") });
  parent.appendChild(r);
  r.layoutSizingHorizontal = "FILL";
  const label = frame("Term", { width: 200 });
  r.appendChild(label);
  label.appendChild(await text(kit, row.term, roleStyle("textBodyStrong")));
  const body = frame("Description", { gap: roleVar(kit, "spaceXs") });
  r.appendChild(body);
  body.layoutGrow = 1;
  await link(kit, body, row.label ?? shownUrl(row.url), row.url);
  await para(kit, body, row.note);
}

async function readmeSection(kit: Kit, root: FrameNode, s: ReadmeSection) {
  const panel = await docSection(kit, root, s.title);
  if (s.kind === "links") {
    for (const row of s.rows) await linkRow(kit, panel, row);
  } else if (s.kind === "definitions") {
    await definitions(kit, panel, s.rows);
  } else if (s.kind === "steps") {
    await steps(kit, panel, s.items);
  } else {
    const t = await para(kit, panel, s.text, roleStyle("textBody"), roleVar(kit, "text"));
    for (const l of s.links ?? []) await linkPart(kit, t, l.part, l.url);
  }
}

/** Draws the Read me page (its frame is `content.title`) and returns its root frame. */
export async function buildReadme(kit: Kit, page: PageNode, content: ReadmeContent): Promise<FrameNode> {
  const facts = docFacts();
  const doc = docPage(kit, page, content.title, { gap: "space2xl", width: content.width });
  const subtitle = content.subtitle === undefined ? undefined : words(content.subtitle, facts);
  await pageHeader(kit, doc.root, facts.name, words(content.intro, facts), subtitle);
  for (const s of content.sections) await readmeSection(kit, doc.root, s);
  if (content.footer !== undefined) await pageFooter(kit, doc.root, content.footer);
  docPageDone(content.title, doc);
  return doc.root;
}
