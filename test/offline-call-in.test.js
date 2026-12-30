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
  assert.match(app, /await startGroupOffline\(g\.id, \{ opening, _host: g \}\)/);
  assert.ok(!/callInOffline[\s\S]{0,3000}endOffline\(/.test(app.slice(app.indexOf("const callInOffline"), app.indexOf("const startSpaceMeet"))), "不该结束原来那场");
});
test("界面：点名字那一排有叫人来，能选纯群聊或空间", () => {
  assert.match(cmp, /"data-wk": "offcallin"/);
  assert.match(cmp, /\[\["group", "纯群聊"/);
  assert.match(cmp, /callIn\.go\(callIds, callDest\)/);
});

test("被叫来的人自己开着的单人线下也一起带", () => {
  assert.match(app, /\.sort\(\(x, y\) => x\.ts - y\.ts\)/);
  assert.match(app, /按时间先后是这样/);
});

test("接着用的群正开着群线下：接进那一场，不另开把它扔掉", () => {
  assert.match(app, /if \(liveG\) \{ pGOffline\(g\.id, list => list\.map/);
});
