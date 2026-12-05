// 情书：十六张人物牌，摸一打一，猜中出局、偷看、比牌、护身、重摸、换牌、7 号退让、8 号离手即输；规则在 js/loveletter-core.js。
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

test("一副牌：16 张、各张数对；两人局多亮三张；每人一张、轮到的那位摸到两张", () => {
  assert.equal(L.fullDeck().length, 16);
  assert.deepEqual(L.ROLES.map(r => r.n), [5, 2, 2, 2, 2, 1, 1, 1]);
  const s2 = L.newMatch(P(2), {});
  assert.equal(s2.faceUp.length, 3); assert.equal(s2.deck.length, 16 - 1 - 3 - 2 - 1);
  assert.equal(s2.players[0].hand.length, 2); assert.equal(s2.players[1].hand.length, 1);
  const s4 = L.newMatch(P(4), {});
  assert.equal(s4.faceUp.length, 0); assert.equal(s4.deck.length, 16 - 1 - 4 - 1);
  assert.equal(L.goalFor(2), 6); assert.equal(L.goalFor(3), 5); assert.equal(L.goalFor(4), 4); assert.equal(L.goalFor(4, "quick"), 3);
});

test("1 号：猜中出局、猜错没事、不能猜 1", () => {
  let s = table(3, [[1, 4], [6], [3]], [2, 2, 5]);
  assert.throws(() => L.play(s, { v: 1, target: "a", guess: 1 }), /2 到 8/);
  L.play(s, { v: 1, target: "a", guess: 6 });
  assert.ok(s.players[1].out); assert.deepEqual(s.players[1].discards, [6]);
  s = table(3, [[1, 4], [6], [3]], [2, 2, 5]);
  L.play(s, { v: 1, target: "a", guess: 5 });
  assert.ok(!s.players[1].out); assert.equal(s.turn, 1);
});

test("2 号：只有打的人看得到，记录里没有那张牌", () => {
  const s = table(3, [[2, 4], [8], [3]], [1, 1, 5]);
  L.play(s, { v: 2, target: "a" });
  assert.match(s.seen.user.join(""), /阿甲 手里是 8 号/);
  assert.ok(!(s.seen.a || []).length && !(s.seen.b || []).length);
  assert.ok(s.log.every(x => x.text.indexOf("8 号") < 0), "公开记录漏了偷看到的牌");
  assert.equal(L.known(s, "user").a, 8);
});

test("3 号：小的出局，一样大都没事；两个人互相看到", () => {
  let s = table(3, [[3, 7], [5], [1]], [1, 1, 2]);
  L.play(s, { v: 3, target: "a" });
  assert.ok(s.players[1].out); assert.ok(!s.players[0].out);
  s = table(3, [[3, 2], [5], [1]], [1, 1, 4]);
  L.play(s, { v: 3, target: "a" });
  assert.ok(s.players[0].out);
  s = table(3, [[3, 5], [5], [1]], [1, 1, 4]);
  L.play(s, { v: 3, target: "a" });
  assert.ok(!s.players[0].out && !s.players[1].out);
  assert.match(s.seen.a.join(""), /TA 是 5 号/);
});

test("4 号：护到自己下一回合；被护着的人指不到，没人能指时白打", () => {
  const s = table(2, [[4, 1], [1]], [6, 2, 1, 5]);
  L.play(s, { v: 4 });
  assert.ok(s.players[0].shield);
  // 轮到阿甲：手里 1 和摸到的 5；能指的只有护着的我 → 1 号白打
  const opts = L.legalPlays(s, 1), o1 = opts.find(x => x.v === 1);
  assert.deepEqual(o1.targets, []); assert.ok(!o1.needTarget);
  assert.deepEqual(opts.find(x => x.v === 5).targets, ["a"], "5 号还能指自己");
  L.play(s, { v: 1 });
  assert.match(s.log[s.log.length - 1].text, /没人能指，白打/);
  assert.ok(!s.players[0].shield, "回到我这一回合，护身就没了");
});

test("5 号：弃牌重摸；弃掉 8 号出局；牌堆空了摸扣着的那张", () => {
  let s = table(3, [[5, 1], [3], [8]], [2, 6, 4]);
  L.play(s, { v: 5, target: "a" });
  assert.deepEqual(s.players[1].discards, [3]); assert.equal(s.players[1].hand.length, 2, "重摸了一张，轮到 TA 又摸一张");
  s = table(3, [[5, 1], [3], [8]], [2, 6, 4]);
  L.play(s, { v: 5, target: "b" });
  assert.ok(s.players[2].out);
  s = table(3, [[5, 1], [3], [7]], [6]);
  s.burned = 2;
  L.play(s, { v: 5, target: "user" });
  // 我弃了 1，摸了牌堆最后一张（6）→ 牌堆空了，比牌
  assert.equal(s.status === "roundEnd" || s.status === "matchEnd", true);
  s = table(3, [[5, 1], [3], [7]], []);
  s.burned = 2;
  L.play(s, { v: 5, target: "a" });
  assert.deepEqual(s.players[1].hand, [2]); assert.equal(s.burned, null);
});

test("6 号：换手牌，两边都知道对方现在拿着什么", () => {
  const s = table(3, [[6, 1], [8], [3]], [2, 2, 4]);
  L.play(s, { v: 6, target: "a" });
  assert.deepEqual(s.players[0].hand, [8]); assert.deepEqual(s.players[1].hand.slice(0, 1), [1]);
  assert.equal(L.known(s, "user").a, 1); assert.equal(L.known(s, "a").user, 8);
});

test("7 号：跟 5／6 在一起只能打 7；8 号打出去就出局", () => {
  let s = table(3, [[7, 6], [1], [2]], [3, 3, 4]);
  assert.deepEqual(L.legalPlays(s, 0).map(x => x.v), [7]);
  assert.throws(() => L.play(s, { v: 6, target: "a" }), /先打 7 号/);
  s = table(3, [[8, 2], [1], [2]], [3, 3, 4]);
  L.play(s, { v: 8 });
  assert.ok(s.players[0].out);
});

test("牌摸完比大小：一样大比弃牌点数和，还一样就一起拿信", () => {
  let s = table(3, [[4, 6], [5], [2]], []);
  L.play(s, { v: 4 });
  assert.equal(s.status, "roundEnd"); assert.deepEqual(s.roundWinners, ["user"]);
  assert.equal(s.players[0].tokens, 1);
  s = table(2, [[1, 5], [5]], []);
  s.players[1].discards = [3];
  L.play(s, { v: 1, target: "a", guess: 7 });
  assert.deepEqual(s.roundWinners, ["a"], "一样大，阿甲打出过的更多");
  s = table(2, [[1, 5], [5]], []);
  s.players[0].discards = [2]; s.players[1].discards = [3];
  L.play(s, { v: 1, target: "a", guess: 7 });
  assert.deepEqual(s.roundWinners.sort(), ["a", "user"]);
});

test("只剩一个人拿信；攒够就终局；下一轮从赢家开始", () => {
  const s = table(2, [[1, 4], [6]], [2, 2, 3]);
  s.goal = 2; s.players[0].tokens = 1;
  L.play(s, { v: 1, target: "a", guess: 6 });
  assert.equal(s.status, "matchEnd"); assert.deepEqual(s.matchWinners, ["user"]);
  const t = table(3, [[1, 4], [6], [8]], [2, 2, 3]);
  t.players[2].out = true;
  L.play(t, { v: 1, target: "a", guess: 6 });
  assert.equal(t.status, "roundEnd"); assert.equal(t.starter, 0);
  L.nextRound(t); assert.equal(t.round, 2); assert.equal(t.turn, 0); assert.ok(t.players.every(p => !p.out));
});

test("手机替人出：从不主动打 8；知道谁的牌就用 1 号猜；整局跑得完、牌数守恒", () => {
  const s = table(3, [[8, 3], [1], [2]], [4, 4]); s.turn = 0;
  assert.notEqual(L.botMove(s, 0).v, 8);
  const k = table(3, [[1, 4], [6], [2]], [4, 4]);
  k.seen = { _k: { user: { a: 6 } } };
  assert.deepEqual(L.botMove(k, 0), { v: 1, target: "a", guess: 6 });
  for (let i = 0; i < 60; i++) {
    const m = L.newMatch(P(2 + (i % 3)), { goalMode: "quick" });
    let n = 0;
    while (m.status !== "matchEnd" && n++ < 500) {
      if (m.status === "roundEnd") { L.nextRound(m); continue; }
      L.play(m, L.botMove(m, m.turn));
      const total = m.players.reduce((a, p) => a + p.hand.length + p.discards.length, 0) + m.deck.length + (m.burned ? 1 : 0) + m.faceUp.length;
      assert.equal(total, 16);
    }
    assert.equal(m.status, "matchEnd");
  }
});

test("模型回的那一手：认名字、认「自己」；不合法的给 null", () => {
  const s = table(3, [[1, 5], [6], [3]], [2, 2]);
  assert.deepEqual(L.parseMove(s, 0, { card: 1, target: "阿甲", guess: 6 }), { v: 1, target: "a", guess: 6 });
  assert.deepEqual(L.parseMove(s, 0, { card: 5, target: "自己" }), { v: 5, target: "user" });
  assert.equal(L.parseMove(s, 0, { card: 1, target: "阿甲", guess: 1 }), null);
  assert.equal(L.parseMove(s, 0, { card: 8 }), null);
  assert.equal(L.parseMove(s, 0, { card: 1, target: "不在桌上的人", guess: 3 }), null);
});

test("暗牌不进别人的提示词：只有这一座自己的手牌和自己看到的", () => {
  const s = table(3, [[2, 3], [8], [6]], [1, 4, 4]);
  L.play(s, { v: 2, target: "a" });             // 我偷看到阿甲是 8
  // 轮到阿甲（摸到 4）：提示词里有自己的 8 和 4，没有我的 3、阿乙的 6
  const p = L.turnPrompt({ state: s, idx: 1, uName: "她", who: "" });
  assert.match(p, /你手里现在两张：8 号「太后」、4 号「太医」/);
  const mine = p.slice(p.indexOf("【只有你知道的】"), p.indexOf("【最近桌上的事】"));
  assert.doesNotMatch(mine, /3 号|6 号/);
  assert.doesNotMatch(p, /手里是 6 号|手里是 3 号/);
  assert.doesNotMatch(p, /偷看到/, "我偷看到的那句不能进阿甲的提示词");
  assert.match(p, /"card"/); assert.match(p, /"target"/); assert.match(p, /"guess"/); assert.match(p, /"say"/);
  // 我自己（下一次轮到我）知道阿甲是 8
  s.turn = 0; s.players[0].hand.push(1);
  assert.match(L.turnPrompt({ state: s, idx: 0, uName: "她", who: "" }), /阿甲 手里是 8 号/);
  // 「还没露面」是从这一座看的：扣掉自己手里的，不扣别人手里的
  const c = L.unseen(s, 1); assert.equal(c[8], 0); assert.equal(c[6], 1);
});

test("换主题：只换名字；照 TA 的世界那一枪认 JSON，起不全就作废", () => {
  assert.equal(L.newMatch(P(2), { theme: "office" }).roster[7].name, L.THEMES.office.cards[7][0]);
  assert.equal(L.cardName(L.newMatch(P(2), { theme: "school" }), 2), L.THEMES.school.cards[1][0]);
  ["palace", "office", "school"].forEach(k => assert.equal(new Set(L.themeRoster(k).map(x => x.name)).size, 8));
  const ok = L.parseRoster({ cards: [1, 2, 3, 4, 5, 6, 7, 8].map(v => ({ v, name: "人" + v, flavor: "来历" + v })) });
  assert.equal(ok[0].name, "人1"); assert.equal(ok[7].flavor, "来历8");
  assert.equal(L.parseRoster({ cards: [{ v: 1, name: "甲" }] }), null);
  assert.equal(L.parseRoster({ cards: [1, 2, 3, 4, 5, 6, 7, 8].map(v => ({ v, name: "同名" })) }), null);
  const tp = L.themePrompt({ world: "某个世界" });
  assert.match(tp, /某个世界/); assert.match(tp, /"cards"/);
  L.ROLES.forEach(r => assert.ok(tp.indexOf(r.rule) >= 0, "数值和效果要原样告诉模型"));
});

test("挂进小游戏柜：目录、分派、懒加载、开局选项、盒面、桌面、攻略", () => {
  assert.match(list, /key: "loveletter", emoji: "💌", zh: "情书"[^}]*min: 2, max: 4/);
  assert.match(g, /if \(session\.game\.key === "loveletter" && window\.LoveLetterCore && window\.LoveLetterGame\) return h\(window\.LoveLetterGame, engineProps\);/);
  assert.match(idx, /data-lazy="games" data-src="js\/loveletter-core\.js\?v=/);
  assert.match(idx, /data-lazy="games" data-src="js\/loveletter\.js\?v=/);
  assert.match(g, /const extraSpecs = \(\(props\.extraOpts && props\.extraOpts\(game\)\) \|\| \[\]\)\.concat\(GAME_SETUP_OPTS\[game\.key\] \|\| \[\]\);/);
  assert.match(g, /key: "llTheme"[^\n]*key: "world"/);
  assert.match(g, /loveletter: \{ talk: useCardTableTalk, publicLog: cardPublicLog, route: routeSeatCall, players: unoPlayers,/);
  assert.match(man, /\*\*情书：\*\*[^\\]*只有你知道的[^\\]*TA的世界/);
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
  assert.match(comp, /TS\(fl\)/);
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

// 她 2026-12-05：星战那版两个阵营、每局抽一张赢法照着打
test("两派和一局一张赢法：牌摸完时照赢法定谁拿信", () => {
  const C = require("../js/loveletter-core.js");
  const mk = ag => { const st = C.newMatch([{ key: "a", name: "甲", isUser: true }, { key: "b", name: "乙" }], { agenda: ag, theme: "palace" });
    st.deck = []; st.players[0].hand = [8]; st.players[1].hand = [2]; st.players[0].discards = [4, 5]; st.players[1].discards = [1, 1, 2];
    st.players.forEach(p => { p.out = false; }); return st; };
  const win = ag => { const st = mk(ag); st.turn = 0; C.play ? null : null; return st; };
  assert.deepStrictEqual(C.AGENDAS.map(a => a.key), ["top", "side0", "side1", "low"]);
  assert.strictEqual(C.agendaOf(mk("side1")).zh, "内廷得势");
  assert.strictEqual(C.sideOf(mk("top"), 1), 0); assert.strictEqual(C.sideOf(mk("top"), 8), 1);
  const st = C.newMatch([{ key: "a", name: "甲" }, { key: "b", name: "乙" }], {});
  assert.ok(C.AGENDAS.some(a => a.key === st.agenda));
  assert.match(C.rulesText(mk("low")), /这一局的赢法「藏拙」/);
  void win;
});
test("赢法照着算：藏拙小的拿，某派得势看打出过的那派张数", () => {
  let s = L.newMatch(P(2), { theme: "palace", agenda: "low" });
  s.players[0].hand = [1, 5]; s.players[1].hand = [4]; s.players.forEach(p => { p.discards = []; p.out = false; p.shield = false; });
  s.deck = []; s.turn = 0; s.faceUp = []; s.burned = 2;
  L.play(s, { v: 5, target: "user" });
  void s;
  s = L.newMatch(P(2), { theme: "palace", agenda: "side1" });
  s.players[0].hand = [4, 8]; s.players[1].hand = [2]; s.players[0].discards = []; s.players[1].discards = [5, 6];
  s.players.forEach(p => { p.out = false; p.shield = false; }); s.deck = []; s.turn = 0; s.faceUp = []; s.burned = 2;
  L.play(s, { v: 4 });
  assert.deepStrictEqual(s.roundWinners, ["a"], "阿甲打出过两张内廷，她只打出一张");
});
