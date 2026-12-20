// The website's link-preview pictures (og:image), for check:site: the address the site is published at, and each page's
// pictures that aren't on it or aren't in the built site. A picture on this website is found in site/ by that address.
//
// The address comes from the AI export's index.json: the site's copy of it (the site.copy entry from ai.out), else
// ai.out itself. A site with no AI export (no `ai`) takes it from the addresses module: the constant addresses.website
// names, read through tsx, since the module may be TypeScript.

import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * The address the site is published at, as { url }, or { url: null, why } when it can't be had.
 * @param {string} root the design system's root (the folder of foundry.config.json)
 * @param {any} config the design system's config
 * @param {string} site the built site's folder
 * @returns {Promise<{ url: string | null, why?: string }>}
 */
export async function websiteAddress(root, config, site) {
  if (config.ai) {
    const copy = (config.site.copy ?? []).find((c) => c.from.replace(/\/$/, "") === config.ai.out.replace(/\/$/, ""));
    const index = copy ? join(site, copy.to, "index.json") : resolve(root, config.ai.out, "index.json");
    if (existsSync(index)) return { url: JSON.parse(readFileSync(index, "utf8")).links.website };
    return { url: null, why: "the site's address comes from the AI export's index.json, and there is none" };
  }
  const name = config.addresses?.website;
  if (!config.addresses?.module || !name) return { url: null, why: "with no AI export, the site's address comes from addresses.website, and the config names none" };
  const { tsImport } = await import("tsx/esm/api");
  const url = (await tsImport(pathToFileURL(resolve(root, config.addresses.module)).href, import.meta.url))[name];
  if (typeof url === "string") return { url };
  return { url: null, why: `${config.addresses.module} has no address named ${name}` };
}

/**
 * A page's problems with its link-preview pictures: one that can't be checked, isn't on this website, or isn't in site/.
 * @param {string} page the page's folder in the site ("" for the home page)
 * @param {string} html the page
 * @param {{ url: string | null, why?: string }} address what websiteAddress gave
 * @param {string} site the built site's folder
 * @returns {string[]}
 */
export function previewImageProblems(page, html, address, site) {
  const problems = [];
  for (const [, image] of html.matchAll(/<meta property="og:image" content="([^"]+)"/g)) {
    const local = address.url && image.startsWith(address.url) ? image.slice(address.url.length) : null;
    if (!address.url) problems.push(`/${page}: og:image "${image}" can't be checked: ${address.why}`);
    else if (!local) problems.push(`/${page}: og:image "${image}" isn't on this website`);
    else if (!existsSync(join(site, local))) problems.push(`/${page}: og:image "${image}" isn't in site/ (${local})`);
  }
  return problems;
}
