// The rule for local paths and addresses in a replay record (release/local-text.ts), alone and as demo:extract and
// check:demo-session use it: real paths in each form are found, in a note and in an MCP answer; https:// and a word
// before a colon at the end of a line aren't. The paths are written in two parts, so check:paths finds none in this file.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { localTextIn, textsOf } from "../local-text";
import { designSystem, tempFolder, writeFiles } from "./temp-ds";

const WINDOWS = "C:" + "\\work\\screen";
const WINDOWS_SLASHES = "D:" + "/work/screen";
const MAC = "/Us" + "ers/ada/screen";
/** A word of one letter, a colon, and a line break: in JSON, the same characters as a drive and a backslash. */
const OPTION_A = "Option A" + ":\n";

test("real local paths and addresses, each form", () => {
  const found = (text: string) => localTextIn(text)?.what;
  assert.equal(found(`Saved in ${WINDOWS}.`), "a Windows path");
  assert.equal(found(WINDOWS_SLASHES), "a Windows path");
  assert.equal(found(`(${WINDOWS_SLASHES})`), "a Windows path");
  assert.equal(found(`file:///${WINDOWS_SLASHES}`), "a Windows path", "in a file address");
  assert.equal(found(`On the next line:\n${WINDOWS}`), "a Windows path");
  assert.equal(found(`Saved in ${MAC}.`), "a local path");
  assert.equal(found(`First line\n${MAC}`), "a local path");
  assert.equal(found("See `/ho" + "me/ada/x`"), "a local path");
  assert.equal(found("cd /c" + "/work"), "a local path");
  assert.equal(found("/tm" + "p/shot.png"), "a local path");
  assert.equal(found("in App" + "Data"), "a user folder");
  assert.equal(found("the .claude" + "/ folder"), "a user folder");
  assert.equal(found("http://local" + "host:4200"), "a local server address");
  assert.equal(found("http://127.0" + ".0.1:4200"), "a local server address");
});

test("text that isn't a local path", () => {
  for (const text of [
    "The docs are at https://pewter.example.com/tokens/ and http://example.com/.",
    "For example:\nthe amount, then the date.",
    `Two choices. ${OPTION_A}a table, or a list.`,
    "Ratio 3:/4, and 12:\\ in a pattern.",
    "Its home/garden page, and the users/list route.",
    "A longer word that ends in an accent, caf\u00e9:/",
  ]) assert.equal(localTextIn(text), undefined, text);
});

test("a record's texts are read decoded: an MCP answer's own escapes are undone, a path in it still found", () => {
  const [, plain] = textsOf({ answer: JSON.stringify({ note: `For example:\n${OPTION_A}a table`, at: WINDOWS }) });
  assert.ok(plain.includes(`${OPTION_A}a table`) && plain.includes(WINDOWS), plain);
  assert.equal(localTextIn(plain)?.what, "a Windows path");
  assert.equal(textsOf({ events: [{ text: "For example:\nthis" }] }).some((t) => localTextIn(t)), false);
  assert.equal(localTextIn(textsOf({ answer: JSON.stringify(`${OPTION_A}a table`) })[1]), undefined, "a one-letter word, in an answer");
});

// demo:extract and check:demo-session on a made-up session, its notes, its report and its one MCP answer as given.
const REPLAY = { record: "docs/session.json", label: "As the server answered", about: "A test session.", prompt: "docs/prompt.md" };
function session({ notes, report = "Done: one screen.", answer = {} }: { notes: string[]; report?: string; answer?: Record<string, unknown> }) {
  const at = (s: number) => new Date(Date.UTC(2026, 11, 1, 10, 0, s)).toISOString();
  const said = (s: number, content: unknown[]) => ({ type: "assistant", timestamp: at(s), message: { role: "assistant", model: "claude-test-5-5", content } });
  const lines = [
    { type: "user", timestamp: at(0), message: { role: "user", content: "Build an order screen with Pewter." } },
    said(1, [{ type: "tool_use", id: "t1", name: "mcp__pewter__get_component", input: { name: "Entry box" } }]),
    { type: "user", timestamp: at(2), message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: JSON.stringify({ name: "Entry box", description: "A field.", useWhen: "always", react: { component: "EntryBox", import: "entry-box" }, ...answer }) }] } },
    ...notes.map((text, i) => said(3 + i, [{ type: "text", text }])),
    said(40, [{ type: "text", text: `${report} ${"It follows the design. ".repeat(80)}` }]),
  ];
  const ds = designSystem(
    { mcp: { folder: "mcp", serverName: "pewter" }, ai: { out: "ai", files: ["index.json"] }, release: { replay: REPLAY } },
    { "ai/index.json": JSON.stringify({ links: { website: "https://pewter.example.com/" } }) },
  );
  const outside = tempFolder();
  try {
    writeFiles(outside.dir, { "session.jsonl": lines.map((l) => JSON.stringify(l)).join("\n") + "\n", "banned.txt": "nothing-here\n" });
    const extract = ds.run("demo:extract", join(outside.dir, "session.jsonl"), "--banned", join(outside.dir, "banned.txt"));
    const file = join(ds.dir, REPLAY.record);
    const record = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
    const check = record ? ds.run("check:demo-session") : undefined;
    /** check:demo-session again, with one event's text or answer replaced in the record. */
    const checkWith = (change: (events: Record<string, unknown>[]) => void) => {
      change(record.events);
      writeFiles(ds.dir, { [REPLAY.record]: JSON.stringify(record, null, 2) + "\n" });
      return ds.run("check:demo-session");
    };
    return { extract, record: structuredClone(record), check, broken: record ? [
      checkWith((events) => { events.find((e) => e.kind === "note")!.text = `Saved in ${WINDOWS}.`; }),
      checkWith((events) => { events.find((e) => e.kind === "note")!.text = "Fine."; events.find((e) => e.kind === "mcp")!.answer = JSON.stringify({ at: MAC, also: WINDOWS_SLASHES }); }),
    ] : [] };
  } finally {
    ds.remove();
    outside.remove();
  }
}

test("demo:extract writes a record with https:// and \"For example:\" before a line break, and check:demo-session passes it", () => {
  const { extract, record, check, broken } = session({
    notes: ["The tokens are at https://pewter.example.com/tokens/.", `Two things are left. For example:\n${OPTION_A}the date.`, `I saved the picture in ${WINDOWS}.`],
    report: "It shows one order. For example:\nthe amount, then the date.",
    answer: { description: `Takes one value. For example:\n${OPTION_A}an amount.` },
  });
  assert.equal(extract.status, 0, extract.stderr);
  const notes = record.events.filter((e: { kind: string }) => e.kind === "note").map((e: { text: string }) => e.text);
  assert.deepEqual(notes, ["The tokens are at https://pewter.example.com/tokens/.", `Two things are left. For example:\n${OPTION_A}the date.`], "the note with a path is left out");
  assert.match(record.report, /For example:\nthe amount/);
  assert.equal(check!.status, 0, check!.stderr);
  assert.match(check!.stdout, /0 problem\(s\)\.\n$/);
  // The same record with a real path in a note, then in an answer: each fails, saying what it found.
  assert.equal(broken[0].status, 1);
  assert.equal(broken[0].stderr, `  ✗ docs/session.json has a Windows path: ${WINDOWS.slice(0, 3)}\n`);
  assert.equal(broken[1].status, 1);
  assert.equal(broken[1].stderr, `  ✗ docs/session.json has a Windows path: ${WINDOWS_SLASHES.slice(0, 3)}\n  ✗ docs/session.json has a local path: "${MAC.slice(0, 7)}\n`);
});

test("demo:extract won't write a record whose MCP answer holds a real path", () => {
  const { extract, record } = session({ notes: [], answer: { description: `Saved in ${WINDOWS}.` } });
  assert.equal(extract.status, 1);
  assert.equal(extract.stderr, "Not written: the extract contains a local path or address.\n");
  assert.equal(record, undefined);
});
