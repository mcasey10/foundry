// demo:extract (release/demo-extract.ts) keeps the component answers' code block named by mcp.codeBlock: "angular"
// for a server whose blocks are Angular's; without mcp.codeBlock, "react", as before.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { designSystem, tempFolder, writeFiles } from "./temp-ds";

/** A short session calling list_components and get_component, the answers carrying `block`. */
function transcript(block: string, entry: Record<string, string>) {
  const answer = (value: unknown) => JSON.stringify(value);
  const list = {
    count: 2,
    categories: ["Controls"],
    components: [
      { name: "Controls/Push button", [block]: entry, description: "A button." },
      { name: "Controls/Entry box", [block]: entry, description: "A field." },
    ],
  };
  const one = { name: "Controls/Push button", description: "A button.", useWhen: "always", [block]: { ...entry, source: "src/push-button.ts" }, figma: {} };
  return [
    { type: "user", timestamp: "2026-12-01T10:00:00Z", message: { role: "user", content: "Build an order screen with Pewter." } },
    { type: "assistant", timestamp: "2026-12-01T10:00:04Z", message: { role: "assistant", model: "claude-test-5-5", content: [{ type: "tool_use", id: "t1", name: "mcp__pewter__list_components", input: {} }] } },
    { type: "user", timestamp: "2026-12-01T10:00:05Z", message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: answer(list) }] } },
    { type: "assistant", timestamp: "2026-12-01T10:00:08Z", message: { role: "assistant", content: [{ type: "tool_use", id: "t2", name: "mcp__pewter__get_component", input: { name: "Controls/Push button" } }] } },
    { type: "user", timestamp: "2026-12-01T10:00:09Z", message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t2", content: answer(one) }] } },
    // The session's report: its first long text ends the first turn.
    { type: "assistant", timestamp: "2026-12-01T10:00:12Z", message: { role: "assistant", content: [{ type: "text", text: "Done: one screen. ".repeat(100) }] } },
  ]
    .map((line) => JSON.stringify(line))
    .join("\n") + "\n";
}

function extract(codeBlock: string | undefined, block: string, entry: Record<string, string>) {
  const mcp = { folder: "mcp", serverName: "pewter", ...(codeBlock ? { codeBlock } : {}) };
  const ds = designSystem({ mcp, release: { replay: { record: "docs/session.json", label: "As the server answered", about: "A test session.", prompt: "docs/prompt.md" } } });
  const outside = tempFolder();
  try {
    writeFiles(outside.dir, { "session.jsonl": transcript(block, entry), "banned.txt": "nothing-here\n" });
    const result = ds.run("demo:extract", join(outside.dir, "session.jsonl"), "--banned", join(outside.dir, "banned.txt"));
    const record = result.status === 0 ? JSON.parse(readFileSync(join(ds.dir, "docs/session.json"), "utf8")) : null;
    return { result, record };
  } finally {
    ds.remove();
    outside.remove();
  }
}

test("mcp.codeBlock angular: the answers keep their angular block (the class and the import line)", () => {
  const { result, record } = extract("angular", "angular", { component: "PushButton", import: 'import { PushButton } from "pa";' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /: 2 MCP calls, 0 other events, 12 s\.\n$/);
  const [list, one] = record.events.filter((e: { kind: string }) => e.kind === "mcp");
  assert.ok(list.answer.includes('"angular": { "component": "PushButton", "import": "import { PushButton } from \\"pa\\";" }'), list.answer);
  assert.equal(one.answer.split("\n").filter((l: string) => l.includes('"angular"')).length, 1);
  assert.ok(one.answer.includes('"component": "PushButton"') && one.answer.includes('"import": ') && !one.answer.includes("src/push-button.ts"), one.answer);
});

test("without mcp.codeBlock: the react block, as before", () => {
  const { result, record } = extract(undefined, "react", { component: "PushButton", import: 'import { PushButton } from "pr";' });
  assert.equal(result.status, 0, result.stderr);
  const [list, one] = record.events.filter((e: { kind: string }) => e.kind === "mcp");
  assert.ok(list.answer.includes('"react": { "component": "PushButton", "import": "import { PushButton } from \\"pr\\";" }'), list.answer);
  assert.ok(one.answer.includes('"react": {') && !one.answer.includes("src/push-button.ts"), one.answer);
});
