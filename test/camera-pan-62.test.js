// 相机贴纸（她 2026-12-12）：拖第二次还能动、能调框里露哪一块；镜头不因重画闪
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("起点那一格不算手指", () => {
  assert.match(rd("js/camera.js"), /const ids = Object\.keys\(touches\.current\)\.filter\(k => k !== "_base"\);\n      touches\.current\._base/);
});
test("调画面：拖露哪一块、捏放大，导出照同一套算", () => {
  const s = rd("js/camera.js");
  assert.match(s, /const \[panMode, setPanMode\] = useState\(false\)/);
  assert.match(s, /if \(panMode\) \{/);
  assert.match(s, /btn\(panMode \? "调好了" : "调画面"/);
  assert.match(s, /ctx\.drawImage\(im, px \+ \(l0 - px\) \* z, py \+ \(t0 - py\) \* z, w \* z, hh \* z\)/);
  assert.match(s, /objectPosition: ox \+ "% " \+ oy \+ "%", transform: "scale\(" \+ \(st\.z \|\| 1\) \+ "\)"/);
});
test("同一路流不重挂", () => {
  assert.match(rd("js/call-camera.js"), /if \(element\.srcObject === stream\)/);
});
