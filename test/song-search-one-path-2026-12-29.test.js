// 搜歌只许有一条路（她 2026-12-29：「问题是我们刻歌不是 search 吗」）。
//   群友报「一起听搜歌放歌都正常，情侣空间刻歌报 400」，病根是两边打的不是同一条路：
//   一起听那一页搜 /cloudsearch，刻歌／挂歌／让TA刻搜 /search。自己部的接口上老的 /search
//   更容易被挡，于是一边好一边坏。现在 app.js 这头统一先 /cloudsearch、不通才退回 /search。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const u = n => fs.readFileSync(new URL("../js/" + n, "file://" + __filename).pathname, "utf8");
const app = u("app.js"), ui = u("screens-ui.js"), eng = u("engine.js");
const body = (src, name) => { const i = src.indexOf("const " + name + " = async"); assert.ok(i > 0, "没找到 " + name); return src.slice(i, i + 900); };

test("只有一处决定往接口打哪条路", () => {
  assert.equal(app.split('musicRequest("/search?keywords=').length - 1, 0, "还有地方直接打老的 /search");
  assert.equal(app.split('musicRequest(path + "?keywords=').length - 1, 1, "打路径的地方不止一处");
});

test("先 /cloudsearch，这条不通才退回 /search", () => {
  const b = body(app, "neteaseSearchRows");
  const a = b.indexOf('"/cloudsearch"'), c = b.indexOf('"/search"');
  assert.ok(a > 0 && c > 0, "两条路没都写上");
  assert.ok(a < c, "顺序反了：要先新的再退回老的");
  assert.ok(/catch\s*\(e\)\s*\{\s*return await ask\("\/search"\)/.test(b), "不是在出错时才退回");
});

test("两个搜歌入口都回来问它，不各自拼路径", () => {
  for (const n of ["neteaseSearchOne", "neteaseSearchRows"]) assert.ok(app.includes("const " + n + " = async"), n + " 没了");
  assert.ok(body(app, "neteaseSearchOne").includes("neteaseSearchRows(kw, 1"), "搜第一首没走公共那层");
  const best = app.slice(app.indexOf("const neteaseSearchBest"), app.indexOf("const neteaseSearchBest") + 900);
  assert.ok(best.includes("neteaseSearchRows(kw, 10"), "搜最佳那支没走公共那层");
});

test("两种返回的字段名都认得（cloudsearch 是 ar/al，search 是 artists/album）", () => {
  const i = eng.indexOf("function neteaseTrackInfo");
  const seg = eng.slice(i, i + 500);
  for (const f of ["s.ar", "s.artists", "s.al", "s.album"]) assert.ok(seg.includes(f), "不认 " + f);
});

test("一起听那一页本来就走 cloudsearch：留个锚，哪天它改了这条用例要跟着看", () => {
  assert.ok(ui.includes('"/cloudsearch?keywords="'), "一起听那一页不再走 cloudsearch 了，两边又可能分叉");
});
