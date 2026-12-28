// 小窝改昵称（她 2026-12-28：「我们小窝能改id吗」）。
//   昵称同时是登录名，所以这一份钉住三件事：入口只给本人、改之前要密码、
//   并且一定要把「以后用新名字登录」说出口（不说的话第二天准有人来问怎么登不上）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const nest = fs.readFileSync(path.resolve(__dirname, "..", "js/nest.js"), "utf8");

test("改昵称走 /auth/name，带新名字和现在的密码", () => {
  assert.match(nest, /api\("\/auth\/name", \{ method: "POST", body: \{ name: neu, password: pw \} \}\)/);
});

test("要先填一次现在的密码才改得动", () => {
  const seg = nest.slice(nest.indexOf("const changeName"), nest.indexOf("const changePw"));
  assert.match(seg, /现在的密码/);
  assert.match(seg, /if \(!pw\) return;/);
});

test("改之前就说清楚「登录也得用新的」，改完再说一次新名字", () => {
  const seg = nest.slice(nest.indexOf("const changeName"), nest.indexOf("const changePw"));
  assert.match(seg, /登录也得用新的/);
  assert.match(seg, /以后用「" \+ nm \+ "」登录/);
});

test("改完卡片上的名字当场换掉，不用退出去重进", () => {
  const seg = nest.slice(nest.indexOf("const changeName"), nest.indexOf("const changePw"));
  assert.match(seg, /setD\(x => x \? Object\.assign\(\{\}, x, \{ user: Object\.assign\(\{\}, x\.user, \{ name: nm \}\) \}\) : x\)/);
});

test("钮只摆在自己的小窝里，跟改密码、退出登录同一排", () => {
  const i = nest.indexOf('wk: "nestname"');
  assert.ok(i > 0, "没找到改昵称的钮");
  const row = nest.slice(nest.lastIndexOf("self ?", i), nest.indexOf("\n", i));
  assert.match(row, /nestpw/);
  assert.match(row, /nestlogout/);
});
