const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/cloud.js", "utf8");
// 造物集只留本机：上云不带、恢复和退出登录不删（她 2026-12-23）
test("造物集那一家的键认得准", () => {
  const m = /const MAKER_KEY = \(k\) => typeof k === "string" && (\/.+?\/)\.test\(k\);/.exec(S); assert.ok(m);
  const re = eval(m[1]);
  ["x_makerApps", "x_makerDesks", "x_makerPlans", "x_makerDraft", "x_mkHtml_a1", "x_mkPrev_a1", "x_mkData_a1", "x_mkDesk_d1", "x_mkPlan_p1", "x_mkWidget_a1"].forEach(k => assert.ok(re.test(k), k));
  ["x_memLib", "x_mkt", "x_maker", "x_characters"].forEach(k => assert.ok(!re.test(k), k));
});
test("上云两条路都跳过造物集", () => {
  assert.match(S, /\.filter\(\(k\) => k\.startsWith\("x_"\) && !LOCAL_ONLY\[k\] && !MAKER_KEY\(k\)/);
  assert.match(S, /if \(v != null && !LOCAL_ONLY\[k\] && !MAKER_KEY\(k\)/);
});
test("从云端恢复：本机有造物集就整份留着", () => {
  assert.match(S, /idbTxtApplySnapshot\(data \|\| \{\}, \(tableMemoryMode\(\) \? \["x_memLib"\] : \[\]\)\.concat\(keepMaker \? mkLocal : \[\]\)\)/);
  assert.match(S, /!\(keepMaker && MAKER_KEY\(k\)\)/);
  assert.match(S, /if \(keepMaker && data && typeof data === "object"\) \{ data = Object\.assign\(\{\}, data\); Object\.keys\(data\)\.forEach\(\(k\) => \{ if \(MAKER_KEY\(k\)\) delete data\[k\]; \}\); \}/);
});
test("退出登录不删造物集", () => {
  assert.match(S, /return k\.startsWith\("x_"\) && !MAKER_KEY\(k\);/);
});
