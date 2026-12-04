const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8");
test("五个玩法都能整版清空，连人一起（她 2026-12-04）", () => {
  assert.strictEqual((s.match(/h\(ClearDraft, \{/g) || []).length, 5);
  assert.match(s, /wk: "moviebtn", show: .*onClear: \(\) => \{ clearDraft\(\); setDraft\(\{ ids: \[\], brief: "", title: "", scenes: \[\], roles: \[\] \}\); \}/);
});
