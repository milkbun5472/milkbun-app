// 她 2026-12-29：主动消息条条都在点她安静——恢复原来的写法，只加一句不提她多久没来找你
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("隔一阵主动开口：不提她多久没来找你；试过的那几句撤了", () => {
  assert.match(app, /"不提 Ta 多久没来找你、多久没说话。\\n"/);
  assert.ok(!app.includes("隔得久了，就直接开个新话头"));
  assert.ok(!app.includes("不当成刚刚还在说的话直接往下接"));
});

test("重写主动开口那一轮照主动那条路重写；隔久了开新话头那句放最后", () => {
  assert.match(app, /saveJSON\("x_proTurns", pt\.concat\(\[turnId\]\)\.slice\(-60\)\)/);
  assert.match(app, /const wasProactive = !!turnId && \(loadJSON\("x_proTurns", \[\]\) \|\| \[\]\)\.indexOf\(turnId\) >= 0;/);
  assert.match(app, /\.\.\.\(wasProactive \? \{ proactive: true, _bg: true \} : \{\}\)/);
  assert.match(app, /上回聊的那件事已经过去了：这次开一个新的话头/);
});

test("她按回复让他先开口、隔了很久没新消息，也照隔久了开新话头", () => {
  assert.match(app, /const longGapHint = !_noClockPro && \(opts\.proactive \? proactiveFreshStart : contMode && !firstWord\) && _gapH >= 6/);
});
