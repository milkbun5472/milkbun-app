// 2026-11-29 她转来群里：「刷新后进去只能看到 27 号的更新日志，28、29 的都没了」
// 三条病根，各钉一条：
//   ① 延后加载的六十多个文件被当成了开机就要的块（`data-src="` 的结尾正好是 `src="`），
//      后台要先下十几兆才肯换版，网慢的人永远下不完 → 壳一直停在某一天那版；
//   ② 这一炉下完时线上早就换了好几版，还是把这份旧的装成 __index__ → 下次开机版本往回退；
//   ③ 下齐了不告诉页面，开着的那一页还是旧的，主屏图标打开的连地址栏都没有。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const sw = fs.readFileSync(__dirname + "/../sw.js", "utf8");
const idx = fs.readFileSync(__dirname + "/../index.html", "utf8");

function seg(src, from, to) {
  const i = src.indexOf(from), j = src.indexOf(to, i);
  assert.ok(i > 0 && j > i, "抠不出 " + from);
  return src.slice(i, j);
}

test("开机就要的块和延后加载的块分开数", () => {
  const eager = seg(sw, "function shellAssets(", "function lazyAssets(");
  const re = /const re = (\/[^\n]+\/g);/.exec(eager);
  assert.ok(re, "shellAssets 里没有那条正则");
  // 真拿它跑一遍：data-src 不许被当成开机就要的块
  const html = '<script src="js/a.js?v=1"></script>\n<script type="text/lazy" data-src="js/b.js?v=2"></script>';
  const hits = html.match(new RegExp(re[1].slice(1, -2), "g")) || [];
  assert.equal(hits.length, 1, "data-src 又被当成开机就要的块了");
  assert.ok(/a\.js/.test(hits[0]) && !/b\.js/.test(hits[0]));
  assert.match(sw, /function lazyAssets\(html\)/);
  assert.match(seg(sw, "function lazyAssets(", "async function missingAssets("), /data-src="/);
});

test("延后加载的那几份不许被清掉：旧壳点进那个功能时还要按自己那版的地址拿", () => {
  const ins = seg(sw, "async function installShell(", "\n}\n");
  assert.match(ins, /const keep = new Set\(urls\.concat\(shellAssets\(prevHtml\), lazyAssets\(html\), lazyAssets\(prevHtml\)\)\)/);
  assert.match(seg(sw, "async function keptAssets(", "async function serveShell("), /shellAssets\(h\)\.concat\(lazyAssets\(h\)\)/);
});

test("下完了先回头看线上还是不是这一版，才换 __index__", () => {
  const ins = seg(sw, "async function installShell(", "\n}\n");
  const a = ins.indexOf("cache: \"no-store\" }"), b = ins.indexOf('cache.put("__index__"');
  assert.ok(b > 0, "抠不出换 index 那一步");
  const check = ins.lastIndexOf("!== html", b);
  assert.ok(check > 0 && check < b, "换 index 之前没有回头核对线上那一版");
});

test("新版装好了告诉还开着的页面，页面摆一条「换」", () => {
  assert.match(seg(sw, "async function installShell(", "\n}\n"), /postMessage\(\{ type: "SHELL_READY" \}\)/);
  assert.match(idx, /SHELL_READY"\) showNewVersionBar\(\)/);
  const bar = seg(idx, "function showNewVersionBar(", "\n      }\n");
  assert.match(bar, /location\.reload\(\)/);
  assert.match(bar, /不会动到你的任何东西/);   // 点之前先说清楚不碰存档
});
