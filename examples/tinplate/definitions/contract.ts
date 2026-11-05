// What Tinplate's components take and report in code beyond their Figma definitions.

type Member = { input: string; note: string } | { event: string; note: string } | { slot: string; note: string };

export const CONTRACT: Record<string, { members?: readonly Member[] }> = {
  Button: {
    members: [
      { event: "press", note: "Reported when the button is clicked or activated from the keyboard." },
      { slot: "label", note: "The words on the button." },
    ],
  },
  Badge: {
    members: [{ input: "tone", note: "good or bad. Figma shows each tone as a fill override; the text says which it is." }],
  },
};
