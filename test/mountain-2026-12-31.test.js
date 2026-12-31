// 进山（需求单 2026-12-31）：她这一头只读只追加、没拆的包不漏底、四页的数算得对
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const mt = fs.readFileSync("js/mountain.js", "utf8"), cloud = fs.readFileSync("js/cloud.js", "utf8"), sql = fs.readFileSync("supabase/outing.sql", "utf8");
const i0 = cloud.indexOf("async outingUser("), i1 = cloud.indexOf("async yanqiuMomentLike(");
assert.ok(i0 > 0 && i1 > i0, "抠不出进山那一段"); const part = cloud.slice(i0, i1);
const box = { window: {}, console, Date, Math, Object, React: { createElement: () => null, useState() {}, useEffect() {}, useRef() {} } }; vm.createContext(box); vm.runInContext(mt, box);
const J = x => JSON.parse(JSON.stringify(x));

test("没拆的包不把里头是什么拿下来", () => {
  const shut = part.match(/outing_packs", "([^"]+)", "home_at", q => q\.is\("opened_at", null\)/);
  assert.ok(shut); assert.doesNotMatch(shut[1], /contents/);
  for (const n of ["草帽菌", "野山楂", "山顶第一块石头", "松塔"]) assert.ok(!mt.includes(n), "界面里写死了物件名：" + n);
});
test("只追加：这一头没有删除，改的只有「只写一次」的格子", () => {
  assert.doesNotMatch(part, /\.delete\(|\.upsert\(/);
  assert.equal((part.match(/\.update\(/g) || []).length, 3);
  assert.doesNotMatch(sql, /grant[^;]*delete/i); assert.match(sql, /grant update \(opened_at\) on public\.outing_packs to authenticated/);
});
test("到点了才有包；拆过的算进柜子、同一趟不重复记；灰影和记号各归各位", () => {
  const now = new Date("2026-12-31T12:00:00Z"), at = h => new Date(+now + h * 3600e3).toISOString(), x = (id, g = 0) => ({ id, name: id, kind: "菌", zone: "foot", grade: g });
  const v = J(box.window.mountainArrange({
    trips: [{ id: "a", zone: "trees", went_at: at(-.5), home_at: at(.25), is_empty: false }, { id: "b", zone: "foot", went_at: at(-9), home_at: at(-8), is_empty: false, note: "见闻" }],
    shut: [{ id: "p1", trip_id: "a", home_at: at(.25) }, { id: "p0", trip_id: "b", home_at: at(-8) }],
    opened: [{ id: "p2", trip_id: "b", home_at: at(-8), strip: "布", contents: [x("foot-jun-0"), x("foot-jun-0"), x("foot-shi-1", 1)] }],
    marks: [{ id: "m1", zone: null }, { id: "m2", zone: "snow" }, { id: "m3", zone: "foot", met_at: at(-8), met_trip: "b" }]
  }, now));
  assert.deepEqual(v.shut.map(p => p.id), ["p0"]); assert.equal(v.away.id, "a"); assert.ok(v.walker.y > 700 && v.walker.y < 1300);
  assert.equal(v.got["foot-jun-0"].n, 2); assert.equal(v.got["foot-jun-0"].from.length, 1); assert.equal(v.got["foot-jun-0"].from[0].note, "见闻");
  assert.deepEqual(v.seat.map(s => s.m.id), ["m2", "m1"]); assert.deepEqual(v.met.map(m => m.id), ["m3"]); assert.equal(v.flags.length, 1);
});
test("36 样都有图，用到的零件也都在", () => {
  for (const z of ["foot", "trees", "snow"]) for (const k of ["jun", "guo", "shi", "yu"]) for (const g of [0, 1, 2]) assert.ok(fs.existsSync(`img/mountain/${z}-${k}-${g}.webp`), z + k + g);
  for (const n of ["mountain", "paper", "walker", "cabinet", "mailbox", "flag-gold", "flag-white", "cairn-wait", "cairn-met", "btn-gold", "btn-paper", "cloth-in", "cloth-red", "cloth-green", "cloth-blue", "parcel-red", "parcel-green", "parcel-blue"]) assert.ok(fs.existsSync(`img/mountain/${n}.webp`), n);
});
test("山路的点跟底图画的是同一串", () => {
  const nums = s => (s.match(/\d+/g) || []).join(), py = fs.readFileSync("tools/shouhui/mountain.py", "utf8");
  assert.equal(nums(mt.match(/const W = (\[\[.*?\]\]);/)[1]), nums(py.match(/ W = (\[\(.*?\)\])/)[1]));
});
test("红点、导出、入口都接上了", () => {
  assert.match(fs.readFileSync("js/components.js", "utf8"), /key === "mountain"\) return \(notif && notif\.mountain\)/);
  assert.match(fs.readFileSync("js/app.js", "utf8"), /Cloud\.outingNews\(\)/);
  assert.match(fs.readFileSync("index.html", "utf8"), /js\/mountain\.js\?v=/);
});
test("导出带上这间屋；连不上时在说明里讲明白", async () => {
  const run = async outingExport => { const b = { console, Blob, Date, Set, localStorage: {}, window: { Cloud: { outingExport } } }; vm.createContext(b); vm.runInContext(fs.readFileSync("js/backup-pack.js", "utf8"), b); return b.window.BackupPack.build({ noImages: true }); };
  const t = { outing_trips: [1, 2], outing_packs: [1], outing_marks: [], outing_letters: [1], outing_item_notes: [] };
  const a = await run(async () => t); assert.deepEqual(JSON.parse(a.text).outing, t); assert.match(a.what, /2 趟、1 个包、1 封信）$/);
  const b = await run(async () => { throw Error("x"); }); assert.match(b.what, /没连上/); assert.ok(!("outing" in JSON.parse(b.text)));
  const c = await run(async () => null); assert.doesNotMatch(c.what, /进山/);
});
