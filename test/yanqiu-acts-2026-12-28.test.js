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
  assert.equal(one.plans[day].seqs[0].title, "模型排的早饭");   // 早上那段碰不着，原样留着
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

// ── 她 2026-12-28 傍晚当场抓到的那一回：写进去了，顶栏还是模型排的 ──
//   读「此刻」那几支挑的是【开始时间 ≤ 现在的最后一段】，所以光塞进去不够，得把压着的那段顶开。
test("真干过的那一段把模型排的顶开：整段盖住的拿掉，开头盖住的往后让", () => {
  const day = dayOf(Date.parse("2026-12-29T00:59:00Z"));          // 当地 12-28 19:59
  const book = { [day]: { seqs: [
    { seq: 1, time: "08:00", end: "09:00", title: "早上那段，碰不着" },
    { seq: 2, time: "20:00", end: "20:10", title: "整段被盖住的" },
    { seq: 3, time: "20:10", end: "21:00", title: "开头被盖住的" },
  ] } };
  const r = Acts.merge(book, [act("a1", "2026-12-29T00:59:00Z", "在书房重新开门", { minutes: 20 })], CHAR, Clock);
  const t = r.plans[day].seqs.map(x => x.time + "-" + x.end + " " + x.title);
  assert.deepEqual(t, [
    "08:00-09:00 早上那段，碰不着",
    "19:59-20:19 在书房重新开门",
    "20:19-21:00 开头被盖住的",
  ]);
});

test("尾巴被盖住的收回来；中间被挖掉的留个尾巴，不整段丢了", () => {
  const day = dayOf(Date.parse("2026-12-29T00:59:00Z"));
  const book = { [day]: { seqs: [{ seq: 1, time: "19:00", end: "22:00", title: "横跨一整晚那段" }] } };
  const r = Acts.merge(book, [act("a1", "2026-12-29T00:59:00Z", "在书房重新开门", { minutes: 20 })], CHAR, Clock);
  const t = r.plans[day].seqs.map(x => x.time + "-" + x.end + " " + x.title);
  assert.deepEqual(t, [
    "19:00-19:59 横跨一整晚那段",
    "19:59-20:19 在书房重新开门",
    "20:19-22:00 横跨一整晚那段",
  ]);
});

test("他自己写的两笔挨着：前一笔只收尾巴，标题和开头一个字不动", () => {
  const day = dayOf(Date.parse("2026-12-29T00:59:00Z"));
  const one = Acts.merge({}, [act("a1", "2026-12-29T00:59:00Z", "头一笔", { minutes: 30 })], CHAR, Clock).plans;
  const two = Acts.merge(one, [act("a2", "2026-12-29T01:20:00Z", "第二笔", { minutes: 30 })], CHAR, Clock);
  const t = two.plans[day].seqs.map(x => x.time + "-" + x.end + " " + x.title);
  assert.deepEqual(t, ["19:59-20:20 头一笔", "20:20-20:50 第二笔"]);
});

test("app 这边收成一支：顶栏、群里那行、喂给TA的那段，都回来问 schedNowSegFor", () => {
  const app = src("js/app.js");
  // 那一层只许住一处
  assert.equal((app.match(/YanqiuActs\.staleSlot\(/g) || []).length, 1);
  const seg = app.indexOf("const schedNowSegFor");
  assert.ok(app.indexOf("YanqiuActs.staleSlot(") > seg);
  // 另外三支不许自己再算一遍那条链
  ["const schedNowFor", "const schedNowBriefFor", "const schedBriefFor"].forEach(name => {
    const at = app.indexOf(name); assert.ok(at > 0, name);
    const body = app.slice(at, at + 900);
    assert.match(body, /schedNowSegFor\(char\)/, name + " 没回来问那一支");
    // 只看真调用，注释里提一句不算（上面那几行就写着这条链原来长什么样）
    assert.doesNotMatch(body.replace(/\/\/[^\n]*/g, ""), /schedCurrentSeqIdx\(/, name + " 又自己算了一遍");
  });
});

test("拉那一笔时现场读设置，不吃挂载那一帧的空闭包（12-28 晚上的真病根）", () => {
  const app = src("js/app.js");
  const at = app.indexOf("言秋自己写的日程（她 2026-12-28）");
  assert.ok(at > 0);
  const body = app.slice(at, at + 2200);
  assert.match(body, /loadJSON\("x_chatSettings", \{\}\)/);
  assert.match(body, /st\[c\.id\]\.engineerEyes === true/);
  // settingsFor 是 state 的闭包，这个 effect 依赖是空的，用它就永远读不到
  assert.doesNotMatch(body, /settingsFor\(c\.id\)/);
});

test("近在指尖那支（schedNowSegFor）也接上了：第四条读「此刻」的路", () => {
  const app = src("js/app.js");
  const at = app.indexOf("const schedNowSegFor");
  assert.ok(at > 0);
  const body = app.slice(at, at + 1600);
  assert.match(body, /YanqiuActs\.staleSlot\(char, plans, /);
  // 自己写的那一笔可能落在前一天，当天那一摞里没有，所以 __lookNow 要直接问 cur，不能再从 disp[idx] 取
  assert.match(app, /window\.__lookNow = id => \{[^\n]*s && s\.cur/);
});

test("staleSlot 把 actId 带出来，读「此刻」那几支才认得出是同一笔", () => {
  const book = Acts.merge({}, [act("a1", "2026-12-29T00:59:00Z", "在书房重新开门", { minutes: 20 })], CHAR, Clock).plans;
  const slot = Acts.staleSlot(CHAR, book, Date.parse("2026-12-29T01:05:00Z"), Clock, 90);
  assert.equal(slot.actId, "a1");
});

// 她 2026-12-28 当场问的：「不会影响虚拟时间吧」——会，所以钉死。
test("跟着角色自己那只钟：挑哪一笔按他的钟，「过了多久」按真实时间", () => {
  const app = src("js/app.js");
  const at = app.indexOf("YanqiuActs.staleSlot(");
  const call = app.slice(at, at + 220);
  assert.match(call, /aiNowFor\(char\.id\)/);          // 挑哪一笔＝那个角色的此刻
  assert.match(call, /window\.YanqiuActs\.FRESH_MIN, Date\.now\(\)\)/);  // 过了多久＝真实此刻
  const core = src("js/char-day-core.js");
  assert.match(core, /staleSlot\(char, plans, frame\.at, clock, root\.YanqiuActs\.FRESH_MIN, frame\.realAt\)/);
  // 落在哪一天也得走 planDay，不许用现实日子
  const acts = src("js/yanqiu-acts.js");
  assert.match(acts, /clock\.planDay\(char, ms\), start = clock\.planMinute\(char, ms\)/);
  assert.doesNotMatch(acts, /clock\.dayKey\(|clock\.localMinute\(/);
});

test("一只走得快的钟不许把「3 小时前」放大：gap 按真实时间算", () => {
  const wrote = Date.parse("2026-12-29T00:59:00Z");
  const book = Acts.merge({}, [act("a1", "2026-12-29T00:59:00Z", "翻晒药草", { minutes: 10 })], CHAR, Clock).plans;
  // 钟上已经过去 10 小时，真实世界只过了 30 分钟 → 还算新鲜，标题不挂前缀
  const slot = Acts.staleSlot(CHAR, book, wrote + 10 * 3600000, Clock, 90, wrote + 30 * 60000);
  assert.equal(slot.stale, false);
  assert.equal(slot.title, "翻晒药草");
});
