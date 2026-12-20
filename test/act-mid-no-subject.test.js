const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("话中间那几行动描不进状态卡：主语可省，不必每项拿「我」开头", () => {
  const e = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
  const m = e.match(/const ACT_MID_RULE = "([^\n]*)";/); assert.ok(m);
  assert.ok(m[1].includes("这一项不进状态卡，主语可以省") && !m[1].includes("写法跟 action 那一格一样"));
});
