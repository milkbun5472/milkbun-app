const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("舞会：入口、页面、四步接上；她是舞伴、意外、接下来、闲话（她 2026-12-04）", () => {
  assert.match(st, /function CameraBall\(props\)/); assert.match(st, /window\.CameraBall = CameraBall;/);
  assert.match(cam, /props\.onBallPlan && \["ball", "舞会"/); assert.match(cam, /ball: "stage"/);
  for (const f of ["onBallPlan", "onBallShot", "onBallReshoot", "onBallWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onBallPlan: ballPlan, onBallShot: ballShot, onBallReshoot: ballReshoot, onBallWrap: ballWrap/);
  assert.match(app, /const BALL_TWISTS = \[/); assert.match(app, /gossip 是这时候旁边别的宾客的一句闲话/);
  assert.match(st, /props\.onBallPlan\(them, d\.brief, meIn\)/); assert.match(st, /withMe: true, wk: "ballone"/);
  for (const fn of ["ballPlan", "ballShot", "ballWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·舞会'), fn);
  for (const wk of ["ballpage", "ballbtn", "ballshot", "ballnext", "ballitem", "balltwist", "ballgossip"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
