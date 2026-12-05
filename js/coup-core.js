// ============================================================
// 政变 · 纯逻辑：一桌人各扣两张「亲信」，攒银子、冒认身份、互相拆穿，最后还握着亲信的那个人赢。
//   发牌、每一手能做什么、质疑／拦截／再质疑那几道口子、谁折了亲信、谁赢，全在这里结算；没有 React、没有 DOM，测试直接跑。
//   模型只替 AI 那几座拿主意、说一句台词；它看到的只有【它自己那两张】和桌上公开的东西。
//   ⚠️拼给某一座的提示词一律从 viewFor(s, key) 起：别人的暗牌一个字都不许进去（test/coup.test.js 守着）。
// ============================================================
(function () {
  "use strict";
  // 五种亲信，每种三张
  const ROLES = {
    steward: { zh: "司库", does: "征税：从国库拿 3 两；能拦别人「借援」" },
    blade:   { zh: "死士", does: "行刺：花 3 两，叫一个人折一位亲信" },
    guard:   { zh: "校尉", does: "截银：从一个人手里拿走 2 两；能拦别人对自己截银" },
    envoy:   { zh: "使臣", does: "换人：从牌堆摸两张，和手里的一起挑，留下原来那么多张；能拦别人对自己截银" },
    consort: { zh: "贵妃", does: "能拦别人对自己行刺" }
  };
  const ROLE_KEYS = Object.keys(ROLES);
  // 一手能做的事。claim＝要冒认哪位亲信；blockBy＝谁能拦；target＝要不要指一个人；cost＝先付多少
  const ACTIONS = {
    income:  { zh: "俸禄", line: "拿 1 两，谁也拦不住" },
    aid:     { zh: "借援", line: "拿 2 两；自称司库的人能拦", blockBy: ["steward"], blockAny: true },
    coup:    { zh: "政变", line: "花 7 两，指一个人折一位亲信，谁也拦不住", target: true, cost: 7 },
    tax:     { zh: "征税", line: "自称司库，拿 3 两", claim: "steward" },
    kill:    { zh: "行刺", line: "自称死士，花 3 两叫一个人折一位亲信；被指的人可以自称贵妃拦下；这 3 两付出去就不退", claim: "blade", target: true, cost: 3, blockBy: ["consort"] },
    steal:   { zh: "截银", line: "自称校尉，从一个人手里拿走 2 两；被指的人可以自称校尉或使臣拦下", claim: "guard", target: true, blockBy: ["guard", "envoy"] },
    swap:    { zh: "换人", line: "自称使臣，从牌堆摸两张，挑完放回去两张", claim: "envoy" }
  };
  const ACTION_KEYS = Object.keys(ACTIONS);
  const START_COINS = 2, MUST_COUP = 10;

  function shuffle(a, rnd) { const r = a.slice(), f = rnd || Math.random; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); const x = r[i]; r[i] = r[j]; r[j] = x; } return r; }
  function roleZh(r) { return (ROLES[r] || {}).zh || r; }
  function alive(p) { return !!p && p.cards.some(function (c) { return !c.up; }); }
  function hidden(p) { return p.cards.filter(function (c) { return !c.up; }); }
  function idxOf(s, key) { return s.players.findIndex(function (p) { return p.key === key; }); }
  function pOf(s, key) { return s.players[idxOf(s, key)] || null; }
  function aliveList(s) { return s.players.filter(alive); }
  // 从某一座的下一座起，顺时针排一圈（不含自己）：谁先开口算谁的
  function orderFrom(s, idx) { const out = []; for (let i = 1; i < s.players.length; i++) out.push(s.players[(idx + i) % s.players.length]); return out; }

  // players：[{ key, name, isUser, isNpc, engineer, persona }]
  function newGame(players, rnd) {
    const deck = shuffle([].concat.apply([], ROLE_KEYS.map(function (r) { return [r, r, r]; })), rnd);
    const ps = players.map(function (p) {
      return Object.assign({}, p, { coins: START_COINS, cards: [{ role: deck.pop(), up: false }, { role: deck.pop(), up: false }] });
    });
    const first = Math.floor((rnd || Math.random)() * ps.length);
    const s = { id: "coup_" + Date.now().toString(36), status: "playing", players: ps, deck: deck, turn: first, turnNo: 1, phase: "action", pending: null, losses: [], log: [], out: [], winner: null, stats: { caught: 0, wrong: 0 } };
    s.log.push({ t: "sys", text: "开局：每人两位亲信、" + START_COINS + " 两银子。" + ps[first].name + " 先手。" });
    return s;
  }

  // ---- 这一手能做什么 ----
  function legalActions(s, key) {
    const i = idxOf(s, key), p = s.players[i];
    if (!p || !alive(p) || s.phase !== "action" || s.turn !== i || s.status !== "playing") return [];
    const targets = aliveList(s).filter(function (x) { return x.key !== key; }).map(function (x) { return x.key; });
    if (p.coins >= MUST_COUP) return [{ act: "coup", targets: targets }];
    return ACTION_KEYS.filter(function (a) { return !ACTIONS[a].cost || p.coins >= ACTIONS[a].cost; }).map(function (a) {
      const o = { act: a };
      if (ACTIONS[a].target) o.targets = targets;
      return o;
    });
  }
  function isLegal(s, key, a) {
    if (!a || !ACTIONS[a.act]) return false;
    const l = legalActions(s, key).find(function (x) { return x.act === a.act; });
    if (!l) return false;
    if (ACTIONS[a.act].target) return l.targets.indexOf(a.target) >= 0;
    return true;
  }
  function logLine(s, e) { s.log.push(e); if (s.log.length > 400) s.log.splice(0, s.log.length - 400); }

  // 出手。a：{ act, target, say }。不合法就抛错——调用方先过 sanitizeAction
  function act(s, a) {
    const p = s.players[s.turn];
    if (!isLegal(s, p.key, a)) throw new Error("这一手不合规矩");
    const A = ACTIONS[a.act], tg = A.target ? pOf(s, a.target) : null;
    if (A.cost) p.coins -= A.cost;
    s.pending = { actor: p.key, act: a.act, target: tg ? tg.key : null, claim: A.claim || null, answers: {}, n: s.turnNo };
    const words = p.name + (A.claim ? " 自称" + roleZh(A.claim) + "，" : " ") + A.zh + (tg ? "，指向 " + tg.name : "")
      + (a.act === "income" ? "，+1 两" : a.act === "aid" ? "，想拿 2 两" : a.act === "tax" ? "，想拿 3 两" : a.act === "coup" ? "（付 7 两）" : a.act === "kill" ? "（付 3 两）" : "");
    logLine(s, { t: "act", key: p.key, act: a.act, claim: A.claim || null, target: tg ? tg.key : null, text: words, say: String(a.say || "").trim().slice(0, 200) });
    if (A.claim) { s.phase = "challenge"; return s; }
    if (A.blockBy) { s.phase = "block"; return s; }
    return resolve(s);
  }

  // ---- 三道口子：谁能开口、能说什么 ----
  // 质疑这一手：除了出手的人，还活着的都能；拦：借援谁都能拦，行刺／截银只有被指的那个人；质疑拦截：除了拦的人都能
  function windowSeats(s) {
    const pd = s.pending; if (!pd) return [];
    if (s.phase === "challenge") return orderFrom(s, idxOf(s, pd.actor)).filter(alive).map(function (p) { return p.key; });
    if (s.phase === "block") {
      const A = ACTIONS[pd.act];
      if (A.blockAny) return orderFrom(s, idxOf(s, pd.actor)).filter(alive).map(function (p) { return p.key; });
      const tg = pOf(s, pd.target); return tg && alive(tg) ? [tg.key] : [];
    }
    if (s.phase === "blockChallenge") return orderFrom(s, idxOf(s, pd.blocker)).filter(alive).map(function (p) { return p.key; });
    return [];
  }
  function blockRoles(s) { const pd = s.pending; return pd && ACTIONS[pd.act] && ACTIONS[pd.act].blockBy ? ACTIONS[pd.act].blockBy.slice() : []; }
  // 一座回的话收成合法的：质疑口子里只认 challenge／pass，拦的口子里只认 block（而且得是能拦这一手的身份）／pass。认不出的一律当「不吭声」
  function legalAnswer(s, key, ans) {
    const a = ans || {}, say = String(a.say || "").trim().slice(0, 200);
    if (windowSeats(s).indexOf(key) < 0) return null;
    const c = String(a.choice || a.kind || "").toLowerCase();
    if ((s.phase === "challenge" || s.phase === "blockChallenge") && c === "challenge") return { choice: "challenge", say: say };
    if (s.phase === "block" && c === "block") {
      const rs = blockRoles(s), r = rs.indexOf(a.role) >= 0 ? a.role : rs.find(function (x) { return roleZh(x) === a.role; });
      if (r) return { choice: "block", role: r, say: say };
    }
    return { choice: "pass", say: say };
  }
  function answer(s, key, ans) { const v = legalAnswer(s, key, ans); if (v) s.pending.answers[key] = v; return v; }
  function waitingOn(s) { return windowSeats(s).filter(function (k) { return !s.pending.answers[k]; }); }

  // 所有人都回过了，结这道口子：按座次从出手的人下家数起，第一个质疑／拦的人算数
  function closeWindow(s) {
    const pd = s.pending, seats = windowSeats(s);
    seats.forEach(function (k) { if (!pd.answers[k]) pd.answers[k] = { choice: "pass", say: "" }; });
    // 不吭声但说了话的也留一句在桌上（质疑、拦的那一句跟着那一条记）
    const sayers = seats.filter(function (k) { return pd.answers[k].say && pd.answers[k].choice === "pass"; });
    sayers.forEach(function (k) { logLine(s, { t: "say", key: k, text: "", say: pd.answers[k].say }); });
    if (s.phase === "challenge") {
      const who = seats.find(function (k) { return pd.answers[k].choice === "challenge"; }), said = who ? pd.answers[who].say : "";
      pd.answers = {};
      if (!who) { logLine(s, { t: "sys", text: "没人质疑。" }); return afterClaimStands(s); }
      return challenge(s, who, pd.actor, pd.claim, "action", said);
    }
    if (s.phase === "block") {
      const who = seats.find(function (k) { return pd.answers[k].choice === "block"; });
      if (!who) { pd.answers = {}; return resolve(s); }
      const a = pd.answers[who];
      pd.blocker = who; pd.blockRole = a.role; pd.answers = {};
      logLine(s, { t: "block", key: who, role: a.role, text: pOf(s, who).name + " 自称" + roleZh(a.role) + "，拦下这一手", say: a.say });
      s.phase = "blockChallenge"; return s;
    }
    if (s.phase === "blockChallenge") {
      const who = seats.find(function (k) { return pd.answers[k].choice === "challenge"; }), said = who ? pd.answers[who].say : "";
      pd.answers = {};
      if (!who) { logLine(s, { t: "sys", text: "没人质疑，" + ACTIONS[pd.act].zh + "被拦下了。" }); return endTurn(s); }
      return challenge(s, who, pd.blocker, pd.blockRole, "block", said);
    }
    return s;
  }

  // 质疑：被质疑的人真有这位亲信 → 亮出来洗回牌堆、换一张新的，质疑的人折一位；没有 → 被质疑的人折一位
  function challenge(s, by, claimant, role, what, said) {
    const pd = s.pending, cp = pOf(s, claimant), bp = pOf(s, by);
    // 先记质疑这一句（台词是在质疑口子里说的）
    logLine(s, { t: "challenge", key: by, text: bp.name + " 质疑 " + cp.name + " 不是" + roleZh(role), say: String(said || "") });
    const card = cp.cards.find(function (c) { return !c.up && c.role === role; });
    if (card) {
      // 亮出来、洗回去、换一张——新换的那张谁也不知道
      s.deck.push(card.role); s.deck = shuffle(s.deck); card.role = s.deck.pop();
      logLine(s, { t: "reveal", key: claimant, role: role, text: cp.name + " 亮出了" + roleZh(role) + "，洗回牌堆另摸一张。" + bp.name + " 质疑错了，要折一位亲信。" });
      s.stats.wrong++;
      pd.then = what === "action" ? "claimStands" : "blockStands";
      queueLoss(s, by, "质疑错了");
    } else {
      logLine(s, { t: "reveal", key: claimant, role: role, text: cp.name + " 拿不出" + roleZh(role) + "，被拆穿了，要折一位亲信。" });
      s.stats.caught++;
      pd.then = what === "action" ? "endTurn" : "resolve";
      queueLoss(s, claimant, "被拆穿");
    }
    return flush(s);
  }
  // 冒认没被质疑、或质疑的人错了：看这一手能不能拦
  function afterClaimStands(s) {
    const pd = s.pending, A = ACTIONS[pd.act];
    if (A.target && !alive(pOf(s, pd.target))) return endTurn(s);
    if (A.blockBy && windowSeats(Object.assign({}, s, { phase: "block" })).length) { s.phase = "block"; return s; }
    return resolve(s);
  }

  // ---- 折亲信 ----
  function queueLoss(s, key, why) { s.losses.push({ key: key, why: why }); }
  // 一个个处理：只剩一张的直接翻；两张的停下来等 TA 挑
  function flush(s) {
    while (s.losses.length) {
      const l = s.losses[0], p = pOf(s, l.key);
      if (!p || !alive(p)) { s.losses.shift(); continue; }
      const hs = hidden(p);
      if (hs.length === 1) { s.losses.shift(); reveal(s, p, hs[0]); continue; }
      s.phase = "lose"; s.loseKey = p.key; return s;
    }
    s.loseKey = null;
    return cont(s);
  }
  function reveal(s, p, card) {
    card.up = true;
    logLine(s, { t: "lose", key: p.key, role: card.role, text: p.name + " 折了一位亲信：" + roleZh(card.role) + (alive(p) ? "" : "。" + p.name + " 出局。") });
    if (!alive(p)) { s.out.push(p.key); }
  }
  // 要折亲信的人挑一张（role）。挑的不对就翻第一张暗牌
  function loseCard(s, key, role) {
    if (s.phase !== "lose" || s.loseKey !== key) throw new Error("现在不是 TA 折亲信");
    const p = pOf(s, key), hs = hidden(p), c = hs.find(function (x) { return x.role === role; }) || hs[0];
    s.losses.shift(); reveal(s, p, c);
    return flush(s);
  }
  // 折完亲信以后接着往下走
  function cont(s) {
    if (aliveList(s).length <= 1) return finish(s);
    const pd = s.pending, then = pd && pd.then; if (pd) pd.then = null;
    if (then === "claimStands") return afterClaimStands(s);
    if (then === "blockStands") { logLine(s, { t: "sys", text: ACTIONS[pd.act].zh + "被拦下了。" }); return endTurn(s); }
    if (then === "resolve") return resolve(s);
    return endTurn(s);
  }

  // ---- 这一手生效 ----
  function resolve(s) {
    const pd = s.pending, p = pOf(s, pd.actor), tg = pd.target ? pOf(s, pd.target) : null;
    if (!alive(p) && pd.act !== "coup") return endTurn(s);
    if (pd.act === "income") { p.coins += 1; return endTurn(s); }
    if (pd.act === "aid") { p.coins += 2; logLine(s, { t: "sys", text: p.name + " 拿到 2 两。" }); return endTurn(s); }
    if (pd.act === "tax") { p.coins += 3; logLine(s, { t: "sys", text: p.name + " 征到 3 两。" }); return endTurn(s); }
    if (pd.act === "steal") {
      if (!tg || !alive(tg)) return endTurn(s);
      const n = Math.min(2, tg.coins); tg.coins -= n; p.coins += n;
      logLine(s, { t: "sys", text: p.name + " 从 " + tg.name + " 手里截走 " + n + " 两。" }); return endTurn(s);
    }
    if (pd.act === "kill" || pd.act === "coup") {
      if (!tg || !alive(tg)) return endTurn(s);
      pd.then = "endTurn"; queueLoss(s, tg.key, pd.act === "coup" ? "政变" : "行刺"); return flush(s);
    }
    if (pd.act === "swap") {
      const draw = [s.deck.pop(), s.deck.pop()].filter(Boolean);
      pd.pool = hidden(p).map(function (c) { return c.role; }).concat(draw); pd.keep = hidden(p).length;
      s.phase = "exchange"; return s;
    }
    return endTurn(s);
  }
  // 换人：从 pool 里挑 keep 张留下（roles 数组），其余洗回牌堆。挑得不对就留原来那几张
  function exchange(s, key, roles) {
    const pd = s.pending, p = pOf(s, key);
    if (s.phase !== "exchange" || pd.actor !== key) throw new Error("现在不是 TA 换人");
    const pool = pd.pool.slice(), keep = [];
    (roles || []).forEach(function (r) { const i = pool.indexOf(r); if (i >= 0 && keep.length < pd.keep) { keep.push(r); pool.splice(i, 1); } });
    if (keep.length !== pd.keep) { pool.splice(0, pool.length); pd.pool.forEach(function (r) { pool.push(r); }); keep.length = 0;
      hidden(p).forEach(function (c) { keep.push(c.role); pool.splice(pool.indexOf(c.role), 1); }); }
    hidden(p).forEach(function (c, i) { c.role = keep[i]; });
    s.deck = shuffle(s.deck.concat(pool));
    logLine(s, { t: "sys", text: p.name + " 换过了人，放回去 " + pool.length + " 张。" });
    pd.pool = null;
    return endTurn(s);
  }
  function endTurn(s) {
    if (aliveList(s).length <= 1) return finish(s);
    s.pending = null; s.losses = []; s.loseKey = null; s.phase = "action";
    let i = s.turn; do { i = (i + 1) % s.players.length; } while (!alive(s.players[i]));
    s.turn = i; s.turnNo++;
    return s;
  }
  function finish(s) {
    const w = aliveList(s)[0];
    s.status = "done"; s.phase = "done"; s.winner = w ? w.key : null; s.pending = null; s.losses = []; s.loseKey = null;
    logLine(s, { t: "sys", text: (w ? w.name + " 握着最后的亲信，赢了。" : "没人站到最后。") });
    return s;
  }
  // 现在该谁拿主意：{ kind: "action"|"window"|"lose"|"exchange"|"done", keys }
  function needs(s) {
    if (s.status === "done") return { kind: "done", keys: [] };
    if (s.phase === "action") return { kind: "action", keys: [s.players[s.turn].key] };
    if (s.phase === "lose") return { kind: "lose", keys: [s.loseKey] };
    if (s.phase === "exchange") return { kind: "exchange", keys: [s.pending.actor] };
    return { kind: "window", keys: waitingOn(s) };
  }

  // ---- 本地牌手：NPC 每一手、模型回不上来／回得不合规矩时的兜底 ----
  //   soft：放水局，别冲着真人去
  function seen(s, key, role) {
    const me = pOf(s, key); let n = 0;
    s.players.forEach(function (p) { p.cards.forEach(function (c) { if (c.up && c.role === role) n++; }); });
    if (me) me.cards.forEach(function (c) { if (!c.up && c.role === role) n++; });
    return n;
  }
  function has(p, role) { return hidden(p).some(function (c) { return c.role === role; }); }
  function pickTarget(s, key, soft, by) {
    const opp = aliveList(s).filter(function (x) { return x.key !== key && !(soft && x.isUser && aliveList(s).length > 2); });
    const pool = opp.length ? opp : aliveList(s).filter(function (x) { return x.key !== key; });
    return pool.slice().sort(by || function (a, b) { return hidden(b).length - hidden(a).length || b.coins - a.coins; })[0];
  }
  function botAction(s, key, rnd, soft) {
    const r = rnd || Math.random, p = pOf(s, key), legal = legalActions(s, key).map(function (x) { return x.act; });
    if (!legal.length) return null;
    if (legal.indexOf("coup") >= 0 && (p.coins >= MUST_COUP || p.coins >= 7)) return { act: "coup", target: pickTarget(s, key, soft).key };
    if (legal.indexOf("kill") >= 0 && has(p, "blade")) return { act: "kill", target: pickTarget(s, key, soft).key };
    if (has(p, "steward")) return { act: "tax" };
    const rich = pickTarget(s, key, soft, function (a, b) { return b.coins - a.coins; });
    if (has(p, "guard") && rich && rich.coins >= 2) return { act: "steal", target: rich.key };
    if (has(p, "envoy") && r() < .5) return { act: "swap" };
    if (r() < .25) return { act: "tax" };   // 诈一手
    return { act: r() < .5 ? "aid" : "income" };
  }
  function botAnswer(s, key, rnd, soft) {
    const r = rnd || Math.random, pd = s.pending, me = pOf(s, key);
    if (s.phase === "challenge" || s.phase === "blockChallenge") {
      const claimant = pOf(s, s.phase === "challenge" ? pd.actor : pd.blocker), role = s.phase === "challenge" ? pd.claim : pd.blockRole;
      if (soft && claimant.isUser) return { choice: "pass" };
      const k = seen(s, key, role);
      const atMe = s.phase === "challenge" && pd.target === key && (pd.act === "kill");
      const p = k >= 3 ? 1 : k === 2 ? .45 : atMe && hidden(me).length === 1 && !has(me, "consort") ? .5 : .08;
      return { choice: r() < p ? "challenge" : "pass" };
    }
    if (s.phase === "block") {
      const rs = blockRoles(s), own = rs.find(function (x) { return has(me, x); });
      if (own) return { choice: "block", role: own };
      if (pd.act === "kill" && hidden(me).length === 1 && r() < .6) return { choice: "block", role: "consort" };   // 横竖要死，诈一手
      if (pd.act === "steal" && r() < .15) return { choice: "block", role: rs[0] };
      return { choice: "pass" };
    }
    return { choice: "pass" };
  }
  const KEEP_ORDER = ["blade", "steward", "consort", "guard", "envoy"];
  function botLose(s, key) { const hs = hidden(pOf(s, key)).map(function (c) { return c.role; }); return hs.slice().sort(function (a, b) { return KEEP_ORDER.indexOf(b) - KEEP_ORDER.indexOf(a); })[0]; }
  function botKeep(s, key) { const pd = s.pending; return pd.pool.slice().sort(function (a, b) { return KEEP_ORDER.indexOf(a) - KEEP_ORDER.indexOf(b); }).slice(0, pd.keep); }

  // ---- 模型回的话收成合法的 ----
  function keyByName(s, v) {
    const x = String(v == null ? "" : v).trim(); if (!x) return null;
    const p = s.players.find(function (q) { return q.key === x; }) || s.players.find(function (q) { return q.name === x; }) || s.players.find(function (q) { return x.indexOf(q.name) >= 0; });
    return p ? p.key : null;
  }
  function actKey(v) {
    const x = String(v == null ? "" : v).trim();
    if (ACTIONS[x]) return x;
    return ACTION_KEYS.find(function (k) { return ACTIONS[k].zh === x || x.indexOf(ACTIONS[k].zh) >= 0; }) || null;
  }
  // 一手：认不出、不合规矩 → 本地牌手替它出一手合法的（台词照留）
  function sanitizeAction(s, key, raw, rnd, soft) {
    const o = raw || {}, a = { act: actKey(o.act || o.action), target: keyByName(s, o.target), say: sayOf(o.say) };
    if (isLegal(s, key, a)) return { act: a.act, target: ACTIONS[a.act].target ? a.target : null, say: a.say, ok: true };
    const fb = botAction(s, key, rnd, soft) || {};
    return Object.assign({}, fb, { say: a.say, ok: false });
  }
  function sayOf(v) { return (Array.isArray(v) ? v : [v]).map(function (x) { return String(x == null ? "" : x).trim(); }).filter(Boolean).join(" ").slice(0, 200); }
  // 一道口子里几座一起回：{ answers: [{ name, choice, role, say }] } → { key: answer }；没回的那几座不填（调用方再走兜底）
  function sanitizeWindow(s, raw, keys) {
    const list = raw && Array.isArray(raw.answers) ? raw.answers : Array.isArray(raw) ? raw : [];
    const out = {};
    list.forEach(function (x) {
      const k = keyByName(s, x && (x.name || x.key)); if (!k || keys.indexOf(k) < 0 || out[k]) return;
      const role = ROLE_KEYS.indexOf(x.role) >= 0 ? x.role : ROLE_KEYS.find(function (r) { return roleZh(r) === String(x.role || "").trim(); });
      out[k] = legalAnswer(s, k, { choice: x.choice, role: role, say: sayOf(x.say) });
    });
    return out;
  }

  // ---- 一座看得见的东西（拼提示词只从这里拿）----
  function cardsLine(p) { return p.cards.map(function (c) { return c.up ? "已折：" + roleZh(c.role) : "暗牌"; }).join("、"); }
  function publicBoard(s) {
    return s.players.map(function (p) {
      return "· " + p.name + "：" + p.coins + " 两，" + (alive(p) ? "还握着 " + hidden(p).length + " 位亲信" : "已出局") + "（" + cardsLine(p) + "）";
    }).join("\n");
  }
  function historyText(s, max) {
    const nm = function (k) { const p = pOf(s, k); return p ? p.name : ""; };
    return s.log.slice(-(max || 40)).map(function (e) {
      const said = e.say ? (e.text ? "，" : "") + nm(e.key) + "说：「" + e.say + "」" : "";
      return "· " + (e.text || "") + said;
    }).join("\n") || "（刚开局）";
  }
  function viewFor(s, key) {
    const me = pOf(s, key);
    return "【你手里的亲信（只有你自己知道）】" + me.cards.map(function (c) { return roleZh(c.role) + (c.up ? "（已折，大家都看见了）" : ""); }).join("、")
      + "\n【你的银子】" + me.coins + " 两"
      + "\n【桌上】牌堆里还剩 " + s.deck.length + " 张。\n" + publicBoard(s)
      + "\n【到现在为止桌上发生的事】\n" + historyText(s);
  }
  const RULES = "「政变」的规矩：每人扣着两张亲信，五种亲信各三张——"
    + ROLE_KEYS.map(function (r) { return roleZh(r) + "（" + ROLES[r].does + "）"; }).join("；")
    + "。\n每一手可以：" + ACTION_KEYS.map(function (a) { return ACTIONS[a].zh + "（" + ACTIONS[a].line + "）"; }).join("；")
    + "。手里有 " + MUST_COUP + " 两以上这一手只能政变。\n冒认哪位亲信不用真握着它，谁都可以说谎。别人自称某位亲信时，任何人都可以质疑：真握着就亮出来洗回牌堆换一张，质疑的人折一位亲信；拿不出就是他自己折一位，这一手也作废。拦也是一样，自称的身份照样能被质疑。"
    + "亲信全折光就出局，最后还握着亲信的人赢。";
  function seatName(s, k) { const p = pOf(s, k); return p ? p.name : ""; }
  // 轮到这一座出手
  function actionPrompt(o) {
    const s = o.state, me = pOf(s, o.key), legal = legalActions(s, o.key);
    const opts = legal.map(function (l) {
      return "- " + ACTIONS[l.act].zh + (l.targets ? "（指一个人：" + l.targets.map(function (k) { return seatName(s, k); }).join("、") + "）" : "");
    }).join("\n");
    return (o.rules || "") + (o.who || "") + "你正在和大家玩「政变」，你就是坐在桌边的 " + me.name + "，这一手你自己拿主意。\n" + RULES
      + (o.easy && o.uName ? "\n这一局你想让着 " + o.uName + " 一点：少冲着她去。" : "")
      + "\n\n" + viewFor(s, o.key)
      + "\n\n【这一手你能做的】\n" + opts
      + "\n\n照你这个人会怎么玩来：敢不敢冒认、诈得多狠、记不记仇，都是你自己的脾气。say 是你出这一手时当着全桌说的一句，可以虚张声势、可以装老实、可以挑衅；别把手里真正的牌说漏。" + (o.sayFree || "")
      + "\n只输出 JSON：{\"act\":\"上面列的一手的名字\",\"target\":\"要指的人名，不用指就留空\",\"say\":\"你说的那句\"}";
  }
  // 一道口子：几座一起回。keys 是要回话的那几座（不含真人）；whoOf(key) 给那一座的人设
  function windowPrompt(o) {
    const s = o.state, pd = s.pending, keys = o.keys || [];
    let what = "";
    const A = ACTIONS[pd.act];
    if (s.phase === "challenge") what = seatName(s, pd.actor) + " 自称" + roleZh(pd.claim) + "，要" + A.zh + (pd.target ? "，指向 " + seatName(s, pd.target) : "") + "。现在每个人可以选：质疑（challenge）他不是" + roleZh(pd.claim) + "，或者不质疑（pass）。";
    else if (s.phase === "block") what = seatName(s, pd.actor) + " 要" + A.zh + (pd.target ? "，指向 " + seatName(s, pd.target) : "") + "。能拦的人可以选：自称" + blockRoles(s).map(roleZh).join("或") + "拦下（block，role 写你自称的那一位），或者不拦（pass）。";
    else if (s.phase === "blockChallenge") what = seatName(s, pd.blocker) + " 自称" + roleZh(pd.blockRole) + "，拦下了 " + seatName(s, pd.actor) + " 的" + A.zh + "。现在每个人可以选：质疑（challenge）他不是" + roleZh(pd.blockRole) + "，或者不质疑（pass）。";
    const seats = keys.map(function (k) {
      const p = pOf(s, k);
      return "■ " + p.name + (o.whoOf ? o.whoOf(k) : "")
        + "\n   手里的亲信（只有 TA 自己知道）：" + p.cards.map(function (c) { return roleZh(c.role) + (c.up ? "（已折）" : ""); }).join("、") + "；银子 " + p.coins + " 两";
    }).join("\n");
    return (o.rules || "") + "你在替「政变」桌上的几个人各自拿主意、各说一句。每个人只知道自己手里那两张，别拿别人的牌去替 TA 算。\n" + RULES
      + (o.easy && o.uName ? "\n这一局大家想让着 " + o.uName + " 一点：没把握就别冲着她质疑。" : "")
      + "\n\n【桌上】牌堆里还剩 " + s.deck.length + " 张。\n" + publicBoard(s)
      + "\n【到现在为止桌上发生的事】\n" + historyText(s)
      + "\n\n【眼下】" + what
      + "\n\n【这次要回话的人】\n" + seats
      + "\n\n每个人照自己的脾气和真实水平来：会算的人看桌上已经亮过几张、自己手里有几张来判断；冲动的人凭一口气。say 是 TA 这一刻当着全桌说的一句，质疑、拦、或者不吭声都可以说，也可以不说；别把自己手里的牌说漏。" + (o.sayFree || "")
      + "\n只输出 JSON：{\"answers\":[{\"name\":\"人名\",\"choice\":\"challenge / block / pass\",\"role\":\"拦的时候自称的那一位，不拦留空\",\"say\":\"TA 说的那句\"}]}";
  }

  // ---- 打完：战报 ----
  function recap(s, uName) {
    const nm = function (k) { const p = pOf(s, k); return p ? (p.isUser ? (uName || "她") : p.name) : ""; };
    const w = pOf(s, s.winner);
    const out = s.out.map(nm).filter(Boolean);
    return "一起玩了一局「政变」，过了 " + s.turnNo + " 手，" + (w ? nm(w.key) + " 握着最后的亲信赢了" : "没人站到最后") + "。"
      + (out.length ? "出局的先后：" + out.join("、") + "。" : "")
      + "这局拆穿了 " + s.stats.caught + " 次冒认，质疑错了 " + s.stats.wrong + " 次。";
  }
  function procLines(s) {
    return s.log.filter(function (e) { return e.t === "act" || e.t === "block" || e.t === "reveal" || e.t === "lose"; }).slice(-30).map(function (e) { return e.text; });
  }

  const CoupCore = { ROLES: ROLES, ROLE_KEYS: ROLE_KEYS, ACTIONS: ACTIONS, ACTION_KEYS: ACTION_KEYS, START_COINS: START_COINS, MUST_COUP: MUST_COUP,
    roleZh: roleZh, alive: alive, hidden: hidden, newGame: newGame, legalActions: legalActions, isLegal: isLegal, act: act,
    windowSeats: windowSeats, blockRoles: blockRoles, legalAnswer: legalAnswer, answer: answer, waitingOn: waitingOn, closeWindow: closeWindow,
    loseCard: loseCard, exchange: exchange, needs: needs, botAction: botAction, botAnswer: botAnswer, botLose: botLose, botKeep: botKeep,
    sanitizeAction: sanitizeAction, sanitizeWindow: sanitizeWindow, viewFor: viewFor, publicBoard: publicBoard, historyText: historyText,
    actionPrompt: actionPrompt, windowPrompt: windowPrompt, recap: recap, procLines: procLines, RULES: RULES };
  if (typeof window !== "undefined") window.CoupCore = CoupCore;
  if (typeof module === "object" && module.exports) module.exports = CoupCore;
})();
