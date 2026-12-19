const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("日程 AI 排／删跟着日历点开那天所在的那一周", () => {
  const a = rd("js/app.js"), c = rd("js/components.js");
  assert.ok(a.includes("const schedWeekKeysFrom = (char, dayKey) =>") && a.includes(".filter(k => k >= today)"));
  assert.ok(a.includes("onGenWeek: async (c, wish, dayKey) =>") && a.includes("onDelSchedWeek: (c, dayKey) =>"));
  assert.ok(c.includes("schedWeekKeys(curChar, daySel)") && c.includes('onGenWeek(curChar, "", daySel)') && c.includes("onDelSchedWeek(curChar, daySel)"));
});
