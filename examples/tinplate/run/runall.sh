#!/usr/bin/env bash
# runall.sh [--package <scratch folder>] [--expect <file>] <log folder>: runs every Foundry command that applies to
# Tinplate, in order, from a clean start. One line per command in <log folder>/results.tsv (id, exit code, the
# command's last line of output); full output in <log folder>/logs/<id>.txt, with each colon of the id written as a
# hyphen (check:a11y's is logs/check-a11y.txt: a colon isn't allowed in a file name on Windows or in a CI artifact).
# Both folders should be outside the repository.
#
# Two modes:
#   in place (no --package)  Tinplate as it is here, with this repository's own Foundry (two folders up). It first
#                            deletes every generated output (the committed export in ai/, the replay record in
#                            run/session.json, the diagram SVGs, the README's generated block, and everything .gitignore
#                            lists), then regenerates them.
#                            Before the first run: `npm ci` at the repository's root, in react/ and in plugin/.
#   --package <scratch>      Foundry installed as a package, the way a design system installs it: packs this
#                            repository's working tree (npm pack), copies Tinplate's tracked files into <scratch> (new or
#                            empty, outside the repository), points them at @mcasey10/foundry, installs it from the pack
#                            with its dependencies pinned to Foundry's own package-lock.json (written in npm's own key
#                            order, so a later `npm install` leaves it as it is), runs `npm ci` in react/ and plugin/,
#                            makes the copy a Git repository with one commit, and runs the same commands there.
#                            Nothing in the repository changes; the pack is named only in the scratch copy.
# --expect <file>              Ends by checking results.tsv against <file> (run/expected.tsv): every line must have the
#                            exit code the file gives it for the diagram mode (below), and every id in the file must
#                            have a line. Writes what differs to <log folder>/expect.txt and exits 1 if anything does.
# Optional environment:
#   BANNED_TERMS, RESTRICTED_TERMS  list files for check:terms and check:decks (one term per line); without
#                                   either, check:terms is skipped
#   ALLOWED_FOLDERS, USER_NAME      for check:paths; without both, it is skipped
#   CHROME_PATH                     the Chrome that check:a11y, check:interactions and check:site open
#   CHROME=0                        skip those three; CHROME=only runs just them (after a full run, same mode)
#   DIAGRAMS=check                  keep the committed diagram SVGs and run only check:diagrams (check:diagrams-before
#                                   and diagrams are skipped). The default, DIAGRAMS=render, deletes and re-renders
#                                   them. Use check where the diagrams' fonts aren't installed (CI on Linux): the
#                                   stamp is the same on any platform, the drawn text isn't
# Once the Tinplate being run has a commit, the run ends by checking that every file of it Git tracks is byte-identical
# to before the run: every output regenerates byte for byte.
set -u
SCRATCH= EXPECT=
while [ $# -gt 0 ]; do
  case "$1" in
    --package) SCRATCH=${2:?runall.sh: --package needs a scratch folder}; shift 2 ;;
    --expect) EXPECT=${2:?runall.sh: --expect needs a file}; shift 2 ;;
    -*) echo "runall.sh: unknown option $1" >&2; exit 1 ;;
    *) break ;;
  esac
done
[ $# -eq 1 ] || { echo "usage: runall.sh [--package <scratch folder>] [--expect <file>] <log folder>" >&2; exit 1; }
if [ -n "$EXPECT" ]; then
  [ -f "$EXPECT" ] || { echo "runall.sh: $EXPECT is not a file." >&2; exit 1; }
  EXPECT=$(cd "$(dirname "$EXPECT")" && pwd)/$(basename "$EXPECT")
fi
DIAGRAMS=${DIAGRAMS:-render}
case "$DIAGRAMS" in render|check) ;; *) echo "runall.sh: DIAGRAMS is render or check, not $DIAGRAMS." >&2; exit 1 ;; esac
LOGS=$(mkdir -p "$1/logs" && cd "$1" && pwd); CHROME=${CHROME:-1}
cd "$(dirname "$0")/.." || exit 1
REPO=$(cd ../.. && pwd)

if [ -z "$SCRATCH" ]; then
  F="node ../../bin/foundry.mjs"; EXCHANGE=../../mcp/exchange.mjs; NEED="../../node_modules react/node_modules plugin/node_modules"
else
  F="node node_modules/@mcasey10/foundry/bin/foundry.mjs"; EXCHANGE=node_modules/@mcasey10/foundry/mcp/exchange.mjs
  NEED="node_modules react/node_modules plugin/node_modules"
  mkdir -p "$SCRATCH" && SCRATCH=$(cd "$SCRATCH" && pwd) || exit 1
  case "$SCRATCH/" in "$REPO/"*) echo "runall.sh: the scratch folder must be outside the repository." >&2; exit 1 ;; esac
  if [ "$CHROME" != "only" ]; then
    [ -z "$(ls -A "$SCRATCH")" ] || { echo "runall.sh: the scratch folder must be new or empty." >&2; exit 1; }
    (
      set -e
      echo "== pack this repository's working tree"
      mkdir "$SCRATCH/.foundry"
      (cd "$REPO" && npm pack --pack-destination "$SCRATCH/.foundry")
      PACK=$(cd "$SCRATCH/.foundry" && ls *.tgz)
      echo "== copy Tinplate's tracked files"
      git ls-files -z -- . | while IFS= read -r -d '' f; do mkdir -p "$SCRATCH/$(dirname "$f")"; cp "$f" "$SCRATCH/$f"; done
      cd "$SCRATCH"
      printf '/.foundry/\n' >> .gitignore
      echo "== point Tinplate at @mcasey10/foundry"
      node -e '
        const fs = require("fs");
        const P = "@mcasey10/foundry/";
        // Every place Tinplate reaches Foundry by a relative path, with how often it occurs.
        const EDITS = [
          ["foundry.config.json", "\"../../config/schema.json\"", `"node_modules/${P}config/schema.json"`, 1],
          ["react/package.json", "node ../../../bin/foundry.mjs ", "foundry ", 1],
          ["content/ai.ts", "\"../../../", `"${P}`, 1],
          ["content/figma.ts", "\"../../../", `"${P}`, 1],
          ["content/docs-sync.ts", "\"../../../", `"${P}`, 1],
          ["content/mcp.ts", "\"../../../", `"${P}`, 1],
          ["content/site/pages.ts", "\"../../../../", `"${P}`, 7],
          ["content/site/tokens.ts", "\"../../../../", `"${P}`, 1],
          ["plugin/src/main.ts", "\"../../../../", `"${P}`, 4],
          ["plugin/src/components.ts", "\"../../../../", `"${P}`, 4],
        ];
        let n = 0;
        for (const [file, from, to, count] of EDITS) {
          const s = fs.readFileSync(file, "utf8"), found = s.split(from).length - 1;
          if (found !== count) throw new Error(`${file}: ${found} of ${from}, expected ${count}`);
          fs.writeFileSync(file, s.split(from).join(to)); n += count;
        }
        console.log(`${n} references rewritten in ${EDITS.length} files`);'
      echo "== install the pack, pinned to Foundry's lockfile"
      npm install --save-dev --no-audit --no-fund "file:.foundry/$PACK"
      node -e '
        const fs = require("fs"), { isDeepStrictEqual } = require("util");
        const foundry = JSON.parse(fs.readFileSync(process.argv[1], "utf8")).packages;
        const lock = JSON.parse(fs.readFileSync("package-lock.json", "utf8")), here = lock.packages;
        let n = 0;
        for (const [key, entry] of Object.entries(foundry)) {
          if (!key || entry.dev) continue; // Foundry'"'"'s own devDependencies aren'"'"'t installed with it
          if (!(key in here)) throw new Error(`package-lock.json has no ${key}`);
          const pinned = { ...entry };
          if (here[key].dev) pinned.dev = true; // everything under a devDependency is dev here
          if (!isDeepStrictEqual(here[key], pinned)) { here[key] = pinned; n++; }
        }
        const extra = Object.keys(here).filter((key) => key && !(key in foundry) && key !== "node_modules/@mcasey10/foundry");
        if (extra.length) throw new Error(`package-lock.json has entries Foundry'"'"'s lockfile has not: ${extra.join(", ")}`);
        // npm writes the lockfile with every object'"'"'s keys sorted: values that aren'"'"'t objects first, then objects; within
        // each, its own order for these keys first, the rest alphabetically. Written the same way, npm keeps it as it is.
        const FIRST = ["name", "version", "lockfileVersion", "resolved", "integrity", "requires", "packages", "dependencies"];
        const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
        const rank = (k) => (FIRST.includes(k) ? FIRST.indexOf(k) : FIRST.length);
        const npmOrder = (v) => Array.isArray(v) ? v.map(npmOrder) : !isObject(v) ? v : Object.fromEntries(Object.entries(v)
          .sort(([a, x], [b, y]) => isObject(x) !== isObject(y) ? (isObject(x) ? 1 : -1)
            : rank(a) !== rank(b) ? rank(a) - rank(b) : rank(a) < FIRST.length ? 0 : a.localeCompare(b, "en"))
          .map(([k, x]) => [k, npmOrder(x)]));
        fs.writeFileSync("package-lock.json", JSON.stringify(npmOrder(lock), null, 2) + "\n");
        console.log(`${n} entries pinned to Foundry'"'"'s lockfile`);' "$REPO/package-lock.json"
      rm -rf node_modules
      npm ci --no-audit --no-fund
      (cd react && npm ci --no-audit --no-fund)
      (cd plugin && npm ci --no-audit --no-fund)
      echo "== one commit"
      git init -q -b main
      git add -A
      git -c user.name=runall.sh -c user.email=runall@example.com commit -q -m "Tinplate, with Foundry installed as a package"
      git log --oneline
    ) > "$LOGS/logs/package-setup.txt" 2>&1 || { echo "runall.sh: the package setup failed; see $LOGS/logs/package-setup.txt" >&2; exit 1; }
  fi
  cd "$SCRATCH" || exit 1
fi

for need in $NEED; do
  [ -d "$need" ] || { echo "runall.sh: $need is missing. Run npm ci at the repository's root, in react/ and in plugin/." >&2; exit 1; }
done
git rev-parse --is-inside-work-tree > /dev/null 2>&1 || { echo "runall.sh: not inside a Git working tree (check:urls, check:terms and check:paths list files with git)." >&2; exit 1; }

step() { # step <id> <command…>
  local id=$1; shift
  local log="$LOGS/logs/${id//:/-}.txt"
  "$@" > "$log" 2>&1; local code=$?
  local last; last=$(grep -v '^\s*at \|^\s*$\|^Node.js v\|^\s*\^\s*$' "$log" | tail -1 | cut -c1-220)
  printf '%s\t%s\t%s\n' "$id" "$code" "$last" >> "$LOGS/results.tsv"
}
skip() { printf '%s\t-\tskipped: %s\n' "$1" "$2" >> "$LOGS/results.tsv"; }

if [ "$CHROME" != "only" ]; then
  : > "$LOGS/results.tsv"
  # Every tracked file as it is before the run, for the last check.
  git ls-files -z -- . | xargs -0 sha256sum > "$LOGS/tracked-before.sha"
  # A clean start: no generated output, and the README's generated block empty.
  rm -rf ai/*.json dist site react/package react/src/tokens.css react/a11y-report.json mcp/data mcp/dist plugin/dist run/session.json
  [ "$DIAGRAMS" = check ] || rm -f docs/diagrams/*.svg
  node -e '
    const fs = require("fs");
    let s = fs.readFileSync("README.md", "utf8");
    s = s.replace(/(<!-- generated: facts -->\n)[\s\S]*?(<!-- \/generated: facts -->)/, "$1$2");
    s = s.replace("Tinplate has 2 components, and its colors pass 6 contrast checks", "Tinplate has 0 components, and its colors pass 0 contrast checks");
    fs.writeFileSync("README.md", s);'
  BANNED=(); [ -n "${BANNED_TERMS:-}" ] && BANNED=(--banned "$BANNED_TERMS")
  step check:config $F check:config
  step typecheck $F typecheck
  step test:plugin $F test:plugin
  step tokens:css $F tokens:css
  step contrast $F contrast
  step contrast:failures $F contrast:failures
  step check:tokens $F check:tokens
  if [ "$DIAGRAMS" = render ]; then
    step check:diagrams-before $F check:diagrams
    step diagrams $F diagrams
  else
    skip check:diagrams-before "DIAGRAMS=check keeps the committed SVGs"
    skip diagrams "DIAGRAMS=check keeps the committed SVGs"
  fi
  step check:diagrams $F check:diagrams
  step export:ai $F export:ai
  step check:ai $F check:ai
  step mcp:build $F mcp:build
  step mcp:typecheck $F mcp:typecheck
  step mcp:test $F mcp:test
  step mcp:show $F mcp:show
  step mcp-calls node "$EXCHANGE" '{"client":{"name":"tinplate-check","version":"0.0.1"},"describe":["get_component"],"calls":[{"name":"list_components","arguments":{}},{"name":"get_component","arguments":{"name":"Button"}},{"name":"get_token","arguments":{"name":"space/ring"}},{"name":"get_tokens","arguments":{"collection":"theme","mode":"Dark"}},{"name":"search","arguments":{"query":"badge"}},{"name":"get_pattern","arguments":{"name":"Confirm a change"}}]}'
  step check:release-date $F check:release-date
  step check:urls $F check:urls
  step check:decks $F check:decks "${BANNED[@]}"
  step check:plugin $F check:plugin
  step plugin-typecheck bash -c "cd plugin && npm run -s typecheck"
  step plugin-build bash -c "cd plugin && npm run -s build && sha256sum dist/code.js && wc -c < dist/code.js"
  step react-tokens $F tokens:css react/src/tokens.css
  step react-tsc bash -c "cd react && npx --no-install tsc --noEmit -p ."
  step check:parity $F check:parity
  step check:css $F check:css
  step check:examples $F check:examples
  step package $F package
  step check:docs $F check:docs
  step check:docs-sync-before $F check:docs-sync
  step docs:sync $F docs:sync
  step check:docs-sync $F check:docs-sync
  step site:pages $F site:pages
  step check:excerpts $F check:excerpts
  step tokens:site $F tokens:site
  step site $F site
  step demo:kit $F demo:kit
  step demo:extract $F demo:extract run/transcript.jsonl --banned run/terms.txt
  step check:demo-session $F check:demo-session
  step demo:transcript $F demo:transcript run/transcript.jsonl
  step figma:fingerprint $F figma:fingerprint aBcDeFgHiJkLmNoPqRsTuV
  step figma:fingerprint-compare $F figma:fingerprint compare run/fp-a.json run/fp-b.json
  # The site as far as it builds: the pages, and the export copied in as `site` would (it stops at tokens:site).
  mkdir -p site && cp -r ai site/ai
  if [ -n "${BANNED_TERMS:-}${RESTRICTED_TERMS:-}" ]; then
    TERMS=("${BANNED[@]}"); [ -n "${RESTRICTED_TERMS:-}" ] && TERMS+=(--restricted "$RESTRICTED_TERMS")
    step check:terms $F check:terms "${TERMS[@]}"
  else skip check:terms "no BANNED_TERMS or RESTRICTED_TERMS"; fi
  if [ -n "${ALLOWED_FOLDERS:-}" ] && [ -n "${USER_NAME:-}" ]; then
    step check:paths $F check:paths --allowed-folders "$ALLOWED_FOLDERS" --user-name "$USER_NAME"
  else skip check:paths "no ALLOWED_FOLDERS and USER_NAME"; fi
fi
if [ "$CHROME" != "0" ]; then
  step check:a11y $F check:a11y
  step check:interactions $F check:interactions
  step check:site $F check:site
fi
if [ "$CHROME" != "only" ] && git rev-parse --verify -q HEAD > /dev/null; then
  step committed-unchanged bash -c 'if ! sha256sum --quiet -c "$1"; then echo "Tinplate files Git tracks were changed by the run."; exit 1; fi; echo "Every file of Tinplate that Git tracks is unchanged after the run."' _ "$LOGS/tracked-before.sha"
fi
awk -F'\t' '{printf "%-26s %s  %s\n", $1, $2, $3}' "$LOGS/results.tsv"
[ -n "$EXPECT" ] || exit 0
# Each line of the expected file: id, the exit code with DIAGRAMS=render, the exit code with DIAGRAMS=check ("-" is
# skipped, "0|-" either), a note. A line of results.tsv counts by its last occurrence (CHROME=only appends).
node -e '
  const fs = require("fs"), path = require("path");
  const [file, results, mode, chrome] = process.argv.slice(1);
  const rows = (f) => fs.readFileSync(f, "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split("\t"));
  const got = new Map(rows(results).map(([id, code]) => [id, code]));
  const want = new Map(rows(file).map(([id, render, check]) => [id, (mode === "check" ? check : render).split("|")]));
  const notRun = chrome === "0" ? ["check:a11y", "check:interactions", "check:site"] : [];
  const problems = [], skipped = [];
  for (const [id, codes] of want) {
    if (!got.has(id)) { if (!notRun.includes(id)) problems.push(`${id}: no line in results.tsv`); continue; }
    const code = got.get(id);
    if (!codes.includes(code)) problems.push(`${id}: exit code ${code}, expected ${codes.join(" or ")}`);
    else if (code === "-") skipped.push(id);
  }
  for (const id of got.keys()) if (!want.has(id)) problems.push(`${id}: not in ${path.basename(file)}`);
  const lines = [...problems, (problems.length ? `${problems.length} problem(s)` : "Every line as expected")
    + `: ${got.size} lines against ${path.basename(file)}'"'"'s ${want.size} (DIAGRAMS=${mode})`
    + (skipped.length ? `; skipped, as allowed: ${skipped.join(", ")}` : "")
    + (notRun.length ? `; not run (CHROME=0): ${notRun.join(", ")}` : "") + "."];
  fs.writeFileSync(path.join(path.dirname(results), "expect.txt"), lines.join("\n") + "\n");
  console.log(lines.join("\n"));
  process.exit(problems.length ? 1 : 0);' "$EXPECT" "$LOGS/results.tsv" "$DIAGRAMS" "$CHROME"
