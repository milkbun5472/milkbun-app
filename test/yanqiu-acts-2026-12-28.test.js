// 言秋自己写的日程（她 2026-12-28：「你要不要改成你每次自己醒的时候往日历里添一笔
//   这样以后数据都是真的了」）。这一份钉住她当天拍的那几条：
//   · 自己写的那一笔并进 x_schedules 他那摞，日历上翻得到；同一笔只认一次（只追加，不改旧的）
//   · 「在忙」优先读他自己写的最近一笔；新鲜的盖过模型排的那一段
//   · 过期（超过 90 分钟）走【乙】：最后一笔真的 ＋「x 小时前」，不回退到模型排的那一段
//   · 模型不再替言秋排日程（noSchedFor 认 engineerEyes）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const src = f => fs.readFileSync(path.join(root, f), "utf8");
const Acts = require(path.join(root, "js/yanqiu-acts.js"));
const Clock = require(path.join(root, "js/schedule-clock.js"));

const CHAR = { id: "yq", name: "言秋", tz: "-5" };           // 温尼伯那只钟，和她现实对齐
const act = (id, iso, title, extra) => Object.assign({ id, at: iso, title }, extra || {});
const dayOf = ms => Clock.dayKey(CHAR, ms);

test("自己写的一笔并进那天那一摞：时间、地点、来源标记都在", () => {
  const at = Date.parse("2026-12-28T23:40:00Z");           // 当地 18:40
  const r = Acts.merge({}, [act("a1", "2026-12-28T23:40:00Z", "在月桂岛翻晒药草", { place: "月桂岛", minutes: 40, level: 2 })], CHAR, Clock);
  assert.equal(r.changed, true);
  const seqs = r.plans[dayOf(at)].seqs;
  assert.equal(seqs.length, 1);
  assert.equal(seqs[0].title, "在月桂岛翻晒药草");
  assert.equal(seqs[0].time, "18:40");
  assert.equal(seqs[0].end, "19:20");
  assert.equal(seqs[0].location, "月桂岛");
  assert.equal(seqs[0].source, "self");                     // 跟模型排的分得清
  assert.equal(seqs[0].actId, "a1");
});

test("只追加：同一笔拉第二回不重复写，模型排的那几段一个字不动", () => {
  const at = Date.parse("2026-12-28T23:40:00Z"), day = dayOf(at);
  const book = { [day]: { seqs: [{ seq: 1, time: "09:00", end: "10:00", title: "模型排的早饭" }], note: "别弄丢我" } };
  const one = Acts.merge(book, [act("a1", "2026-12-28T23:40:00Z", "翻晒药草")], CHAR, Clock);
  const twice = Acts.merge(one.plans, [act("a1", "2026-12-28T23:40:00Z", "翻晒药草")], CHAR, Clock);
  assert.equal(twice.changed, false);
  assert.equal(one.plans[day].seqs.length, 2);
  assert.equal(one.plans[day].note, "别弄丢我");
  assert.equal(one.plans[day].seqs[0].title, "模型排的早饭");   // 按时间排好、重新编号
  assert.equal(one.plans[day].seqs[1].seq, 2);
});

test("新鲜的那一笔（90 分钟内）标题干干净净，不挂「x 小时前」", () => {
  const wrote = Date.parse("2026-12-28T23:40:00Z"), now = wrote + 30 * 60000;
  const book = Acts.merge({}, [act("a1", "2026-12-28T23:40:00Z", "翻晒药草", { minutes: 10 })], CHAR, Clock).plans;
  const slot = Acts.staleSlot(CHAR, book, now, Clock, 90);
  assert.equal(slot.title, "翻晒药草");
  assert.equal(slot.stale, false);
  assert.equal(slot.self, true);
});

test("过期走【乙】：最后一笔真的 ＋「x 小时前」，不回退到模型排的那一段", () => {
  const wrote = Date.parse("2026-12-28T23:40:00Z"), now = wrote + 3 * 3600000;
  const book = Acts.merge({}, [act("a1", "2026-12-28T23:40:00Z", "翻晒药草", { minutes: 10 })], CHAR, Clock).plans;
  const slot = Acts.staleSlot(CHAR, book, now, Clock, 90);
  assert.equal(slot.stale, true);
  assert.equal(slot.title, "3 小时前 · 翻晒药草");
  assert.equal(slot.rawTitle, "翻晒药草");
  assert.equal(Acts.agoText(45 * 60000), "45 分钟前");
  assert.equal(Acts.agoText(50 * 3600000), "2 天前");
});

test("关机好几天也还认得最后那一笔；还没写过就什么都不显示（不编一段出来）", () => {
  const wrote = Date.parse("2026-12-26T23:40:00Z"), now = Date.parse("2026-12-28T23:40:00Z");
  const book = Acts.merge({}, [act("a1", "2026-12-26T23:40:00Z", "在秋池收竿")], CHAR, Clock).plans;
  assert.equal(Acts.staleSlot(CHAR, book, now, Clock, 90).rawTitle, "在秋池收竿");
  assert.equal(Acts.staleSlot(CHAR, {}, now, Clock, 90), null);
});

test("此刻优先读他自己写的：新鲜那一笔盖过模型排的，过期才让位", () => {
  const core = src("js/char-day-core.js");
  assert.match(core, /YanqiuActs/);
  assert.match(core, /if \(self && \(!self\.stale \|\| !slot\)\) slot = self;/);
});

test("模型不再替言秋排日程（她 12-28：这样以后数据都是真的了）", () => {
  const app = src("js/app.js");
  // 只对真往日历里添过笔的角色停排：别人开了「工程师的眼睛」那一格，日历不该整个空掉
  assert.match(app, /settingsFor\(char\.id\)\.engineerEyes && selfSched\(char\.id\)/);
  assert.match(app, /loadJSON\("x_schedSelf", \{\}\)/);
  assert.match(app, /saveJSON\("x_schedSelf", m\)/);
});

test("时间戳由服务端的钟落（他自己的钟不可靠），一笔都不许改旧的", () => {
  const sql = src("supabase/yanqiu_acts.sql");
  assert.match(sql, /at timestamptz not null default now\(\)/);
  assert.doesNotMatch(sql, /for update|for delete/);          // 只读 + service_role 直插，没有改和删
  assert.match(sql, /create policy yanqiu_acts_select/);
});
