// The documentation format: each component's guidance and where its documentation points, and the helpers that read
// it. Section and pattern names are the design system's own: Sterling narrows them to unions in
// definitions/docRegistry.ts (the type parameters); without them they are any string.

export type DocTarget<Section extends string = string, Pattern extends string = string> =
  | { page: "Guidelines"; section: Section }
  | { page: "Guidelines"; component: string }
  | { page: "Patterns"; pattern: Pattern }
  | { url: string; label?: string };

export interface ComponentDoc<Section extends string = string, Pattern extends string = string> {
  description: string;
  details: string;
  use: string;
  dont: string;
  related: DocTarget<Section, Pattern>[];
  docs?: DocTarget<Section, Pattern>;
  /**
   * Variants shown side by side in the component's entry under Guidelines › Component usage (variant
   * property → value). Default: the component's default variant alone.
   */
  preview?: Record<string, string>[];
  /**
   * The component's annotations, drawn as its annotation block under `figma.componentPages.layout: "annotated"`.
   * Optional; documentation only, never exported to the AI files.
   */
  annotations?: ComponentAnnotations;
  /**
   * The Definition card's words (`figma.guidanceColumn: "cards"`): a note per variant value and per property, a line
   * under the variants, and the parts, behavior and layout as bullet lines. Optional: without it the card lists the
   * variants and properties from the definitions table, then `details` word for word. Documentation only.
   */
  definition?: DocDefinition;
  /** The In code card's bullet lines (`figma.guidanceColumn: "cards"`). Optional; documentation only. */
  code?: string[];
}

/** A component's Definition card (ComponentDoc's `definition`); checked by plugin/core/plan.ts definitionProblems. */
export interface DocDefinition {
  /** By variant property, then by value: a note shown after the value. A value without a note is shown alone. */
  variantNotes?: Record<string, Record<string, string>>;
  /** By property name (not variant properties): a note shown after the name. A property without one is named alone. */
  propertyNotes?: Record<string, string>;
  /** A line under the variants. */
  variantFoot?: string;
  parts?: string[];
  behavior?: string[];
  layout?: string[];
}

/**
 * A component's annotations: a status, a short summary, numbered markers on a named example, key settings, a do /
 * don't pair, and accessibility and wording lines. Each note is one line of at most 120 characters that leads with why
 * or when. Checked without Figma by check:docs and the plugin's tests (plugin/core/plan.ts annotationProblems), and in
 * Figma by the library checks (every marker path reaches a visible layer of the example; every example exists).
 */
export interface ComponentAnnotations {
  /** One of the design system's status words (its Figma words' components.statuses). */
  status: string;
  /** One or two sentences; on the page it stands in for `details`. */
  summary: string;
  /** The example (an instance's name in the component's examples row) the markers sit on. */
  example: string;
  /** 3 to 6; `path` is layer names from the example instance's root ("Name#2" is the second of that name; [] the root). */
  markers: { path: string[]; note: string }[];
  /**
   * 0 to 6 markers down the example's left side, each at its layer's vertical center, numbered after `markers`; their
   * notes follow the top markers' in the same list. Optional: without it, the block draws as before. A side marker's
   * path is never empty (the root is the top markers' to point at).
   */
  sideMarkers?: { path: string[]; note: string }[];
  /** 2 to 3; each names a variant property or a property of the component's definition. */
  settings: { property: string; note: string }[];
  /** Two examples by name: what to do, and a deliberate misuse. */
  pair: { do: { example: string; note: string }; dont: { example: string; note: string } };
  /** 1 to 3 lines. */
  accessibility: string[];
  /** 1 to 3 lines. */
  wording: string[];
  /** Where the header card's guidance link points. Default: the entry's `docs` target. */
  guideline?: DocTarget;
}

/** A component's documentation with its link target resolved. */
export type ResolvedDoc<Section extends string = string, Pattern extends string = string> = ComponentDoc<Section, Pattern> & {
  docs: DocTarget<Section, Pattern>;
};

/** The documentation shared by every icon; its description names the icon. */
export type IconDoc<Section extends string = string, Pattern extends string = string> = Omit<ResolvedDoc<Section, Pattern>, "description"> & {
  description: (name: string) => string;
};

/** A Storybook title as it appears in a story id: lowercase, with every run of other characters as one hyphen. */
const storyId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Where a design system's components have their Storybook Docs pages (from `storybookDocs`). */
export interface StorybookDocs {
  /** The id of a component's Docs page, e.g. "Badge" under the title "Components/" → "components-badge--docs". */
  storybookDocsId(name: string): string;
  /** The address of a component's Docs page in the Storybook published at `storybook`. */
  storybookDocsUrlAt(storybook: string, name: string): string;
}

/**
 * Docs page ids and addresses for a design system's components, from its code target's Storybook settings
 * (`targets.<target>.storybook`): each component's page is titled `docsTitle` followed by its name. With `iconDocs`
 * (the name whose page documents the icons), every name in the same folder shares that one page, titled by the
 * folder: "Icon/star" puts every "Icon/…" name on the "<docsTitle>Icon" page. `check:docs` fails if a published
 * component has no such page.
 */
export function storybookDocs(docsTitle: string, iconDocs?: string): StorybookDocs {
  const slash = iconDocs ? iconDocs.lastIndexOf("/") : -1;
  const iconFolder = slash > 0 ? iconDocs!.slice(0, slash + 1) : undefined;
  const title = (name: string) => docsTitle + (iconFolder && name.startsWith(iconFolder) ? iconFolder.slice(0, -1) : name);
  const storybookDocsId = (name: string) => `${storyId(title(name))}--docs`;
  return { storybookDocsId, storybookDocsUrlAt: (storybook, name) => `${storybook}?path=/docs/${storybookDocsId(name)}` };
}

/** True if a component is published (names starting with "_" or "." are hidden from publishing). */
export const isPublished = (name: string) => !name.startsWith("_") && !name.startsWith(".");

/** Human-readable name of a documentation target, e.g. "Guidelines › Data display". */
export function targetLabel(t: DocTarget): string {
  if ("url" in t) return t.label ?? t.url;
  if (t.page === "Patterns") return `Patterns › ${t.pattern}`;
  return "component" in t ? `Guidelines › Component usage › ${t.component}` : `Guidelines › ${t.section}`;
}

/** The name of the frame a Guidelines or Patterns target points to. */
export function targetFrameName(t: Exclude<DocTarget, { url: string }>): string {
  if (t.page === "Patterns") return `Pattern/${t.pattern}`;
  return "component" in t ? `Component/${t.component}` : `Guideline/${t.section}`;
}

/** True if a description is exactly one sentence: one ending punctuation mark, at the end. */
export function isOneSentence(text: string): boolean {
  const t = text.trim();
  const ends = t.match(/[.!?](?=\s|$)/g) ?? [];
  return t.length > 0 && ends.length === 1 && /[.!?]$/.test(t);
}
