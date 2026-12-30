// 她 2026-12-30：信息页底栏被挤出屏幕
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
test("信息页最高到屏幕可见高度（不算键盘）", () => {
  assert.match(R("js/core.js"), /root\.style\.setProperty\("--app-full-h", full \+ "px"\)/);
  assert.match(R("js/components.js"), /"data-wk": "mlpage",\n    className: "h-full flex flex-col",[\s\S]{0,300}maxHeight: "var\(--app-full-h, 100%\)"/);
});
