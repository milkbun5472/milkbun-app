// 群友 2026-12-22：「小手机时间还是10月的剧情，char 今天生日刚点进去就提醒了」
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const eng = R("engine.js"), sk = R("shike-core.js"), app = R("app.js");
const D = (y, m, d) => new Date(y, m - 1, d, 12).getTime(), DAY = 86400000;
const REAL = D(2026, 12, 22), OCT = D(2026, 10, 5);
const cutFn = (s, n) => { const i = s.indexOf("  function " + n + "("), j = s.indexOf("\n  }\n", i); assert.ok(i > 0 && j > i, n); return s.slice(i, j + 4); };
const fam = eng.slice(eng.indexOf("function parseMonthDay"), eng.indexOf("\nfunction ", eng.indexOf("function birthdayBornLabel")));
// c1 的钟在 10 月，c2 没开钟
const map = (ts, id) => id === "c1" ? ts + (OCT - REAL) : ts;
const K = new Function("vclockMap", "Date", "window", fam + "\nconst DAY = 86400000, pad = n => String(n).padStart(2, '0'), DAY_MARKS = [100], meetVStart = () => 0, usStart = () => 0, monthDay = parseMonthDay;"
  + "const startOf = t => { const d = new Date(t); d.setHours(0,0,0,0); return d.getTime(); };"
  + "const dayKey = ts => { const d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); };"
  + "const vtOf = (ts, id) => vclockMap(ts, id);" + cutFn(sk, "bdaySoon") + cutFn(sk, "upcoming") + "\nreturn { bdaySoon, upcoming, birthdayLine };")(
  map, class extends Date { constructor(...a) { a.length ? super(...a) : super(REAL); } static now() { return REAL; } }, {});
const c = (id, b) => ({ id, name: id, birthday: b });

test("主屏蛋糕卡：钟在 10 月的不提醒，没开钟的照现实提醒；钟走到了才冒", () => {
  assert.deepEqual(K.bdaySoon([c("c1", "12-22"), c("c2", "12-22")], REAL).map(x => x.char.id), ["c2"]);
  const l = K.bdaySoon([c("c1", "10-05")], REAL);
  assert.equal(l[0].du, 0); assert.equal(l[0].key, "2026-10-05");
});
test("收起过的按钟上那一天记：钟停在那天也不再冒", () => {
  assert.equal(K.bdaySoon([c("c1", "10-05")], REAL, { c1: "2026-10-05" }).length, 0);
  assert.equal(K.bdaySoon([c("c1", "10-05")], REAL, "2026-12-22").length, 1, "旧存档那种字符串不碍事");
});
test("喂给模型的那一行、时刻的倒计时，跟的是同一只钟", () => {
  assert.doesNotMatch(K.birthdayLine(c("c1", "12-22")), /就是今天/);
  assert.match(K.birthdayLine(c("c1", "12-22")), /还有 78 天/);
  assert.match(K.birthdayLine(c("c2", "12-22")), /就是今天/);
  assert.equal(K.upcoming(c("c1", "10-07"), { now: REAL }).days, 2);
  assert.equal(K.upcoming(c("c1", "12-22"), { now: REAL }, 10), null);
});
test("在一起的周年、生日祝福的年份，照各自的钟", () => {
  assert.match(app, /const sd = new Date\(coupleStart\(cp, c\.id\)\), vd = vDay\(c\.id\);\n\s*if \(sd\.getMonth\(\) === vd\.getMonth\(\)/);
  assert.match(app, /const year = String\(vDay\(c\.id\)\.getFullYear\(\)\);/);
});
