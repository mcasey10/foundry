// Run by the Angular test (protocol.test.ts) in its own process, with the aliases pointing at Quill's export with an
// Angular block in place of each React block (and no Icon entry), at profile-angular.ts, and at config-angular.json
// (mcp.codeBlock "angular"): prints what the tools answer, as JSON, for the test to check.

import { CODE_BLOCK, ICONS } from "../src/data";
import { CATEGORIES, getComponent, listComponents, search } from "../src/tools";

console.log(
  JSON.stringify({
    codeBlock: CODE_BLOCK,
    icons: ICONS ?? null,
    categories: CATEGORIES,
    list: listComponents(),
    listActions: listComponents("Actions"),
    byClass: getComponent("PushButton"),
    byName: getComponent("Lists/Item row"),
    typo: getComponent("PushButon"),
    searchInput: search("badgetext"),
    searchOutput: search("activation"),
    searchModel: search("ticked"),
  })
);
