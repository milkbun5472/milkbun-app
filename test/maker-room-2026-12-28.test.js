// 造物集·房间（她 2026-12-28「开了联机后谁上去干了啥就更新一下 leaderboard」）：不用同时在线，每人留最新一条
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), wait = ms => new Promise(r => setTimeout(r, ms)), app = { id: "a", name: "比一比" };
// 假的中转：真照「保留消息」那样留一条、谁订阅先给谁看
const broker = () => ({ kept: new Map(), subs: new Set() });
function phone(net, yes = true) {
  const db = {}, asked = [], g = { crypto: globalThis.crypto, NetRoomCore: { BROKERS: Object.keys(net), MqttLink(onMessage, onDrop) {
    let b, me; const l = { async open(url) { b = net[url]; if (b.down) throw new Error("x"); return l; }, async subscribe(t) { me = { pre: t.slice(0, -1), f: onMessage, onDrop }; b.subs.add(me); b.kept.forEach((v, k) => { if (k.startsWith(me.pre)) onMessage(k, v); }); },
      publish(t, o, keep) { const s = JSON.stringify(o); assert.equal(keep, true); b.kept.set(t, s); b.subs.forEach(x => { if (t.startsWith(x.pre)) x.f(t, s); }); }, close() { b && b.subs.delete(me); } }; return l; } } };
  new Function("window", "loadJSON", "saveJSON", "dropStored", "requestAppConfirm", R("js/maker-room.js"))(g, (k, d) => k in db ? JSON.parse(db[k]) : d, (k, v) => { db[k] = JSON.stringify(v); return true; }, k => { delete db[k]; }, (t, s, ok, z, no) => { asked.push(t + s); (yes ? ok : no)(); });
  const M = g.MakerRoom; return { M, db, asked, go: (op, v, part) => M.run(app, op, v, part) };
}
const names = l => l.map(x => x.data.n + x.data.k).sort();
test("不用同时在线：A 放完关掉，B 后来进房照样看得到；B 变了，开着的 A 当场收到", async () => {
  const net = { x: broker(), y: broker() }, A = phone(net), B = phone(net), { code } = await A.go("make"); assert.match(code, /^[A-Z0-9]{5}-[A-Z0-9]{5}$/); assert.equal(await A.go("put", { n: "甲", k: 1 }), true); A.M.down("a");
  await B.go("join", code.toLowerCase().replace("-", " ")); await wait(60); await B.go("put", { n: "乙", k: 2 }); assert.deepEqual(names(await B.go("list")), ["乙2", "甲1"]);
  let got = null; A.go("on", null, l => { got = l; }); await wait(250); assert.deepEqual(names(got), ["乙2", "甲1"]); await B.go("put", { n: "乙", k: 3 }); await wait(60); assert.deepEqual(names(got), ["乙3", "甲1"]); assert.equal(got.find(x => x.me).data.n, "甲");
  // 中转上只有乱码，格子地址里也没有房间码
  const all = JSON.stringify([...net.x.kept]); assert.ok(!all.includes("甲") && !all.includes(code.replace("-", "")) && !all.includes(code)); A.M.down("a"); B.M.down("a");
});
test("一个中转坏了照样通；中转丢了东西，手里存着的补回去；退了的不会被补回来", async () => {
  const net = { x: broker(), y: broker() }; net.x.down = true; const A = phone(net), B = phone(net), { code } = await A.go("make"); await A.go("put", { n: "甲", k: 1 }); await B.go("join", code); await wait(60); assert.equal((await B.go("list")).length, 1);
  B.M.down("a"); await A.go("leave"); assert.equal(await A.go("now"), null); assert.ok(!("x_mkRoom_a" in A.db)); B.go("now"); await wait(200); assert.equal((await B.go("list")).length, 0); B.M.down("a");
  const C = phone(net), D = phone(net), r = await C.go("make"); await C.go("put", { n: "丙", k: 1 }); await D.go("join", r.code); await wait(60); C.M.down("a"); D.M.down("a"); net.y.kept.clear(); D.go("now"); await wait(3300); const E = phone(net); await E.go("join", r.code); await wait(60); assert.deepEqual(names(await E.go("list")), ["丙1"]); D.M.down("a"); E.M.down("a");
});
test("进房都要点头；码抄漏了说明白；太大的不放；不在房里放不进去", async () => {
  const net = { x: broker() }, N = phone(net, false); assert.equal(await N.go("make"), null); assert.equal(N.asked.length, 1); assert.deepEqual(N.db, {}); await assert.rejects(N.go("join", "ABC"), /10 位/); assert.equal(await N.go("put", { n: 1 }), false);
  const A = phone(net); await A.go("make"); await assert.rejects(A.go("put", { n: "x".repeat(30000) }), /太大/); await A.go("leave");
});
test("说明书、小窗、执行那头对得上；中转那一帧真带「留着」；删 app 一起退", () => {
  const m = R("js/maker.js"), box = R("js/gen-frame.js"), n = R("js/netroom.js"); ["make", "join", "now", "put", "list", "on", "leave"].forEach(k => { assert.ok(m.includes("qiu.room." + k + "("), k); assert.ok(new RegExp("room:\\{.*\\b" + k + ":function").test(box), k); });
  assert.match(n, /keep \? 0x31 : 0x30/); assert.match(m, /function delApp\([^\n]*MakerRoom\.drop\(id\)/); assert.match(m, /MakerRoom\.rest\(app\.id\)/); assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-room\.js/);
});
