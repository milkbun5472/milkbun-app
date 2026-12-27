// 线下这一枪不再重复挂【最近对话】（群友 2026-12-02：平常 80k，有时冲到 150k）——但不能接不上（她：「你再认真看一遍」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const g = app.slice(app.indexOf("const genOfflineFrom = async"), app.indexOf("const genOfflineFrom = async") + 12000);
test("只在真重复时清：这一场写起来了、不是言秋、时间线里带着线上私聊", () => {
  assert.match(g, /const _offStarted = \(workSess\.msgs \|\| \[\]\)\.some\(m => m && m\.role === "char"\);/);
  assert.match(g, /if \(_offStarted && !settingsFor\(charId\)\.engineerEyes && Math\.max\(0, Number\(osFor\(charId\)\.onlineCtxN \?\? settingsFor\(charId\)\.ctxN \?\? 50\)\) > 0\) oCtx = \{ \.\.\.oCtx, recentChat: "", talkInMessages: true \};/);
  // 跟时间线带不带线上私聊同一个判据
  assert.match(g, /const _onlineInterlude = \(settingsFor\(charId\)\.engineerEyes \|\| !_onlineCtxN\) \? \[\]/);
});
test("时间线自己摊开通话、尊重「不进上下文」，【最近对话】清掉后这两样不丢", () => {
  assert.match(g, /contextAllowsMessage\(m\) && \(m\.role !== "system" \|\| m\.kind === "callend"\)/);
  assert.match(g, /const log = m\.kind === "callend" && Array\.isArray\(m\.log\)/);
});
test("「别否认自己说过的话」那条照挂", () => {
  assert.match(eng, /\(!ctx\.notRoleplay && recentChat && recentChat\.trim\(\) \|\| !ctx\.notRoleplay && ctx\.talkInMessages\)\) parts\.push\("【对话连贯·别否认自己说过的话】"/);
});
