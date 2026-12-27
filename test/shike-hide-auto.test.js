// 群友 2026-12-27：自己冒出来的时刻删不掉
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const s = fs.readFileSync(path.resolve(__dirname, "..", "js/shike.js"), "utf8");
test("每张都有「删掉」，自己冒出来的记进 x_shikeHidden 不再摆", () => {
  assert.match(s, /\["删掉", \(\) => dropPin\(m\)\],/);
  assert.match(s, /saveJSON\("x_shikeHidden", hid\)/);
  assert.match(s, /gone\.has\(x\.key\)/);
});
