// 救援页出错记录（2026-11-03）：白屏时唯一打得开的页面要能看到 x_errlog 并一键复制。
// 锚钉在函数名和常量名上（施工规则/anchor-on-code.md），不钉文案和注释。
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const rescue = fs.readFileSync(path.join(ROOT, "rescue.html"), "utf8");
const index = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const manual = fs.readFileSync(path.join(ROOT, "js/assistant-manual.js"), "utf8");

test("救援页有 errReport/showErrLog，并读 x_errlog", () => {
  const i = rescue.indexOf("function errReport(");
  const j = rescue.indexOf("function showErrLog(", i);
  assert.ok(i > 0 && j > i, "抠不出 errReport / showErrLog");
  const seg = rescue.slice(i, j);
  assert.ok(seg.includes('localStorage.getItem("x_errlog")'), "errReport 没读 x_errlog");
  assert.ok(seg.includes("navigator.userAgent"), "报告里没带机型，群里还是只能猜");
});

test("救援页只读不写：不许在这一页碰 setItem/removeItem/clear", () => {
  const i = rescue.indexOf("function errReport(");
  assert.ok(i > 0);
  const seg = rescue.slice(i);
  for (const bad of ["localStorage.setItem", "localStorage.removeItem", "localStorage.clear", "indexedDB.deleteDatabase"]) {
    assert.ok(!seg.includes(bad), "救援页出错记录那一段不许写本机数据：" + bad);
  }
});

test("复制有 clipboard 和 execCommand 两条路", () => {
  const i = rescue.indexOf("function showErrLog(");
  assert.ok(i > 0);
  const seg = rescue.slice(i, rescue.indexOf("(async function rescue(", i));
  assert.ok(seg.includes("navigator.clipboard"), "没有 clipboard");
  assert.ok(seg.includes('document.execCommand("copy")'), "没有老浏览器那条退路");
});

test("?log=1 只看记录、不走刷新跳转；刷新失败时自动摊开记录", () => {
  const i = rescue.indexOf("(async function rescue(");
  assert.ok(i > 0);
  const seg = rescue.slice(i);
  const gate = seg.indexOf("/[?&]log=1/");
  const jump = seg.indexOf("index.html?launch=");
  assert.ok(gate > 0 && jump > gate, "?log=1 的闸没有挡在跳回首页之前");
  assert.ok(seg.slice(seg.indexOf("} catch (error)")).includes("showErrLog()"), "刷新失败那一支没摊开记录");
});

test("白屏卡和攻略都指得到这一页", () => {
  assert.ok(index.includes("rescue.html?log=1"), "开机白屏那张卡没给出错记录的入口");
  assert.ok(manual.includes("看出错记录") && manual.includes("?log=1"), "攻略里没写怎么看出错记录");
});

// 2026-11-04：出炉那一版把脚本装订成 js/bundle.js，救援页写死 app.js 导致它永远判
// 「刷新没有完成」。核验必须认得出【两种首页】，而且指纹后面还缀着内容哈希。
test("核验认得出 app.js 和 bundle.js 两种首页，正文判定容得下压缩", () => {
  const TARGET = rescue.match(/TARGET="([\d.]+)"/)[1];
  const src = rescue.slice(rescue.indexOf("(async function rescue("));
  assert.ok(!/["']app\.js\?v=["']\s*\+/.test(src) && !src.includes('"app.js?v="'),
    "还在写死 app.js，装订过的首页会被判成刷新失败");
  // 2026-11-30 起认版本只认首页那一行 <meta name="app-version">（装订后每块的 ?v= 是内容哈希，不带版本号）；
  //   主脚本另外一块块点名，看是不是真发上去了。两种首页都要认得出
  assert.match(src, /indexText\.match\(\/name="app-version" content="\(\[\\d\.\]\+\)"\/\)/, "没有认首页里的版本标记");
  assert.match(src, /mark\[1\]!==TARGET/, "版本标记没跟 TARGET 比");
  const mm = src.match(/indexText\.match\((\/js[^\n]+?\/g)\)/);
  assert.ok(mm, "没有从首页里点名主脚本那一步");
  const re = new RegExp(mm[1].slice(1, -2), "g");
  for (const [tag, line] of [
    ["源码", 'src="js/app.js?v=' + TARGET + '"'],
    ["出炉", 'src="js/bundle-core.js?v=807b4fa1dc783d69"'],
  ]) assert.ok((line.match(re) || []).length === 1, tag + "那种首页认不出来：" + line);
  // 首页那行标记跟 TARGET 对不对得上，归 rescue-version-mark.test.js 管
  // 压过的正文没有空格：APP_VERSION="v89.065"
  //   现在根本不读正文了（认首页标记＋逐块问文件在不在），只守住别回去按带空格的写法认
  assert.ok(!/APP_VERSION = "/.test(src) && !/APP_VERSION = \\"/.test(src), "正文判定还在认死空格，minify 过的 bundle 会判失败");
});

// 2026-11-15：救援页能打开、app 进不去时，「测一下下载」把开机脚本挨个拉一遍量网速。
test("救援页出错记录里有「测一下下载」：绕开离线缓存、只读不写、结果跟着复制", () => {
  const path = require("path");
  const html = fs.readFileSync(path.join(__dirname, "..", "rescue.html"), "utf8");
  assert.ok(html.includes('id="probe"'), "缺开始测的按钮");
  assert.match(html, /probe=" \+ t0, \{ cache: "no-store"/, "要带一次性参数、不走缓存，量的才是真网速");
  assert.ok(html.includes('[^>]*\\ssrc="'), "只认真 src，别把延后脚本的 data-src 算进开机");
  assert.ok(html.includes('if (probe) head.push("", probe);'), "测速结果要跟着「复制全部」一起出去");
  const fn = html.slice(html.indexOf("async function probeDownloads"), html.indexOf("function showErrLog"));
  assert.ok(!/localStorage\.(setItem|removeItem|clear)|caches\.delete|unregister/.test(fn), "测速不许写存档、不许清缓存");
});
