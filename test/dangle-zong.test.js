// 她 2027-01-01：「那我就在你腿边上弹总行了」被劈成「弹总」「行了，」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const eng = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
test("总行了／准行了是这句自己的结尾，不挪", () => {
  assert.match(eng, /!\/\[就也都才还又便再已不没快差太总准必该得\]\$\/\.test\(m\[1\]\)/);
});
