// 群友 2026-12-02「今天的综艺不出图了」：真人秀改成先存字再拍剧照（onShowDraw），camera.js 没把这一支递给 CameraShow
//   → 凡是玩法页里用到的 props.onXxx，camera.js 那一行都得递过去
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const cam = fs.readFileSync(path.join(__dirname, "../js/camera.js"), "utf8");
const story = fs.readFileSync(path.join(__dirname, "../js/camera-story.js"), "utf8") + fs.readFileSync(path.join(__dirname, "../js/camera-trip.js"), "utf8");
test("玩法页用到的每一支 onXxx，camera.js 都递过去了", () => {
  ["Movie", "Worlds", "Drift", "Tour", "Show", "Trip"].forEach(n => {
    const a = story.indexOf("function Camera" + n + "("); if (a < 0) return;
    const b = story.indexOf("\n  function ", a + 10), body = story.slice(a, b < 0 ? undefined : b);
    const used = [...new Set((body.match(/props\.(on[A-Z][A-Za-z]+)/g) || []).map(x => x.slice(6)))].filter(x => x !== "onBack");
    const line = (cam.match(new RegExp("h\\(window\\.Camera" + n + ", \\{[^\\n]*")) || [""])[0];
    used.forEach(p => assert.ok(line.indexOf(p + ": props." + p) >= 0, "Camera" + n + " 用了 " + p + "，camera.js 没递"));
  });
});
