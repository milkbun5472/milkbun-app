// 她 2026-12-30：单人线下叫人来，变成群线下；可选纯群聊或放进已有空间当频道
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), cmp = R("js/components.js");
test("叫人来走群线下原有那套，原来那场留着", () => {
  assert.match(app, /const callInOffline = async \(charId, scopeKey, ids, dest\) =>/);
  assert.match(app, /createChannel\(\{ \.\.\.sp, memberIds:/);
  assert.match(app, /callInPendingRef\.current\[g\.id\] = \{ prelude, opening \}/);
  assert.ok(!/callInOffline[\s\S]{0,3000}endOffline\(/.test(app.slice(app.indexOf("const callInOffline"), app.indexOf("const startSpaceMeet"))), "不该结束原来那场");
});
test("界面：点名字那一排有叫人来，能选纯群聊或空间", () => {
  assert.match(cmp, /"data-wk": "offcallin"/);
  assert.match(cmp, /\[\["group", "纯群聊"/);
  assert.match(cmp, /callIn\.go\(callIds, callDest\)/);
});

test("被叫来的人自己开着的单人线下也一起带", () => {
  assert.match(app, /\.sort\(\(x, y\) => x\.ts - y\.ts\)/);
  assert.match(app, /按时间先后最近是这样/);
});

test("接着用的群正开着群线下：接进那一场，不另开把它扔掉", () => {
  assert.match(app, /if \(liveG\) \{\n      pGOffline\(g\.id, list => list\.map/);
});

test("第二轮：那几拍只给他们看、被叫走的人落旁白、先进设置页、关系近的在前、小房间不给", () => {
  const eng = R("js/engine.js");
  assert.match(eng, /【大家碰头之前·各自那几场线下】/);
  assert.match(app, /被叫走了，去跟 " \+ me0\.name \+ " 他们碰头/);
  assert.match(app, /const _callIn = callInPendingRef\.current\[groupId\]/);
  assert.match(app, /callIn: offlineRoomId !== "main" \? null/);
  assert.match(app, /sort\(\(x, y\) => x\.t - y\.t \|\| x\.i - y\.i\)/);
});

test("群线下往期能看到碰头之前那几拍", () => {
  assert.match(cmp, /"data-wk": "offcallprelude"/);
});
