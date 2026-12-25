// 群单独挑线路（她 2026-11-04「群聊能设专线吗」）：群聊／出戏／投票／通话走 groupApiFor，群线下走 groupOfflineApiFor
const test = require("node:test");
const assert = require("node:assert/strict");
const R = f => require("fs").readFileSync(require("path").join(__dirname, "..", "js", f), "utf8");
const a = R("app.js"), c = R("components.js");
test("选路：群自己那格，没挑落回全局", () => {
  // 2026-12-08 起读 routeLiveRef 里此刻的设置（后台排着写的中途换线路也跟着换）；没挑还是落回全局
  assert.match(a, /const groupApiFor = gid => \{ const L = routeLiveRef\.current; return pickRouteLive\(\(L\.groupSettings\[gid\] \|\| gsFor\(gid\) \|\| \{\}\)\.apiId, L\.active\); \};/);
  assert.match(a, /const groupOfflineApiFor = gid => \{ const L = routeLiveRef\.current, s = L\.groupSettings\[gid\] \|\| gsFor\(gid\) \|\| \{\}; return s\.offlineApiId === OFFLINE_ROUTE_GLOBAL \? L\.offlineActive : pickRouteLive\(s\.offlineApiId \|\| s\.apiId, L\.offlineActive\); \};/);
});
test("六处都换过去了", () => {
  assert.match(a, /callAI\(groupApiFor\(groupId\), system \+ mcpToolHint/);
  assert.equal((a.match(/oocAskGroup\(group(Offline)?ApiFor\(groupId\)/g) || []).length, 2);
  assert.match(a, /callAI\(groupApiFor\(groupId\), system, voteMsgs/);
  assert.match(a, /callAI\(groupApiFor\(cur\.groupId\), sys \+ callBiHint/);
  assert.match(a, /generateOfflineGroup\(groupOfflineApiFor\(group\.id\)/);
});
test("群设置能挑、能存", () => {
  assert.match(c, /onSave\(\{ apiId: gApiId, offlineApiId: gOffApiId,/);
  assert.match(c, /"data-wk": "gsroute"/); assert.match(c, /"data-wk": "gsrouteoff"/);
  assert.match(R("theme-studio.js"), /"gsroute"/);
});
test("通话那一段里没有 groupId 这个名字，只有 cur.groupId（群友 2026-12-25：群通话回复失败 groupId is not defined）", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8"), i = src.indexOf("  const callSend = async (text, opts) => {"), seg = src.slice(i, src.indexOf("  const endCall = ", i));
  const bad = seg.split("\n").map(l => l.replace(/\/\/.*$/, "")).filter(l => /(^|[^.\w$])groupId(?!\s*:)/.test(l)); assert.deepEqual(bad, []);
});
