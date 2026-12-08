// 政变（2026-12-05）：冒认、质疑、拦、再质疑这一拦，全在 js/coup-core.js 本地结算；模型只替 AI 那几座拿主意、说一句。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const C = require("../js/coup-core.js");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

// 照 newGame 写出来的形状摆一桌，手牌指定好
function table(hands, coins) {
  const s = C.newGame(hands.map((_, i) => ({ key: "k" + i, name: ["她", "沈屿白", "陆闻", "阿禾"][i], isUser: i === 0, isNpc: false })), () => 0);
  // 收回发的牌，按指定的重发；牌堆补成每种三张
  const pool = [].concat(...C.ROLE_KEYS.map(r => [r, r, r]));
  s.players.forEach((p, i) => { p.cards = hands[i].map(r => { pool.splice(pool.indexOf(r), 1); return { role: r, up: false }; }); p.coins = coins ? coins[i] : 2; });
  s.deck = pool; s.turn = 0; s.phase = "action"; s.log = [];
  return s;
}
const pass = (s, keys) => keys.forEach(k => C.answer(s, k, { choice: "pass" }));
const P = (s, k) => s.players.find(p => p.key === k);

test("俸禄、借援、征税、截银、政变各自的结算", () => {
  let s = table([["steward", "guard"], ["blade", "consort"], ["envoy", "envoy"]]);
  C.act(s, { act: "income" }); assert.equal(P(s, "k0").coins, 3); assert.equal(s.turn, 1);
  // 借援：没人拦就 +2
  C.act(s, { act: "aid" }); assert.equal(s.phase, "block"); pass(s, C.windowSeats(s)); C.closeWindow(s);
  assert.equal(P(s, "k1").coins, 4); assert.equal(s.turn, 2);
  // 截银：没人质疑、被指的人不拦
  C.act(s, { act: "steal", target: "k1" }); assert.equal(s.phase, "challenge");
  pass(s, C.windowSeats(s)); C.closeWindow(s); assert.equal(s.phase, "block"); assert.deepEqual(C.windowSeats(s), ["k1"]);
  pass(s, ["k1"]); C.closeWindow(s); assert.equal(P(s, "k2").coins, 4); assert.equal(P(s, "k1").coins, 2);
  // 征税
  C.act(s, { act: "tax" }); pass(s, C.windowSeats(s)); C.closeWindow(s); assert.equal(P(s, "k0").coins, 6);
  // 政变：付 7，被指的人折一位（两张时自己挑）
  s = table([["steward", "guard"], ["blade", "consort"], ["envoy", "envoy"]], [7, 2, 2]);
  C.act(s, { act: "coup", target: "k1" }); assert.equal(P(s, "k0").coins, 0);
  assert.equal(s.phase, "lose"); assert.equal(s.loseKey, "k1");
  C.loseCard(s, "k1", "consort"); assert.deepEqual(P(s, "k1").cards.map(c => c.up), [false, true]); assert.equal(s.turn, 1);
});

test("换人：摸两张挑着留，其余回牌堆，牌数不变", () => {
  const s = table([["envoy", "guard"], ["blade", "consort"], ["steward", "steward"]]);
  C.act(s, { act: "swap" }); pass(s, C.windowSeats(s)); C.closeWindow(s);
  assert.equal(s.phase, "exchange"); assert.equal(s.pending.pool.length, 4); assert.equal(s.pending.keep, 2);
  const want = s.pending.pool.slice(2, 4);
  C.exchange(s, "k0", want);
  assert.deepEqual(P(s, "k0").cards.map(c => c.role).sort(), want.slice().sort());
  assert.equal(s.deck.length + s.players.reduce((a, p) => a + p.cards.length, 0), 15);
});

test("满 10 两只能政变；不合规矩的一手直接抛错，模型回的乱话变成合法的一手", () => {
  const s = table([["steward", "guard"], ["blade", "consort"], ["envoy", "envoy"]], [10, 2, 2]);
  assert.deepEqual(C.legalActions(s, "k0").map(a => a.act), ["coup"]);
  assert.throws(() => C.act(s, { act: "tax" }));
  const a = C.sanitizeAction(s, "k0", { act: "征税", say: "收钱" });
  assert.equal(a.act, "coup"); assert.ok(a.target); assert.equal(a.ok, false); assert.equal(a.say, "收钱");
  const s2 = table([["steward", "guard"], ["blade", "consort"], ["envoy", "envoy"]], [1, 2, 2]);
  assert.equal(C.sanitizeAction(s2, "k0", { act: "行刺", target: "沈屿白" }).ok, false, "钱不够不许行刺");
  assert.equal(C.sanitizeAction(s2, "k0", { act: "截银", target: "沈屿白" }).target, "k1", "名字认得出");
  assert.equal(C.sanitizeAction(s2, "k0", "一堆乱码").ok, false);
});

test("质疑冒认：拿不出就折一位、这一手作废；真握着就亮出来洗回去换一张，质疑的人折一位", () => {
  // 她（k0）冒认司库被沈屿白（k1）拆穿
  let s = table([["guard", "envoy"], ["blade", "consort"], ["steward", "steward"]]);
  C.act(s, { act: "tax" });
  C.answer(s, "k1", { choice: "challenge", say: "你哪来的司库" }); C.answer(s, "k2", { choice: "pass" });
  C.closeWindow(s);
  assert.equal(s.phase, "lose"); assert.equal(s.loseKey, "k0");
  C.loseCard(s, "k0", "envoy");
  assert.equal(P(s, "k0").coins, 2, "被拆穿的征税不生效"); assert.equal(s.turn, 1);
  assert.ok(s.log.some(e => e.t === "challenge" && e.say === "你哪来的司库"));
  // 她真握着司库，k2 质疑错了
  s = table([["steward", "envoy"], ["blade", "consort"], ["guard", "guard"]]);
  C.act(s, { act: "tax" });
  pass(s, ["k1"]); C.answer(s, "k2", { choice: "challenge" }); C.closeWindow(s);
  assert.equal(s.phase, "lose"); assert.equal(s.loseKey, "k2");
  const deckBefore = s.deck.length;
  assert.equal(deckBefore, 9, "亮出的那张洗回去、又摸了一张，牌堆数不变");
  assert.ok(P(s, "k0").cards.every(c => !c.up), "她一张都没折");
  C.loseCard(s, "k2", "guard");
  assert.equal(P(s, "k0").coins, 5, "质疑错了，征税照常");
  // 质疑顺序：从出手的人下家起，第一个质疑的算数
  s = table([["steward", "envoy"], ["blade", "consort"], ["guard", "guard"]]);
  C.act(s, { act: "tax" }); C.answer(s, "k1", { choice: "challenge" }); C.answer(s, "k2", { choice: "challenge" }); C.closeWindow(s);
  assert.equal(s.loseKey, "k1");
});

test("拦与质疑这一拦", () => {
  // 借援被冒认的司库拦下，没人质疑 → 不拿钱
  let s = table([["guard", "envoy"], ["blade", "consort"], ["envoy", "guard"]]);
  C.act(s, { act: "aid" }); C.answer(s, "k1", { choice: "pass" }); C.answer(s, "k2", { choice: "block", role: "steward", say: "国库不借" }); C.closeWindow(s);
  assert.equal(s.phase, "blockChallenge"); assert.deepEqual(C.windowSeats(s).sort(), ["k0", "k1"]);
  pass(s, ["k0", "k1"]); C.closeWindow(s);
  assert.equal(P(s, "k0").coins, 2); assert.equal(s.turn, 1);
  // 同样一拦被她质疑 → k2 拿不出司库，折一位，借援照拿
  s = table([["guard", "envoy"], ["blade", "consort"], ["envoy", "guard"]]);
  C.act(s, { act: "aid" }); C.answer(s, "k1", { choice: "pass" }); C.answer(s, "k2", { choice: "block", role: "steward" }); C.closeWindow(s);
  C.answer(s, "k0", { choice: "challenge" }); C.answer(s, "k1", { choice: "pass" }); C.closeWindow(s);
  assert.equal(s.loseKey, "k2"); C.loseCard(s, "k2", "envoy");
  assert.equal(P(s, "k0").coins, 4);
  // 真握着校尉拦截银，被质疑 → 质疑的人折一位，截银被拦下
  s = table([["guard", "envoy"], ["guard", "consort"], ["steward", "blade"]]);
  C.act(s, { act: "steal", target: "k1" }); pass(s, ["k1", "k2"]); C.closeWindow(s);
  C.answer(s, "k1", { choice: "block", role: "guard" }); C.closeWindow(s);
  C.answer(s, "k0", { choice: "challenge" }); pass(s, ["k2"]); C.closeWindow(s);
  assert.equal(s.loseKey, "k0"); C.loseCard(s, "k0", "envoy");
  assert.equal(P(s, "k1").coins, 2); assert.equal(P(s, "k0").coins, 2); assert.equal(s.turn, 1);
  // 拦的口子只认能拦这一手的身份：截银拿贵妃拦 → 当不吭声
  s = table([["guard", "envoy"], ["guard", "consort"], ["steward", "blade"]]);
  C.act(s, { act: "steal", target: "k1" }); pass(s, ["k1", "k2"]); C.closeWindow(s);
  assert.equal(C.answer(s, "k1", { choice: "block", role: "consort" }).choice, "pass");
  assert.equal(C.answer(s, "k2", { choice: "block", role: "guard" }), null, "没被指的人在截银的拦口子里没有份");
});

test("行刺：付 3 两；被指的人拦得下；质疑错了又拦不住会一手折两位", () => {
  // 正常行刺，被指的人不拦 → 折一位
  let s = table([["blade", "envoy"], ["guard", "steward"], ["consort", "envoy"]], [3, 2, 2]);
  C.act(s, { act: "kill", target: "k1" }); assert.equal(P(s, "k0").coins, 0);
  pass(s, ["k1", "k2"]); C.closeWindow(s); pass(s, ["k1"]); C.closeWindow(s);
  assert.equal(s.loseKey, "k1");
  // 贵妃拦下：没人质疑 → 一位不折，3 两也不退
  s = table([["blade", "envoy"], ["consort", "steward"], ["guard", "envoy"]], [3, 2, 2]);
  C.act(s, { act: "kill", target: "k1" }); pass(s, ["k1", "k2"]); C.closeWindow(s);
  C.answer(s, "k1", { choice: "block", role: "consort" }); C.closeWindow(s); pass(s, ["k0", "k2"]); C.closeWindow(s);
  assert.ok(P(s, "k1").cards.every(c => !c.up)); assert.equal(P(s, "k0").coins, 0); assert.equal(s.turn, 1);
  // 双折①：被指的人质疑死士，质疑错了折一位；还活着，再不拦 → 再折一位，出局
  s = table([["blade", "envoy"], ["guard", "steward"], ["consort", "envoy"]], [3, 2, 2]);
  C.act(s, { act: "kill", target: "k1" }); C.answer(s, "k1", { choice: "challenge" }); pass(s, ["k2"]); C.closeWindow(s);
  assert.equal(s.loseKey, "k1"); C.loseCard(s, "k1", "guard");
  assert.equal(s.phase, "block"); assert.deepEqual(C.windowSeats(s), ["k1"]);
  pass(s, ["k1"]); C.closeWindow(s);
  assert.ok(!C.alive(P(s, "k1")), "一手折两位，出局");
  // 双折②：被指的人冒认贵妃，被拆穿 → 拆穿折一位，行刺照样落下再折一位
  s = table([["blade", "envoy"], ["guard", "steward"], ["consort", "envoy"]], [3, 2, 2]);
  C.act(s, { act: "kill", target: "k1" }); pass(s, ["k1", "k2"]); C.closeWindow(s);
  C.answer(s, "k1", { choice: "block", role: "consort" }); C.closeWindow(s);
  C.answer(s, "k2", { choice: "challenge" }); pass(s, ["k0"]); C.closeWindow(s);
  assert.equal(s.loseKey, "k1"); C.loseCard(s, "k1", "guard");
  assert.ok(!C.alive(P(s, "k1")));
  assert.deepEqual(s.out, ["k1"]);
});

test("出局与终局：只剩一个握着亲信的人就赢", () => {
  const s = table([["blade", "envoy"], ["guard", "steward"]], [7, 2]);
  P(s, "k1").cards[0].up = true;
  C.act(s, { act: "coup", target: "k1" });
  assert.equal(s.status, "done"); assert.equal(s.winner, "k0");
  assert.match(C.recap(s, "她"), /她 握着最后的亲信赢了/);
  assert.equal(C.needs(s).kind, "done");
});

test("一整局本地牌手打得完，牌数、银子一直对", () => {
  for (let g = 0; g < 200; g++) {
    const n = 3 + g % 4;
    const s = C.newGame(Array.from({ length: n }, (_, i) => ({ key: "k" + i, name: "P" + i, isUser: i === 0 })));
    let guard = 0;
    while (s.status !== "done") {
      assert.ok(++guard < 4000, "卡住了：" + s.phase);
      const nd = C.needs(s);
      if (nd.kind === "action") C.act(s, C.sanitizeAction(s, nd.keys[0], {}));
      else if (nd.kind === "window") { if (!nd.keys.length) C.closeWindow(s); else nd.keys.forEach(k => C.answer(s, k, C.botAnswer(s, k))); }
      else if (nd.kind === "lose") C.loseCard(s, nd.keys[0], C.botLose(s, nd.keys[0]));
      else if (nd.kind === "exchange") C.exchange(s, nd.keys[0], C.botKeep(s, nd.keys[0]));
      if (s.phase !== "exchange") assert.equal(s.deck.length + s.players.reduce((a, p) => a + p.cards.length, 0), 15);
      assert.ok(s.players.every(p => p.coins >= 0));
    }
    assert.ok(s.winner);
  }
});

test("模型那几座的提示词里没有别人的暗牌", () => {
  // 每座的牌都不一样，好认：她握司库+死士，k1 贵妃+校尉，k2 使臣+使臣
  const s = table([["steward", "blade"], ["consort", "guard"], ["envoy", "envoy"]]);
  const zh = r => C.roleZh(r);
  const strip = txt => txt.replace(C.RULES, "");   // 规矩那一段本来就列着五种亲信，去掉再查
  const ap = strip(C.actionPrompt({ state: s, key: "k1", who: "", rules: "", uName: "她" }));
  assert.ok(ap.indexOf(zh("consort")) >= 0 && ap.indexOf(zh("guard")) >= 0, "自己的牌要在");
  ["steward", "blade", "envoy"].forEach(r => assert.ok(ap.indexOf(zh(r)) < 0, "出手提示词漏了别人的「" + zh(r) + "」"));
  // 她自称司库征税（「司库」这时是公开的冒认），k2 回话：只带 k2 自己的牌
  C.act(s, { act: "tax" });
  const wp = strip(C.windowPrompt({ state: s, keys: ["k2"], uName: "她" }));
  ["consort", "blade", "guard"].forEach(r => assert.ok(wp.indexOf(zh(r)) < 0, "口子提示词漏了「" + zh(r) + "」"));
  assert.ok(wp.indexOf(zh("envoy")) >= 0);
  // k2 质疑错了：她亮出司库洗回去另摸一张——那张新牌是什么，k2 不许知道
  C.answer(s, "k1", { choice: "pass" }); C.answer(s, "k2", { choice: "challenge" }); C.closeWindow(s);
  C.loseCard(s, "k2", "envoy");
  const said = s.log.map(e => e.text + (e.say || "")).join("");
  const later = strip(C.viewFor(s, "k2"));
  s.players.filter(p => p.key !== "k2").forEach(p => p.cards.filter(c => !c.up).forEach(c => {
    if (said.indexOf(zh(c.role)) < 0) assert.ok(later.indexOf(zh(c.role)) < 0, p.name + " 的暗牌「" + zh(c.role) + "」漏了");
  }));
  // 回话收成合法的；认不出的不填
  const got = C.sanitizeWindow(s, { answers: [{ name: "沈屿白", choice: "乱写", say: "嗯" }, { name: "路人", choice: "challenge" }] }, ["k1"]);
  assert.deepEqual(Object.keys(got), ["k1"]);
});

test("挂进小游戏柜：目录、分派、懒加载、盒面、桌面、攻略、挂点", () => {
  const list = rd("js/games-list.js"), g = rd("js/games.js"), idx = rd("index.html"), ts = rd("js/theme-studio.js"), man = rd("js/assistant-manual.js"), ui = rd("js/coup.js");
  assert.match(list, /key: "coup", emoji: "🎭", zh: "政变"[^}]*min: 3, max: 6/);
  assert.match(g, /if \(session\.game\.key === "coup" && window\.CoupCore && window\.CoupGame\) return h\(window\.CoupGame,/);
  assert.match(idx, /data-lazy="games" data-src="js\/coup-core\.js\?v=/);
  assert.match(idx, /data-lazy="games" data-src="js\/coup\.js\?v=/);
  assert.ok(idx.indexOf("js/coup.js?v=") < idx.indexOf("js/games.js?v="));
  assert.match(g, /^\s*coup:\s*\{ paper:/m); assert.match(g, /^\s*coup: \["#/m);
  assert.match(man, /\*\*政变：\*\*[^\\]*司库[^\\]*贵妃/);
  assert.match(man, /质疑／不质疑/);
  // 所有挂点都登记在小游戏页
  const games = ts.slice(ts.indexOf('zh:"小游戏"'), ts.indexOf('zh:"小游戏"') + 80000);
  const wk = new Set([...ui.matchAll(/"(gamecoup[a-z]+)"/g)].map(m => m[1]));
  assert.ok(wk.size >= 15);
  wk.forEach(k => assert.ok(games.indexOf('["' + k + '"') >= 0, k + " 没登记"));
  // 调用处不写 maxTokens；字号跟着 --app-fs；不画渐变
  assert.doesNotMatch(ui, /maxTokens/);
  assert.doesNotMatch(ui, /gradient/);
  assert.doesNotMatch(ui, /fontSize: \d/);
  // 台词走公共气泡（transShow/TransText 那一条），一道口子一次调用
  assert.match(ui, /h\(K\.CardSeats, \{/); assert.match(ui, /K\.felt\(court, "coup"\)/); assert.match(ui, /h\(K\.CardLog, \{/);
  assert.match(ui, /C\.windowPrompt\(\{ state: state, keys: keys,/);
  assert.match(ui, /ask\(model, null\)/);
});
