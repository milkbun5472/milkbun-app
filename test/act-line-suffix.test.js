// 群友 2026-12-20：面具叫「xx酱」、真名「xx」，动描转成「他看向你酱」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const e = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const i = e.indexOf("const ACT_PAIR ="), j = e.indexOf('if (typeof window !== "undefined") window.ActLine', i);
const f = new Function(e.slice(i, j) + "\nreturn actLineAs;")();
test("名字后面贴着的称呼一起换成「你」", () => {
  assert.equal(f("看向小雪酱", "", ["小雪"], ""), "看向你");
  assert.equal(f("看向 小雪ちゃん", "", ["小雪"], ""), "看向你");
  assert.equal(f("把伞递给小雪姐姐", "", ["小雪"], ""), "把伞递给你");
  assert.equal(f("看向小雪", "", ["小雪"], ""), "看向你");
});
