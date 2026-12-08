const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), vm = require("vm");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("月历写真：入口、页面、十二个月都接上（她 2026-12-04）", () => {
  assert.match(st, /function CameraCalendar\(props\)/); assert.match(st, /window\.CameraCalendar = CameraCalendar;/);
  assert.match(cam, /props\.onCalPlan && \["cal", "月历写真"/);
  for (const f of ["onCalPlan", "onCalMonth", "onCalReshoot"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onCalPlan: calPlan, onCalMonth: calMonth, onCalReshoot: calReshoot/);
  for (const fn of ["calPlan", "calMonth"]) assert.ok(eng.includes('"' + fn + '": "相机·月历'), fn);
  for (const wk of ["calpage", "calbtn", "calgrid", "calitem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("日期格从那个月一号是星期几起排", () => {
  const a = st.indexOf("const calCells"), b = st.indexOf("\n", a);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(st.slice(a, b) + ";this.f=calCells;", ctx);
  const c = ctx.f(2027, 0); assert.strictEqual(c.indexOf(1), 5); assert.strictEqual(c.filter(Boolean).length, 31);
  assert.strictEqual(ctx.f(2027, 1).filter(Boolean).length, 28);
});
