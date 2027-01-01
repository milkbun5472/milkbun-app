// 她 2026-12-31：气泡里露出「算了，actslot0」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("发之前把粘进正文的动作占位拆回来", () => {
  assert.match(app, /return acc\.concat\(w\.split\(\/\(actslot\\d\+\)\/\)/);
  const split = w => w.split(/(actslot\d+)/).map(x => x.trim()).filter(x => x && !/^[\s\p{P}]+$/u.test(x));
  assert.deepEqual(split("算了，actslot0"), ["算了，", "actslot0"]);
});

test("动作前面那泡停在逗号上：逗号去掉", () => {
  assert.match(app, /actSlotOf\(words\[k \+ 1\]\) != null \? w\.replace\(\/\[，,、；;\]\\s\*\$\/, ""\) : w/);
});
