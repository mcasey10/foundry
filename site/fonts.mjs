// The website's font files (foundry.config.json `site.fonts`: `files` from the folder `from`), copied into site/fonts/
// for every page, with their license (`license`). Skipped, with a note, when a file isn't there: the pages then use the
// font only if it's installed. Nothing without site.fonts. `tokens:site` writes them with the token reference, and
// `site` by itself when the site has none (no `site.tokenSite`).

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, resolve } from "node:path";

/**
 * Copies the fonts into `<out>/fonts/`; true if it wrote them.
 * @param {string} root the design system's root
 * @param {any} config its config
 * @param {string} out the site's folder, absolute
 */
export function writeFonts(root, config, out) {
  const fonts = config.site.fonts;
  const files = Object.values(fonts?.files ?? {});
  if (!files.length) return false;
  const from = resolve(root, fonts.from);
  if (!files.every((file) => existsSync(resolve(from, file)))) {
    console.log(`The font files aren't in ${fonts.from}, so site/fonts/ was skipped (install them to include them).`);
    return false;
  }
  mkdirSync(resolve(out, "fonts"), { recursive: true });
  for (const file of files) copyFileSync(resolve(from, file), resolve(out, "fonts", file));
  if (fonts.license) copyFileSync(resolve(root, fonts.license), resolve(out, "fonts", basename(fonts.license)));
  return true;
}
