// 造物集·app 之间的联动（她 2026-12-24「做吧」）：放出来的才听得到，勾过的才听得到，带过去的只拿一次
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8"), m = R("js/maker.js");
const boot = () => { const mem = {}, w = { React: { createElement: () => null, useState: () => [] }, console, loadJSON: (k, d) => k in mem ? JSON.parse(JSON.stringify(mem[k])) : d, saveJSON: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); return true; } };
  w.window = w; vm.createContext(w); vm.runInContext(R("js/maker-link.js"), w); return { L: w.MakerLink, mem }; };
const plain = x => JSON.parse(JSON.stringify(x)), nameOf = id => ({ a: "案卷", b: "旅馆" })[id] || "";
test("放一条、只有勾过的听得到；没了的 app 听不到", () => {
  const { L } = boot(); L.share({ id: "a" }, { title: "破案了", text: "是阿乙", kind: "破案", data: { n: 1 } }); L.share({ id: "b" }, { title: "来客人了" });
  assert.deepEqual(plain(L.hear([], {}, nameOf)), []); const l = plain(L.hear(["a"], {}, nameOf)); assert.equal(l.length, 1); assert.equal(l[0].app, "案卷"); assert.deepEqual(l[0].data, { n: 1 });
  assert.equal(L.hear(["a", "b"], { kind: "破案" }, nameOf).length, 1); assert.equal(L.hear(["a", "b"], { since: Date.now() + 1000 }, nameOf).length, 0); assert.equal(L.hear(["a"], {}, () => "").length, 0);
  L.dropFeed("a"); assert.equal(L.hear(["a", "b"], {}, nameOf).length, 1);
});
test("同一句十分钟只算一条，一个 app 最多 20 条，太大的 data 当场说", () => {
  const { L } = boot(); assert.equal(L.share({ id: "a" }, { title: "一" }), L.share({ id: "a" }, { title: "一" })); for (let i = 0; i < 30; i++) L.share({ id: "a" }, { title: "第" + i }); L.share({ id: "b" }, { title: "别家的不受影响" });
  const l = L.feedOf("a"); assert.equal(l.length, 20); assert.equal(l[19].title, "第29"); assert.equal(L.feedOf("b").length, 1);
  assert.throws(() => L.share({ id: "a" }, {})); assert.throws(() => L.share({ id: "a" }, { title: "x", data: "y".repeat(3000) }), /太大/);
});
test("带过去的只有收的那个拿得到，拿一次就没了", () => { const { L } = boot(); L.give("b", "案卷", { title: "报纸" }); assert.equal(L.given("a"), null); assert.equal(L.given("b").from, "案卷"); assert.equal(L.given("b"), null); });
test("听之前先问；说明书、小窗、执行那头对得上；删 app 一起收", () => {
  const box = R("js/gen-frame.js"); ["share", "hear", "hand", "given"].forEach(k => { assert.ok(box.includes(k + ":function("), k); assert.match(m, new RegExp("\\n      " + k + ": async"), k); assert.ok(m.includes("qiu." + k + "("), k); });
  assert.match(m, /hear: async[\s\S]{0,260}handAsk\(ML\(\)\.AppsPage/); assert.match(m, /function delApp\([^\n]*MakerLink\.dropFeed\(id\)/); assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-link\.js/);
});
