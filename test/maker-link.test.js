// 造物集·app 之间的联动（她 2026-12-24「做吧」）：放出来的才听得到，勾过的才听得到，带过去的只拿一次
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), m = R("js/maker.js");
const boot = () => { const mem = {}, w = { React: { createElement: () => null, useState: () => [] }, console, loadJSON: (k, d) => k in mem ? JSON.parse(JSON.stringify(mem[k])) : d, saveJSON: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); return true; } };
  w.window = w; vm.createContext(w); vm.runInContext(R("js/maker-link.js"), w); return { L: w.MakerLink, mem }; };
const plain = x => JSON.parse(JSON.stringify(x)), nameOf = id => ({ a: "案卷", b: "旅馆" })[id] || "";
test("放一条、只有勾过的听得到；没了的 app 听不到", () => {
  const { L } = boot(); L.share({ id: "a" }, { title: "破案了", text: "是阿乙", kind: "破案", data: { n: 1 } }); L.share({ id: "b" }, { title: "来客人了" });
  assert.deepEqual(plain(L.hear([], {}, nameOf)), []); const l = plain(L.hear(["a"], {}, nameOf)); assert.equal(l.length, 1); assert.equal(l[0].app, "案卷"); assert.deepEqual(l[0].data, { n: 1 });
  assert.equal(L.hear(["a", "b"], { kind: "破案" }, nameOf).length, 1); assert.equal(L.hear(["a", "b"], { since: Date.now() + 1000 }, nameOf).length, 0); assert.equal(L.hear(["a"], {}, () => "").length, 0);
  L.dropFeed("a"); assert.equal(L.hear(["a", "b"], {}, nameOf).length, 1);
});
test("同一句十分钟只算一条，一个 app 最多 20 条，太大的 data 当场说", () => {
  const { L } = boot(); assert.equal(L.share({ id: "a" }, { title: "一" }), L.share({ id: "a" }, { title: "一" })); for (let i = 0; i < 30; i++) L.share({ id: "a" }, { title: "第" + i }); L.share({ id: "b" }, { title: "别家的不受影响" });
  const l = L.feedOf("a"); assert.equal(l.length, 20); assert.equal(l[19].title, "第29"); assert.equal(L.feedOf("b").length, 1);
  assert.throws(() => L.share({ id: "a" }, {})); assert.throws(() => L.share({ id: "a" }, { title: "x", data: "y".repeat(3000) }), /太大/);
});
test("带过去的只有收的那个拿得到，拿一次就没了", () => { const { L } = boot(); L.give("b", "案卷", { title: "报纸" }); assert.equal(L.given("a"), null); assert.equal(L.given("b").from, "案卷"); assert.equal(L.given("b"), null); });
test("听之前先问；说明书、小窗、执行那头对得上；删 app 一起收", () => {
  const box = R("js/gen-frame.js"); ["share", "hear", "hand", "given"].forEach(k => { assert.ok(box.includes(k + ":function("), k); assert.match(m, new RegExp("\\n      " + k + ": async"), k); assert.ok(m.includes("qiu." + k + "("), k); });
  assert.match(m, /hear: async[\s\S]{0,260}handAsk\(ML\(\)\.AppsPage/); assert.match(m, /function delApp\([^\n]*MakerLink\.dropFeed\(id\)/); assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-link\.js/);
});
// 自带的 app（她 2026-12-24「那和我们自带的app呢」）
test("自带的：只给看得见的，匿名不露名，设了范围的朋友圈、没带出门的房间不给", () => {
  const { L, mem } = boot(), t = Date.now(), own = { me: "我", now: t, nameOf: id => ({ c1: "沈砚" })[id] || "" };
  mem.x_moments = [{ id: "m1", characterId: "c1", content: "下雨了", comments: [{ author: "阿乙", text: "带伞" }], ts: t - 9000 }, { id: "m2", characterId: "c1", content: "只给你看", visibleTo: ["me"], ts: t - 8000 }, { id: "m3", characterId: "没了", content: "x", ts: t - 7000 }];
  mem.x_forumPosts = [{ id: "p1", authorId: "c1", authorName: "沈砚", anon: true, board: "匿名吧", title: "心事", body: "b", ts: t - 6000 }, { id: "p2", authorName: "夜猫", board: "日常吧", title: "还没放出来", ts: t - 5000, visibleAt: t + 9e6 }].concat(Array.from({ length: 30 }, (_, i) => ({ id: "q" + i, authorName: "路人", board: "日常吧", title: "帖" + i, ts: t - 4000 + i })));
  mem.x_read_books = [{ id: "b1", title: "海", partnerId: "c1", page: 4, lastReadTs: t - 100, annotations: [{ note: "写得好", who: "user" }] }, { id: "b2", title: "没翻过", page: 0, lastReadTs: t }];
  assert.equal(L.hear(["@moments"], {}, () => "", null).length, 0);
  const m = plain(L.hear(["@moments"], {}, () => "", own)); assert.deepEqual(m.map(x => x.id), ["m1"]); assert.match(m[0].title, /沈砚/); assert.match(m[0].text, /阿乙：带伞/);
  const f = plain(L.hear(["@forum"], { n: 60 }, () => "", own)); assert.equal(f.length, 31); assert.ok(!JSON.stringify(f).includes("沈砚"));
  const b = plain(L.hear(["@read"], {}, () => "", own)); assert.equal(b.length, 1); assert.match(b[0].title, /和沈砚一起在读《海》，读到第 5 页/);
  assert.equal(L.hear(["@rooms"], {}, () => "", own).length, 0);
  // 几处轮着拿：论坛再多也挤不掉别处
  const all = plain(L.hear(["@moments", "@forum", "@read"], { n: 6 }, () => "", own)); assert.equal(all.length, 6); assert.deepEqual([...new Set(all.map(x => x.app))].sort(), ["一起读", "论坛", "朋友圈"].sort()); assert.ok(!("k" in all[0]));
});
test("带去造物集：大图、朋友圈、论坛三处走同一个，长按气泡里没有；从哪来回哪去", () => {
  const c = R("js/components.js"), app = R("js/app.js"), ui = R("js/screens-ui.js");
  assert.match(c, /wk: "imgtomaker"/); assert.match(c, /"data-wk": "momtomaker"/); assert.match(ui, /"data-wk": "forumtomaker"/); assert.ok(!/act === "maker"/.test(app)); assert.ok(!/concat\(\["maker"\]\)/.test(c));
  assert.match(app, /__makerFrom = "@" \+ s/); assert.match(m, /if \(o && o\.carry\) return \{ p: "carry"/); assert.match(m, /if \(v\.p === "carry"\)/);
});
