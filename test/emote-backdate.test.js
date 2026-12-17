const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
test("补发那一轮的表情跟着那一轮的时间，不记成现在", () => {
  const i = src.indexOf("const sendEmoteKw = async kw =>"), b = src.slice(i, i + 1500);
  assert.ok(/const bd = Number\(opts\.backdateTs\) \|\| 0;/.test(b) && /m\.turnId === turnId \? Math\.max/.test(b) && /last \? last \+ 1000 : bd/.test(b));
});
test("补发那一轮里别的消息（语音、照片、邀请卡……）也在写入口统一落回那会儿", () => {
  const i = src.indexOf("const pChatNext = (p, id, u) => {"), b = src.slice(i, i + 1400);
  assert.ok(/bdTurnsRef\.current\[tid\]/.test(b) && /now - bd\.at > 600000/.test(b) && /last \? last \+ 1000 : bd\.ts/.test(b));
  const r = src.indexOf("const _replyTurn = async"), t = src.indexOf('const turnId = "t_" + Date.now();', r);
  assert.ok(/bdTurnsRef\.current = Object\.assign\(\{\}, bdTurnsRef\.current, \{ \[turnId\]/.test(src.slice(t, t + 400)));
});
