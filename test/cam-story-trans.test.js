const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("相机故事一段段「原文 | 中文」只摆原文，底下「译」点开每段出中文", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js/camera-trip.js"), "utf8");
  const b = s.slice(s.indexOf("function StoryFold("), s.indexOf("const FIX_WHY"));
  assert.ok(b.includes('const lines = String(text).split("\\n")') && b.includes('"data-wk": "camstorytrans"') && b.includes("e.stopPropagation(); setZh(!zh);"));
});
