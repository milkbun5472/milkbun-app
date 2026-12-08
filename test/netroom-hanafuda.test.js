// 花札联机（她 2026-12-08「可以联机」）：庄一个人用本地牌手把一局跑完；公开那份不带手牌；角色那台只拿自己的牌也出得了手
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs"), path = require("node:path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const HanafudaCore = require("../js/hanafuda-core.js");
function load() {
  const w = { HanafudaCore, extractJSON: s => { try { return JSON.parse(s); } catch (e) { return null; } } };
  new Function("window", read("js/netroom-games.js"))(w);
  w.GameShared = { cards: { BOT_SKILL: { rookie: { slip: .4 }, normal: { slip: .12 }, pro: { slip: 0 } }, hfRisk: p => /冲动/.test(p.persona) ? .9 : .2 }, voiceRules: () => "" };
  new Function("window", read("js/netroom-cards.js"))(w);
  return w.NetGameCore;
}
const mkInv = n => ({ gid: "g", key: "hanafuda", zh: "花札", min: n, max: n, host: "A", status: "playing", mode: "normal", npcFill: true, seats: Array.from({ length: n }, (_, i) => ({ kind: "npc", name: "N" + i })) });

test("在联机名单里，2~4 人", () => {
  const G = load();
  assert.ok(G.supported().indexOf("hanafuda") >= 0);
  assert.deepStrictEqual(G.ADAPTERS.hanafuda.seatRange(), { min: 2, max: 4 });
});

for (const n of [2, 3, 4]) test(n + " 人：庄用本地牌手打完一整局，公开那份里没有任何人的手牌和牌堆", async () => {
  const G = load(), A = G.ADAPTERS.hanafuda, inv = mkInv(n);
  let st = await A.init(inv, { cfg: { hfRounds: 3 } }), steps = 0;
  while (!A.result(st, inv) && steps++ < 3000) {
    const ti = A.turn(st); assert.ok(ti >= 0, "卡住了");
    const v = A.cleanView(JSON.parse(JSON.stringify(A.view(st))));
    assert.ok(!("deck" in v) && v.players.every(p => !("hand" in p)), "公开那份漏了手牌或牌堆");
    // 角色那台：只拿这个座位自己那份，也得出得了合规的一手
    const cm = A.charMove(v, ti, inv, { priv: A.priv(st, ti), char: { id: "c1", persona: "冲动" }, opts: {} });
    const chk = A.apply(st, ti, cm, { inv }); assert.ok(!chk.err, "角色那台出了不合规的一手：" + chk.err);
    const r = A.apply(st, ti, A.npcMove(st, ti, inv), { inv }); assert.ok(!r.err, r.err);
    st = r.st;
  }
  const res = A.result(st, inv);
  assert.ok(res && res.winners.length >= 1, "打不完");
  assert.equal(st.players.reduce((a, p) => a + p.pts, 0), 0);
});

test("界面那张桌挂上了，牌面用单机那一张", () => {
  const c = read("js/netroom-cards.js"), g = read("js/games.js");
  assert.ok(/hanafuda: HfTable/.test(c) && /function HfTable\(/.test(c));
  assert.ok(/HfCard: HfCard, hfTookRows: hfTookRows, hfRisk: hfRisk/.test(g));
});
