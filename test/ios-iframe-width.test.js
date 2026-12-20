// 群友 2026-12-18（iOS 26 主屏网页）：点开心声、长按气泡，右边露一条白边——iframe 撑宽、遮罩 100vw 撑出屏幕
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("HTML 卡片和自己写的小组件的 iframe 用 1px + minWidth 100%，iOS 上不会照内容撑宽", () => {
  // HTML 卡片改成外面一层定宽、overflow:hidden 的壳截住撑宽（群友 2026-12-20：1px 那招在按内容缩的容器里缩成一根线）
  assert.match(c, /"data-wk": "htmlcardwrap", style: \{ width: "100%", maxWidth: "100%", minWidth: 0, overflow: "hidden"/);
  assert.match(c, /"data-wk": "decorcode"[\s\S]{0,300}width: "1px", minWidth: "100%", maxWidth: "100%"/);
});
