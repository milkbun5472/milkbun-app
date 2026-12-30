// 她 2026-12-30：抽卡兑换（情侣空间扭蛋）归「情侣空间」那一格
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const eng = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
test("抽卡兑换 → couple", () => {
  const i = eng.indexOf("const APP_ROUTE_APPS"), j = eng.indexOf("function appRouteSwap");
  const f = new Function(eng.slice(i, j) + "; return appRouteKeyOf;")();
  assert.equal(f("抽卡兑换"), "couple");
});
