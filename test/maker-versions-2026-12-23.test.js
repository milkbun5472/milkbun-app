const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/maker.js", "utf8");
const N = require("fs").readFileSync(__dirname + "/../js/nest.js", "utf8");
test("以前的版本最多留 5 份，老的一份字符串也认", () => {
  assert.match(S, /const VER_MAX = 5;/);
  const m = /const versOf = (id => \{[^\n]+\});/.exec(S); assert.ok(m);
  let store = null; const loadJSON = () => store, PK = id => id, S2 = v => String(v == null ? "" : v);
  const versOf = eval("(" + m[1].replace(/\bS\(/g, "S2(") + ")");
  store = "旧的"; assert.deepStrictEqual(versOf("a"), [{ html: "旧的", ts: 0 }]);
  store = [{ html: "x", ts: 1 }, null, { html: "" }]; assert.deepStrictEqual(versOf("a"), [{ html: "x", ts: 1 }]);
  assert.match(S, /\.slice\(0, VER_MAX\)\)/);
});
test("删 app 时把做到一半的单子一起收掉", () => { assert.match(S, /plansOpen\(\)\.filter\(k => planOf\(k\)\.appId === id\)\.forEach\(dropPlan\); \}/); });
test("名字长度统一成 8", () => { assert.match(S, /const NAME_MAX = 8,/); assert.ok(!/slice\(0, 12\) \|\| "没起名"/.test(S)); });
test("小窝更新到新版之前先问一句", () => { assert.match(N, /it\.kind === "maker" && makerHad\(it\.id\) && !importWithHeart\.ok\) \{ requestAppConfirm\("换成这一版？"/); });
