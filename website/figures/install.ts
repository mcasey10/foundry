// What an application gets when it installs a design system built with Foundry, as a tree of files, with placeholder
// names (your-app, your-ds): the package installed from its release's tarball (the React target's layout: Foundry's
// targets/react/package.mjs), how the application refers to its styles and fonts, and the MCP server's single file with
// its registration. Drawn in the article format's figure classes (format/article.ts), so it takes any site's theme.

import { esc, n } from "./roles";

/** One row of the tree: its depth, its name, whether it's a folder, and what it is. */
const ROWS: { depth: number; name: string; folder?: boolean; note: string }[] = [
  { depth: 0, name: "your-app/", folder: true, note: "the application" },
  { depth: 1, name: "package.json", note: "lists your-ds, installed from its tarball" },
  { depth: 1, name: "your-ds-1.0.0.tgz", note: "the package, from a release: npm install ./your-ds-1.0.0.tgz" },
  { depth: 1, name: ".mcp.json", note: "registers the MCP server for the project (Claude Code)" },
  { depth: 1, name: "src/", folder: true, note: "the application's own code" },
  { depth: 2, name: "main.tsx", note: "imports your-ds/styles.css and your-ds/fonts.css once" },
  { depth: 1, name: "node_modules/", folder: true, note: "" },
  { depth: 2, name: "your-ds/", folder: true, note: "the design system's package" },
  { depth: 3, name: "package.json", note: "exports the components, ./styles.css and ./fonts.css" },
  { depth: 3, name: "README.md, LICENSE", note: "" },
  { depth: 3, name: "dist/", folder: true, note: "" },
  { depth: 4, name: "index.js", note: "every component, as one module" },
  { depth: 4, name: "types/", folder: true, note: "type declarations for every component and prop" },
  { depth: 4, name: "styles.css", note: "the token CSS, then every component's CSS" },
  { depth: 4, name: "fonts.css", note: "the web fonts, when the package has them" },
  { depth: 4, name: "fonts/", folder: true, note: "the font files and their license" },
  { depth: 0, name: "a folder where it can stay/", folder: true, note: "anywhere on the computer" },
  { depth: 1, name: "your-ds-mcp.js", note: "the MCP server: one file, run with Node, no network requests" },
];

const W = 900;
const ROW = 26;
const X0 = 24;
const INDENT = 26;
const NOTE_X = 400;
const TOP = 30;

/** The drawing. */
export function installSvg(): string {
  const out: string[] = [];
  const y = (i: number) => TOP + i * ROW;
  ROWS.forEach((r, i) => {
    const x = X0 + r.depth * INDENT;
    // The connector from the parent's line: down from the parent's row, then across to this row.
    if (r.depth > 0) {
      let p = i - 1;
      while (p >= 0 && ROWS[p]!.depth >= r.depth) p--;
      const px = X0 + (r.depth - 1) * INDENT + 8;
      out.push(`<path class="line" d="M${n(px)} ${n(y(p) + 6)} L${n(px)} ${n(y(i) - 4)} L${n(x - 4)} ${n(y(i) - 4)}"/>`);
    }
    out.push(`<text class="ink" x="${n(x)}" y="${n(y(i))}" font-size="13" font-family="ui-monospace, Consolas, monospace"${r.folder ? ' font-weight="600"' : ""}>${esc(r.name)}</text>`);
    if (r.note) out.push(`<text class="muted" x="${NOTE_X}" y="${n(y(i))}" font-size="12">${esc(r.note)}</text>`);
  });
  const bottom = y(ROWS.length - 1) + 20;
  return `<svg viewBox="0 0 ${W} ${bottom}" xmlns="http://www.w3.org/2000/svg">
  ${out.join("\n  ")}
</svg>`;
}

/** The drawing's width, the narrowest it's shown: on a phone its frame scrolls. */
export const INSTALL_WIDTH = W;

/** Each row's full path, its folders first ("your-app/node_modules/your-ds/dist/index.js"). */
const paths = (() => {
  const stack: string[] = [];
  return ROWS.map((r) => {
    stack.length = r.depth;
    stack[r.depth] = r.name;
    return stack.join("");
  });
})();

export const INSTALL_ALT =
  "A tree of files, with placeholder names: " +
  ROWS.map((r, i) => `${paths[i]}${r.note ? `, ${r.note}` : ""}`).join("; ") +
  ".";
