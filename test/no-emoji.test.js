// 不准用 emoji（她 2026-12-05：「不准用 emoji，我以为我们有个测试谁写了就会红的」——电台控制键写成 ⏮ ▶ ⏭，苹果上变成彩色方块）
//
// 界面上的按钮、记号一律画 SVG 或用不会变彩色的字。管的是【会被手机画成彩色表情】的那些字：
//   U+1F000 以上的整片，和 ⏮▶⏭✉⭐❤☀ 这类默认按彩色画的。后面跟了 U+FE0E（强制按文字画）的不算。
// 老代码里已经有的一时清不完（游戏棋子、提示词里给模型看的示例……），所以下面记着每个文件现在有几个：
//   只许变少，不许变多；新文件一个都不许有。真要加（比如给模型看的格式里必须有），先想清楚，再把这里的数改了，并写上为什么。
const assert = require("assert"), fs = require("fs"), path = require("path");
const RE = /(?:[\u{1F000}-\u{1FAFF}]|[⌚⌛⏩-⏳⏸-⏺▶◀☀-☁☎☔☕♈-♓♿⚓⚡⚪⚫⚽⚾⛄⛅⛎⛔⛪⛲⛳⛵⛺⛽✅✈✉✊✋✏✨❌❎❓-❕❗❤➕-➗➰➿⬛⬜⭐⭕])(?!︎)/gu;
function count(file) {
  let n = 0;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    const m = line.match(RE); if (m) n += m.length;
  }
  return n;
}
const BASE = {"app.js": 15, "assistant-manual.js": 13, "assistant.js": 3, "astro-core.js": 2, "camera-story.js": 1, "camera-trip.js": 2, "changelog-data.js": 1, "collage.js": 22, "companion.js": 6, "components.js": 266, "date-game.js": 41, "engine.js": 36, "fanfic-core.js": 1, "fanfic.js": 1, "games-list.js": 28, "games.js": 74, "health.js": 2, "ledger-core.js": 18, "ledger.js": 22, "live.js": 1, "map.js": 6, "netroom-games.js": 2, "netroom-social.js": 2, "netroom-stamps.js": 2, "netroom-trpg.js": 9, "phone-ui.js": 4, "read.js": 10, "screens-ui.js": 104, "screens.js": 9, "shike-core.js": 4, "shua.js": 4, "stamp-duel-ui.js": 6, "stamp-run-ui.js": 5, "stamp-run.js": 2, "stamps-core.js": 3, "stamps.js": 11, "stories.js": 12, "study.js": 10, "tarot.js": 1, "theater.js": 9, "theme-studio.js": 9, "trpg.js": 108, "zhaoying-core.js": 1, "zhaoying.js": 1};
// games-list.js 22→26（2026-12-05 另一个窗口加了情书、花火、恋爱剧本、政变）：那一张表每个游戏都有一格 emoji 数据，新游戏照同一个格式填，不是界面上新画的记号
// games-list.js 27→28（2026-12-08 另一个窗口加花札）：同上，目录那一格 emoji 数据
// games-list.js 26→27（2026-12-06 加传画本）：同上，目录那一格 emoji 数据；界面上架子画的是盒面，不用它
const dir = path.join(__dirname, "..", "js");
const grew = [];
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
  const n = count(path.join(dir, f)), b = BASE[f] || 0;
  if (n > b) grew.push(f + "：" + b + " → " + n);
}
assert.deepEqual(grew, [], "这些文件新加了 emoji（会在手机上画成彩色方块）。换成 SVG 或普通字：\n" + grew.join("\n"));
console.log("ok");
