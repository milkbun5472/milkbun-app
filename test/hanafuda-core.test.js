// 花札规则核心（她 2026-12-08「想做一个！直接可以多人 做真牌 可以联机 慢慢做」）
const test = require("node:test");
const assert = require("assert");
const H = require("../js/hanafuda-core.js");

test("48 张：每月四张，五光、九种、十短、二十四皮", () => {
  assert.equal(H.CARDS.length, 48);
  for (let m = 1; m <= 12; m++) assert.equal(H.CARDS.filter(c => c.m === m).length, 4);
  const n = k => H.CARDS.filter(c => c.kind === k).length;
  assert.deepEqual([n("hikari"), n("tane"), n("tan"), n("kasu")], [5, 9, 10, 24]);
});

test("役：光系互斥、猪鹿蝶、花见月见、赤青短、种短皮按张数加", () => {
  const z = ids => H.yakuOf(ids).map(y => y.key + ":" + y.pt).sort();
  assert.deepEqual(z(["1a", "3a", "8a", "11a", "12a"]), ["goko:10"]);
  assert.deepEqual(z(["1a", "3a", "8a", "12a"]), ["shiko:8"]);
  assert.deepEqual(z(["1a", "3a", "8a", "11a"]), ["ameshiko:7"]);
  assert.deepEqual(z(["1a", "3a", "11a"]), [], "带雨的三张不算三光");
  assert.deepEqual(z(["7a", "10a", "6a"]), ["inoshikacho:5"]);
  assert.deepEqual(z(["3a", "9a"]), ["hanami:5"]);
  assert.deepEqual(z(["8a", "9a"]), ["tsukimi:5"]);
  assert.deepEqual(z(["1b", "2b", "3b"]), ["akatan:5"]);
  assert.deepEqual(z(["1b", "2b", "3b", "6b", "9b", "10b"]), ["akaao:10", "tan:2"]);
  assert.deepEqual(z(["2a", "4a", "5a", "7a", "8b"]), ["tane:1"]);
  // 盃两边都算：九张皮加盃＝十张皮
  const kasu9 = H.CARDS.filter(c => c.kind === "kasu").slice(0, 9).map(c => c.id);
  assert.deepEqual(z(kasu9.concat(["9a"])).filter(x => /^kasu/.test(x)), ["kasu:1"]);
});

function playOut(n, seed) {
  let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const st = H.newGame(Array.from({ length: n }, (_, i) => ({ key: "p" + i, name: "P" + i, risk: i / n })), { rounds: 6, rnd });
  let guard = 0;
  while (st.status === "playing" && guard++ < 5000) {
    if (st.phase === "done") { H.nextRound(st, rnd); continue; }
    // 牌一张不多一张不少
    const all = [].concat(st.field, st.deck, ...st.players.map(p => p.hand.concat(p.took)), st.pending && st.phase !== "koi" ? [st.pending.id] : []);
    assert.equal(new Set(all).size, 48, "第 " + st.roundNo + " 盘牌数对不上：" + all.length);
    H.apply(st, st.turn, H.botStep(st, st.turn, .1));
  }
  assert.equal(st.status, "finished", "打不完");
  assert.equal(st.players.reduce((a, p) => a + p.pts, 0), 0, "点数是从别家拿的，总和该是 0");
  return st;
}
test("2、3、4 人都能用本地牌手从头打到尾", () => {
  for (const n of [2, 3, 4]) for (let k = 1; k <= 20; k++) playOut(n, k * 7 + n);
});

test("配牌：两张能配要挑、挑错了不行；喊了こいこい被别人收掉翻倍", () => {
  const st = H.newGame([{ key: "a", name: "她", isUser: true }, { key: "b", name: "TA" }], { rounds: 3, rnd: () => .3 });
  st.phase = "play"; st.turn = 0; st.result = null;
  st.players[0].hand = ["1a", "2c"]; st.players[1].hand = ["5c", "6c"]; st.field = ["1c", "1d", "4c"]; st.deck = ["7c", "8c", "9c"];
  st.players[0].took = []; st.players[1].took = [];
  H.play(st, 0, "1a");
  assert.equal(st.phase, "pickHand"); assert.deepEqual(st.pending.opts, ["1c", "1d"]);
  assert.throws(() => H.pick(st, 0, "4c"));
  H.pick(st, 0, "1d");
  assert.deepEqual(st.players[0].took, ["1a", "1d"]);
  // 她喊过こいこい，TA 收了：TA 那一份翻倍
  st.phase = "koi"; st.turn = 1; st.koiBy = [0]; st.double7 = false; st.pending = { yaku: [{ key: "x", zh: "测", pt: 3 }], pts: 3 };
  H.koi(st, 1, false);
  assert.equal(st.result.pts, 6);
});
