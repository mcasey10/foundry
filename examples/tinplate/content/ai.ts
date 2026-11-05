// Tinplate's words for the AI export.

import type { AiContent } from "../../../format/ai";
import { COMPONENTS } from "../definitions/components";
import { CONTRACT } from "../definitions/contract";
import { docFor, storybookDocsId, storybookDocsUrl } from "../definitions/docs";
import { GUIDELINES, PATTERNS, sentence } from "../definitions/guidelines";
import { AI_FILES_URL, FIGMA_COMMUNITY_URL, RAW_URL, REPOSITORY_URL, WEBSITE_URL, packageUrl } from "../definitions/addresses";

const content: AiContent = {
  sources: {
    components: COMPONENTS,
    contract: CONTRACT,
    docFor,
    iconDoc: {
      description: (name: string) => `The ${name} icon.`,
      details: "Tinplate has no icons yet.",
      use: "never: Tinplate has no icons",
      dont: "always",
      related: [],
      docs: { url: WEBSITE_URL, label: "Tinplate" },
    },
    icons: {},
    guidelines: GUIDELINES,
    patterns: PATTERNS,
    sentence,
    storybookDocsUrl,
    storybookDocsId,
  },
  urls: { export: AI_FILES_URL, figmaFile: FIGMA_COMMUNITY_URL, raw: RAW_URL },
  componentsDescription: "Tinplate's components: guidance, Figma properties and React props.",
  guidelinesDescription: "Tinplate's guidance and patterns.",
  icon: { component: "Icon", source: "react/src/Icon.tsx", note: "Tinplate has no icons." },
  dtcg: {
    description: ({ defaultModes }) =>
      `Tinplate's tokens. Default modes: ${Object.entries(defaultModes).map(([g, m]) => `${g} ${m}`).join(", ")}.`,
    groups: {
      theme: () => "Colors, in Light and Dark.",
      space: () => "Gaps, padding and the corner radius, in pixels.",
    },
    css: "Each token is a CSS custom property named --tin-<group>-<name>.",
  },
  contains: (counts) => ({
    "components.json": `${counts.components} components.`,
    "tokens.dtcg.json": "Every token.",
    "guidelines.json": `${counts.sections} section and ${counts.patterns} pattern.`,
  }),
  index: ({ version, packageName }) => ({
    description: `Tinplate ${version}, for AI tools.`,
    summary: "Tinplate is a tiny made-up design system: two components and a dozen tokens.",
    links: { website: WEBSITE_URL, repository: REPOSITORY_URL, export: AI_FILES_URL },
    package: {
      install: `npm install ${packageUrl(version)}`,
      note: "Not on a registry: install the tarball.",
      styles: [`import "${packageName}/styles.css";`],
      components: "Button and Badge.",
      types: "Included.",
      stylesNote: `Import ${packageName}/styles.css once.`,
      colorMode: "Follows the system; set data-mode on the root to choose.",
      density: "One density.",
    },
    mcpServer: { name: "tinplate", note: "Read-only, over these files." },
    howToUse: ["Use only Button and Badge.", "Style only with the tokens."],
    llmsTxt: {
      intro: "Two components, a dozen tokens.",
      guidance: ["Use only Tinplate's components and tokens.", "Pair every badge fill with its word."],
      sections: [
        {
          title: "Files",
          links: ["index.json", "components.json", "tokens.dtcg.json", "guidelines.json"].map((file) => ({
            title: file,
            url: `${AI_FILES_URL}${file}`,
            note: "Part of the export.",
          })),
        },
        {
          title: "MCP server",
          text: ["Tools: list_components, get_component, get_token, get_tokens, list_guidelines, get_guideline, get_pattern, search."],
        },
      ],
    },
  }),
};

export default content;
