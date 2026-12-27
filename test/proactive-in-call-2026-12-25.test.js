// 通着语音、视频时，到点的主动消息从电话里说，不另发一条（她 2026-12-25）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), app = R("js/app.js"), comp = R("js/components.js");
const seg = (() => { const i = app.indexOf("  const callTalkable = ("), j = app.indexOf("  const callSend = async (text, opts) => {", i); return app.slice(i, j); })();
const mk = o => { const w = { __callQuiet: () => o.quiet() }, ref = { current: o.call }, sent = []; let now = 1e6;
  const f = new Function("callRef", "laneBusy", "window", "callSend", "Date", "setTimeout", seg + "return { callTalkable, callSpeakUp, callQuietWait };")(ref, () => false, w,
    async (t, p) => { sent.push(p.nudge); ref.current = { ...ref.current, msgs: [...ref.current.msgs, { ts: now }] }; }, { now: () => now }, (fn, ms) => { now += ms; if (o.step) o.step(ref, now); Promise.resolve().then(fn); });
  return { ...f, ref, sent }; };
const call = x => Object.assign({ sessionId: "s", participants: [{ id: "a" }], msgs: [{ ts: 0 }] }, x);
test("只认跟这个人的单人通话、同一间聊天、还没说要挂", () => {
  const t = c => mk({ call: c, quiet: () => true }).callTalkable("a", "a");
  assert.equal(t(call()), true); assert.equal(t(call({ groupId: "g" })), false); assert.equal(t(call({ bye: {} })), false); assert.equal(t(call({ participants: [{ id: "b" }] })), false); assert.equal(t(call({ chatKey: "a@room" })), false); assert.equal(t(null), false);
});
test("有空当就说；她正说着就等；电话挂了交还给发消息那条路", async () => {
  let a = mk({ call: call(), quiet: () => true }); assert.equal(await a.callSpeakUp("a", "a", { why: "x" }), true); assert.deepEqual(a.sent, [{ why: "x" }]);
  let n = 0; a = mk({ call: call(), quiet: () => ++n > 5 }); assert.equal(await a.callQuietWait("a", "a", 300000), true); assert.equal(n, 6);
  a = mk({ call: call(), quiet: () => false }); assert.equal(await a.callSpeakUp("a", "a", {}), "gone"); assert.equal(a.sent.length, 0);
  a = mk({ call: call(), quiet: () => false, step: r => { r.current = null; } }); assert.equal(await a.callQuietWait("a", "a", 300000), false);
});
test("由头只拼一份；带信封、带卡的照旧发消息；长的等待排在占着聊天之前", () => {
  assert.match(app, /!opts\.bdayPrep && !\(opts\.remind && opts\.remind\.invite\) && callTalkable\(charId, chatKey\)/); assert.match(app, /why: special \? proactiveHint\.trim\(\) : ""/);
  const i = app.indexOf("  const replyNow = async ("), body = app.slice(i, i + 4000); assert.ok(body.indexOf("callQuietWait(") > 0 && body.indexOf("callQuietWait(") < body.indexOf('return bgJob("proactive", characters.find(c => c.id === charId), () => replyNow'));
  assert.match(app, /const _altOut = !_onCall && _cpNow/); assert.match(comp, /window\.__callQuiet = quiet;/);
});
