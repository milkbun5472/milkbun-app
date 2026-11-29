const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
test("备份图片能只存新加的（群友 2026-11-29）", () => {
  assert.match(app, /const saved = mediaSavedSet\(\), fresh = rows\.filter\(x => !saved\.has\(x\.src \+ ":" \+ x\.k\)\);/);
  assert.match(app, /markMediaSaved\(parts\[partNo - 1\]\);/);
  assert.match(app, /const MEDIA_SAVED_KEY = "qq_mediaSaved";/);           // 不带 x_：不进存档、不上云
  assert.equal((app.match(/mediaParts: mediaView\(mediaParts\), onMediaMode: setMediaMode/g) || []).length, 2);   // 设置页、搬家页同一份
  assert.match(ui, /"data-wk": "mediamode"/);
  assert.match(ui, /mediaParts: props\.mediaParts, onMediaMode: props\.onMediaMode,/);
});
