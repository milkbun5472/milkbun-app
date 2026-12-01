// 她 2026-12-01「配了翻译 api 没刷出来，能不能加个刷新翻译」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const c = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8"), e = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("译文底下有「重译」：不读缓存，照现在的设置再翻", () => {
  assert.match(e, /const cached = opts && opts\.fresh \? null : transCacheGet\(text\);/);
  assert.match(c, /translateLongToZh\(text, lang, Object\.assign\(\{ fresh: true \}/);
  assert.equal((c.match(/"data-wk": "translateredo", onClick: redo/g) || []).length, 2, "整块和夹在行里那两种都要有"); assert.ok(!/"重译"\)/.test(c), "重译做成一个小 ↻，不摆两个字");
});
test("长文切块那条也把 fresh 往下传", () => {
  const a = e.indexOf("async function translateLongToZh"), b = e.slice(a, e.indexOf("\nasync function translateToZh", a));
  assert.match(b, /translateToZh\([^)]*, lang, opts\)/);
});
test("译文缓存走 loadJSON／saveJSON，不直接碰 localStorage（x_ 键开机会搬进 IDB）", () => {
  const a = e.indexOf("function transCacheGet"), b = e.slice(a, e.indexOf("// translatableLang 已经判出语种了", a));
  assert.ok(!/localStorage\.(getItem|setItem)\(TRANS_CACHE_KEY/.test(b));
  assert.match(e, /_transMem = loadJSON\(TRANS_CACHE_KEY, \{\}\)/); assert.match(b, /saveJSON\(TRANS_CACHE_KEY, _transBox\(\)\)/);
});
test("译文缓存放到 3000 条、内存一份攒着写；不进云存档", () => {
  assert.match(e, /const TRANS_CACHE_MAX = 3000;/);
  assert.match(e, /function _transBox\(\)/);
  const cl = fs.readFileSync(path.join(__dirname, "../js/cloud.js"), "utf8");
  assert.match(cl, /x_transCache: 1/);
});
