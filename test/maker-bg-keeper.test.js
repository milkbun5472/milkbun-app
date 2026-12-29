// 她 2026-12-29：指尖离开界面，排着的那串就不画了
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const mk = R("js/maker.js"), app = R("js/app.js");
test("离开时还有 job 就交给后台那一份接着开，画完或回造物集就收", () => {
  assert.match(mk, /if \(cellOf\(app\.id, "job"\) && \(app\.src === "mine" \|\| granted\.current/);
  assert.match(mk, /function MakerBgKeeper\(\{ screen \}\)/);
  assert.match(mk, /if \(!appOf\(bg\.app\.id\) \|\| !cellOf\(bg\.app\.id, "job"\)\)/);
  assert.match(mk, /if \(screen === "maker" && bg\)/);
  assert.match(app, /window\.MakerBgKeeper \? h\(window\.MakerBgKeeper, \{ screen: screen \}\) : null/);
});
