// The website's icon (foundry.config.json `site.icon`: `svg`, and optionally `png`, 180 × 180), copied to the site's root
// as icon.svg and icon.png, which every page's head names (shell.mjs). Nothing without site.icon. site:pages and
// tokens:site each write it, since a site may have either without the other.

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Copies the icon into `<out>/`. Stops, naming the file, on one that isn't there.
 * @param {string} root the design system's root
 * @param {any} config its config
 * @param {string} out the site's folder, absolute
 */
export function writeIcon(root, config, out) {
  const icon = config.site.icon;
  if (!icon) return;
  mkdirSync(out, { recursive: true });
  for (const kind of ["svg", "png"]) {
    if (!icon[kind]) continue;
    const from = resolve(root, icon[kind]);
    if (!existsSync(from)) throw new Error(`site.icon.${kind} names ${icon[kind]}, which isn't there`);
    copyFileSync(from, resolve(out, `icon.${kind}`));
  }
}
