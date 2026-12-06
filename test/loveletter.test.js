// 情书：两派各 1 到 8 号、本事各不同，一副 24 张，摸一打一；规则在 js/loveletter-core.js。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const L = require("../js/loveletter-core.js");
const g = fs.readFileSync("js/games.js", "utf8"), ui = fs.readFileSync("js/loveletter.js", "utf8"), list = fs.readFileSync("js/games-list.js", "utf8"),
  idx = fs.readFileSync("index.html", "utf8"), ts = fs.readFileSync("js/theme-studio.js", "utf8"), man = fs.readFileSync("js/assistant-manual.js", "utf8");

const P = n => [{ key: "user", name: "我", isUser: true }, { key: "a", name: "阿甲" }, { key: "b", name: "阿乙" }, { key: "c", name: "阿丙" }].slice(0, n);
// 摆一桌定好的牌：hands 是每人手里（轮到的那位给两张），deck 从末尾摸
function table(n, hands, deck, turn) {
  const s = L.newMatch(P(n), { theme: "palace", agenda: "top" });
  s.players.forEach((p, i) => { p.hand = hands[i].slice(); p.discards = []; p.out = false; p.shield = false; });
  s.deck = deck.slice(); s.turn = turn || 0; s.log = []; s.seen = {}; s.faceUp = []; s.burned = 2;
  return s;
}


// 牌的数：甲派 1..8，乙派 11..18
test("一副牌：两派各 12 张共 24；两人局多亮三张；每人一张、轮到的那位摸到两张", () => {
  const d = L.fullDeck();
  assert.equal(d.length, 24);
  assert.equal(d.filter(c => c < 10).length, 12); assert.equal(d.filter(c => c > 10).length, 12);
  [0, 10].forEach(o => { assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(v => d.filter(c => c === o + v).length), [3, 2, 2, 1, 1, 1, 1, 1]); });
  assert.equal(L.ROLES.length, 16); assert.equal(new Set(L.ROLES.map(r => r.power)).size, 16);
  const s2 = L.newMatch(P(2), {});
  assert.equal(s2.faceUp.length, 3); assert.equal(s2.deck.length, 24 - 1 - 3 - 2 - 1);
  assert.equal(s2.players[0].hand.length, 2); assert.equal(s2.players[1].hand.length, 1);
  const s4 = L.newMatch(P(4), {});
  assert.equal(s4.faceUp.length, 0); assert.equal(s4.deck.length, 24 - 1 - 4 - 1);
  assert.equal(L.goalFor(2), 5); assert.equal(L.goalFor(3), 4); assert.equal(L.goalFor(4), 4); assert.equal(L.goalFor(4, "quick"), 3);
  assert.equal(L.valOf(15), 5); assert.equal(L.sideOf(null, 15), 1); assert.equal(L.sideOf(null, 5), 0);
});

test("甲1 猜：只认号不认派、猜中出局、猜错没事、不能猜 1", () => {
  let s = table(3, [[1, 4], [16], [3]], [2, 2, 5]);
  assert.throws(() => L.play(s, { c: 1, target: "a", guess: 1 }), /2 到 8/);
  L.play(s, { c: 1, target: "a", guess: 6 });
  assert.ok(s.players[1].out); assert.deepEqual(s.players[1].discards, [16]);
  s = table(3, [[1, 4], [6], [3]], [2, 2, 5]);
  L.play(s, { c: 1, target: "a", guess: 5 });
  assert.ok(!s.players[1].out); assert.equal(s.turn, 1);
});

test("甲2 偷看：只有打的人看得到，记录里没有那张牌", () => {
  const s = table(3, [[2, 4], [8], [3]], [1, 1, 5]);
  L.play(s, { c: 2, target: "a" });
  assert.match(s.seen.user.join(""), /阿甲 手里是 外朝 8 号/);
  assert.ok(!(s.seen.a || []).length && !(s.seen.b || []).length);
  assert.ok(s.log.every(x => x.text.indexOf("8 号") < 0), "公开记录漏了偷看到的牌");
  assert.equal(L.known(s, "user").a, 8);
});

test("甲3 比牌：比号，小的出局，一样大都没事；两个人互相看到", () => {
  let s = table(3, [[3, 7], [5], [1]], [1, 1, 2]);
  L.play(s, { c: 3, target: "a" });
  assert.ok(s.players[1].out); assert.ok(!s.players[0].out);
  s = table(3, [[3, 2], [5], [1]], [1, 1, 4]);
  L.play(s, { c: 3, target: "a" });
  assert.ok(s.players[0].out);
  s = table(3, [[3, 15], [5], [1]], [1, 1, 4]);
  L.play(s, { c: 3, target: "a" });
  assert.ok(!s.players[0].out && !s.players[1].out, "两派同号一样大");
  assert.match(s.seen.a.join(""), /TA 是 内廷 5 号/);
});

test("甲4 护身：护到自己下一回合；被护着的人指不到，没人能指时白打", () => {
  const s = table(2, [[4, 1], [1]], [6, 2, 1, 5]);
  L.play(s, { c: 4 });
  assert.ok(s.players[0].shield);
  const opts = L.legalPlays(s, 1), o1 = opts.find(x => x.c === 1);
  assert.deepEqual(o1.targets, []); assert.ok(!o1.needTarget);
  assert.deepEqual(opts.find(x => x.c === 5).targets, ["a"], "5 号还能指自己");
  L.play(s, { c: 1 });
  assert.match(s.log[s.log.length - 1].text, /没人能指，白打/);
  assert.ok(!s.players[0].shield, "回到我这一回合，护身就没了");
});

test("甲5 重摸：弃牌不发动、重摸；弃掉甲8 出局；弃掉乙8：别人逼的出局、自己弃的没事；牌堆空了摸扣着的那张", () => {
  let s = table(3, [[5, 1], [13], [8]], [2, 6, 4]);
  L.play(s, { c: 5, target: "a" });
  assert.deepEqual(s.players[1].discards, [13]); assert.equal(s.players[1].hand.length, 2, "重摸了一张，轮到 TA 又摸一张");
  assert.ok(!(s.seen.a || []).length, "弃掉的牌不发动");
  s = table(3, [[5, 1], [3], [8]], [2, 6, 4]);
  L.play(s, { c: 5, target: "b" });
  assert.ok(s.players[2].out);
  s = table(3, [[5, 1], [18], [3]], [2, 6, 4]);
  L.play(s, { c: 5, target: "a" });
  assert.ok(s.players[1].out, "收信人被别人逼着弃掉");
  s = table(3, [[5, 18], [3], [2]], [2, 6, 4]);
  L.play(s, { c: 5, target: "user" });
  assert.ok(!s.players[0].out, "自己弃掉收信人没事"); assert.deepEqual(s.players[0].hand, [4]);
  s = table(3, [[5, 1], [3], [7]], []);
  s.burned = 2;
  L.play(s, { c: 5, target: "a" });
  assert.deepEqual(s.players[1].hand, [2]); assert.equal(s.burned, null);
});

test("甲6 换牌：换手牌，两边都知道对方现在拿着什么", () => {
  const s = table(3, [[6, 1], [8], [3]], [2, 2, 4]);
  L.play(s, { c: 6, target: "a" });
  assert.deepEqual(s.players[0].hand, [8]); assert.deepEqual(s.players[1].hand.slice(0, 1), [1]);
  assert.equal(L.known(s, "user").a, 1); assert.equal(L.known(s, "a").user, 8);
});

test("甲7 避让：跟哪派的 5／6 在一起都只能打 7；乙7 不受这条管；甲8 打出去就出局，乙8 打出去没事", () => {
  [6, 5, 15, 16].forEach(x => {
    const s = table(3, [[7, x], [1], [2]], [3, 3, 4]);
    assert.deepEqual(L.legalPlays(s, 0).map(o => o.c), [7]);
  });
  let s = table(3, [[7, 6], [1], [2]], [3, 3, 4]);
  assert.throws(() => L.play(s, { c: 6, target: "a" }), /先打 7 号/);
  s = table(3, [[17, 16], [1], [2]], [3, 3, 4]);
  assert.equal(L.legalPlays(s, 0).length, 2);
  s = table(3, [[8, 2], [1], [2]], [3, 3, 4]);
  L.play(s, { c: 8 });
  assert.ok(s.players[0].out);
  s = table(3, [[18, 2], [1], [2]], [3, 3, 4]);
  L.play(s, { c: 18 });
  assert.ok(!s.players[0].out); assert.equal(s.turn, 1);
});

test("乙1 伏笔：只有一个人打过、还在桌上就多一封；两个人都打过就谁都不加；打过的人出局了也不加", () => {
  let s = table(3, [[11, 5], [2], [3]], []);
  L.play(s, { c: 11 });   // 牌摸完，我手里 5 最大
  assert.deepEqual(s.roundWinners, ["user"]); assert.equal(s.players[0].tokens, 2); assert.equal(s.bonus, "user");
  s = table(3, [[11, 2], [6], [3]], []);
  L.play(s, { c: 11 });
  assert.deepEqual(s.roundWinners, ["a"]); assert.equal(s.players[0].tokens, 1, "伏笔跟赢家不是同一个人也能拿"); assert.equal(s.players[1].tokens, 1);
  s = table(3, [[11, 2], [6], [3]], []);
  s.players[1].plants = 1;
  L.play(s, { c: 11 });
  assert.equal(s.players[0].tokens, 0); assert.equal(s.bonus, null);
  s = table(2, [[11, 2], [6]], [4, 4]);
  s.players[0].plants = 0;
  L.play(s, { c: 11 });
  s.players[1].hand = [1, 3];
  L.play(s, { c: 1, target: "user", guess: 2 });
  assert.ok(s.players[0].out); assert.equal(s.players[0].tokens, 0);
});

test("乙2 听墙根：看最上面两张、她自己挑哪张在上；AI 那头照 pick 当场排好；只剩一张就只是看", () => {
  let s = table(3, [[12, 5], [2], [3]], [1, 6, 4]);
  L.play(s, { c: 12, ask: true });
  assert.deepEqual(s.pending, { kind: "order", by: "user", cards: [4, 6] });
  assert.equal(s.turn, 0); assert.deepEqual(L.legalPlays(s, 0), []);
  L.resolve(s, 6);
  assert.equal(s.pending, null); assert.equal(s.turn, 1);
  assert.deepEqual(s.players[1].hand, [2, 6], "下家摸到放在最上面的那张");
  assert.match(s.seen.user.join(""), /最上面放 外朝 6 号/);
  assert.ok(!(s.seen.a || []).length);
  s = table(3, [[12, 5], [2], [3]], [1, 6, 4]);
  L.play(s, { c: 12, pick: "小" });
  assert.equal(s.pending, null); assert.deepEqual(s.players[1].hand, [2, 4]);
  s = table(3, [[12, 5], [2], [3]], [7]);
  L.play(s, { c: 12, ask: true });
  assert.equal(s.pending, null); assert.match(s.seen.user.join(""), /最上面是 外朝 7 号/);
});

test("乙3 试探：两个人私下互相看到，谁也不出局，第三个人不知道", () => {
  const s = table(3, [[13, 2], [8], [3]], [1, 1, 4]);
  L.play(s, { c: 13, target: "a" });
  assert.ok(s.players.every(p => !p.out));
  assert.equal(L.known(s, "user").a, 8); assert.equal(L.known(s, "a").user, 2);
  assert.deepEqual(L.known(s, "b"), {});
  assert.ok(s.log.every(x => x.text.indexOf("8 号") < 0));
});

test("乙4 闭门：护身、多摸一张，两张里留一张、另一张压到最底下；牌堆空了只护身", () => {
  let s = table(3, [[14, 2], [8], [3]], [1, 6, 5]);
  L.play(s, { c: 14, ask: true });
  assert.ok(s.players[0].shield);
  assert.deepEqual(s.pending.kind, "keep"); assert.deepEqual(s.players[0].hand.slice().sort(), [2, 5]);
  assert.throws(() => L.resolve(s, 8));
  L.resolve(s, 5);
  assert.deepEqual(s.players[0].hand, [5]); assert.equal(s.deck[0], 2, "另一张压在最底下");
  assert.equal(s.turn, 1); assert.ok(s.players[0].shield);
  assert.deepEqual(L.legalPlays(s, 1).find(o => o.c === 8) ? [] : [], []);
  s = table(3, [[14, 2], [8], [3]], [1, 6, 5]);
  L.play(s, { c: 14, pick: "小" });
  assert.deepEqual(s.players[0].hand, [2]); assert.equal(s.deck[0], 5);
  s = table(2, [[14, 2], [8]], []);
  L.play(s, { c: 14, ask: true });
  assert.equal(s.pending, null); assert.equal(s.status, "roundEnd");
});

test("乙5 赌大小：喊对 TA 出局、喊错自己出局、正好 4 号什么都不发生；不喊不让打", () => {
  let s = table(3, [[15, 2], [6], [3]], [1, 1, 4]);
  assert.throws(() => L.play(s, { c: 15, target: "a" }), /大/);
  L.play(s, { c: 15, target: "a", call: "大" });
  assert.ok(s.players[1].out); assert.ok(!s.players[0].out);
  s = table(3, [[15, 2], [3], [3]], [1, 1, 4]);
  L.play(s, { c: 15, target: "a", call: "大" });
  assert.ok(s.players[0].out); assert.ok(!s.players[1].out);
  s = table(3, [[15, 2], [2], [3]], [1, 1, 4]);
  L.play(s, { c: 15, target: "a", call: "小" });
  assert.ok(s.players[1].out);
  [4, 14].forEach(x => {
    const t = table(3, [[15, 2], [x], [3]], [1, 1, 4]);
    L.play(t, { c: 15, target: "a", call: "大" });
    assert.ok(t.players.every(p => !p.out)); assert.match(t.log.map(l => l.text).join(""), /正好是 4 号/);
  });
});

test("乙6 传阅：还在桌上的同时递给下家，跳过出局的；谁记着什么跟着换", () => {
  const s = table(4, [[16, 2], [3], [5], [8]], [1, 1, 4]);
  s.players[2].out = true; s.players[2].hand = [];
  s.seen._k = { b: { user: 2 }, a: { c: 8 } };
  L.play(s, { c: 16 });
  assert.deepEqual(s.players[0].hand, [8]); assert.deepEqual(s.players[1].hand.slice(0, 1), [2]); assert.deepEqual(s.players[3].hand, [3]);
  assert.equal(L.known(s, "user").a, 2); assert.equal(L.known(s, "a").c, 3); assert.equal(L.known(s, "c").user, 8);
  assert.equal(L.known(s, "b").user, undefined, "旧的那条作废");
  assert.match(s.seen.user.join(""), /阿丙 递给你 外朝 8 号/);
  const tot = s.players.reduce((a, p) => a + p.hand.length + p.discards.length, 0);
  assert.equal(tot, 5);
});

test("乙7 揭发：TA 当众亮牌，公开记录写明、全桌都记着", () => {
  const s = table(3, [[17, 2], [8], [3]], [1, 1, 4]);
  L.play(s, { c: 17, target: "a" });
  assert.match(s.log.map(l => l.text).join(""), /阿甲 当众亮牌：是 外朝 8 号/);
  assert.equal(L.known(s, "user").a, 8); assert.equal(L.known(s, "b").a, 8);
});

test("牌摸完照赢法算：大者为尊比号，一样大比弃牌点数和，还一样就一起拿", () => {
  let s = table(3, [[4, 6], [15], [2]], []);
  L.play(s, { c: 4 });
  assert.equal(s.status, "roundEnd"); assert.deepEqual(s.roundWinners, ["user"]);
  assert.equal(s.players[0].tokens, 1);
  s = table(2, [[1, 5], [15]], []);
  s.players[1].discards = [3];
  L.play(s, { c: 1, target: "a", guess: 7 });
  assert.deepEqual(s.roundWinners, ["a"], "一样大，阿甲打出过的更多");
  s = table(2, [[1, 5], [5]], []);
  s.players[0].discards = [2]; s.players[1].discards = [3];
  L.play(s, { c: 1, target: "a", guess: 7 });
  assert.deepEqual(s.roundWinners.sort(), ["a", "user"]);
});
test("赢法照着算：藏拙小的拿；某派得势看打出过的那派张数", () => {
  const mk = (ag, hands, dis) => { const s = table(2, hands, []); s.agenda = ag; s.players.forEach((p, i) => { p.discards = dis[i].slice(); }); return s; };
  let s = mk("low", [[2, 7], [4]], [[], []]);
  L.play(s, { c: 2, target: "a" });
  assert.deepEqual(s.roundWinners, ["a"]);
  s = mk("side1", [[4, 8], [2]], [[], [15, 16]]);
  L.play(s, { c: 4 });
  assert.deepEqual(s.roundWinners, ["a"], "阿甲打出过两张内廷，她一张没有");
  s = mk("side0", [[4, 8], [2]], [[], [15, 16]]);
  L.play(s, { c: 4 });
  assert.deepEqual(s.roundWinners, ["user"], "外朝得势：她打出过一张外朝");
  s = mk("side0", [[4, 8], [2]], [[], [5]]);
  L.play(s, { c: 4 });
  assert.deepEqual(s.roundWinners, ["user"], "张数一样看手里谁大");
  assert.strictEqual(L.agendaOf(s).zh, "外朝得势");
  assert.match(L.rulesText(mk("low", [[1, 2], [3]], [[], []])), /这一局的赢法「藏拙」/);
  const st = L.newMatch(P(2), {});
  assert.ok(L.AGENDAS.some(a => a.key === st.agenda));
});

test("只剩一个人拿信；攒够就终局；下一轮从赢家开始", () => {
  const s = table(2, [[1, 4], [6]], [2, 2, 3]);
  s.goal = 2; s.players[0].tokens = 1;
  L.play(s, { c: 1, target: "a", guess: 6 });
  assert.equal(s.status, "matchEnd"); assert.deepEqual(s.matchWinners, ["user"]);
  const t = table(3, [[1, 4], [6], [8]], [2, 2, 3]);
  t.players[2].out = true;
  L.play(t, { c: 1, target: "a", guess: 6 });
  assert.equal(t.status, "roundEnd"); assert.equal(t.starter, 0);
  L.nextRound(t); assert.equal(t.round, 2); assert.equal(t.turn, 0); assert.ok(t.players.every(p => !p.out));
});

test("手机替人出：不主动打甲8、收信人留着；知道谁的牌就猜／押；乱打 500 局跑得完、不卡、牌数守恒", () => {
  assert.notEqual(L.botMove(table(3, [[8, 3], [1], [2]], [4, 4]), 0).c, 8);
  assert.notEqual(L.botMove(table(3, [[18, 3], [1], [2]], [4, 4]), 0).c, 18);
  const k = table(3, [[1, 4], [16], [2]], [4, 4]);
  k.seen = { _k: { user: { a: 16 } } };
  assert.deepEqual(L.botMove(k, 0), { c: 1, target: "a", guess: 6 });
  const b = table(3, [[15, 4], [12], [2]], [4, 4]);
  b.seen = { _k: { user: { a: 12 } } };
  assert.deepEqual(L.botMove(b, 0), { c: 15, target: "a", call: "小" });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const seenPowers = new Set();
  for (let i = 0; i < 500; i++) {
    const m = L.newMatch(P(2 + (i % 3)), { goalMode: i % 2 ? "quick" : "std", rnd });
    let n = 0;
    while (m.status !== "matchEnd") {
      assert.ok(n++ < 3000, "卡住了");
      if (m.status === "roundEnd") { L.nextRound(m, rnd); continue; }
      const mv = L.botMove(m, m.turn, rnd);
      assert.ok(mv, "轮到的人没牌可打");
      if (i % 5 === 0) mv.ask = true;
      L.play(m, mv); seenPowers.add(L.ROLE[mv.c].power);
      if (m.pending) L.resolve(m, L.pickFor(m, rnd() < 0.5 ? "大" : "小"));
      const total = m.players.reduce((a, p) => a + p.hand.length + p.discards.length, 0) + m.deck.length + (m.burned != null ? 1 : 0) + m.faceUp.length;
      assert.equal(total, 24);
      if (m.status === "playing") m.players.forEach((p, j) => { if (!p.out) assert.equal(p.hand.length, j === m.turn ? 2 : 1); });
    }
  }
  assert.ok(seenPowers.size >= 14, "乱打把大多数牌都打到了：" + [...seenPowers]);
});

test("模型回的那一手：认编号、认名字、认「自己」；押大小、pick；不合法的给 null", () => {
  const s = table(3, [[1, 5], [6], [3]], [2, 2]);
  assert.deepEqual(L.parseMove(s, 0, { card: 1, target: "阿甲", guess: 6 }), { c: 1, target: "a", guess: 6 });
  assert.deepEqual(L.parseMove(s, 0, { card: 5, target: "自己" }), { c: 5, target: "user" });
  assert.deepEqual(L.parseMove(s, 0, { card: "宰相", target: "自己" }), { c: 5, target: "user" });
  assert.equal(L.parseMove(s, 0, { card: 1, target: "阿甲", guess: 1 }), null);
  assert.equal(L.parseMove(s, 0, { card: 8 }), null);
  assert.equal(L.parseMove(s, 0, { card: 1, target: "不在桌上的人", guess: 3 }), null);
  const b = table(3, [[15, 14], [6], [3]], [2, 2]);
  assert.deepEqual(L.parseMove(b, 0, { card: 15, target: "阿乙", call: "小" }), { c: 15, target: "b", call: "小" });
  assert.equal(L.parseMove(b, 0, { card: 15, target: "阿乙" }), null);
  assert.deepEqual(L.parseMove(b, 0, { card: 14, pick: "小" }), { c: 14, target: null, pick: "小" });
});

test("暗牌不进别人的提示词：只有这一座自己的手牌和自己看到的", () => {
  const s = table(3, [[2, 3], [8], [16]], [1, 4, 14]);
  L.play(s, { c: 2, target: "a" });             // 我偷看到阿甲是 8
  const p = L.turnPrompt({ state: s, idx: 1, uName: "她", who: "" });
  assert.match(p, /你手里现在两张：外朝 8 号「皇帝」、内廷 4 号「太医」/);
  const mine = p.slice(p.indexOf("【只有你知道的】"), p.indexOf("【最近桌上的事】"));
  assert.doesNotMatch(mine, /外朝 3 号|内廷 6 号/);
  assert.doesNotMatch(p, /手里是 内廷 6 号|手里是 外朝 3 号/);
  assert.doesNotMatch(p, /偷看到/, "我偷看到的那句不能进阿甲的提示词");
  ["card", "target", "guess", "call", "pick", "say"].forEach(k => assert.ok(p.indexOf('"' + k + '"') >= 0, k));
  s.turn = 0; s.players[0].hand.push(1);
  assert.match(L.turnPrompt({ state: s, idx: 0, uName: "她", who: "" }), /阿甲 手里是 外朝 8 号/);
  const c = L.unseen(s, 1); assert.equal(c[8], 0); assert.equal(c[16], 1);
  // 闭门压到底下那张、听墙根排的顺序也只在那一座
  const t = table(3, [[14, 2], [8], [3]], [1, 6, 5]);
  L.play(t, { c: 14, pick: "大" });
  const pa = L.turnPrompt({ state: t, idx: 1, uName: "她", who: "" });
  assert.doesNotMatch(pa, /压到了牌堆最底下/); assert.doesNotMatch(pa, /留下 /);
});

test("换主题：只换名字；照 TA 的世界那一枪要两派叫法和十六个名字，起不全就作废", () => {
  assert.equal(L.newMatch(P(2), { theme: "office" }).roster[15].name, L.THEMES.office.cards[15][0]);
  assert.equal(L.cardName(L.newMatch(P(2), { theme: "school" }), 12), L.THEMES.school.cards[9][0]);
  ["palace", "office", "school"].forEach(k => { assert.equal(L.THEMES[k].cards.length, 16); assert.equal(new Set(L.themeRoster(k).map(x => x.name)).size, 16); assert.equal(L.themeFactions(k).length, 2); });
  const all = [0, 1].flatMap(side => [1, 2, 3, 4, 5, 6, 7, 8].map(v => ({ side, v, name: "人" + side + v, flavor: "来历" + side + v })));
  const ok = L.parseRoster({ factions: ["明", "暗"], cards: all });
  assert.equal(ok[0].name, "人01"); assert.equal(ok[15].flavor, "来历18"); assert.equal(ok[9].side, 1); assert.deepEqual(ok.factions, ["明", "暗"]);
  assert.equal(L.parseRoster({ cards: [{ side: 0, v: 1, name: "甲" }] }), null);
  assert.equal(L.parseRoster({ cards: all.map(x => Object.assign({}, x, { name: "同名" })) }), null);
  assert.equal(L.parseRoster({ cards: all.slice(0, 8) }), null, "只起了一派不算");
  const tp = L.themePrompt({ world: "某个世界" });
  assert.match(tp, /某个世界/); assert.match(tp, /"cards"/); assert.match(tp, /"factions"/); assert.match(tp, /十六/);
  L.ROLES.forEach(r => assert.ok(tp.indexOf(r.rule) >= 0, "数值和效果要原样告诉模型"));
  const rt = L.rulesText(L.newMatch(P(2), { theme: "palace" }));
  L.ROLES.forEach(r => assert.ok(rt.indexOf(r.rule) >= 0 && rt.indexOf("×" + r.n) >= 0));
  assert.match(rt, /「外朝」这一派/); assert.match(rt, /「内廷」这一派/);
});

test("挂进小游戏柜：目录、分派、懒加载、开局选项、盒面、桌面、攻略", () => {
  assert.match(list, /key: "loveletter", emoji: "💌", zh: "情书"[^}]*min: 2, max: 4/);
  assert.match(g, /if \(session\.game\.key === "loveletter" && window\.LoveLetterCore && window\.LoveLetterGame\) return h\(window\.LoveLetterGame, engineProps\);/);
  assert.match(idx, /data-lazy="games" data-src="js\/loveletter-core\.js\?v=/);
  assert.match(idx, /data-lazy="games" data-src="js\/loveletter\.js\?v=/);
  assert.match(g, /const extraSpecs = \(\(props\.extraOpts && props\.extraOpts\(game\)\) \|\| \[\]\)\.concat\(GAME_SETUP_OPTS\[game\.key\] \|\| \[\]\);/);
  assert.match(g, /key: "llTheme"[^\n]*key: "world"/);
  assert.match(g, /loveletter: \{ talk: useCardTableTalk, publicLog: cardPublicLog, route: routeSeatCall, players: unoPlayers,/);
  assert.match(man, /\*\*情书：\*\* 2~4 人[^\\]*伏笔[^\\]*赌大小[^\\]*赢法[^\\]*只有你知道的[^\\]*TA的世界/);
});

test("牌桌：一回合一次调用、发出形状对、说的话走翻译、存档", () => {
  const comp = ui.slice(ui.indexOf("function LoveLetterGame("), ui.indexOf("root.LoveLetterGame ="));
  assert.ok(comp.length > 1000);
  assert.equal((comp.match(/X\.route\(/g) || []).length, 1, "AI 那一座只有一处调用");
  assert.match(comp, /C\.turnPrompt\(\{ state: state, idx: state\.turn,/);
  assert.match(comp, /\[\{ role: "user", content: "轮到你出牌。" \}\]/);
  assert.match(comp, /S\.call\(api, C\.themePrompt\(/);
  assert.doesNotMatch(comp, /maxTokens/);
  // 角色说的话单独进 chat 行（CardLog 那头过 saidOf → TransText）；模型起的牌名和来历走 transShow
  assert.match(comp, /n\.log\.push\(\{ kind: "chat", player: p\.key,/);
  assert.match(ui, /TS\(C\.cardName\(st, v\)\)/);
  assert.match(comp, /C\.resolve\(n, pend\)/, "她的听墙根／闭门在底栏挑");
  assert.match(comp, /ask: true/, "她打的那一手停下来等她挑");
  // 规则那一折（两派十六种人）搬成单机、联机共用的 LLRules：来历照样走翻译，牌桌照样摆它
  assert.match(ui.slice(ui.indexOf("function LLRules("), ui.indexOf("function LoveLetterGame(")), /TS\(fl\)/);
  assert.match(comp, /h\(LLRules, \{ t: t, state: state, unseen: unseen \}\)/);
  assert.match(comp, /X\.save\("loveletter", \{ config: cfg, state: state,/);
  assert.match(comp, /X\.clear\("loveletter"\)/);
  assert.doesNotMatch(ui, /gradient/, "平的颜色，不渐变");
  assert.doesNotMatch(ui, /fontSize: \d/, "字号一律跟着 --app-fs");
});

test("新挂点都是写死的字面量，并且登记在小游戏页", () => {
  const wk = [...ui.matchAll(/"data-wk": "([a-z]+)"/g)].map(m => m[1]).concat([...ui.matchAll(/(?:mainBtn|chipBtn)\("([a-z]+)"/g)].map(m => m[1])).filter(k => k.indexOf("ll") === 0);
  assert.ok(new Set(wk).size >= 15);
  const games = ts.slice(ts.indexOf('zh:"小游戏"'), ts.indexOf('zh:"小游戏"') + 80000);
  new Set(wk).forEach(k => assert.ok(games.indexOf('["' + k + '"') >= 0, k + " 没登记"));
});
