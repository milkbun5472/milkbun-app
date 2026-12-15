"use strict";
// 她 2026-12-14：「不能做跟美化放一起然后如果存的是html就换上聊天吗」
//   → 她又说「就是css那格」：心声卡 .html 传在 CSS 格（原样传），导入时包成只有 stateTpl 的 chat-look 交给 lookInto，
//   放进谁的聊天就换上谁的心声卡；群里也能放。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function load() {
  const comp = fs.readFileSync("js/components.js", "utf8");
  const a = comp.indexOf("function stateTplHtmlFields("), b = comp.indexOf("function cleanStateTpl(", a);
  const c = comp.indexOf("\n}\n", b);
  assert.ok(a > 0 && b > a && c > b, "抠不出心声卡那两个函数");
  const ctx = { window: { NestWatch: { NEST: "" } }, React: { useState() {}, useEffect() {}, useRef() {} },
    STATE_TPL_HTML_MAX: 60000, STATE_TPL_DESC_MAX: 400, STATE_TPL_MAX_FIELDS: 10, console };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(comp.slice(a, c + 2), ctx);
  // importChatLook 照真的那份形状：解 chat-look、返回 look
  ctx.importChatLook = async t => JSON.parse(t).look;
  vm.runInContext(fs.readFileSync("js/nest.js", "utf8"), ctx);
  return ctx;
}

test("CSS 格收 .html，原样传、认成心声卡；带脚本的也收", () => {
  const ctx = load(), N = ctx.window.Nest;
  const html = "<!--栏\n天气 ｜ 窗外\n-->\n<div>{{心声}} {{天气}}</div>";
  const r = N.fromFile("css", html, "雨天.html");
  assert.equal(r.payload, html);
  assert.equal(r.note, "心声卡");
  // 带脚本的心声卡也收（她 2026-12-14 选了让后台放行）
  assert.equal(N.fromFile("css", "<div></div><script>x</script>", "a.html").note, "心声卡");
  // 普通 CSS 照旧
  assert.match(N.fromFile("css", "a{color:red}", "a.css").note, /CSS/);
  const nest = fs.readFileSync("js/nest.js", "utf8");
  assert.match(nest, /css: "\.css,\.html/);
  assert.match(nest, /isStateCard \? \["chat", "group"\]/);
  assert.match(nest, /if \(isStateCard\) await lookInto\(where, x\.id, stateHtmlLook\(d\.payload\), props\)/);
});

test("放进单聊换上心声卡；放进群也收", async () => {
  const ctx = load(), N = ctx.window.Nest;
  const payload = JSON.stringify({ kind: "chat-look", v: 1, look: { stateTpl: { html: "<div>{{心声}}</div>", fields: [] } }, assets: {} });
  const got = [];
  const props = { onPatchLook: (where, id, patch) => got.push([where, id, patch]) };
  await N.lookInto("chat", "c1", payload, props);
  await N.lookInto("group", "g1", payload, props);
  assert.equal(got[0][2].stateTpl.html, "<div>{{心声}}</div>");
  assert.equal(got[1][0], "group");
  assert.equal(got[1][2].stateTpl.html, "<div>{{心声}}</div>");
});

test("聊天美化那格不收 html", () => {
  const N = load().window.Nest;
  assert.throws(() => N.fromFile("look", "<div>{{心声}}</div>", "x.html"), /不是聊天美化/);
});
