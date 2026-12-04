const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8");
test("新电影能整版清空，连演员一起（她 2026-12-04）", () => {
  assert.match(s, /"data-part": "cleardraft", onClick: \(\) => \{ clearDraft\(\); setDraft\(\{ ids: \[\], brief: "", title: "", scenes: \[\], roles: \[\] \}\); \}/);
});
