const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const a = eng.indexOf("const THREAT_TAIL_RE"), b = eng.indexOf("// 线下一拍是一整段叙述");
const ctx = {}; vm.createContext(ctx); vm.runInContext(eng.slice(a, b) + ";this.f=tailHintsFor;", ctx);
const turn = ["肚子里连片菜叶子都没有呢", "赶紧让他们把肉和主食先点上", "别光顾着喝那甜水，后劲上来头疼死你", "多点两个热乎硬菜垫着！", "我这边还在开会"].join("\n");
test("一轮里好几句叮嘱也认出来（她 2026-12-04 截图）", () => {
  const h = ctx.f("我这边还在开会", turn, {});
  assert.match(h, /【叮嘱】你上一轮 \d 句在替她安排/);
  assert.match(ctx.f("我这边还在开会", turn, { recent: [turn] }), /固定调子/);
  assert.strictEqual(ctx.f("今天好累", "今天好累\n刚到家", {}), "");
});
