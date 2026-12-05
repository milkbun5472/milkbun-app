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
test("入书：一本书几章，跟进画共用一页（她 2026-12-04「入书可以」「一本选五个情节」）", () => {
  assert.match(st, /function CameraBook\(props\) \{ return h\(CameraPaint, Object\.assign\(\{\}, props, \{ cfg: BOOK_CFG \}\)\); \}/);
  assert.match(st, /window\.CameraBook = CameraBook;/);
  assert.match(cam, /props\.onPaintPlan && \["book", "入书"/); assert.match(cam, /book: "out"/);

  for (const fn of ["bookPlan", "bookChapter", "bookReshoot", "bookWrap"]) assert.ok(app.includes("const " + fn + " = async"), fn);
  assert.match(app, /if \(kind === "book"\) return bookPlan\(ids, brief, meIn\);/); assert.match(app, /if \(pt\.kind === "book"\) return bookChapter\(pt, idx\);/);
  assert.match(app, /logFrom: "相机·入书策划"/); assert.match(app, /chapters 是要经历的几段情节/);
  assert.match(st, /if \(isBook\) Object\.assign\(t, \{ book: d\.book, author: d\.author \|\| "", style: d\.style \|\| "", role: d\.role \|\| "" \}\);/);
});
test("入书拍成照片，不换画风（她 2026-12-04「我感觉做普通照片会好耶」）", () => {
  const a = app.indexOf("const bookReshoot = async"), b = app.indexOf("const bookWrap = async", a);
  assert.ok(a > 0 && !/paint:/.test(app.slice(a, b)), "入书不走 popts.paint");
  assert.match(app.slice(a, b), /这是一张实拍照片/);
});
test("进画、入书能带上她（她 2026-12-05「穿书为啥没有我」）", () => {
  assert.match(st, /withMe: true, wk: "paintone"/);
  assert.match(st, /props\.onPaintPlan\(ids\.filter\(x => x !== "me"\), d\.brief, C\.kind, ids\.indexOf\("me"\) >= 0\)/);
  assert.match(app, /const paintPlan = async \(ids, brief, kind, meIn\)/); assert.match(app, /const bookPlan = async \(ids, brief, meIn\)/);
  assert.match(app, /camInFrame\(meIn \? ids\.concat\(\["me"\]\) : ids, /);
});
test("入书里他是真的在过那个身份的日子，不是穿戏服的本人（她 2026-12-05「就是少爷换了块布衣服」）", () => {
  assert.match(app, /他在书里过的就是这个身份的日子/);
  assert.match(app, /他在画里是什么身份，神态、体态、身上的样子就照那个身份来/);
});
