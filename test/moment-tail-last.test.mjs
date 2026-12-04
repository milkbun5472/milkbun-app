import fs from "fs"; import assert from "assert";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
const feed = c.slice(c.indexOf("function MomentsFeed("), c.indexOf("function MomentsProfile("));
for (const w of ["h(MomentChatShot", "h(MomentMusic", "h(MomentTarot", "h(MomentPoll", "h(MomentRemindLine"])
  assert(feed.indexOf(w) > 0 && feed.indexOf(w) < feed.indexOf('"data-wk": "motime"'), "首页：" + w + " 在时间上面");
const prof = c.slice(c.indexOf("function MomentsProfile("));
const pt = prof.indexOf("timeAgoOn(m.ts, m.mine ? null : m.characterId)");
for (const w of ["h(MomentChatShot", "h(MomentMusic", "h(MomentPoll"]) assert(prof.indexOf(w) > 0 && prof.indexOf(w) < pt, "主页：" + w + " 在时间上面");
console.log("ok moment-tail-last");
