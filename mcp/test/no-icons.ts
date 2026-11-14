// Run by the no-icons test (protocol.test.ts) in its own process, with the aliases pointing at Quill's export without
// its Icon entry and at profile-no-icons.ts: prints what the tools answer, as JSON, for the test to check.

import { ICONS, ICON_NAMES } from "../src/data";
import { CATEGORIES, TOOLS, getComponent, listComponents, search } from "../src/tools";

console.log(
  JSON.stringify({
    icons: ICONS ?? null,
    iconNames: ICON_NAMES,
    categories: CATEGORIES,
    tools: TOOLS.map((t) => t.name),
    list: listComponents(),
    listIcons: listComponents("Icon"),
    icon: getComponent("Icon"),
    star: getComponent("Icon/star"),
    bareStar: getComponent("star"),
    push: getComponent("PushButton"),
    search: search("star push"),
  })
);
