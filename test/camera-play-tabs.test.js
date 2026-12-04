const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8");
test("相机玩一玩分格（她 2026-12-04）：每个玩法都归进一格", () => {
  assert.match(cam, /const PLAY_TABS = \[\["all", "万象"\]/);
  const g = cam.match(/const PLAY_GROUP = (\{[^}]*\})/)[1];
  for (const k of ["trip", "drift", "worlds", "paint", "book", "movie", "tour", "show", "cos", "ad", "fashion", "cal"]) assert.ok(new RegExp("\\b" + k + ": \"").test(g), k);
  assert.match(cam, /\.filter\(x => playTab === "all" \|\| \(PLAY_GROUP\[x\[0\]\] \|\| "all"\) === playTab\)/);
});
test("玩一玩是新中式：白卡、月洞门分类、两列卡片（她 2026-12-04「换成现代古风元素」）", () => {
  assert.match(cam, /"data-wk": "camplay"/);
  assert.match(cam, /borderRadius: "999px 999px 4px 4px"/);
  const a = cam.indexOf("// 玩一玩（她 2026-12-04"), b = cam.indexOf("roll.length ? rollSection(false)", a);
  assert.ok(!/writingMode/.test(cam.slice(a, b)), "有的字体没有竖排字形，字会叠在一起");
  assert.match(cam.slice(a, b), /gridTemplateColumns: "1fr 1fr"/);
});
