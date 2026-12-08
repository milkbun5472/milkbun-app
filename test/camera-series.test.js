const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8"), trip = fs.readFileSync(__dirname + "/../js/camera-trip.js", "utf8");
const KINDS = ["hunt", "food", "work", "opera", "award", "shoot"];
test("寻物、觅食、打一天工、戏班、颁奖典礼、约拍：一个公共玩法六份配置（她 2026-12-04「一个个做了吧」）", () => {
  assert.match(st, /function CameraSeries\(props\)/); assert.match(st, /window\.CameraSeries = CameraSeries;/); assert.match(st, /const SERIES_UI = \{/);
  assert.match(app, /const SERIES = \{/);
  for (const k of KINDS) {
    assert.ok(new RegExp("\\b" + k + ": \\{ (hairFree: true, )?zh: ").test(app), "app " + k); assert.ok(new RegExp("\\b" + k + ": \\{ zh: ").test(st), "ui " + k);
    assert.ok(cam.includes('props.onSeriesPlan && ["' + k + '", '), "hub " + k); assert.ok(trip.includes("ser_" + k + ": {"), "theme " + k);
  }
  for (const f of ["onSeriesPlan", "onSeriesShot", "onSeriesReshoot", "onSeriesWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onSeriesPlan: seriesPlan, onSeriesShot: seriesShot, onSeriesReshoot: seriesReshoot, onSeriesWrap: seriesWrap/);
  assert.match(app, /const AWARD_ENDS = \[/); assert.match(app, /宣布之前谁都不知道/);
  for (const fn of ["seriesPlan", "seriesShot", "seriesWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·'), fn);
  for (const wk of ["serpage", "serbtn", "sershot", "sernext", "seritem", "serside", "serchecklist"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("一张接一张：底下大键是接着拍，结束挪进接下来那块，结束了还能接回去（她 2026-12-04「就进场然后就散场了」）", () => {
  for (const fn of ["function CameraCos(props)", "function CameraBall(props)", "function CameraSeries(props)"]) {
    const a = st.indexOf(fn), seg = st.slice(a, st.indexOf("\n  }\n", a));
    assert.match(seg, /mine\.trim\(\) \? "就按这句接着拍" : "接着拍"/, fn);
    assert.match(seg, /btn\("不拍了，" \+ /, fn);
    assert.match(seg, /btn\("还没结束，接着拍", \(\) => patch\(t => Object\.assign\(\{\}, t, \{ wrap: null \}\)\)/, fn);
  }
});
