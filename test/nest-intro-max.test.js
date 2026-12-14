// 小窝「说两句」：输入框上限照 INTRO_MAX 走，不再写死 200（后端同名常量收一样多）
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");

test("INTRO_MAX 是 1000，说两句那个框用它当上限，标签上写着", () => {
  const m = src.match(/const INTRO_MAX = (\d+);/);
  assert.ok(m);
  assert.strictEqual(Number(m[1]), 1000);
  const call = (src.match(/field\(intro, setIntro,[^)]*\)/) || [""])[0];
  assert.ok(call.includes("INTRO_MAX"), "说两句的框用 INTRO_MAX 当上限");
  assert.ok(!/\b200\b/.test(call), "不再写死 200");
});
