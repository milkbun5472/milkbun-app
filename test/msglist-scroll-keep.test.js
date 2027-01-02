// 她 2027-01-02：从聊天退回消息列表，停在原来那儿
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
test("消息列表按标签记住滚到哪儿，回来接着停在那儿", () => {
  assert.match(src, /const mem = window\.__mlScroll \|\| \(window\.__mlScroll = \{\}\), k = String\(tab \|\| ""\)/);
  assert.match(src, /const on = \(\) => \{ mem\[k\] = el\.scrollTop; \};/);
});
