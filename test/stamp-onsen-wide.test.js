const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("温泉期画面说明要景别拉开（她 2026-11-29）", () => {
  const s = fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8");
  assert.match(s, /景别多拉开一点：看得见汤池、雪、屋檐和灯这些，人在景里，不总是胸口以上的近照。/);
});
