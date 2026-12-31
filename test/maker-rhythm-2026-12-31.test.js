// 造物集音游（她 2026-12-31「我们造物集能不能做音游啊」「可以在后面看也可以q版小人加油之类的」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), src = R("造物集作品/漏拍.html"), js = [...src.matchAll(/<script>\n([\s\S]*?)<\/script>/g)].pop()[1];
const a = js.indexOf("const FFT="), b = js.indexOf("const DEMO="), M = new Function("wait", "clamp", js.slice(a, b) + ";return{analyse,chart,tune}")(() => Promise.resolve(), (v, x, y) => Math.max(x, Math.min(y, v)));
test("自己听歌出谱：拍速认得准，音踩在拍子上，同一道不叠，越难越密", async () => {
  const t = M.tune(), z = await M.analyse(t.x, t.sr); assert.ok(Math.abs(z.bpm - 104) < .5, "认成 " + z.bpm); let last = 0;
  for (const d of "emh") { const c = M.chart(z, d, "x"), g = 60 / 104 / 4, off = c.map(v => Math.abs(v[0] / 1000 - Math.round(v[0] / 1000 / g) * g)).sort((p, q) => p - q); assert.ok(off[off.length >> 1] < .01); assert.ok(c.length > last * 1.3); last = c.length; const e = {}; c.forEach(v => { assert.ok(!(e[v[1]] > v[0]), "同一道叠了"); e[v[1]] = v[0] + v[2]; }); assert.deepEqual(M.chart(z, d, "x"), c, "同一首歌每次出的谱一样"); }
});
test("打的时候浮球让开，退出一定放回来；小人能借给别的 app", () => {
  const mk = R("js/maker.js"); assert.match(R("js/gen-frame.js"), /quiet:function\(on\)/); assert.match(mk, /if \(!props\.__bg\) quietAll\(false\)/); assert.match(mk, /figs: FT \? FT\.figsOf\(id\)/);
  const i = mk.indexOf("function quietAll"), doc = { m: {}, getElementById: k => doc.m[k] || null, createElement: () => ({ remove() { delete doc.m[this.id]; } }), head: { appendChild: e => { doc.m[e.id] = e; } } }, q = new Function("g", mk.slice(i, mk.indexOf("d.head.appendChild(s); }", i) + 24) + ";return quietAll")({ document: doc }); q(true); q(true); assert.match(doc.m["maker-quiet"].textContent, /data-assistant-dock/); q(false); assert.equal(Object.keys(doc.m).length, 0); q(false);
});
