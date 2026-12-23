const test = require("node:test"); const assert = require("node:assert");
const fs = require("fs"), R = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
const S = R("maker.js"), A = R("app.js"), F = R("gen-frame.js");
test("线路：她挑的最大，没挑时杂活走后台", () => {
  assert.match(S, /const routeOf = o => \{ const r = S\(\(appOf\(app\.id\) \|\| \{\}\)\.route\); return r \|\| \(o && o\.cheap \? "bg" : ""\); \};/);
  assert.match(S, /route: routeOf\(o\), onText:/);
  assert.match(S, /route: routeOf\(o\), ask: ask\.slice\(0, 8000\)/);
  const m = /const makerRoute = \(r, lead\) => ([^\n]+);\n/.exec(A); assert.ok(m);
  const bgActive = "BG", active = "ON", offlineActive = "OFF", apiFor = id => "ON:" + id, offlineApiFor = id => "OFF:" + id, pickRoute = (id, fb) => id === "p1" ? "P1" : fb;
  const f = eval("((r, lead) => " + m[1] + ")");
  assert.strictEqual(f("bg"), "BG"); assert.strictEqual(f("online", { id: "a" }), "ON:a"); assert.strictEqual(f("offline"), "OFF");
  assert.strictEqual(f("p1"), "P1"); assert.strictEqual(f("gone"), null); assert.strictEqual(f(""), null);
  assert.match(A, /const api = makerRoute\(o\.route, lead\) \|\| \(lead \?/);
  assert.match(A, /api = char && \(makerRoute\(o\.route, char\) \|\| apiFor\(char\.id\)\)/);
});
test("好感状态：只给选过的人，只给数和词", () => {
  assert.match(F, /bond:function\(w\)\{return call\('bond'/);
  assert.match(S, /bond: async \(\[w\]\) => \{ const l = allow\(/);
  assert.match(A, /return \{ id, name: c\.remark \|\| c\.name, affinity: Math\.round\(aff\), relation:/);
  assert.ok(!/makerBond[^\n]*memLib/.test(A));
});
test("存成文件先问一句", () => {
  assert.match(F, /saveFile:function\(o\)\{return call\('saveFile'/);
  assert.match(S, /requestAppConfirm\("存成文件？"/);
});
