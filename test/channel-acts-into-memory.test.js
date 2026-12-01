// 她 2026-12-01「自动总结记忆库记的时候要可以记他们便签文件之类的干过啥」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("群自动总结把同一段时间里频道干过的事（chlink／chfile）一起送去", () => {
  assert.match(app, /m\.role === "system" && \(m\.kind === "chlink" \|\| m\.kind === "chfile"\) && m\.content && Number\(m\.ts \|\| 0\) >= _t0/);
  assert.match(app, /summarizeGroup\(sumRoute\(active\), \{ profile \}, _sumIn\)/);
});
test("总结时那几行标成【频道里】，不当成谁说的话", () => {
  const a = eng.indexOf("async function summarizeGroup"), body = eng.slice(a, eng.indexOf("\n}", a));
  const ctx = { profile: { name: "Lisa" } };
  let sent = "";
  const fn = new Function("callAI", "gameChatText", "gameChatSummaryContext", body.replace("async function summarizeGroup", "return async function") + "\n}")(async (p, sys) => (sent = sys, "ok"), m => m.content, () => "");
  return fn(null, ctx, [{ role: "assistant", senderName: "陆衍", content: "贴好了" }, { role: "system", kind: "chlink", content: "你往墙上贴了张便利贴：「周五吃火锅」" }]).then(() => {
    assert.ok(sent.indexOf("【频道里】Lisa往墙上贴了张便利贴：「周五吃火锅」") > 0, sent.slice(-200));
  });
});
test("他们贴便利贴、写一句、置顶时，提示行带上写了什么", () => {
  assert.match(app, /_say\(spk\.name \+ " 往墙上贴了张便利贴：「" \+ String\(item\.note\.text\)/);
  assert.match(app, /_say\(spk\.name \+ " 置顶了一句：「"/);
  assert.match(app, /_say\(spk\.name \+ " 在墙上一张便利贴上写了一句：「"/);
});
test("主屏贴纸上她写的字原样摆，不挂译文", () => {
  const c = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8");
  const a = c.indexOf("function HomeSticker({ s, t, preview })"), blk = c.slice(a, c.indexOf("function HomeStickerLayer(", a));
  assert.ok(a > 0 && !/transShow/.test(blk));
});
