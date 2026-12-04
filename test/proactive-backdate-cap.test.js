const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
test("补发的主动消息落款不截短，写的时候钟钉在那会儿（她 2026-12-04）", () => {
  assert.match(s, /const _back = _cross \? Math\.max/);
  assert.match(s, /aiNowPin\(cid, bk\)/); assert.match(s, /aiNowPin\(null\)/);
  assert.match(e, /vclockLabel\(typeof aiNowFor === "function" \? aiNowFor\(char && char\.id\)/);
  const a = e.indexOf("let _AI_NOW_PIN"), b = e.indexOf("function vclockNow(");
  const ctx = { Date }; vm.createContext(ctx); vm.runInContext(e.slice(a, b) + ";this.pin=aiNowPin;this.f=aiNowFor;", ctx);
  ctx.pin("c1", 1000); assert.strictEqual(ctx.f("c1"), 1000); assert.notStrictEqual(ctx.f("c2"), 1000);
  ctx.pin(null); assert.notStrictEqual(ctx.f("c1"), 1000);
});
