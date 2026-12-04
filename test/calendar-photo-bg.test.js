const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8");
test("月历写真挂到日历：月视图和主屏组件都铺那个月的写真（她 2026-12-04）", () => {
  const a = c.indexOf("function calHungMonth("), b = c.indexOf("// 照片铺底", a);
  const DB = { x_calHang: "k1", x_camCal: [{ id: "k1", year: 2027, months: [{ done: { key: "img_x", marks: [{ day: 14, note: "生日" }] } }, { done: null }] }] };
  const ctx = { loadJSON: (k, f) => k in DB ? DB[k] : f }; vm.createContext(ctx); vm.runInContext(c.slice(a, b) + ";this.f=calHungMonth;", ctx);
  const r = ctx.f(2027, 0); assert.strictEqual(r.key, "img_x"); assert.strictEqual(r.marks[14], "生日");
  assert.strictEqual(ctx.f(2027, 1), null); assert.strictEqual(ctx.f(2026, 0), null);
  DB.x_calHang = ""; assert.strictEqual(ctx.f(2027, 0), null);
  assert.match(c, /const cells = calCells\(ym\.y, ym\.m\), hung = calHungMonth\(ym\.y, ym\.m\);/);
  assert.match(c, /const hung = calHungMonth\(y, m\);/);
  assert.match(st, /saveJSON\("x_calHang", id\)/);
});
