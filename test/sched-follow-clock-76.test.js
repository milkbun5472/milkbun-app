// 日程照虚拟钟的日子排（她 2026-10-20：「开了虚拟钟能按虚拟日期来生成接下来一周」「为啥不能抽成公共的」）
const test = require("node:test");
const assert = require("node:assert/strict");
const R = f => require("fs").readFileSync(require("path").join(__dirname, "..", f), "utf8");
const scr = R("js/screens.js"), app = R("js/app.js"), comp = R("js/components.js"), core = R("js/char-day-core.js");
const SC = require("../js/schedule-clock.js");

test("planDay／planMinute：钟上开了跟钟排就是钟上那天那分，没开照现实", () => {
  const real = Date.UTC(2026, 9, 20, 4, 0);          // 现实 10-20 04:00 UTC
  const virt = Date.UTC(2031, 2, 7, 13, 30);         // 虚拟 2031-03-07 13:30 UTC
  let cfg = { on: true, base: virt, schedFollow: true };
  global.vclockCfg = () => cfg; global.vclockMap = () => virt;
  const ch = { id: "c1", tz: 0 };
  assert.equal(SC.planFollows(ch), true);
  assert.equal(SC.planDay(ch, real, 0), "2031-03-07");
  assert.equal(SC.planMinute(ch, real, 0), 13 * 60 + 30);
  assert.equal(SC.characterFrame(ch, real).sourceDay, "2031-03-07", "今天的日程那页也找虚拟那天");
  cfg = { on: true, base: virt };
  assert.equal(SC.planFollows(ch), false);
  assert.equal(SC.planDay(ch, real, 0), "2026-10-20");
  assert.equal(SC.planMinute(ch, real, 0), 4 * 60);
  delete global.vclockCfg; delete global.vclockMap;
});

test("接线：日程的哪天哪分只问 ScheduleClock 一处", () => {
  assert.ok(/function schedLocalDayKey\(char, at\) \{ return window\.ScheduleClock\.planDay\(/.test(scr));
  assert.ok(/currentSeqIdx\(seqs, window\.ScheduleClock\.planMinute\(/.test(scr));
  assert.ok(/const charLocalMin = char => window\.ScheduleClock\.planMinute\(/.test(app));
  assert.ok(!/schedFollowOn/.test(core), "今天的日程那页不另写一份判断");
  assert.ok(!/plans\[schedLocalDayKey\(char\)\] \|\| plans\[schedDayKey\(new Date\(\)\)\]/.test(app));
  // 看角色那页照他的钟；我那页照主面具那只钟（2026-11-01 起，跟主屏同一只）
  assert.ok(/schedFollow: !!x/.test(comp) && /planFollows\(_viewChar\) \? schedNowDate\(_viewChar\) : null\) \|\| new Date\(\)\)/.test(comp));
});

test("清旧日程按他那只钟上的今天往前数 14 天，拨到过去的那串不被当成旧的", () => {
  assert.ok(/const cut = ch && typeof schedLocalDayKey === "function" \? schedShiftDayKey\(schedLocalDayKey\(ch\), -14\) : cutoff;/.test(app));
});

test("「此刻照哪天的日程」只问 schedPlanOf：钟上那天没排就找前后一天", () => {
  assert.ok(/function schedPlanOf\(char, plans, at\)/.test(scr));
  // 2026-12-21 收窄：只在跨日那几个小时借前后一天（凌晨 6 点前借昨天、晚上 6 点后借明天）
  assert.ok(/if \(isFinite\(m\) && m < 360 && plans\[schedShiftDayKey\(k, -1\)\]\)/.test(scr) && /if \(isFinite\(m\) && m >= 1080 && plans\[schedShiftDayKey\(k, 1\)\]\)/.test(scr));
  assert.ok(!/plans\[schedLocalDayKey\(char\)\] \|\| \(schedFollowOn/.test(app), "还有自己另算一遍的");
  // 她 2026-12-28 把「此刻在干嘛」收成一支（schedNowSegFor），问 schedPlanOf 的地方从 6 处降到 3 处。
  //   这个数字只许往下走：往上长就是又有人自己另算了一遍。
  assert.ok((app.match(/schedPlanOf\(char, plans/g) || []).length <= 3);
  assert.match(app.slice(app.indexOf("const schedNowSegFor")), /schedPlanOf\(char, plans\)/);
});
