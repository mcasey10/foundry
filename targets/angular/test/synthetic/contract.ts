// Pewter's contract (format/contract.ts): what each component takes and reports in code beyond its definition.

export type Member = { input: string; note: string } | { event: string; note: string } | { slot: string; note: string };
export interface ComponentContract {
  stateInputs?: Record<string, string>;
  notInCode?: Record<string, string>;
  members?: readonly Member[];
}

export const CONTRACT: Record<string, ComponentContract> = {
  "Actions/Push button": {
    members: [
      { event: "press", note: "The button was activated." },
      { input: "type", note: "button or submit." },
    ],
  },
  "Fields/Entry box": {
    stateInputs: { error: "invalid" },
    notInCode: { Content: "The placeholder shows whenever the value is empty." },
    members: [{ event: "valueChange", note: "The value changed as the user typed." }],
  },
  "Lists/Item row": {
    stateInputs: { disabled: "disabled", selected: "selected" },
    members: [
      { slot: "trailingAction", note: "An action at the row's end." },
      { event: "selectedChange", note: "The row was selected or cleared." },
    ],
  },
  "Overlays/Hint card": {
    members: [
      { input: "anchor", note: "The element the card points at." },
      { slot: "default", note: "The card's text." },
    ],
  },
};
