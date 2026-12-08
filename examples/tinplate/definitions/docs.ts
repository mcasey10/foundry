// Tinplate's component documentation.

import { STORYBOOK_URL } from "./addresses";

type Target = { page: "Guidelines"; section: string } | { page: "Patterns"; pattern: string } | { url: string; label?: string };

/** What the Figma library's annotation block shows for a component (Foundry's ComponentAnnotations, by shape). */
interface Annotations {
  status: string;
  summary: string;
  example: string;
  markers: { path: string[]; note: string }[];
  sideMarkers?: { path: string[]; note: string }[];
  settings: { property: string; note: string }[];
  pair: { do: { example: string; note: string }; dont: { example: string; note: string } };
  accessibility: string[];
  wording: string[];
}

interface Doc {
  description: string;
  details: string;
  use: string;
  dont: string;
  related: Target[];
  annotations?: Annotations;
  /** The Definition card's words (Foundry's DocDefinition, by shape). Badge has none: its card falls back to `details`. */
  definition?: {
    variantNotes?: Record<string, Record<string, string>>;
    propertyNotes?: Record<string, string>;
    variantFoot?: string;
    parts?: string[];
    behavior?: string[];
    layout?: string[];
  };
  /** The In code card's lines. */
  code?: string[];
}

export const COMPONENT_DOCS: Record<string, Doc> = {
  Button: {
    description: "Starts an action.",
    details: "Primary for the one action that moves the task on; secondary for the rest.",
    use: "the user starts an action",
    dont: "the user goes to another page (use a link)",
    related: [{ page: "Guidelines", section: "Labels" }, { page: "Patterns", pattern: "Confirm a change" }],
    annotations: {
      status: "Stable",
      summary: "Starts an action. Primary for the one action that moves the task on; secondary for the rest.",
      example: "Primary, focus",
      markers: [
        { path: [], note: "The whole button is the target, so the area people can press is the area they see." },
        { path: ["Label"], note: "Lead with a verb, so people know what happens before they press." },
        { path: ["Focus ring"], note: "Drawn outside the button, so showing focus never moves the layout." },
      ],
      sideMarkers: [{ path: ["Label"], note: "The label sets the button's height with its padding, so buttons in a row line up." }],
      settings: [
        { property: "Kind", note: "Primary once per view, for the action that moves the task on; secondary for the rest." },
        { property: "State", note: "Hover, pressed and focus come from the code; set disabled only when the action can't run." },
      ],
      pair: {
        do: { example: "Primary", note: "One primary action in a view, worded as a verb." },
        dont: { example: "Primary, disabled", note: "Don't leave the primary action disabled without saying what enables it." },
      },
      accessibility: ["Focus is always visible, and never shown by color alone: the ring is a second outline."],
      wording: ["A verb first, in sentence case: Save, Send, Delete draft."],
    },
    definition: {
      variantNotes: {
        Kind: { primary: "the one action that moves the task on", secondary: "every other action" },
        State: { disabled: "only when the action can't run" },
      },
      parts: ["A label", "A focus ring, outside the button"],
      behavior: ["Hover, pressed and focus come from the code"],
    },
    code: ["Import Button from tinplate-react", "Pass kind; leave hover and focus to the browser"],
  },
  Badge: {
    description: "Marks an item as good or bad.",
    details: "A short word on a fill; the word carries the meaning, the fill repeats it.",
    use: "an item's condition needs to stand out in a list",
    dont: "the condition needs an explanation (use a sentence)",
    related: [{ page: "Guidelines", section: "Labels" }],
  },
};

const storyId = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const storybookDocsId = (name: string) => `components-${storyId(name)}--docs`;
export const storybookDocsUrl = (name: string) => `${STORYBOOK_URL}?path=/docs/${storybookDocsId(name)}`;

export const docFor = (name: string) => {
  const doc = COMPONENT_DOCS[name];
  return doc && { ...doc, docs: { url: storybookDocsUrl(name), label: "Storybook" } };
};

// Where documentation links point, and the Storybook they point into. check:docs reads foundry.config.json first
// (docsTarget, docsUrl), these only where the config says nothing, and checks that DOCS_TARGET agrees with docsTarget.
export { STORYBOOK_URL };
export const DOCS_TARGET = "storybook";
