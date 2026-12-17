// Runs test files in Node's test runner through Foundry's tsx, for Foundry's own test scripts (test:angular,
// test:plugin, test:release, test:site, mcp:test). Each file is its own run under a time limit, TEST_FILE_LIMIT_MS: a
// file still running then is stopped and fails, so a hang fails in two minutes instead of running to CI's job limit.
// Node's --test-timeout isn't enough: it fails a test that never finishes, but a file whose process never exits (a
// timer, a child, or an open pipe keeping it alive after its tests have passed) still runs forever.

import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { basename } from "node:path";

/** The longest one test file may run, in milliseconds. Each file takes seconds today. */
export const TEST_FILE_LIMIT_MS = 120_000;

const tsx = createRequire(import.meta.url).resolve("tsx/cli");

/**
 * Runs each file (absolute paths), one after another, with the given environment. Returns 0 if every file passed,
 * else 1, after running them all.
 * @param {string[]} files
 * @param {{ env?: NodeJS.ProcessEnv, limitMs?: number }} [options]
 */
export function runTestFiles(files, { env = process.env, limitMs = TEST_FILE_LIMIT_MS } = {}) {
  let failed = 0;
  for (const file of files) {
    const result = spawnSync(process.execPath, [tsx, "--test", file], { stdio: "inherit", env, timeout: limitMs });
    if (result.error && /** @type {NodeJS.ErrnoException} */ (result.error).code === "ETIMEDOUT") {
      console.error(`✗ ${basename(file)} was still running after ${limitMs / 1000} seconds: stopped, and counted as failed.`);
      failed++;
    } else if (result.error) {
      throw result.error;
    } else if (result.status !== 0) {
      failed++;
    }
  }
  if (failed) console.error(`✗ ${failed} of ${files.length} test file(s) failed.`);
  return failed ? 1 : 0;
}
