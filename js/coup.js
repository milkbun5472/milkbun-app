"use strict";
// ============================================================
// 政变（小游戏柜）：你和两到五个角色各扣两张亲信，冒认、拆穿、互相下手，最后还握着亲信的人赢。
//   规矩、结算、兜底牌手、拼给模型的提示词都在 js/coup-core.js；这里只管桌面和什么时候问谁。
//   games.js 那一行分派把公共那几样（问座位、存档、桌面、对阵条、气泡、收进记忆）装进 kit 递过来，这里不另抄一份。
//   一手一次调用（AI 出手）；一道口子（质疑／拦／质疑拦截）里要回话的 AI 一次调用一起回；NPC 和兜底都在本地，不花调用。
// ============================================================
(function (root) {
  const h = React.createElement, { useState, useRef, useEffect } = React;
  // 五种亲信的牌面色：平涂、偏灰，不发光
  const ROLE_TINT = { steward: "#a98a4c", blade: "#5d5a66", guard: "#4f7684", envoy: "#6b8458", consort: "#a8657a" };
  const fs = function (n) { return "calc(" + n + "px * var(--app-fs, 1))"; };

  // 一张亲信牌：跟抽鬼牌那张 PlayCard 同一副牌面（米白牌面、真牌比例、细边、小投影），角上写是哪一位，中间一行小字写本事
  function CoupCard(props) {
    const C = root.CoupCore, c = props.c, w = props.w || 64, hh = Math.round(w * 1.4), col = ROLE_TINT[c.role] || "#2f2a24", up = !!c.up, tiny = w < 40;
    return h("div", { "data-wk": "gamecoupcard", "data-role": c.role, "data-up": up ? "1" : "0", "data-on": props.on ? "1" : "0", onClick: props.onClick,
      style: { position: "relative", width: w, height: hh, borderRadius: Math.round(w / 6), flexShrink: 0, cursor: props.onClick ? "pointer" : "default", color: col, opacity: up && !props.keepBright ? .55 : 1,
        transform: props.on ? "translateY(-8px)" : "none", transition: "transform .15s", background: "#fbf7ee",
        border: props.on ? "2px solid #e0a23a" : "1px solid rgba(47,42,36,.2)", boxShadow: "0 2px 6px rgba(0,0,0,.22)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: tiny ? "center" : "space-between", padding: tiny ? 2 : "8px 5px 7px", boxSizing: "border-box", textAlign: "center" } },
      h("span", { style: { fontFamily: F_DISPLAY, fontWeight: 700, fontSize: fs(tiny ? 11 : 16), letterSpacing: ".06em", textDecoration: up ? "line-through" : "none" } }, C.roleZh(c.role)),
      tiny ? null : h("span", { style: { fontFamily: F_BODY, fontSize: fs(9.5), lineHeight: 1.35, color: "#6b6258" } }, up ? "已折" : C.ROLES[c.role].does.split("；")[0]));
  }

  // 桌面中间那一块（这一桌和别处摆的同一份）：牌堆、这一手在争什么、各家折掉的亲信（亮着）。state 只用公开的那几样（各家的牌只看亮着的）
  function coupCourt(t, state) {
    const C = root.CoupCore, pd = state.pending, A = pd ? C.ACTIONS[pd.act] : null;
    const P = function (key) { return state.players.find(function (p) { return p.key === key; }) || null; };
    const stage = !pd ? "" : state.phase === "challenge" ? "等大家决定要不要质疑" : state.phase === "block" ? "看有没有人拦" : state.phase === "blockChallenge" ? "等大家决定要不要质疑这一拦"
      : state.phase === "lose" ? (P(state.loseKey) || {}).name + " 在挑折哪一位" : state.phase === "exchange" ? (P(pd.actor) || {}).name + " 在换人" : "";
    const deckN = state.deckN != null ? state.deckN : state.deck.length;
    const ink = t.fog;
    const small = function (x, k) { return h("div", { key: k, style: { fontFamily: F_BODY, fontSize: fs(11.5), color: ink, marginBottom: 6 } }, x); };
    return [
      small("牌堆 " + deckN + " 张 · 国库随取 · 满 " + C.MUST_COUP + " 两只能政变", "deck"),
      pd ? h("div", { key: "pd", "data-wk": "gamecoupcourt", "data-phase": state.phase, style: { marginBottom: 10 } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), lineHeight: 1.5 } },
          (P(pd.actor) || {}).name + (pd.claim ? " 自称" + C.roleZh(pd.claim) : "") + " · " + A.zh + (pd.target ? " → " + (P(pd.target) || {}).name : "")),
        pd.blocker ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: ink, marginTop: 3 } }, (P(pd.blocker) || {}).name + " 自称" + C.roleZh(pd.blockRole) + "拦下") : null,
        stage ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.tint || t.ink, marginTop: 4 } }, stage) : null)
        : small(state.status === "done" ? "收桌了" : "轮到 " + ((state.players[state.turn] || {}).name || "") + " 出手", "idle")
    ].concat(state.players.filter(function (p) { return p.cards.some(function (c) { return c.up; }); }).map(function (p) {
      return h("div", { key: "up" + p.key, style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 6 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: ink, minWidth: 56, textAlign: "right" } }, p.name + " 折了"),
        p.cards.filter(function (c) { return c.up; }).map(function (c, i) { return h(CoupCard, { key: i, c: c, w: 30, keepBright: true }); }));
    }));
  }
  // 底栏按钮：跟心有灵犀 btnAt、花火 actBtn 同一个样子（别处摆同一张桌也用这一颗）
  function coupBtn(t, label, on, opt) {
    const o = opt || {};
    return h("button", { key: o.key || label, "data-wk": o.wk, "data-part": o.part, disabled: !!o.dis, onClick: on, className: "active:opacity-70",
      style: { flex: 1, minHeight: 42, padding: "4px 8px", borderRadius: 10, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.3, border: "1px solid " + (o.hot ? t.tint : t.line), background: o.hot ? t.tint : t.bg2, color: o.hot ? "#fff" : t.ink, opacity: o.dis ? .45 : 1 } },
      label, o.badge ? h("div", { style: { fontSize: fs(10.5), opacity: .75, marginTop: 1 } }, o.badge) : null);
  }
  // 「规则」那一折：五种亲信、每一手能做什么、质疑和拦（Rules 是公共的 GameRulesFold）
  function CoupRules(props) {
    const C = root.CoupCore, t = props.t, K = { Rules: props.Rules };
    return h(K.Rules, { t: t, part: "coup", title: "规则：五种亲信、能做的事、质疑和拦" },
          h("div", { style: { color: t.fog, fontSize: fs(11), marginTop: 2 } }, "五种亲信，各三张；每人扣着两张"),
          C.ROLE_KEYS.map(function (r) { return h("div", { key: r, style: { display: "flex", gap: 10, alignItems: "center", padding: "6px 0", borderTop: "1px solid " + t.line } },
            h(CoupCard, { c: { role: r }, w: 38 }), h("div", { style: { flex: 1, minWidth: 0 } }, h("b", null, C.roleZh(r)), "：" + C.ROLES[r].does)); }),
          h("div", { style: { color: t.fog, fontSize: fs(11), marginTop: 10 } }, "每一手能做的（手里 " + C.MUST_COUP + " 两以上只能政变）"),
          C.ACTION_KEYS.map(function (a) { return h("div", { key: a, style: { padding: "4px 0", borderTop: "1px solid " + t.line } }, h("b", null, C.ACTIONS[a].zh), "：" + C.ACTIONS[a].line); }),
          h("div", { style: { color: t.fog, fontSize: fs(11), marginTop: 10 } }, "质疑和拦"),
          h("div", null, "自称哪位亲信不用真握着它，谁都可以说谎。别人自称某位亲信时，任何人都能质疑：他真握着，就亮出来洗回牌堆换一张，质疑的人折一位亲信；拿不出来，就是他自己折一位，这一手也作废。拦也一样，自称的身份照样能被质疑。"),
          h("div", { style: { marginTop: 4 } }, "两张亲信都折了就出局，最后还握着亲信的人赢。"));
  }

  function CoupGame(props) {
    const C = root.CoupCore, K = props.kit, t = props.t, api = props.active, cfg = props.config || {};
    const pf = props.profile || {}, uName = K.userName(pf), soft = cfg.mode === "easy";
    const live = function () { return K.unoPlayers(props, 6); };
    const restored = props.savedState && props.savedState.state;
    const [state, setState] = useState(function () {
      if (restored && restored.status === "playing") {
        const ls = live();
        restored.players.forEach(function (p) { const l = ls.find(function (x) { return x.key === p.key; }); if (l) Object.assign(p, l, { coins: p.coins, cards: p.cards }); });
        return restored;
      }
      return C.newGame(live());
    });
    const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [say, setSay] = useState(""), [pick, setPick] = useState(null), [keep, setKeep] = useState([]), [notice, setNotice] = useState("");
    const running = useRef("");
    const [talking, setTalking] = useState(false);
    const findChar = function (key) { return (props.characters || []).find(function (c) { return String(c.id) === String(key); }) || null; };
    const P = function (key) { return state.players.find(function (p) { return p.key === key; }) || null; };
    const me = state.players.find(function (p) { return p.isUser; }) || null;
    const nd = C.needs(state);
    const clone = function (s) { return JSON.parse(JSON.stringify(s)); };
    const who = function (p) { return K.seatIdentity(p) + K.gNote({ char: findChar(p.key), isNpc: p.isNpc }); };
    const brief = function (k) { const p = P(k) || {}; const s = String(p.persona || "").replace(/\s+/g, " ").trim(); return s ? "\n   人设：" + s.slice(0, 300) + K.gNote({ char: findChar(k), isNpc: p.isNpc }) : ""; };

    useEffect(function () {
      if (state.status === "done") { K.clear("coup"); return; }
      K.save("coup", { config: cfg, state: state, label: "第 " + state.turnNo + " 手 · 还剩 " + state.players.filter(C.alive).length + " 人" });
    }, [state]);
    useEffect(function () {
      if (state.status !== "done") return;
      const w = P(state.winner);
      K.ccResult("coup", state.id, state.players, cfg, "《政变》" + ((w && w.name) || "没人") + " 握着最后的亲信赢了。\n" + C.procLines(state).slice(-8).join("\n"),
        function (line, seat) { setState(function (prev) { const n = clone(prev); n.log.push({ t: "say", key: seat.key, text: "", say: line }); return n; }); }, setNotice);
    }, [state.status]);

    // 该谁拿主意就问谁：真人等按钮；NPC 和兜底本地出；角色出手一次调用、一道口子里的几个角色一起一次调用
    useEffect(function () {
      if (state.status === "done") return;
      const tag = state.id + "#" + state.turnNo + "#" + state.phase + "#" + state.log.length;
      const n0 = C.needs(state);
      if (n0.kind === "window" && !n0.keys.length) { setState(function (cur) { if (cur.phase !== state.phase || cur.log.length !== state.log.length) return cur; const n = clone(cur); C.closeWindow(n); return n; }); return; }
      if (running.current === tag) return;
      const same = function (cur) { return cur.id === state.id && cur.turnNo === state.turnNo && cur.phase === state.phase && cur.log.length === state.log.length; };
      const later = function (fn) { setTimeout(function () { setState(function (cur) { if (!same(cur)) return cur; const n = clone(cur); try { fn(n); } catch (e) { setErr(e.message); return cur; } return n; }); }, 650); };
      if (n0.kind === "lose") { const p = P(n0.keys[0]); if (!p || p.isUser) return; running.current = tag; later(function (n) { C.loseCard(n, p.key, C.botLose(n, p.key)); }); return; }
      if (n0.kind === "exchange") { const p = P(n0.keys[0]); if (!p || p.isUser) return; running.current = tag; later(function (n) { C.exchange(n, p.key, C.botKeep(n, p.key)); }); return; }
      if (n0.kind === "action") {
        const p = P(n0.keys[0]); if (!p || p.isUser) return;
        running.current = tag;
        const local = function (n, said) { const a = C.botAction(n, p.key, null, soft); C.act(n, Object.assign({}, a, { say: said || "" })); };
        if (p.isNpc || (!api && !p.engineer)) { later(function (n) { local(n); }); return; }
        setBusy(p.name + " 在盘算…"); setErr("");
        const sys = C.actionPrompt({ state: state, key: p.key, who: who(p), rules: K.voiceRules(), uName: uName, easy: soft, sayFree: K.sayFree });
        K.routeSeatCall(p, api, sys, [{ role: "user", content: "轮到你出手。" }], { game: "coup", turnId: tag, expect: "{\"act\":\"...\",\"target\":\"...\",\"say\":\"...\"}", timeout: 150000, ai: { tag: "政变" } })
          .then(function (r) { return r.ccUnavailable ? {} : K.unoJson(r.value); }).catch(function () { return {}; })
          .then(function (raw) {
            setState(function (cur) { if (!same(cur)) return cur; const n = clone(cur); const a = C.sanitizeAction(n, p.key, raw, null, soft); C.act(n, a); return n; });
          }).finally(function () { setBusy(""); });
        return;
      }
      if (n0.kind === "window") {
        const ai = n0.keys.filter(function (k) { const p = P(k); return p && !p.isUser; });
        if (!ai.length) return;   // 只等她按
        running.current = tag;
        const npc = ai.filter(function (k) { return P(k).isNpc || !api && !P(k).engineer; }), cc = ai.filter(function (k) { return P(k).engineer; });
        const model = ai.filter(function (k) { return npc.indexOf(k) < 0 && cc.indexOf(k) < 0; });
        const put = function (got) {
          setState(function (cur) { if (!same(cur)) return cur; const n = clone(cur); ai.forEach(function (k) { if (!n.pending.answers[k]) C.answer(n, k, got[k] || C.botAnswer(n, k, null, soft)); }); return n; });
        };
        const local = {}; npc.forEach(function (k) { local[k] = C.botAnswer(state, k, null, soft); });
        if (!model.length && !cc.length) { setTimeout(function () { put(local); }, 650); return; }
        setBusy("等大家拿主意…"); setErr("");
        const ask = function (keys, seat) {
          const sys = C.windowPrompt({ state: state, keys: keys, whoOf: brief, rules: K.voiceRules(), uName: uName, easy: soft, sayFree: K.sayFree });
          return K.routeSeatCall(seat, api, sys, [{ role: "user", content: "大家回话。" }], { game: "coup", turnId: tag + (seat ? "#" + seat.key : ""), expect: "{\"answers\":[{\"name\":\"...\",\"choice\":\"challenge|block|pass\",\"role\":\"...\",\"say\":\"...\"}]}", timeout: 150000, ai: { tag: "政变" } })
            .then(function (r) { return r.ccUnavailable ? {} : C.sanitizeWindow(state, K.unoJson(r.value), keys); }).catch(function () { return {}; });
        };
        Promise.all([model.length ? ask(model, null) : Promise.resolve({})].concat(cc.map(function (k) { return ask([k], P(k)); })))
          .then(function (rs) { put(Object.assign.apply(null, [{}, local].concat(rs))); }).finally(function () { setBusy(""); });
      }
    }, [state]);

    const mine = function (fn) { setState(function (cur) { const n = clone(cur); try { fn(n); setErr(""); } catch (e) { setErr(e.message); return cur; } return n; }); };
    const doAct = function (act, target) { const s2 = say.trim(); mine(function (n) { C.act(n, { act: act, target: target || null, say: s2 }); }); setSay(""); setPick(null); };
    const doAnswer = function (choice, role) { const s2 = say.trim(); mine(function (n) { C.answer(n, me.key, { choice: choice, role: role, say: s2 }); }); setSay(""); };
    const again = function () { running.current = ""; setPick(null); setKeep([]); setSay(""); setState(C.newGame(live())); };

    const pd = state.pending, A = pd ? C.ACTIONS[pd.act] : null;
    const myTurn = me && nd.kind === "action" && nd.keys[0] === me.key;
    const myWindow = me && nd.kind === "window" && nd.keys.indexOf(me.key) >= 0;
    const myLose = me && nd.kind === "lose" && nd.keys[0] === me.key;
    const myEx = me && nd.kind === "exchange" && nd.keys[0] === me.key;
    const legal = myTurn ? C.legalActions(state, me.key) : [];
    // 底栏按钮：跟心有灵犀 btnAt、花火 actBtn 同一个样子
    const btn = function (label, on, opt) { return coupBtn(t, label, on, opt); };
    // 边打边聊（她 2026-12-05「也要可以随时说话而不是等我下一步了才说」）：点「说」就单独说出去，桌上的人马上接——
    //   跟 UNO 那些牌桌同一个 cardTableTalk；只摆公开的（银子、亮出来折掉的亲信、谁自称过什么），谁扣着什么一张都不摆
    const talkNow = function () {
      const line = say.trim(); if (!line || talking || !me) return;
      setSay("");
      setState(function (prev) { const n = clone(prev); n.log.push({ t: "say", key: me.key, text: "", say: line }); return n; });
      const seats = state.players.filter(function (p) { return C.alive(p) && !p.isUser && !p.engineer; });
      if (!seats.length || !api) return;
      const pub = state.players.map(function (p) { const lost = p.cards.filter(function (c) { return c.up; }).map(function (c) { return C.roleZh(c.role); });
        return "· " + p.name + "：" + (C.alive(p) ? p.coins + " 两，还扣着 " + C.hidden(p).length + " 位亲信" : "出局") + (lost.length ? "，折掉过 " + lost.join("、") : ""); }).join("\n");
      setTalking(true);
      K.talk(api, "政变", seats, C.RULES + "\n\n" + pub + "\n\n最近桌上的事：\n" + C.procLines(state).slice(-10).join("\n") + "\n\n她刚在桌上说：" + line + "——这一轮先接她这句，想回的就回。")
        .then(function (rows) { setState(function (prev) { const n = clone(prev); (rows || []).forEach(function (r) { n.log.push({ t: "say", key: r.p.key, text: "", say: r.say }); }); return n; }); })
        .catch(function () {}).finally(function () { setTalking(false); });
    };
    const sayBox = h("div", { "data-wk": "gamesay", style: { display: "flex", gap: 6, marginBottom: 8 } },
      h("input", { "data-wk": "gameinput", "data-part": "coup", value: say, onChange: function (e) { setSay(e.target.value.slice(0, 80)); }, onKeyDown: function (e) { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); talkNow(); } },
        placeholder: talking ? "他们在说话…" : "说一句：出手时一起带上，或者点「说」",
        style: { flex: 1, minWidth: 0, boxSizing: "border-box", minHeight: 40, padding: "9px 13px", borderRadius: 999, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fs(13.5), outline: "none" } }),
      h("button", { "data-wk": "gamesaybtn", onClick: talkNow, disabled: !say.trim() || talking || !me,
        style: { flexShrink: 0, border: "1px solid " + t.line, borderRadius: 999, padding: "0 15px", minHeight: 40, color: say.trim() && !talking ? "#fff" : t.fog, background: say.trim() && !talking ? t.ink : "transparent", fontFamily: F_BODY, fontSize: fs(13.5) } }, "说"));
    const sub = function (s) { return h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginBottom: 6 } }, s); };

    // 朝堂上眼下在争什么
    const stage = !pd ? "" : state.phase === "challenge" ? "等大家决定要不要质疑" : state.phase === "block" ? "看有没有人拦" : state.phase === "blockChallenge" ? "等大家决定要不要质疑这一拦"
      : state.phase === "lose" ? (P(state.loseKey) || {}).name + " 在挑折哪一位" : state.phase === "exchange" ? (P(pd.actor) || {}).name + " 在换人" : "";
    const court = coupCourt(t, state);
    // 记录：CardLog 那一份的形状（sys 淡、chat 是谁说的那句）
    const cardLog = [];
    state.log.forEach(function (e) {
      if (e.text) cardLog.push({ kind: e.t === "sys" ? "sys" : "move", player: e.key, text: e.text });
      if (e.say) { const p = P(e.key); cardLog.push({ kind: "chat", player: e.key, text: (p ? p.name : "") + "：“" + e.say + "”" }); }
    });
    // 底栏：轮到她的那一道口子才出按钮
    let bar;
    if (state.status === "done") bar = h("div", { className: "flex gap-2", style: { padding: "6px 0" } }, h("div", { style: { flex: 1 } }), btn("再来一局", again, { wk: "gamecoupagain", hot: true }));
    else if (myTurn) {
      const tgAct = pick && legal.find(function (l) { return l.act === pick; });
      bar = h("div", { "data-wk": "gamecoupacts" }, sayBox,
        tgAct ? h("div", { "data-wk": "gamecouptarget", style: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub } }, C.ACTIONS[pick].zh + "指谁："),
          tgAct.targets.map(function (k) { return btn(P(k).name, function () { doAct(pick, k); }, { key: k, wk: "gamecouptargetbtn", hot: true }); }),
          btn("算了", function () { setPick(null); }, { wk: "gamecoupcancel" }))
        : h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 } }, C.ACTION_KEYS.map(function (k) {
          const l = legal.find(function (x) { return x.act === k; }), Ak = C.ACTIONS[k];
          return btn(Ak.zh, function () { if (Ak.target) setPick(k); else doAct(k); }, { key: k, wk: "gamecoupact", part: k, dis: !l, hot: k === "coup" && legal.length === 1,
            badge: (Ak.claim ? "自称" + C.roleZh(Ak.claim) : k === "coup" ? "7 两" : k === "income" ? "+1" : "+2") });
        })),
        legal.length === 1 ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 6 } }, "手里满 " + C.MUST_COUP + " 两，这一手只能政变。") : null);
    } else if (myWindow) {
      const ph = state.phase, rs = C.blockRoles(state);
      const q = ph === "block" ? (pd.target === me.key ? (P(pd.actor) || {}).name + " 要对你" + A.zh + "，拦不拦？" : (P(pd.actor) || {}).name + " 要" + A.zh + "，拦不拦？")
        : ph === "blockChallenge" ? (P(pd.blocker) || {}).name + " 自称" + C.roleZh(pd.blockRole) + "，信不信？" : (P(pd.actor) || {}).name + " 自称" + C.roleZh(pd.claim) + "，信不信？";
      bar = h("div", { "data-wk": "gamecoupwindow", "data-phase": ph },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, q), sayBox,
        h("div", { style: { display: "grid", gridTemplateColumns: ph === "block" ? "repeat(" + (rs.length + 1) + ", 1fr)" : "1fr 1fr", gap: 8 } },
          ph === "block" ? rs.map(function (r) { return btn("用" + C.roleZh(r) + "挡", function () { doAnswer("block", r); }, { key: r, wk: "gamecoupblock", part: r, hot: true }); }).concat([btn("不挡", function () { doAnswer("pass"); }, { key: "pass", wk: "gamecouppass" })])
            : [btn("质疑", function () { doAnswer("challenge"); }, { key: "c", wk: "gamecoupchallenge", hot: true }), btn("不质疑", function () { doAnswer("pass"); }, { key: "p", wk: "gamecouppass" })]));
    } else if (myLose) {
      bar = h("div", { "data-wk": "gamecouplose" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, "要折一位亲信，挑一张亮出来："),
        h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } }, C.hidden(me).map(function (c, i) { return btn("折掉" + C.roleZh(c.role), function () { mine(function (n) { C.loseCard(n, me.key, c.role); }); }, { key: i, wk: "gamecouplosebtn", part: c.role }); })));
    } else if (myEx) {
      const ok = keep.length === pd.keep;
      bar = h("div", { "data-wk": "gamecoupexchange" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, margin: "4px 0 8px" } }, "挑 " + pd.keep + " 张留下，其余放回牌堆："),
        h("div", { style: { display: "flex", justifyContent: "center", gap: 8, overflowX: "auto", padding: "10px 0 6px" } }, pd.pool.map(function (r, i) {
          const on = keep.indexOf(i) >= 0;
          return h(CoupCard, { key: i, w: 56, c: { role: r }, on: on, onClick: function () { setKeep(on ? keep.filter(function (x) { return x !== i; }) : keep.length < pd.keep ? keep.concat([i]) : keep); } });
        })),
        h("div", { style: { display: "grid", marginTop: 6 } }, btn(ok ? "留下这 " + pd.keep + " 张" : "还要挑 " + (pd.keep - keep.length) + " 张", function () { const roles = keep.map(function (i) { return pd.pool[i]; }); setKeep([]); mine(function (n) { C.exchange(n, me.key, roles); }); }, { wk: "gamecoupkeep", hot: true, dis: !ok })));
    } else bar = h("div", { style: { padding: "12px 0", textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: fs(13) } },
      busy || (nd.kind === "action" ? (P(nd.keys[0]) || {}).name + " 在盘算…" : nd.kind === "window" ? "等大家拿主意…" : stage || "…"));

    const w = P(state.winner);
    return h("div", { "data-wk": "gameplay", "data-part": "coup", className: "h-full flex flex-col", style: K.table("coup", t) },
      h(Head, { zh: "政变", en: state.status === "done" ? "终局" : "第 " + state.turnNo + " 手 · 轮到 " + ((state.players[state.turn] || {}).name || ""), onBack: props.onBack, bg: "transparent" }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-3", style: { paddingTop: 12 } },
        h(K.CardSeats, { t: t, evalOf: { host: props, key: "coup", zh: "政变" }, log: cardLog, seats: state.players.map(function (p, i) {
          const out = !C.alive(p), left = C.hidden(p).length;
          return { key: p.key, name: p.name + (p.engineer ? " · 亲打" : ""), cards: left, char: K.seatChar(props, p), isUser: p.isUser, out: out,
            on: state.status === "playing" && nd.keys.indexOf(p.key) >= 0, sub: out ? "出局" : p.coins + " 两" };
        }) }),
        K.felt(court, "coup"),
        me && C.alive(me) ? h("div", { "data-wk": "gamecouphand", style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 12, padding: "10px 12px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.line } },
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginRight: 4 } }, "我手里 · " + me.coins + " 两"),
          me.cards.map(function (c, i) { return h(CoupCard, { key: i, c: c, w: 64 }); })) : null,
        me && !C.alive(me) && state.status === "playing" ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, marginBottom: 10, textAlign: "center" } }, "你出局了，接着看他们斗。") : null,
        h(K.CardLog, { t: t, part: "coup", log: cardLog, talking: !!busy || talking, seats: state.players.map(function (p) { return { key: p.key, char: K.seatChar(props, p) }; }) }),
        // 规则（她 2026-12-05「政变能不能写个规则在里面」）：点开看五种亲信、每一手能做什么、质疑和拦怎么算
        h(CoupRules, { t: t, Rules: K.Rules }),
        err ? h("div", { style: { color: "#c0553f", fontFamily: F_BODY, fontSize: fs(12), marginTop: 8 } }, err) : null,
        state.status === "done" ? h("div", { "data-wk": "gamecoupend", style: { textAlign: "center", padding: 22, fontFamily: F_DISPLAY, fontSize: fs(22), color: t.tint } },
          ((w && w.name) || "没人") + " 握着最后的亲信",
          notice ? h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(12), color: t.sub } }, notice) : null,
          h(K.KeepMem, { t: t, host: props, rep: function () {
            const ids = K.realCharIds(state.players);
            return { key: "coup", zh: "政变", ids: ids, wins: w && ids.indexOf(w.key) >= 0 ? [w.key] : [], meWin: me ? !!(w && w.isUser) : null, text: C.recap(state, "她"), procLabel: "过程", proc: C.procLines(state) };
          } })) : null),
      h("div", { "data-wk": "gamecoupbar", className: "shrink-0 px-3 pt-2", style: { paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + t.line, background: t.bg } }, bar));
  }
  root.CoupGame = CoupGame;
  root.CoupCard = CoupCard;
  // 别处摆同一张桌：同一张牌、同一块桌面、同一折规则（从这儿拿，不另画）
  root.CoupUI = { Card: CoupCard, court: coupCourt, btn: coupBtn, Rules: CoupRules, TINT: ROLE_TINT };
})(typeof window !== "undefined" ? window : globalThis);
