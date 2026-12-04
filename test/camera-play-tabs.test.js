const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8");
test("相机玩一玩分格（她 2026-12-04）：每个玩法都归进一格", () => {
  assert.match(cam, /const PLAY_TABS = \[\["all", "万象"\]/);
  const g = cam.match(/const PLAY_GROUP = (\{[^}]*\})/)[1];
  for (const k of ["trip", "drift", "worlds", "paint", "book", "movie", "tour", "show", "ad", "fashion", "cal"]) assert.ok(new RegExp("\\b" + k + ": \"").test(g), k);
  assert.match(cam, /\.filter\(x => playTab === "all" \|\| \(PLAY_GROUP\[x\[0\]\] \|\| "all"\) === playTab\)/);
});
