// Tinplate's MCP server profile: every sentence the server shows that is Tinplate's own.

import type { McpProfile } from "../../../format/mcp";

const list = (names: string[]) => names.join(", ");

const profile: McpProfile = {
  versionLabel: "Tinplate MCP server",
  instructions: (index, meta) => [
    `${index.summary} These answers are from Tinplate ${meta.exportVersion}.`,
    ...index.llmsTxt.guidance.map((rule) => `- ${rule}`),
  ],
  tools: ({ categories, collections, modesOf, sections, patterns, searchLimit }) => ({
    list_components: {
      title: "List Tinplate components",
      description: `List Tinplate's components, each with one line on what it is for. Optional category: ${list(categories)}. Then call get_component.`,
      args: { category: `One of: ${list(categories)}.` },
    },
    get_component: {
      title: "Get a Tinplate component",
      description: "Get one Tinplate component by its Figma name, its React name or its id: guidance, Figma properties and React props.",
      args: { name: "The component's Figma name, React name or id." },
    },
    get_tokens: {
      title: "List Tinplate tokens",
      description: `List Tinplate's token groups (${list(collections)}), or every token in one; theme tokens in ${list(modesOf("theme"))}.`,
      args: { collection: `One of: ${list(collections)}.`, mode: `For theme: ${list(modesOf("theme"))}.` },
    },
    get_token: {
      title: "Get a Tinplate token",
      description: "Get one Tinplate token by its name, its CSS custom property or its DTCG path, with its value in each mode it has.",
      args: { name: "The token's name in any of its forms." },
    },
    list_guidelines: {
      title: "List Tinplate guidance",
      description: `List Tinplate's ${sections.length} guidance section(s) and ${patterns.length} pattern(s), each with its summary, before reading one in full.`,
    },
    get_guideline: {
      title: "Get a Tinplate guidance section",
      description: `Get one section of Tinplate's guidance with its rules and do / don't pair. Sections: ${list(sections.map((s) => s.name))}.`,
      args: { section: `One of: ${list(sections.map((s) => s.name))}.` },
    },
    get_pattern: {
      title: "Get a Tinplate pattern",
      description: `Get one Tinplate pattern: when to use it and its numbered steps. Patterns: ${list(patterns.map((p) => p.name))}.`,
      args: { name: `One of: ${list(patterns.map((p) => p.name))}.` },
    },
    search: {
      title: "Search Tinplate",
      description: `Search Tinplate's components, guidance, patterns and tokens for a word; up to ${searchLimit} matches, each with the tool to call next.`,
      args: { query: "A word or a short phrase." },
    },
  }),
  messages: {
    iconCount: (count) => `Tinplate has ${count} icons.`,
    iconSnippet: (icon) => `Tinplate has no icon named ${icon}.`,
    searchEmpty: "Give search a word of two letters or more.",
  },
  categories: { first: "Button", last: "Icon" },
};

export default profile;
