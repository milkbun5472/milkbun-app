// 相机·漂流相机／巡演／真人秀：首页三张卡、三个页面、app.js 那几枪都接上；调用记录有名字、归进「相机」那条线路
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
process.chdir(path.join(__dirname, ".."));
const app = fs.readFileSync("js/app.js", "utf8"), cam = fs.readFileSync("js/camera.js", "utf8"), story = fs.readFileSync("js/camera-story.js", "utf8"), eng = fs.readFileSync("js/engine.js", "utf8");
test("三样都接上了", () => {
  for (const [w, fns] of [["CameraDrift", ["driftShot", "driftDevelop"]], ["CameraTour", ["tourPlan", "tourStop", "tourFinale"]], ["CameraShow", ["showPlan", "showEp", "showFinale"]]]) {
    assert.match(story, new RegExp("window\\." + w + " = " + w));
    assert.match(cam, new RegExp("h\\(window\\." + w + ","));
    for (const f of fns) { assert.match(app, new RegExp("const " + f + " = async")); assert.match(app, new RegExp(": " + f + "[,}]")); assert.match(eng, new RegExp('"' + f + '": "相机·')); }
  }
});
test("三样都留草稿（跟旅行同一个 useDraft）", () => {
  for (const k of ["x_driftDraft", "x_tourDraft", "x_showDraft"]) assert.match(story, new RegExp('useDraft\\("' + k + '"'));
});
test("漂流相机没冲洗之前照片盖着", () => {
  assert.match(story, /dev \? h\("div", \{ style: \{ padding: 10/);
  assert.match(story, /"data-wk": "driftunseen"/);
});
test("巡演：好几个人、她跟着去、每站重拍、安可和台下", () => {
  assert.match(app, /const tourIds = tour =>/);
  assert.match(app, /const pool = ids\.concat\(tour\.meGo \? \["me"\] : \[\]\)/);
  assert.match(story, /const playAt = async at =>/);
  assert.match(story, /"data-part": "redostop"|"redostop"/);
  assert.match(story, /"tourencore"/); assert.match(story, /"tourfan"/);
});
