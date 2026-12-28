// 近在指尖转正（她 2026-12-28「可以然后就做个档案里看立绘吧」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function boot() {
  const mem = new Map(), pics = new Set(), w = { React: { createElement: () => null }, console, Event: class {}, CustomEvent: class {}, dispatchEvent() {}, addEventListener() {}, loadJSON: (k, d) => mem.has(k) ? JSON.parse(mem.get(k)) : d, saveJSON: (k, v) => { if (w.full && k.includes(w.full)) return false; mem.set(k, JSON.stringify(v)); return true; }, dropStored: k => { mem.delete(k); }, idbImgDel: async k => { pics.delete(k); }, idbImgKeys: async () => [...pics], setTimeout: () => 0, clearTimeout() {} };
  w.window = w; vm.createContext(w); for (const f of ["js/gen-frame.js", "js/maker-float.js", "js/fingertip.js", "js/maker.js", "js/fingertip-move.js"]) try { vm.runInContext(R(f), w); } catch (e) { if (!w.Maker && f === "js/maker.js") throw e; }
  return { w, mem, pics, M: w.Maker, F: w.Fingertip, V: w.FingertipMove };
}
const P = v => JSON.parse(JSON.stringify(v)), T = "<title>近在指尖</title><p>x</p>";
// 一份老指尖：ppl＝{ 人: 几张图 }
function old(b, ppl, tag) { const a = b.M.newApp({ name: "近在指尖", html: T }), d = { people: [], set: { tag }, sty: "anime" };
  Object.keys(ppl).forEach(id => { const n = ppl[id], ks = Array.from({ length: n }, (_, i) => tag + id + "k" + i); ks.forEach(k => { const m = "mk_img_" + a.id + "_" + k; d["img:" + k] = "qiu-img:" + m; b.pics.add(m); }); d.people.push({ id, name: "人" + id }); d["p:" + id] = { id, name: "人" + id, look: "L0", last: n, looks: [{ id: "L0", name: "第 1 身", img: ks[0], faces: Object.fromEntries(ks.slice(1).map((k, i) => ["表情" + i, k])) }] }; d["tale:" + id] = { done: [tag] }; });
  b.mem.set("x_mkData_" + a.id, JSON.stringify(d)); return a.id; }
test("自带的那份跟源文件一字不差；人人都有，删不掉、改不了代码", async () => {
  const { wrap } = await import("../scripts/build-fingertip.mjs"); assert.equal(R("js/fingertip-app.js"), wrap(R("造物集作品/近在指尖.html")), "改了指尖要跑一遍 node scripts/build-fingertip.mjs");
  const b = boot(); assert.equal(b.M.listAll().filter(a => a.builtin).length, 1); b.M.delApp("ft"); assert.ok(b.M.appOf("ft")); assert.throws(() => b.M.setHtml("ft", "x"), /自带/); b.w.FINGERTIP_HTML = "<p>a</p>"; assert.equal(b.M.htmlOf("ft"), "<p>a</p>");
});
test("一格一格拆开放：改一个人不碰别人的；换图把没人用的收掉", () => {
  const b = boot(); b.M.putData("ft", "p:1", { a: 1 }); b.M.putData("ft", "p:2", { a: 2 }); assert.ok(b.mem.has("x_mkFt_p:1") && b.mem.has("x_mkFt_p:2") && !b.mem.has("x_mkData_ft")); b.pics.add("mk_img_a").add("mk_img_b");
  b.M.putKept("ft", "img:x", "qiu-img:mk_img_a"); b.M.putKept("ft", "img:y", "qiu-img:mk_img_a"); b.M.putKept("ft", "img:x", "qiu-img:mk_img_b"); assert.ok(b.pics.has("mk_img_a"), "y 还在用"); b.M.putKept("ft", "img:y", null); assert.ok(!b.pics.has("mk_img_a")); assert.deepEqual(P(b.F.keys()), ["p:1", "p:2", "img:x"]);
});
test("搬家：十五个人六百张图，一张不少、不抄第二遍；旧的删了、新的照旧", async () => {
  const b = boot(), id = old(b, Object.fromEntries(Array.from({ length: 15 }, (_, i) => ["c" + i, 40])), "A"); b.w.MakerFloats.put(id, "c1", { image: "data:image/png;base64,A", name: "甲", lines: ["嗯"], spots: [] }); b.M.patchApp(id, { cast: ["c1"], daily: 1 }); b.mem.set("x_mkDaily_" + id, "{\"ask\":\"x\"}"); const before = b.M.dataOf(id); assert.equal(b.V.need(), true);
  const r = await b.V.move(); assert.deepEqual(P(r), { people: 15, imgs: 600, miss: 0 }); assert.deepEqual(P(b.M.dataOf("ft")), P(before)); assert.equal(b.pics.size, 600); assert.equal(b.V.need(), false); assert.deepEqual(P(b.M.dataOf(id)), P(before)); const o = b.M.appOf(id); assert.deepEqual([o.name, o.home, o.daily], ["旧指尖", false, 0]); assert.deepEqual(P(b.M.appOf("ft").cast), ["c1"]); assert.ok(b.mem.has("x_mkDaily_ft") && !b.mem.has("x_mkDaily_" + id)); assert.deepEqual(P(b.w.MakerFloats.list().map(x => [x.app, x.key])), [["ft", "c1"]]);
  b.M.delApp(id); await null; assert.equal(b.pics.size, 600, "删旧的不许带走新的在用的图"); assert.equal(b.F.looksOf("c3")[0].faces.length, 39);
});
test("好几份：每个人挑哪份就搬哪份，没挑的用图多的；图跟着那一份走", async () => {
  const b = boot(), A = old(b, { x: 5, y: 9 }, "A"), B = old(b, { x: 8, z: 2 }, "B"), s = P(b.V.survey()); assert.deepEqual(s.map(p => [p.id, p.in.length, p.in[0].pics]).sort(), [["x", 2, 8], ["y", 1, 9], ["z", 1, 2]]);
  await b.V.move({ x: A }); const d = b.M.dataOf("ft"); assert.equal(d["p:x"].looks[0].img, "Axk0"); assert.equal(d.people.length, 3); assert.equal(Object.keys(d).filter(k => k.startsWith("img:")).length, 5 + 9 + 2); assert.equal(b.F.looksOf("z")[0].img, "mk_img_" + B + "_Bzk0"); assert.equal(d.set.tag, "A");
});
test("存到一半存不下：整个退回去，旧的一点没动", async () => { const b = boot(), id = old(b, { x: 5 }, "A"), was = b.mem.get("x_mkData_" + id); b.w.full = "tale:"; await assert.rejects(b.V.move(), /存不下/); assert.equal(b.F.keys().length, 0); assert.equal(b.mem.get("x_mkData_" + id), was); assert.equal(b.V.need(), true); assert.equal(b.M.appOf(id).name, "近在指尖"); });
test("档案里看立绘：没画过给条去处，画过的一身一身带表情", () => { const s = R("js/screens-ui.js"), f = R("js/fingertip.js"); assert.match(s, /zh: "立绘", en: "Portraits" \}, h\(window\.CastLooks, \{ id: initial\.id/); assert.match(f, /还没给" \+ \(name \|\| "TA"\) \+ "画过立绘/); const b = boot(); assert.deepEqual(P(b.F.looksOf("没有")), []); const h = R("index.html"); assert.match(h, /<script src="js\/fingertip\.js/); assert.match(h, /data-lazy="maker" data-src="js\/fingertip-app\.js/); });
