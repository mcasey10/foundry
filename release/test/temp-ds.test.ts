// The test helper's removal (temp-ds.ts removeFolder): a folder a process has just stopped using is still removed. On
// Windows a running process's working folder can't be removed (EPERM or EBUSY), so a removal right after a server stops
// can fail; the helper tries again. Here a process runs in the folder for a moment and the removal starts while it does.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { test } from "node:test";
import { removeFolder, tempFolder, writeFiles } from "./temp-ds";

/** A process that runs in `dir` for `ms` milliseconds, resolved once it has started. */
function holdFolder(dir: string, ms: number) {
  const child = spawn(process.execPath, ["-e", `console.log("ready"); setTimeout(() => {}, ${ms});`], { cwd: dir, stdio: ["ignore", "pipe", "ignore"] });
  const exited = new Promise<void>((done) => child.on("exit", () => done()));
  const started = new Promise<void>((done) => child.stdout.once("data", () => done()));
  return { started, exited };
}

test("a folder a process is still leaving is removed: the removal tries again", async () => {
  const { dir } = tempFolder("foundry-remove-test-");
  writeFiles(dir, { "site/index.html": "<!doctype html>\n" });
  const holder = holdFolder(dir, 700);
  await holder.started;
  removeFolder(dir);
  assert.equal(existsSync(dir), false);
  await holder.exited;
});

test("without the retries, Windows refuses to remove a folder a process is in", { skip: process.platform !== "win32" && "Windows only: elsewhere a process's folder can be removed" }, async () => {
  const { dir, remove } = tempFolder("foundry-remove-test-");
  const holder = holdFolder(dir, 400);
  await holder.started;
  assert.throws(() => rmSync(dir, { recursive: true, force: true }), (error: NodeJS.ErrnoException) => ["EPERM", "EBUSY"].includes(error.code ?? ""));
  await holder.exited;
  remove();
  assert.equal(existsSync(dir), false);
});
