// check:paths and check:terms with site.storybook.scan (checks/files.mjs, paths.mjs, terms.mjs): the built Storybook is
// read too, and a bundler's forms of a path are found there (a module named for its path, a source map's generated
// entry), while what in third-party code only looks like a path is not, and a term counts there only as a whole word.
// Without scan, the Storybook stays unread, as before. Each runs in a made-up design system with a built site
// (release/test/temp-ds.ts), a Git working tree.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { designSystem, tempFolder, writeFiles } from "../../release/test/temp-ds";

// The fixtures' paths are built from parts (a colon, a folder name), so this file itself holds nothing a path scan reads
// as a path.
const COLON = ":";
const USERS = "Users";
const BUNDLE = [
  "var C_Users_pat_project_node_modules_helpers_js__WEBPACK_IMPORTED_MODULE_0__=__webpack_require__(1);",
  `var STACK=/^\\s*at .*(?:\\S${COLON}\\d+|\\(native\\))/m;`,
  `var file=function(n){return "C${COLON}\\\\fakepath\\\\"+n};`,
  "var made='quillworth works';",
  "var chance='quillworthian';",
].join("\n") + "\n";
// A source map: the generated entry's real path, then a string's escape after a case label and an escaped table, which
// aren't paths.
const MAP =
  `{"version":3,"sourcesContent":["require('C${COLON}/${USERS}/pat/project/node_modules/x/preview.js')","switch (r) {\\n case b${COLON}\\n return 1;\\n}","var t=\\"\\\\u0200aglq\\t\\"","var re=\\"[\\\\\\\\u001B\\\\\\\\u009B]\\""]}\n`;

function withStorybook(scan: boolean | undefined) {
  const ds = designSystem(
    { site: { out: "site", storybook: { target: "react", path: "storybook", ...(scan === undefined ? {} : { scan }) } } },
    { ".gitignore": "site/\n", "site/index.html": "<!doctype html><title>T</title>\n", "site/storybook/1.bundle.js": BUNDLE, "site/storybook/main.bundle.js.map": MAP, "site/storybook/index.html": "<title>Storybook</title>\n" }
  );
  const git = spawnSync("git", ["init", "-q"], { cwd: ds.dir });
  assert.equal(git.status, 0);
  return ds;
}

test("check:paths with site.storybook.scan: a user folder as a module's name and a source map's path found; a regex, the browsers' fakepath and string escapes not", () => {
  const ds = withStorybook(true);
  try {
    const result = ds.run("check:paths");
    assert.equal(
      result.stderr,
      [
        "  ✗ site/storybook/1.bundle.js:1: a user folder (a bundled module's name)",
        "  ✗ site/storybook/main.bundle.js.map:1: a Windows path",
        "  ✗ site/storybook/main.bundle.js.map:1: a home folder",
        "",
      ].join("\n")
    );
    assert.match(result.stdout, /^check:paths: \d+ files \(the repository and the built site, with its Storybook \(3 files\)\); .* — 3 problem\(s\)\.\n$/);
    assert.equal(result.status, 1);
  } finally {
    ds.remove();
  }
});

test("check:terms with site.storybook.scan reads the Storybook, a term there only as a whole word; without scan it stays unread", () => {
  const lists = tempFolder();
  try {
    writeFiles(lists.dir, { "banned.txt": "quillworth\n" });
    const banned = join(lists.dir, "banned.txt");
    const scanned = withStorybook(true);
    try {
      const result = scanned.run("check:terms", "--banned", banned);
      assert.equal(result.stderr, "  ✗ site/storybook/1.bundle.js:4: banned terms (line 1 of the list)\n");
      assert.equal(result.status, 1);
    } finally {
      scanned.remove();
    }
    for (const scan of [undefined, false]) {
      const plain = withStorybook(scan);
      try {
        const terms = plain.run("check:terms", "--banned", banned);
        assert.equal(terms.status, 0, terms.stderr);
        assert.match(terms.stdout, /\(the repository and the built site\); 1 banned terms: found on 0 line\(s\);/);
        const paths = plain.run("check:paths");
        assert.equal(paths.status, 0, paths.stderr);
        assert.match(paths.stdout, /\(the repository and the built site\); /);
      } finally {
        plain.remove();
      }
    }
  } finally {
    lists.remove();
  }
});
