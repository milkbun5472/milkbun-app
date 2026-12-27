// 群友 2026-12-27：「接口没返回 JSON：」后面空的，还被指去「不锁脸」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const e = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
test("空回复照实说空的、带状态码", () => {
  const i = e.indexOf("const parseOut = async (r, rawTxt) => {");
  const body = e.slice(i, i + 1200);
  assert.ok(body.indexOf("站子回了一个空的") > 0 && body.indexOf("站子回了一个空的") < body.indexOf("JSON.parse(rawTxt)"));
  assert.match(body, /HTTP " \+ r\.status/);
});
test("空回复不往不锁脸上指", () => {
  const a = e.indexOf("if (/站子回了一个空的/.test(m)) throw new Error(m);"), b = e.indexOf("这个站要是不收参考照，可以在");
  assert.ok(a > 0 && a < b);
});
