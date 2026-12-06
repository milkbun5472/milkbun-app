// 联机：情书、花火、政变、传画本（js/netroom-boardgames.js）。
//   庄一个人把整局跑完（NPC 出手走 npcMove、角色出手走 charMove＋这个座位自己那份 priv），每一步查：
//   不卡住、能打完出结果；公开那份不带别人的暗牌（情书手牌、政变扣着的亲信、花火的牌面、传画本还没翻开的页）；
//   花火自己那份 priv 里没有自己的牌；传画本 priv 只有这一轮拿到的那一页；cleanView／cleanReplay 洗过一遍再洗不变。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const gsrc = read("js/netroom-games.js"), bsrc = read("js/netroom-boardgames.js");
const LoveLetterCore = require("../js/loveletter-core.js"), HanabiCore = require("../js/hanabi-core.js"), CoupCore = require("../js/coup-core.js"), ChuanhuaCore = require("../js/chuanhua-core.js");

// 桩照 games.js 里 GameShared.draw 那一份的名字写（pool / BUILTIN / inkOk / INK / describe / parse / STROKE_FMT）
function load(call) {
  const w = { LoveLetterCore, HanabiCore, CoupCore, ChuanhuaCore, extractJSON: s => { try { return JSON.parse(s); } catch (e) { return null; } } };
  new Function("window", gsrc)(w);
  w.GameShared = {
    voiceRules: () => "", sayFree: "", sayList: v => (Array.isArray(v) ? v : v ? [v] : []).map(String),
    call: call || (async () => "{}"),
    draw: { pool: () => ({ words: [] }), BUILTIN: ["苹果", "猫", "月亮", "雨伞", "火车", "风筝", "灯塔"], INK: { k: "#000" }, inkOk: k => k === "k", STROKE_FMT: "", describe: () => "一幅画", parse: a => a || [] }
  };
  new Function("window", bsrc)(w);
  return w.NetGameCore;
}
const mkInv = (key, n, kinds) => ({ gid: "g", key, zh: key, min: n, max: n, host: "A", status: "playing", mode: "normal", npcFill: true,
  seats: Array.from({ length: n }, (_, i) => (kinds && kinds[i] === "char" ? { kind: "char", name: "C" + i, peer: "A", charId: "c" + i } : { kind: "npc", name: "N" + i })) });
const rt = x => JSON.parse(JSON.stringify(x));

// 庄跑一整局：轮到谁就替谁出（角色座位走 charMove，只给 TA 自己那份 priv 和洗过的公开那份）；没人该动时是开局的人那一下（下一轮／翻页）
async function play(G, key, n, opt) {
  const A = G.ADAPTERS[key], o = opt || {}, inv = mkInv(key, n, o.kinds);
  let st = await A.init(inv, { cfg: o.cfg || {} }), steps = 0;
  while (!A.result(st, inv)) {
    assert.ok(steps++ < 4000, key + " 卡住了：走了 4000 步还没打完");
    const v = A.view(st), cv = A.cleanView(rt(v));
    assert.deepStrictEqual(A.cleanView(rt(cv)), cv, key + " cleanView 洗第二遍变了");
    if (o.each) o.each(st, v, cv, A, inv);
    const seats = A.turns ? A.turns(st) : [A.turn(st)].filter(i => i >= 0);
    if (!seats.length) {
      const mv = o.host && o.host(st, v);
      assert.ok(mv, key + " 卡住了：没轮到任何人，开局的人也没东西可点");
      const r = await A.apply(st, -1, mv, { inv }); assert.ok(!r.err, key + " 开局的人那一下不认：" + r.err); st = r.st; continue;
    }
    const i = seats[0], seat = inv.seats[i];
    const mv = seat.kind === "char" ? await A.charMove(cv, i, inv, { api: null, char: null, opts: {}, priv: rt(A.priv(st, i)) }) : await A.npcMove(st, i, inv, {});
    const r = await A.apply(st, i, mv || { pass: true }, { inv });
    assert.ok(!r.err, key + " 第 " + i + " 座那一手不认：" + r.err + " " + JSON.stringify(mv));
    st = r.st;
  }
  const res = A.result(st, inv);
  assert.ok(res && typeof res.text === "string" && res.text, key + " 没有战绩那句话");
  assert.deepStrictEqual(A.cleanReplay(rt(A.cleanReplay(rt(res.replay)))), A.cleanReplay(rt(res.replay)), key + " cleanReplay 洗两遍不一样");
  return { st, inv, A, res };
}

test("情书：几局都打得完；公开那份没有任何人的手牌，比牌那两张、听墙根那两张也不在里面", async () => {
  const G = load();
  for (const n of [2, 3, 4]) for (const kinds of [null, ["char", "npc", "char", "npc"]]) {
    await play(G, "loveletter", n, { kinds, cfg: { llGoal: "quick" }, host: st => st.status === "roundEnd" ? { next: true } : null,
      each(st, v, cv) {
        cv.players.forEach(p => assert.ok(!("hand" in p), "公开那份带了手牌"));
        if (cv.status === "playing") assert.strictEqual(cv.reveal, null, "这一轮没完就亮了手牌");
        if (cv.pending) assert.ok(!("cards" in cv.pending), "听墙根／闭门那两张进了公开那份");
        if (cv.last) assert.ok(!("duel" in cv.last), "比牌那两张进了公开那份");
        // 每个座位自己那份只有自己的
        st.players.forEach((p, i) => { const pv = st.players.length && ADP(G, "loveletter").priv(st, i); assert.deepStrictEqual(pv.hand, p.hand); });
      } });
  }
});
const ADP = (G, k) => G.ADAPTERS[k];

test("情书：真人那台挑听墙根／闭门（ask），停在 pending 等这一座自己挑", async () => {
  const G = load(), A = G.ADAPTERS.loveletter, inv = mkInv("loveletter", 3);
  let found = false;
  for (let k = 0; k < 300 && !found; k++) {
    const st = await A.init(inv, { cfg: {} }), i = st.turn, me = st.players[i];
    const c = me.hand.find(x => x === 12 || x === 14); if (!c || LoveLetterCore.mustYield(me.hand) || (c === 12 && st.deck.length < 2)) continue;
    const r = A.apply(st, i, { c, ask: true }, { inv }); assert.ok(!r.err, r.err);
    if (!r.st.pending) continue;
    found = true;
    assert.strictEqual(A.turn(A.cleanView(rt(A.view(r.st)))), i, "挑之前还轮到这一座");
    const pv = A.priv(r.st, i); assert.ok(pv.pending && pv.pending.cards.length === 2, "挑的那两张只在这一座的 priv 里");
    [0, 1, 2].filter(j => j !== i).forEach(j => assert.strictEqual(A.priv(r.st, j).pending, null));
    const r2 = A.apply(r.st, i, { card: pv.pending.cards[0] }, { inv }); assert.ok(!r2.err, r2.err); assert.strictEqual(r2.st.pending, null);
  }
  assert.ok(found, "三百局里没摸到一次听墙根／闭门");
});

test("花火：倒过来藏——公开那份一张牌面都没有，自己那份 priv 里没有自己的牌，只有别人的", async () => {
  const G = load();
  for (const n of [2, 3, 4, 5]) for (const kinds of [null, ["char", "npc", "char", "npc", "char"]]) {
    const { st } = await play(G, "hanabi", n, { kinds, each(st, v, cv, A) {
      const s = JSON.stringify(cv);
      assert.ok(!/"id"/.test(s), "牌的编号进了公开那份（编号是按颜色和数排的）");
      cv.players.forEach(p => assert.ok(!("hand" in p), "公开那份带了牌"));
      if (cv.status === "playing") assert.strictEqual(cv.reveal, null);
      st.players.forEach((p, i) => {
        const pv = A.priv(st, i);
        assert.ok(!(i in pv.hands), "第 " + i + " 座看得见自己的牌");
        assert.ok(!/"id"/.test(JSON.stringify(pv)), "priv 里带了牌的编号");
        pv.mine.forEach(k => assert.ok(!("c" in k && "v" in k && "know" in k)));
        Object.keys(pv.hands).forEach(j => assert.deepStrictEqual(pv.hands[j], st.players[j].hand.map(c => ({ c: c.c, v: c.v }))));
      });
    } });
    assert.ok(st.status === "done");
  }
});

test("政变：几局都打得完；公开那份没有扣着的亲信、没有换人摸上来那几张；口子里没结之前不亮谁选了什么", async () => {
  const G = load();
  let windows = 0;
  for (const n of [3, 4, 5, 6]) for (const kinds of [null, ["char", "npc", "char", "npc", "char", "npc"]]) {
    await play(G, "coup", n, { kinds, each(st, v, cv, A) {
      cv.players.forEach((p, i) => { assert.ok(!("cards" in p), "公开那份带了亲信"); assert.strictEqual(p.n, CoupCore.hidden(st.players[i]).length); });
      assert.ok(!/"pool"|"answers"/.test(JSON.stringify(cv)), "换人那几张／口子里的回话进了公开那份");
      if (cv.need.kind === "window") windows++;
      st.players.forEach((p, i) => { const pv = A.priv(st, i); assert.deepStrictEqual(pv.cards, p.cards.map(c => ({ role: c.role, up: c.up }))); if (pv.pool) assert.strictEqual(st.pending.actor, p.key); });
    } });
  }
  assert.ok(windows > 0, "一次口子都没开过");
});

test("政变：口子里几座同时回；一座回了别人照样等，roundOf 不动（还没回的不用重想）", async () => {
  const G = load(), A = G.ADAPTERS.coup, inv = mkInv("coup", 4);
  let st = await A.init(inv, {}), done = false;
  for (let k = 0; k < 500 && !done; k++) {
    const v = A.cleanView(rt(A.view(st)));
    if (v.need.kind === "window" && v.need.seats.length >= 2) {
      const i = v.need.seats[0], r = A.apply(st, i, { choice: "pass" }, { inv }); assert.ok(!r.err, r.err);
      const v2 = A.cleanView(rt(A.view(r.st)));
      assert.strictEqual(A.roundOf(v2), A.roundOf(v), "一座回话以后 roundOf 变了");
      assert.ok(v2.need.seats.indexOf(i) < 0 && v2.need.seats.length === v.need.seats.length - 1);
      assert.ok(A.apply(r.st, i, { choice: "pass" }, { inv }).err, "同一座回两次");
      done = true; break;
    }
    const ti = A.turns(st)[0]; if (ti == null) break;
    st = A.apply(st, ti, A.npcMove(st, ti, inv), { inv }).st;
    if (A.result(st, inv)) st = await A.init(inv, {});
  }
  assert.ok(done, "没碰到两个人以上的口子");
});

test("传画本：大家同时交；priv 只有这一轮拿到的那一页；没翻开的本子公开那份里一页都没有；最后大家同时投票", async () => {
  const G = load();
  for (const n of [3, 4, 6]) for (const kinds of [null, ["char", "npc", "char", "npc", "char", "npc"]]) {
    const { st } = await play(G, "chuanhua", n, { kinds, host: st => st.status === "reveal" ? (ChuanhuaCore.allShown(st) ? { toVote: true } : { flip: 1 }) : null,
      each(st, v, cv, A) {
        if (cv.status === "play") {
          cv.books.forEach(bk => assert.ok(!("pages" in bk), "还在传就把本子摆出来了"));
          st.players.forEach((p, i) => {
            const pv = A.priv(st, i);
            assert.deepStrictEqual(Object.keys(pv).sort(), ["mine", "prev"]);
            assert.deepStrictEqual(pv.prev, ChuanhuaCore.seen(st, i, st.round));
          });
        }
        if (cv.status === "reveal") cv.books.forEach((bk, b) => {
          if (b > cv.at.book) assert.ok(!("pages" in bk), "后面的本子提前翻开了");
          if (b === cv.at.book) assert.strictEqual(bk.pages.length, cv.at.page + 1, "正在翻的这本多带了还没翻到的页");
        });
        if (cv.status !== "end") assert.deepStrictEqual(cv.votes, {}, "没唱票就亮了谁投给谁");
      } });
    assert.strictEqual(st.status, "end");
    assert.strictEqual(Object.keys(st.votes).length, n, "有人没投上票");
  }
});

test("传画本：画的那一页洗成你画我猜那一种笔画；还在传的时候不能翻页", async () => {
  const G = load(), A = G.ADAPTERS.chuanhua, inv = mkInv("chuanhua", 3);
  let st = await A.init(inv, {});
  const r = A.apply(st, 0, { strokes: [{ t: "line", p: [1, 2, 300, 4], k: "zz", evil: "<x>" }, { t: "nope" }] }, { inv });
  assert.ok(!r.err, r.err);
  const pg = r.st.books[0].pages[0];
  assert.deepStrictEqual(pg.strokes, [{ t: "line", p: [1, 2, 100, 4], k: "k", f: false, close: false }]);
  assert.ok(A.apply(r.st, 0, { strokes: [{ t: "line", p: [1, 1, 2, 2] }] }, { inv }).err, "同一轮交了两次");
  assert.ok(A.apply(r.st, -1, { flip: 1 }, { inv }).err, "还在传的时候能翻页");
});

test("角色出手用的是这个座位自己那份：情书提示词里只有 TA 自己的手牌，花火提示词里没有 TA 自己的牌", async () => {
  const seen = [];
  const G = load(async (api, sys) => { seen.push(sys); return "{}"; });
  const char = { id: "c0", name: "C0", persona: "测试" };
  // 情书
  {
    const A = G.ADAPTERS.loveletter, inv = mkInv("loveletter", 3, ["char", "npc", "npc"]);
    let st = await A.init(inv, { cfg: {} });
    while (st.turn !== 0) st = A.apply(st, st.turn, A.npcMove(st, st.turn), { inv }).st;
    seen.length = 0;
    const mv = await A.charMove(A.cleanView(rt(A.view(st))), 0, inv, { api: {}, char, opts: {}, priv: rt(A.priv(st, 0)) });
    assert.ok(!A.apply(st, 0, mv, { inv }).err, "答不上时替 TA 出的那一手不合规");
    assert.strictEqual(seen.length, 1);
    const lab = c => LoveLetterCore.label(st, c);
    st.players[1].hand.concat(st.players[2].hand).filter(c => st.players[0].hand.indexOf(c) < 0).forEach(c => assert.ok(seen[0].indexOf("你手里现在两张：" ) >= 0 && seen[0].split("【只有你知道的】")[1].split("【最近桌上的事】")[0].indexOf(lab(c)) < 0, "别人的手牌进了提示词"));
  }
  // 花火
  {
    const A = G.ADAPTERS.hanabi, inv = mkInv("hanabi", 3, ["char", "npc", "npc"]);
    const st = await A.init(inv, {});
    seen.length = 0;
    const mv = await A.charMove(A.cleanView(rt(A.view(st))), 0, inv, { api: {}, char, opts: {}, priv: rt(A.priv(st, 0)) });
    assert.ok(!A.apply(st, 0, mv, { inv }).err);
    const mine = seen[0].split("【你自己手里】")[1];
    assert.ok(mine && !/[红黄绿蓝紫][1-5]/.test(mine), "TA 自己的牌进了提示词");
  }
});

test("登记：四盒都在联机大厅里、有牌桌、有回看、有横幅那一句", () => {
  const G = load();
  ["loveletter", "hanabi", "coup", "chuanhua"].forEach(k => {
    assert.ok(G.supported().indexOf(k) >= 0, k + " 没登记");
    const A = G.ADAPTERS[k];
    ["seatRange", "init", "view", "priv", "apply", "npcMove", "charMove", "result", "cleanView", "cleanReplay", "stateText", "roundLabel"].forEach(f => assert.strictEqual(typeof A[f], "function", k + " 少了 " + f));
  });
  assert.ok(read("index.html").indexOf("js/netroom-boardgames.js") > read("index.html").indexOf("js/netroom-cards.js"), "要排在 netroom-cards.js 后面（用它的座位和记录）");
  // 牌面、桌面、规则那一折都从单机那边拿，不另画
  assert.match(bsrc, /root\.LoveLetterUI/); assert.match(bsrc, /GS\(\)\.hanabi/); assert.match(bsrc, /root\.CoupUI/); assert.match(bsrc, /root\.ChuanhuaUI/);
  assert.match(read("js/loveletter.js"), /root\.LoveLetterUI = \{ LLCard: LLCard/);
  assert.match(read("js/games.js"), /hanabi: \{ Card: HanabiCard/);
  assert.match(read("js/coup.js"), /root\.CoupUI = \{ Card: CoupCard/);
  assert.match(read("js/chuanhua.js"), /root\.ChuanhuaUI = \{ paper: chPaper \}/);
});

test("stateText：别人座位那份的东西不进；自己的才进", async () => {
  const G = load(), A = G.ADAPTERS.coup, inv = mkInv("coup", 3);
  const st = await A.init(inv, {}), v = A.cleanView(rt(A.view(st)));
  const t0 = A.stateText(v, 0, inv, A.priv(st, 0)), tOut = A.stateText(v, -1, inv, null);
  assert.ok(t0.indexOf("你手里的亲信") >= 0 && tOut.indexOf("你手里的亲信") < 0);
  const H = G.ADAPTERS.hanabi, hi = mkInv("hanabi", 3), hs = await H.init(hi, {}), hv = H.cleanView(rt(H.view(hs)));
  const txt = H.stateText(hv, 1, hi, H.priv(hs, 1));
  const mine = txt.split("【你自己手里】")[1] || "";
  assert.ok(!/[红黄绿蓝紫][1-5]/.test(mine.split("\n最近")[0]), "自己的牌进了自己的局面说明");
});
