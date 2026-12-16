const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const mem = {}; global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb); global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = global; require("../js/gen-frame.js"); require("../js/phone-custom.js");
const src = fs.readFileSync(path.join(__dirname, "../js/phone-custom.js"), "utf8");
test("想出来的点子读得出来，坏的、没名字的丢掉", () => {
  const r = PhoneCustom.parseIdeas('好的\n[{"name":"甲","desc":"乙","want":"丙"},{"desc":"没名字"},5]');
  assert.strictEqual(r.length, 1); assert.strictEqual(r[0].name, "甲");
  assert.deepStrictEqual(PhoneCustom.parseIdeas("不是 JSON"), []);
});
test("占位单独存，不进桌面那一份", () => {
  PhoneCustom.saveIdeas("c1", [{ id: "ci_1", name: "甲" }]);
  assert.strictEqual(PhoneCustom.ideasFor("c1").length, 1);
  assert.strictEqual(PhoneCustom.listFor("c1").length, 0);
});
test("方向可填可不填，已有的会避开", () => {
  const a = PhoneCustom.ideaInstruction("某人", "", ["甲"]), b = PhoneCustom.ideaInstruction("某人", "往游戏想", []);
  assert.ok(!/方向/.test(a) && /别再想一样的】甲/.test(a)); assert.ok(/往游戏想/.test(b));
});
test("app 里直接重画：同一张重做表单，留着以后回到 app", () => {
  assert.ok(/if \(redo\) return h\(StorePage, \{ char, host, toast, redo: a/.test(src));
  assert.ok(/if \(onKept\) onKept\(kept\)/.test(src));
  assert.ok(/if \(form\.fromIdea\)/.test(src), "占位生成好了就收走");
});
