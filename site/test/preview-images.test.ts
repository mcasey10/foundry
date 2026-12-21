// check:site's link-preview pictures (site/preview-images.mjs): the site's address from the AI export's index.json, or,
// for a site with no AI export, from addresses.website in the addresses module (a TypeScript one, read through tsx);
// and a page's og:image pictures found in the built site by that address. Each in a temporary folder of its own.

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { previewImageProblems, websiteAddress } from "../preview-images.mjs";
import { tempFolder, writeFiles } from "../../release/test/temp-ds";

const WEBSITE = "https://pewter.example.com/";
const page = (image: string) => `<head><meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"></head>`;

test("no AI export: the address is the one addresses.website names in a TypeScript addresses module", async () => {
  const { dir, remove } = tempFolder("foundry-site-test-");
  try {
    writeFiles(dir, {
      "addresses.ts": `/** The website. */\nexport const WEBSITE_URL: string = ${JSON.stringify(WEBSITE)};\nexport const REPOSITORY_URL: string = "https://example.com/pewter";\n`,
      "site/images/preview.png": new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    });
    const site = join(dir, "site");
    const address = await websiteAddress(dir, { site: { out: "site" }, addresses: { module: "addresses.ts", website: "WEBSITE_URL" } }, site);
    assert.deepEqual(address, { url: WEBSITE });
    assert.deepEqual(previewImageProblems("", page(`${WEBSITE}images/preview.png`), address, site), []);
    assert.deepEqual(previewImageProblems("about/", page(`${WEBSITE}images/missing.png`), address, site), [`/about/: og:image "${WEBSITE}images/missing.png" isn't in site/ (images/missing.png)`]);
    assert.deepEqual(previewImageProblems("", page("https://elsewhere.example.com/p.png"), address, site), ['/: og:image "https://elsewhere.example.com/p.png" isn\'t on this website']);
    assert.deepEqual(previewImageProblems("", "<head></head>", address, site), [], "a page without a picture");
  } finally {
    remove();
  }
});

test("no AI export and no address to read: each picture can't be checked, and says why", async () => {
  const { dir, remove } = tempFolder("foundry-site-test-");
  try {
    writeFiles(dir, { "addresses.ts": 'export const REPOSITORY_URL = "https://example.com/pewter";\n' });
    const site = join(dir, "site");
    const none = await websiteAddress(dir, { site: { out: "site" } }, site);
    assert.deepEqual(previewImageProblems("", page(`${WEBSITE}p.png`), none, site), [`/: og:image "${WEBSITE}p.png" can't be checked: with no AI export, the site's address comes from addresses.website, and the config names none`]);
    const missing = await websiteAddress(dir, { site: { out: "site" }, addresses: { module: "addresses.ts", website: "WEBSITE_URL" } }, site);
    assert.deepEqual(missing, { url: null, why: "addresses.ts has no address named WEBSITE_URL" });
  } finally {
    remove();
  }
});

test("with the AI export: the address from the site's copy of index.json, else from ai.out; none when it isn't built", async () => {
  const { dir, remove } = tempFolder("foundry-site-test-");
  try {
    const site = join(dir, "site");
    const config = { ai: { out: "ai" }, site: { out: "site", copy: [{ from: "ai", to: "ai" }] }, addresses: { module: "addresses.ts", website: "WEBSITE_URL" } };
    assert.deepEqual(await websiteAddress(dir, config, site), { url: null, why: "the site's address comes from the AI export's index.json, and there is none" }, "the export, not the addresses module");
    writeFiles(dir, { "site/ai/index.json": JSON.stringify({ links: { website: WEBSITE } }), "ai/index.json": JSON.stringify({ links: { website: "https://other.example.com/" } }) });
    assert.deepEqual(await websiteAddress(dir, config, site), { url: WEBSITE }, "the site's copy");
    assert.deepEqual(await websiteAddress(dir, { ...config, site: { out: "site" } }, site), { url: "https://other.example.com/" }, "ai.out, without a copy");
  } finally {
    remove();
  }
});
