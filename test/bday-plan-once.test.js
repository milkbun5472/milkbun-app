// 群友 2026-12-27：同一个生日信封五秒里调了十来次「生日计划」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("拆信封进行中不再发第二次", () => {
  const i = app.indexOf("const openBdayPlan = async (c, m) => {");
  const body = app.slice(i, app.indexOf("\n  };", i));
  const g = body.indexOf("if (bdayOpeningRef.current[c.id])"), call = body.indexOf("runProbe(");
  assert.ok(g > 0 && g < call, "闸要在调用之前");
  assert.match(body, /finally \{ delete bdayOpeningRef\.current\[c\.id\]/);
});
