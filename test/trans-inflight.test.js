const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
test("同一句同时要翻只打一次；翻失败的五分钟内不自动再打，重译照打", async () => {
  const i = s.indexOf("const _transInflight"), j = s.indexOf("async function _translateToZhRun");
  let calls = 0, fail = false;
  const mk = new Function("transCacheGet", "_translateToZhRun", s.slice(i, j) + "; return translateToZh;");
  const f = mk(() => null, async () => { calls++; await new Promise(r => setTimeout(r, 10)); if (fail) throw new Error("x"); return { zh: "好", by: "模型" }; });
  await Promise.all([f("hi", "en"), f("hi", "en"), f("hi", "en")]);
  assert.strictEqual(calls, 1);
  fail = true; calls = 0;
  await f("bye", "en").catch(() => {}); await f("bye", "en").catch(() => {});
  assert.strictEqual(calls, 1, "失败后不自动再打");
  await f("bye", "en", { fresh: true }).catch(() => {});
  assert.strictEqual(calls, 2, "重译照打");
});
