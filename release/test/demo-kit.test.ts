// demo:kit (release/demo-kit.mjs) with files: the config's files (a folder copied whole, a file), the local setting's
// files from outside the repository with the kit outside it too, a rebuild over its own folder, and the stops: local
// files with the kit in the repository, a local file inside the repository, a folder the command didn't make, an image
// without imageAs.

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { designSystem, tempFolder, writeFiles } from "./temp-ds";

const DEMO_KIT = {
  template: "demo/template",
  package: "ui/package",
  files: [
    { from: "engine", to: "src/engine" },
    { from: "data/sample.json", to: "data/sample.json" },
  ],
  out: "demo/kit",
  localSettings: "demo/kit.local.json",
  localExample: "demo/kit.local.example.json",
  tarballPlaceholder: "PEWTER_TARBALL",
  readme: "demo/README.md",
};

function withKit(demoKit: Record<string, unknown> = DEMO_KIT) {
  return designSystem(
    { mcp: { folder: "mcp", serverName: "pewter" }, release: { assets: { package: "pewter-ui-{version}.tgz" }, demoKit } },
    {
      "ui/package/pewter-ui-0.0.1.tgz": new Uint8Array([1, 2, 3]),
      "mcp/dist/server.js": "// the server\n",
      "demo/template/package.json": '{ "dependencies": { "pewter-ui": "file:PEWTER_TARBALL" } }\n',
      "demo/template/.claude/settings.json": '{ "permissions": { "deny": ["WebFetch"] } }\n',
      "demo/kit.local.example.json": "{}\n",
      "demo/README.md": "# The kit\n",
      "engine/index.ts": "export const engine = 1;\n",
      "engine/rules/limits.ts": "export const LIMIT = 30;\n",
      "data/sample.json": '{ "rows": [] }\n',
    }
  );
}

/** Every file under a folder, relative, with forward slashes, sorted. */
const filesIn = (dir: string) =>
  (readdirSync(dir, { recursive: true, withFileTypes: true }) as { name: string; parentPath: string; isFile(): boolean }[])
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name).slice(dir.length + 1).split("\\").join("/"))
    .sort();

test("the config's files: a folder copied whole and a file, in the kit inside the repository, as before", () => {
  const ds = withKit();
  try {
    const result = ds.run("demo:kit");
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(filesIn(join(ds.dir, "demo/kit")), [
      ".claude/settings.json",
      ".gitignore",
      "data/sample.json",
      "mcp/server.js",
      "package.json",
      "pewter-ui-0.0.1.tgz",
      "src/engine/index.ts",
      "src/engine/rules/limits.ts",
    ]);
    assert.match(result.stdout, /\nBuilt demo\/kit\/ with pewter-ui-0\.0\.1\.tgz, mcp\/server\.js, and 2 more file\(s\) and folder\(s\)\.\nWARNING: demo\/kit\.local\.json is missing/);
    assert.equal(readFileSync(join(ds.dir, "demo/kit/package.json"), "utf8"), '{ "dependencies": { "pewter-ui": "file:pewter-ui-0.0.1.tgz" } }\n');
  } finally {
    ds.remove();
  }
});

test("the local setting's files from outside the repository go into a kit outside it; a rebuild replaces its own folder", () => {
  const ds = withKit();
  const pictures = tempFolder();
  const outside = tempFolder();
  try {
    writeFiles(pictures.dir, { "design/s01-entry.png": new Uint8Array([9]), "design/s02-amount.png": new Uint8Array([8]) });
    const kit = join(outside.dir, "kit");
    writeFiles(ds.dir, {
      "demo/kit.local.json": JSON.stringify({ denyPaths: ["//c/pewter"], files: [{ from: join(pictures.dir, "design"), to: "design" }], out: kit }) + "\n",
    });
    for (const run of [1, 2]) {
      const result = ds.run("demo:kit");
      assert.equal(result.status, 0, `run ${run}: ${result.stderr}`);
      assert.ok(result.stdout.includes(`\nBuilt ${kit} with pewter-ui-0.0.1.tgz, mcp/server.js, and 3 more file(s) and folder(s).\n1 of them from demo/kit.local.json, from outside the repository; the kit is outside it too.\n`), result.stdout);
    }
    assert.deepEqual(filesIn(kit), [
      ".claude/settings.json",
      ".foundry-demo-kit",
      ".gitignore",
      "data/sample.json",
      "design/s01-entry.png",
      "design/s02-amount.png",
      "mcp/server.js",
      "package.json",
      "pewter-ui-0.0.1.tgz",
      "src/engine/index.ts",
      "src/engine/rules/limits.ts",
    ]);
    assert.deepEqual(JSON.parse(readFileSync(join(kit, ".claude/settings.json"), "utf8")).permissions.deny, ["WebFetch", "Read(//c/pewter/**)", "Edit(//c/pewter/**)"]);
    assert.equal(existsSync(join(ds.dir, "demo/kit")), false, "nothing built in the repository");
  } finally {
    ds.remove();
    pictures.remove();
    outside.remove();
  }
});

test("the stops: local files with the kit in the repository; a local file inside the repository; a folder demo:kit didn't make", () => {
  const ds = withKit();
  const pictures = tempFolder();
  const outside = tempFolder();
  try {
    writeFiles(pictures.dir, { "a.png": new Uint8Array([1]) });
    const local = (value: unknown) => writeFiles(ds.dir, { "demo/kit.local.json": JSON.stringify(value) + "\n" });
    local({ files: [{ from: join(pictures.dir, "a.png"), to: "design/a.png" }] });
    let result = ds.run("demo:kit");
    assert.equal(result.status, 1);
    assert.equal(result.stderr, "demo/kit.local.json gives files from outside the repository, so the kit must be built outside it too: give out, an absolute path outside the repository.\n");
    local({ files: [{ from: join(ds.dir, "engine"), to: "src/engine" }], out: join(outside.dir, "kit") });
    result = ds.run("demo:kit");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^demo\/kit\.local\.json: files: ".*engine" is inside the repository: list it in release\.demoKit\.files instead\.\n$/);
    writeFiles(outside.dir, { "kit/notes.txt": "mine\n" });
    local({ files: [{ from: join(pictures.dir, "a.png"), to: "design/a.png" }], out: join(outside.dir, "kit") });
    result = ds.run("demo:kit");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /isn't empty and wasn't built by demo:kit \(it has no \.foundry-demo-kit\): choose another folder, or empty it\.\n$/);
    assert.equal(readFileSync(join(outside.dir, "kit/notes.txt"), "utf8"), "mine\n", "left as it was");
    assert.equal(existsSync(join(ds.dir, "demo/kit")), false);
  } finally {
    ds.remove();
    pictures.remove();
    outside.remove();
  }
});

test("an image needs its imageAs: the config can't be used without it", () => {
  const ds = withKit({ ...DEMO_KIT, image: "data/sample.json" });
  try {
    const result = ds.run("demo:kit");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /✗ release\.demoKit: has "image", so it needs "imageAs"/);
  } finally {
    ds.remove();
  }
});
