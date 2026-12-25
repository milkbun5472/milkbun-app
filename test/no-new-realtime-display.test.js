// 时间照虚拟时间走（她 2026-11-22「虚拟时间也搞个测试吧，以后加了时间感知相关的，就要确保跟上虚拟时间」）。
// 屏幕上、给模型看的钟点和日期，开了虚拟时间就该是那边的钟：拿到时间戳先过 vclockMap(ts, charId)（或 vclockMapBy），再 new Date。
// 这是一道棘轮：下面是现在每个文件里「直接拿真实时间戳出日子/钟点」的处数——有的是真该用现实时间的（存档文件名、调用记录、导出日期），
// 只许变少不许变多。新加一处直接 new Date(x.ts)／toLocaleTimeString 的就红：
//   该跟虚拟时间的 → 包一层 vclockMap；确实就是现实时间（日志、文件名）→ 调高这里的数，并在那一行写一句为什么。
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
// app.js 20→21（2026-12-04 v90.759）：beforeFirstTalk 比「第一次说话是哪一天」，日记按现实日子记（diarySameDay 同一口径），确实是现实时间
// app.js 21→22（2026-12-05）：hisVisitDays 按现实日子记 TA 哪天来过，跟她打卡（ymd(new Date())）同一口径
// 2026-12-25 上调：app 22→25 造物集「刚才／今天／昨天」两头都是现实时间、秋秋看的「上次在哪花的调用」是日志；maker 换下来的旧版本是存档时间；maker-more 每天备一份按现实日子数
const BASE = {"maker.js":1,"maker-more.js":1,"sim.js":1,"app.js":25,"camera.js":2,"ask-slip.js":1,"char-day-thoughts.js":2,"chat-stamp.js":2,"collage.js":1,"components.js":14,"date-game.js":1,"dreamjournal.js":1,"dwell.js":1,"engine.js":4,"fairy-garden.js":1,"gaze.js":1,"heart.js":1,"impression-core.js":1,"ledger.js":2,"live.js":1,"phone-ui.js":6,"phone-watch.js":1,"phone.js":2,"pomodoro.js":2,"screens-ui.js":22,"screens.js":6,"shike-core.js":2,"shike.js":1,"shua.js":2,"stamp-duel-ui.js":8,"stamp-run-ui.js":7,"stamps.js":3,"stories.js":2,"study.js":7,"tarot.js":1,"temporal-anchor.js":2,"theater.js":2,"trpg.js":1,"weekly.js":2};
// 2026-11-29：camera.js 2 处是 vDate 缺席时的兜底（回看已过 vDate）；components.js +1 是 topicDayOf 数配额用现实时间；study.js +1 是学习打卡按现实日子记。
// 2026-12-21 上调（都是本来就该照现实的）：components 12→14 导入真实聊天记录那页的日期；screens-ui 20→22 信用卡账单是哪个月的（真钱、真日子）；
//   study 6→7 冲刺计划按现实日期排；sim 0→1 拿不到 fmtStamp 时的兜底
const RE = /new Date\(\s*(?:[A-Za-z_$][\w$.]*\.)?(?:ts|_ts|lastTs|savedTs|createdTs|updatedTs|endTs|startTs)\s*\)|toLocale(?:Time|Date)String\(/g;
test("没有新的直接拿真实时间戳显示钟点/日期的地方", () => {
  const dir = path.join(__dirname, "..", "js"), over = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const n = (fs.readFileSync(path.join(dir, f), "utf8").match(RE) || []).length;
    if (n > (BASE[f] || 0)) over.push(f + "：" + n + " 处（上限 " + (BASE[f] || 0) + "）");
  }
  assert.deepStrictEqual(over, [], "新加了 new Date(…ts)／toLocaleTimeString。开了虚拟时间要跟那边的钟：先过 vclockMap(ts, charId)；确实是现实时间才调高上限：\n" + over.join("\n"));
});
test("vclockMap 还在（这道闸指望它）", () => {
  assert.match(fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8"), /function vclockMap\(ts, id\)/);
});
