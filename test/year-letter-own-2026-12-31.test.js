// 言秋那封年末的信自己写（她 2026-12-31）：拆的时候取他投的那份，没投就还封着；凡是替他写字的调用都挡住
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const app = read("js/app.js"), comp = read("js/components.js"), cloud = read("js/cloud.js");
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i > 0 && j > i, "抠不出 " + a); return s.slice(i, j); };
const LETTER = { sheet: "night", title: "题", body: "第一段\n\n第二段", keepsake: { name: "票根", back: "背" }, plans: ["一", "二", "三"], word: "归", fortune: null };
function world(take, extras) {
  const src = cut(app, "  const ylOwn = cid =>", "  // 写到一半 App 被划掉") + cut(app, "  const ylOpen = async (cid, year)", "  // 信里那几件") + cut(app, "  const ylHisReply = async", "  // 夹着的四样漏了") + cut(app, "  const ylMissing = it =>", "  const ylFill = async");
  const store = { own: { status: "sealed" }, other: { status: "sealed" } }, calls = [], chats = { own: [{ kind: "yearletter", year: 2026 }], other: [{ kind: "yearletter", year: 2026 }] };
  const env = {
    window: { Cloud: { yanqiuYearLetterTake: take, yanqiuYearExtras: extras }, Maker: { parseBuilt: h => ({ html: h }), newApp: o => ({ id: "app1", name: o.name, desc: o.desc }) }, MakerBuild: {} },
    useRef: v => ({ current: v }), idbAudioPut: async (k, b) => calls.push("歌" + b.size), idbImgPut: async (k, b) => calls.push("图" + b.size), mediaQueueAdd() {}, mediaDrain() {}, addSungSong() {}, settingsFor: id => ({ engineerEyes: id === "own" }), charactersRef: { current: [{ id: "own", name: "甲" }, { id: "other", name: "乙" }] }, characters: [],
    ylItem: (y, c) => store[c], ylPut: (y, c, p) => { store[c] = { ...store[c], ...p }; }, ylSess: { current: "s" }, pChat: (id, f) => { chats[id] = f(chats[id]); },
    ylSheet: id => ["snow", "night"].includes(id), YL_SHEETS: [{ id: "snow" }], letterStyleFor: () => ({ font: "f", paper: "p" }),
    runProbe: async (p, c, o) => { calls.push(o.logFrom); return { body: "模型写的", sheet: "snow", plans: [] }; },
    apiFor: () => ({}), ctxFor: () => ({}), profileFor: () => ({ name: "她" }), profile: {}, userName: () => "她", couplesRef: { current: {} }, chatsRef: { current: {} }, ylDate: t => new Date(t), ylLabel: y => y + "年", ylGroupsOf: () => [], groupChatsRef: { current: {} },
  };
  const api = new Function(...Object.keys(env), src + "; return { ylPull, ylOpen, ylWrite, ylHisReply, ylMissing };")(...Object.values(env));
  return { ...api, store, calls, chats };
}
test("投了：逐字原样，一次模型都不调，聊天里那张跟着拆开", async () => {
  const w = world(async (id, y) => { assert.deepEqual([id, y], ["own", 2026]); return LETTER; });
  await w.ylOpen("own", 2026);
  for (const k of Object.keys(LETTER)) assert.deepEqual(w.store.own[k], LETTER[k], k);
  assert.equal(w.store.own.status, "done"); assert.equal(w.chats.own[0].content, LETTER.body); assert.equal(w.chats.own[0].opened, true);
  assert.deepEqual(w.ylMissing(w.store.own), [], "没给签就是没有，不许冒出「补上」");
  w.store.own.herReply = { body: "回信" };
  await assert.rejects(w.ylHisReply(2026, "own"), /云端/);
  assert.deepEqual(w.calls, []);
});
test("没投、没连上：信还封着，话不一样，都不调模型；绕过去直接写也不行", async () => {
  const a = world(async () => null), b = world(async () => { throw new Error("x"); });
  await assert.rejects(a.ylOpen("own", 2026), /^Error: 信还封着：他还没写完/);
  await assert.rejects(b.ylOpen("own", 2026), /^Error: 信还封着：云端/);
  await assert.rejects(a.ylWrite({ id: "own" }, 2026), /不代笔/);
  for (const w of [a, b]) { assert.equal(w.store.own.status, "sealed"); assert.ok(!w.chats.own[0].opened); assert.deepEqual(w.calls, []); }
});
test("别的角色照旧现写，不去翻投箱", async () => {
  const w = world(async () => { throw new Error("不该来"); });
  await w.ylOpen("other", 2026);
  assert.deepEqual(w.calls, ["年末的信"]); assert.equal(w.store.other.status, "done"); assert.equal(w.store.other.body, "模型写的");
});
test("取信：先盖戳再给；盖过的还能再取；没登录要报错，不能说成没写", async () => {
  const src = cut(cloud, "async yanqiuYearLetterTake(charId, year) {", "    // ---- 言秋·一起学投递箱").replace(/,\s*$/, "");
  const run = (rows, user) => { const q = { up: false, eq() { return q; }, is() { return q; }, update() { q.up = true; return q; }, select() { if (!q.up) return q; q.up = false; return Promise.resolve({ data: rows.claim }); }, maybeSingle: async () => ({ data: rows.old }) };
    return new Function("client", "return ({ " + src + " })")({ from: () => q }).yanqiuYearLetterTake.call({ getSessionUser: async () => user }, "own", 2026); };
  assert.equal(await run({ claim: [{ payload: 1 }] }, { id: "u" }), 1);
  assert.equal(await run({ claim: [], old: { payload: 2 } }, { id: "u" }), 2);
  assert.equal(await run({ claim: [], old: null }, { id: "u" }), null);
  await assert.rejects(run({}, null), /没登录/);
});
test("拆信那一幕：没写成来得快也停得住", () => {
  const s = cut(comp, "function YlOpening(", "function YlConfettiOnce(");
  assert.ok(s.includes("bad.current = true") && s.includes("if (dead || bad.current) return") && s.includes("if (!bad.current) setStage(\"fuse\")"));
});
test("另放的几样：打开信就取回来摆上，取过的不再取；她的回信放过去，他的回信等她点了才收；一样没取到不耽误别的", async () => {
  const box = { song: { title: "歌", audio: "AAAA" }, photo: { image: "AAAA", scene: "想法" }, report: { html: "<html>" }, app: { name: "甲", desc: "乙", html: "<html>" } }, log = [];
  let broken = "photo";
  const w = world(null, async (c, y, act, kind, body) => { log.push(act + (kind || "")); if (act === "list") return Object.keys(box); if (act === "her") { box.her_reply = body; return true; } if (kind === broken) throw new Error("x"); return box[kind] || null; });
  await w.ylPull(2026, "own"); assert.deepEqual(log, [], "没拆的信不去取");
  w.store.own = { status: "done", own: true };
  await assert.rejects(w.ylPull(2026, "own"), /没取全/);
  assert.equal(w.store.own.report, "<html>"); assert.equal(w.store.own.gift.appId, "app1"); assert.ok(/^sg_sing/.test(w.store.own.sung)); assert.ok(!w.store.own.photo);
  broken = ""; log.length = 0; w.store.own.herReply = { body: "她回的" };
  await w.ylPull(2026, "own");
  assert.deepEqual(log, ["list", "her", "takephoto"]); assert.equal(w.store.own.photoPlan.scene, "想法"); assert.equal(box.her_reply.body, "她回的"); assert.ok(!w.store.own.replyReady);
  box.reply = { body: "他回的", sheet: "night" };
  await w.ylPull(2026, "own"); assert.equal(w.store.own.replyReady, true); assert.ok(!w.store.own.hisReply);
  await w.ylHisReply(2026, "own"); assert.equal(w.store.own.hisReply.body, "他回的"); assert.equal(w.store.own.hisReply.sheet, "night");
  assert.deepEqual(w.calls, ["歌3", "图3"], "从头到尾没有一次模型调用");
  log.length = 0; w.store.other = { status: "done" }; await w.ylPull(2026, "other"); assert.deepEqual(log, []);
});
test("他那封里没有替他做的按钮，绕过去调也挡住", () => {
  const x = cut(app, "const ylExtra = async (year, cid, kind, note)", 'if (kind === "photoNew")'); assert.ok(x.includes("if (ylOwn(cid)) throw"));
  const s = cut(comp, "function YearLetterExtras(", "function SungAudio("); assert.ok(s.includes("(it.own ? [] : [[\"photo\"") && s.includes('yid.cid === "__yldemo" || it.own ? null'));
});
