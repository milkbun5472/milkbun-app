const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const g = fs.readFileSync(__dirname + "/../js/auto-gate.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
// 她 2026-11-08：「你看看别的自动的要不要也改改」——一期只试一次；2026-12-07「失败一次就当这轮做过」，日程也一样
test("自动的活一期只试一次，日程也一样", () => {
  assert.match(g, /const MAX_TRIES = 1;/);
  assert.match(app, /genScheduleWeek\(j\.c, \{ from: j\.from, count: j\.count, silent: true \}\)\);/);
});
test("日程：预检和真跑同一个次数；下周已经排好就不再排", () => {
  assert.match(app, /if \(!window\.AutoGate\.due\(gateKey, weekKey\)\) return;/);
  assert.match(app, /if \(dowMon === 6 && !have\[nextMon\]\) pick\(/);
});
