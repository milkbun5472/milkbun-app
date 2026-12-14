// 代言、时装周、月历也能点上她自己（她 2026-12-12）：跟进画一样，ids 只放角色、meIn 记她在不在
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("三个挑人格都带上你", () => {
  const ui = rd("js/camera-story.js");
  for (const wk of ["adone", "fashionone", "calone"]) assert.match(ui, new RegExp('withMe: true, wk: "' + wk + '"'));
  assert.equal((ui.match(/ids: ids\.filter\(x => x !== "me"\), meIn: ids\.indexOf\("me"\) >= 0/g) || []).length >= 4, true);
  const cam = rd("js/camera.js");
  for (const m of ["CameraAd", "CameraFashion", "CameraCalendar"]) assert.match(cam, new RegExp("h\\(window\\." + m + ", \\{ characters: chars, meName: props\\.meName"));
});
test("写字和出图都认 meIn", () => {
  const app = rd("js/app.js");
  assert.match(app, /const camMeIds = \(ids, meIn\)/);
  for (const v of ["ad", "f", "cal"]) {
    assert.match(app, new RegExp("tripNames\\(ids\\)\\.concat\\(" + v + "\\.meIn \\? \\[uName\\] : \\[\\]\\)"));
    assert.match(app, new RegExp("storyCast\\(camMeIds\\(ids, " + v + "\\.meIn\\)\\)"));
  }
});

test("巡演也能点上你上台", () => {
  const ui = rd("js/camera-story.js"), app = rd("js/app.js");
  assert.match(ui, /withMe: true, wk: "tourone"/);
  assert.match(ui, /meIn: ids\.indexOf\("me"\) >= 0, meGo: !!d\.meGo \|\| ids\.indexOf\("me"\) >= 0/);
  assert.match(rd("js/camera.js"), /h\(window\.CameraTour, \{ characters: chars, meName: props\.meName/);
  assert.match(app, /const tourPlan = async \(ids, brief, meIn\)/);
  assert.match(app, /camInFrame\(camMeIds\(ids, tour\.meIn\), d && d\.stageIn\)/);
  assert.match(app, /uName \+ " 也在台上，跟大家一起演。"/);
});

test("异世界也能点上你一起去", () => {
  const ui = rd("js/camera-story.js"), app = rd("js/app.js");
  assert.match(ui, /onToggle: id => id === "me" \? set\(\{ meIn: !d\.meIn \}\) : set\(\{ charId: id \}\), wk: "worldone"/);
  assert.match(ui, /ts: Date\.now\(\), charId: d\.charId, meIn: !!d\.meIn/);
  assert.match(rd("js/camera.js"), /h\(window\.CameraWorlds, \{ characters: chars, meName: props\.meName/);
  assert.match(app, /const worldCard = async \(charId, w, done, meIn\)/);
  assert.match(app, /kind: _her\.length \? "group" : "other"/);
});
