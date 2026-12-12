// js/hanafuda-core.js — 花札：纯规则 + 本地牌手，不碰界面、不调模型（她 2026-12-08「想做一个！直接可以多人 做真牌 可以联机 慢慢做」）。
//   玩法是こいこい：出一张手牌、翻一张牌堆，配走桌上同一个月的牌；凑出役可以收（あがり）或者喊こいこい接着赌。
//   2~4 人都照こいこい打（3、4 人是常见的多人こいこい：少发几张，谁先收谁赢这一盘，喊过こいこい的人被别人收掉就白干）。
//   角色喊不喊こいこい照TA的性子（risk 0~1，界面那头从人设掂量好传进来）；别家出牌不花调用。
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.HanafudaCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  // ── 48 张牌：每月四张。kind：hikari 光／tane 种／tan 短／kasu カス ────────────
  //   tag：役要认的那几张（crane 鹤、curtain 幕、moon 月、rain 雨、phoenix 凤凰、boar 猪、deer 鹿、butterfly 蝶、sake 盃）
  //   tan：aka 赤短（带字的红条）／ao 青短／kusa 素红条
  const MONTHS = [
    { m: 1, zh: "松", jp: "松に鶴" }, { m: 2, zh: "梅", jp: "梅に鶯" }, { m: 3, zh: "樱", jp: "桜に幕" },
    { m: 4, zh: "藤", jp: "藤に不如帰" }, { m: 5, zh: "菖蒲", jp: "菖蒲に八橋" }, { m: 6, zh: "牡丹", jp: "牡丹に蝶" },
    { m: 7, zh: "萩", jp: "萩に猪" }, { m: 8, zh: "芒", jp: "芒に月" }, { m: 9, zh: "菊", jp: "菊に盃" },
    { m: 10, zh: "红叶", jp: "紅葉に鹿" }, { m: 11, zh: "柳", jp: "柳に小野道風" }, { m: 12, zh: "桐", jp: "桐に鳳凰" }
  ];
  const DEF = {
    1: [["hikari", "crane", "鹤"], ["tan", "aka", "赤短"], ["kasu"], ["kasu"]],
    2: [["tane", "bird", "莺"], ["tan", "aka", "赤短"], ["kasu"], ["kasu"]],
    3: [["hikari", "curtain", "幕"], ["tan", "aka", "赤短"], ["kasu"], ["kasu"]],
    4: [["tane", "cuckoo", "杜鹃"], ["tan", "kusa", "短册"], ["kasu"], ["kasu"]],
    5: [["tane", "bridge", "八桥"], ["tan", "kusa", "短册"], ["kasu"], ["kasu"]],
    6: [["tane", "butterfly", "蝶"], ["tan", "ao", "青短"], ["kasu"], ["kasu"]],
    7: [["tane", "boar", "猪"], ["tan", "kusa", "短册"], ["kasu"], ["kasu"]],
    8: [["hikari", "moon", "月"], ["tane", "geese", "雁"], ["kasu"], ["kasu"]],
    9: [["tane", "sake", "盃"], ["tan", "ao", "青短"], ["kasu"], ["kasu"]],
    10: [["tane", "deer", "鹿"], ["tan", "ao", "青短"], ["kasu"], ["kasu"]],
    11: [["hikari", "rain", "雨"], ["tane", "swallow", "燕"], ["tan", "kusa", "短册"], ["kasu", "lightning", "雷"]],
    12: [["hikari", "phoenix", "凤凰"], ["kasu"], ["kasu"], ["kasu"]]
  };
  const KIND_ZH = { hikari: "光", tane: "种", tan: "短", kasu: "皮" };
  const CARDS = [];
  MONTHS.forEach(mo => DEF[mo.m].forEach((d, j) => {
    const id = mo.m + "abcd"[j];
    CARDS.push({ id, m: mo.m, kind: d[0], tag: d[0] === "tan" ? "" : (d[1] || ""), tan: d[0] === "tan" ? d[1] : "", label: d[2] || "" });
  }));
  const BY = {}; CARDS.forEach(c => { BY[c.id] = c; });
  const card = id => BY[id] || null;
  const monthOf = id => (BY[id] || {}).m || 0;
  const monthZh = m => (MONTHS[m - 1] || {}).zh || "";
  function name(id) { const c = BY[id]; if (!c) return "?"; return monthZh(c.m) + (c.label ? "·" + c.label : "·" + KIND_ZH[c.kind]); }

  // ── 役 ──────────────────────────────────────────────────────────
  //   盃（9 月的种）同时算种和皮（最通行的那条：两边都数）
  function yakuOf(ids) {
    const cs = (ids || []).map(card).filter(Boolean);
    const has = t => cs.some(c => c.tag === t);
    const hik = cs.filter(c => c.kind === "hikari"), rain = has("rain"), hN = hik.length;
    const out = [];
    if (hN === 5) out.push({ key: "goko", zh: "五光", pt: 10 });
    else if (hN === 4 && !rain) out.push({ key: "shiko", zh: "四光", pt: 8 });
    else if (hN === 4) out.push({ key: "ameshiko", zh: "雨四光", pt: 7 });
    else if (hN === 3 && !rain) out.push({ key: "sanko", zh: "三光", pt: 5 });
    const tane = cs.filter(c => c.kind === "tane"), tans = cs.filter(c => c.kind === "tan");
    const kasuN = cs.filter(c => c.kind === "kasu").length + (has("sake") ? 1 : 0);
    if (has("boar") && has("deer") && has("butterfly")) out.push({ key: "inoshikacho", zh: "猪鹿蝶", pt: 5 + (tane.length - 3) });
    if (has("curtain") && has("sake")) out.push({ key: "hanami", zh: "花见酒", pt: 5 });
    if (has("moon") && has("sake")) out.push({ key: "tsukimi", zh: "月见酒", pt: 5 });
    const aka = tans.filter(c => c.tan === "aka").length, ao = tans.filter(c => c.tan === "ao").length;
    if (aka === 3 && ao === 3) out.push({ key: "akaao", zh: "赤短青短", pt: 10 + (tans.length - 6) });
    else if (aka === 3) out.push({ key: "akatan", zh: "赤短", pt: 5 + (tans.length - 3) });
    else if (ao === 3) out.push({ key: "aotan", zh: "青短", pt: 5 + (tans.length - 3) });
    if (tane.length >= 5) out.push({ key: "tane", zh: "种", pt: tane.length - 4 });
    if (tans.length >= 5) out.push({ key: "tan", zh: "短", pt: tans.length - 4 });
    if (kasuN >= 10) out.push({ key: "kasu", zh: "皮", pt: kasuN - 9 });
    return out;
  }
  const yakuPts = ys => (ys || []).reduce((a, y) => a + y.pt, 0);

  // ── 开局 ────────────────────────────────────────────────────────
  //   几个人发几张：2 人 8/8、3 人 7/6、4 人 5/8（桌上摊的张数，牌堆剩下的翻着用）
  const DEAL = { 2: { hand: 8, field: 8 }, 3: { hand: 7, field: 6 }, 4: { hand: 5, field: 8 } };
  function shuffle(a, rnd) { const r = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function logIt(st, text, ex) { st.log.push(Object.assign({ text, kind: "sys" }, ex || {})); if (st.log.length > 400) st.log.splice(0, st.log.length - 400); }
  function newGame(players, opts) {
    const o = opts || {}, n = Math.max(2, Math.min(4, (players || []).length));
    const st = {
      game: "hanafuda", status: "playing", rounds: [3, 6, 12].indexOf(+o.rounds) >= 0 ? +o.rounds : 6, roundNo: 0,
      double7: o.double7 !== false, koiDouble: o.koiDouble !== false, dealer: 0, winner: null, log: [],
      players: players.slice(0, n).map((p, i) => Object.assign({ key: p.key || ("p" + i), name: p.name || ("玩家" + (i + 1)), isUser: !!p.isUser, isNpc: !!p.isNpc, risk: p.risk == null ? .5 : p.risk }, { pts: 0, hand: [], took: [], koi: 0, stopAt: 0 }))
    };
    deal(st, o.rnd);
    return st;
  }
  function deal(st, rnd) {
    const n = st.players.length, D = DEAL[n];
    for (let tries = 0; tries < 50; tries++) {
      const deck = shuffle(CARDS.map(c => c.id), rnd);
      st.players.forEach(p => { p.hand = deck.splice(0, D.hand); p.took = []; p.koi = 0; p.stopAt = 0; });
      st.field = deck.splice(0, D.field); st.deck = deck;
      // 桌上同一个月摊了四张＝这一盘发坏了，重发（通行的「場に四枚」）
      const fm = {}; st.field.forEach(id => { fm[monthOf(id)] = (fm[monthOf(id)] || 0) + 1; });
      if (!Object.keys(fm).some(k => fm[k] === 4)) break;
    }
    st.roundNo += 1; st.turn = st.dealer; st.phase = "play"; st.pending = null; st.drawn = null; st.result = null; st.last = null; st.koiBy = [];
    logIt(st, "第 " + st.roundNo + " 盘开始，" + st.players[st.dealer].name + " 先出。");
    // 手四：手里发到同一个月四张，当场算赢 6 点（くっつき这种冷门的不收）
    for (let k = 0; k < st.players.length; k++) {
      const i = (st.dealer + k) % st.players.length, hm = {};
      st.players[i].hand.forEach(id => { hm[monthOf(id)] = (hm[monthOf(id)] || 0) + 1; });
      const m4 = Object.keys(hm).find(m => hm[m] === 4);
      if (m4) { finish(st, i, [{ key: "teshi", zh: "手四", pt: 6 }], "手里发到四张" + monthZh(+m4)); return; }
    }
  }

  // ── 一手的过程：出一张 → （两张能配就挑一张）→ 翻牌堆 → （同上）→ 看役 ────────
  const matchesOf = (st, id) => st.field.filter(f => monthOf(f) === monthOf(id));
  // 把 id 放下去配：0 张配上就摊在桌上；1 张直接拿；3 张一起拿走；2 张要挑（返回 "pick"）
  function settle(st, i, id, pickId) {
    const p = st.players[i], ms = matchesOf(st, id);
    if (!ms.length) { st.field.push(id); logIt(st, p.name + " 打出 " + name(id) + "，没配上，摊在桌上。", { kind: "lay", player: p.key }); return "ok"; }
    if (ms.length === 2 && !pickId) return "pick";
    const take = ms.length === 2 ? [pickId] : ms;
    if (ms.length === 2 && ms.indexOf(pickId) < 0) throw new Error("桌上没有那张可配");
    st.field = st.field.filter(f => take.indexOf(f) < 0);
    p.took.push(id, ...take);
    logIt(st, p.name + " 用 " + name(id) + " 收走 " + take.map(name).join("、") + "。", { kind: "take", player: p.key });
    return "ok";
  }
  function play(st, i, id) {
    if (st.status !== "playing" || st.phase !== "play" || st.turn !== i) throw new Error("还没轮到");
    const p = st.players[i], j = p.hand.indexOf(id); if (j < 0) throw new Error("手里没有这张");
    p.hand.splice(j, 1); st.last = { by: i, id };
    if (settle(st, i, id) === "pick") { st.phase = "pickHand"; st.pending = { id, opts: matchesOf(st, id) }; return st; }
    return drawStep(st, i);
  }
  function pick(st, i, fieldId) {
    if (st.turn !== i || (st.phase !== "pickHand" && st.phase !== "pickDraw")) throw new Error("现在不用挑");
    const pd = st.pending; settle(st, i, pd.id, fieldId); st.pending = null;
    if (st.phase === "pickHand") return drawStep(st, i);
    return afterTake(st, i);
  }
  function drawStep(st, i) {
    const id = st.deck.shift(); st.drawn = id;
    if (!id) return afterTake(st, i);
    logIt(st, st.players[i].name + " 翻开牌堆：" + name(id) + "。", { kind: "flip", player: st.players[i].key });
    if (settle(st, i, id) === "pick") { st.phase = "pickDraw"; st.pending = { id, opts: matchesOf(st, id) }; return st; }
    return afterTake(st, i);
  }
  function afterTake(st, i) {
    const p = st.players[i], ys = yakuOf(p.took), pts = yakuPts(ys);
    st.drawn = null;
    // 凑出新的役（分数比上次喊こいこい时高）＝可以收
    if (pts > p.stopAt) {
      if (!p.hand.length || st.players.every(q => !q.hand.length)) return finish(st, i, ys, "");   // 手里没牌了，只能收
      st.phase = "koi"; st.pending = { yaku: ys, pts }; return st;
    }
    return nextTurn(st);
  }
  function nextTurn(st) {
    st.phase = "play"; st.pending = null;
    if (st.players.every(p => !p.hand.length)) {
      // 打完一圈谁都没收：流局，这一盘不算分，先手往下传
      logIt(st, "牌都出完了，谁也没收，这一盘不算分。");
      st.result = { winner: null, yaku: [], pts: 0 }; st.phase = "done"; st.dealer = (st.dealer + 1) % st.players.length;
      if (st.roundNo >= st.rounds) endGame(st);
      return st;
    }
    do { st.turn = (st.turn + 1) % st.players.length; } while (!st.players[st.turn].hand.length);
    return st;
  }
  // 收还是こいこい
  function koi(st, i, goOn) {
    if (st.phase !== "koi" || st.turn !== i) throw new Error("现在不用决定");
    const p = st.players[i], pd = st.pending;
    if (goOn && p.hand.length) {
      p.koi += 1; p.stopAt = pd.pts; if (st.koiBy.indexOf(i) < 0) st.koiBy.push(i);
      logIt(st, p.name + " 喊了「こいこい」！（" + pd.yaku.map(y => y.zh).join("、") + " " + pd.pts + " 点，接着赌）", { kind: "koi", player: p.key });
      return nextTurn(st);
    }
    return finish(st, i, pd.yaku, "");
  }
  function finish(st, i, ys, why) {
    const p = st.players[i];
    let pts = yakuPts(ys), mul = 1;
    const notes = [];
    if (st.double7 && pts >= 7) { mul *= 2; notes.push("七点以上翻倍"); }
    if (st.koiDouble && st.koiBy.some(j => j !== i)) { mul *= 2; notes.push("别人喊过こいこい，翻倍"); }
    pts *= mul;
    // 赢家从每一家各拿这么多点（多人时照样一家一份），总分照拿到的算
    const others = st.players.length - 1;
    st.players.forEach((q, j) => { if (j === i) q.pts += pts * others; else q.pts -= pts; });
    st.result = { winner: i, yaku: ys, pts, mul, notes, why: why || "" };
    logIt(st, p.name + " 收了！" + (why ? why + "，" : "") + ys.map(y => y.zh + " " + y.pt).join("、") + (notes.length ? "（" + notes.join("，") + "）" : "") + "，一家拿 " + pts + " 点。", { kind: "win", player: p.key });
    st.phase = "done"; st.pending = null; st.dealer = i;
    if (st.roundNo >= st.rounds) endGame(st);
    return st;
  }
  function endGame(st) {
    st.status = "finished";
    const best = Math.max(...st.players.map(p => p.pts));
    st.winner = st.players.filter(p => p.pts === best).map(p => p.key).join(",");
    logIt(st, "打满 " + st.rounds + " 盘：" + st.players.slice().sort((a, b) => b.pts - a.pts).map(p => p.name + " " + p.pts).join("，") + "。");
  }
  function nextRound(st, rnd) { if (st.status !== "playing" || st.phase !== "done") return st; deal(st, rnd); return st; }

  // ── 本地牌手（不花调用）──────────────────────────────────────────
  const VAL = { hikari: 20, tane: 10, tan: 6, kasu: 1 };
  // 一张牌对 i 值多少：本身的分 + 离哪个役近（已经攒着的同类越多越值）
  function worth(st, i, id) {
    const c = card(id); if (!c) return 0;
    const mine = st.players[i].took.map(card);
    let v = VAL[c.kind];
    if (c.kind === "hikari") v += mine.filter(x => x.kind === "hikari").length * 8;
    if (["boar", "deer", "butterfly"].indexOf(c.tag) >= 0) v += mine.filter(x => ["boar", "deer", "butterfly"].indexOf(x.tag) >= 0).length * 7;
    if (c.tag === "sake" || c.tag === "curtain" || c.tag === "moon") v += 6;
    if (c.tan === "aka" || c.tan === "ao") v += mine.filter(x => x.tan === c.tan).length * 6;
    return v;
  }
  function botPick(st, i, opts, slip) {
    const o = (opts || []).slice(); if (slip && Math.random() < slip) return o[Math.floor(Math.random() * o.length)];
    return o.sort((a, b) => worth(st, i, b) - worth(st, i, a))[0];
  }
  function botPlay(st, i, slip) {
    const p = st.players[i];
    if (slip && Math.random() < slip) return p.hand[Math.floor(Math.random() * p.hand.length)];
    let best = null, bv = -1e9;
    p.hand.forEach(id => {
      const ms = matchesOf(st, id);
      let v;
      if (ms.length) v = worth(st, i, id) + (ms.length === 3 ? ms.reduce((a, f) => a + worth(st, i, f), 0) : Math.max(...ms.map(f => worth(st, i, f))));
      // 配不上就得摊在桌上：摊一张对别人值钱的牌是送礼，挑最不值钱的扔
      else v = -Math.max(...st.players.map((q, j) => j === i ? 0 : worth(st, j, id)));
      if (v > bv) { bv = v; best = id; }
    });
    return best;
  }
  // 喊不喊こいこい：照TA的性子（risk 0~1），手里还剩几张、别人离收有多近、这一手已经有多少分
  function botKoi(st, i) {
    const p = st.players[i], pd = st.pending || { pts: 0 };
    const threat = Math.max(0, ...st.players.map((q, j) => j === i ? 0 : yakuPts(yakuOf(q.took)) + q.took.length / 6));
    let want = p.risk + (p.hand.length >= 4 ? .15 : -.2) - threat * .08 - (pd.pts >= 7 ? .35 : 0) - p.koi * .15;
    if (st.roundNo >= st.rounds && p.pts + pd.pts * (st.players.length - 1) < Math.max(...st.players.map(q => q.pts))) want += .2;   // 最后一盘还落后：只能赌
    return want > .5;
  }
  // 照现在该干什么替 i 出一步：{ kind: "play", id } / { kind: "pick", id } / { kind: "koi", go }
  function botStep(st, i, slip) {
    if (st.turn !== i) return null;
    if (st.phase === "play") return { kind: "play", id: botPlay(st, i, slip) };
    if (st.phase === "pickHand" || st.phase === "pickDraw") return { kind: "pick", id: botPick(st, i, st.pending.opts, slip) };
    if (st.phase === "koi") return { kind: "koi", go: botKoi(st, i) };
    return null;
  }
  function apply(st, i, mv) {
    if (!mv) return st;
    if (mv.kind === "play") return play(st, i, mv.id);
    if (mv.kind === "pick") return pick(st, i, mv.id);
    if (mv.kind === "koi") return koi(st, i, !!mv.go);
    throw new Error("不认识的动作");
  }
  // 给某一家看的那份：别人的手牌只给张数
  function publicView(st, forI) {
    return Object.assign({}, st, { deck: [], deckN: st.deck.length,
      players: st.players.map((p, j) => Object.assign({}, p, { hand: j === forI ? p.hand.slice() : [], n: p.hand.length })) });
  }
  return { CARDS, MONTHS, KIND_ZH, card, monthOf, monthZh, name, yakuOf, yakuPts, newGame, nextRound, play, pick, koi, apply,
    matchesOf, botStep, botPlay, botPick, botKoi, publicView, DEAL };
});
