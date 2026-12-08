// 同人文的两道上限（她 2026-12-03：「但是如果都进 idb 了 是不是可以不弄上限」）
// 真闸门不是本机空间（x_fanfic_ 整摊在 IndexedDB 里），是云同步那一行 jsonb 的 50 MB。
// 所以：作者名册的 60 位去掉（只留跑飞保险丝），文章改按体积封顶，而且挤之前要出声。
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");

const fic = fs.readFileSync(__dirname + "/../js/fanfic-core.js", "utf8");
const page = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");

// 把 saveFics 那一段抠出来真跑一遍——认的是行为，不是文件里出现过那几个字
function makeSaveFics() {
  const i = fic.indexOf("  const FIC_KEEP_BYTES");
  const j = fic.indexOf("  function loadCPs()", i);
  assert.ok(i > 0 && j > i, "抠不出 saveFics 那一段");
  const seg = fic.slice(i, j);
  const box = { saved: null };
  const f = new Function("K_FICS", "protectedFic", "saveJSON", seg +
    "\n; return { saveFics: saveFics, takeFicTrim: takeFicTrim, ficBytes: ficBytes };");
  const api = f("x_fanfic_fics", function (x) { return !!(x && x.onShelf); },
    function (k, v) { box.saved = v; return true; });
  api.box = box;
  return api;
}

function mk(n, chars, extra) {
  const a = [];
  for (let i = 0; i < n; i++) a.push(Object.assign({
    id: "f" + i, title: "第" + i + "篇", updatedAt: 1000 + i,
    chapters: [{ content: "字".repeat(chars), endHook: "" }],
  }, extra || {}));
  return a;
}

test("作者名册那个 60 位去掉了，只留跑飞保险丝", () => {
  assert.doesNotMatch(fic, /slice\(0, 60\)\)/, "名册还卡在 60 位");
  const m = /const AUTHOR_KEEP = (\d+);/.exec(fic);
  assert.ok(m, "连保险丝都没留");
  assert.ok(Number(m[1]) >= 500, "保险丝定得比原来还紧，等于没改");
  assert.match(fic, /slice\(0, AUTHOR_KEEP\)/, "保险丝写了但没接上");
});

test("文章按体积封顶：短篇装得下远超 150 篇", () => {
  const api = makeSaveFics();
  const list = mk(400, 300);                 // 四百篇短篇，总共一两兆
  api.saveFics(list);
  assert.strictEqual(api.box.saved.length, 400, "短篇也被按篇数砍了");
  assert.strictEqual(api.takeFicTrim(), null, "没挤掉东西却报了一句");
});

test("长连载堆到超预算才挤，而且只挤最旧的", () => {
  const api = makeSaveFics();
  const list = mk(300, 60000);               // 每篇六万字 ≈ 120 KB，三百篇远超预算
  api.saveFics(list);
  const kept = api.box.saved;
  assert.ok(kept.length < 300, "超了预算还一篇不挤");
  assert.ok(kept.length >= 60, "挤到只剩几十篇以下了，底线没守住");
  const ids = kept.map(f => f.id);
  assert.ok(ids.indexOf("f299") >= 0, "把最新的那篇挤掉了");
  assert.ok(ids.indexOf("f0") < 0, "最旧的那篇反而留着");
});

test("收藏的不占额度，一篇都不许挤掉", () => {
  const api = makeSaveFics();
  const list = mk(300, 60000, { onShelf: true });
  api.saveFics(list);
  assert.strictEqual(api.box.saved.length, 300, "★ 收着的也被挤掉了");
});

test("挤之前要出声：记一笔，界面那侧弹话", () => {
  const api = makeSaveFics();
  api.saveFics(mk(300, 60000));
  const trim = api.takeFicTrim();
  assert.ok(trim && trim.n > 0, "悄悄删了她写的东西，一句话都没说");
  assert.strictEqual(api.takeFicTrim(), null, "取走一次之后还会重复弹");
  assert.match(page, /const trim = takeFicTrim\(\)/, "界面那侧没接这一笔");
  assert.match(page, /trim && trim\.n\) props\.toast/, "记了一笔却没弹出来");
  assert.match(page, /☆/, "没告诉她怎么留住想留的那篇");
});
