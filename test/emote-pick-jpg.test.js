// 她 2026-12-31：表情包选 jpg
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ui = fs.readFileSync(path.resolve(__dirname, "..", "js/screens-ui.js"), "utf8");
test("没填 type 的按扩展名认，压缩失败退回原图，一张坏只跳过一张", () => {
  assert.match(ui, /\\\.\(jpe\?g\|png\|gif\|webp\|heic\|heif\|bmp\|avif\)\$\/i\.test\(f\.name/);
  assert.match(ui, /catch \(e1\) \{ dataUrl = null; \}/);
  assert.match(ui, /张没认出来，没加进来/);
});
