const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("论坛整页挂单聊那个 useBrowserKbPad：键盘弹起时底下垫出被压住的那截", () => {
  const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok(ui.includes('const forumKbRef = typeof useBrowserKbPad === "function" ? useBrowserKbPad() : null;') && ui.includes('ref: forumKbRef, "data-wk": "forumpage"'));
});
