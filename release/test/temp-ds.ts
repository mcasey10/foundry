// A made-up design system written to a temporary folder, for the tests that run Foundry's commands in one: the
// smallest config Foundry reads (one color, no targets) with the changes a test gives, and its files. FOUNDRY_CONFIG
// is left out of the command's environment, so the command finds this config, not the one a test runner set.

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FOUNDRY = resolve(dirname(fileURLToPath(import.meta.url)), "../../bin/foundry.mjs");

export const BASE_CONFIG = {
  format: 1,
  designSystem: { name: "Pewter", id: "pewter", versionFrom: "package.json" },
  tokens: {
    file: "tokens.json",
    prefix: "pw",
    collections: [{ group: "color", name: "Color", type: "color", shape: "flat", modes: ["Light"], defaultMode: "Light", published: true }],
  },
  css: { header: "/* Pewter */", rootOrder: ["color"], groups: { color: { name: "color/{name}", comment: "Color" } } },
};

const environment = () => {
  const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1" };
  delete env.FOUNDRY_CONFIG;
  return env;
};

/**
 * Removes a folder and everything in it. On Windows a process that has just stopped (a server the test ran in the
 * folder) can still hold it for a moment, and the removal fails with EBUSY, EPERM or ENOTEMPTY: it is tried again, with
 * a wait that grows by REMOVE_RETRY_MS each time, up to REMOVE_RETRIES times (about 5.5 seconds in all) before it gives
 * up. The loop is the helper's own: Node 20's rmSync doesn't retry a folder that is busy itself (Node 24's does).
 */
export const REMOVE_RETRIES = 10;
export const REMOVE_RETRY_MS = 100;
const RETRY_CODES = ["EBUSY", "EPERM", "ENOTEMPTY"];
export function removeFolder(dir: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return rmSync(dir, { recursive: true, force: true });
    } catch (error) {
      if (attempt > REMOVE_RETRIES || !RETRY_CODES.includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * REMOVE_RETRY_MS);
    }
  }
}

/** A temporary folder (outside every design system), removed with the returned function. */
export function tempFolder(prefix = "foundry-release-test-") {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  return { dir, remove: () => removeFolder(dir) };
}

/** Writes files (path → text or bytes) under a folder. */
export function writeFiles(dir: string, files: Record<string, string | Uint8Array>) {
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), body);
  }
}

/** A design system with `config` merged over the base config, and `files`. */
export function designSystem(config: Record<string, unknown>, files: Record<string, string | Uint8Array> = {}) {
  const { dir, remove } = tempFolder("foundry-ds-test-");
  writeFiles(dir, {
    "package.json": JSON.stringify({ name: "pewter", version: "0.0.1", private: true, type: "module" }, null, 2) + "\n",
    "tokens.json": JSON.stringify({ color: { "surface/page": { $value: "#ffffff" } } }) + "\n",
    "foundry.config.json": JSON.stringify({ ...BASE_CONFIG, ...config }, null, 2) + "\n",
    ...files,
  });
  const run = (...args: string[]) => {
    const result = spawnSync(process.execPath, [FOUNDRY, ...args], { cwd: dir, encoding: "utf8", env: environment() });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  };
  /** Starts a command that keeps running (a server); the caller stops it with kill(). */
  const start = (...args: string[]) => spawn(process.execPath, [FOUNDRY, ...args], { cwd: dir, env: environment(), stdio: ["ignore", "pipe", "pipe"] });
  return { dir, run, start, remove };
}
