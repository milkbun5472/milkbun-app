// 邮票册写卡：任务里的「他」照角色性别换掉（群友 2026-12-07 女角色 SSR 写成「他」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
global.window = {}; require("../js/character-pronoun.js"); window.CharacterPronoun = global.CharacterPronoun || window.CharacterPronoun;
const line = s.match(/  const stampHe = [^\n]*\n/)[0];
const stampHe = eval("(" + line.replace(/^\s*const stampHe = /, "").replace(/;\s*$/, "") + ")");
assert.strictEqual(stampHe({ name: "林夏", gender: "女" }, "把他往年的样子画出来，他们都在"), "把林夏往年的样子画出来，他们都在");
assert.strictEqual(stampHe({ name: "沈清和", gender: "男" }, "他本人"), "他本人");
assert.strictEqual(stampHe({ name: "阿砚", gender: "" }, "他本人"), "他本人", "没存性别的老角色照旧");
assert.strictEqual((s.match(/runProbe\(offlineApiFor\(char\.id\), stampCtx\(/g) || []).length, 1, "写卡的调用都走 stampRun");
console.log("ok stamp-gender-task");
