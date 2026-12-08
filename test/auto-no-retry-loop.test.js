// 自动的活儿没成就算这一轮做过，等下一轮，不一直重试（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const _giveBack = \(\) => \{ dongnianFiredRef\.current\[cid\] = Date\.now\(\); \};/.test(s), "主动私聊：没送到也占着 25 分钟的闸");
assert(/if \(q4\[hitId\]\) \{ q4\[hitId\]\.done = hitIdx \+ 1; forumMineQueueSave\(q4\); \}/.test(s), "她帖子底下那一波：没来成就过去");
assert(/saveJSON\("x_fridgeTried"/.test(s), "冰箱补货");
assert(!/\{ maxTries: 3 \}/.test(s), "日程不再隔两小时重试");
assert(/saveJSON\("x_letterTried"/.test(s) && /x_quotaTried/.test(s));
console.log("ok auto-no-retry-loop");
{ const w = fs.readFileSync(__dirname + "/../js/weekly.js", "utf8");
  assert(/loadJSON\("x_weeklyAutoTried", ""\) === win\.key\) return;/.test(w) && /saveJSON\("x_weeklyAutoTried", win\.key\)/.test(w), "周刊：自动出刊一期只试一次");
  console.log("ok weekly-auto-once"); }
