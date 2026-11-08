// The replay record's words: a design system's module (foundry.config.json `release.replay.content`) default-exports
// one of these. Each word it leaves out falls back to the field of the same name in `release.replay`.

export interface ReplayContent {
  /** What the record is: its "about", for a reader who opens the file. */
  about?: string;
  /** The prompt the record links as the whole request: a path from the design system's root. */
  prompt?: string;
}
