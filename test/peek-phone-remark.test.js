const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ph = fs.readFileSync(__dirname + "/../js/phone.js", "utf8");
test("她给TA的备注不进TA自己的手机（留言板 2026-12-03）", () => {
  assert.match(app, /split\("@" \+ herForTa\)\.join\("@" \+ real\)/);
  assert.match(app, /r\.me && String\(r\.me\.wechatName \|\| ""\)\.trim\(\) === herForTa/);
  assert.match(ph, /是用户手机里给 TA 存的备注，只在用户那边/);
});
