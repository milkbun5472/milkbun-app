// 群友 2026-12-26：造物集和别的页点进去整屏白。内联脚本里炸的错不会从 appendChild 抛出来，只走 window 的 error 事件
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("装的时候炸了要记下来，剩下的照样装完，也不重跑", async () => {
  const mk = src => ({ a: { "data-lazy": "x", "data-src": src }, getAttribute(k) { return this.a[k]; }, setAttribute(k, v) { this.a[k] = v; } }), tags = [mk("a.js"), mk("b.js")];
  let on = null, runs = 0; const g = { addEventListener: (t, f) => { if (t === "error") on = f; }, removeEventListener: () => { on = null; } };
  const document = { querySelectorAll: () => tags, createElement: () => ({}), hidden: false, head: { appendChild: () => { if (++runs === 1) on({ message: "Identifier 'A' has already been declared" }); } } };
  new Function("window", "document", "fetch", "navigator", read("js/lazy-mods.js"))(g, document, async () => ({ ok: true, text: async () => "1" }), {});
  await g.LazyMods.load("x"); await g.LazyMods.load("x");
  assert.equal(runs, 2); assert.match(g.LazyMods.hurtOf("x"), /already been declared/); assert.equal(on, null, "听完要撤掉");
});
test("装完了却没有这一页：说明白、给刷新，不画空的", () => {
  const c = read("js/components.js"); assert.match(c, /return R \? h\(R, props\) : h\(LazyMissing,/); const i = c.indexOf("function LazyMissing("), b = c.slice(i, c.indexOf("\n}\n", i)); assert.match(b, /location\.reload\(\)/); assert.match(b, /onBack/);
});
test("造物集：没画出来会报一声，读存档出错也照样打开", () => {
  const m = read("js/maker.js"), f = read("js/gen-frame.js"); assert.match(f, /fn:'__blank'/); assert.match(m, /d\.fn === "__blank"/); assert.match(m, /unstow\(x, known\.current\)\.catch/); assert.match(m, /"data-part": "reopen"/);
});
test("读图不会一直等下去", () => { const e = read("js/engine.js"), i = e.indexOf("async function idbImgGetOnly("); assert.match(e.slice(i, i + 600), /setTimeout\(\(\) => rej/); });
