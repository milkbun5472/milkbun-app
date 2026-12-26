// 浮着的小人（她 2026-12-26「做成悬浮的然后戳戳也能说话」「可以搞好几个」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function boot() { const db = {}, g = { innerWidth: 390, innerHeight: 800, dispatchEvent() {} };
  new Function("window", "loadJSON", "saveJSON", "dropStored", "React", "Event", R("js/maker-float.js"))(g, (k, d) => k in db ? JSON.parse(db[k]) : d, (k, v) => { db[k] = JSON.stringify(v); return true; }, k => { delete db[k]; }, undefined, class {}); return { F: g.MakerFloats, db }; }
const poke = o => Object.assign({ image: "data:image/png;base64,A", name: "甲", lines: ["烦"], spots: [{ x: .5, y: .1, lines: ["头"] }, { x: .5, y: .8, lines: ["脚"] }] }, o);
test("一个 app 能放好几个；只更新时没浮着的不冒出来；放满了说明白", () => {
  const { F, db } = boot(); assert.equal(F.put("a", "p1", poke(), true), false); F.put("a", "p1", poke()); F.put("a", "p2", poke({ name: "乙" })); F.put("a", "p1", poke({ name: "丙" }), true);
  assert.deepEqual(F.list().map(x => x.name), ["丙", "乙"]); for (let i = 0; i < 6; i++) F.put("b", "k" + i, poke()); assert.throws(() => F.put("b", "x", poke()), /先收起来/);
  F.dropApp("a"); assert.equal(F.list().length, 6); assert.ok(!Object.keys(db).some(k => k.startsWith("x_mkFloat_a_")), "图也要一起删");
});
test("戳哪儿说哪儿的；连着戳会烦；今天的日子和钟点会说到，过了就不说", () => {
  const { F } = boot(), p = poke({ times: [{ from: 23, to: 5, lines: ["半夜"] }], days: [{ y: 2026, m: 12, d: 25, lines: ["圣诞"] }] });
  assert.equal(F.spotAt(p, .5, .15, .6), 0); assert.equal(F.spotAt(p, .5, .9, .6), 1); assert.equal(F.answer(p, 0, 6, new Date(2026, 5, 1, 12), ""), "烦");
  assert.deepEqual(F.timely(p, new Date(2026, 11, 25, 1)), { days: ["圣诞"], times: ["半夜"] }); assert.deepEqual(F.timely(p, new Date(2027, 11, 25, 12)), { days: [], times: [] });
  for (let i = 0; i < 20; i++) assert.equal(F.answer(p, 1, 1, new Date(2026, 5, 1, 12), ""), "脚");
});
test("挂在 App 最外层，通话时不出；删 app 小人一起走", () => { const A = R("js/app.js"); assert.match(A, /h\(window\.MakerFloatLayer, \{[^}]*hidden: !!\(call \|\| ringing \|\| watching\)/); assert.match(R("js/maker.js"), /function delApp\(id\) \{ if \(g\.MakerFloats\) g\.MakerFloats\.dropApp\(id\)/); assert.match(R("index.html"), /<script src="js\/maker-float\.js\?v=/); });
test("放哪儿停哪儿，不往边上吸；打字时变淡、点得穿", () => { const s = R("js/maker-float.js"); assert.doesNotMatch(s, /edge\(/); assert.match(s, /opacity: shy \? \.2 : 1, pointerEvents: shy \? "none" : "auto"/); });
test("溜达：不出屏；不在主屏时只在她放的那块附近转；每次真挪动一段", () => {
  const { F } = boot(); for (let i = 0; i < 300; i++) { let p = { x: 150, y: 400 }; const home = { x: 150, y: 400 }; for (let k = 0; k < 5; k++) { const q = F.stroll(p, home, 330, 700, false); assert.ok(Math.abs(q.x - 150) <= 90 && Math.abs(q.y - 400) <= 46); p = q; } let w = { x: 0, y: 48 }; const q = F.stroll(w, w, 330, 700, true); assert.ok(q.x >= 0 && q.x <= 330 && q.y >= 48 && q.y <= 700); }
});
