const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("漫展：入口、页面、四步接上；接下来她挑、不定张数、每张配字（她 2026-12-04）", () => {
  assert.match(st, /function CameraCos\(props\)/); assert.match(st, /window\.CameraCos = CameraCos;/);
  assert.match(cam, /props\.onCosPlan && \["cos", "漫展"/); assert.match(cam, /cos: "stage"/);
  for (const f of ["onCosPlan", "onCosShot", "onCosReshoot", "onCosWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onCosPlan: cosPlan, onCosShot: cosShot, onCosReshoot: cosReshoot, onCosWrap: cosWrap/);
  assert.match(app, /nexts 是接下来可能发生的三件事/);
  for (const f of ["moment:", "say:", "thought:", "fan:"]) assert.ok(app.slice(app.indexOf("const cosShot"), app.indexOf("const cosReshoot")).includes(f), f);
  assert.match(st, /const pickNext = async txt =>/);
  for (const fn of ["cosPlan", "cosShot", "cosWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·漫展'), fn);
  for (const wk of ["cospage", "cosbtn", "cosshot", "cosnext", "cositem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
