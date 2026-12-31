// 她 2026-12-31 群友：多选时给选中的气泡挂属性方便美化
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
test("单聊、群聊的消息都挂 data-sel / data-picked", () => {
  assert.equal((c.match(/"data-picked": selMode && selIds\.includes\(i\) \? "1" : "0"/g) || []).length, 2);
});
