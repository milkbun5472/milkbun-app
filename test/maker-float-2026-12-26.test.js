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
test("挂在 App 最外层，通话时不出；删 app 小人一起走", () => { const A = R("js/app.js"); assert.match(A, /h\(window\.MakerFloatLayer, \{[^}]*hidden: !!\(call \|\| ringing \|\| watching\)/); assert.match(R("js/maker.js"), /function delApp\(id\) \{ if \(isFt\(id\)\) return; if \(g\.MakerFloats\) g\.MakerFloats\.dropApp\(id\)/); assert.match(R("index.html"), /<script src="js\/maker-float\.js\?v=/); });
test("放哪儿停哪儿，不往边上吸；打字时变淡、点得穿", () => { const s = R("js/maker-float.js"); assert.doesNotMatch(s, /edge\(/); assert.match(s, /opacity: shy \? \.2 : 1, pointerEvents: shy \? "none" : "auto"/); });
test("溜达：不出屏；不在主屏时只在她放的那块附近转；每次真挪动一段", () => {
  const { F } = boot(); for (let i = 0; i < 300; i++) { let p = { x: 150, y: 400 }; const home = { x: 150, y: 400 }; for (let k = 0; k < 5; k++) { const q = F.stroll(p, home, 330, 700, false); assert.ok(Math.abs(q.x - 150) <= 90 && Math.abs(q.y - 400) <= 46); p = q; } let w = { x: 0, y: 48 }; const q = F.stroll(w, w, 330, 700, true); assert.ok(q.x >= 0 && q.x <= 330 && q.y >= 48 && q.y <= 700); }
});
test("聊天：二到四个人各存各的；放得最少的先放；凑齐了才算；站成一排不出屏", () => {
  const { F, db } = boot(), row = (a, b, t) => [{ k: a, s: t }, { k: b, s: "嗯" }];
  assert.equal(F.setChats("a", ["q", "p"], [row("p", "q", "一"), row("q", "p", "二"), [{ k: "p", s: "自言自语" }], row("p", "外人", "三")]), 2); assert.throws(() => F.setChats("a", ["p"], []), /两到四个/); assert.throws(() => F.setChats("a", ["1", "2", "3", "4", "5"], []));
  const got = [0, 1].map(() => F.nextChat("a", "p|q")[0][1]).sort(); assert.deepEqual(got, ["一", "二"]); F.setChats("a", ["p", "q"], [row("p", "q", "一"), row("p", "q", "新")]); assert.equal(F.nextChat("a", "p|q")[0][1], "新"); F.setChats("a", ["p", "q"], []); assert.equal(F.nextChat("a", "p|q"), null);
  const b = x => ({ x, y: 100, w: 60, h: 100 }); assert.equal(F.together(["p", "q", "r"], { p: b(0), q: b(80), r: b(160) }, 56), true); assert.equal(F.together(["p", "q", "r"], { p: b(0), q: b(80), r: b(300) }, 56), false); assert.equal(F.together(["p", "q"], { p: b(0) }, 56), false);
  const L = F.lineUp([b(300), b(310), b(320), b(330)], 390); L.forEach((p, i) => { assert.ok(p.x >= 0 && p.x + 60 <= 390); if (i) assert.ok(p.x > L[i - 1].x); }); const T = F.lineUp([b(0), b(1), b(2), b(3)].map(x => ({ ...x, w: 130 })), 390); assert.ok(T[3].x + 130 <= 391);
  F.dropApp("a"); assert.ok(!("x_mkChat_a" in db));
});
test("歌名填进话里；半夜才睡；没画过睡着的不睡；样子和碰上事说的话过一遍门", () => {
  const { F } = boot(); assert.equal(F.fill("{歌}？{人}唱的", { title: "晴天", artist: "某人" }), "晴天？某人唱的"); assert.equal(F.fill("{歌}好听", null), "这首好听");
  // 作息每个人自己定（她 2026-12-27）：行程写了照行程，没写照TA平时的，没定过的不睡
  const p = { poses: { sleep: "x" }, tm: { sleep: [[23.5, 7], [13, 14]], mad: 10 } }, at = (hour, asleep = null, ease = 1) => ({ hour, asleep, ease });
  assert.deepEqual([23.6, 3, 7, 13.5, 20].map(x => F.asleep(p, at(x))), [true, true, false, true, false]); assert.equal(F.asleep(p, at(3, false)), false); assert.equal(F.asleep(p, at(15, true)), true); assert.equal(F.asleep({ poses: { sleep: "x" } }, at(3)), false); assert.equal(F.asleep({ tm: p.tm }, at(3)), false);
  assert.deepEqual([F.patience(p, at(1)), F.patience(p, at(1, null, 1.3)), F.patience(p, at(1, null, .1)), F.patience({ tm: { mad: 0 } }, at(1)), F.patience({}, null)], [10, 13, 6, 0, 0]);
  const H = R("js/maker-hands.js"), S = R("js/maker-float.js"); assert.match(H, /length: 12 \}, \(_, i\) => "own" \+/); assert.match(S, /if \(f\.voice\) onVoice\(f, line\)/); assert.match(R("js/app.js"), /chars: characters, life: makerHere/);
});
test("不叠在一起：站到别人身上就挪到最近的空地，不出屏；说话的那个在最上面", () => {
  const { F } = boot(), b = (x, y) => ({ x, y, w: 80, h: 100 }); assert.equal(F.cover(b(0, 100), b(200, 100)), 0); assert.ok(F.cover(b(0, 100), b(40, 100)) > .4);
  for (const [me, ob] of [[b(100, 300), [b(120, 310)]], [b(0, 60), [b(10, 60), b(90, 60)]], [b(300, 690), [b(290, 680), b(200, 690)]]]) { const p = F.clearSpot(me, ob, 390, 800), q = { ...me, ...p }; assert.ok(p.x >= 0 && p.x <= 310 && p.y >= 48 && p.y <= 700); ob.forEach(o => assert.ok(F.cover(q, o) < .04)); }
  assert.match(R("js/maker-float.js"), /zIndex: menu \? 47 : say && !shy \? 46 : 45/);
});
test("聊天挑钟点：提到早上下午的只在那时候放，没提的随时放，说明天早上的不算", () => {
  const { F } = boot(), L = (...t) => t.map((x, i) => [i % 2 ? "q" : "p", x]), night = 19;
  assert.equal(F.chatFits(L("Good morrow。我是开猫咖的", "この時間に「おはよう」か？", "下午开门算命才合时辰"), night), false); assert.equal(F.chatFits(L("晚上还喝咖啡啊", "提神"), night), true); assert.equal(F.chatFits(L("晚上还喝咖啡啊", "提神"), 10), false);
  assert.equal(F.chatFits(L("那把伞你还没还", "明天早上给你"), night), true); assert.equal(F.chatFits(L("昨晚没睡好？", "嗯"), 10), true); assert.equal(F.chatFits(L("半夜了还不睡"), 23), true);
  F.setChats("a", ["p", "q"], [[{ k: "p", s: "早安" }, { k: "q", s: "早" }], [{ k: "p", s: "伞呢" }, { k: "q", s: "忘了" }]]); assert.equal(F.nextChat("a", "p|q", night)[0][1], "伞呢"); assert.equal(F.nextChat("a", "p|q", night)[0][1], "伞呢"); assert.equal(F.nextChat("a", "p|q", 8)[0][1], "早安");
});
test("带 {歌}{人} 的话只在放歌那一组说，混进别处的一句都不念出来", () => {
  const { F } = boot(), p = F.tidy(poke({ lines: ["烦", "{人}唱的"], idle: ["{ 歌 }"], times: [{ from: 0, to: 24, lines: ["Methinks，{人} 唱这句", "哦"] }], spots: [{ x: 0, y: 0, lines: ["{歌}", "头"] }], on: { song: ["{歌}好听"], back: ["{人}", "回来啦"] } }));
  assert.deepEqual([p.lines, p.idle, p.times[0].lines, p.spots[0].lines, p.on], [["烦"], [], ["哦"], ["头"], { song: ["{歌}好听"], back: ["回来啦"] }]);
  F.setChats("a", ["p", "q"], [[{ k: "p", s: "{人}唱的" }, { k: "q", s: "嗯" }]]); assert.equal(F.nextChat("a", "p|q", 12), null);
});
