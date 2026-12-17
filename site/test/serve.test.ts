// site:serve (site/serve.mjs) sends each file with its content type: a .jpg (and .jpeg) as image/jpeg, alongside the
// types it already knew. It runs in a made-up design system with a built site (release/test/temp-ds.ts), on a free
// port. The test then stops the `foundry` process it started and checks that the port no longer answers: a server
// that outlived the CLI (as a child process does on Linux and macOS when its parent is ended by a signal) fails it.

import assert from "node:assert/strict";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import { connect, createServer } from "node:net";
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

/** Whether something accepts a connection on the port now (false when the connection is refused). */
async function answers(port: number): Promise<boolean> {
  const socket = connect(port, "127.0.0.1");
  try {
    await once(socket, "connect");
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ECONNREFUSED") return false;
    throw error;
  } finally {
    socket.destroy();
  }
}

/**
 * Stops the process `start` returned, if it is still running, and waits for it to end. Its pipes are closed here too:
 * a server that outlived it would otherwise hold them open and keep this test's process running.
 */
async function stop(child: ChildProcess) {
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
  child.stdout?.destroy();
  child.stderr?.destroy();
}

test("site:serve: .jpg and .jpeg as image/jpeg; .png and .html as before; an unknown type as octet-stream; stops with the CLI", async () => {
  const ds = designSystem(
    { site: { out: "site" } },
    { "site/index.html": "<!doctype html><title>T</title>\n", "site/a.jpg": new Uint8Array([0xff, 0xd8]), "site/b.jpeg": new Uint8Array([0xff, 0xd8]), "site/c.png": new Uint8Array([0x89]), "site/d.xyz": "x" }
  );
  try {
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
      await stop(server);
    }
    assert.equal(await answers(port), false, `port ${port} still answers after the foundry process stopped: the server outlived it`);
  } finally {
    ds.remove();
  }
});
