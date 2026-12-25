// 电话里安静多久 TA 先开口；单聊一轮引好几条（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), app = R("js/app.js"), comp = R("js/components.js"), GQ = require("../js/group-quote.js");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
test("引用：每句挂各自那条；拆成几泡只挂头一泡；语音表情不动", () => {
  const v = { voice: "嗯" }, r = GQ.pullItems([{ text: "药吃了。你别催", quote: "吃药了没" }, "对了", { text: "周六行", quote: "周六去看电影吗" }, v, { text: "没引", quote: "null" }]);
  assert.deepEqual(r.words, ["药吃了。你别催", "对了", "周六行", v, "没引"]); assert.equal(r.marks.length, 2);
  assert.deepEqual(GQ.place(r.marks, ["药吃了", "你别催", "对了", "周六行", "", "没引"]), [{ i: 0, quote: "吃药了没" }, { i: 3, quote: "周六去看电影吗" }]);
  assert.deepEqual(GQ.place([{ head: "嗯", quote: "a" }, { head: "嗯", quote: "b" }], ["嗯", "嗯"]).map(x => x.i), [0, 1]);
  assert.deepEqual(GQ.place([{ head: "早就不在了", quote: "a" }], ["别的"]), []);
});
test("引用接进发气泡那一圈；原来整轮一条的写法照旧；坏格式兜底不漏原话", () => {
  assert.match(app, /replyTo: !recalls\.length && _quoteAt\[i\] \|\| null,/); assert.match(app, /if \(!Object\.keys\(_quoteAt\)\.length\) _quoteList\.forEach/);
  const src = cut("      const salvageWords = () => {", "      // raw 看起来是（可能坏掉的）JSON"), f = raw => new Function("raw", "window", src + "return salvageWords();")(raw, { GroupQuote: GQ });
  assert.deepEqual(f('{"word":["好",{"text":"周六行","quote":"周六去吗"}],"mood":'), ["好", "周六行"]);
  assert.deepEqual(f('{"word":["好",{"text":"周六行","quote":"周六去吗"},],"mood":'), ["好", "周六行"]);
});
test("安静够了才说；自己说了三回没人应就放慢；正忙、关着、群通话都不说", () => {
  const src = cut("  const callAloneTurns = ", "  // 能不能在电话里替主动消息开口：") + cut("  callIdleTick.current = () => {", "  useEffect(() => { const iv = setInterval(() => { if (callIdleTick.current)");
  const run = o => { const got = [], tick = { current: null }; new Function("callIdleTick", "callRef", "callTalkable", "settingsFor", "callIdleRef", "laneBusy", "window", "callSend", "Date", "setTimeout", src)(tick, { current: { sessionId: "s", participants: [{ id: "a" }], msgs: o.msgs } }, () => o.solo !== false, () => ({ callIdle: o.min }), { current: { sid: "s", t0: 0, busy: false } }, () => !!o.busy, { __callQuiet: () => o.quiet !== false }, (t, p) => { got.push(p.nudge.alone); return Promise.resolve(); }, { now: () => 1e7 }, () => {}); tick.current(); return got; };
  const ago = m => 1e7 - m * 60000, u = m => ({ role: "user", ts: ago(m) }), c = (m, t) => ({ role: "char", ts: ago(m), turnId: t });
  assert.deepEqual(run({ min: 3, msgs: [u(5), c(4, "1")] }), [0]); assert.deepEqual(run({ min: 5, msgs: [u(5), c(4, "1")] }), []); assert.deepEqual(run({ min: 0, msgs: [u(50)] }), []);
  assert.deepEqual(run({ min: 3, msgs: [u(20), c(19, "1"), c(16, "2"), c(12, "3")] }), [2]);
  const four = [u(60), c(59, "1"), c(50, "2"), c(40, "3"), c(20, "4")]; assert.deepEqual(run({ min: 3, msgs: four }), []); assert.deepEqual(run({ min: 3, msgs: four.map(m => ({ ...m, ts: m.ts - 11 * 60000 })) }), [3]);
  for (const x of [{ busy: 1 }, { quiet: false }, { solo: false }]) assert.deepEqual(run({ min: 3, msgs: [u(9), c(8, "1")], ...x }), []);
});
test("设置存得住", () => { assert.match(app, /callIdle: Math\.max\(0, Math\.min\(120, Number\(s\.callIdle\) \|\| 0\)\)/); assert.match(comp, /\n      callIdle,\n/); assert.ok(R("js/assistant-extras.js").includes('key: "callIdle"')); });
