const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("账本每栏留 30（群友 2026-11-29）", () => {
  const s = fs.readFileSync(__dirname + "/../js/phone.js", "utf8");
  assert.match(s, /tally: \{ debts: 30, policies: 30, statements: 30, treasures: 30, appraisals: 30 \}/);
});
