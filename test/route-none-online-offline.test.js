// 线上、线下也能选「无」（她 2026-12-04，选 A：只发不回／线下不演）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/const onlineOff = \(\) => loadJSON\("x_onlineOff", false\) === true;/.test(app));
assert(/const _replyTurn = async[^\n]*\n[^\n]*vclockUse\(charId\);[^\n]*\n\s*if \(onlineOff\(\)\) \{ if \(!\(opts && opts\.proactive\)\) toast/.test(app), "单聊：先切钟再拦，主动来找的不弹提示");
assert(/const replyGroup = async[^\n]*\n[^\n]*vclockUse\("g:" \+ groupId\);[^\n]*\n\s*if \(onlineOff\(\)\) \{ if \(!rgOpts\.auto\) toast/.test(app), "群聊");
assert(/const gameActive = pickRoute\(gameApiId, offlineActive \|\| active\);/.test(app), "线下无时小游戏跟线上，别一起停");
assert(/\|\| online0;   \/\/ 跟的是真正那条线上线路/.test(app), "线上无时后台照跑");
assert(/lane\.key === "online" \? \[choice\(lane, \{ id: "__off__"/.test(app) && /lane\.key === "offline" \? \[choice\(lane, \{ id: "__off__"/.test(app), "悬浮球两档都有「无」");
assert(/h\(OnlineOffRow, null\)/.test(ui) && /"跟随线上主模型", "无（线下先不演）"\)/.test(ui), "设置页两处");
console.log("ok");
