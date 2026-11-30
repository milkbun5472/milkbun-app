// 开着后台保活时：朋友圈／悄悄话按时间攒、情书每半小时也查，写好了照常推锁屏
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
process.chdir(path.join(__dirname, ".."));
const a = fs.readFileSync("js/app.js", "utf8");
test("后台按时间给每人记一拍，走同一个 tickAmbient", () => {
  assert.match(a, /if \(document\.visibilityState !== "hidden" \|\| quietNow\("pro"\) \|\| !tickAmbientRef\.current\) return;/);
  assert.match(a, /tickAmbientRef\.current\(c\.id\);\s*\}\);\s*\} catch \(e\) \{\}\s*\}, 10 \* 60 \* 1000\);/);
});
test("情书每半小时那一拍不挑前台", () => {
  assert.match(a, /setInterval\(\(\) => maybeAutoLetters\(\), 30 \* 60 \* 1000\)/);
});
