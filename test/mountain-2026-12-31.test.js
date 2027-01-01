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
  assert.equal((part.match(/\.update\(/g) || []).length, 6);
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
  const t = { outing_trips: [1, 2], outing_packs: [1], outing_marks: [], outing_letters: [1], outing_item_notes: [], outing_pets: [1, 2, 3] };
  const a = await run(async () => t); assert.deepEqual(JSON.parse(a.text).outing, t); assert.match(a.what, /2 趟、1 个包、1 封信、窝里 3 只）$/);
  const b = await run(async () => { throw Error("x"); }); assert.match(b.what, /没连上/); assert.ok(!("outing" in JSON.parse(b.text)));
  const c = await run(async () => null); assert.doesNotMatch(c.what, /进山/);
});

// ── 窝和蛋（第 15 节）──
const nest = fs.readFileSync("supabase/outing_nest.sql", "utf8");
test("没破壳的蛋：这一头不取里头是什么，界面里也没写死名字", () => {
  const cols = part.match(/outing_eggs", "([^"]+)", "home_at", q => q\.is\("hatched_at", null\)/);
  assert.ok(cols); assert.doesNotMatch(cols[1], /contents/);
  for (const n of ["落叶鼠", "灰团兔", "橘尾狐", "月亮底下的鹿", "秋溜", "秋焰"]) assert.ok(!mt.includes(n) && !cloud.includes(n), "写死了：" + n);
});
test("窝也只追加：她能写的格子就那几样，破壳只能走库里那一步", () => {
  assert.doesNotMatch(nest, /grant[^;]*delete/i);
  assert.match(nest, /grant update \(hatching_at\) on public\.outing_eggs to authenticated/);
  assert.match(nest, /grant insert \(user_id, pet_id, tz\) on public\.outing_tends to authenticated/);
  assert.match(part, /rpc\("outing_hatch"/);
  for (const t of ["outing_pets", "outing_pet_changes", "outing_eggs", "outing_tends"]) assert.ok(part.includes('["' + t + '"'), "导出漏了 " + t);
});
test("窝里每只：名字样子取最新，摸的回数各记各的，三天没人来也不少不变", () => {
  const at = (d, hh = 12) => new Date(2026, 11, d, hh).toISOString(), row = (id, who, d) => ({ id: who + id + d, who, pet_id: id, note: null, day: "2026-12-" + d, at: at(d) });
  const d = { pets: [{ id: "b", origin: "egg", first_name: null, species: "某", arrived_at: at(29) }, { id: "a", origin: "moved", first_name: "旧名", species: "某", arrived_at: at(20, 23) }],
    names: [{ id: "n2", pet_id: "a", name: "新名" }, { id: "n1", pet_id: "a", name: "中名" }], looks: [{ id: "l2", pet_id: "a" }, { id: "l1", pet_id: "a" }],
    tends: [row("a", "him", 28), row("a", "her", 28), row("a", "him", 27), { id: "x", who: "him", pet_id: null, note: "一句", day: "2026-12-28", at: at(28) }],
    eggs: [{ id: "e1", home_at: at(20) }, { id: "e2", home_at: at(21), hatching_at: at(28, 11), hatch_at: at(28, 13) }, { id: "e3", home_at: at(22), hatching_at: at(28, 8), hatch_at: at(28, 10) }, { id: "e4", home_at: at(30) }] };
  const v = J(box.window.mountainArrange(d, new Date(2026, 11, 28, 12))), a = v.pets[0];
  assert.deepEqual([a.id, a.name, a.look, a.his, a.hers, a.heToday, a.sheToday, a.days], ["a", "新名", "l2", 2, 1, true, true, 9]);
  assert.equal(v.pets[1].name, ""); assert.deepEqual(v.eggs.map(e => e.step), ["rest", "warm", "crack"]); assert.deepEqual(v.diary.map(x => x.note), ["一句"]);
  const w = J(box.window.mountainArrange(d, new Date(2026, 11, 31, 12))); assert.equal(w.pets.length, 2);
  assert.deepEqual([w.pets[0].his, w.pets[0].hers, w.pets[0].heToday, w.pets[0].sheToday, w.pets[0].days], [2, 1, false, false, 12]);
});
test("窝和三种蛋的图都在", () => { for (const n of ["nest", "nest-bed", "egg-foot", "egg-trees", "egg-snow", "egg-foot-crack", "egg-trees-crack", "egg-snow-crack"]) assert.ok(fs.existsSync(`img/mountain/${n}.webp`), n); });
test("品种有自家画的样子，图都在", () => { const a = [...mt.matchAll(/: \["(\w+)", "#\w{6}"\]/g)].map(m => m[1]); assert.equal(a.length, 6); for (const n of a) assert.ok(fs.existsSync(`img/mountain/pet-${n}.webp`), n); });
test("蛋里孵的 9 样图都在，界面照编号认", () => {
  for (const z of ["foot", "trees", "snow"]) for (const g of [0, 1, 2]) assert.ok(fs.existsSync(`img/mountain/pet-egg-${z}-${g}.webp`), z + g);
  assert.match(mt, /species_id \|\| ""/); assert.match(part, /outing_pets", "[^"]*species_id/); assert.match(nest, /species_id, grade\)/);
});

// ── 小屋（第 17 节）──
const house = fs.readFileSync("supabase/outing_house.sql", "utf8"), thick = fs.readFileSync("supabase/outing_thick.sql", "utf8");
const IT = (id, kind, grade = 0) => ({ id, name: id, kind, zone: "foot", grade });
test("小屋只追加；路上遇到的全部她那头读不到，方子和名字界面里不写死", () => {
  assert.doesNotMatch(house + thick, /grant[^;]*delete/i); assert.doesNotMatch(thick, /outing_finds to authenticated/); assert.ok(!part.includes("outing_finds"));
  assert.match(house, /grant update \(given_at\) on public\.outing_crafts to authenticated/); assert.doesNotMatch(house, /grant insert[^;]*outing_crafts to authenticated/);
  for (const n of ["一串山楂", "菌子汤", "树脂灯", "松塔风铃"]) assert.ok(!mt.includes(n), "写死了：" + n);
  for (const t of ["outing_crafts", "outing_used", "outing_house", "outing_wishes"]) assert.ok(part.includes('["' + t + '"'), "导出漏了 " + t);
});
test("摆的地方两边对得上，图都在", () => {
  const sp = mt.match(/const SPOTS = \{([^}]+)\}/)[1].match(/[\u4e00-\u9fa5]+(?=:)/g), db = house.match(/check \(spot in \(([^)]+)\)/)[1].match(/[\u4e00-\u9fa5]+/g); assert.deepEqual(sp, db);
  for (const r of JSON.parse(house.match(/'recipes', '(\[[\s\S]*?\])'::jsonb/)[1])) assert.ok(fs.existsSync(`img/mountain/${r.id}.webp`), r.id); for (const n of ["house", "house-room"]) assert.ok(fs.existsSync(`img/mountain/${n}.webp`), n);
});
test("柜子里还剩几样、屋里怎么摆：用掉的减掉，挪走的原来那格就空，塞给他的不在屋里", () => {
  const d = { opened: [{ id: "p", trip_id: "t", home_at: "2026-12-30T00:00:00Z", contents: [IT("a", "果"), IT("a", "果"), IT("b", "羽")] }], used: [{ pack_id: "p", idx: 0 }], book: { recipes: [{ id: "x", name: "某", use: ["place", "give"], needs: [] }] },
    crafts: [{ id: "1", recipe: "x" }, { id: "2", recipe: "x", given_at: "z" }], house: [{ spot: "桌左", thing: { craft: "2" } }, { spot: "墙左", thing: { pack: "p", i: 2 } }, { spot: "桌右", thing: { pack: "p", i: 2 } }, { spot: "地上左", thing: { pack: "p", i: 0 } }, { spot: "桌中", thing: { craft: "1" } }] };
  const v = J(box.window.mountainArrange(d, new Date("2026-12-31T00:00:00Z"))); assert.equal(v.got.a.n, 2); assert.equal(v.got.a.left, 1); assert.deepEqual(Object.keys(v.room).sort(), ["墙左", "桌中"].sort()); assert.equal(v.room["桌中"].name, "某");
});
test("挑料：寻常的、多的先用，摆着的不动，不够就不做", () => {
  const u = (k, id, kind, grade = 0) => ({ key: k, thing: k, x: IT(id, kind, grade), home: k }), units = [u("1", "a", "羽"), u("2", "b", "羽"), u("3", "b", "羽"), u("4", "c", "羽", 2), u("5", "s", "石")], go = (needs, placed = {}) => { const r = box.window.mountainPickUses({ needs }, units, placed); return r && J(r).map(x => x.key); };
  assert.deepEqual(go([{ kind: "羽", n: 2 }]), ["2", "1"]); assert.deepEqual(go([{ kind: "羽", n: 2 }], { 1: 1, 2: 1 }), ["3", "4"]); assert.equal(go([{ item: "a", n: 2 }]), null); assert.deepEqual(go([{ item: "a", n: 1 }, { kind: "羽", n: 1 }]), ["1", "2"]);
});

// ── 摸头（第 16 节）──
test("摸头：只能经库里那一步按，几点和凑没凑成都由库说了算；断了从 1 数起", () => {
  const sql2 = fs.readFileSync("supabase/outing_pats.sql", "utf8"); assert.doesNotMatch(sql2, /grant (insert|update|delete)/i); assert.match(sql2, /interval '60 seconds'/); assert.match(part, /rpc\("outing_pat_her"/); assert.ok(part.includes('["outing_pats"'));
  const r = (who, day, pair_at) => ({ id: who + day, who, day, at: day + "T15:00:00", counted: true, pair_at }), rows = [r("her", "2027-01-05"), r("him", "2027-01-04"), r("her", "2027-01-04"), r("her", "2027-01-03", "2027-01-03T15:00:20Z"), r("him", "2027-01-03", "2027-01-03T15:00:20Z"), r("him", "2027-01-01")];
  const v = J(box.window.mountainArrange({ pats: rows }, new Date(2027, 0, 5, 12))).pat; assert.deepEqual([v.herDays, v.hisDays, !!v.her, !!v.him, v.both.length], [3, 2, true, false, 1]);
  const w = J(box.window.mountainArrange({ pats: rows }, new Date(2027, 0, 9, 12))).pat; assert.deepEqual([w.herDays, w.hisDays, w.both.length], [0, 0, 1]);
  for (const n of ["pat", "pat-two"]) assert.ok(fs.existsSync(`img/mountain/${n}.webp`), n);
});

// ── 书架 ──
test("书架：一章只认最新那版，旧稿上的批注还在；读没读看这一版；稿子谁也盖不掉", () => {
  const q = fs.readFileSync("supabase/outing_books.sql", "utf8"); assert.match(q, /grant select, insert on public\.outing_books to service_role/); assert.doesNotMatch(q, /grant[^;]*(delete|update on public\.outing_books )/i);
  assert.ok(!mt.includes("炮楼")); for (const t of ["outing_books", "outing_book_marks"]) assert.ok(part.includes('["' + t + '"'), t); assert.doesNotMatch(part.match(/outing_books", "([^"]+)", "written_at"/)[1], /body/);
  const c = (id, no, title) => ({ id, book: "书", no, title, written_at: "x" }), d = { books: [c("b2", 2, "二改"), c("c", 3, "三"), c("b1", 2, "二"), c("a", 1, "一")], bookMarks: [{ id: "n", chapter: "b1", para: 0, quote: "头", body: "字" }, { id: "r1", chapter: "b1" }, { id: "r2", chapter: "a" }] };
  const v = J(box.window.mountainArrange(d, new Date())); assert.deepEqual(v.shelf[0].chapters.map(x => [x.no, x.title, x.read, x.notes.length]), [[1, "一", true, 0], [2, "二改", false, 1], [3, "三", false, 0]]); assert.equal(v.unread, 2);
});

test("小屋和信匣不占底栏，从门口进；没读的数挂在门上和信箱上", () => {
  const s = fs.readFileSync("js/mountain.js", "utf8"), tabs = s.match(/const TABS = .*/)[0];
  assert.ok(!/"house"|"letters"/.test(tabs)); assert.equal((tabs.match(/\["\w+", "/g) || []).length, 4);
  const door = s.slice(s.indexOf('onClick: () => go("house")')).slice(0, 700); assert.ok(door.includes("v.unread"));
  assert.ok(s.slice(s.indexOf('onClick: () => go("letters")')).slice(0, 400).includes("mail ?"));
});
