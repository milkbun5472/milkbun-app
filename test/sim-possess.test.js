const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("模拟器夺舍：开局挑「这一局我是谁」，她本人可出场；宿主按他来当「我」", () => {
  const s = rd("js/sim.js"), a = rd("js/app.js");
  assert.ok(s.includes('"data-wk": "simas"') && s.includes("asId, meIn: !!(asId && meIn)") && s.includes('asId: cfg.asId || "", meIn: !!cfg.meIn'));
  assert.ok(s.includes("cfg.ids.filter(id => id !== cfg.asId)"));
  assert.ok(a.includes("const simMe = g =>") && a.includes(".filter(c => !asC || c.id !== asC.id)") && a.includes("（也在这个世界里，跟别人一样由你来演）"));
});
