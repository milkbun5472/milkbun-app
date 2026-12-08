// 联机房间：情书、花火、政变、传画本（她 2026-12-06 要的四盒）
//
// 接在 netroom-games.js 那张 ADAPTERS 表上，接口一样（文件头那一段）。规则一律是单机那一份核心
// （LoveLetterCore、HanabiCore、CoupCore、ChuanhuaCore），这里只管：庄那台拿全局、公开那份 view 挑字段、
// 每个座位自己那份 priv、角色（带 TA 来的那台、TA 自己的线路）和 NPC（庄那台、本地牌手）怎么出手。
//   · 情书：手牌、偷看／比牌／试探／听墙根看到的、确定知道谁手里是什么，只进那一座的 priv；
//           听墙根、闭门打完那一下（挑哪张放上面／留哪张）真人在自己那台挑，角色和 NPC 当场照「大／小」挑完。
//   · 花火：倒过来的私密——自己的牌自己看不见。公开那份一张牌面都不带（连牌的编号也不带：编号是按颜色和数排的），
//           只带每张牌被提示过什么（提示是当众说的）；每个座位的 priv 是【别人】手里的牌。
//   · 政变：每人两张亲信只进自己那份；质疑／拦／质疑拦截那几道口子，能开口的几座同时回（turns／waiting），
//           谁回了什么等口子结了才亮；换人时摸上来那几张只给换人的那一座。
//   · 传画本：大家同时画／猜（turns／waiting／roundOf，跟心有灵犀一样）；每个座位的 priv 只有这一轮拿到的那一页；
//           传完一圈以后由开局的人一页页翻（座位 -1 那一手），翻到哪儿公开那份才带到哪儿；最后大家同时投票。
// 牌桌界面复用单机那几块：座位圈、记录、牌面（LLCard／HanabiCard／CoupCard）、桌面中间那块、规则那一折、画纸。
// 已知漏洞（设计单写过）：庄那台手机上有全部信息；帮人转发的那台技术上看得到经过它的 priv。熟人之间玩，防不了改代码的人。
(function (root) {
  "use strict";
  const NC = root.NetGameCore; if (!NC) return;
  const ADAPTERS = NC.ADAPTERS, nmOf = NC.nmOf, charWho = NC.charWho, NPC_WHO = NC.NPC_WHO;
  const GS = () => root.GameShared || null;
  const cut = (v, n) => String(v == null ? "" : v).slice(0, n);
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const clone = o => JSON.parse(JSON.stringify(o));
  const arr = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
  const seatKey = i => "s" + i;
  const seatOfKey = k => { const m = /^s(\d+)$/.exec(String(k || "")); return m ? +m[1] : -1; };
  const cleanKey = (k, n) => { const i = seatOfKey(k); return i >= 0 && i < (n || 12) ? seatKey(i) : ""; };
  const playersOf = inv => inv.seats.map((s, i) => ({ key: seatKey(i), name: nmOf(inv, i), isUser: s.kind === "user", isNpc: s.kind === "npc" }));
  const json = raw => (root.extractJSON ? root.extractJSON(String(raw || "")) : null) || {};
  const sayOf = (j, ctx) => (ctx && ctx.opts && ctx.opts.talk === false) || !GS().sayList ? "" : cut(GS().sayList(j && j.say).join(" "), 160).trim();
  const whoText = who => "\n\n【你是】" + who.name + (who.persona ? "\n" + cut(who.persona, 1800) : "");
  const cleanLog = (a, n) => arr(a, 400).slice(-(n || 60)).map(x => ({ kind: ["sys", "move", "chat", "out"].indexOf(x && x.kind) >= 0 ? x.kind : "move", player: cut(x && x.player, 4), text: cut(x && x.text, 400) }));
  // 一手里顺口说的那句，跟单机一样进记录（座位圈上冒气泡、记录里一行「谁：“…”」）
  const chatLine = (st, i, inv, say) => { const s = cut(say, 160).trim(); if (s) st.log.push({ kind: "chat", player: seatKey(i), text: nmOf(inv, i) + "：“" + s + "”" }); };

  // ───────────── 情书 ─────────────
  const LL = () => root.LoveLetterCore;
  const llCode = c => { const n = int(c, 0, 99, 0); return LL().CODES.indexOf(n) >= 0 ? n : 0; };
  const llCodes = (a, n) => arr(a, n).map(llCode).filter(Boolean);
  // 给本地牌手／提示词拼一份「这个座位眼里的」局面：别人手里一张都没有，只有自己那份
  function llLocal(v, i, pv) {
    const me = seatKey(i), seen = {}; seen[me] = (pv && pv.seen) || []; seen._k = {}; seen._k[me] = (pv && pv.known) || {};
    return { rules: 2, status: "playing", theme: v.theme, roster: v.roster, factions: v.factions, agenda: v.agenda, goal: v.goal, easy: !!v.easy, round: v.round, starter: 0,
      players: v.players.map((p, j) => ({ key: p.key, name: p.name, isUser: false, discards: p.discards.slice(), out: p.out, shield: p.shield, tokens: p.tokens, plants: 0, hand: j === i && pv ? (pv.hand || []).slice() : [] })),
      deck: Array(v.deckN).fill(0), burned: v.burned ? 1 : null, faceUp: v.faceUp.slice(), turn: v.turn, log: v.log.slice(), seen, last: null, pending: null, roundWinners: [], matchWinners: [] };
  }
  ADAPTERS.loveletter = {
    zh: "情书", needPriv: true, mergeNpc: null, sayInMove: "move",
    seatRange: () => ({ min: 2, max: 4 }),
    roundLabel: v => "第 " + Math.max(1, v.round | 0) + " 轮",
    // 「TA的世界」那副牌要照各家角色的人设起名，人设只在各自主人那台：联机一律用宫廷那副
    init(inv, ctx) {
      const cfg = (ctx && ctx.cfg) || {}, th = ["palace", "office", "school"].indexOf(cfg.llTheme) >= 0 ? cfg.llTheme : "palace";
      return LL().newMatch(playersOf(inv), { theme: th, goalMode: cfg.llGoal, easy: inv.mode === "easy" });
    },
    view(st) {
      const L = st.last;
      return { status: st.status, round: st.round, goal: st.goal, theme: st.theme, roster: st.roster, factions: st.factions, agenda: st.agenda, easy: !!st.easy, turn: st.turn,
        deckN: st.deck.length, burned: st.burned != null, faceUp: st.faceUp.slice(),
        players: st.players.map(p => ({ key: p.key, name: p.name, discards: p.discards.slice(), out: p.out, shield: p.shield, tokens: p.tokens, n: p.hand.length })),
        log: st.log.slice(-60), roundWinners: st.roundWinners.slice(), matchWinners: st.matchWinners.slice(), starter: st.starter | 0,
        // 一轮完了才亮手牌（单机也是这时候亮）；正在挑的那一下只说谁在挑、挑哪种，不说是哪两张
        reveal: st.status !== "playing" && st.reveal ? st.reveal.map(r => ({ key: r.key, hand: r.hand.slice() })) : null,
        pending: st.pending ? { kind: st.pending.kind, by: st.pending.by } : null,
        // 比牌那两张只进比牌的两个人那份（seen），公开那份不带
        last: L ? { by: L.by, c: L.c, target: L.target, guess: L.guess, call: L.call, hit: L.hit } : null };
    },
    priv(st, i) {
      const k = seatKey(i), p = st.players[i]; if (!p) return null;
      const pd = st.pending && st.pending.by === k ? { kind: st.pending.kind, cards: st.pending.cards.slice() } : null;
      return { hand: p.hand.slice(), seen: (st.seen[k] || []).slice(-12), known: Object.assign({}, LL().known(st, k)), pending: pd };
    },
    turn: v => v.status === "playing" ? v.turn : -1,
    apply(st, i, mv, ctx) {
      const C = LL(), inv = ctx.inv;
      if (st.status === "matchEnd") return { err: "这一局已经打完了" };
      // 一轮完了：开局的人（座位 -1）点「下一轮」
      if (st.status === "roundEnd") {
        if (i !== -1 || !mv || !mv.next) return { err: "等开局的人开下一轮" };
        const n = clone(st); C.nextRound(n); return { st: n };
      }
      if (i !== st.turn) return { err: "还没轮到这一位" };
      const n = clone(st);
      try {
        if (n.pending) {
          const c = Number(mv && mv.card);
          C.resolve(n, n.pending.cards.indexOf(c) >= 0 ? c : C.pickFor(n, (mv && mv.pick) || "大"));
        } else {
          const m = !mv || mv.pass ? C.botMove(n, i) : { c: Number(mv.c), target: mv.target ? cleanKey(mv.target, n.players.length) : null, guess: mv.guess, call: mv.call, pick: mv.pick, ask: !!mv.ask };
          chatLine(n, i, inv, mv && mv.say);
          C.play(n, m, "");
        }
      } catch (e) { return { err: String((e && e.message) || e) }; }
      return { st: n };
    },
    // NPC：单机那位本地牌手；听墙根／闭门那一下照「大」挑（单机 AI 那一座也是这么挑的）
    npcMove(st, i) { return st.pending ? { pick: "大" } : LL().botMove(st, i) || { pass: true }; },
    // 角色：单机那一份提示词（turnPrompt），只摆这一座自己的手牌、看到过的和桌上公开的；答不上就按规矩替 TA 出
    async charMove(view, i, inv, ctx) {
      const C = LL(), pv = ctx.priv; if (!pv) return { pass: true };
      if (pv.pending) return { pick: "大" };
      const ls = llLocal(view, i, pv);
      if (!ctx.api || !ctx.char) return C.botMove(ls, i) || { pass: true };
      const who = charWho(ctx.char, ctx.opts);
      let j = {};
      try { j = json(await GS().call(ctx.api, GS().voiceRules() + C.turnPrompt({ state: ls, idx: i, who: whoText(who), sayFree: GS().sayFree || "" }), [{ role: "user", content: "轮到你出牌。" }], { tag: "联机·情书" })); } catch (e) { j = {}; }
      const mv = C.parseMove(ls, i, j) || C.botMove(ls, i);
      return mv ? Object.assign({}, mv, { say: sayOf(j, ctx) }) : { pass: true };
    },
    result(st, inv) {
      if (st.status !== "matchEnd") return null;
      const w = st.matchWinners.map(seatOfKey).filter(x => x >= 0);
      return { winners: w, text: LL().recap(st, "她"), replay: { rows: st.players.map(p => p.name + " " + p.tokens + " 封信"), log: st.log.filter(x => x.kind === "sys").slice(-30).map(x => x.text) } };
    },
    cleanReplay: r => ({ rows: arr(r.rows, 12).map(x => cut(x, 120)), log: arr(r.log, 40).map(x => cut(x, 300)) }),
    cleanView(v) {
      const C = LL(), np = Math.min(4, arr(v.players, 4).length);
      const ST = ["playing", "roundEnd", "matchEnd"];
      return { status: ST.indexOf(v.status) >= 0 ? v.status : "playing", round: int(v.round, 0, 999, 1), goal: int(v.goal, 1, 9, 4), theme: cut(v.theme, 12), easy: !!v.easy,
        roster: arr(v.roster, 16).map(x => ({ c: llCode(x && x.c), name: cut(x && x.name, 16), flavor: cut(x && x.flavor, 80), side: x && x.side ? 1 : 0 })),
        factions: [cut((v.factions || [])[0], 8), cut((v.factions || [])[1], 8)], agenda: cut(v.agenda, 12), turn: int(v.turn, 0, 3, 0), deckN: int(v.deckN, 0, 24, 0), burned: !!v.burned,
        faceUp: llCodes(v.faceUp, 3),
        players: arr(v.players, 4).map((p, i) => ({ key: seatKey(i), name: cut(p && p.name, 40), discards: llCodes(p && p.discards, 24), out: !!(p && p.out), shield: !!(p && p.shield), tokens: int(p && p.tokens, 0, 9, 0), n: int(p && p.n, 0, 3, 0) })),
        log: cleanLog(v.log, 60), roundWinners: arr(v.roundWinners, 4).map(k => cleanKey(k, np)).filter(Boolean), matchWinners: arr(v.matchWinners, 4).map(k => cleanKey(k, np)).filter(Boolean), starter: int(v.starter, 0, 3, 0),
        reveal: Array.isArray(v.reveal) ? arr(v.reveal, 4).map(r => ({ key: cleanKey(r && r.key, np), hand: llCodes(r && r.hand, 2) })) : null,
        pending: v.pending ? { kind: v.pending.kind === "keep" ? "keep" : "order", by: cleanKey(v.pending.by, np) } : null,
        last: v.last ? { by: cleanKey(v.last.by, np), c: llCode(v.last.c), target: cleanKey(v.last.target, np) || null, guess: v.last.guess == null ? null : int(v.last.guess, 0, 8, 0), call: v.last.call === "大" || v.last.call === "小" ? v.last.call : null, hit: v.last.hit == null ? null : !!v.last.hit } : null };
    },
    stateText(v, i, inv, pv) {
      const C = LL(), ls = llLocal(v, i >= 0 ? i : 0, i >= 0 ? pv : null);
      return "情书第 " + v.round + " 轮，先攒够 " + v.goal + " 封信的赢。" + C.rulesText(ls).split("\n").slice(-1)[0]
        + "\n" + C.publicView(ls, i >= 0 && pv ? i : -1)
        + (pv && pv.hand && pv.hand.length ? "\n你手里：" + pv.hand.map(c => C.label(ls, c)).join("、") + ((pv.seen || []).length ? "；这一轮你看到过的：" + pv.seen.slice(-4).join(" ") : "") : "")
        + "\n最近：" + v.log.slice(-6).map(x => x.text).join("；")
        + (v.status === "matchEnd" ? "\n这一局打完了。" : v.status === "roundEnd" ? "\n这一轮刚结束，等开局的人开下一轮。" : "\n轮到 " + nmOf(inv, v.turn) + "。");
    }
  };

  // ───────────── 花火 ─────────────
  const HB = () => root.HanabiCore;
  const HB_C = ["R", "Y", "G", "B", "P"];
  const hbCard = c => c && HB_C.indexOf(c.c) >= 0 ? { c: c.c, v: int(c.v, 1, 5, 1) } : null;
  const hbKnow = k => ({ c: k && HB_C.indexOf(k.c) >= 0 ? k.c : null, v: k && k.v ? int(k.v, 1, 5, 1) : null, notC: arr(k && k.notC, 5).filter(x => HB_C.indexOf(x) >= 0), notV: arr(k && k.notV, 5).map(x => int(x, 1, 5, 1)) });
  // 这个座位眼里的局面：别人的牌（priv 里有）照实摆，自己的只有提示过的那几样
  function hbLocal(v, i, pv) {
    const hs = (pv && pv.hands) || {};
    const stacks = {}; HB_C.forEach(c => { stacks[c] = (v.stacks || {})[c] | 0; });
    return { status: "playing", turn: v.turn, clues: v.clues, fuses: v.fuses, stacks, discard: v.discard.slice(), deck: Array(v.deckN).fill(0), finalLeft: v.finalLeft, log: v.log.slice(), last: null,
      players: v.players.map((p, j) => ({ key: p.key, name: p.name, isUser: false, hand: p.know.map((k, s) => j === i ? { c: null, v: null, know: hbKnow(k) } : Object.assign({}, hbCard((hs[j] || [])[s]) || { c: null, v: null }, { know: hbKnow(k) })) })) };
  }
  ADAPTERS.hanabi = {
    zh: "花火", needPriv: true, mergeNpc: null, sayInMove: "move",
    seatRange: () => ({ min: 2, max: 5 }),
    roundLabel: v => "放到 " + HB_C.reduce((a, c) => a + ((v.stacks || {})[c] | 0), 0) + " 分",
    init: inv => HB().newGame(playersOf(inv)),
    view(st) {
      const done = st.status !== "playing";
      return { status: st.status, result: st.result, turn: st.turn, clues: st.clues, fuses: st.fuses, stacks: Object.assign({}, st.stacks), discard: st.discard.map(hbCard), deckN: st.deck.length, finalLeft: st.finalLeft,
        // 每张牌被提示过什么是当众说的，大家都知道；牌面一张都不带
        players: st.players.map(p => ({ key: p.key, name: p.name, n: p.hand.length, know: p.hand.map(c => hbKnow(c.know)) })),
        log: st.log.slice(-60), reveal: done ? st.players.map(p => p.hand.map(hbCard)) : null };
    },
    // 倒过来的：这一座看得见的是【别人】手里的牌；自己那几张只有提示过的那几样（公开那份里就有，这里再给一份方便对位）
    priv(st, i) {
      const hands = {};
      st.players.forEach((p, j) => { if (j !== i) hands[j] = p.hand.map(hbCard); });
      return { hands, mine: (st.players[i] ? st.players[i].hand : []).map(c => hbKnow(c.know)) };
    },
    turn: v => v.status === "playing" ? v.turn : -1,
    apply(st, i, mv, ctx) {
      const H = HB();
      if (st.status !== "playing") return { err: "这一局已经收桌了" };
      if (i !== st.turn) return { err: "还没轮到这一位" };
      const n = clone(st);
      const a = !mv || mv.pass ? H.localMove(n, i) : mv.type === "hint" ? Object.assign({ type: "hint", to: int(mv.to, 0, 4, 0) }, mv.color ? { color: cut(mv.color, 1) } : { value: int(mv.value, 1, 5, 1) }) : { type: mv.type === "discard" ? "discard" : "play", slot: int(mv.slot, 0, 4, 0) };
      try { H.apply(n, i, a); } catch (e) { return { err: String((e && e.message) || e) }; }
      chatLine(n, i, ctx.inv, mv && mv.say);
      return { st: n };
    },
    npcMove: (st, i) => HB().localMove(st, i),
    // 角色：单机那份提示词（HanabiCore.prompt），拼的局面里 TA 自己的牌只有提示过的；答不上、不合规就本地替 TA 出
    async charMove(view, i, inv, ctx) {
      const H = HB(), ls = hbLocal(view, i, ctx.priv);
      if (!ctx.priv) return { pass: true };
      if (!ctx.api || !ctx.char) return H.localMove(ls, i);
      let j = {};
      try { j = json(await GS().call(ctx.api, GS().voiceRules() + whoText(charWho(ctx.char, ctx.opts)) + "\n\n" + H.prompt({ state: ls, seat: i, sayFree: GS().sayFree || "" }), [{ role: "user", content: "轮到你。" }], { tag: "联机·花火" })); } catch (e) { j = {}; }
      const a = H.parseAction(ls, i, j);
      return a ? Object.assign({}, a, { say: sayOf(j, ctx) }) : H.localMove(ls, i);
    },
    result(st, inv) {
      if (st.status === "playing") return null;
      const H = HB(), win = st.result !== "lost";
      return { winners: win ? inv.seats.map((s, i) => i) : [], text: H.recap(st, "她"), replay: { rows: ["桌上：" + H.stacksText(st), "弃牌堆：" + H.discardText(st)], log: st.log.filter(x => x.kind !== "chat").slice(-30).map(x => x.text) } };
    },
    cleanReplay: r => ({ rows: arr(r.rows, 12).map(x => cut(x, 200)), log: arr(r.log, 40).map(x => cut(x, 300)) }),
    cleanView(v) {
      const stacks = {}; HB_C.forEach(c => { stacks[c] = int((v.stacks || {})[c], 0, 5, 0); });
      return { status: ["playing", "done"].indexOf(v.status) >= 0 ? v.status : "playing", result: ["lost", "full", "deck"].indexOf(v.result) >= 0 ? v.result : null, turn: int(v.turn, 0, 4, 0),
        clues: int(v.clues, 0, 8, 8), fuses: int(v.fuses, 0, 3, 0), stacks, discard: arr(v.discard, 50).map(hbCard).filter(Boolean), deckN: int(v.deckN, 0, 50, 0), finalLeft: v.finalLeft == null ? null : int(v.finalLeft, 0, 5, 0),
        players: arr(v.players, 5).map((p, i) => ({ key: seatKey(i), name: cut(p && p.name, 40), n: int(p && p.n, 0, 5, 0), know: arr(p && p.know, 5).map(hbKnow) })),
        log: cleanLog(v.log, 60), reveal: Array.isArray(v.reveal) ? arr(v.reveal, 5).map(h0 => arr(h0, 5).map(hbCard).filter(Boolean)) : null };
    },
    stateText(v, i, inv, pv) {
      const H = HB(), ls = hbLocal(v, i, pv);
      return (v.status !== "playing" ? "花火收桌了。" : "正在玩花火（大家一伙），轮到 " + nmOf(inv, v.turn) + "。")
        + (i >= 0 && pv ? "\n" + H.view(ls, i) : "\n【桌上已经放好的】" + H.stacksText(ls) + "\n【弃牌堆】" + H.discardText(ls) + "\n线索 " + v.clues + "，失误 " + v.fuses)
        + "\n最近：" + v.log.slice(-6).map(x => x.text).join("；");
    }
  };

  // ───────────── 政变 ─────────────
  const CP = () => root.CoupCore;
  const CP_ROLES = ["steward", "blade", "guard", "envoy", "consort"];
  const cpRole = r => CP_ROLES.indexOf(r) >= 0 ? r : "";
  // 现在该谁拿主意：action／lose／exchange 一座，口子里是还没回话的那几座（同时回）
  function cpNeed(st) { const nd = CP().needs(st); return { kind: nd.kind, seats: nd.keys.map(seatOfKey).filter(x => x >= 0) }; }
  // 口子里大家都回了（或者本来就没人能回）：结掉，接着往下
  function cpSettle(s) {
    const C = CP();
    for (let k = 0; k < 20 && s.status === "playing"; k++) { const nd = C.needs(s); if (nd.kind !== "window" || nd.keys.length) break; C.closeWindow(s); }
    return s;
  }
  // 这一座眼里的局面：别人的暗牌一律写成「?」，自己的两张照实
  function cpLocal(v, i, pv) {
    const me = seatKey(i);
    const pd = v.pending ? { actor: v.pending.actor, act: v.pending.act, target: v.pending.target || null, claim: v.pending.claim || null, blocker: v.pending.blocker || undefined, blockRole: v.pending.blockRole || undefined, answers: {}, n: v.turnNo } : null;
    if (pd && pv && pv.pool) { pd.pool = pv.pool.slice(); pd.keep = pv.keep; }
    return { id: "net", status: v.status === "done" ? "done" : "playing", turn: v.turn, turnNo: v.turnNo, phase: v.phase, pending: pd, losses: [], loseKey: v.loseKey || null, deck: Array(v.deckN).fill("?"), out: [], winner: null, stats: { caught: 0, wrong: 0 },
      log: v.log.map(e => ({ t: e.t, key: e.key, text: e.text, say: e.say })),
      players: v.players.map((p, j) => ({ key: p.key, name: p.name, isUser: false, coins: p.coins,
        cards: j === i && pv ? pv.cards.map(c => ({ role: c.role, up: c.up })) : p.up.map(r => ({ role: r, up: true })).concat(Array(p.n).fill(0).map(() => ({ role: "?", up: false }))) })) };
  }
  ADAPTERS.coup = {
    zh: "政变", needPriv: true, mergeNpc: null, sayInMove: "move",
    seatRange: () => ({ min: 3, max: 6 }),
    roundLabel: v => "第 " + Math.max(1, v.turnNo | 0) + " 手",
    init: inv => CP().newGame(playersOf(inv)),
    view(st) {
      const C = CP(), pd = st.pending;
      return { status: st.status, phase: st.phase, turn: st.turn, turnNo: st.turnNo, deckN: st.deck.length, loseKey: st.loseKey || null, winner: st.winner || null,
        players: st.players.map(p => ({ key: p.key, name: p.name, coins: p.coins, up: p.cards.filter(c => c.up).map(c => c.role), n: C.hidden(p).length })),
        // 口子里谁回了什么，等口子结了才亮；这会儿只说谁回过
        pending: pd ? { actor: pd.actor, act: pd.act, target: pd.target || null, claim: pd.claim || null, blocker: pd.blocker || null, blockRole: pd.blockRole || null, answered: Object.keys(pd.answers || {}) } : null,
        need: cpNeed(st), dp: st.dp | 0, log: st.log.slice(-60).map(e => ({ t: e.t, key: e.key || "", text: e.text || "", say: e.say || "" })), stats: Object.assign({}, st.stats) };
    },
    priv(st, i) {
      const p = st.players[i]; if (!p) return null;
      const ex = st.phase === "exchange" && st.pending && st.pending.actor === p.key && st.pending.pool;
      return { cards: p.cards.map(c => ({ role: c.role, up: c.up })), pool: ex ? st.pending.pool.slice() : null, keep: ex ? st.pending.keep : 0 };
    },
    // 庄那台拿的是整局（没有 need），各台拿的是公开那份：两种都认
    turns: v => v.status === "done" ? [] : v.need ? v.need.seats || [] : cpNeed(v).seats,
    waiting(v) { return this.turns(v); },
    turn(v) { const s = this.turns(v); return s.length ? s[0] : -1; },
    // 第几个「该拿主意的地方」：口子里一座一座回话时不变（还没回的别重想），口子结了、换了一手才往前走
    roundOf: v => v.turnNo + ":" + (v.dp | 0),
    apply(st, i, mv, ctx) {
      const C = CP(), inv = ctx.inv, soft = inv.mode === "easy";
      if (st.status === "done") return { err: "这一局已经打完了" };
      const n = clone(st), key = seatKey(i), nd = C.needs(n), m = mv || {};
      if (nd.keys.indexOf(key) < 0) return { err: "还没轮到这一位" };
      const say = cut(m.say, 200).trim();
      try {
        if (nd.kind === "action") {
          const a = m.pass ? C.botAction(n, key, null, soft) : { act: cut(m.act, 10), target: m.target ? cleanKey(m.target, n.players.length) : null };
          if (!a || !C.isLegal(n, key, a)) return { err: "这一手不合规矩" };
          C.act(n, { act: a.act, target: a.target, say });
        } else if (nd.kind === "window") {
          C.answer(n, key, m.pass ? C.botAnswer(n, key, null, soft) : { choice: cut(m.choice, 12), role: cpRole(m.role), say });
        } else if (nd.kind === "lose") {
          C.loseCard(n, key, cpRole(m.role) || C.botLose(n, key));
        } else if (nd.kind === "exchange") {
          C.exchange(n, key, Array.isArray(m.keep) ? m.keep.map(cpRole).filter(Boolean) : C.botKeep(n, key));
        }
      } catch (e) { return { err: String((e && e.message) || e) }; }
      cpSettle(n);
      const nd2 = C.needs(n);
      if (!(nd.kind === "window" && nd2.kind === "window" && n.phase === st.phase)) n.dp = (n.dp | 0) + 1;
      return { st: n };
    },
    // NPC：单机那位本地牌手（放水局别冲着真人去）
    npcMove(st, i, inv) {
      const C = CP(), key = seatKey(i), nd = C.needs(st), soft = inv.mode === "easy";
      if (nd.kind === "action") return C.botAction(st, key, null, soft) || { pass: true };
      if (nd.kind === "window") return C.botAnswer(st, key, null, soft);
      if (nd.kind === "lose") return { role: C.botLose(st, key) };
      if (nd.kind === "exchange") return { keep: C.botKeep(st, key) };
      return { pass: true };
    },
    // 角色：出手、口子里回话用单机那两份提示词（actionPrompt／windowPrompt），TA 只看得到自己那两张；折谁、留谁本地挑（单机也是）
    async charMove(view, i, inv, ctx) {
      const C = CP(), pv = ctx.priv; if (!pv) return { pass: true };
      const ls = cpLocal(view, i, pv), key = seatKey(i), nd = C.needs(ls);
      if (nd.kind === "lose") return { role: C.botLose(ls, key) };
      if (nd.kind === "exchange") return { keep: ls.pending && ls.pending.pool ? C.botKeep(ls, key) : [] };
      if (nd.kind !== "action" && nd.kind !== "window") return { pass: true };
      const local = () => nd.kind === "action" ? C.botAction(ls, key, null, false) || { pass: true } : C.botAnswer(ls, key, null, false);
      if (!ctx.api || !ctx.char) return local();
      const who = charWho(ctx.char, ctx.opts);
      let j = {};
      try {
        const sys = nd.kind === "action" ? C.actionPrompt({ state: ls, key, who: whoText(who) + "\n", rules: GS().voiceRules(), sayFree: GS().sayFree || "" })
          : C.windowPrompt({ state: ls, keys: [key], whoOf: () => "\n   人设：" + cut(who.persona, 300), rules: GS().voiceRules(), sayFree: GS().sayFree || "" });
        j = json(await GS().call(ctx.api, sys, [{ role: "user", content: nd.kind === "action" ? "轮到你出手。" : "大家回话。" }], { tag: "联机·政变" }));
      } catch (e) { j = {}; }
      if (nd.kind === "action") { const a = C.sanitizeAction(ls, key, j, null, false); return a && a.act ? { act: a.act, target: a.target || null, say: ctx.opts && ctx.opts.talk === false ? "" : a.say } : local(); }
      const ans = C.sanitizeWindow(ls, j, [key])[key];
      return ans ? Object.assign({}, ans, { say: ctx.opts && ctx.opts.talk === false ? "" : ans.say }) : local();
    },
    result(st) {
      if (st.status !== "done") return null;
      const C = CP(), w = seatOfKey(st.winner);
      return { winners: w >= 0 ? [w] : [], text: C.recap(st, "她"), replay: { rows: st.players.map(p => p.name + "：" + p.cards.map(c => C.roleZh(c.role) + (c.up ? "（折了）" : "")).join("、")), log: C.procLines(st) } };
    },
    cleanReplay: r => ({ rows: arr(r.rows, 12).map(x => cut(x, 120)), log: arr(r.log, 40).map(x => cut(x, 300)) }),
    cleanView(v) {
      const np = arr(v.players, 6).length, P = v.pending, A = CP().ACTIONS;
      const KINDS = ["action", "window", "lose", "exchange", "done"], PH = ["action", "challenge", "block", "blockChallenge", "lose", "exchange", "done"];
      return { status: v.status === "done" ? "done" : "playing", phase: PH.indexOf(v.phase) >= 0 ? v.phase : "action", turn: int(v.turn, 0, 5, 0), turnNo: int(v.turnNo, 1, 9999, 1), deckN: int(v.deckN, 0, 15, 0),
        loseKey: cleanKey(v.loseKey, np) || null, winner: cleanKey(v.winner, np) || null,
        players: arr(v.players, 6).map((p, i) => ({ key: seatKey(i), name: cut(p && p.name, 40), coins: int(p && p.coins, 0, 99, 0), up: arr(p && p.up, 2).map(cpRole).filter(Boolean), n: int(p && p.n, 0, 2, 0) })),
        pending: P ? { actor: cleanKey(P.actor, np), act: A[P.act] ? P.act : "income", target: cleanKey(P.target, np) || null, claim: cpRole(P.claim) || null, blocker: cleanKey(P.blocker, np) || null, blockRole: cpRole(P.blockRole) || null,
          answered: arr(P.answered, 6).map(k => cleanKey(k, np)).filter(Boolean) } : null,
        dp: int(v.dp, 0, 1e6, 0), need: { kind: KINDS.indexOf(v.need && v.need.kind) >= 0 ? v.need.kind : "done", seats: arr(v.need && v.need.seats, 6).map(x => int(x, -1, np - 1, -1)).filter(x => x >= 0) },
        log: arr(v.log, 400).slice(-60).map(e => ({ t: cut(e && e.t, 10), key: cleanKey(e && e.key, np), text: cut(e && e.text, 300), say: cut(e && e.say, 200) })),
        stats: { caught: int(v.stats && v.stats.caught, 0, 99, 0), wrong: int(v.stats && v.stats.wrong, 0, 99, 0) } };
    },
    stateText(v, i, inv, pv) {
      const C = CP(), ls = cpLocal(v, i, i >= 0 ? pv : null);
      return (v.status === "done" ? "政变打完了。" : "正在玩政变，第 " + v.turnNo + " 手。") + "\n" + C.publicBoard(ls)
        + (i >= 0 && pv ? "\n你手里的亲信（只有你知道）：" + pv.cards.map(c => C.roleZh(c.role) + (c.up ? "（已折）" : "")).join("、") : "")
        + "\n最近：\n" + C.historyText(ls, 8);
    }
  };

  // ───────────── 传画本 ─────────────
  const CH = () => root.ChuanhuaCore;
  const CH_ST = ["play", "reveal", "vote", "end"];
  const chStrokes = a => arr(a, 60).map(x => NC.cleanStroke ? NC.cleanStroke(x) : null).filter(Boolean);
  const chPage = (p, np) => !p || typeof p !== "object" ? null : p.kind === "word" ? { kind: "word", text: cut(p.text, 40), by: cleanKey(p.by, np) }
    : p.kind === "guess" ? { kind: "guess", text: cut(p.text, 40), by: cleanKey(p.by, np), miss: !!p.miss }
    : { kind: "draw", strokes: chStrokes(p.strokes), by: cleanKey(p.by, np), miss: !!p.miss };
  // 公开那份里的本子：翻开过的整本；正在翻的那本到屏幕上这一页；别的只有主人是谁
  function chBooks(st) {
    const C = CH();
    return st.books.map((bk, b) => {
      const base = { owner: bk.owner };
      if (st.status === "play") return base;
      const all = C.pagesOf(st, b);
      if (C.bookShown(st, b)) return Object.assign(base, { pages: all });
      if (st.status === "reveal" && st.at.book === b) return Object.assign(base, { pages: all.slice(0, st.at.page + 1) });
      return base;
    });
  }
  const chDescribe = raw => { const D = GS().draw; try { return D.describe([{ strokes: D.parse ? D.parse(raw) : (raw || []).map(x => ({ raw: x, k: x.k, f: x.f })) }], 1); } catch (e) { return ""; } };
  // 拼一份「这个座位此刻眼里的」本子：只有这一轮拿到的那一页（第一轮是自己的词），别的本子一页都没有
  function chLocalPlay(v, i, pv) {
    const C = CH(), n = v.players.length, b = C.bookFor(n, i, v.round);
    const books = v.players.map((p, k) => ({ owner: k, word: "", pages: [] }));
    const prev = pv && pv.prev;
    if (prev) { if (v.round === 0) books[b].word = prev.text || ""; else { books[b].pages = Array(v.round).fill(null).map(() => ({ kind: "guess", by: "", text: "" })); books[b].pages[v.round - 1] = prev; } }
    return { v: 1, status: "play", round: v.round, players: v.players.map(p => ({ key: p.key, name: p.name, isUser: false, isNpc: false, persona: "" })), books, log: [], at: { book: 0, page: 0 }, reacted: [], votes: {}, winners: [] };
  }
  // 投票那会儿本子全翻开了：公开那份里就是整本
  function chLocalAll(v) {
    return { v: 1, status: v.status, round: v.round, players: v.players.map(p => ({ key: p.key, name: p.name, isUser: false, isNpc: false, persona: "" })),
      books: v.books.map(bk => { const pg = bk.pages || []; return { owner: bk.owner, word: (pg[0] && pg[0].text) || "", pages: pg.slice(1) }; }), log: [], at: v.at, reacted: [], votes: {}, winners: [] };
  }
  async function chThink(api, who, v, i, pv) {
    const C = CH(), D = GS().draw, ls = chLocalPlay(v, i, pv), kind = C.kindAt(v.round);
    if (!api || !pv || !pv.prev) return { miss: true };
    const q = C.seatPrompt(ls, i, { who: whoText(who), fmt: D.STROKE_FMT, describe: chDescribe });
    const raw = await GS().call(api, GS().voiceRules() + "\n" + q.sys, [{ role: "user", content: kind === "draw" ? "画。" : "猜。" }], { tag: "联机·传画本·" + (kind === "draw" ? "画" : "猜") });
    const pg = C.parsePage(kind, json(raw), x => !!(NC.cleanStroke && NC.cleanStroke(x)));
    return pg ? (kind === "draw" ? { strokes: pg.strokes } : { text: pg.text }) : { miss: true };
  }
  async function chVote(api, voter, v, i) {
    const C = CH(), ls = chLocalAll(v), me = ls.players[i];
    const ok = C.votable(ls, me.key), rnd = () => ({ page: ok[Math.floor(Math.random() * ok.length)] || "", why: "" });
    if (!api || !ok.length) return rnd();
    const voters = [Object.assign({}, me, { name: me.name, persona: voter.persona || "", isNpc: !!voter.isNpc })];
    let j = {};
    try { j = json(await GS().call(api, C.votePrompt(ls, voters, { describe: chDescribe, rules: GS().voiceRules() }), [{ role: "user", content: "投票。" }], { tag: "联机·传画本·投票" })); } catch (e) { j = {}; }
    const r = C.parseVotes(ls, voters, j).votes[me.key];
    return r ? { page: r.page, why: r.why } : rnd();
  }
  ADAPTERS.chuanhua = {
    zh: "传画本", needPriv: true, mergeNpc: null, slow: false,
    seatRange: () => ({ min: 3, max: 6 }),
    roundLabel: v => v.status === "play" ? "第 " + (v.round + 1) + " / " + v.players.length + " 轮" : v.status === "reveal" ? "翻本子" : v.status === "vote" ? "投票" : "",
    // 词从同一个词库里抽（她在单机那边生成过一批就用那批），一人一个
    init(inv) {
      const C = CH(), D = GS().draw;
      let pool = []; try { pool = (D.pool().words || []).filter(Boolean); } catch (e) { pool = []; }
      return C.newGame(playersOf(inv), C.pickWords(inv.seats.length, pool, D.BUILTIN || []));
    },
    view(st) {
      const C = CH(), n = st.players.length;
      return { status: st.status, round: st.round, at: Object.assign({}, st.at), players: st.players.map(p => ({ key: p.key, name: p.name })),
        done: st.status === "play" ? st.players.map((p, i) => C.doneThisRound(st, i)) : st.players.map(() => true),
        books: chBooks(st), voted: st.players.map(p => !!(st.votes || {})[p.key]),
        // 票等唱票了才亮
        votes: st.status === "end" ? st.votes : {}, winners: st.status === "end" ? st.winners.slice() : [], log: st.log.slice(-40), n };
    },
    // 只有这一轮拿到的那一页（第一轮是自己的词），和自己这一轮交上去的那页
    priv(st, i) {
      const C = CH(); if (st.status !== "play" || !st.players[i]) return {};
      const bk = st.books[C.bookFor(st.players.length, i, st.round)];
      return { prev: C.seen(st, i, st.round), mine: bk.pages[st.round] || null };
    },
    // 庄那台拿的是整局，各台拿的是公开那份（done／voted）：两种都认
    turns(v) {
      const raw = !Array.isArray(v.done);
      if (v.status === "play") return raw ? CH().waiting(v) : v.done.map((d, i) => d ? -1 : i).filter(i => i >= 0);
      if (v.status === "vote") return raw ? v.players.map((p, i) => (v.votes || {})[p.key] ? -1 : i).filter(i => i >= 0) : v.voted.map((d, i) => d ? -1 : i).filter(i => i >= 0);
      return [];
    },
    waiting(v) { return this.turns(v); },
    turn(v) { const s = this.turns(v); return s.length ? s[0] : -1; },
    roundOf: v => v.status + ":" + v.round,
    apply(st, i, mv, ctx) {
      const C = CH(), n = clone(st), m = mv || {}, inv = ctx.inv;
      if (n.status === "end") return { err: "这一局已经结束了" };
      // 开局的人（座位 -1）：翻页、翻完了去投票
      if (i === -1) {
        if (m.end || m.reveal) { if (n.status === "play") return { err: "本子还在传" }; if (n.status === "reveal") { if (C.allShown(n)) { n.status = "vote"; n.log.push({ kind: "sys", text: "都翻完了。每人投一票给「最离谱的一页」，不能投自己那页。" }); } else C.step(n, 1); return { st: n }; } return { err: "已经在投票了" }; }
        if (n.status !== "reveal") return { err: "现在不翻本子" };
        if (m.toVote) { if (!C.allShown(n)) return { err: "还有本子没翻完" }; n.status = "vote"; n.log.push({ kind: "sys", text: "都翻完了。每人投一票给「最离谱的一页」，不能投自己那页。" }); return { st: n }; }
        C.step(n, m.flip < 0 ? -1 : 1); return { st: n };
      }
      if (!n.players[i]) return { err: "这一位不在桌上" };
      if (n.status === "play") {
        if (C.doneThisRound(n, i)) return { err: "这一轮你已经交了" };
        const kind = C.kindAt(n.round);
        if (kind === "draw") { const s = chStrokes(m.strokes); C.submit(n, i, { strokes: s, miss: !!m.pass || !!m.miss || !s.length }); }
        else { const g = cut(m.text, 40).trim(); C.submit(n, i, { text: g, miss: !!m.pass || !!m.miss || !g }); }
        if (!C.waiting(n).length) {
          const r = n.round;
          const miss = n.books.map(bk => bk.pages[r]).filter(pg => pg && pg.miss).map(pg => nmOf(inv, seatOfKey(pg.by)));
          if (miss.length) n.log.push({ kind: "sys", text: miss.join("、") + " 这一页没" + (kind === "draw" ? "画出来，空着往下传" : "写出来，记成「看不出来」") + "。" });
          C.advance(n);
        }
        return { st: n };
      }
      if (n.status === "vote") {
        const key = seatKey(i); if (n.votes[key]) return { err: "你已经投过了" };
        const ok = C.votable(n, key);
        const page = m.pass || !m.page ? ok[Math.floor(Math.random() * ok.length)] : cut(m.page, 8);
        if (!page || !C.vote(n, key, page, cut(m.why, 120))) return { err: "这一页投不了" };
        const pg = C.pageAt(n, page);
        n.log.push({ kind: "sys", text: nmOf(inv, i) + " 投了一票" });
        if (n.votes[key].why) chatLine(n, i, inv, n.votes[key].why);
        if (n.players.every(p => n.votes[p.key])) {
          Object.keys(n.votes).forEach(k => { const v = n.votes[k], p2 = C.pageAt(n, v.page); if (p2) n.log.push({ kind: "sys", text: nmOf(inv, seatOfKey(k)) + " 投给了 " + nmOf(inv, seatOfKey(p2.by)) + (p2.kind === "guess" ? " 猜的「" + p2.text + "」" : " 画的那页") }); });
          C.finish(n);
        }
        void pg;
        return { st: n };
      }
      return { err: "等开局的人翻本子" };
    },
    // NPC：开局的人那台有线路就照单机那份提示词画／猜／投；没有就这一页空着、随手投
    async npcMove(st, i, inv, ctx) {
      const v = this.view(st), api = ctx && ctx.hostApi, who = NPC_WHO(nmOf(inv, i));
      if (st.status === "vote") { try { return await chVote(api, who, v, i); } catch (e) { return { pass: true }; } }
      try { return await chThink(api, who, v, i, this.priv(st, i)); } catch (e) { return { miss: true }; }
    },
    async charMove(view, i, inv, ctx) {
      const who = ctx.char ? charWho(ctx.char, ctx.opts) : null;
      if (view.status === "vote") { try { return await chVote(ctx.char ? ctx.api : null, who || {}, view, i); } catch (e) { return { pass: true }; } }
      if (!ctx.priv || !ctx.priv.prev) return { miss: true };
      try { return await chThink(ctx.char ? ctx.api : null, who || {}, view, i, ctx.priv); } catch (e) { return { miss: true }; }
    },
    result(st, inv) {
      if (st.status !== "end") return null;
      const C = CH(), t = C.tally(st), w = [];
      t.top.forEach(id => { const pg = C.pageAt(st, id), s = pg ? seatOfKey(pg.by) : -1; if (s >= 0 && w.indexOf(s) < 0) w.push(s); });
      return { winners: w, text: C.recap(st, "她"), replay: { rows: st.books.map((bk, b) => nmOf(inv, bk.owner) + " 的「" + bk.word + "」→ " + (bk.pages.filter(p => p.kind === "guess").map(p => "「" + p.text + "」").join("→") || "一幅画")), log: st.log.filter(x => x.kind === "sys").slice(-30).map(x => x.text) } };
    },
    cleanReplay: r => ({ rows: arr(r.rows, 12).map(x => cut(x, 200)), log: arr(r.log, 40).map(x => cut(x, 300)) }),
    cleanView(v) {
      const np = Math.max(3, Math.min(6, arr(v.players, 6).length)), status = CH_ST.indexOf(v.status) >= 0 ? v.status : "play";
      const votes = {};
      Object.keys(v.votes || {}).slice(0, 6).forEach(k => { const kk = cleanKey(k, np), x = v.votes[k]; if (kk && x) votes[kk] = { page: cut(x.page, 8), why: cut(x.why, 120) }; });
      return { status, round: int(v.round, 0, 6, 0), n: np, at: { book: int(v.at && v.at.book, 0, 5, 0), page: int(v.at && v.at.page, 0, 6, 0) },
        players: arr(v.players, 6).map((p, i) => ({ key: seatKey(i), name: cut(p && p.name, 40) })),
        done: arr(v.done, 6).map(x => !!x), voted: arr(v.voted, 6).map(x => !!x),
        books: arr(v.books, 6).map(bk => Object.assign({ owner: int(bk && bk.owner, 0, 5, 0) }, Array.isArray(bk && bk.pages) ? { pages: arr(bk.pages, 7).map(p => chPage(p, np)).filter(Boolean) } : {})),
        votes, winners: arr(v.winners, 36).map(x => cut(x, 8)), log: cleanLog(v.log, 40) };
    },
    stateText(v, i, inv, pv) {
      const C = CH();
      if (v.status === "play") {
        const kind = C.kindAt(v.round) === "draw" ? "画" : "猜";
        return "正在玩传画本，第 " + (v.round + 1) + " / " + v.players.length + " 轮，大家都在" + kind + "。每个人只看得到自己拿到的那一页。"
          + "\n" + v.players.map((p, k) => "· " + p.name + (v.done[k] ? " 已经交了" : " 还在" + kind)).join("\n")
          + (i >= 0 && pv && pv.prev ? "\n你这一轮拿到的那一页：" + (pv.prev.kind === "draw" ? "一幅画" : "「" + pv.prev.text + "」（只有你知道）") : "");
      }
      const ls = chLocalAll(v);
      return (v.status === "end" ? "传画本投完票了。" : v.status === "vote" ? "传画本翻完了，大家在投「最离谱的一页」。" : "传画本在翻本子。") + "\n"
        + v.books.map((bk, b) => (bk.pages ? C.bookView(ls, b, { describe: chDescribe }) : "")).filter(Boolean).join("\n\n");
    }
  };

  // 这四盒报名单上能调的：只有「牌桌上说话」那一项（框架自己加）
  ["loveletter", "hanabi", "coup", "chuanhua"].forEach(k => { NC.CHAR_OPTS[k] = []; });

  // ───────────── 界面 ─────────────
  if (typeof React === "undefined" || !root.NetGameUI || !root.NetGameUI.cards) return;
  const h = React.createElement, { useState, useEffect } = React;
  const K = root.NetGameUI.kit, CU = root.NetGameUI.cards, note = K.note, fs = K.fs, actorOf = NC.actorOf;
  const CD = () => GS().cards;
  const TS = x => typeof transShow === "function" ? transShow(x) : x;
  const mySeatOf = (inv, me) => inv.seats.findIndex(s => s.kind === "user" && s.peer === me);
  const mineAt = (inv, i, me) => i >= 0 && actorOf(inv.seats[i], me, inv.host) === "mine-user";
  const hint = (t, s) => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, textAlign: "center", marginBottom: 7, lineHeight: 1.5 } }, s);
  // 记录：单机那块 CardLog（part 照单机那一桌），座位圈冒气泡也读这一份
  const Log = (t, part, log) => h(CD().Log, { key: "log", t, part, log, seats: [] });
  // 等谁的那一句：照别的联机牌桌那一句（掉线了 NPC 先替着）
  const waitMany = (inv, seats, verb) => seats.length ? seats.map(i => nmOf(inv, i)).join("、") + " " + (verb || "在想…") : "";

  // ── 情书 ──
  function LoveLetterTable({ inv, view, priv, me, onMove, isHost }) {
    const t = useTheme(), C = LL(), U = root.LoveLetterUI, A = ADAPTERS.loveletter;
    const [sel, setSel] = useState(0), [tgt, setTgt] = useState(""), [guess, setGuess] = useState(0), [call, setCall] = useState(""), [pend, setPend] = useState(0);
    useEffect(() => { setSel(0); setTgt(""); setGuess(0); setCall(""); setPend(0); }, [view.log.length, view.round]);
    const mySeat = mySeatOf(inv, me), ti = A.turn(view), myTurn = mineAt(inv, ti, me) && ti === mySeat;
    const pv = mySeat >= 0 ? priv : null, ls = llLocal(view, mySeat >= 0 ? mySeat : 0, pv);
    ls.status = view.status; ls.roundWinners = view.roundWinners; ls.reveal = view.reveal; ls.matchWinners = view.matchWinners;
    const u = mySeat >= 0 ? ls.players[mySeat] : null, ended = view.status !== "playing";
    const opts = myTurn && pv && !pv.pending ? C.legalPlays(ls, mySeat) : [], o = opts.find(x => x.c === sel) || null;
    const ready = o && (!o.needTarget || o.targets.indexOf(tgt) >= 0) && (!o.needGuess || guess >= 2) && (!o.needCall || !!call);
    const myPend = myTurn && pv && pv.pending ? pv.pending : null;
    const pick = v => { const oo = opts.find(x => x.c === v); if (!oo) return; setSel(v); setGuess(0); setCall(""); setTgt(oo.needTarget && oo.targets.length === 1 ? oo.targets[0] : ""); };
    const nameOf = k => { const i = seatOfKey(k); return i >= 0 ? nmOf(inv, i) : ""; };
    const mainBtn = (wk, label, fn, dis) => U.main(t, wk, label, fn, dis), chipBtn = (wk, key, label, on, fn) => U.chip(t, wk, key, label, on, fn);
    const unseen = C.unseen(ls, u ? mySeat : null);
    const bar = view.status === "matchEnd" ? h("div", { key: "res", "data-wk": "llresult", style: { textAlign: "center", padding: "6px 0 4px", fontFamily: F_DISPLAY, fontSize: fs(22), color: t.tint } }, view.matchWinners.map(nameOf).join("、") + " 先攒够 " + view.goal + " 封信，赢了！")
      : view.status === "roundEnd" ? h("div", { key: "re" }, h("div", { "data-wk": "llresult", style: { textAlign: "center", padding: "6px 0 10px", fontFamily: F_DISPLAY, fontSize: fs(17), color: t.tint } }, "这一轮的信给了 " + view.roundWinners.map(nameOf).join("、")),
          hint(t, "下一轮从 " + nmOf(inv, view.starter) + " 开始"), isHost ? h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llnext" }, "下一轮", () => onMove(-1, { next: true }))) : note(t, "等开局的人开下一轮"))
      : myPend ? h("div", { key: "pd", "data-wk": "gameactions", "data-part": "loveletter" },
          hint(t, myPend.kind === "keep" ? "闭门：两张里留一张在手上，另一张压到牌堆最底下（只有你知道）。" : "听墙根：牌堆最上面这两张只有你看得到，点一张放在最上面，另一张压在它下面。"),
          h("div", { "data-wk": "llpending", "data-part": myPend.kind, style: { display: "flex", gap: 12, justifyContent: "center", marginBottom: 10, paddingTop: 10 } },
            myPend.cards.map((c, i) => h(U.LLCard, { key: i + "_" + c, v: c, w: 62, state: ls, on: pend === c, lift: pend === c, onClick: () => setPend(c) }))),
          h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llpendok" }, !pend ? "先点一张" : myPend.kind === "keep" ? "留下 " + C.cardName(ls, pend) : "把 " + C.cardName(ls, pend) + " 放最上面", () => onMove(mySeat, { card: pend }), !pend)))
      : myTurn && u ? h("div", { key: "act", "data-wk": "gameactions", "data-part": "loveletter" },
          hint(t, !o ? (C.mustYield(u.hand) ? "手里有 7 号「" + C.cardName(ls, 7) + "」又有 5 号或 6 号，只能先打 7 号" : "点上面一张牌举起来") : C.ROLE[o.c].rule + (o.needTarget || C.TARGETED.indexOf(C.ROLE[o.c].power) < 0 ? "" : " 现在谁都指不到，打了白打。")),
          o && o.needTarget ? h("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginBottom: 7 } }, o.targets.map(k => chipBtn({ "data-wk": "lltarget" }, k, k === u.key ? "自己" : nameOf(k), tgt === k, () => setTgt(k)))) : null,
          o && o.needGuess ? h("div", { style: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 7 } }, [2, 3, 4, 5, 6, 7, 8].map(g => chipBtn({ "data-wk": "llguess" }, g, "猜 " + g + " 号", guess === g, () => setGuess(g)))) : null,
          o && o.needCall ? h("div", { style: { display: "flex", gap: 6, justifyContent: "center", marginBottom: 7 } }, [["大", "喊大（5～8）"], ["小", "喊小（1～3）"]].map(x => chipBtn({ "data-wk": "llcall" }, x[0], x[1], call === x[0], () => setCall(x[0])))) : null,
          o ? h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llplay" }, "打出 " + C.cardName(ls, o.c), () => { if (ready) onMove(mySeat, { c: sel, target: tgt || null, guess, call, ask: true }); }, !ready)) : null)
      : note(t, u && u.out ? "你这一轮出局了，看他们打完" : view.pending ? nmOf(inv, ti) + " 在挑牌…" : CU.waitLine(inv, ti, inv.seats[ti], "要出牌了"));
    return CU.wrap("loveletter", [
      h(CU.Seats, { key: "s", t, inv, view, ti, log: view.log, outOf: p => p.out, cardsOf: p => p.out ? 0 : p.n, subOf: p => p.out ? "出局 · 信 " + p.tokens : (p.shield ? "护身 · " : "") + "信 " + p.tokens + "/" + view.goal }),
      CD().felt(U.tableParts(t, ls, { ended }), "loveletter"),
      u && !u.out && view.status === "playing" ? h("div", { key: "hand", "data-wk": "llhand", "data-part": "mine", style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap", padding: "14px 12px 10px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.line } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginRight: 4 } }, myPend ? "手上" : myTurn ? "点一张打出" : "我手里"),
        u.hand.map((v, i) => h(U.LLCard, { key: i + "_" + v, v, w: 62, state: ls, on: myTurn && !myPend && sel === v, lift: myTurn && !myPend && sel === v, onClick: myTurn && !myPend ? () => pick(v) : null }))) : null,
      pv && (pv.seen || []).length ? h("div", { key: "know", "data-wk": "llknow", style: { padding: "9px 12px", borderRadius: 13, background: t.bg2, border: "1px dashed " + t.line, fontFamily: F_BODY, fontSize: fs(12), color: t.sub, lineHeight: 1.6 } },
        h("div", { style: { color: t.fog, fontSize: fs(11), marginBottom: 2 } }, "只有你知道的"), pv.seen.slice(-4).map((x, i) => h("div", { key: i }, TS(x)))) : mySeat < 0 ? CU.sub(t, "你在旁边看，看不到任何人的手牌") : null,
      bar,
      Log(t, "loveletter", view.log),
      h(U.Rules, { key: "rules", t, state: ls, unseen })]);
  }

  // ── 花火 ──
  function HanabiTable({ inv, view, priv, me, onMove }) {
    const t = useTheme(), H = HB(), S = GS().hanabi, A = ADAPTERS.hanabi;
    const [pick, setPick] = useState(null);
    useEffect(() => setPick(null), [view.log.length]);
    const mySeat = mySeatOf(inv, me), ti = A.turn(view), myTurn = mineAt(inv, ti, me) && ti === mySeat, over = view.status !== "playing";
    const ls = hbLocal(view, mySeat, mySeat >= 0 ? priv : null);
    const small = (s, col) => h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: col || t.fog, marginBottom: 6 } }, s);
    // 一个人那一排：别人的翻着（priv 里有），自己的扣着；收桌了全翻开
    const hand = (j, w) => {
      const p = view.players[j], mine = j === mySeat, open = over ? view.reveal && view.reveal[j] : !mine && priv && priv.hands && priv.hands[j];
      return h("div", { "data-wk": "hanabihand", "data-me": mine ? "1" : "0", key: p.key, style: { marginBottom: 10 } },
        small(p.name + (j === view.turn && !over ? " · 在出手" : "") + (mine ? (over ? "" : " · 你看不见自己的牌，点一张再选打出或弃掉") : myTurn ? " · 点一张，提示 TA" : ""), t.fog),
        h("div", { style: { display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap" } }, p.know.map((k, i) => {
          const sel = pick && pick.who === j && pick.slot === i, face = open ? open[i] || null : null;
          return h(S.Card, { key: i, face, know: k, w, sel, ink: t.fog, onClick: myTurn ? () => setPick(sel ? null : { who: j, slot: i }) : null });
        })));
    };
    const sel = pick && ls.players[pick.who] && ls.players[pick.who].hand[pick.slot] ? pick : null;
    const target = sel ? ls.players[sel.who] : null, tc = target ? target.hand[sel.slot] : null;
    const actBtn = (a, primary) => {
      const why = H.illegal(ls, mySeat, a);
      return { disabled: !!why, title: why || undefined, onClick: () => onMove(mySeat, a), className: "active:opacity-70",
        style: { flex: 1, minHeight: 42, padding: "4px 8px", borderRadius: 10, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.3, border: "1px solid " + (primary ? t.tint : t.line), background: primary ? t.tint : t.bg2, color: primary ? "#fff" : t.ink, opacity: why ? .45 : 1 } };
    };
    const hintLabel = a => { const ix = H.touches(target.hand, a); return "提示" + (a.color ? "「" + H.ZH[a.color] + "」" : "「" + a.value + "」") + " · 碰到 " + ix.length + " 张"; };
    const bar = over ? h("div", { key: "over", style: { textAlign: "center", padding: 12, fontFamily: F_DISPLAY, fontSize: fs(22), color: t.tint } }, view.result === "lost" ? "烟花哑了，0 分" : view.result === "full" ? "满分 25！" : "一起放到了 " + H.score(Object.assign({}, ls, { result: view.result })) + " 分")
      : !myTurn ? note(t, CU.waitLine(inv, ti, inv.seats[ti], "在看大家的牌…"))
      : h("div", { key: "bar", "data-wk": "hanabiactions" }, !sel ? hint(t, "点自己的一张牌打出或弃掉，点别人的一张牌提示 TA" + (view.clues ? "" : "（线索用完了，这一手只能打或弃）"))
        : sel.who === mySeat ? h("div", { className: "flex gap-2", style: { marginBottom: 8 } },
            h("button", Object.assign({ "data-wk": "hanabiplay" }, actBtn({ type: "play", slot: sel.slot }, true)), "打出第 " + (sel.slot + 1) + " 张"),
            h("button", Object.assign({ "data-wk": "hanabidiscardbtn" }, actBtn({ type: "discard", slot: sel.slot }, false)), "弃掉第 " + (sel.slot + 1) + " 张" + (view.clues >= H.MAX_CLUES ? "（线索满了）" : "")))
        : tc && tc.c ? h("div", { className: "flex gap-2", style: { marginBottom: 8 } },
            h("button", Object.assign({ "data-wk": "hanabihintc" }, actBtn({ type: "hint", to: sel.who, color: tc.c }, true)), hintLabel({ color: tc.c })),
            h("button", Object.assign({ "data-wk": "hanabihintv" }, actBtn({ type: "hint", to: sel.who, value: tc.v }, true)), hintLabel({ value: tc.v }))) : null);
    return CU.wrap("hanabi", [
      h(CU.Seats, { key: "s", t, inv, view, ti: over ? -1 : ti, log: view.log, cardsOf: p => p.n, subOf: p => p.n + " 张" }),
      CD().felt([S.stacks(t, ls), S.tokens(t, ls)].concat(view.players.map((p, j) => j === mySeat ? null : hand(j, 40))), "hanabi"),
      mySeat >= 0 ? h("div", { key: "mine", "data-wk": "hanabimine", style: { padding: "10px 12px 4px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.line } }, hand(mySeat, 46)) : CU.sub(t, "你在旁边看：谁手里是什么只有桌上别人看得见"),
      h("div", { key: "dis", "data-wk": "hanabidiscard", style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, lineHeight: 1.6 } }, "弃牌堆：" + H.discardText(ls)),
      bar,
      Log(t, "hanabi", view.log),
      h(S.Rules, { key: "rules", t })]);
  }

  // ── 政变 ──
  function CoupTable({ inv, view, priv, me, onMove }) {
    const t = useTheme(), C = CP(), U = root.CoupUI;
    const [pick, setPick] = useState(null), [keep, setKeep] = useState([]);
    useEffect(() => { setPick(null); setKeep([]); }, [view.log.length, view.phase]);
    const mySeat = mySeatOf(inv, me), myKey = seatKey(mySeat), pv = mySeat >= 0 ? priv : null;
    const ls = cpLocal(view, mySeat, pv); ls.deckN = view.deckN;
    const need = view.need || { kind: "done", seats: [] }, P = k => ls.players[seatOfKey(k)] || {};
    const mine = mySeat >= 0 && need.seats.indexOf(mySeat) >= 0 && mineAt(inv, mySeat, me);
    const pd = view.pending, Ad = pd ? C.ACTIONS[pd.act] : null;
    const btn = (label, on, opt) => U.btn(t, label, on, opt);
    const go = mv => onMove(mySeat, mv);
    const legal = mine && need.kind === "action" ? C.legalActions(ls, myKey) : [];
    let bar;
    if (view.status === "done") bar = h("div", { key: "end", "data-wk": "gamecoupend", style: { textAlign: "center", padding: 12, fontFamily: F_DISPLAY, fontSize: fs(22), color: t.tint } }, ((P(view.winner) || {}).name || "没人") + " 握着最后的亲信");
    else if (mine && need.kind === "action") {
      const tgAct = pick && legal.find(l => l.act === pick);
      bar = h("div", { key: "act", "data-wk": "gamecoupacts" },
        tgAct ? h("div", { "data-wk": "gamecouptarget", style: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub } }, C.ACTIONS[pick].zh + "指谁："),
          tgAct.targets.map(k => btn(P(k).name, () => go({ act: pick, target: k }), { key: k, wk: "gamecouptargetbtn", hot: true })),
          btn("算了", () => setPick(null), { wk: "gamecoupcancel" }))
        : h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 } }, C.ACTION_KEYS.map(k => {
          const l = legal.find(x => x.act === k), Ak = C.ACTIONS[k];
          return btn(Ak.zh, () => { if (Ak.target) setPick(k); else go({ act: k }); }, { key: k, wk: "gamecoupact", part: k, dis: !l, hot: k === "coup" && legal.length === 1,
            badge: (Ak.claim ? "自称" + C.roleZh(Ak.claim) : k === "coup" ? "7 两" : k === "income" ? "+1" : "+2") });
        })),
        legal.length === 1 ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 6 } }, "手里满 " + C.MUST_COUP + " 两，这一手只能政变。") : null);
    } else if (mine && need.kind === "window" && pd) {
      const ph = view.phase, rs = Ad && Ad.blockBy ? Ad.blockBy : [];
      const q = ph === "block" ? (pd.target === myKey ? P(pd.actor).name + " 要对你" + Ad.zh + "，拦不拦？" : P(pd.actor).name + " 要" + Ad.zh + "，拦不拦？")
        : ph === "blockChallenge" ? P(pd.blocker).name + " 自称" + C.roleZh(pd.blockRole) + "，信不信？" : P(pd.actor).name + " 自称" + C.roleZh(pd.claim) + "，信不信？";
      bar = h("div", { key: "win", "data-wk": "gamecoupwindow", "data-phase": ph },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, q),
        h("div", { style: { display: "grid", gridTemplateColumns: ph === "block" ? "repeat(" + (rs.length + 1) + ", 1fr)" : "1fr 1fr", gap: 8 } },
          ph === "block" ? rs.map(r => btn("用" + C.roleZh(r) + "挡", () => go({ choice: "block", role: r }), { key: r, wk: "gamecoupblock", part: r, hot: true })).concat([btn("不挡", () => go({ choice: "pass" }), { key: "pass", wk: "gamecouppass" })])
            : [btn("质疑", () => go({ choice: "challenge" }), { key: "c", wk: "gamecoupchallenge", hot: true }), btn("不质疑", () => go({ choice: "pass" }), { key: "p", wk: "gamecouppass" })]));
    } else if (mine && need.kind === "lose" && pv) {
      bar = h("div", { key: "lose", "data-wk": "gamecouplose" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, "要折一位亲信，挑一张亮出来："),
        h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, pv.cards.filter(c => !c.up).map((c, i) => btn("折掉" + C.roleZh(c.role), () => go({ role: c.role }), { key: i, wk: "gamecouplosebtn", part: c.role }))));
    } else if (mine && need.kind === "exchange" && pv && pv.pool) {
      const ok = keep.length === pv.keep;
      bar = h("div", { key: "ex", "data-wk": "gamecoupexchange" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, "挑 " + pv.keep + " 张留下，其余放回牌堆："),
        h("div", { style: { display: "flex", justifyContent: "center", gap: 8, overflowX: "auto", padding: "10px 0 6px" } }, pv.pool.map((r, i) => {
          const on = keep.indexOf(i) >= 0;
          return h(U.Card, { key: i, w: 56, c: { role: r }, on, onClick: () => setKeep(on ? keep.filter(x => x !== i) : keep.length < pv.keep ? keep.concat([i]) : keep) });
        })),
        h("div", { style: { display: "grid", marginTop: 6 } }, btn(ok ? "留下这 " + pv.keep + " 张" : "还要挑 " + (pv.keep - keep.length) + " 张", () => go({ keep: keep.map(i => pv.pool[i]) }), { wk: "gamecoupkeep", hot: true, dis: !ok })));
    } else {
      const others = need.seats.filter(i => !(mine && i === mySeat));
      bar = note(t, need.kind === "window" ? (mine ? "你回过了，" : "") + (waitMany(inv, others, "还在拿主意…") || "等大家拿主意…") : CU.waitLine(inv, need.seats[0], inv.seats[need.seats[0]], need.kind === "lose" ? "在挑折哪一位…" : need.kind === "exchange" ? "在换人…" : "在盘算…"));
    }
    // 记录：单机那一份的形状（sys 淡、谁说的那句单独一行）
    const cardLog = [];
    view.log.forEach(e => {
      if (e.text) cardLog.push({ kind: e.t === "sys" ? "sys" : "move", player: e.key, text: e.text });
      if (e.say) cardLog.push({ kind: "chat", player: e.key, text: (P(e.key).name || "") + "：“" + e.say + "”" });
    });
    return CU.wrap("coup", [
      h(CU.Seats, { key: "s", t, inv, view, ti: -1, log: cardLog, onOf: (p, i) => view.status !== "done" && need.seats.indexOf(i) >= 0, outOf: p => !p.n, cardsOf: p => p.n, subOf: p => !p.n ? "出局" : p.coins + " 两" }),
      CD().felt(U.court(t, ls), "coup"),
      pv && pv.cards.some(c => !c.up) ? h("div", { key: "hand", "data-wk": "gamecouphand", style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.line } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginRight: 4 } }, "我手里 · " + ((ls.players[mySeat] || {}).coins || 0) + " 两"),
        pv.cards.map((c, i) => h(U.Card, { key: i, c, w: 64 }))) : pv && view.status !== "done" ? CU.sub(t, "你出局了，接着看他们斗。") : mySeat < 0 ? CU.sub(t, "你在旁边看，看不到任何人扣着的亲信") : null,
      bar,
      Log(t, "coup", cardLog),
      h(U.Rules, { key: "rules", t, Rules: CD().Rules })]);
  }

  // ── 传画本 ──
  function ChuanhuaTable({ inv, view, priv, me, onMove, isHost }) {
    const t = useTheme(), C = CH(), D = GS().draw, paper = root.ChuanhuaUI.paper;
    const [strokes, setStrokes] = useState([]), [ink, setInk] = useState("k"), [guess, setGuess] = useState(""), [pick, setPick] = useState("");
    useEffect(() => { setStrokes([]); setGuess(""); }, [view.round, view.status]);
    const mySeat = mySeatOf(inv, me), n = view.players.length, pv = mySeat >= 0 ? priv : null;
    const mine = mySeat >= 0 && mineAt(inv, mySeat, me);
    const nm = k => { const i = seatOfKey(k); return i >= 0 ? nmOf(inv, i) : ""; };
    const bookName = b => mySeat === b ? "你的本子" : nmOf(inv, b) + " 的本子";
    const pageLine = pg => pg.kind === "word" ? nm(pg.by) + " 出的词" : pg.kind === "guess" ? nm(pg.by) + " 猜" : nm(pg.by) + " 画";
    const mainBtn = (wk, label, fn, dis) => h("button", { key: typeof wk === "object" ? wk["data-wk"] : wk, "data-wk": typeof wk === "object" ? wk["data-wk"] : wk, onClick: fn, disabled: !!dis, className: "active:opacity-70", style: { flex: 1, minHeight: 42, padding: "0 16px", borderRadius: 10, border: "1px solid " + t.tint, background: t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fs(13.5), opacity: dis ? .45 : 1 } }, label);
    const subBtn = (wk, label, fn, dis) => h("button", { key: wk, "data-wk": wk, onClick: fn, disabled: !!dis, className: "active:opacity-70", style: { minHeight: 42, padding: "0 16px", borderRadius: 10, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fs(13.5), opacity: dis ? .45 : 1 } }, label);
    const status = s => h("div", { key: "st", "data-wk": "chstatus", style: { textAlign: "center", fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink, marginTop: 10 } }, s);
    const seatsOn = (p, i) => view.status === "play" ? !view.done[i] : view.status === "reveal" ? view.at.book === i : view.status === "vote" ? !view.voted[i] : false;
    const subOf = (p, i) => view.status === "play" ? (view.done[i] ? (C.kindAt(view.round) === "draw" ? "画好了" : "写好了") : (C.kindAt(view.round) === "draw" ? "在画" : "在猜")) : view.status === "vote" || view.status === "end" ? (view.voted[i] ? "投了" : "") : view.at.book === i ? "翻TA的本子" : "";
    const seats = h(CU.Seats, { key: "s", t, inv, view, ti: -1, log: view.log, onOf: seatsOn, subOf });
    let mid = [], bar = null;
    if (view.status === "play") {
      const kind = C.kindAt(view.round), done = mySeat < 0 || view.done[mySeat], prev = pv && pv.prev;
      const left = view.done.map((d, i) => d ? -1 : i).filter(i => i >= 0);
      const owner = mySeat >= 0 ? view.books[C.bookFor(n, mySeat, view.round)].owner : -1;
      const whose = owner < 0 ? "" : owner === mySeat ? "你自己的本子" : nmOf(inv, owner) + " 的本子";
      if (done || !prev || !mine) {
        mid = [status(left.length ? waitMany(inv, left, kind === "draw" ? "还在画…" : "还在猜…") : "都交了，往下传"),
          pv && pv.mine ? h("div", { key: "mine", "data-wk": "chpage", "data-part": "mine", style: { maxWidth: 220, margin: "12px auto 0", opacity: .9 } }, paper(pv.mine, { small: true }),
            h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 6 } }, "你交的这一页")) : mySeat < 0 ? CU.sub(t, "你在旁边看：本子里写了什么，传完一圈翻开才看得到") : null];
      } else if (kind === "draw") {
        mid = [status("第 " + (view.round + 1) + " / " + n + " 轮 · " + whose + " · 照着画"),
          h("div", { key: "pad", "data-wk": "chpage", "data-part": "draw", style: { position: "relative", maxWidth: 420, margin: "14px auto 0" } }, h(D.Tape),
            h("div", { "data-wk": "drawword", style: { position: "absolute", right: 8, top: 8, zIndex: 1, fontFamily: F_BODY, fontSize: fs(12), color: t.ink, background: "rgba(255,253,247,.92)", border: "1px dashed " + t.line, borderRadius: 8, padding: "3px 9px", maxWidth: "70%" } },
              prev.kind === "word" ? "你的词：「" + prev.text + "」" : nm(prev.by) + " 写的：「", prev.kind === "word" ? null : TS(prev.text), prev.kind === "word" ? null : "」"),
            h(D.Pad, { strokes, setStrokes, ink })),
          h(D.InkBar, { key: "ink", t, ink, setInk, setStrokes })];
        bar = h("div", { key: "bar", "data-wk": "gameactions", "data-part": "chuanhua" }, hint(t, "只有下一个人会看到这一页"),
          h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn("chsubmit", strokes.length ? "画好了，传下去" : "先画几笔", () => onMove(mySeat, { strokes: D.fromPad(strokes) }), !strokes.length)));
      } else {
        mid = [status("第 " + (view.round + 1) + " / " + n + " 轮 · " + whose + " · 猜这一页"),
          h("div", { key: "see", "data-wk": "chpage", "data-part": "guess" }, paper(prev)),
          h("div", { key: "by", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: t.fog, marginTop: 8 } }, nm(prev.by) + " 画的，前面写了什么你看不到")];
        bar = h("div", { key: "bar", "data-wk": "gameactions", "data-part": "chuanhua" }, hint(t, "写一个词或一句，下一个人照你写的画"),
          h("div", { className: "flex gap-2", style: { marginBottom: 8 } },
            h("input", { "data-wk": "gameinput", "data-part": "chguess", value: guess, maxLength: 40, onChange: e => setGuess(e.target.value), onKeyDown: e => { if (e.key === "Enter" && !e.isComposing && guess.trim()) onMove(mySeat, { text: guess.trim() }); }, placeholder: "这画的是…",
              style: { flex: 1, minWidth: 0, boxSizing: "border-box", border: "1px solid " + t.line, borderRadius: 999, padding: "9px 13px", background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fs(13.5), outline: "none" } }),
            h("button", { "data-wk": "chsubmit", onClick: () => onMove(mySeat, { text: guess.trim() }), disabled: !guess.trim(), className: "active:opacity-70", style: { flexShrink: 0, minHeight: 40, padding: "0 15px", borderRadius: 999, border: "1px solid " + t.tint, background: t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fs(13.5), opacity: guess.trim() ? 1 : .45 } }, "传下去")));
      }
    } else if (view.status === "reveal") {
      const a = view.at, bk = view.books[a.book] || {}, pages = bk.pages || [], pg = pages[a.page] || pages[pages.length - 1], total = n + 1;
      const last = a.page >= n, lastBook = a.book >= view.books.length - 1;
      mid = [status(bookName(bk.owner) + " · 第 " + (a.page + 1) + " / " + total + " 页"),
        pg ? h("div", { key: "pg" + a.book + "-" + a.page, "data-wk": "chbook", "data-kind": pg.kind }, paper(pg, { anim: pg.kind === "draw" })) : null,
        pg ? h("div", { key: "who", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, marginTop: 10 } }, pageLine(pg)) : null,
        h("div", { key: "dots", "data-wk": "chdots", style: { display: "flex", justifyContent: "center", gap: 6, marginTop: 12 } }, Array.from({ length: total }).map((x, i) =>
          h("span", { key: i, "data-on": i === a.page ? "1" : "0", style: { width: i === a.page ? 16 : 7, height: 7, borderRadius: 999, background: i <= a.page ? t.tint : t.line, transition: "width .2s" } })))];
      bar = isHost ? h("div", { key: "nav", "data-wk": "chnav", className: "flex gap-2", style: { marginBottom: 8 } },
          subBtn("chprev", "上一页", () => onMove(-1, { flip: -1 }), a.book === 0 && a.page === 0),
          last && lastBook ? mainBtn("chtovote", "都翻完了，投票", () => onMove(-1, { toVote: true })) : mainBtn("chnext", last ? "下一本" : "下一页", () => onMove(-1, { flip: 1 })))
        : note(t, "开局的人在一页页翻");
    } else {
      const ended = view.status === "end", ls = chLocalAll(view), r = C.tally(Object.assign({}, ls, { votes: view.votes }));
      const myKey = seatKey(mySeat), canVote = !ended && mine && !view.voted[mySeat];
      const cell = (b, i) => {
        const pg = view.books[b].pages[i + 1], id = C.pageId(b, i + 1), own = mySeat >= 0 && pg.by === myKey, on = ended ? r.top.indexOf(id) >= 0 : pick === id;
        return h("button", { key: id, "data-wk": "chvotepage", "data-on": on ? "1" : "0", "data-own": own ? "1" : "0", disabled: !canVote || own, onClick: () => setPick(id),
            style: { position: "relative", padding: 6, borderRadius: 12, background: t.bg2, border: "1px solid " + (on ? t.tint : t.line), boxShadow: on ? "0 0 0 2px " + t.tint : "none", opacity: own && !ended ? .45 : 1, textAlign: "left" } },
          paper(pg, { small: true }),
          h("div", { style: { display: "flex", justifyContent: "space-between", gap: 4, marginTop: 5, fontFamily: F_BODY, fontSize: fs(11), color: t.fog } },
            h("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, own ? "你" + (pg.kind === "guess" ? "猜的" : "画的") : pageLine(pg)),
            ended && r.counts[id] ? h("span", { style: { color: on ? t.tint : t.fog, flexShrink: 0 } }, r.counts[id] + " 票") : null));
      };
      const win = ended ? r.top.map(id => C.pageAt(ls, id)).filter(Boolean) : [];
      mid = [ended ? h("div", { key: "win", "data-wk": "chwin", style: { marginBottom: 16 } },
          status(win.length ? "最离谱的一页 · " + r.max + " 票" + (win.length > 1 ? " · " + win.length + " 页平票" : "") : "没人投票"),
          win.slice(0, 1).map(pg => h("div", { key: pg.id }, paper(pg), h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, marginTop: 10 } }, pageLine(pg) + " · " + bookName(view.books[pg.book].owner))))) : status(canVote ? "点一页，投给「最离谱的一页」" : waitMany(inv, view.voted.map((d, i) => d ? -1 : i).filter(i => i >= 0), "还在挑…") || "唱票中…"),
        h("div", { key: "grid", "data-wk": "chvote" }, view.books.map((bk, b) => h("div", { key: b, style: { marginBottom: 14 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginBottom: 6, textAlign: "left" } }, bookName(bk.owner) + " · 「" + (((bk.pages || [])[0] || {}).text || "") + "」"),
          h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 } }, (bk.pages || []).slice(1).map((x, i) => cell(b, i))))))];
      bar = canVote ? h("div", { key: "bar", "data-wk": "gameactions", "data-part": "chuanhua" }, hint(t, pick ? "投给 " + pageLine(C.pageAt(ls, pick)) + " 的那一页" : "自己那页投不了"),
        h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "chcast" }, "投这一页", () => onMove(mySeat, { page: pick }), !pick))) : null;
    }
    return CU.wrap("chuanhua", [seats, CD().felt(mid, "chuanhua"), bar, Log(t, "chuanhua", view.log)]);
  }

  const TABLES = { loveletter: LoveLetterTable, hanabi: HanabiTable, coup: CoupTable, chuanhua: ChuanhuaTable };
  Object.keys(TABLES).forEach(k => { ADAPTERS[k].Table = TABLES[k]; ADAPTERS[k].Replay = CU.Replay; });
})(typeof window !== "undefined" ? window : globalThis);
