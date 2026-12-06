// The React target's "All variants" table: draws a variant grid (targets/storybook/stories.ts, variantGrid) as a
// table, one column per State and one row per combination of the other variant properties, with each cell rendered
// by the story. React comes from the caller: a design system's React resolves from its own target folder, not from
// Foundry's, so the table takes React's createElement instead of importing it (and so has no JSX). `stackedGrid` gives
// the same variants one per row, for a component too wide for a column per State.

import type { VariantGrid } from "../storybook/stories";

export { stackedGrid } from "../storybook/stories";

/** React's createElement, as the table calls it: an element type, props, and children. */
export type CreateElement<Node> = (type: string, props: Record<string, unknown> | null, ...children: (Node | Node[] | string | null)[]) => Node;

export interface VariantsTableOptions<Node> {
  /** The grid to draw (variantGrid). */
  grid: VariantGrid;
  /** Renders one cell's component from its props. */
  render: (props: Record<string, unknown>) => Node;
  /** The table's class names. */
  className?: string;
  /** The class of the column and row headings (the design system's caption text style). */
  captionClass?: string;
}

/** The "All variants" table, as React elements made with `h` (React's createElement). */
export function variantsTable<Node>(h: CreateElement<Node>, { grid, render, className, captionClass }: VariantsTableOptions<Node>): Node {
  const { columns, labelled, rows } = grid;
  return h(
    "table",
    { className },
    h(
      "thead",
      null,
      h(
        "tr",
        null,
        labelled ? h("td", null) : null,
        columns.map((column) => h("th", { key: column, scope: "col", className: captionClass }, column))
      )
    ),
    h(
      "tbody",
      null,
      rows.map((row) =>
        h(
          "tr",
          { key: row.label },
          labelled ? h("th", { scope: "row", className: captionClass }, row.label) : null,
          row.cells.map((cell) => h("td", { key: cell.column }, render(cell.props)))
        )
      )
    )
  );
}
