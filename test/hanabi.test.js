// 花火（合作牌）：规则全在 js/hanabi-core.js，模型只挑动作、说一句；给某一座的提示词里没有它自己的真牌。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const H = require("../js/hanabi-core.js");
const g = fs.readFileSync("js/games.js", "utf8"), list = fs.readFileSync("js/games-list.js", "utf8"),
  idx = fs.readFileSync("index.html", "utf8"), ts = fs.readFileSync("js/theme-studio.js", "utf8"), man = fs.readFileSync("js/assistant-manual.js", "utf8");

function seeded(n) { let x = n || 7; return function () { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
const P = (n) => Array.from({ length: n }, (_, i) => ({ key: "p" + i, name: ["她", "阿川", "小北", "南枝", "满满"][i], isUser: i === 0 }));
let uid = 0;
const card = (c, v) => ({ id: "t" + (uid++), c: c, v: v, know: { c: null, v: null, notC: [], notV: [] } });
// 摆一桌：hands 是每人的 [[颜色, 数]...]
function table(hands, deck) {
  const s = H.newGame(P(hands.length), seeded(3));
  s.players.forEach((p, i) => { p.hand = hands[i].map(x => card(x[0], x[1])); });
  if (deck) s.deck = deck.map(x => card(x[0], x[1]));
  return s;
}

test("一副牌 50 张，发牌按人数 5 / 4 张", () => {
  assert.equal(H.makeDeck(seeded(1)).length, 50);
  const s2 = H.newGame(P(2), seeded(2)); assert.equal(s2.players[0].hand.length, 5); assert.equal(s2.deck.length, 40);
  const s5 = H.newGame(P(5), seeded(2)); assert.equal(s5.players[4].hand.length, 4); assert.equal(s5.deck.length, 30);
  assert.equal(s2.clues, 8); assert.equal(s2.fuses, 0);
});

test("提示：要花线索、只能提示别人、只能说 TA 手里真有的；碰到的和没碰到的都记下来", () => {
  const s = table([[["R", 1], ["G", 2]], [["R", 3], ["B", 1], ["R", 5]]], [["Y", 1], ["Y", 2]]);
  assert.match(H.illegal(s, 0, { type: "hint", to: 0, color: "R" }), /别人/);
  assert.match(H.illegal(s, 0, { type: "hint", to: 1, color: "G" }), /没有这样的牌/);
  assert.match(H.illegal(s, 1, { type: "hint", to: 0, color: "R" }), /还没轮到/);
  H.apply(s, 0, { type: "hint", to: 1, color: "R" });
  assert.equal(s.clues, 7); assert.equal(s.turn, 1);
  const k = s.players[1].hand.map(c => c.know);
  assert.equal(k[0].c, "R"); assert.equal(k[2].c, "R"); assert.deepEqual(k[1].notC, ["R"]);
  assert.match(s.log[s.log.length - 1].text, /第 1 张、第 3 张是「红」/);
  H.apply(s, 1, { type: "hint", to: 0, value: 1 });
  assert.equal(s.players[0].hand[0].know.v, 1); assert.deepEqual(s.players[0].hand[1].know.notV, [1]);
  assert.equal(H.knowText(s.players[0].hand[1].know), "不是1");
  s.clues = 0; s.turn = 0;
  assert.match(H.illegal(s, 0, { type: "hint", to: 1, value: 3 }), /线索用完/);
});

test("弃牌拿回线索、满了不能弃；摸一张新牌，新牌什么都不知道", () => {
  const s = table([[["R", 1], ["G", 2]], [["R", 3]]], [["Y", 4]]);
  assert.match(H.illegal(s, 0, { type: "discard", slot: 0 }), /线索是满的/);
  s.clues = 5;
  H.apply(s, 0, { type: "discard", slot: 1 });
  assert.equal(s.clues, 6); assert.deepEqual(s.discard, [{ c: "G", v: 2 }]);
  assert.equal(s.players[0].hand.length, 2); assert.equal(s.players[0].hand[1].c, "Y");
  assert.deepEqual(s.players[0].hand[1].know, { c: null, v: null, notC: [], notV: [] });
});

test("打出：接得上就放、5 收齐还回一个线索；接不上算失误进弃牌堆；三次失误就输、记 0 分", () => {
  const s = table([[["R", 1], ["R", 3], ["B", 4], ["G", 1]], [["Y", 1], ["Y", 2]]], [["P", 1], ["P", 1], ["P", 2], ["P", 3], ["P", 4]]);
  H.apply(s, 0, { type: "play", slot: 0 });
  assert.equal(s.stacks.R, 1); assert.equal(s.fuses, 0);
  H.apply(s, 1, { type: "play", slot: 1 });
  assert.equal(s.fuses, 1); assert.deepEqual(s.discard, [{ c: "Y", v: 2 }]);
  H.apply(s, 0, { type: "play", slot: 0 });
  H.apply(s, 1, { type: "play", slot: 0 });
  assert.equal(s.stacks.Y, 1);
  H.apply(s, 0, { type: "play", slot: 0 });
  assert.equal(s.status, "done"); assert.equal(s.result, "lost"); assert.equal(H.score(s), 0);
  assert.ok(H.reached(s) >= 2);
  // 5 放上去还一个线索
  const t = table([[["G", 5]], [["R", 1]]], [["Y", 1]]); t.stacks.G = 4; t.clues = 3;
  H.apply(t, 0, { type: "play", slot: 0 }); assert.equal(t.stacks.G, 5); assert.equal(t.clues, 4);
});

test("牌摸完：摸走最后一张后每人再出一手（包括摸的那个人），然后按桌上的数算分", () => {
  const s = table([[["R", 1], ["R", 2]], [["G", 1], ["G", 2]], [["B", 1]]], [["Y", 1]]);
  s.clues = 4;
  H.apply(s, 0, { type: "play", slot: 0 });            // 摸走最后一张
  assert.equal(s.deck.length, 0); assert.equal(s.finalLeft, 3);
  H.apply(s, 1, { type: "play", slot: 0 }); assert.equal(s.status, "playing");
  H.apply(s, 2, { type: "play", slot: 0 }); assert.equal(s.status, "playing");
  H.apply(s, 0, { type: "play", slot: 0 });            // 摸最后一张的那个人也再出一手
  assert.equal(s.status, "done"); assert.equal(s.result, "deck");
  assert.equal(H.score(s), 1 + 2 + 1 + 0 + 0);
  assert.match(H.recap(s, "她"), /花火/);
});

test("全部放到 5 就满分收桌", () => {
  const s = table([[["P", 5]], [["R", 1]]], [["Y", 1]]);
  ["R", "Y", "G", "B"].forEach(c => { s.stacks[c] = 5; }); s.stacks.P = 4;
  H.apply(s, 0, { type: "play", slot: 0 });
  assert.equal(s.result, "full"); assert.equal(H.score(s), 25);
});

test("推断：用提示和看得见的牌排除；替人出手只用那一座能知道的，而且一定合规", () => {
  const s = table([[["R", 1], ["B", 3]], [["R", 1], ["R", 1], ["G", 2]]], [["Y", 1]]);
  s.players[0].hand[0].know.v = 1;
  // 1 还没放过任何颜色 → 是 1 就一定能打
  assert.ok(H.surePlayable(s, 0, 0));
  assert.deepEqual(H.localMove(s, 0), { type: "play", slot: 0 });
  // 同一个局面里，把她手里那张 1 的真身换掉，localMove 不变（它看不见自己的牌）
  s.players[0].hand[0].c = "B";
  assert.deepEqual(H.localMove(s, 0), { type: "play", slot: 0 });
  // 别人手里有能打的 → 提示 TA
  const t = table([[["B", 3]], [["G", 2], ["R", 1]]], [["Y", 1]]);
  const m = H.localMove(t, 0); assert.equal(m.type, "hint"); assert.equal(m.to, 1); assert.equal(H.illegal(t, 0, m), "");
  // 随机打几百局：替人出手永远合规、局一定收得住
  for (let k = 0; k < 120; k++) {
    const r = H.newGame(P(2 + k % 4), seeded(k + 11)); let n = 0;
    while (r.status === "playing" && n++ < 400) { const a = H.localMove(r, r.turn); assert.equal(H.illegal(r, r.turn, a), ""); H.apply(r, r.turn, a); }
    assert.equal(r.status, "done");
  }
});

test("模型回的：认得出就照办，认不出、不合规就交给 localMove", () => {
  const s = table([[["R", 1], ["B", 3]], [["R", 2], ["G", 2]]], [["Y", 1]]);
  s.turn = 1;
  assert.deepEqual(H.parseAction(s, 1, { act: "hint", to: "她", color: "红" }), { type: "hint", to: 0, color: "R" });
  assert.deepEqual(H.parseAction(s, 1, { act: "hint", to: "她", number: 3 }), { type: "hint", to: 0, value: 3 });
  assert.deepEqual(H.parseAction(s, 1, { act: "play", slot: 2 }), { type: "play", slot: 1 });
  assert.equal(H.parseAction(s, 1, { act: "hint", to: "她", color: "绿" }), null, "她手里没有绿");
  assert.equal(H.parseAction(s, 1, { act: "hint", to: "阿川", color: "红" }), null, "不能提示自己");
  assert.equal(H.parseAction(s, 1, { act: "discard", slot: 1 }), null, "线索满了不能弃");
  assert.equal(H.parseAction(s, 1, { act: "play", slot: 9 }), null);
  assert.equal(H.parseAction(s, 1, "胡说"), null);
});

test("给某一座的提示词：看得见别人的牌，看不见自己的；提示过的写进去", () => {
  const s = table([[["R", 1], ["B", 3]], [["P", 4], ["Y", 5], ["G", 2]], [["R", 2]]], [["Y", 1]]);
  s.turn = 1;
  s.players[1].hand[1].know = { c: "Y", v: null, notC: [], notV: [3] };
  const p = H.prompt({ state: s, seat: 1, sayFree: "" });
  assert.match(p, /红1/); assert.match(p, /蓝3/); assert.match(p, /红2/);
  assert.doesNotMatch(p, /紫4/); assert.doesNotMatch(p, /黄5/); assert.doesNotMatch(p, /绿2/);
  assert.match(p, /第 2 张：是黄，不是3/);
  assert.match(p, /"act":"hint"/); assert.match(p, /"slot"/);
  // 打过几手以后，「你自己手里」那一段照旧只有提示，不出现牌名（记录里出现的是已经打出／弃掉的那几张，是公开的）
  const r = H.newGame(P(4), seeded(99));
  for (let k = 0; k < 18 && r.status === "playing"; k++) H.apply(r, r.turn, H.localMove(r, r.turn));
  r.players.forEach((pl, seat) => {
    if (r.status !== "playing") return;
    const v = H.view(r, seat), mineLine = v.slice(v.indexOf("【你自己手里】"));
    assert.doesNotMatch(mineLine, /[红黄绿蓝紫][1-5]/);
    // 别人那一段里也没有它自己的牌（按 id 认：把它的牌换成别的花色，别人那一段一个字不变）
    const others = v.slice(0, v.indexOf("【你自己手里】"));
    const r2 = JSON.parse(JSON.stringify(r)); r2.players[seat].hand.forEach(c => { c.c = c.c === "R" ? "B" : "R"; c.v = 6 - c.v; });
    const v2 = H.view(r2, seat); assert.equal(v2.slice(0, v2.indexOf("【你自己手里】")).split("【别人手里】")[1], others.split("【别人手里】")[1]);
  });
});

test("挂进小游戏柜：目录、分派、懒加载、颜色、攻略", () => {
  assert.match(list, /key: "hanabi", emoji: "[^"]+", zh: "花火"[^}]*min: 2, max: 5/);
  assert.match(g, /if \(session\.game\.key === "hanabi" && window\.HanabiCore\) return h\(HanabiGame, engineProps\);/);
  assert.match(idx, /data-lazy="games" data-src="js\/hanabi-core\.js\?v=/);
  assert.match(g, /hanabi: +\{ paper: "#/); assert.match(g, /hanabi: \["#/);
  assert.match(man, /\*\*花火：\*\*[^\\]*线索[^\\]*失误/);
  // 颜色是平涂、带汉字
  Object.values(H.HUE).forEach(c => assert.match(c, /^#[0-9a-f]{6}$/));
  assert.deepEqual(Object.values(H.ZH), ["红", "黄", "绿", "蓝", "紫"]);
});

test("组件：一手只问一次；回的不合规就手机替；台词走公共出口；存档走 saveGameSnap", () => {
  const i = g.indexOf("function HanabiGame("), j = g.indexOf("function TetBoard(", i);
  assert.ok(i > 0 && j > i, "抠不出 HanabiGame");
  const comp = g.slice(g.indexOf("function HanabiCard("), j);
  assert.equal((comp.match(/routeSeatCall\(/g) || []).length, 1);
  assert.match(comp, /HC\.parseAction\(state, seat, j\)/);
  assert.match(comp, /a \|\| HC\.localMove\(state, seat\)/);
  assert.match(comp, /HC\.prompt\(\{ state: state, seat: seat,/);
  assert.match(comp, /addChat\(n, current, l\)/);   // TA 说的进记录，CardLog 用 saidOf 出屏
  assert.match(comp, /saveGameSnap\("hanabi"/); assert.match(comp, /clearGameSave\("hanabi"\)/);
  assert.match(comp, /COMPOSER_PAD_BOTTOM/);
  assert.doesNotMatch(comp, /maxTokens/);
  assert.doesNotMatch(comp, /fontSize: \d/, "字号一律 calc(Npx * var(--app-fs, 1))");
  assert.doesNotMatch(comp, /gradient/);
});

test("新挂点都是写死的字面量，并且登记在小游戏页", () => {
  const comp = g.slice(g.indexOf("function HanabiCard("), g.indexOf("function TetBoard("));
  const wk = [...comp.matchAll(/"data-wk": "([a-z]+)"/g)].map(m => m[1]).filter(k => k.indexOf("hanabi") === 0);
  wk.push(...[...comp.matchAll(/"(hanabi(?:play|discardbtn|hintc|hintv))"/g)].map(m => m[1]));
  assert.ok(new Set(wk).size >= 10);
  const games = ts.slice(ts.indexOf('zh:"小游戏"'), ts.indexOf('zh:"小游戏"') + 60000);
  new Set(wk).forEach(k => assert.ok(games.indexOf('["' + k + '"') >= 0, k + " 没登记"));
});
