// ============================================================
// 情书 · 牌桌（规则全在 js/loveletter-core.js；这里只管画桌子、等她出手、问 AI 那一座）
//   问座位、名单、存档、收进记忆走 GameShared.loveletter（games.js 那一份），牌桌座位和记录用 GameShared.cards 的 Seats／Log。
//   一个 AI 回合只问一次：打哪张、指谁、猜几号、顺口一句；答不上或答得不合法就由手机按规矩替它出。
//   「照 TA 的世界」那一局开头多问一次：给两派叫法和十六种牌起名字。
//   乙派听墙根、闭门打完还要挑一下：她那边停在 state.pending 等底栏点；AI 那一座照 JSON 里的 pick 当场挑完。
// ============================================================
"use strict";
(function (root) {
  const h = React.createElement, { useState, useRef, useEffect } = React;
  const fz = function (n) { return "calc(" + n + "px * var(--app-fs, 1))"; };
  const TS = function (x) { return typeof transShow === "function" ? transShow(x) : x; };
  // 牌面照抽鬼牌那张 PlayCard 的比例、圆角、描边和影子（宽:高 1:1.4、圆角 w/6）；底色是平的，红字只给 8 号
  const INK = "#2f2a24", HOT = "#c0392b";
  const POWER_ZH = { guess: "猜牌", peek: "偷看", duel: "比牌", guard: "护身", redraw: "重摸", swap: "换牌", yield: "避让", hot: "烫手", plant: "伏笔", listen: "听墙根", probe: "试探", shut: "闭门", bet: "赌大小", pass: "传阅", expose: "揭发", recipient: "收信人" };
  const clone = function (x) { return JSON.parse(JSON.stringify(x)); };

  // 一张人物牌：v 是牌的数（派×10＋号；没有就是牌背），牌角只写号、w 宽、on 举起来（选中）
  const SIDE_INK = ["#6f8aa3", "#b08455"];   // 两派：淡青灰、淡赭
  function LLCard(props) {
    const C = root.LoveLetterCore, v = props.v, w = props.w || 38, hh = Math.round(w * 1.4), st = props.state, rad = Math.round(w / 6);
    const shadow = "0 2px 6px rgba(0,0,0,.22)";
    // 牌背就用抽鬼牌那张（同一个 PlayCard）
    if (!v) return h("span", { "data-wk": "llcard", "data-part": "back", style: { display: "inline-flex" } }, h(root.GameShared.cards.PlayCard, { back: true, w: w }));
    const big = w >= 50, small = w < 34, ink = v === 8 ? HOT : INK, side = C.sideOf(st, v), num = C.valOf(v);
    return h("div", { "data-wk": "llcard", "data-part": String(v), "data-on": props.on ? "1" : "0", onClick: props.onClick,
      style: { position: "relative", width: w, height: hh, borderRadius: rad, background: "#fbf7ef", color: ink, flexShrink: 0, boxSizing: "border-box",
        border: props.on ? "2px solid #e0a23a" : "1px solid rgba(47,42,36,.2)", boxShadow: props.on ? "0 0 0 3px rgba(224,162,58,.3), " + shadow : shadow,
        cursor: props.onClick ? "pointer" : "default", transform: props.lift ? "translateY(-10px)" : "none", transition: "transform .15s", overflow: "hidden" } },
      h("span", { style: { position: "absolute", left: Math.round(w * .08), top: Math.round(w * .05), fontFamily: F_DISPLAY, fontWeight: 700, fontSize: fz(Math.max(9, Math.round(w * .26))), lineHeight: 1 } }, num),
      small ? null : h("div", { style: { position: "absolute", inset: 0, padding: (big ? 16 : 13) + "px 2px 4px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" } },
        h("span", { style: { fontFamily: F_DISPLAY, fontSize: fz(big ? 14 : 9), lineHeight: 1.15, maxWidth: "100%", overflow: "hidden", whiteSpace: "normal", wordBreak: "break-all", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: big ? 3 : 2 } }, TS(C.cardName(st, v))),
        big ? h("span", { style: { fontFamily: F_BODY, fontSize: fz(10), color: "#6d6158", marginTop: 4 } }, POWER_ZH[C.ROLE[v].power]) : null,
        big ? h("span", { "data-wk": "llside", style: { fontFamily: F_BODY, fontSize: fz(9.5), color: SIDE_INK[side] || "#6d6158", marginTop: 2 } }, (st && st.factions ? st.factions[side] : "") || "") : null),
      // 底边一道细色条：哪一派（两种淡色）
      h("span", { "aria-hidden": "true", style: { position: "absolute", left: 0, right: 0, bottom: 0, height: Math.max(3, Math.round(w * .07)), background: SIDE_INK[side] || "transparent", opacity: .55 } }));
  }

  // 桌面中间那几块（这一桌和别处摆的同一份）：这一局的赢法、牌堆和扣着的那张、两人局亮在桌边的三张、每个人打出过的牌（一轮完了亮出手里那张）
  //   state 只要大家都看得见的那几样（别处拼的可以只是公开那份＋自己的手牌），o.ended＝这一轮完了，o.spectate＝观战亮手牌
  function llTableParts(t, state, o) {
    const C = root.LoveLetterCore, ended = !!(o && o.ended), spectate = !!(o && o.spectate);
    const small = function (s, col) { return h("div", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: col || t.fog, marginBottom: 6 } }, s); };
    const pile = h("div", { "data-wk": "llpile", key: "pile", style: { display: "flex", justifyContent: "center", alignItems: "flex-end", gap: 14, marginBottom: 12 } },
      h("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 } }, h(LLCard, { w: 34 }), small("牌堆 " + state.deck.length)),
      h("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, opacity: state.burned ? 1 : .35 } }, h(LLCard, { w: 34 }), small("扣着 1 张")),
      state.faceUp.length ? h("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 } },
        h("div", { style: { display: "flex", gap: 4 } }, state.faceUp.map(function (v, i) { return h(LLCard, { key: i, v: v, w: 38, state: state }); })), small("桌边亮着")) : null);
    const ag = C.agendaOf(state);
    const agendaLine = h("div", { "data-wk": "llagenda", key: "agenda", style: { textAlign: "center", marginBottom: 12, fontFamily: F_BODY, fontSize: fz(12), color: t.sub || t.fog, lineHeight: 1.6 } },
      h("span", { style: { fontFamily: F_DISPLAY, fontSize: fz(13.5), color: t.tint || t.ink } }, "这一局的赢法 · " + ag.zh), h("br"), ag.rule);
    const piles = state.players.map(function (p) {
      const shown = ended && state.reveal ? (state.reveal.find(function (r) { return r.key === p.key; }) || {}).hand || [] : spectate && !p.out ? p.hand : [];
      return h("div", { "data-wk": "lldiscard", "data-out": p.out ? "1" : "0", key: p.key, style: { marginBottom: 10, opacity: p.out ? .55 : 1 } },
        small(p.name + (p.out ? " · 出局" : p.shield ? " · 护身中" : "") + (state.roundWinners.indexOf(p.key) >= 0 ? " · 拿到这一轮的信" : "") + (p.discards.length ? " · 打出过" : " · 还没打牌")),
        h("div", { style: { display: "flex", justifyContent: "center", gap: 4, flexWrap: "wrap" } },
          p.discards.map(function (v, i) { return h(LLCard, { key: i, v: v, w: 38, state: state }); }),
          shown.length ? h("span", { key: "sep", style: { width: 1, alignSelf: "stretch", background: t.line, margin: "0 4px" } }) : null,
          shown.map(function (v, i) { return h(LLCard, { key: "h" + i, v: v, w: 38, state: state, on: true }); })));
    });
    return [agendaLine, pile].concat(piles);
  }
  // 底栏那两种钮：挑人／猜号的小圆钮、打出那颗大钮（别处摆同一张桌也用这两颗）
  function llChip(t, wk, key, label, on, fn) { return h("button", { "data-wk": typeof wk === "object" ? wk["data-wk"] : wk, "data-on": on ? "1" : "0", key: key, onClick: fn, className: "active:opacity-70", style: { minHeight: 40, padding: "0 12px", borderRadius: 999, border: "1px solid " + (on ? t.tint : t.line), background: on ? t.tint : t.bg2, color: on ? "#fff" : t.ink, fontFamily: F_BODY, fontSize: fz(13), flexShrink: 0 } }, label); }
  function llMain(t, wk, label, fn, dis) { return h("button", { "data-wk": typeof wk === "object" ? wk["data-wk"] : wk, onClick: fn, disabled: !!dis, className: "active:opacity-70", style: { flex: 1, minHeight: 42, padding: "0 16px", borderRadius: 10, border: "1px solid " + t.tint, background: t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fz(13.5), opacity: dis ? .45 : 1 } }, label); }
  // 「规则」那一折：怎么玩、两派十六种人各管什么、还剩几张没露面（unseen 是这一座眼里的）
  function LLRules(props) {
    const S = root.GameShared, C = root.LoveLetterCore, t = props.t, state = props.state, unseen = props.unseen;
    return h(S.cards.Rules, { t: t, part: "loveletter", title: "规则：怎么玩、这副牌两派各八种人" },
          S.cards.rulesSec(t, "怎么玩", ["每人手里一张牌。轮到你先摸一张，再从两张里打出一张，效果马上生效。", "一轮里被淘汰的人出局；最后只剩一个人，或者牌摸完时照这一局的赢法胜出的人，拿一封信。", "这一局的赢法：" + C.agendaOf(state).zh + "——" + C.agendaOf(state).rule, "先攒够 " + state.goal + " 封信的人赢。"]),
          h("div", { "data-wk": "llroster" }, [0, 1].map(function (sd) {
          return h("div", { key: sd, "data-wk": "llrosterside", "data-part": String(sd) },
            h("div", { style: { padding: "10px 0 4px", fontFamily: F_DISPLAY, fontSize: fz(13.5), color: SIDE_INK[sd], borderTop: sd ? "1px solid " + t.line : "none" } }, ((state.factions || [])[sd] || "") + " · 1 到 8 号"),
            C.ROLES.filter(function (r) { return r.side === sd; }).map(function (r) {
              const fl = (state.roster[sd * 8 + r.v - 1] || {}).flavor || "";
              return h("div", { key: r.c, style: { display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: "1px solid " + t.line } },
                h(LLCard, { v: r.c, w: 38, state: state }),
                h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fz(12), color: t.ink, lineHeight: 1.6 } },
                  h("div", null, h("span", { style: { color: SIDE_INK[sd] } }, TS(C.cardName(state, r.c)) , " · " + POWER_ZH[r.power] + "　"), r.rule),
                  fl ? h("div", { style: { color: t.fog, fontSize: fz(11.5) } }, TS(fl)) : null,
                  h("div", { style: { color: t.fog, fontSize: fz(11) } }, "一共 " + r.n + " 张 · 还没露面 " + unseen[r.c] + " 张")));
            }));
        })));
  }

  function LoveLetterGame(props) {
    const S = root.GameShared, X = S.loveletter, C = root.LoveLetterCore, t = props.t, api = props.active, cfg = props.config || {};
    const pf = props.profile || {}, uName = typeof userName === "function" ? userName(pf) : "我";
    const restored = props.savedState && props.savedState.state && props.savedState.state.rules === 2 ? props.savedState.state : null;   // 八张那副的旧存档接不上新牌，重开
    const seats0 = useRef(null); if (!seats0.current) seats0.current = X.players(props, 4);
    const fresh = function (roster) { return C.newMatch(seats0.current, { theme: cfg.llTheme || "palace", roster: roster, goalMode: cfg.llGoal, easy: cfg.mode === "easy" }); };
    const [state, setState] = useState(function () {
      if (restored && restored.players && restored.status !== "matchEnd") return restored;
      return cfg.llTheme === "world" ? { status: "theming", players: [], log: [] } : fresh();
    });
    const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sel, setSel] = useState(0), [tgt, setTgt] = useState(""), [guess, setGuess] = useState(0), [call, setCall] = useState(""), [pend, setPend] = useState(0), [say, setSay] = useState("");
    const running = useRef("");
    const spectate = cfg.mode === "spectate";
    // 照 TA 的世界：上桌角色的人设（入局时已并进世界书）一起给，一次起好两派叫法和十六个名字；起不出来就用宫里那副
    useEffect(function () {
      if (state.status !== "theming" || running.current === "theme") return;
      running.current = "theme";
      const real = seats0.current.filter(function (p) { return !p.isUser && !p.isNpc; });
      const world = real.map(function (p) { return "「" + p.name + "」\n" + String(p.persona || "").slice(0, 1500); }).join("\n\n");
      if (!real.length || !api) { setErr(real.length ? "没配线路，先用宫里那副牌" : "桌上没有角色，先用宫里那副牌"); setState(fresh()); running.current = ""; return; }
      S.call(api, C.themePrompt({ world: world }), [{ role: "user", content: "开始。" }], { tag: "情书·换牌名" })
        .then(function (raw) { const r = C.parseRoster(X.json(raw), "palace"); if (!r) throw new Error("名字没起全"); setState(fresh(r)); })
        .catch(function (e) { setErr("没换成 TA 世界里的名字（" + ((e && e.message) || "没接上") + "），先用宫里那副牌"); setState(fresh()); })
        .finally(function () { running.current = ""; });
    }, [state.status]);
    useEffect(function () {
      if (state.status === "theming") return;
      if (state.status === "matchEnd") { X.clear("loveletter"); return; }
      const me = state.players.find(function (p) { return p.isUser; });
      X.save("loveletter", { config: cfg, state: state, label: "第 " + state.round + " 轮" + (me ? " · 你有 " + me.tokens + " 封信" : "") });
    }, [state]);
    const chatOf = function () { return ""; };   // 最近聊天和关系网都由公共的座位那一份带（seatIdentity / voiceBrief），这儿不再另拼一份
    // 一手打出去：说的话单独进一行桌上话（出屏走翻译那条路），再结算这张牌
    const commit = function (base, mv, line, tag) {
      const n = clone(base), p = n.players[n.turn], s = String(line || "").trim();
      if (s) n.log.push({ kind: "chat", player: p.key, text: p.name + "：“" + s.slice(0, 160) + "”" });
      C.play(n, mv, "");
      if (tag && n.log.length) n.log[n.log.length - 1].text += tag;
      return n;
    };
    // 边打边聊（她 2026-12-05「本来就是边闲聊边打牌，不要等他下一手」）：她一开口，桌上的人马上接——跟 UNO 同一个公共的，只摆公开的
    const talking = X.talk(props, state, setState, { on: state.status !== "theming", zh: "情书", ready: false, every: 0, view: function () { return C.rulesText(state) + "\n\n" + C.publicView(state, -1) + "\n\n" + X.publicLog(state); } });
    // AI 那一座：一回合一次调用；凑数的 NPC、没线路时手机按规矩替它出
    useEffect(function () {
      if (state.status !== "playing" || busy) return;
      const cur = state.players[state.turn]; if (!cur || cur.isUser) return;
      if (state.pending) { try { const n = clone(state); C.resolve(n, C.pickFor(n, "大")); setState(n); } catch (e) { setErr("这手没接稳：" + e.message); } return; }
      const turnId = state.id + "#" + state.round + "#" + state.log.length;
      if (running.current === turnId) return; running.current = turnId; setBusy(true); setErr("");
      const local = function (line, tag) { try { setState(commit(state, C.botMove(state, state.turn), line, tag)); } catch (e) { setErr("这手没接稳：" + e.message); } };
      if (cur.isNpc || (!api && !cur.engineer)) { setTimeout(function () { local(""); running.current = ""; setBusy(false); }, 800); return; }
      const sys = S.voiceRules() + C.turnPrompt({ state: state, idx: state.turn, uName: uName, who: X.identity(cur) + chatOf(cur), sayFree: S.sayFree });
      X.route(cur, api, sys, [{ role: "user", content: "轮到你出牌。" }], { game: "loveletter", turnId: turnId, expect: "{\"card\":1,\"target\":\"...\",\"guess\":2,\"call\":\"\",\"pick\":\"\",\"say\":[\"...\"]}", timeout: 60000, ai: { tag: "情书" } })
        .then(function (r) {
          const j = r && r.value ? X.json(r.value) : {}, mv = C.parseMove(state, state.turn, j), line = S.sayList(j.say).join(" ");
          if (mv) setState(commit(state, mv, line)); else local(line, "（这手没说清，手机按规矩替" + cur.name + "出了）");
        })
        .catch(function () { local(""); })
        .finally(function () { running.current = ""; setBusy(false); });
    }, [state, busy]);

    if (state.status === "theming") return h("div", { "data-wk": "gameplay", "data-part": "loveletter", "data-kind": "loading", className: "h-full flex flex-col", style: S.tableBg("loveletter", t) },
      h(Head, { zh: "情书", en: "正在换牌名", onBack: props.onBack, bg: "transparent" }),
      h("div", { "data-wk": "lltheming", className: "flex-1 min-h-0 flex items-center justify-center px-6", style: { fontFamily: F_BODY, fontSize: fz(13.5), color: t.sub, textAlign: "center", lineHeight: 1.8 } }, "照他们的世界给两派十六种牌起名字…"));

    const userIdx = state.players.findIndex(function (p) { return p.isUser; }), u = state.players[userIdx];
    const cur = state.players[state.turn], myTurn = state.status === "playing" && cur && cur.isUser;
    const opts = myTurn ? C.legalPlays(state, state.turn) : [], o = opts.find(function (x) { return x.c === sel; }) || null;
    const ready = o && (!o.needTarget || o.targets.indexOf(tgt) >= 0) && (!o.needGuess || guess >= 2) && (!o.needCall || !!call);
    const myPend = myTurn && state.pending && state.pending.by === cur.key ? state.pending : null;
    const pick = function (v) { const oo = opts.find(function (x) { return x.c === v; }); if (!oo) return; setSel(v); setGuess(0); setCall(""); setTgt(oo.needTarget && oo.targets.length === 1 ? oo.targets[0] : ""); setErr(""); };
    const userPlay = function () {
      if (!ready) return;
      try { setState(commit(state, { c: sel, target: tgt || null, guess: guess, call: call, ask: true }, say)); setSel(0); setTgt(""); setGuess(0); setCall(""); setPend(0); setSay(""); setErr(""); } catch (e) { setErr(e.message); }
    };
    // 听墙根／闭门打完那一下：她点一张，再按底下那颗
    const settlePend = function () { if (!myPend || !pend) return; try { const n = clone(state); C.resolve(n, pend); setState(n); setPend(0); setErr(""); } catch (e) { setErr(e.message); } };
    const next = function () { try { const n = clone(state); C.nextRound(n); setState(n); setErr(""); } catch (e) { setErr(e.message); } };
    const again = function () { setSel(0); setTgt(""); setGuess(0); setCall(""); setPend(0); setErr(""); setState(state.theme === "world" ? C.newMatch(seats0.current, { theme: "world", roster: state.roster, factions: state.factions, goalMode: cfg.llGoal, easy: cfg.mode === "easy" }) : fresh(undefined)); };
    const nameOf = function (k) { const p = state.players.find(function (x) { return x.key === k; }); return p ? p.name : ""; };
    const seatsView = state.players.map(function (p, i) {
      return { key: p.key, name: p.name, char: X.seatChar(props, p), isUser: p.isUser, on: i === state.turn && state.status === "playing", out: p.out, hot: state.roundWinners.indexOf(p.key) >= 0, cards: p.out ? 0 : p.hand.length,
        sub: p.out ? "出局 · 信 " + p.tokens : (p.shield ? "护身 · " : "") + "信 " + p.tokens + "/" + state.goal };
    });
    const unseen = C.unseen(state, userIdx >= 0 ? userIdx : null);
    const small = function (s, col) { return h("div", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: col || t.fog, marginBottom: 6 } }, s); };
    const chipBtn = function (wk, key, label, on, fn) { return llChip(t, wk, key, label, on, fn); };
    const mainBtn = function (wk, label, fn, dis) { return llMain(t, wk, label, fn, dis); };
    const mineNotes = u ? (state.seen[u.key] || []) : [];
    const ids = X.realIds(state.players);
    const ended = state.status === "roundEnd" || state.status === "matchEnd";
    const status = state.status === "matchEnd" ? "终局" : state.status === "roundEnd" ? "第 " + state.round + " 轮结束" : "第 " + state.round + " 轮 · 轮到 " + (cur ? cur.name : "—");
    const barStyle = { paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + t.line, background: t.bg };
    const tableParts = llTableParts(t, state, { ended: ended, spectate: spectate });

    return h("div", { "data-wk": "gameplay", "data-part": "loveletter", className: "h-full flex flex-col", style: S.tableBg("loveletter", t) },
      h(Head, { zh: "情书", en: status, onBack: props.onBack, bg: "transparent" }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-3", style: { paddingTop: 12 } },
        h(S.cards.Seats, { t: t, evalOf: { host: props, key: "loveletter", zh: "情书" }, log: state.log, seats: seatsView }),
        S.cards.felt(tableParts, "loveletter"),
        // 我手里：跟抽鬼牌那一排同一个样子；轮到我时点一张举起来，再在底下挑人、按「打出」
        u && !u.out && state.status === "playing" ? h("div", { "data-wk": "llhand", "data-part": "mine", style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap", marginBottom: 12, padding: "14px 12px 10px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.line } },
          h("span", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: t.fog, marginRight: 4 } }, myPend ? "手上" : myTurn ? "点一张打出" : "我手里"),
          u.hand.map(function (v, i) { return h(LLCard, { key: i + "_" + v, v: v, w: 62, state: state, on: myTurn && !myPend && sel === v, lift: myTurn && !myPend && sel === v, onClick: myTurn && !myPend ? function () { pick(v); } : null }); })) : null,
        // 只有她自己知道的（偷看、比牌、换牌看到的）
        mineNotes.length ? h("div", { "data-wk": "llknow", style: { marginBottom: 12, padding: "9px 12px", borderRadius: 13, background: t.bg2, border: "1px dashed " + t.line, fontFamily: F_BODY, fontSize: fz(12), color: t.sub, lineHeight: 1.6 } },
          h("div", { style: { color: t.fog, fontSize: fz(11), marginBottom: 2 } }, "只有你知道的"), mineNotes.slice(-4).map(function (x, i) { return h("div", { key: i }, TS(x)); })) : null,
        ended ? h("div", { "data-wk": "llresult", style: { textAlign: "center", padding: "6px 0 12px", fontFamily: F_DISPLAY, fontSize: fz(state.status === "matchEnd" ? 22 : 17), color: t.tint } },
          state.status === "matchEnd" ? state.matchWinners.map(nameOf).join("、") + " 先攒够 " + state.goal + " 封信，赢了！" : "这一轮的信给了 " + state.roundWinners.map(nameOf).join("、")) : null,
        h(S.cards.Log, { t: t, part: "loveletter", log: state.log, seats: seatsView, talking: talking || (busy && cur && !cur.isUser) }),
        // 这副牌：两派十六种人各管什么、还剩几张没露面
        h(LLRules, { t: t, state: state, unseen: unseen }),
        err ? h("div", { style: { color: "#c0553f", fontFamily: F_BODY, fontSize: fz(12), marginTop: 8 } }, err) : null,
        state.status === "matchEnd" ? h(X.KeepMem, { t: t, host: props, rep: function () {
          return { key: "loveletter", zh: "情书", ids: ids, wins: ids.filter(function (id) { return state.matchWinners.indexOf(id) >= 0; }), meWin: u ? state.matchWinners.indexOf(u.key) >= 0 : null,
            text: C.recap(state, "她"), procLabel: "每一轮", proc: state.log.filter(function (x) { return x.kind === "sys" && x.text.indexOf("拿到一封信") >= 0; }).map(function (x) { return x.text; }) };
        } }) : null),
      // 底栏：跟抽鬼牌、花火一样——一行提示、要挑的那几颗、说一句（公共的 CardSay）
      state.status === "matchEnd" ? h("div", { "data-wk": "gameactions", "data-part": "loveletter", className: "shrink-0 px-3 pt-2", style: Object.assign({ paddingBottom: COMPOSER_PAD_BOTTOM }, barStyle) }, h("div", { className: "flex gap-2", style: { padding: "6px 0" } }, mainBtn({ "data-wk": "llagain" }, "再来一局", again))) :
      state.status === "roundEnd" ? h("div", { "data-wk": "gameactions", "data-part": "loveletter", className: "shrink-0 px-3 pt-2", style: Object.assign({ paddingBottom: COMPOSER_PAD_BOTTOM }, barStyle) },
        h("div", { style: { fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, textAlign: "center", marginBottom: 7 } }, "下一轮从 " + nameOf(state.players[state.starter].key) + " 开始"), h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llnext" }, "下一轮", next))) :
      myPend ? h("div", { "data-wk": "gameactions", "data-part": "loveletter", className: "shrink-0 px-3 pt-2", style: Object.assign({ paddingBottom: COMPOSER_PAD_BOTTOM }, barStyle) },
        h("div", { style: { fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, textAlign: "center", marginBottom: 7, lineHeight: 1.5 } },
          myPend.kind === "keep" ? "闭门：两张里留一张在手上，另一张压到牌堆最底下（只有你知道）。" : "听墙根：牌堆最上面这两张只有你看得到，点一张放在最上面，另一张压在它下面。"),
        h("div", { "data-wk": "llpending", "data-part": myPend.kind, style: { display: "flex", gap: 12, justifyContent: "center", marginBottom: 10, paddingTop: 10 } },
          myPend.cards.map(function (c, i) { return h(LLCard, { key: i + "_" + c, v: c, w: 62, state: state, on: pend === c, lift: pend === c, onClick: function () { setPend(c); } }); })),
        h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llpendok" }, !pend ? "先点一张" : myPend.kind === "keep" ? "留下 " + C.cardName(state, pend) : "把 " + C.cardName(state, pend) + " 放最上面", settlePend, !pend))) :
      myTurn ? h("div", { "data-wk": "gameactions", "data-part": "loveletter", className: "shrink-0 px-3 pt-2", style: Object.assign({ paddingBottom: COMPOSER_PAD_BOTTOM }, barStyle) },
        h("div", { style: { fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, textAlign: "center", marginBottom: 7, lineHeight: 1.5 } },
          !o ? (C.mustYield(u.hand) ? "手里有 7 号「" + C.cardName(state, 7) + "」又有 5 号或 6 号，只能先打 7 号" : "点上面一张牌举起来") : C.ROLE[o.c].rule + (o.needTarget || C.TARGETED.indexOf(C.ROLE[o.c].power) < 0 ? "" : " 现在谁都指不到，打了白打。")),
        o && o.needTarget ? h("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", marginBottom: 7 } }, o.targets.map(function (k) { return chipBtn({ "data-wk": "lltarget" }, k, k === u.key ? "自己" : nameOf(k), tgt === k, function () { setTgt(k); }); })) : null,
        o && o.needGuess ? h("div", { style: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 7 } }, [2, 3, 4, 5, 6, 7, 8].map(function (g) { return chipBtn({ "data-wk": "llguess" }, g, "猜 " + g + " 号", guess === g, function () { setGuess(g); }); })) : null,
        o && o.needCall ? h("div", { style: { display: "flex", gap: 6, justifyContent: "center", marginBottom: 7 } }, [["大", "喊大（5～8）"], ["小", "喊小（1～3）"]].map(function (x) { return chipBtn({ "data-wk": "llcall" }, x[0], x[1], call === x[0], function () { setCall(x[0]); }); })) : null,
        o ? h("div", { className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn({ "data-wk": "llplay" }, "打出 " + C.cardName(state, o.c), userPlay, !ready)) : null,
        h("div", { "data-wk": "llsay" }, h(X.Say, { t: t, state: state, setState: setState, value: say, setValue: setSay, talking: talking, placeholder: "顺便说一句（想诈就诈）", style: {} }))) :
      h("div", { className: "shrink-0 px-3 pt-2", style: Object.assign({ paddingBottom: COMPOSER_PAD_BOTTOM }, barStyle) },
        u && !u.out ? h("div", { "data-wk": "llsay" }, h(X.Say, { t: t, state: state, setState: setState, value: say, setValue: setSay, talking: talking, placeholder: "说一句", style: {} })) : null,
        h("div", { style: { padding: "2px 0 10px", textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: fz(13) } }, u && u.out ? "你这一轮出局了，看他们打完" : busy ? (cur ? cur.name : "TA") + " 在挑牌…" : (cur ? cur.name : "TA") + " 要出牌了")));
  }
  root.LoveLetterGame = LoveLetterGame;
  // 别处摆同一张桌：同一张牌、同一块桌面、同一折规则（从这儿拿，不另画）
  root.LoveLetterUI = { LLCard: LLCard, tableParts: llTableParts, Rules: LLRules, chip: llChip, main: llMain, POWER_ZH: POWER_ZH, SIDE_INK: SIDE_INK };
})(typeof window !== "undefined" ? window : globalThis);
