// Tinplate's component documentation.

import { STORYBOOK_URL } from "./addresses";

type Target = { page: "Guidelines"; section: string } | { page: "Patterns"; pattern: string } | { url: string; label?: string };

interface Doc {
  description: string;
  details: string;
  use: string;
  dont: string;
  related: Target[];
}

export const COMPONENT_DOCS: Record<string, Doc> = {
  Button: {
    description: "Starts an action.",
    details: "Primary for the one action that moves the task on; secondary for the rest.",
    use: "the user starts an action",
    dont: "the user goes to another page (use a link)",
    related: [{ page: "Guidelines", section: "Labels" }, { page: "Patterns", pattern: "Confirm a change" }],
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
