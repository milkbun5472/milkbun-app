const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
test("备份图片能只存新加的（群友 2026-11-29）", () => {
  assert.match(app, /const saved = mediaSavedSet\(\), fresh = rows\.filter\(x => !saved\.has\(x\.src \+ ":" \+ x\.k\)\);/);
  assert.match(app, /markMediaSaved\(parts\[partNo - 1\]\);/);
  assert.match(app, /const MEDIA_SAVED_KEY = "qq_mediaSaved";/);           // 不带 x_：不进存档、不上云
  assert.equal((app.match(/mediaParts: mediaView\(mediaParts\), (?:mediaBusy: mediaBusy, )?onMediaMode: setMediaMode/g) || []).length, 2);   // 设置页、搬家页同一份
  assert.match(ui, /"data-wk": "mediamode"/);
  // 设置页把分包和切模式都递给数据页（中间又多递了几样：在存、一次存完、下一包……）
  { const dc = ui.slice(ui.indexOf('page === "data" && section(h(DataConfig, {')); const line = dc.slice(0, dc.indexOf("\n"));
    assert.match(line, /mediaParts: props\.mediaParts,/); assert.match(line, /onMediaMode: props\.onMediaMode,/); }
});
