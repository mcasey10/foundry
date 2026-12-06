// Tinplate's Figma plugin: hands Foundry's runPlugin its config, tokens, tables and page builders.
// Its documentation pages, the Read me and Foundations, are drawn by Foundry's builders with Tinplate's words
// (content/figma.ts); its components go on a page per category, with the Test page (components.ts).

import { designSystem, figma as figmaConfig, tokens as tokenModel, roles, css } from "../../foundry.config.json";
import tokens from "../../tokens/tokens.json";
import { version } from "../../package.json";
import { runPlugin } from "../../../../plugin/main";
import { buildFoundations } from "../../../../plugin/library/pages/foundations";
import { buildReadme } from "../../../../plugin/library/pages/readme";
import { variantCount, type ComponentDef } from "../../../../format/components";
import { COMPONENTS } from "../../definitions/components";
import { COMPONENT_DOCS, docFor } from "../../definitions/docs";
import content from "../../content/figma";
import { buildComponents, checkRows } from "./components";

const components = COMPONENTS as unknown as Record<string, ComponentDef>;

runPlugin({
  designSystem,
  tokenModel: tokenModel as never,
  figma: figmaConfig as never,
  css,
  tokens,
  roles,
  version,
  definitions: {
    components,
    componentDef: (name) => components[name],
    propertyDef: (component, property) => components[component].properties.find((p) => p.name === property)!,
    variantCount,
  },
  docs: {
    components: COMPONENT_DOCS,
    icon: { description: (name) => `The ${name} icon.`, details: "", use: "", dont: "", related: [], docs: { url: "" } },
    docFor,
    describe: (name) => docFor(name)?.description ?? "",
  },
  icons: { glyphs: {}, svgFor: (body) => body },
  pages: [
    { page: "Foundations", focus: true, build: (kit, page) => buildFoundations(kit, page, content.foundations) },
    { page: "Read me", build: (kit, page) => buildReadme(kit, page, content.readme) },
    { page: "Actions", build: (kit, page) => buildComponents(kit, page) },
  ],
  checks: { linkText: [], components: checkRows, linkPages: [] },
  examples: {},
});
