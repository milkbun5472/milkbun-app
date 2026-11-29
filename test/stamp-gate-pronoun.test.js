// 邮票卡页「这一坎要先把这张卡发给他看一次」跟着角色性别走（她 2026-11-29：闻玄是女的，还写着「他」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const st = fs.readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
test("卡页上的过坎提示过一遍 PT（characterText）", () => {
  assert.match(st, /color: "#9db8ef" \} \}, PT\(blockNow\)\)/);
  assert.match(st, /else if \(r\.msg\) toast\(PT\(r\.msg\)\)/);
});
