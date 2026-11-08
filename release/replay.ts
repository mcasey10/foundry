// The replay record's words, for the tool that writes the record (demo-extract.ts) and the check that reads it
// (checks/replay-record.mjs): each from the content module (release.replay.content, format/replay.ts) when it gives
// it, else from the config's field of the same name (release.replay.about, release.replay.prompt).

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { FoundryConfig } from "../config/types";
import type { ReplayContent } from "../format/replay";

export interface ReplayWords {
  about: string;
  prompt: string;
}

/** The record's words. Stops the command with one line if a word comes from neither place. */
export async function replayWords(root: string, config: FoundryConfig): Promise<ReplayWords> {
  const replay = config.release!.replay!;
  const content: ReplayContent = replay.content ? (await import(pathToFileURL(resolve(root, replay.content)).href)).default : {};
  const about = content.about ?? replay.about;
  const prompt = content.prompt ?? replay.prompt;
  const missing = [...(about === undefined ? ["about"] : []), ...(prompt === undefined ? ["prompt"] : [])];
  if (about === undefined || prompt === undefined) {
    const where = replay.content ? `and ${replay.content} (release.replay.content) gives none` : "and it names no content module (release.replay.content)";
    console.error(`foundry.config.json's release.replay has no ${missing.join(" or ")}, ${where}.`);
    process.exit(1);
  }
  return { about, prompt };
}
