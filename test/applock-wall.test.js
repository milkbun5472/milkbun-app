// 她 2027-01-02：开屏密码页能换壁纸，整张铺满不磨砂；顶上加时间日期
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
test("密码页壁纸整张铺满、不加磨砂，顶上有时间日期", () => {
  assert.match(src, /const APP_LOCK_WALL = "x_appLockWall"/);
  assert.match(src, /background: wall \? "#000 url\(\\"" \+ wall \+ "\\"\) center \/ cover no-repeat"/);
  assert.doesNotMatch(src.slice(src.indexOf("function AppLockPad"), src.indexOf("function AppLockGate")), /backdropFilter/);
  assert.match(src, /"data-wk": "applockclock"/);
  assert.match(src, /"data-wk": "applockwallrow"/);
});
