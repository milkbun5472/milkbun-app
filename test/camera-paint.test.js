const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("进画：入口、页面、四步都接上，画风走照相馆那条 paint（她 2026-12-04）", () => {
  assert.match(st, /function CameraPaint\(props\)/); assert.match(st, /window\.CameraPaint = CameraPaint;/);
  assert.match(cam, /props\.onPaintPlan && \["paint", "进画"/); assert.match(cam, /paint: "out"/);
  for (const f of ["onPaintPlan", "onPaintRoom", "onPaintReshoot", "onPaintWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onPaintPlan: paintPlan, onPaintRoom: paintRoom, onPaintReshoot: paintReshoot, onPaintWrap: paintWrap/);
  assert.match(app, /popts: \{ paint: paint\.slice\(0, 40\)/);
  for (const fn of ["paintPlan", "paintRoom", "paintWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·进画'), fn);
  for (const wk of ["paintpage", "paintbtn", "paintframe", "paintitem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("入书：跟进画共用一页、一套调用，只换配置（她 2026-12-04「入书可以」）", () => {
  assert.match(st, /function CameraBook\(props\) \{ return h\(CameraPaint, Object\.assign\(\{\}, props, \{ cfg: BOOK_CFG \}\)\); \}/);
  assert.match(st, /window\.CameraBook = CameraBook;/);
  assert.match(cam, /props\.onPaintPlan && \["book", "入书"/); assert.match(cam, /book: "out"/);
  assert.match(st, /props\.onPaintPlan\(ids, d\.brief, C\.kind\)/);
  assert.match(app, /const PAINT_KIND = \{/); assert.match(app, /logFrom: kind === "book" \? "相机·入书策划" : "相机·进画策划"/);
});
