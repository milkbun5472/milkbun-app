// 2026-11-30 她转来救援页那张图：「刷新没有完成：首页仍不是 v90.404」——而首页就是那一版。
// 病根：出炉那一版把脚本装订成七块，每块的 ?v= 是纯内容哈希，版本号从地址里消失了，
//       救援页却还在从地址里读版本，于是公共版上刷新成功也永远判失败。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const rescue = fs.readFileSync(__dirname + "/../rescue.html", "utf8");
const index = fs.readFileSync(__dirname + "/../index.html", "utf8");
const bump = fs.readFileSync(__dirname + "/../scripts/bump-version.mjs", "utf8");

// 公共版那一版首页长这样：主脚本带内容哈希，版本号只剩标记那一行
const PUBLIC = '<meta name="app-version" content="90.416" />\n'
  + '<script src="js/bundle.js?v=7d7c0802c8988796"></script>\n'
  + '<script src="js/bundle-7.js?v=bca0c4a94b5b7285"></script>';

test("首页带着版本标记，发版脚本认它也换它", () => {
  assert.match(index, /<meta name="app-version" content="[\d.]+" \/>/);
  const m = /name="app-version" content="([\d.]+)"/.exec(index)[1];
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8").match(/APP_VERSION\s*=\s*"v([\d.]+)"/)[1];
  assert.equal(m, app, "标记跟 APP_VERSION 对不上");
  assert.match(bump, /name="app-version" content="\(\[\\d\.\]\+\)"/);        // 收进来比大小
  assert.match(bump, /\(name="app-version" content="\)\[\\d\.\]\+/);          // 发版时换掉
});

test("救援页认版本只认那一行标记，不从地址里读", () => {
  const i = rescue.indexOf("const mark=indexText.match("), j = rescue.indexOf("const mains=", i);
  assert.ok(i > 0 && j > i, "抠不出认版本那一段");
  const seg = rescue.slice(i, j);
  const re = /const mark=indexText\.match\((\/.+?\/)\);/.exec(seg);
  assert.ok(re, "找不到那条正则");
  const hit = new RegExp(re[1].slice(1, -1)).exec(PUBLIC);
  assert.ok(hit && hit[1] === "90.416", "公共版那种首页读不出版本");
  assert.ok(!/js\/\(\?:bundle\|app\)\\.js\\\?v=\(\[\^"'\]\+\)/.test(seg), "又回去从地址里读版本了");
});

test("主程序那几块挨个问一句，装订成几块就问几块", () => {
  const i = rescue.indexOf("const mains="), j = rescue.indexOf("serviceWorker\" in navigator", i);
  const seg = rescue.slice(i, j);
  const re = /indexText\.match\((\/.+?\/g)\)/.exec(seg);
  assert.ok(re, "找不到挑主脚本那条正则");
  const hits = PUBLIC.match(new RegExp(re[1].slice(1, -2), "g")) || [];
  assert.equal(hits.length, 2, "bundle-7 这种带编号的没被算进去");
  assert.match(seg, /method:"HEAD"/);
  assert.match(seg, /text\\\/html/);   // 拿到网页＝那一块没发上去
});
