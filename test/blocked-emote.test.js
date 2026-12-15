// 她 2026-12-01 截图：拉黑期间他发的表情变成一行「[表情] 老公在哄宝宝」→「你看看有没有别的问题」：绕开平常回复的几条旁路都走 charLinesToMsgs
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("charLinesToMsgs：认得出发成表情，包里没有的不发，字照原样", () => {
  const a = app.indexOf("  const charLinesToMsgs = ("), body = app.slice(a, app.indexOf("\n  };", a) + 4);
  const es = eng.slice(eng.indexOf("function emoteSlotWords"), eng.indexOf("\n}\n", eng.indexOf("function emoteSlotWords")) + 3);
  const slot = eng.slice(eng.indexOf("function emoteSlotOf"), eng.indexOf("\n}\n", eng.indexOf("function emoteSlotOf")) + 3);
  const em = [{ id: "e1", keyword: "老公在哄宝宝", url: "u1" }];
  const norm = s => String(s || "").replace(/[\s\[\]【】]/g, "");
  const fn = new Function("emotesForChar", "emoteNorm", "emoteMatch", "charBiLines", (eng.match(/const EMOTE_SLOT[^\n]*\n/) || [""])[0] + es + slot + body.replace(/^\s*const charLinesToMsgs = /, "return "))(
    () => em, norm, (list, kw) => list.find(e => norm(e.keyword) === norm(kw)) || null,
    // 双语那一层（charBiLines）照写入方的形状桩：没开双语就是原句原样
    (id, lines) => lines.map(w => ({ w })));
  const out = fn("c1", ["头还晕不晕？", "[表情] 老公在哄宝宝", "[表情] 不存在的表情", "把我加回来好不好"], { blocked: true });
  assert.equal(out.length, 3);
  assert.equal(out[1].kind, "emote"); assert.equal(out[1].url, "u1"); assert.equal(out[1].blocked, true);
  assert.equal(out[0].content, "头还晕不晕？"); assert.equal(out[2].content, "把我加回来好不好");
});
test("拉黑、和好、情侣邀请回话、朋友圈私信、桌面送来的、跑团私聊都走这一处", () => {
  assert.match(app, /const queueUnblockSpeech = [\s\S]{0,200}charLinesToMsgs\(charId, says/);
  assert.match(app, /charLinesToMsgs\(charId, say && say\.length \? say :/);
  assert.match(app, /charLinesToMsgs\(dmChar\.id, dm\)/);
  assert.match(app, /charLinesToMsgs\(char\.id, \[a\], \{ ts: ts \+ 1, read: false, deskTop: true \}\)/);
  assert.match(app, /onPrivate: \(charId, text\) => pChat\(charId, p => \[\.\.\.p, \.\.\.charLinesToMsgs\(charId, \[text\]/);
});
test("群里几条旁路也走这一处：楼中楼、私下传话、投票闲聊、私聊去群里说一声", () => {
  assert.match(app, /charLinesToMsgs\(spk\.id, \[txS\.slice\(0, 500\)\]/);
  assert.match(app, /charLinesToMsgs\(spk\.id, \[pairList\[di\]\]/);
  assert.match(app, /charLinesToMsgs\(spk\.id, \[say\], \{ senderId: spk\.id/);
  assert.match(app, /charLinesToMsgs\(char\.id, \[gText\], \{ senderId: char\.id/);
});
