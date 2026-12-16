// site:serve (site/serve.mjs) sends each file with its content type: a .jpg (and .jpeg) as image/jpeg, alongside the
// types it already knew. It runs in a made-up design system with a built site (release/test/temp-ds.ts), on a free
// port, and the test stops the server it started.

import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";
import { designSystem } from "../../release/test/temp-ds";

/** A port nothing listens on now. */
async function freePort(): Promise<number> {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address() as { port: number };
  probe.close();
  await once(probe, "close");
  return port;
}

test("site:serve: .jpg and .jpeg as image/jpeg; .png and .html as before; an unknown type as octet-stream", async () => {
  const ds = designSystem(
    { site: { out: "site" } },
    { "site/index.html": "<!doctype html><title>T</title>\n", "site/a.jpg": new Uint8Array([0xff, 0xd8]), "site/b.jpeg": new Uint8Array([0xff, 0xd8]), "site/c.png": new Uint8Array([0x89]), "site/d.xyz": "x" }
  );
  const port = await freePort();
  const server = ds.start("site:serve", String(port));
  try {
    let out = "";
    server.stdout!.on("data", (chunk) => (out += chunk));
    while (!out.includes("Serving")) {
      if (server.exitCode !== null) assert.fail(`site:serve stopped: ${out}`);
      await new Promise((r) => setTimeout(r, 50));
    }
    const type = async (path: string) => (await fetch(`http://127.0.0.1:${port}/${path}`)).headers.get("content-type");
    assert.equal(await type("a.jpg"), "image/jpeg");
    assert.equal(await type("b.jpeg"), "image/jpeg");
    assert.equal(await type("c.png"), "image/png");
    assert.equal(await type("index.html"), "text/html");
    assert.equal(await type("d.xyz"), "application/octet-stream");
  } finally {
    server.kill();
    await once(server, "exit");
    ds.remove();
  }
});
