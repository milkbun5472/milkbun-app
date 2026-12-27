// 她 2026-12-21：美化给时间那颗字定了 min-width，表情包/卡片/动描那几行的时间就偏左——字自己写死居中
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("GStampLine 和单聊时间那一行的字都带 textAlign center", () => {
  const i = c.indexOf("function GStampLine("), g = c.slice(i, c.indexOf("\n}\n", i));
  assert.equal((g.match(/textAlign: "center"/g) || []).length, 2);
  const j = c.indexOf('"data-wk": "time",'), s = c.slice(j, j + 900);
  assert.equal((s.match(/textAlign: "center"/g) || []).length, 2);
});
