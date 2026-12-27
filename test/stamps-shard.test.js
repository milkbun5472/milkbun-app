// 她 2026-12-27：1800 多张卡挤一把键，改一张整份重写——按月分开存
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "js/stamps-core.js"), "utf8");
function boot(store, writes) {
  const i = src.indexOf("const S = () =>"), j = src.indexOf("// 互动攒邮资、印泥");
  const loadJSON = (k, fb) => store.has(k) ? JSON.parse(store.get(k)) : fb;
  const saveJSON = (k, v) => { writes.push(k); store.set(k, JSON.stringify(v)); return true; };
  return new Function("loadJSON", "saveJSON", "g", src.slice(i, j) + "; return { load, save };")(loadJSON, saveJSON, {});
}
const card = (id, y, m) => ({ id, ts: new Date(y, m - 1, 5).getTime(), rarity: "N" });
test("老存档（卡全在 x_stamps 里）照读；存一次就按月分开，再读一张不少", () => {
  const store = new Map(), w = [];
  store.set("x_stamps", JSON.stringify({ ink: 7, cards: [card("a", 2026, 11), card("b", 2026, 12), card("c", 2026, 12)] }));
  let api = boot(store, w);
  const st = api.load(); assert.equal(st.cards.length, 3); assert.equal(st.ink, 7);
  api.save(st);
  assert.deepEqual(JSON.parse(store.get("x_stamps")).cards, []);
  assert.equal(JSON.parse(store.get("x_stampCards:2026-12")).length, 2);
  api = boot(store, []);
  const again = api.load();
  assert.deepEqual(again.cards.map(c => c.id), ["a", "b", "c"]);
  assert.equal(again.cardShards, undefined);
});
test("只改了 12 月的一张：11 月那份不重写", () => {
  const store = new Map(), w = [];
  store.set("x_stamps", JSON.stringify({ cards: [card("a", 2026, 11), card("b", 2026, 12)] }));
  const api = boot(store, w); api.save(api.load()); w.length = 0;
  const st = api.load(); st.cards = st.cards.map(c => c.id === "b" ? { ...c, lv: 2 } : c); api.save(st);
  assert.deepEqual(w.sort(), ["x_stampCards:2026-12", "x_stamps"]);
});
test("中途断了（月份写了、x_stamps 还是旧的整份）：按 id 去重，不重不丢", () => {
  const store = new Map();
  const old = [card("a", 2026, 11), card("b", 2026, 12)];
  store.set("x_stamps", JSON.stringify({ cards: old, cardShards: ["2026-12"] }));
  store.set("x_stampCards:2026-12", JSON.stringify([{ ...old[1], lv: 3 }]));
  const st = boot(store, []).load();
  assert.deepEqual(st.cards.map(c => c.id), ["a", "b"]);
  assert.equal(st.cards[1].lv, 3);
});
test("删光某个月的卡：那份写成空的，不再被读回来", () => {
  const store = new Map();
  store.set("x_stamps", JSON.stringify({ cards: [card("a", 2026, 11), card("b", 2026, 12)] }));
  let api = boot(store, []); api.save(api.load());
  const st = api.load(); st.cards = st.cards.filter(c => c.id !== "a"); api.save(st);
  assert.deepEqual(boot(store, []).load().cards.map(c => c.id), ["b"]);
});

test("排队写的卡，关掉重开以后算断了（能点重写），不用干等半小时", () => {
  global.window = global; delete global.__stampBoot;
  const i = src.indexOf("const otherBoot"), j = src.indexOf("const busyNow");
  const f = new Function("WRITE_STALE_MS", src.slice(i, j) + "; return writeStale;")(660000);
  assert.equal(f({ writing: true, queued: true, writingTs: Date.now(), writingBoot: 123 }), true);
  global.__stampBoot = 123;
  assert.equal(f({ writing: true, queued: true, writingTs: Date.now(), writingBoot: 123 }), false, "这次打开排的还在写");
  delete global.__stampBoot;
});
