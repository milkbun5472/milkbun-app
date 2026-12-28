// 她 2026-12-28：「有啥办法不会那么占位置」。造物集的 app 跟角色、聊天住同一个仓库，
//   仓库一大手机就容易整个回收掉（开屏有天数、里面空了那一种）。先让人看得见占了多少。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const maker = fs.readFileSync(path.join(__dirname, "..", "js", "maker.js"), "utf8");
const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");

test("每个 app 后面写着多大", () => {
  assert.ok(/sizeTxt\(bytesOf\(a\.id\)\)/.test(maker), "整理页每一行要带体积");
});

test("体积算的是四样，而且不许 parse 大代码", () => {
  const m = maker.match(/const bytesOf = id => ([^\n]+)/);
  assert.ok(m, "找不到 bytesOf");
  for (const k of ["HK(id)", "DK(id)", "PK(id)", "WK(id)"]) assert.ok(m[1].includes(k), k + " 没算进去");
  assert.ok(/const rawLen = k =>[^\n]*__txtMirror/.test(maker), "要走金库镜像拿原文长度");
  assert.ok(!/const rawLen = k =>[^\n]*loadJSON/.test(maker), "不许在 rawLen 里 parse");
});

test("整理页有一行总计，占大了会变色提醒", () => {
  assert.ok(maker.includes("这些 app 一共占 "), "没有总计那一行");
  assert.ok(/20971520/.test(maker), "没有 20MB 那道提醒线");
});

test("存储占用明细认得出造物集，而且分三行", () => {
  for (const [k, name] of [["x_mkHtml_", "造物集·app 代码"], ["x_mkData_", "造物集·app 自己存的"], ["x_mkPrev_", "造物集·以前的版本"]])
    assert.ok(ui.includes('["' + k + '", "' + name + '"]'), k + " 没登记");
  assert.ok(ui.includes('["x_maker", "造物集"]'), "剩下的造物集键没兜底");
});

test("细的排在粗的前面，不然全被 x_mk 吃掉", () => {
  assert.ok(ui.indexOf('["x_mkHtml_"') < ui.indexOf('["x_mk", "造物集"]'));
  assert.ok(ui.indexOf('["x_mkData_"') < ui.indexOf('["x_mk", "造物集"]'));
});

// ── 以前的版本压着存（她 2026-12-28）──────────────────────────────
test("压的是以前的版本，不是正在用的那份", () => {
  assert.ok(/keepVer\(id, old\)/.test(maker), "换下来的那份要走 keepVer");
  assert.ok(/const htmlOf = id => isFt\(id\) \? S\(g\.FINGERTIP_HTML\) : S\(loadJSON\(HK\(id\), ""\)\)/.test(maker), "正在用的那份必须还是同步直读，不许改成压的");
});

test("压完要自己解回来核对过才算数", () => {
  const m = maker.match(/function keepVer[\s\S]*?\n  \}/);
  assert.ok(m, "找不到 keepVer");
  assert.ok(/unzipText\(z\)/.test(m[0]) && /back === old/.test(m[0]), "没有解回来逐字核对");
  assert.ok(/z\.length < old\.length/.test(m[0]), "压完反而更大的也该存原文");
  assert.ok((m[0].match(/plain/g) || []).length >= 4, "压不动的几条路都要退回存原文");
});

test("老条目照样认，新条目列表上读得出字数", () => {
  assert.ok(/x\.html \|\| x\.z/.test(maker), "versOf 要同时认老的 {html} 和压过的 {z}");
  assert.ok(/const verLen = x => x && x\.z \? \(x\.n \|\| 0\)/.test(maker), "压过的要靠存下来的字数显示");
});

test("解不开的那一版不许换过去", () => {
  assert.ok(/if \(!S\(t\)\.trim\(\)\) \{ say\("这一版读不出来，没有换"\); return; \}/.test(maker));
});
