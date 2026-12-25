// 别册：这篇带哪些近况自己勾，默认只带记忆（群友 2026-12-25「每次都提一样的购物车、随身物、论坛、朋友圈、许愿」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = R("js/biece.js"), app = R("js/app.js");
const store = {}, w = {}; const ctx = { window: w, React: { createElement() {}, useState() {}, useEffect() {}, useRef() {} }, loadJSON: (k, d) => store[k] || d, saveJSON: (k, v) => { store[k] = v; }, console };
vm.createContext(ctx); vm.runInContext(src, ctx); const K = w.BieceKit;
const full = () => ({ memory: "长", memLib: [1], carryLog: "伞", wishLog: "车", giftLog: "磨", momentLog: "圈", forumFollowNote: "取关", moodLabel: "闷", coupleArchive: "· 称呼：小狗\n\n【你俩的愿望板 · 她钉的】\n· 看海", timeAware: true, char: { persona: "x" }, gazeText: "看法" });
test("默认只带记忆；勾了才带；关系那几格一直在", () => {
  const a = K.pickCtx(full(), {}); assert.equal(a.memory, "长"); assert.equal(a.timeAware, false); assert.equal(a.gazeText, "看法"); assert.equal(a.coupleArchive, "· 称呼：小狗");
  for (const k of ["carryLog", "wishLog", "giftLog", "momentLog", "forumFollowNote", "moodLabel"]) assert.equal(a[k], "", k);
  const b = K.pickCtx(full(), { carry: ["things", "now"] }); assert.equal(b.memory, ""); assert.equal(b.memLib.length, 0); assert.equal(b.carryLog, "伞"); assert.ok(b.coupleArchive.includes("看海")); assert.equal(b.moodLabel, "闷"); assert.equal(b.timeAware, true); assert.equal(b.momentLog, "");
});
test("ctxFor 交出来的每一格都有归处：新加的近况不会悄悄漏进番外", () => {
  const i = app.indexOf("  const ctxFor0 = (char, ctxOpts) => ({"), seg = app.slice(i, app.indexOf("\n  });", i)), keys = [...seg.matchAll(/^    ([a-zA-Z]+)(?::|,$)/gm)].map(m => m[1]);
  const stay = "char chars rels coupleStatus nickname coupleArchive worldbook loreWith personaGrown personaEvolve notRoleplay ccSelf yanqiuWall ccContinuity profile affinity gazeText directives onlinePreset homeCity timeAware recentChat".split(" ");
  const own = [].concat(...K.CARRY.map(g => [...g.keys])); assert.ok(keys.length > 40); assert.deepEqual(keys.filter(k => !stay.includes(k) && !own.includes(k)), []);
});
test("最近几篇给 TA 看，同一个故事接着写的不算；接进了 app", () => {
  store.x_biece = [{ id: "1", ts: 1, status: "done", gist: "去看海", title: "海", writerId: "a" }, { id: "2", ts: 2, status: "done", gist: "上一段", title: "段", writerId: "a", seriesId: "s" }, { id: "3", ts: 3, status: "done", gist: "隔壁写的", title: "x", writerId: "b" }];
  const t = K.instruction({ id: "9", writerId: "a", seriesId: "s" }, { cast: [] }); assert.ok(t.includes("《海》：去看海")); assert.ok(!t.includes("隔壁写的") && !t.split("【你最近写过的几篇】")[1].split("\n\n")[0].includes("《段》"));
  assert.match(app, /window\.BieceKit\.pickCtx\(ctxFor\(w, \{ loreScope: "creative"/); assert.match(app, /carryOf\(st\)\.indexOf\("mem"\) < 0/);
});
