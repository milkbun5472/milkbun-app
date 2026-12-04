const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("代言广告：入口、页面、四步都接上（她 2026-12-04）", () => {
  assert.match(st, /function CameraAd\(props\)/); assert.match(st, /window\.CameraAd = CameraAd;/);
  assert.match(cam, /props\.onAdPlan && \["ad", "代言广告"/);
  for (const f of ["onAdPlan", "onAdShot", "onAdReshoot", "onAdWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onAdPlan: adPlan, onAdShot: adShot, onAdReshoot: adReshoot, onAdWrap: adWrap/);
  for (const fn of ["adPlan", "adShot", "adWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·代言'), fn);
  assert.match(app, /plan: true, logFrom: "相机·代言策划"/);
  for (const wk of ["adpage", "adbtn", "adshot", "aditem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("代言、时装周写好一张不跳回最上面，滚到刚写好那一格（她 2026-12-04）", () => {
  assert.match(st, /const scrollToItem = \(wk, i\) =>/);
  assert.match(st, /scrollToItem\("adshot", at\);/); assert.match(st, /scrollToItem\("fashionstage", at\);/);
  assert.ok(!/scrollTopOf\("adpage"\)|scrollTopOf\("fashionpage"\)/.test(st));
});
