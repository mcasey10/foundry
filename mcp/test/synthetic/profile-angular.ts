// Quill's profile as a design system with Angular components and no icons would write it: get_component names the
// Angular class, and there's no icons' category and no icon replies (an Angular export has no Icon entry). The Angular
// test (protocol.test.ts) runs the tools on it, with Quill's export copied with Angular blocks and the config whose
// mcp.codeBlock is "angular" (config-angular.json).

import type { McpProfile } from "../../../format/mcp";
import QUILL from "./profile";

const { iconCount, iconSnippet, ...messages } = QUILL.messages;

const profile: McpProfile = {
  ...QUILL,
  tools: (facts) => {
    const tools = QUILL.tools(facts);
    return {
      ...tools,
      get_component: {
        title: "Get a Quill component",
        description: "Get one Quill component by its Figma name, Angular class or id, in any letter case, with its selector, inputs and outputs.",
        args: { name: "A Figma name or an Angular class." },
      },
    };
  },
  messages,
  categories: { first: QUILL.categories.first },
};

export default profile;
