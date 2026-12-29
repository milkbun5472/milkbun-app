// 她 2026-12-29：情侣空间名册里人的先后能自己排
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ui = fs.readFileSync(path.resolve(__dirname, "..", "js/screens-ui.js"), "utf8");
test("排过的照 x_usOrder，置顶／上移／下移存回去", () => {
  assert.match(ui, /loadJSON\("x_usOrder", \[\]\)/);
  assert.match(ui, /saveJSON\("x_usOrder", ids\)/);
  assert.match(ui, /"data-wk": "ussortmove"/);
  const i = ui.indexOf("const moveUs = "), f = ui.slice(ui.indexOf("const entries = entries0"), ui.indexOf("\n", ui.indexOf("const moveUs = ") + 200));
  assert.ok(f.length > 0);
});

test("名册按关系分段，段头能收起；段里挪只跟同一段的换", () => {
  assert.match(ui, /\["lover", "bestie", "friend", "family"\]\.map\(k => \(\{ k, list: entries\.filter/);
  assert.match(ui, /"data-wk": "usgroup"/);
  assert.match(ui, /saveJSON\("x_usGroupFold", n\)/);
  assert.match(ui, /moveUsIn\(e\.char\.id, k\)/);
});
