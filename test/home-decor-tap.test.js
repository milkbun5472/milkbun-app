// 她 2026-12-30：主屏自己写那件可以「让它能点」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
test("挂了 <!--tap--> 的平时能点，编辑模式照旧关掉", () => {
  assert.match(c, /tap: HOME_DECOR_TAP_RE\.test\(String\(item\.detail \|\| ""\)\) && !editMode/);
  assert.match(c, /pointerEvents: tap \? "auto" : "none"/);
  assert.match(c, /"data-wk": "decorcodetap"/);
});

test("编辑模式真的递进了那件组件", () => {
  assert.match(c, /h\(HomeDecorItem, \{ item: it\.decor, preset: widgetStyles\[key\] \|\| "soft", now: now, editMode: editMode \}\)/);
});

test("编辑模式里轻点组件／装饰打开样式页（能点的那件平时长按打不开，靠这一下）", () => {
  assert.match(c, /tapRef\.current = \(kindOf\(key\) === "widget" \|\| kindOf\(key\) === "decor"\)/);
  assert.match(c, /dragRef\.current = null; openStylePanel\(tp\.key\); return;/);
});
