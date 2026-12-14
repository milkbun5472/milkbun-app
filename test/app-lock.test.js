const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), scr = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
test("开屏密码：设置里开、开机和切回来盖一层、只存哈希", () => {
  assert.ok(/h\(AppLockSetting, null\)/.test(scr));
  assert.ok(/React\.createElement\(DevBadges, null\), typeof AppLockGate === "function" \? h\(AppLockGate, null\) : null,/.test(app));
  assert.ok(/saveJSON\(APP_LOCK_KEY, \{ on: true, pin: appLockHash\(pin\) \}\)/.test(c));
  assert.ok(/APP_LOCK_IDLE = 5 \* 60 \* 1000/.test(c));
});
