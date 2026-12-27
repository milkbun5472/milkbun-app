const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const cmp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
test("通话转账：卡落聊天带 inCall，通话里只留 ev 指针", () => {
  assert.match(app, /postCharTransfer\(char\.id, Number\(tf\.amount\), String\(tf\.note \|\| ""\), \{ inCall: cur\.sessionId \}\)/);
  // 她发的：不加新按钮，缩小通话从聊天加号里发，pChat 认出正在通话就挂指针
  assert.match(app, /const out = n\.map\(m => _ccAdd\.includes\(m\) \? \{ \.\.\.m, inCall: sid \} : m\);/);
  // 单聊、群聊共用 callEchoInto（2026-12-21 群聊电话也互通）
  assert.ok(app.includes("n = callEchoInto(n, pl, _cc => !_cc.groupId") && app.includes("n = callEchoInto(n, pl, _cc => String(_cc.groupId) === String(id)"));
  assert.ok(app.includes("gcChat.filter(m => !(m && m.inCall === cur.sessionId))"));
  assert.doesNotMatch(cmp, /calltfkey/);
  assert.match(cmp, /m\.ev === "transfer"/);
  assert.match(cmp, /m\.inCall \? " · 通话中" : ""/);
});
test("挂断时通话卡插到通话中转账单前面", () => {
  assert.match(app, /p\.findIndex\(x => x && x\.inCall === cur\.sessionId\)/);
});
test("通话中不另发主动消息（单人的改在电话里说），电话里她开口也把想念清零", () => {
  assert.match(app, /if \(_onCall && !callTalkable\(cid\)\) \{[^}]*continue; \}/);   // 2026-12-25：单人通话到点在电话里开口；群通话照旧不插
  assert.match(app, /gid \? _cc\.groupId === gid : !_cc\.groupId/);
  assert.match(app, /m\.kind !== "callend"\) continue;\s*const u = \[\.\.\.\(m\.log \|\| \[\]\)\]\.reverse\(\)\.find\(otherIn\);/);
});
