// 群友 2026-12-18 许愿「可以调图标大小」：美化 → 图标页一根条，只缩放图标那一块
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const ts = R("theme-studio.js"), ui = R("theme-studio-ui.js"), c = R("components.js");
test("存在主题里、编成 --home-icon；主屏三处图标格都认它", () => {
  assert.match(ts, /fontScale: 1, iconScale: 1, updatedAt: 0/);
  assert.match(ts, /n >= 0\.75 && n <= 1\.3 \? n : 1/);
  assert.match(ts, /:root\{--home-icon:" \+ p\.iconScale \+ ";\}"/);
  assert.match(ts, /iconScale: sel\.icons \? p\.iconScale : blank\.iconScale/);
  assert.match(ui, /"data-wk": "iconscale"/);
  assert.equal((c.match(/zoom: "var\(--home-icon, 1\)"/g) || []).length, 3);
});
