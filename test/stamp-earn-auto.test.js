// 她 2026-12-02「后来做的一堆新功能有送邮资印泥吗」→ 查出 public／duo／stay／play 四档从没接上 →「做吧，多给点」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const core = fs.readFileSync(path.join(__dirname, "../js/stamps-core.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("按调用名认档：相机给得多，聊天线下不重复记，幕后的不记", () => {
  const a = core.indexOf("const GAIN = {"), b = core.indexOf("const MAKEUP", a), c = core.indexOf("const EARN_SKIP"), d = core.indexOf("function earnFor(", c);
  const kindOf = new Function(core.slice(a, d) + "return earnKindOf;")();
  assert.equal(kindOf("相机·巡演一站"), "make"); assert.equal(kindOf("相机·真人秀一期"), "make"); assert.equal(kindOf("照相馆·拍"), "make");
  assert.equal(kindOf("查手机"), "stay"); assert.equal(kindOf("朋友圈评论"), "public"); assert.equal(kindOf("交换日记"), "duo");
  assert.equal(kindOf("另一种我们"), "play");
  ["邮票册·写剧情", "翻译", "记忆·提取", "通话小结", "单聊", "群线下", "同人文通知"].forEach(x => assert.equal(kindOf(x), "", x + " 不该记"));
  assert.match(core, /make: \[80, 80\]/);
});
test("engine 成功那一下递调用名；后台跑的、重发的在 aiOkSay 头一句就排除了", () => {
  const a = eng.indexOf("const aiOkSay = () => {"), blk = eng.slice(a, a + 600);
  assert.match(blk, /if \(bgShow \|\| \(opts && opts\.logRetry\)\) return;[\s\S]*window\.stampEarnFor\(String\(logFrom/);
  assert.match(core, /g\.stampEarnFor = earnFor;/);
});
test("漏记补发：老用户一人一次，三张十连＋8000 印泥", () => {
  assert.match(core, /if \(wasOld && !st\.seenLimited\.earn26\) \{ st\.tickets \+= 3; st\.ink \+= 3 \* INK_PER_TEN \+ 5000;/);
  assert.match(core, /st\.seenLimited\.earn26 = 1;/);
});
