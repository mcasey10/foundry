// The rule for what a replay record may not hold because it would identify the machine a session ran on: a local path, a
// user folder, a local server's address. demo:extract (demo-extract.ts) leaves out a note or a sentence that has one and
// won't write a record that has one; check:demo-session (../checks/replay-record.mjs) fails on one. Both use this rule.
//
// It reads text as a person would, never the JSON it is stored in: there a line break is written \n, so "For example:"
// at the end of a line would read as a drive, E, then a backslash. And a drive is one letter at the start of a word, so
// the "s:/" of https:// isn't one.

/** What isn't allowed, and what it is called in a message. */
export const LOCAL_TEXT: [RegExp, string][] = [
  [/(?<![\p{L}\p{N}_])[A-Za-z]:[\\/]/u, "a Windows path"],
  [/(?:^|[\s"'(`])\/(?:c|Users|home|tmp|var)\//i, "a local path"],
  [/\\Users\\|AppData|\.claude[\\/]/i, "a user folder"],
  [/localhost|127\.0\.0\.1|\[::1\]/i, "a local server address"],
];

/** The first thing in a text that isn't allowed, with what was found, or undefined. */
export function localTextIn(text: string): { what: string; found: string } | undefined {
  for (const [pattern, what] of LOCAL_TEXT) {
    const match = pattern.exec(text);
    if (match) return { what, found: match[0] };
  }
  return undefined;
}

const ESCAPE: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" };
/** JSON text with its strings' escapes undone: \n a line break, \\ one backslash, \" a quotation mark. */
const unescaped = (json: string) =>
  json.replace(/\\(?:(["\\/bfnrt])|u([0-9a-fA-F]{4}))/g, (_, c: string | undefined, code: string | undefined) => (c ? (ESCAPE[c] ?? c) : String.fromCharCode(parseInt(code!, 16))));

/**
 * Every text in a replay record, as a person would read it. An MCP call's `answer` is itself JSON text (the server's
 * answer, shortened), so its strings' escapes are undone too.
 */
export function textsOf(value: unknown, key = ""): string[] {
  if (typeof value === "string") return [key === "answer" ? unescaped(value) : value];
  if (Array.isArray(value)) return value.flatMap((item) => textsOf(item));
  if (value !== null && typeof value === "object") return Object.entries(value).flatMap(([name, item]) => [name, ...textsOf(item, name)]);
  return [];
}
