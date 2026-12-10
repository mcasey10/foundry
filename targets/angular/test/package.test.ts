// `foundry package` for an Angular target (../package.mjs, through ../../package.mjs), on Pewter (synthetic/) with a
// stand-in for ng-packagr: a small script installed as angular/node_modules/ng-packagr that writes what ng-packagr writes
// (package.json with its entry fields, fesm2022/, types/) into the ng-package.json's dest and records how it was called.
// Foundry's CI has no ng-packagr (it is the design system's devDependency, never Foundry's), so these tests check the
// config, the order of the steps and the package's files; a real build is the design system's own install test.
// Also: the config's two package forms (React's and Angular's), and the one-line stops.

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { pewter, pewterFiles } from "./synthetic/design-system";

/** The stand-in for ng-packagr: reads -p (and -c), writes dest/ as ng-packagr would, records its arguments. */
const FAKE_NG_PACKAGR = `const { mkdirSync, readFileSync, writeFileSync, existsSync } = require("node:fs");
const { dirname, join, resolve } = require("node:path");
const args = process.argv.slice(2);
const project = args[args.indexOf("-p") + 1];
const ng = JSON.parse(readFileSync(project, "utf8"));
const dest = resolve(dirname(project), ng.dest);
const source = JSON.parse(readFileSync(join(dirname(project), "package.json"), "utf8"));
mkdirSync(join(dest, "fesm2022"), { recursive: true });
mkdirSync(join(dest, "types"), { recursive: true });
writeFileSync(join(dest, "fesm2022", source.name + ".mjs"), "export class PushButton {}\\n");
writeFileSync(join(dest, "types", source.name + ".d.ts"), "export declare class PushButton {}\\n");
writeFileSync(join(dest, "package.json"), JSON.stringify({
  name: source.name,
  version: source.version,
  module: "fesm2022/" + source.name + ".mjs",
  typings: "types/" + source.name + ".d.ts",
  exports: { "./package.json": { default: "./package.json" }, ".": { types: "./types/" + source.name + ".d.ts", default: "./fesm2022/" + source.name + ".mjs" } },
  sideEffects: false,
  dependencies: { tslib: "^2.3.0" },
}, null, 2));
writeFileSync(join(dirname(project), "ng-packagr-call.json"), JSON.stringify({ args, prepared: existsSync(join(dirname(project), "prepared.txt")) }));
`;

const PACKAGE = {
  name: "pewter-angular",
  description: "Pewter in Angular, with the token CSS and fonts. Installed from the tarball.",
  readme: "angular/package-readme.md",
  license: "LICENSE",
  out: "angular/package",
  ngPackage: "angular/ng-package.json",
  tsconfig: "angular/tsconfig.lib.json",
  prepare: ["prep"],
  styles: ["angular/src/tokens.css"],
  fonts: { css: "angular/src/fonts.css", from: "angular/src/fonts", license: "angular/src/fonts/OFL.txt" },
  peerDependencies: { "@angular/core": ">=22" },
};

/** Pewter with an Angular package: the config, the ng-package.json, the stand-in, fonts, and a prepare script. */
function withPackage(packageConfig: Record<string, unknown> = PACKAGE, changes: Record<string, string | null> = {}) {
  const config = JSON.parse(pewterFiles()["foundry.config.json"]);
  config.targets.angular.package = packageConfig;
  return pewter({
    "foundry.config.json": JSON.stringify(config, null, 2) + "\n",
    "LICENSE": "MIT License\n",
    "angular/package-readme.md": "# pewter-angular\n",
    "angular/package.json": JSON.stringify({ name: "pewter-angular", version: "0.0.1", private: true, license: "MIT", scripts: { prep: "node prep.mjs" } }, null, 2) + "\n",
    "angular/prep.mjs": 'import { writeFileSync } from "node:fs";\nwriteFileSync("prepared.txt", "yes");\n',
    "angular/ng-package.json": JSON.stringify({ dest: "package", lib: { entryFile: "src/index.ts" } }, null, 2) + "\n",
    "angular/tsconfig.lib.json": "{}\n",
    "angular/node_modules/ng-packagr/package.json": JSON.stringify({ name: "ng-packagr", version: "0.0.0-test", bin: { "ng-packagr": "cli/main.js" } }) + "\n",
    "angular/node_modules/ng-packagr/cli/main.js": FAKE_NG_PACKAGR,
    "angular/src/fonts.css": '@font-face {\n  font-family: "Pewter Sans";\n  src: url("./fonts/pw-regular.woff2") format("woff2");\n}\n',
    "angular/src/fonts/pw-regular.woff2": "not really a font\n",
    "angular/src/fonts/OFL.txt": "SIL Open Font License\n",
    ...changes,
  });
}

/** The file names in a .tgz, without npm's package/ prefix. */
function tarNames(file: string): string[] {
  const data = gunzipSync(readFileSync(file));
  const names: string[] = [];
  for (let at = 0; at + 512 <= data.length; ) {
    const name = data.subarray(at, at + 100).toString("utf8").replace(/\0.*$/s, "");
    if (!name) break;
    const size = parseInt(data.subarray(at + 124, at + 136).toString("utf8").replace(/\0.*$/s, "").trim() || "0", 8);
    names.push(name.replace(/^package\//, ""));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return names.sort();
}

test("package for an Angular target: prepare, then ng-packagr with -p and -c, then the stylesheets, fonts, package.json and the tarball", () => {
  const ds = withPackage();
  try {
    const result = ds.run("package");
    assert.equal(result.status, 0, result.stderr + result.stdout);
    const out = join(ds.dir, "angular", "package");
    const call = JSON.parse(readFileSync(join(ds.dir, "angular", "ng-packagr-call.json"), "utf8"));
    assert.deepEqual(call.args, ["-p", join(ds.dir, "angular", "ng-package.json"), "-c", join(ds.dir, "angular", "tsconfig.lib.json")]);
    assert.equal(call.prepared, true, "the prepare scripts run before ng-packagr");
    assert.equal(readFileSync(join(out, "styles.css"), "utf8"), pewterFiles()["angular/src/tokens.css"]);
    assert.equal(readFileSync(join(out, "fonts.css"), "utf8"), '@font-face {\n  font-family: "Pewter Sans";\n  src: url("./fonts/pw-regular.woff2") format("woff2");\n}\n');
    assert.deepEqual(readdirSync(join(out, "fonts")).sort(), ["OFL.txt", "pw-regular.woff2"]);
    const pkg = JSON.parse(readFileSync(join(out, "package.json"), "utf8"));
    assert.deepEqual(Object.keys(pkg), ["name", "version", "private", "license", "description", "module", "typings", "exports", "sideEffects", "peerDependencies", "dependencies"]);
    assert.equal(pkg.name, "pewter-angular");
    assert.equal(pkg.version, "0.0.1");
    assert.equal(pkg.private, true);
    assert.equal(pkg.license, "MIT");
    assert.deepEqual(pkg.exports, {
      "./package.json": { default: "./package.json" },
      ".": { types: "./types/pewter-angular.d.ts", default: "./fesm2022/pewter-angular.mjs" },
      "./styles.css": "./styles.css",
      "./fonts.css": "./fonts.css",
    });
    assert.deepEqual(pkg.sideEffects, ["*.css"]);
    assert.deepEqual(pkg.peerDependencies, { "@angular/core": ">=22" });
    assert.deepEqual(pkg.dependencies, { tslib: "^2.3.0" });
    assert.equal(readFileSync(join(out, "README.md"), "utf8"), "# pewter-angular\n");
    assert.equal(readFileSync(join(out, "LICENSE"), "utf8"), "MIT License\n");
    assert.match(result.stdout, /^Built angular\/package\/pewter-angular-0\.0\.1\.tgz: LICENSE, README\.md, fesm2022, fonts, fonts\.css, package\.json, styles\.css, types\.$/m);
    assert.deepEqual(tarNames(join(out, "pewter-angular-0.0.1.tgz")), [
      "LICENSE", "README.md", "fesm2022/pewter-angular.mjs", "fonts.css", "fonts/OFL.txt", "fonts/pw-regular.woff2", "package.json", "styles.css", "types/pewter-angular.d.ts",
    ]);
  } finally {
    ds.remove();
  }
});

test("package for an Angular target without fonts, tsconfig or prepare: no fonts.css, no -c, no fonts export", () => {
  const { fonts, tsconfig, prepare, peerDependencies, ...minimal } = PACKAGE;
  const ds = withPackage(minimal);
  try {
    const result = ds.run("package");
    assert.equal(result.status, 0, result.stderr + result.stdout);
    const out = join(ds.dir, "angular", "package");
    const call = JSON.parse(readFileSync(join(ds.dir, "angular", "ng-packagr-call.json"), "utf8"));
    assert.deepEqual(call.args, ["-p", join(ds.dir, "angular", "ng-package.json")]);
    assert.equal(existsSync(join(out, "fonts.css")) || existsSync(join(out, "fonts")), false);
    const pkg = JSON.parse(readFileSync(join(out, "package.json"), "utf8"));
    assert.equal("./fonts.css" in pkg.exports, false);
    assert.equal("peerDependencies" in pkg, false);
  } finally {
    ds.remove();
  }
});

test("package stops with one line, before building: an ng-package.json whose dest isn't package.out, and no ng-packagr installed", () => {
  const elsewhere = withPackage(PACKAGE, { "angular/ng-package.json": JSON.stringify({ dest: "dist/lib", lib: { entryFile: "src/index.ts" } }) });
  try {
    const result = elsewhere.run("package");
    assert.equal(result.status, 1);
    assert.equal(result.stderr.trim(), 'foundry package: angular/ng-package.json builds into angular/dist/lib, not package.out (angular/package): set its dest to "package".');
    assert.equal(existsSync(join(elsewhere.dir, "angular", "prepared.txt")), false, "nothing ran");
  } finally {
    elsewhere.remove();
  }
  const none = withPackage(PACKAGE, { "angular/node_modules/ng-packagr/package.json": null, "angular/node_modules/ng-packagr/cli/main.js": null });
  try {
    const result = none.run("package");
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr.trim(),
      "foundry package: ng-packagr isn't installed for angular: add it to that folder's devDependencies, in the version that matches its Angular, and run npm install there."
    );
  } finally {
    none.remove();
  }
});

test("the config's package: React's form and the Angular form both validate; a slip names what the closest form lacks", () => {
  const angular = withPackage();
  try {
    const result = angular.run("check:config");
    assert.equal(result.status, 0, result.stderr + result.stdout);
  } finally {
    angular.remove();
  }
  const react = withPackage({
    name: "pewter-react", description: "d", readme: "README.md", license: "LICENSE", types: "./dist/types/index.d.ts", out: "angular/package",
    vite: "vite.config.ts", declarations: "tsconfig.json", styles: ["angular/src/tokens.css"], builtCss: "components.css",
  });
  try {
    assert.equal(react.run("check:config").status, 0, "React's form, under any target");
  } finally {
    react.remove();
  }
  const { ngPackage, ...noNgPackage } = PACKAGE;
  const slip = withPackage(noNgPackage);
  try {
    const result = slip.run("check:config");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /✗ targets\.angular\.package: matches none of the allowed forms \(the closest: targets\.angular\.package: needs "ngPackage"\)/);
  } finally {
    slip.remove();
  }
});
