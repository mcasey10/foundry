// Where each page is: its folder under the site's root, in reading order. The home page is the root itself.

import { FOUNDRY_SITE_URL } from "./addresses";

export type PageId = "home" | "creation" | "team" | "examples" | "product" | "why";

export const FOLDERS: Record<PageId, string> = {
  home: "",
  creation: "creation/",
  team: "team/",
  examples: "examples/",
  product: "product/",
  why: "why/",
};

/** A page's address. The article renderer makes an address on this website relative to the page that links it. */
export const pageUrl = (id: PageId) => FOUNDRY_SITE_URL + FOLDERS[id];
