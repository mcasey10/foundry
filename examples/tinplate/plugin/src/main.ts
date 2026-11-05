// Tinplate's Figma plugin: hands Foundry's runPlugin its config, tokens, tables and page builders.
// Drawing the pages is the design system's own code; Tinplate has none yet, so its one page builder only finds
// (or makes) the frame the build ends on.

import { designSystem, figma as figmaConfig, tokens as tokenModel } from "../../foundry.config.json";
import tokens from "../../tokens/tokens.json";
import { version } from "../../package.json";
import { runPlugin } from "../../../../plugin/main";
import { variantCount, type ComponentDef } from "../../../../format/components";
import { COMPONENTS } from "../../definitions/components";
import { COMPONENT_DOCS, docFor } from "../../definitions/docs";

const components = COMPONENTS as unknown as Record<string, ComponentDef>;

runPlugin({
  designSystem,
  tokenModel: tokenModel as never,
  figma: figmaConfig as never,
  tokens,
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
    {
      page: "Components",
      focus: true,
      build: async (_kit, page) => page.findChild((n) => n.name === "Tinplate") ?? page.appendChild(Object.assign(figma.createFrame(), { name: "Tinplate" })),
    },
  ],
  checks: { linkText: [], components: [], linkPages: [] },
  examples: {},
});
