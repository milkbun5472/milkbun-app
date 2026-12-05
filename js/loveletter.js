// ============================================================
// 情书 · 牌桌（规则全在 js/loveletter-core.js；这里只管画桌子、等她出手、问 AI 那一座）
//   问座位、名单、存档、收进记忆走 GameShared.loveletter（games.js 那一份），牌桌座位和记录用 GameShared.cards 的 Seats／Log。
//   一个 AI 回合只问一次：打哪张、指谁、猜几号、顺口一句；答不上或答得不合法就由手机按规矩替它出。
//   「照 TA 的世界」那一局开头多问一次：给八种牌起名字。
// ============================================================
"use strict";
(function (root) {
  const h = React.createElement, { useState, useRef, useEffect } = React;
  const fz = function (n) { return "calc(" + n + "px * var(--app-fs, 1))"; };
  const TS = function (x) { return typeof transShow === "function" ? transShow(x) : x; };
  // 每个数值一种浅底色（平的，不渐变）；墨色统一
  const FACE = { 1: "#ebe5da", 2: "#dfe7e9", 3: "#eee0d5", 4: "#e1e9dc", 5: "#e7e1ee", 6: "#f1e7d1", 7: "#f2e0e1", 8: "#f4e2d6" };
  const EDGE = { 1: "#b9ad9a", 2: "#8fa6ad", 3: "#c29a7e", 4: "#93ab88", 5: "#a596b8", 6: "#c2a25c", 7: "#c48d91", 8: "#b5524a" };
  const INK = "#3b302a", BACK = "#8e5a4f";
  const POWER_ZH = { guess: "猜牌", peek: "偷看", duel: "比牌", guard: "护身", redraw: "重摸", swap: "换牌", yield: "退让", crown: "离手即输" };
  const clone = function (x) { return JSON.parse(JSON.stringify(x)); };

  // 一张人物牌：v 数值（没有就是牌背）、w 宽、on 选中
  function LLCard(props) {
    const C = root.LoveLetterCore, v = props.v, w = props.w || 54, hh = Math.round(w * 1.4), st = props.state;
    if (!v) return h("div", { "data-wk": "llcard", "data-part": "back", style: { width: w, height: hh, borderRadius: 8, background: BACK, border: "2px solid #f4ede2", flexShrink: 0, boxSizing: "border-box" } });
    const big = w >= 64, small = w < 44;
    return h("div", { "data-wk": "llcard", "data-part": String(v), "data-on": props.on ? "1" : "0", onClick: props.onClick,
      style: { position: "relative", width: w, height: hh, borderRadius: 8, background: FACE[v], border: (props.on ? 2.5 : 1.5) + "px solid " + (props.on ? INK : EDGE[v]), color: INK, flexShrink: 0, boxSizing: "border-box",
        cursor: props.onClick ? "pointer" : "default", transform: props.on ? "translateY(-8px)" : "none", transition: "transform .15s", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4px 3px", textAlign: "center", overflow: "hidden" } },
      h("span", { style: { position: "absolute", left: 5, top: 3, fontFamily: F_DISPLAY, fontWeight: 700, fontSize: fz(big ? 17 : 12), color: v === 8 ? EDGE[8] : INK } }, v),
      // 小牌（桌上打出来的）只够一行名字：截断，免得压到角上的数字
      h("span", { style: small ? { alignSelf: "stretch", marginTop: 14, fontFamily: F_BODY, fontSize: fz(9.5), lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }
        : { fontFamily: F_DISPLAY, fontSize: fz(big ? 15 : 11.5), lineHeight: 1.2, marginTop: big ? 6 : 10, wordBreak: "break-all" } }, TS(C.cardName(st, v))),
      big ? h("span", { style: { fontFamily: F_BODY, fontSize: fz(10.5), color: "#6d6158", marginTop: 4 } }, POWER_ZH[C.ROLE[v].power]) : null);
  }

  function LoveLetterGame(props) {
    const S = root.GameShared, X = S.loveletter, C = root.LoveLetterCore, t = props.t, api = props.active, cfg = props.config || {};
    const pf = props.profile || {}, uName = typeof userName === "function" ? userName(pf) : "我";
    const restored = props.savedState && props.savedState.state;
    const seats0 = useRef(null); if (!seats0.current) seats0.current = X.players(props, 4);
    const fresh = function (roster) { return C.newMatch(seats0.current, { theme: cfg.llTheme || "palace", roster: roster, goalMode: cfg.llGoal, easy: cfg.mode === "easy" }); };
    const [state, setState] = useState(function () {
      if (restored && restored.players && restored.status !== "matchEnd") return restored;
      return cfg.llTheme === "world" ? { status: "theming", players: [], log: [] } : fresh();
    });
    const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [sel, setSel] = useState(0), [tgt, setTgt] = useState(""), [guess, setGuess] = useState(0), [say, setSay] = useState(""), [showRoster, setShowRoster] = useState(false);
    const running = useRef("");
    const spectate = cfg.mode === "spectate";
    // 照 TA 的世界：上桌角色的人设（入局时已并进世界书）一起给，一次起好八个名字；起不出来就用宫里那副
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
    const chatOf = function (p) { return cfg.injectChat && props.recentChatFor && !p.isNpc ? "\n【你们最近聊的】" + String(props.recentChatFor(p.key) || "").slice(-600) : ""; };
    // 一手打出去：说的话单独进一行桌上话（出屏走翻译那条路），再结算这张牌
    const commit = function (base, mv, line, tag) {
      const n = clone(base), p = n.players[n.turn], s = String(line || "").trim();
      if (s) n.log.push({ kind: "chat", player: p.key, text: p.name + "：“" + s.slice(0, 160) + "”" });
      C.play(n, mv, "");
      if (tag && n.log.length) n.log[n.log.length - 1].text += tag;
      return n;
    };
    // AI 那一座：一回合一次调用；凑数的 NPC、没线路时手机按规矩替它出
    useEffect(function () {
      if (state.status !== "playing" || busy) return;
      const cur = state.players[state.turn]; if (!cur || cur.isUser) return;
      const turnId = state.id + "#" + state.round + "#" + state.log.length;
      if (running.current === turnId) return; running.current = turnId; setBusy(true); setErr("");
      const local = function (line, tag) { try { setState(commit(state, C.botMove(state, state.turn), line, tag)); } catch (e) { setErr("这手没接稳：" + e.message); } };
      if (cur.isNpc || (!api && !cur.engineer)) { setTimeout(function () { local(""); running.current = ""; setBusy(false); }, 800); return; }
      const sys = S.voiceRules() + C.turnPrompt({ state: state, idx: state.turn, uName: uName, who: X.identity(cur) + chatOf(cur), sayFree: S.sayFree });
      X.route(cur, api, sys, [{ role: "user", content: "轮到你出牌。" }], { game: "loveletter", turnId: turnId, expect: "{\"card\":1,\"target\":\"...\",\"guess\":2,\"say\":[\"...\"]}", timeout: 150000, ai: { tag: "情书" } })
        .then(function (r) {
          const j = r && r.value ? X.json(r.value) : {}, mv = C.parseMove(state, state.turn, j), line = S.sayList(j.say).join(" ");
          if (mv) setState(commit(state, mv, line)); else local(line, "（这手没说清，手机按规矩替" + cur.name + "出了）");
        })
        .catch(function () { local(""); })
        .finally(function () { running.current = ""; setBusy(false); });
    }, [state, busy]);

    if (state.status === "theming") return h("div", { "data-wk": "gameplay", "data-part": "loveletter", "data-kind": "loading", className: "h-full flex flex-col", style: S.tableBg("loveletter", t) },
      h(Head, { zh: "情书", en: "正在换牌名", onBack: props.onBack, bg: "transparent" }),
      h("div", { "data-wk": "lltheming", className: "flex-1 min-h-0 flex items-center justify-center px-6", style: { fontFamily: F_BODY, fontSize: fz(13.5), color: t.sub, textAlign: "center", lineHeight: 1.8 } }, "照他们的世界给八种牌起名字…"));

    const userIdx = state.players.findIndex(function (p) { return p.isUser; }), u = state.players[userIdx];
    const cur = state.players[state.turn], myTurn = state.status === "playing" && cur && cur.isUser;
    const opts = myTurn ? C.legalPlays(state, state.turn) : [], o = opts.find(function (x) { return x.v === sel; }) || null;
    const ready = o && (!o.needTarget || o.targets.indexOf(tgt) >= 0) && (!o.needGuess || guess >= 2);
    const pick = function (v) { const oo = opts.find(function (x) { return x.v === v; }); if (!oo) return; setSel(v); setGuess(0); setTgt(oo.needTarget && oo.targets.length === 1 ? oo.targets[0] : ""); setErr(""); };
    const userPlay = function () {
      if (!ready) return;
      try { setState(commit(state, { v: sel, target: tgt || null, guess: guess }, say)); setSel(0); setTgt(""); setGuess(0); setSay(""); setErr(""); } catch (e) { setErr(e.message); }
    };
    const sayOnly = function () { const s = say.trim(); if (!s || !u) return; const n = clone(state); n.log.push({ kind: "chat", player: u.key, text: u.name + "：“" + s.slice(0, 160) + "”" }); setState(n); setSay(""); };
    const next = function () { try { const n = clone(state); C.nextRound(n); setState(n); setErr(""); } catch (e) { setErr(e.message); } };
    const again = function () { setSel(0); setTgt(""); setGuess(0); setErr(""); setState(fresh(state.theme === "world" ? state.roster : undefined)); };
    const nameOf = function (k) { const p = state.players.find(function (x) { return x.key === k; }); return p ? p.name : ""; };
    const seatsView = state.players.map(function (p, i) {
      return { key: p.key, name: p.name, char: X.seatChar(props, p), isUser: p.isUser, on: i === state.turn && state.status === "playing", out: p.out, hot: state.roundWinners.indexOf(p.key) >= 0, cards: p.out ? 0 : p.hand.length, sub: "信 " + p.tokens + "/" + state.goal + (p.shield ? " · 护身" : "") };
    });
    const unseen = C.unseen(state, userIdx >= 0 ? userIdx : null);
    const sub = function (s) { return h("div", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: t.fog, marginBottom: 6 } }, s); };
    const chipBtn = function (wk, key, label, on, fn) { return h("button", { "data-wk": wk, "data-on": on ? "1" : "0", key: key, onClick: fn, className: "active:opacity-70", style: { minHeight: 40, padding: "0 12px", borderRadius: 999, border: "1px solid " + (on ? t.tint : t.line), background: on ? t.tint : t.bg2, color: on ? "#fff" : t.ink, fontFamily: F_BODY, fontSize: fz(13), flexShrink: 0 } }, label); };
    const mainBtn = function (wk, label, fn, dis) { return h("button", { "data-wk": wk, onClick: fn, disabled: !!dis, className: "active:opacity-80", style: { minHeight: 44, padding: "0 18px", borderRadius: 12, border: "none", background: dis ? t.line : t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fz(14), fontWeight: 600, flexShrink: 0, opacity: dis ? .6 : 1 } }, label); };
    const mineNotes = u ? (state.seen[u.key] || []) : [];
    const ids = X.realIds(state.players);
    const status = state.status === "matchEnd" ? "终局" : state.status === "roundEnd" ? "第 " + state.round + " 轮结束" : "第 " + state.round + " 轮 · 轮到 " + (cur ? cur.name : "—");

    return h("div", { "data-wk": "gameplay", "data-part": "loveletter", className: "h-full flex flex-col", style: S.tableBg("loveletter", t) },
      h(Head, { zh: "情书", en: status, onBack: props.onBack, bg: "transparent" }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-3", style: { paddingTop: 10 } },
        h(S.cards.Seats, { t: t, evalOf: { host: props, key: "loveletter", zh: "情书" }, log: state.log, seats: seatsView }),
        // 桌面：牌堆、桌边亮着的、每人打出来的
        h("div", { "data-wk": "lltable", style: { background: t.bg2, border: "1px solid " + t.line, borderRadius: 14, padding: "10px 12px", marginBottom: 12 } },
          h("div", { "data-wk": "llpile", style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" } },
            h(LLCard, { w: 30 }),
            h("span", { style: { fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub } }, "牌堆还剩 " + state.deck.length + " 张，另有一张扣着"),
            state.faceUp.length ? h("span", { style: { display: "flex", alignItems: "center", gap: 4, marginLeft: "auto" } }, h("span", { style: { fontFamily: F_BODY, fontSize: fz(11), color: t.fog } }, "桌边亮着"), state.faceUp.map(function (v, i) { return h(LLCard, { key: i, v: v, w: 34, state: state }); })) : null),
          state.players.map(function (p) {
            return h("div", { "data-wk": "lldiscard", "data-out": p.out ? "1" : "0", key: p.key, style: { display: "flex", alignItems: "center", gap: 6, padding: "5px 0", borderTop: "1px dashed " + t.line, opacity: p.out ? .55 : 1 } },
              h("span", { style: { width: 58, flexShrink: 0, fontFamily: F_BODY, fontSize: fz(12), color: t.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name),
              h("div", { style: { flex: 1, minWidth: 0, display: "flex", gap: 3, overflowX: "auto" } }, p.discards.length ? p.discards.map(function (v, i) { return h(LLCard, { key: i, v: v, w: 34, state: state }); }) : h("span", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: t.fog } }, "还没打牌")),
              h("span", { style: { flexShrink: 0, fontFamily: F_BODY, fontSize: fz(11), color: p.out ? t.fog : p.shield ? t.tint : t.fog } }, p.out ? "出局" : p.shield ? "护身中" : ""));
          })),
        // 只有她自己知道的（偷看、比牌、换牌看到的）
        mineNotes.length ? h("div", { "data-wk": "llknow", style: { padding: "9px 12px", borderRadius: 12, border: "1px dashed " + t.tint, marginBottom: 12, fontFamily: F_BODY, fontSize: fz(12.5), color: t.ink, lineHeight: 1.7 } },
          sub("只有你知道的"), mineNotes.slice(-4).map(function (x, i) { return h("div", { key: i }, TS(x)); })) : null,
        // 观战：看得见每个人的牌
        spectate && state.status === "playing" ? h("div", { "data-wk": "llhand", "data-part": "spectate", style: { marginBottom: 12 } }, sub("他们手里（只有你看得见）"),
          h("div", { style: { display: "flex", flexWrap: "wrap", gap: 10 } }, state.players.filter(function (p) { return !p.out; }).map(function (p) {
            return h("div", { key: p.key, style: { display: "flex", alignItems: "center", gap: 4 } }, h("span", { style: { fontFamily: F_BODY, fontSize: fz(12), color: t.sub } }, p.name), p.hand.map(function (v, i) { return h(LLCard, { key: i, v: v, w: 40, state: state }); }));
          }))) : null,
        // 一轮结束：亮出每个人手里那张
        (state.status === "roundEnd" || state.status === "matchEnd") && state.reveal ? h("div", { "data-wk": "llresult", style: { padding: "12px", borderRadius: 14, background: t.bg2, border: "1px solid " + t.tint, marginBottom: 12 } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(16), color: t.tint, marginBottom: 8, textAlign: "center" } },
            state.status === "matchEnd" ? state.matchWinners.map(nameOf).join("、") + " 先攒够 " + state.goal + " 封，赢了" : "这一轮的信给了 " + state.roundWinners.map(nameOf).join("、")),
          h("div", { style: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 12 } }, state.reveal.map(function (r) {
            return h("div", { key: r.key, style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 } }, r.hand.length ? h(LLCard, { v: r.hand[0], w: 48, state: state }) : h("div", { style: { width: 48, height: 67, borderRadius: 8, border: "1.5px dashed " + t.line, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: fz(11), color: t.fog } }, "出局"),
              h("span", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: state.roundWinners.indexOf(r.key) >= 0 ? t.tint : t.sub } }, nameOf(r.key)));
          }))) : null,
        h(S.cards.Log, { t: t, part: "loveletter", log: state.log, seats: seatsView }),
        // 牌面说明：八种牌的名字、本事、来历，还有（从你这边看）没露面的张数
        h("button", { "data-wk": "llrostertoggle", onClick: function () { setShowRoster(!showRoster); }, style: { width: "100%", minHeight: 40, marginTop: 10, textAlign: "left", background: "transparent", fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub } }, (showRoster ? "▾ " : "▸ ") + "这副牌：八种人、各管什么"),
        showRoster ? h("div", { "data-wk": "llroster", style: { display: "flex", flexDirection: "column", gap: 8, marginBottom: 6 } }, C.ROLES.map(function (r) {
          const fl = (state.roster[r.v - 1] || {}).flavor || "";
          return h("div", { key: r.v, style: { display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 10px", borderRadius: 12, background: t.bg2, border: "1px solid " + t.line } },
            h(LLCard, { v: r.v, w: 40, state: state }),
            h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fz(12.5), color: t.ink, lineHeight: 1.6 } },
              h("div", null, r.rule),
              fl ? h("div", { style: { color: t.fog, fontSize: fz(11.5) } }, TS(fl)) : null,
              h("div", { style: { color: t.fog, fontSize: fz(11) } }, "一共 " + r.n + " 张 · 还没露面 " + unseen[r.v] + " 张")));
        })) : null,
        err ? h("div", { style: { color: "#c0553f", fontFamily: F_BODY, fontSize: fz(12), marginTop: 8 } }, err) : null,
        state.status === "matchEnd" ? h(X.KeepMem, { t: t, host: props, rep: function () {
          return { key: "loveletter", zh: "情书", ids: ids, wins: ids.filter(function (id) { return state.matchWinners.indexOf(id) >= 0; }), meWin: u ? state.matchWinners.indexOf(u.key) >= 0 : null,
            text: C.recap(state, "她"), procLabel: "每一轮", proc: state.log.filter(function (x) { return x.kind === "sys" && x.text.indexOf("拿到一封信") >= 0; }).map(function (x) { return x.text; }) };
        } }) : null),
      // 底栏：轮到她就摆两张牌、指谁、猜几号、说一句、打出
      h("div", { "data-wk": "gameactions", "data-part": "loveletter", className: "shrink-0 px-3 pt-2", style: { paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + t.line, background: t.bg } },
        state.status === "matchEnd" ? h("div", { style: { display: "flex", justifyContent: "flex-end", padding: "6px 0" } }, mainBtn("llagain", "再来一局", again)) :
        state.status === "roundEnd" ? h("div", { style: { display: "flex", alignItems: "center", gap: 8, padding: "6px 0" } }, h("div", { style: { flex: 1, fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub } }, "下一轮从 " + nameOf(state.players[state.starter].key) + " 开始"), mainBtn("llnext", "下一轮", next)) :
        h("div", null,
          u && !u.out ? h("div", { "data-wk": "llhand", "data-part": "mine", style: { display: "flex", alignItems: "flex-end", gap: 10, padding: "10px 2px 4px" } },
            h("span", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: t.fog, alignSelf: "center" } }, myTurn ? "挑一张打出" : "我手里"),
            u.hand.map(function (v, i) { return h(LLCard, { key: i + "_" + v, v: v, w: 66, state: state, on: myTurn && sel === v, onClick: myTurn ? function () { pick(v); } : null }); }),
            myTurn && C.mustYield(u.hand) ? h("span", { style: { fontFamily: F_BODY, fontSize: fz(11), color: t.tint, alignSelf: "center", flex: 1 } }, "7 号跟 5／6 号在一起，只能先打 7 号") : null) : null,
          myTurn && o ? h("div", { style: { padding: "4px 0" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fz(12), color: t.sub, marginBottom: 6, lineHeight: 1.5 } }, C.ROLE[o.v].rule + (o.needTarget || ["guess", "peek", "duel", "swap"].indexOf(C.ROLE[o.v].power) < 0 ? "" : " 现在谁都指不到，打了白打。")),
            o.needTarget ? h("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 } }, o.targets.map(function (k) { return chipBtn("lltarget", k, k === u.key ? "自己" : nameOf(k), tgt === k, function () { setTgt(k); }); })) : null,
            o.needGuess ? h("div", { style: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4, marginBottom: 4 } }, [2, 3, 4, 5, 6, 7, 8].map(function (g) { return chipBtn("llguess", g, g + " " + C.cardName(state, g), guess === g, function () { setGuess(g); }); })) : null) : null,
          u && !u.out ? h("div", { "data-wk": "llsay", style: { display: "flex", gap: 6, padding: "6px 0", alignItems: "center" } },
            h("input", { "data-wk": "gameinput", "data-part": "llsay", value: say, maxLength: 160, onChange: function (e) { setSay(e.target.value); }, placeholder: myTurn ? "打牌时说一句（可以诈）" : "说一句，轮到他们时会听见",
              style: { flex: 1, minWidth: 0, minHeight: 42, padding: "0 12px", borderRadius: 999, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fz(13.5), outline: "none" } }),
            myTurn ? mainBtn("llplay", "打出", userPlay, !ready) : h("button", { "data-wk": "llsaybtn", onClick: sayOnly, disabled: !say.trim(), style: { minHeight: 42, padding: "0 14px", borderRadius: 999, border: "1px solid " + t.line, background: t.bg2, color: say.trim() ? t.ink : t.fog, fontFamily: F_BODY, fontSize: fz(13.5), flexShrink: 0 } }, "说")) : null,
          !myTurn ? h("div", { style: { padding: "4px 0 8px", textAlign: "center", fontFamily: F_BODY, fontSize: fz(12.5), color: t.fog } }, u && u.out ? "你这一轮出局了，看他们打完" : busy ? (cur ? cur.name : "TA") + " 在挑牌…" : (cur ? cur.name : "TA") + " 要出牌了") : null)));
  }
  root.LoveLetterGame = LoveLetterGame;
})(typeof window !== "undefined" ? window : globalThis);
