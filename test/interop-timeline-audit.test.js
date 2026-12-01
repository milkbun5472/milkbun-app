// 审计 2026-11-20（她：「你看看记忆互通和上下文拼进来的时间线有没有bug」）修掉的几处
const test = require("node:test"), assert = require("node:assert/strict");
const ap = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
const body = (start, end) => { const i = ap.indexOf(start); return ap.slice(i, ap.indexOf(end, i + start.length)); };
test("群线下的线上前情不再用不存在的 char，时间用群自己那只钟", () => {
  const b = body("const groupOnlinePrelude = ", "const crossRecentFor = ");
  assert.doesNotMatch(b, /char\.id/);
  assert.match(b, /fmtStampAI\(x\.startTs \|\| x\.endTs, "g:" \+ groupId\)/);
});
test("一个判断管群能不能流到某人那儿：互通、不互通频道、平行房间、面具、见面群", () => {
  const b = body("const groupFlowsTo = ", "const herNameIn = ");
  assert.match(b, /memoryInterop/); assert.match(b, /chSolo/); assert.match(b, /parallel/); assert.match(b, /groupMaskKey/); assert.match(b, /chHidden/);
  for (const k of ["groupOfflineEcho: (() =>", "const _myGroups = ", "const dateAlbumFor = ", "const crossRecentFor = "]) assert.ok(ap.slice(ap.indexOf(k), ap.indexOf(k) + 4000).includes("groupFlowsTo("), k);
});
test("群里她的名字照这个群戴的面具；照片空字也算一句；小频卡片不算谁说的", () => {
  const b = body("const crossRecentFor = ", "const groupNamedByNote = ");
  assert.match(b, /const uNameG = herNameIn\(g\.id\)/);
  assert.match(b, /m\.kind === "photo" \? "\[照片"/);
  assert.match(b, /m\.kind === "spacebot"/);
});
test("群线下近况跟线上同一条规矩：封闭群只带入群前私聊", () => {
  assert.match(ap, /const lines = \[ownMem, _open \? crossRecentFor\(id\) : _pre\]/);
});
test("频道里私密段不再重复带同空间别的频道", () => {
  assert.match(ap, /excludeGroups: \(\(\) => \{ if \(typeof groupsRef === "undefined"\) return null;/);
});

// 群友 2026-12-01「话都是断的」→ 她「群线下处理为什么不是跟单聊线下一种处理」：三处线下都走公共那份压法
test("线下拍子只有一种压法：单聊线下、私聊里的群线下、群里的单人线下都走 offlineBeatDigest", () => {
  const app = ap;
  assert.equal((app.match(/const offlineBeatDigest = /g) || []).length, 1, "压法又写了第二份");
  assert.equal((app.match(/const splitSents = /g) || []).length, 1);
  assert.match(app, /const offlineBeatsText = \(msgs, budget, lineOf\) =>/);
  const a = app.indexOf("groupOfflineEcho: (() =>"), blk = app.slice(a, app.indexOf("}).filter(Boolean).join", a));
  assert.ok(a > 0 && !/\.slice\(0, 70\)/.test(blk));
  assert.match(blk, /offlineBeatsText\(msgs,/); assert.match(blk, /s\.summary/);
  const c = app.slice(app.indexOf("const crossRecentFor = "), app.indexOf("const groupNamedByNote"));
  assert.match(c, /offlineBeatDigest\(b\.text\)/);
  // 公共那份要排在 ctxFor 前面：渲染时被叫到也不撞先后
  assert.ok(app.indexOf("const offlineBeatDigest = ") < app.indexOf("groupOfflineEcho: (() =>"));
});
test("公共压法真跑：最近几拍原文、更早的只留对话，预算装不下就停", () => {
  const k0 = ap.indexOf("  const OFF_EXCERPT = 70;"), k1 = ap.indexOf("  const [memCfg", k0) > 0 ? -1 : ap.indexOf("  };\n", ap.indexOf("const offlineBeatsText = ")) + 5;
  const fn = new Function("memCfgRef", ap.slice(k0, k1) + "return offlineBeatsText;")({ current: { offVerbatim: 2 } });
  const beat = (i) => ({ role: "assistant", ts: i, content: "窗外下着雨，灯很暗。他把杯子推过去。「第" + i + "拍的话。」她没接。墙上的影子晃了一下。" });
  const msgs = [1, 2, 3, 4, 5].map(beat), r = fn(msgs, 160, (m, t) => t);
  const lines = r.text.split("\n");
  assert.ok(lines[lines.length - 1].indexOf("窗外下着雨") >= 0 && lines[lines.length - 2].indexOf("窗外下着雨") >= 0, "最近两拍要原文");
  assert.ok(lines.length < 2 || lines.slice(0, -2).every(l => l.indexOf("窗外下着雨") < 0 && l.indexOf("拍的话") >= 0), "更早的只留对话前后");
  assert.ok(r.used <= 160);
});
