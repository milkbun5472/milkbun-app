// 她 2026-12-22：「在一起其实也可以吧」——在一起第几天、认识第几天照角色那只虚拟钟数
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const eng = R("engine.js"), DAY = 86400000;
const NOW = new Date(2026, 11, 22, 12).getTime(), D = (y, m, d) => new Date(y, m - 1, d, 12).getTime();
const grab = n => { const i = eng.indexOf("\nfunction " + n + "("); assert.ok(i > 0, n); return eng.slice(i, eng.indexOf("\n}\n", i) + 3); };
const make = clock => new Function("CLOCK", "const VTS_INDEX = new Map(); const vclockCfg = () => CLOCK && CLOCK.on ? CLOCK : null, vclockRawCfg = () => CLOCK, vtsKeyOf = () => 'main';"
  + ["vclockSeg", "vclockMap", "vclockMapBy", "spanStart", "coupleStart", "coupleDays"].map(grab).join("\n") + "\nreturn { vclockMap, spanStart, coupleStart, coupleDays };")(clock);
const real = until => ({ until, real: true });
const days = (clock, cp) => make(clock).coupleDays(cp, "a", NOW);

test("没开钟：跟原来一样数", () => {
  assert.equal(days(null, { since: NOW - 4 * DAY }), 5);
  assert.equal(days(null, {}), 0);
});
test("开着钟在一起，剧情往前拨三个月，天数多三个月", () => {
  const open = NOW - 20 * DAY, jump = NOW - 2 * DAY, base = D(2026, 6, 1);
  const seg1 = { until: jump, base, at: open, speed: 1 };
  const before = { on: true, base, at: open, speed: 1, hist: [real(open)] };
  const after = { on: true, base: base + 18 * DAY + 90 * DAY, at: jump, speed: 1, hist: [real(open), seg1] };
  assert.equal(days(before, { since: NOW - 10 * DAY }), 11);
  assert.equal(days(after, { since: NOW - 10 * DAY }), 101);
});
test("开钟以前就在一起：近处的照那个日子数；开到几百年前、几十年后不会数出离谱的天数", () => {
  const at = NOW - 3 * DAY, cp = { since: D(2026, 7, 1) };
  const mk = b => ({ on: true, base: b, at, speed: 1, hist: [real(at)] });
  const near = make(mk(D(2026, 10, 5)));
  assert.equal(near.coupleStart(cp, "a", NOW), D(2026, 7, 1), "在一起那天还是那天");
  assert.equal(near.coupleDays(cp, "a", NOW), Math.round((D(2026, 10, 8) - D(2026, 7, 1)) / DAY) + 1);
  const realDays = Math.floor((NOW - cp.since) / DAY) + 1;
  assert.equal(days(mk(D(1650, 3, 1)), cp), realDays);
  assert.equal(days(mk(D(2080, 3, 1)), cp), realDays);
  // 钟开在在一起以前（现实 11 月在一起、钟是 10 月）
  assert.equal(days(mk(D(2026, 10, 5)), { since: D(2026, 11, 20) }), Math.floor((NOW - D(2026, 11, 20)) / DAY) + 1);
});
test("钟停着就停着；她自己改过的那天按钟上的算，换了钟才退回 since", () => {
  const c = { on: true, base: D(2050, 5, 10), at: NOW - 6 * DAY, speed: 0, hist: [real(NOW - 6 * DAY)] };
  assert.equal(days(c, { since: NOW - 2 * DAY }), 1);
  assert.equal(days(c, { since: NOW - 9 * DAY, vsince: D(2050, 5, 1), vsinceK: "main" }), 10);
  assert.equal(days(c, { since: NOW - 9 * DAY, vsince: D(2050, 5, 1), vsinceK: "other" }), 4);
});
test("全 app 数在一起第几天只问这一份", () => {
  ["app.js", "screens-ui.js", "components.js", "stamps.js"].forEach(f =>
    assert.doesNotMatch(R(f), /Math\.max\(1, Math\.floor\(\(Date\.now\(\) - (cp\.)?since\) \/ 86400000\) \+ 1\)/, f + " 又自己数了一遍"));
  assert.match(R("app.js"), /tg: cp && cp\.status === "together" && cp\.since \? coupleDays\(cp, c\.id\) - 1 : -1/, "满多少天寄的信也照钟");
  assert.match(R("app.js"), /vsince: Math\.min\(ts, vn\), vsinceK: vtsKeyOf\(charId, now\)/);
});
test("时刻：认识的整百天卡挂在钟走到那天的现实日子上，倒计时也照钟", () => {
  const open = NOW - 20 * DAY, jump = NOW - 2 * DAY, base = D(2026, 6, 1);
  const e = make({ on: true, base: base + 108 * DAY, at: jump, speed: 1, hist: [real(open), { until: jump, base, at: open, speed: 1 }] });
  const g = { React: { createElement() {}, useState() {}, useMemo() {} } }; g.window = g;
  const ctxv = require("node:vm").createContext(Object.assign(g, { console, vclockMap: e.vclockMap, spanStart: e.spanStart, coupleStart: e.coupleStart }));
  require("node:vm").runInContext(R("shike-core.js"), ctxv);
  const c = { id: "a", name: "阿" }, first = NOW - 10 * DAY;   // 钟上第 1 天；今天是第 101 天
  const ctx = { now: NOW, chats: { a: [{ role: "user", content: "嗨", ts: first }] }, lib: [], couples: { a: { status: "together", since: first } }, profile: {}, uName: "她" };
  const m = g.ShikeKit.momentsFor(c, ctx).find(x => /认识第 100 天/.test(x.title));
  assert.ok(m, "钟上满一百天了却没有卡"); assert.ok(m.ts > NOW - 4 * DAY && m.ts <= NOW);
  assert.ok(g.ShikeKit.upcoming(c, ctx, 400).days > 0);
});
