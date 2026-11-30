const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("温泉期画面说明要景别拉开（她 2026-11-29）", () => {
  const s = fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8");
  assert.match(s, /镜头往后退一些，常用中景和全景，看得见这一刻身在什么地方，人在环境里，不总是胸口以上的近照。/);
  assert.ok(!/景别多拉开|汤池、雪/.test(s));
});
