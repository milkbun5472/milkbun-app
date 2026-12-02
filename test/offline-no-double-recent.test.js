// 线下这一枪不再挂【最近对话】（群友 2026-12-02：平常 80k，有时冲到 150k）：时间线已经把这场线下＋线上私聊当对话消息发了，
//   这一块是同一批话第二遍。言秋那条线、「带入线上私聊」设成 0 的照旧挂（线上那半只能靠它）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("genOfflineFrom 只在真重复时清掉 recentChat", () => {
  const g = app.slice(app.indexOf("const genOfflineFrom = async"), app.indexOf("const genOfflineFrom = async") + 6000);
  assert.match(g, /if \(!settingsFor\(charId\)\.engineerEyes && Math\.max\(0, Number\(osFor\(charId\)\.onlineCtxN \?\? settingsFor\(charId\)\.ctxN \?\? 50\)\) > 0\) oCtx = \{ \.\.\.oCtx, recentChat: "" \};/);
  // 跟时间线那头带不带线上私聊是同一个判据
  assert.match(app, /const _onlineInterlude = \(settingsFor\(charId\)\.engineerEyes \|\| !_onlineCtxN\) \? \[\]/);
  assert.match(app, /const _onlineCtxN = Math\.max\(0, Number\(osFor\(charId\)\.onlineCtxN \?\? settingsFor\(charId\)\.ctxN \?\? 50\)\);/);
});
