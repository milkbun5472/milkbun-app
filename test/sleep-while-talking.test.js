// 她 2026-12-29：正聊着到点就变成困了、被吵醒——聊着就不算睡着，也不催睡
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("最近半小时还在说话：睡着、快睡了都算还没睡（lateawake）", () => {
  assert.match(app, /const TALK_KEEP_MS = 30 \* 60000;/);
  assert.match(app, /if \(charAwakeState\(char\) === "asleep"\) return talkingNow\(char\) \? "lateawake" : "asleep";/);
  assert.match(app, /st\.phase === "drowsy" && talkingNow\(char\) \? "lateawake" : st\.phase/);
});
test("还没睡那段不催睡；快睡了也不催；顶上显示还没睡", () => {
  const i = app.indexOf("lateawake: "), seg = app.slice(i, i + 400);
  assert.match(seg, /不催她睡觉/);
  assert.match(app, /drowsy: "【此刻你快睡了】[\s\S]{0,400}不催她睡觉/);
  assert.match(app, /title: "还没睡，在跟你聊"/);
});

test("群里聊着也算，小房间不算（平行世界）", () => {
  const i = app.indexOf("const talkingNow = char =>"), b = app.slice(i, app.indexOf("\n  };", i));
  assert.ok(!b.includes("::room::"), "小房间又算进去了");
  assert.match(app, /\(g\.memberIds \|\| \[\]\)\.map\(String\)\.includes\(String\(char\.id\)\) && fresh\(\(groupChatsRef\.current \|\| \{\}\)\[g\.id\]/);
});
