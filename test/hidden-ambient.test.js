// 开着后台保活时：情书每半小时也查，写好了照常推锁屏（朋友圈／悄悄话 2026-12-14 起只按聊天轮数）
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
process.chdir(path.join(__dirname, ".."));
const a = fs.readFileSync("js/app.js", "utf8");
// 2026-12-14 她：「为什么后台也在算，不应该就是纯聊天计数吗」——朋友圈、悄悄话、论坛改回只按聊天轮数攒，后台那一段拿掉了
test("朋友圈这几样只按聊天轮数攒，后台不再按时间记", () => {
  assert.ok(!/tickAmbientRef\.current\(c\.id\);\s*\}\);\s*\} catch \(e\) \{\}\s*\}, 10 \* 60 \* 1000\);/.test(a), "后台按时间记的那段又回来了");
});
test("情书每半小时那一拍不挑前台", () => {
  assert.match(a, /setInterval\(\(\) => maybeAutoLetters\(\), 30 \* 60 \* 1000\)/);
});
