const test = require("node:test"), assert = require("node:assert");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/components.js"), "utf8");
test("朋友圈新消息栏的头像连配角一起认", () => {
  const i = src.indexOf('"data-wk": "momnews"');
  const body = src.slice(i, i + 2500);
  assert.equal((body.match(/\(allChars \|\| characters \|\| \[\]\)\.find/g) || []).length, 2);
});
