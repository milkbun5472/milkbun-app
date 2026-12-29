// 群友 2026-12-29：你画我猜同一个词连着出两回，卡住
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const g = fs.readFileSync(path.resolve(__dirname, "..", "js/games.js"), "utf8");
test("出过的词（去掉空格算同一个）不再出；猜的人不避开前面的答案", () => {
  const i = g.indexOf("const pickWord = function (usedNow)"), b = g.slice(i, g.indexOf("};", i) + 2);
  const pick = new Function("pool", "DRAW_BUILTIN", "Math", "return " + b.replace(/^const pickWord = /, "").replace(/;$/, ""))({ words: ["猫", " 猫 ", "狗"] }, [], { floor: Math.floor, random: () => 0 });
  for (let k = 0; k < 5; k++) assert.equal(pick(["猫"]), "狗");
  assert.match(g, /别因为前面猜过就避开/);
});
