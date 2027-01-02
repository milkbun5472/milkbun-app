// 造物集音游（她 2026-12-31「我们造物集能不能做音游啊」「可以在后面看也可以q版小人加油之类的」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = R("造物集作品/怦然失序.html"), js = [...src.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].pop()[1];
const a = js.indexOf("const FFT="), b = js.indexOf("const DEMO="), M = new Function("wait", "clamp", js.slice(a, b) + ";return{analyse,chart,tune}")(() => Promise.resolve(), (v, x, y) => Math.max(x, Math.min(y, v)));
test("自己听歌出谱：拍速认得准，音踩在拍子上，同一道不叠，越难越密", async () => {
  const t = M.tune(), z = await M.analyse(t.x, t.sr); assert.ok(Math.abs(z.bpm - 104) < .5, "认成 " + z.bpm); let last = 0;
  for (const d of "emhx") { const c = M.chart(z, d, "x"), g = 60 / 104 / 4, off = c.map(v => Math.abs(v[0] / 1000 - Math.round(v[0] / 1000 / g) * g)).sort((p, q) => p - q); assert.ok(off[off.length >> 1] < .01); assert.ok(c.length > last * 1.15); last = c.length; const e = {}; c.forEach(v => { assert.ok(!(e[v[1]] > v[0]), "同一道叠了"); e[v[1]] = v[0] + v[2]; }); { // 她定的手法（2027-01-01）：一边按着，那边两道都空着；快的时候左右手换着来，不许一只手连敲
    const lp = [-9e9, -9e9], fr = [-9e9, -9e9], run = { e: 490, m: 410, h: 350, x: 290 }[d], solo = { e: 490, m: 410, h: 330, x: 260 }[d]; c.forEach((v, k) => { const hd = v[1] < 2 ? 0 : 1, own = v[0] - lp[hd], pair = c.some(w => w !== v && w[0] === v[0]); assert.ok(v[0] >= fr[hd], d + " 这边还按着，又来了一个");
      if (!pair) { if (fr[1 - hd] > v[0]) assert.ok(own >= solo, d + " 只剩一只手，太赶 " + own); else if (lp[hd] > lp[1 - hd]) assert.ok(own >= run, d + " 一只手连敲 " + own); } lp[hd] = v[0]; if (v[2]) fr[hd] = v[0] + v[2]; }); }
  const sl = c.filter(v => v[3] >= 0); assert.ok(sl.length >= 3, d + " 滑键太少 " + sl.length); sl.forEach(v => { assert.equal(v[4][0], v[1]); assert.equal(v[4][v[4].length - 1], v[3]); v[4].forEach((l, k) => assert.ok(!k || Math.abs(l - v[4][k - 1]) === 1, "一道一道滑")); c.forEach(w => assert.ok(w === v || w[0] < v[0] || w[0] > v[0] + v[2] || !v[4].includes(w[1]), "滑的路上有别的音")); }); { const lt = {}; c.forEach(v => { assert.ok(v[0] - (lt[v[1]] ?? -1e9) >= 95, d + " 同一道连得太密"); lt[v[1]] = v[0]; }); } if (d !== "e") assert.ok(c.some((v, i) => v[2] && c[i + 1] && c[i + 1][0] === v[0] && c[i + 1][2]), "没有一起按住的"); assert.deepEqual(M.chart(z, d, "x"), c, "同一首歌每次出的谱一样"); }
});
test("打的时候浮球让开，退出一定放回来；小人能借给别的 app", () => {
  const mk = R("js/maker.js"); assert.match(R("js/gen-frame.js"), /quiet:function\(on\)/); assert.match(mk, /if \(!props\.__bg\) quietAll\(false\)/); assert.match(mk, /figsIn = id => FT && FT\.figsOf \? FT\.figsOf\(id\) : \[\]/);
  const i = mk.indexOf("function quietAll"), doc = { m: {}, getElementById: k => doc.m[k] || null, createElement: () => ({ remove() { delete doc.m[this.id]; } }), head: { appendChild: e => { doc.m[e.id] = e; } } }, q = new Function("g", mk.slice(i, mk.indexOf("d.head.appendChild(s); }", i) + 24) + ";return quietAll")({ document: doc }); q(true); q(true); assert.match(doc.m["maker-quiet"].textContent, /data-assistant-dock/); q(false); assert.equal(Object.keys(doc.m).length, 0); q(false);
});
test("TA写的歌：写歪的也读得进来，弹出来不破，谱踩在拍子上（她 2026-12-31「搞那个让他写一首歌」）", async () => {
  const A = v => Array.isArray(v) ? v : [], S = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 400), cl = (v, x, y) => Math.max(x, Math.min(y, v));
  const W = new Function("wait", "clamp", "A", "S", "qiu", js.slice(a, js.indexOf("async function askSong")) + ";return{analyse,chart,readSong,render,known,barNotes}")(() => Promise.resolve(), cl, A, S, {});
  assert.deepEqual(W.barNotes("5/1 0/1 1+/9 3/1", 4).map(n => [n.at, n.d, n.o]), [[0, 1, 0], [2, 2, 1]], "超出一小节的裁掉"); assert.throws(() => W.readSong({}), /没写完整/);
  // 词写在别的名字底下、整段写在外面，都要读得进来（她 2026-12-31「他写了歌我看不到词啊」）
  { const B = n => Array.from({ length: n }, () => ({ c: "1", m: "1/2 3/2" })), q = W.readSong({ parts: [{ id: "a", lyrics: ["一", "二", "三", "四"], bars: B(8) }, { id: "b", bars: B(8).map((x, i) => ({ ...x, 词: i % 2 ? "" : "唱" })) }, { id: "c", bars: B(4), words: "甲\n乙" }], order: ["a", "b", "c"] }), w = id => q.parts[id].bars.map(b => b.w).join(","); assert.equal(w("a"), "一,,二,,三,,四,"); assert.equal(w("b"), "唱,,唱,,唱,,唱,"); assert.equal(w("c"), "甲,,乙,"); }
  const bar = (c, m) => ({ c, m, w: "一句" }), c = W.readSong({ bpm: "90", key: "eb", mode: "小调", parts: [{ id: "a", power: 1, bars: [bar("1", "5/1 3/.5 4/.5 5/2"), bar("6", "1/2 6-/2")] }, { id: "b", power: 3, bars: [bar("Ⅳ", "1+/1 7/1 5/2"), bar("5", "")] }], order: ["a", "b", "没有的", "a", "b", "b", "a", "b"] });
  assert.equal(c.key, "Eb"); assert.equal(c.order.length, 7); const t = await W.render(c); assert.ok(t.x.every(v => Math.abs(v) <= 1)); const z = W.known(await W.analyse(t.x, t.sr), t), g = t.q / 4, off = W.chart(z, "m", "x").map(v => { const u = v[0] / 1000 - t.lead; return Math.abs(u - Math.round(u / g) * g); }).sort((p, q) => p - q); assert.ok(off.length > 30 && off[off.length >> 1] < .01);
});
test("判定放宽：早晚差两成多秒还算，压在两道中间也认，宽严能调（她 2026-12-31「判定范围太小了」）", () => {
  const i = js.indexOf("JD=[["), k = js.indexOf("function give("), D = { off: 0, win: "n" }, mk = notes => ({ T: 10, i0: 0, er: [], lane: [0, 0, 0, 0], notes }), run = (G, x) => { const got = []; new Function("D", "G", "clamp", "give", "x", "const " + js.slice(i, js.indexOf(";", js.indexOf("MISS=", i)) + 1) + js.slice(js.indexOf("function near("), k) + ";hit(x,0)")(D, G, (v, a, b) => Math.max(a, Math.min(b, v)), (j, l) => got.push([j, l]), x); return got; }, n = (t, l) => ({ t, l, len: 0, st: 0 });
  assert.deepEqual(run(mk([n(10.08, 1)]), 1.5), [[0, 1]]); assert.deepEqual(run(mk([n(9.78, 1)]), 1.5), [[2, 1]]); assert.deepEqual(run(mk([n(10.3, 1)]), 1.5), []);
  assert.deepEqual(run(mk([n(10, 1)]), 2.2), [[0, 1]]); assert.deepEqual(run(mk([n(10, 1)]), 2.5), []); assert.deepEqual(run(mk([n(10, 1), n(10.1, 2)]), 2.2), [[0, 1]]);
  // 明明按了却判漏（她 2026-12-31）：同一道挨着的两个，按晚了一起算；压着边的时候，不让隔壁还没到的抢走
  { const g = mk([n(9.85, 1), n(10.02, 1)]); assert.deepEqual(run(g, 1.5), [[2, 1], [0, 1]]); assert.ok(g.notes.every(x => x.st === 1)); } { const g = mk([n(10, 2), n(10.2, 1)]); assert.deepEqual(run(g, 1.9), [[0, 2]]); assert.equal(g.notes[1].st, 0); }
  // TA手滑的跟你的挨着：先算你的（她 2027-01-01「他有时候会漏很影响我的combo」）
  { const g = mk([{ ...n(10.01, 1), ta: true, drop: true }, n(10.12, 1)]); assert.deepEqual(run(g, 1.5), [[1, 1]]); assert.equal(g.notes[0].st, 0); } { const g = mk([{ ...n(10, 1), ta: true, drop: true }, n(10.1, 2)]); assert.deepEqual(run(g, 1.9), [[1, 2]]); }
  D.win = "s"; assert.deepEqual(run(mk([n(9.78, 1)]), 1.5), []); D.win = "w"; assert.deepEqual(run(mk([n(10.3, 1)]), 1.5), [[2, 1]]);
});
test("合奏：TA分走几句、偶尔手滑，前四小节是你的，同一道不撞；没叫人就全是你的（她 2026-12-31「太basic了」）", () => {
  const i = js.indexOf("function duet("), W = new Function("rng", "clamp", js.slice(i, js.indexOf("const handOf=")) + ";return duet")(k => Math.random, (v, a, b) => Math.max(a, Math.min(b, v))), bt = Array.from({ length: 128 }, (_, k) => k * 500), N = () => bt.slice(0, 120).map((t, k) => ({ t: t / 1000, l: k % 4, len: k % 16 === 0 ? .4 : 0, to: -1, st: 0 }));
  assert.equal(W(N(), bt, null).filter(n => n.ta).length, 0); const o = W(N(), bt, { steady: .7, save: 1 }), ta = o.filter(n => n.ta); assert.ok(ta.length > 15 && ta.every(n => n.t >= 8)); assert.ok(o.length - ta.length > 90, "你的还是多数"); assert.ok(ta.filter(n => n.drop).length <= 3); assert.equal(W(N(), bt, { steady: .7, save: 1, slip: false }).some(n => n.drop), false); { const sp = () => N().filter((n, k) => k < 16 || k % 32 < 17 || k % 32 > 23 || k % 4 < 2).map(n => ({ ...n, len: 0 })); let got = 0; for (let k = 0; k < 20; k++) { const z = W(sp(), bt, { steady: .7, save: 1 }), d = z.filter(n => n.drop); got += d.length; d.forEach(x => z.forEach(m => assert.ok(m.ta || Math.abs(m.t - x.t) >= .3, "手滑的旁边有你的音"))); } assert.ok(got > 0); } assert.equal(W(N(), bt, { steady: 1, save: 1 }).some(n => n.drop), false);
  for (let k = 1; k < o.length; k++) assert.ok(o[k].t >= o[k - 1].t); o.forEach((n, k) => { const m = o[k + 1]; if (m && m.t === n.t) assert.notEqual(m.l, n.l); });
});
test("连续心动：同一句话旁白和台词写重了只留台词；戏里的译文点了才给（她 2026-12-31 截图）", () => {
  const h = R("造物集作品/连续心动.html"), i = h.indexOf("const bare="), once = new Function("S", h.slice(i, h.indexOf("const line=", i)) + ";return once")(v => String(v == null ? "" : v).trim());
  assert.deepEqual(once("「わかった、明日見るわ。」", "わかった、明日見るわ。"), ["", "わかった、明日見るわ。"]); assert.deepEqual(once("TA回头，「走吧」", "走吧。"), ["TA回头", "走吧。"]); assert.deepEqual(once("「等等」TA回头", "你先走"), ["「等等」TA回头", "你先走"]); assert.deepEqual(once("「好」", ""), ["", "好"]); assert.deepEqual(once("雨停了", ""), ["雨停了", ""]);
  assert.ok(!/removeAttribute\("data-no-zh"\);const pk/.test(h));
});
test("排行榜：TA的分照手艺来、一天天只涨不掉、每次打开一样，不花调用（她 2026-12-31「弄个排行榜」）", () => {
  const g = (x, y) => js.slice(js.indexOf(x), js.indexOf(y)), best = new Function("clamp", "keyOf", "songOn", g("const rng=", "// 一份分析") + g("function crewBest", "let room=null") + ";return crewBest")((v, x, y) => Math.max(x, Math.min(y, v)), s => s.id, () => 0), avg = (sk, d, n) => { let t = 0; for (let i = 0; i < 40; i++) t += best({ id: "p" + i, sk, kn: 5, on: 0 }, { id: "demo" }, d, n).s; return t / 40; };
  assert.ok(avg(9, "m", 0) > avg(5, "m", 0) * 1.3); assert.ok(avg(5, "m", 0) > avg(1, "m", 0)); assert.ok(avg(6, "e", 5) > avg(6, "h", 5)); assert.ok(avg(6, "m", 40) > avg(6, "m", 0) * 1.05); assert.ok(avg(10, "m", 100) < 1.5e6, "打得过");
  for (let i = 0; i < 20; i++) { let p = 0; for (let n = 0; n < 40; n++) { const v = best({ id: "q" + i, sk: 6, kn: 6, on: 0 }, { id: "demo" }, "m", n).s; assert.ok(v >= p); p = v; } }
});
test("好友的歌对得上：歌手歌名谁先谁后、带括号、差几秒都算；同歌手的另一首不算；认过的算（她 2026-12-31「很难凑齐一样的长度吧」）", () => {
  const D = { lk: { "track 03|300": "晴天|269" } }, S = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 400), W = new Function("D", "S", "A", js.slice(js.indexOf("const bits="), js.indexOf("function crewBest(")) + ";return{sameSong,frBest}")(D, S, v => Array.isArray(v) ? v : []), y = W.sameSong;
  assert.ok(y("周杰伦 - 晴天|269", "晴天 - 周杰伦|271")); assert.ok(y("晴天|269", "01. 晴天 (Live) - 周杰伦|250")); assert.ok(y("Die Young - Kesha|211", "kesha_die young [Official Video]|215")); assert.ok(y("晴天|269", "Track 03|300".toLowerCase()));
  assert.ok(!y("周杰伦 - 晴天|269", "周杰伦 - 稻香|270")); assert.ok(!y("晴天|269", "晴天|140")); assert.ok(!y("demo", "晴天|67")); assert.ok(!y("晴天|200", "雨天|200"));
  assert.deepEqual(W.frBest({ b: { "晴天|270|m": [5, 1, 0], "周杰伦 - 晴天|268|m": [9, 2, 0], "晴天|270|h": [99, 1, 0] } }, "晴天|269", "m"), [9, 2, 0]); assert.equal(W.frBest(null, "晴天|269", "m"), null);
});
test("歌多了好找：搜歌名和谁写的，按类挑，最近打过的在前（她 2026-12-31「歌一多就会难找」）", () => {
  const L = [{ id: "1", name: "周杰伦 - 晴天", lp: 5, best: { m: {} } }, { id: "2", name: "借火", by: "c", who: "沈砚", lp: 9, best: {} }, { id: "3", name: "Kesha - Die Young", lp: 7, fav: true }, { id: "demo", demo: 1, name: "未寄出的副歌" }], pick = new Function("allSongs", "S", js.slice(js.indexOf("const LS={q"), js.indexOf("function songBox(")) + ";return pickSongs")(() => L.slice(), (v, n) => String(v == null ? "" : v).trim().slice(0, n || 400)), ids = (q, f) => pick(q, f).map(x => x.id).join();
  assert.equal(ids("", ""), "2,3,1,demo"); assert.equal(ids("young kesha", ""), "3"); assert.equal(ids("沈砚", ""), "2"); assert.equal(ids("", "own"), "3,1"); assert.equal(ids("", "ta"), "2"); assert.equal(ids("", "fav"), "3"); assert.equal(ids("", "new"), "2,3,demo"); assert.equal(ids("没有", ""), "");
});
test("七套皮肤：各有颜色、轨道、音符、判定线、按中，记得住的字色看得清（她 2026-12-31「六套全上」）", () => {
  const i = js.indexOf("const SK={"), body = js.slice(i, js.indexOf("\n};\n", i)); for (const k of ["soda", "techo", "piano", "rain", "cake", "star", "fish"]) { const at = body.indexOf("\n" + k + ":{"), one = body.slice(at, body.indexOf("\n", body.indexOf(" fx(", at))); assert.ok(at > 0, k); for (const w of ["track(c,g)", "line(c,g)", "note(c,x", "fx(c,x", "jc:[", "col:["]) assert.ok(one.includes(w), k + " 少了 " + w);
    const v = Object.fromEntries([...one.matchAll(/(bg|ink|soft|ht|pan|sh|in|hot|oh|od):"(#[0-9a-f]{3,6})"/g)].slice(0, 10).map(m => [m[1], m[2].length === 4 ? "#" + [...m[2].slice(1)].map(c => c + c).join("") : m[2]])), L = c => { const q = [1, 3, 5].map(n => parseInt(c.substr(n, 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return q[0] * .2126 + q[1] * .7152 + q[2] * .0722; }, cr = (a, b) => { const [x, y] = [L(v[a]), L(v[b])].sort((p, q) => q - p); return (x + .05) / (y + .05); };
    for (const [a, b] of [["ink", "bg"], ["ink", "pan"], ["ink", "sh"], ["ink", "in"], ["soft", "pan"], ["soft", "sh"], ["soft", "bg"], ["ht", "pan"], ["ht", "sh"], ["oh", "hot"], ["od", "ink"]]) assert.ok(cr(a, b) >= 4.4, k + " " + a + "/" + b + " " + cr(a, b).toFixed(2)); }
});
test("手绘那六套：用到的图都塞进来了，整份不超过造物集能收的大小（她 2026-12-31「橘子草莓拼贴都重试」）", () => {
  const ART = JSON.parse(/\/\*ART\*\/const ART=(\{.*?\});\/\*ART-END\*\//s.exec(js)[1]); assert.deepEqual(Object.keys(ART), ["soda", "techo", "cake", "rain", "piano", "fish"]); for (const k in ART) for (const n in ART[k]) assert.match(ART[k][n].slice(0, 30), /^data:image\/webp;base64,/);
  for (const m of js.matchAll(/(?:pic1|imS|wallS)\("(\w+)","([\w-]+)"(?=[,)])/g)) assert.ok(ART[m[1]][m[2]], m[1] + " 少了 " + m[2]); for (const [k, p, l] of [["soda", "jelly-", ["a", "b", "ta", "slide"]], ["techo", "washi-", ["a", "b", "ta", "slide"]], ["cake", "eclair-", ["a", "b", "ta", "slide"]], ["rain", "brolly-", ["a", "b", "ta", "slide"]], ["piano", "felt-", ["a", "b", "ta", "slide"]], ["fish", "fish-", ["red", "white", "ta", "gold"]], ["fish", "tail-", ["red", "white", "ta", "gold"]]]) l.forEach(x => assert.ok(ART[k][p + x])); assert.ok(src.length < 2e6);
});
test("每张背景图里的渐变各自编号，首页和打歌页不互相抢（路灯不亮、幕布一刀切）", () => {
  const i = js.indexOf("let svgN=0;"), f = new Function(js.slice(i, js.indexOf(",CI=(", i)) + ";return svgOf")(), a = f('<mask id="fd"/><g mask="url(#fd)"/>'), b = f('<mask id="fd"/><g mask="url(#fd)"/>'); assert.match(a, /id="fd_0".*url\(#fd_0\)/); assert.match(b, /id="fd_1".*url\(#fd_1\)/);
});
test("年末的信里TA写的歌能拿进来打：要先点头、信的正文不给、没编曲说清楚去哪编（她 2027-01-01「那个年末信的歌也可以连上去吧」）", async () => {
  const mk = R("js/maker.js"), cut = (a, b) => mk.slice(mk.indexOf(a), mk.indexOf(b, mk.indexOf(a))), gate = cut("const scoreList = ", "    const songList = "), api = cut("scores: async", "      songs: async"); assert.ok(/scores:function/.test(R("js/gen-frame.js")) && /score:function/.test(R("js/gen-frame.js")));
  const mem = { x_yearLetters: { 2026: { items: { c0: { body: "信的正文", song: { title: "零点之前", lyrics: "灯" }, score: { bpm: 90, meter: 3, lyrics: "灯\n熄", sections: [{ bars: 4, lines: [{ text: "灯" }, { text: "" }] }] } }, c1: { body: "x", song: { title: "没编的" } }, c2: { body: "没歌" } } } } }; let asked = 0, yes = false; const card = {};
  const W = new Function("loadJSON", "pr", "S", "appOf", "app", "requestAppConfirm", "patchApp", "scoreRender", "fetch", "FileReader", "scoreWav", gate + ";return{" + api.replace(/,\s*$/, "") + "}")((k, d) => mem[k] || d, { current: { allChars: [{ id: "c0", name: "沈砚" }] } }, v => String(v == null ? "" : v), () => card, { id: "a", name: "g" }, (a, b, ok, c, no) => { asked++; yes ? ok() : no(); }, (i, o) => Object.assign(card, o), async () => ({ url: "blob:x", r: { t0: .15, lineMarks: [{ t: 0, si: 0, li: 0 }, { t: 2, si: 0, li: 1 }] } }), async () => ({ blob: async () => 1 }), class { readAsDataURL() { this.result = "data:audio/wav;base64,AA"; this.onload(); } }, {});
  await assert.rejects(W.scores(), /没让它拿/); yes = true; const l = await W.scores(); assert.deepEqual(l.map(x => [x.title, x.ready]), [["零点之前", true], ["没编的", false]]); await W.scores(); assert.equal(asked, 2, "给过就不再问"); const r = await W.score([l[0].id]); assert.equal(r.beats, 12); assert.deepEqual(r.lines, [{ t: .15, text: "灯" }]); assert.ok(!JSON.stringify([l, r]).includes("正文")); await assert.rejects(W.score([l[1].id]), /还没编曲/);
});
test("教程：每种音都停下来教一回，按完再教下一个，练习的也守左右手的规矩（她 2027-01-02「快到了就会停下来写个说明然后等你点」）", () => {
  const L = new Function("D", js.slice(js.indexOf("function lesson(){"), js.indexOf("const tutor=")) + ";return lesson()")({ who: { name: "沈砚" } }); assert.deepEqual(L.st.map(s => s.title), ["单点", "长按", "两个一起", "一起按住", "滑", "一路滑过去", "沈砚的音", "沈砚手滑", "失序"]);
  for (let i = 1; i < L.st.length; i++) assert.ok(L.st[i].t > L.st[i - 1].end + .2, L.st[i].title + " 来得太急"); const lp = [-9, -9], fr = [-9, -9]; for (const n of L.N.filter(n => !n.ta)) { const k = n.l < 2 ? 0 : 1; assert.ok(n.t >= fr[k] && n.t - lp[k] > .4, "一只手来不及 " + n.t); lp[k] = n.t; if (n.len) fr[k] = n.t + n.len; }
  assert.match(js, /if\(g\.tut\)return lessonEnd\(\)/); assert.ok(L.N.at(-1).t < 50, "一分钟以内");
});
test("要等的活都能先走开；小人底色没画成绿的也抠得掉，身上的白不误伤（她 2027-01-02「画小人会卡住怎么办」）", () => {
  const key = new Function("clamp", js.slice(js.indexOf("function keyOut("), js.indexOf("// 把底抠掉")) + ";return keyOut")((v, a, b) => Math.max(a, Math.min(b, v))), W = 30, H = 30, mk = bg => { const d = new Uint8ClampedArray(W * H * 4); for (let n = 0; n < W * H; n++) { const x = n % W, y = n / W | 0, me = x > 8 && x < 22 && y > 5 && y < 26, c = me ? x > 12 && x < 17 && y > 12 && y < 17 ? [250, 246, 240] : [60, 40, 80] : bg; d.set([...c, 255], n * 4); } key(d, W, H); return (x, y) => d[(y * W + x) * 4 + 3]; };
  for (const bg of [[0, 255, 0], [250, 246, 240], [120, 170, 210]]) { const a = mk(bg); assert.equal(a(1, 1), 0); assert.equal(a(28, 15), 0); assert.equal(a(10, 10), 255); assert.equal(a(14, 14), 255, "衣服上的白留着"); }
  for (const w of ["在画", "在写歌", "在填词", "在问", "打得怎么样"]) assert.match(js, new RegExp('loading\\([^;]*' + w + '[^;]*,1\\)'), w + " 没有出去的路"); assert.match(js, /先去打歌/); assert.match(js, /got\("w:fig"\)/);
});
test("取图不会永远挂着：保险仓和云上那两条都有时限（她 2027-01-02 截图「咋这样」）", async () => {
  const e = R("js/engine.js"), i = e.indexOf("const mediaCap = "), code = e.slice(i, e.indexOf("\nasync function idbImgDel", i)); const run = (nat, far) => new Function("idbImgGetOnly", "nativeMediaGet", "remoteMediaGet", "idbImgPutOnly", "setTimeout", code + ";return idbImgGet")(async () => null, nat, far, async () => {}, (f, ms) => setTimeout(f, ms / 1000)); const never = () => new Promise(() => {});
  assert.equal(await run(never, never)("a"), null); assert.equal((await run(never, async () => ({ size: 3 }))("a")).size, 3); assert.match(js, /没取到，点一下再取/); assert.match(js, /D\.noly\?""/);
});
test("小人走快画：画质放低、不锁脸；没带画质档的线路不乱加参数，平时出图照旧（她 2027-01-02「小人画的还是好慢」）", () => {
  const e = R("js/engine.js"), i = e.indexOf("  const quick = !!(opts"), line = e.slice(i, e.indexOf("\n", e.indexOf("const qualityOverride = quick"))), q = (opts, a) => new Function("opts", "a", line + ";return qualityOverride")(opts, a);
  assert.equal(q({ quick: true }, { quality: "medium" }), "low"); assert.equal(q({}, { quality: "medium" }), "medium"); assert.ok(!q({ quick: true }, {})); assert.equal(q({ quick: true }, { quality: "hd" }), "hd"); assert.match(e, /if \(!quick && !legacyShape/); assert.match(R("js/app.js"), /quick: !!o\.quick/);
});
test("小人照近在指尖那套画：十种画法一字不差，拿立绘当参考、先缩小再送（她 2027-01-02「你应该参考的是近在指尖怎么画」）", () => {
  const q = x => /const QST=(\{[\s\S]*?own:\["自己写",""\]\})/.exec(x)[1]; assert.equal(q(js), q(R("造物集作品/近在指尖.html"))); assert.match(js, /ref\?\{who:\[\],images:\[ref\]\}:\{who:\[w\.id\]\}/); assert.match(js, /1024\/Math\.max/); assert.match(js, /#00FF00/);
});
