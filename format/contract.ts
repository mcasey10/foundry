// The contract format: what each component takes and reports in code beyond its Figma definition, under
// target-neutral names. A code target maps the names to its own (React: targets/react/mapping.ts).

/** What one component takes and reports in code, beyond what its Figma definition already says. Target-neutral. */
export interface ComponentContract {
  /**
   * State parts that code expresses with an input, part → input name, in the order the inputs are listed.
   * hover / pressed / focus are CSS in every target and never appear here. `disabled` is implied for any State
   * value containing it and comes after the listed inputs, unless it is listed (only to place it earlier).
   */
  stateInputs?: Record<string, string>;
  /** Figma variant axes or properties with no counterpart in code: Figma name → reason. */
  notInCode?: Record<string, string>;
  /** Inputs, events and slots with no Figma property, in the order a target lists them. */
  members?: readonly Member[];
  /**
   * The native element the component must be, when its meaning depends on it: "tr" for a table row, "table" for a
   * table. A target whose components are custom elements puts its selector on that element as an attribute
   * (Angular: tr[cu-fund-row]), so a row stays a row inside its table. Targets whose components render their own
   * elements (React) ignore it.
   */
  host?: string;
}

export type Member =
  /** A value the application passes in: data (options, columns, rows) or a setting (label, fill). */
  | { input: string; note: string }
  /**
   * Something the component reports. Named for what happened: valueChange, remove, sort. An event named
   * <x>Change, where x is an input, reports a new value for x: the two form a two-way pair.
   */
  | { event: string; note: string }
  /** Content the application places inside: "default" for the main content, or a name ("empty"). */
  | { slot: string; note: string };
