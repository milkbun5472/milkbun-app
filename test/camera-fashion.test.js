const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("时装周：入口、页面、四站都接上（她 2026-12-04）", () => {
  assert.match(st, /function CameraFashion\(props\)/); assert.match(st, /window\.CameraFashion = CameraFashion;/);
  assert.match(cam, /props\.onFashionPlan && \["fashion", "时装周"/);
  for (const f of ["onFashionPlan", "onFashionStage", "onFashionReshoot"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onFashionPlan: fashionPlan, onFashionStage: fashionStage, onFashionReshoot: fashionReshoot/);
  assert.match(app, /const FASHION_STAGES = \[/);
  for (const k of ["runway", "backstage", "street", "mag"]) { assert.ok(app.includes('kind: "' + k + '"'), k); assert.ok(st.includes('["' + k + '", '), k); }
  for (const fn of ["fashionPlan", "fashionStage"]) assert.ok(eng.includes('"' + fn + '": "相机·时装周'), fn);
  for (const wk of ["fashionpage", "fashionbtn", "fashionstage", "fashionitem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("时装周、代言的字写足（她 2026-12-04「是不是有点敷衍」）", () => {
  for (const f of ["lede: camT(d && d.lede)", "pull: camT(d && d.pull)", "caption: camT(d && d.caption)", "bts: camT(d && d.bts)", "blurb: camT(d && d.blurb)", "interview: { lede: camT(iv.lede)"]) assert.ok(app.includes(f), f);
  for (const wk of ["fashionlede", "fashionpull", "fashioncaption", "fashionbts", "adblurb", "adinterview"]) { assert.ok(st.includes('"data-wk": "' + wk + '"'), wk); assert.ok(ts.includes('["' + wk + '", '), wk); }
});
