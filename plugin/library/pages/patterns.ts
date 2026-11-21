// The Patterns page's scaffold: the page frame and header, then one frame per pattern: its name, summary, when to use
// it and when not (the guidelines format's PatternDoc), a composition the design system builds (a hook) beside the
// pattern's numbered notes. Numbered markers above regions of the composition carry the step labels, so marker n
// matches note n. Each pattern is a frame "Pattern/<name>": documentation links point at it (docLinks.ts). Words come
// from format/figma.ts PatternsContent; tokens and text styles are the config's roles. Documentation only, so it is
// redrawn on every build at the same place.

import type { PatternsContent } from "../../../format/figma";
import type { PatternDoc } from "../../../format/guidelines";
import { Kit, frame, text } from "../../core/helpers";
import { para, definitions, steps } from "../../core/docBlocks";
import { roleVar, roleStyle } from "../../core/roles";
import { docPage, docPageDone, pageHeader, pageFooter } from "../docPage";

/** A pattern being drawn: its words, its frame, the composition's frame, and the frame its notes go in. */
export interface Pattern {
  doc: PatternDoc;
  frame: FrameNode;
  canvas: FrameNode;
  notes: FrameNode;
}

/** What a pattern's hook draws with. */
export interface PatternsScaffold {
  /** The label of the pattern's step n (numbered from 1). */
  stepLabel(p: Pattern, n: number): string;
  /** A numbered marker "n · <label>" (textCaption, accent) appended to `parent`, above a region of the composition. */
  marker(p: Pattern, parent: FrameNode, n: number): Promise<void>;
}

/** One pattern: its words, and the hook that builds its composition into `p.canvas`. Its notes follow from the words. */
export interface PatternHook {
  doc: PatternDoc;
  draw(p: Pattern, scaffold: PatternsScaffold): Promise<void>;
}

/** The widest a pattern's notes grow beside a narrow composition, so lines stay readable. */
const NOTES_WIDTH = 480;

async function patternFrame(kit: Kit, root: FrameNode, content: PatternsContent, doc: PatternDoc): Promise<Pattern> {
  const p = frame(`Pattern/${doc.name}`, {
    gap: roleVar(kit, "spaceXl"),
    padding: roleVar(kit, "space2xl"),
    fill: roleVar(kit, "panel"),
    stroke: roleVar(kit, "border"),
    radius: roleVar(kit, "radiusMd"),
  });
  root.appendChild(p);
  p.layoutSizingHorizontal = "FILL";
  p.appendChild(await text(kit, doc.name, roleStyle("textTitle")));
  await para(kit, p, doc.summary);
  await definitions(kit, p, [[content.use, doc.use], [content.dont, doc.dont]], 140);
  const body = frame("Body", { direction: "HORIZONTAL", gap: roleVar(kit, "space3xl") });
  p.appendChild(body);
  body.layoutSizingHorizontal = "FILL";
  const canvas = frame("Composition", {
    gap: roleVar(kit, "spaceLg"),
    padding: roleVar(kit, "spaceXl"),
    fill: roleVar(kit, "surface"),
    radius: roleVar(kit, "radiusSm"),
  });
  body.appendChild(canvas);
  // The notes fill whatever width the composition leaves (so they never run past the panel), up to the notes width.
  const notes = frame("Notes", { gap: roleVar(kit, "spaceMd") });
  body.appendChild(notes);
  notes.layoutGrow = 1;
  notes.maxWidth = content.notesWidth ?? NOTES_WIDTH;
  return { doc, frame: p, canvas, notes };
}

function stepLabel(p: Pattern, n: number): string {
  const step = p.doc.steps[n - 1];
  if (!step) throw new Error(`The guidelines have no step ${n} for the pattern "${p.doc.name}"`);
  return step[0];
}

/** Draws the Patterns page (its frame is `content.title`) with the patterns in order, and returns its root frame. */
export async function buildPatterns(kit: Kit, page: PageNode, content: PatternsContent, patterns: PatternHook[]): Promise<FrameNode> {
  const doc = docPage(kit, page, content.title, { gap: "space2xl", width: content.width });
  await pageHeader(kit, doc.root, content.title, content.intro);
  const scaffold: PatternsScaffold = {
    stepLabel,
    marker: async (p, parent, n) => {
      parent.appendChild(await text(kit, `${n} · ${stepLabel(p, n)}`, roleStyle("textCaption"), roleVar(kit, "accent")));
    },
  };
  for (const hook of patterns) {
    const p = await patternFrame(kit, doc.root, content, hook.doc);
    await hook.draw(p, scaffold);
    await steps(kit, p.notes, p.doc.steps.map(([, note]) => note));
  }
  if (content.footer !== undefined) await pageFooter(kit, doc.root, content.footer);
  docPageDone(content.title, doc);
  return doc.root;
}
