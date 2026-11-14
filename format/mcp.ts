// The MCP server's profile format: every sentence a client or a reply shows that belongs to the design system. The
// design system's module (foundry.config.json `mcp.profile`) default-exports one of these; the server's build bundles
// it in, so the released file needs nothing at run time.

/** What a tool's wording may use: what the bundled export holds. */
export interface McpFacts {
  /** The component folders in order; the last is the icons' category when there are icons. */
  categories: string[];
  /** The token collections (DTCG groups) in order. */
  collections: string[];
  /** A collection's modes, or none. */
  modesOf(collection: string): string[];
  sections: { name: string }[];
  patterns: { name: string }[];
  /** How many icons the export has (0 without any). */
  iconCount: number;
  /** How many results search returns at most. */
  searchLimit: number;
}

/** How one tool presents itself: a short title, the description a client reads, and each argument's description. */
export interface ToolWording {
  title: string;
  description: string;
  args?: Record<string, string>;
}

/** The parts of index.json the instructions use. The package block is the design system's own (its AI content's). */
export interface McpIndex {
  summary: string;
  llmsTxt: { guidance: string[] };
  package: { name: string; [field: string]: unknown };
}

/** data/meta.json: the server's version, the export's version and release date, and the data's hash. */
export interface McpMeta {
  version: string;
  exportVersion: string;
  released: string;
  hash: string;
}

export interface McpProfile {
  /** The start of the --version line ("<label> 1.2.0 · export …"). */
  versionLabel: string;
  /** What a client is told once, when it connects, line by line. */
  instructions(index: McpIndex, meta: McpMeta): string[];
  /** Each tool's wording, by tool name. */
  tools(facts: McpFacts): Record<string, ToolWording>;
  /** Reply texts that name the design system's own things. */
  messages: {
    /** The hint after an unknown icon. Needed when there are icons. */
    iconCount?(count: number): string;
    /** The code for one icon, in the requested icon's reply. Needed when there are icons. */
    iconSnippet?(icon: string): string;
    /** The error for a search with nothing to search for. */
    searchEmpty: string;
  };
  /**
   * Component folders: alphabetical, except `first` leads and `last` (the icons' category) ends the list. `last` is
   * needed when there are icons; without icons there is no icons' category.
   */
  categories: { first: string; last?: string };
}
