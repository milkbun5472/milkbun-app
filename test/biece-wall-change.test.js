const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("别册自己的图：已选着时再点就换一张；图读不出来也露「换一张」", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js/biece.js"), "utf8");
  assert.ok(s.includes('if (cfg.wall && P.k !== "custom") setCfg({ paper: "custom" }); else if (wallRef.current) wallRef.current.click();'));
  assert.ok(s.includes('(P.k === "custom" || (cfg.paper === "custom" && cfg.wall)) ? h("div", { "data-wk": "biecewallset"'));
});
