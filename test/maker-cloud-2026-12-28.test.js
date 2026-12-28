// 造物集上云（她 2026-12-28「可是我就是想图片上云」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const T0 = Date.now(), H = 3600000;
function phone(net, dev) { const db = {}, apps = new Map(); let now = T0; class D extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const Maker = { listAll: () => [...apps.values()].map(x => x.app), appOf: id => (apps.get(id) || {}).app || null, htmlOf: id => (apps.get(id) || { html: "" }).html, dataOf: id => (apps.get(id) || { data: {} }).data, picsIn: v => JSON.stringify(v).match(/mk_img_\w+/g) || [], refsIn: v => JSON.stringify(v).match(/mk_img_\w+/g) || [], putBack: (app, html, data) => apps.set(app.id, { app, html, data }) };
  const g = { Maker, dispatchEvent() {}, addEventListener() {}, Cloud: { mediaErr: "", getUser: async () => ({ id: "u" }), mediaList: async b => net.down ? null : new Set([...net.f.keys()].filter(k => k.startsWith(b + "/")).map(k => k.slice(b.length + 1))), mediaGet: async (b, k) => net.noread ? null : net.f.get(b + "/" + k) || null, mediaPut: async (b, k, v) => { if (net.noput) return false; net.f.set(b + "/" + k, v); return true; }, mediaDel: async (b, k) => net.f.delete(b + "/" + k) } };
  new Function("window", "loadJSON", "saveJSON", "Date", "setTimeout", "clearTimeout", "document", "CustomEvent", "mediaLocalRead", R("js/maker-cloud.js"))(g, (k, d) => k in db ? JSON.parse(db[k]) : d, (k, v) => { db[k] = JSON.stringify(v); return true; }, D, () => 0, () => {}, { addEventListener() {} }, class {}, async (b, k) => new Blob(["图" + k]));
  db.x_mkCloud = JSON.stringify({ dev, apps: {} }); const C = g.MakerCloud; C.setOn(true); return { C, db, apps, go: t => { now = t; }, set: (n, html = "<p>x</p>") => apps.set("a1", { app: { id: "a1", name: "指尖" }, html, data: { n, img: "mk_img_" + n } }) }; }
const net = () => ({ f: new Map() }), files = n => [...n.f.keys()].filter(k => k.startsWith("maker/")).map(k => k.slice(6)).sort();
test("存上去、别的手机拿得回来：id、代码、存的东西一样；没变就不重传；关着就不传", async () => {
  const n = net(), A = phone(n, "A"), B = phone(n, "B"); A.set(1); assert.equal(await A.C.up("a1"), "ok"); assert.equal(await A.C.up("a1"), "same"); const l = await B.C.cloud(); assert.deepEqual([l[0].id, l[0].name, l[0].imgs], ["a1", "指尖", 1]);
  await B.C.back("a1"); assert.deepEqual(B.apps.get("a1"), A.apps.get("a1")); assert.equal(await B.C.up("a1"), "same"); A.C.setOn(false); A.set(2); assert.equal(await A.C.up("a1"), "skip");
});
test("旧的不许盖新的：别的设备存过更新的就标出来，她点了才盖，盖之前云上那份先留着", async () => {
  const n = net(), A = phone(n, "A"), B = phone(n, "B"); A.set(1); await A.C.up("a1"); await B.C.back("a1"); B.go(T0 + H); B.set(5); assert.equal(await B.C.up("a1"), "ok"); A.go(T0 + 2 * H); A.set(2);
  assert.equal(await A.C.up("a1"), "newer"); assert.equal(A.C.state.a1, "newer"); const C = phone(n, "C"); C.set(9); assert.equal(await C.C.up("a1"), "newer"); assert.equal(await A.C.up("a1", true), "ok"); const day = files(n).find(x => /__d\d/.test(x)); await C.C.back("a1", day.slice(5, -5)); assert.equal(C.apps.get("a1").data.n, 5);
});
test("拿不准云上有没有就不传；一天留一份，最多三天", async () => {
  const n = net(), A = phone(n, "A"); A.set(1); await A.C.up("a1"); const before = n.f.get("maker/a1__now.json"); A.set(2); n.down = 1; await assert.rejects(A.C.up("a1")); n.down = 0; n.noread = 1; await assert.rejects(A.C.up("a1")); n.noread = 0; assert.equal(n.f.get("maker/a1__now.json"), before); assert.equal(A.C.state.a1, "bad");
  for (let i = 1; i < 7; i++) { A.go(T0 + i * 24 * H); A.set(10 + i); await A.C.up("a1"); } assert.equal(files(n).filter(x => /__d/.test(x)).length, 3); assert.equal(files(n).length, 5);
});
test("换成云上的：手机上这份先存上去，存不上就不动", async () => {
  const n = net(), A = phone(n, "A"); A.set(1); await A.C.up("a1"); A.set(7); n.noput = 1; await assert.rejects(A.C.back("a1")); assert.equal(A.apps.get("a1").data.n, 7); n.noput = 0; await A.C.back("a1"); assert.equal(A.apps.get("a1").data.n, 1); const L = files(n).find(x => /L\.json$/.test(x)); await A.C.back("a1", L.slice(5, -5)); assert.equal(A.apps.get("a1").data.n, 7);
});
test("图：缺几张传几张；手机上删了 app，云上的文字和图都还在，从云上删才一起删", async () => {
  const n = net(), A = phone(n, "A"); A.set(1); await A.C.up("a1"); assert.equal((await A.C.lack()).miss.length, 1); assert.equal((await A.C.fill(() => {})).ok, 1); assert.equal((await A.C.lack()).miss.length, 0); A.apps.delete("a1"); assert.equal((await A.C.cloud()).length, 1); await A.C.wipe("a1"); assert.equal(n.f.size, 0);
  const m = R("js/maker.js"); assert.match(m, /wipeData\(id, !!\(g\.MakerCloud && g\.MakerCloud\.st\(\)\.apps\[id\]\)\)/); assert.match(R("js/engine.js"), /if \(!keepCloud\) await remoteMediaDel\("selfies", k\)/); assert.match(m, /没存进去"\); cloudy\(id\);/); assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-cloud\.js/);
});
