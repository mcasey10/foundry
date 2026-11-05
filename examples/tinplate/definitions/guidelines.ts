// Tinplate's guidance: one section and one pattern.

export const GUIDELINES = [
  {
    name: "Labels",
    summary: "Every control says what it does in words.",
    rules: [
      ["Verbs", "Start a button's label with a verb."],
      ["Tone", "A badge's text names its tone; the fill only repeats it."],
    ] as [string, string][],
    doDont: [{ title: "Name the action", do: "Save draft", dont: "OK" }],
  },
];

export const PATTERNS = [
  {
    name: "Confirm a change",
    summary: "A primary button that commits, beside a secondary one that backs out.",
    use: "a change can't be undone",
    dont: "the change is small and can be undone",
    steps: [
      ["Commit", "The primary button, labelled with the change."],
      ["Back out", "The secondary button, labelled Cancel."],
    ] as [string, string][],
  },
];

export const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
