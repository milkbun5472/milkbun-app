// 论坛「回复了你」重复挂到私信页、切一次多一条（群友 2026-12-03）：通知按 id 去重；私信和回复我的外层各挂 key
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
test("通知去重、两页外层各有 key", () => {
  assert.match(s, /const seenN = new Set\(\); for \(let i = forumNotices\.length - 1; i >= 0; i--\)/);
  assert.ok(s.indexOf("const seenN = new Set()") < s.indexOf("forumNotices.sort((a, b) => b.ts - a.ts);"));
  assert.match(s, /return h\("div", \{ key: "forum-pm", className: "flex-1 overflow-y-auto" \}/);
  assert.match(s, /return h\("div", \{ key: "forum-notice", className: "flex-1 overflow-y-auto" \}/);
});
