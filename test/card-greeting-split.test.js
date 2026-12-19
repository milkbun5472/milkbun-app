const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("导入角色卡：开场白按「名字:」和换行拆句，导入时一行一条消息", () => {
  const src = rd("js/screens.js"); const m = src.match(/function cardSplitGreeting[\s\S]*?\n}\n/)[0];
  const f = new Function(m + "; return cardSplitGreeting;")();
  assert.strictEqual(f("Riley: hiii it's rileyRiley: from today", "Riley"), "hiii it's riley\nfrom today");
  assert.strictEqual(f("*推门*\n\n你来了", "林"), "*推门*\n你来了");
  // 卡名是全名或中文名，句子前只写 Riley：也要拆
  assert.strictEqual(f("Riley: a.Riley: b", "Riley Chen"), "a.\nb");
  assert.strictEqual(f("Riley: a.Riley: b", "莱莉"), "a.\nb");
  assert.strictEqual(f("时间: 晚上\n你来了", "林"), "时间: 晚上\n你来了");
  assert.ok(src.includes("out.greeting = cardSplitGreeting("));
  assert.ok(rd("js/app.js").includes('String(parsed.greeting).split(/\\n+/)'));
});
