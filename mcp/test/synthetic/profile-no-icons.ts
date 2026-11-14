// Quill's profile as a design system with no icons would write it: no icons' category (categories.last) and no icon
// replies (messages.iconCount, iconSnippet). The no-icons test (protocol.test.ts) runs the tools on it, with Quill's
// export copied without its Icon entry.

import type { McpProfile } from "../../../format/mcp";
import QUILL from "./profile";

const { iconCount, iconSnippet, ...messages } = QUILL.messages;

const profile: McpProfile = {
  ...QUILL,
  messages,
  categories: { first: QUILL.categories.first },
};

export default profile;
