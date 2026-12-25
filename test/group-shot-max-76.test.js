// 合影上限收成一个数、放到 10（2026-11-02：五人群合照只出四个人）
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("GROUP_SHOT_MAX = 10，四处挑人都用它，没人再写死 3 : 4", () => {
  assert.match(app, /const GROUP_SHOT_MAX = 10;/);
  assert.equal((app.match(/GROUP_SHOT_MAX - 1 : GROUP_SHOT_MAX/g) || []).length, 3);
  assert.match(app, /withRef\.slice\(0, GROUP_SHOT_MAX\)\.map/);
  assert.doesNotMatch(app, /refPhoto\) \? 3 : 4|refPhoto \? 3 : 4/);
});
test("带参考照画图的几处都是 10，没人再停在 4；每天备一份不限几个 app", () => {
  const R = f => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8"), a = R("js/app.js");
  assert.ok(!/x\.refPhoto && refs\.length < 4/.test(a)); assert.match(a, /slice\(0, GROUP_SHOT_MAX - refs\.length\), own0/);
  assert.match(a, /c\.refPhoto\)\.slice\(0, GROUP_SHOT_MAX\);\s+if \(!people\.length\)/); assert.match(a, /\[me\.refPhoto\] : \[\]\)\.filter\(Boolean\)\.slice\(0, GROUP_SHOT_MAX\)/);
  assert.equal((R("js/radio.js").match(/refs\.slice\(0, 10\)/g) || []).length, 2); assert.match(R("js/maker-hands.js"), /l\.length >= 10 \? l/);
  assert.match(R("js/camera.js"), /genIds\.slice\(0, 10\)/); assert.equal((R("js/components.js").match(/slice\((-|0, )10\)\)/g) || []).length >= 2, true);
  assert.match(a, /x\.daily && Date\.now\(\) - \(x\.opened \|\| 0\) < 3 \* 86400000\)\) \{/);
});
