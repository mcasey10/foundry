// Tinplate's generated documentation: the facts block in README.md and the counts in its sentence.

import type { DocsFile } from "../../../docs/types";

const files: DocsFile[] = [
  {
    file: "README.md",
    rules: [
      { kind: "block", name: "facts", render: ({ version, addresses }) => `Version ${version}. Website: ${addresses.WEBSITE_URL}` },
      {
        kind: "every",
        pattern: /Tinplate has \d+ components, and its colors pass \d+ contrast checks in each mode\./g,
        wording: ({ counts }) => `Tinplate has ${counts.components} components, and its colors pass ${counts.contrastPairs} contrast checks in each mode.`,
        least: 1,
      },
    ],
  },
];

export default files;
