// 她 2027-01-02「我的邮票册选了20% 然后我抽了33张都没有」
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8"), co = R("js/stamps-core.js"), st = R("js/stamps.js");
const a = co.indexOf("  const RATE = {"), b = co.indexOf("  const SSR_LEVELS"), i = co.indexOf("  const ssrLevelOf"), j = co.indexOf("  // 求情：");
const { roll, lv } = new Function(co.slice(a, co.indexOf("\n", b) + 1) + "const SR_EVERY = 10, BDAY = {};" + co.slice(i, j) + "return { roll: rollRarity, lv: ssrLevelOf };")();
test("三档都不会超过自己的保底；20% 连着 15 抽内必出", () => {
  for (const [rate, hard] of [[0, 60], [0.1, 30], [0.2, 15]]) { assert.equal(lv(rate).hard, hard); const s = { pulls: 0, sinceSSR: 0, sinceSR: 0 }; let run = 0, most = 0;
    for (let k = 0; k < 40000; k++) { run++; if (roll(s, { ssrRate: rate }) === "SSR") { most = Math.max(most, run); run = 0; } } assert.ok(most <= hard, rate + " 最长 " + most); }
});
test("攒了 33 抽再调到 20%，下一抽就出", () => assert.equal(roll({ pulls: 33, sinceSSR: 33, sinceSR: 1 }, { ssrRate: 0.2 }, () => .99), "SSR"));
test("限定池也照设的那一档抽，页面上的保底数跟着算（她「要」）", () => {
  assert.match(st, /C\(\)\.rollRarity\(s, \{ ssrRate: opt\.ssrRate \}\)/); assert.doesNotMatch(st, /lim \? null : \{ ssrRate/);
  assert.match(st, /ssrLevelOf\(opt\.ssrRate\), ssrLeft = ssrLv\.hard/); });
