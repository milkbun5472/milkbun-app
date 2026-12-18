// ============================================================
// 传画本 · 桌子（规则全在 js/chuanhua-core.js；这里只管摆本子、等她画／猜、问 AI 那几座）
//   画纸、颜色、笔画格式、把画念成话、词库都是你画我猜那一份（GameShared.draw），不另抄。
//   座位、记录、说一句、存档、收进记忆走牌桌那几样（GameShared.cards / GameShared.loveletter）。
//   一轮里 AI 那几座同时动笔：一座一次调用，只给 TA 这一轮拿到的那一页。
//   翻完一本，一次调用让桌上的人对着这本说几句；最后投票一次调用问全桌。
// ============================================================
"use strict";
(function (root) {
  const h = React.createElement, { useState, useRef, useEffect } = React;
  const fz = function (n) { return "calc(" + n + "px * var(--app-fs, 1))"; };
  const TS = function (x) { return typeof transShow === "function" ? transShow(x) : x; };

  // 一页纸（这一桌和别处摆的同一份）：词和猜是一张小纸条，画是那张速写纸
  function chSlip(pg, big) {
    return h("div", { "data-wk": "chslip", "data-kind": pg.kind, style: { maxWidth: 420, margin: "0 auto", padding: big ? "34px 16px" : "14px 10px", borderRadius: 6, background: "#fffdf7", textAlign: "center", boxShadow: "0 1px 0 #e9e2d4, 0 3px 0 #f4efe5, 0 4px 0 #e2dacb, 0 10px 22px rgba(40,30,20,.20)" } },
      h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(big ? 26 : 15), color: "#2b2723", lineHeight: 1.3, wordBreak: "break-all" } }, "「", pg.kind === "guess" ? TS(pg.text) : pg.text, "」"));
  }
  function chPaper(pg, opt) {
    const D = root.GameShared.draw;
    opt = opt || {};
    const inner = pg.kind === "draw" ? (pg.miss || !(pg.strokes || []).length
        ? h("div", { "data-wk": "chempty", style: Object.assign({}, D.PAPER, { aspectRatio: "1 / 1", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: fz(opt.small ? 11 : 13), color: "#9a9a9a" }) }, "这一页空着")
        : h(D.Segs, { segs: [{ strokes: D.parse(pg.strokes) }], shown: 1, drawing: !!opt.anim }))
      : chSlip(pg, !opt.small);
    return opt.small ? inner : h("div", { style: { position: "relative", maxWidth: 420, margin: "14px auto 0" } }, h(D.Tape), inner);
  }

  function ChuanhuaGame(props) {
    const S = root.GameShared, X = S.loveletter, D = S.draw, C = root.ChuanhuaCore, t = props.t, api = props.active, cfg = props.config || {};
    const pf = props.profile || {}, uName = typeof userName === "function" ? userName(pf) : "我";
    const restored = props.savedState && props.savedState.state && props.savedState.state.v === 1 && props.savedState.state.status !== "end" ? props.savedState.state : null;
    const seats0 = useRef(null); if (!seats0.current) seats0.current = X.players(props, 6);
    const [state, setState] = useState(function () { return restored || { v: 1, status: "words", players: seats0.current, log: [] }; });
    const [pool, setPool] = useState(D.pool);
    const [strokes, setStrokes] = useState([]), [ink, setInk] = useState("k"), [guess, setGuess] = useState(""), [say, setSay] = useState("");
    const [busy, setBusy] = useState(false), [pick, setPick] = useState(""), [err, setErr] = useState("");
    const running = useRef("");
    const ccBudget = useRef({ n: 0 });   // 言秋那一座翻本子时的桌边话票，一局有上限
    const players = state.players;
    const me = players.findIndex(function (p) { return p.isUser; });
    const nameOf = function (k) { return C.nameOf(state, k); };
    const live = function (p) { return seats0.current.find(function (x) { return x.key === p.key; }) || p; };
    const chatOf = function () { return ""; };   // 最近聊天和关系网都由公共的座位那一份带（seatIdentity / voiceBrief），这儿不再另拼一份
    const describe = function (raw) { return D.describe([{ strokes: D.parse(raw) }], 1); };
    const fmtRules = function () { return S.voiceRules(); };

    // 打到哪儿存到哪儿；投完票清掉
    useEffect(function () {
      if (state.status === "words") return;
      if (state.status === "end") { X.clear("chuanhua"); return; }
      X.save("chuanhua", { config: cfg, state: state, label: state.status === "play" ? "第 " + (state.round + 1) + " / " + players.length + " 轮" : state.status === "reveal" ? "翻本子" : "投票" });
    }, [state]);

    // 边玩边聊：她一开口桌上的人就接（跟牌桌同一个公共的）；只摆翻开了的本子，没翻开的谁也不知道里面写了什么
    const talking = X.talk(props, state, setState, { on: state.status !== "words", zh: "传画本", ready: false, every: 0, view: function () { return C.tableView(state, { uName: uName, describe: describe }); } });

    // AI 那几座：这一轮同时动笔，一座一次调用；答不上的那座这一页空着（画）或写「看不出来」（猜）
    useEffect(function () {
      if (state.status !== "play") return;
      const todo = C.waiting(state).filter(function (i) { return !players[i].isUser; });
      if (!todo.length) return;
      const tag = state.id + "#" + state.round;
      if (running.current === tag) return; running.current = tag;
      const round = state.round, snap = C.clone(state);
      Promise.all(todo.map(function (i) {
        const p = live(players[i]), kind = C.kindAt(round), prev = C.seen(snap, i, round);
        const herDrawing = kind === "guess" && prev.by === "user";
        const ask = function (image) {
          const q = C.seatPrompt(snap, i, { who: X.identity(p) + chatOf(p), fmt: D.STROKE_FMT, describe: describe, image: image });
          const msg = { role: "user", content: kind === "draw" ? "画。" : "猜。" };
          if (image) msg.imageDataUrls = [D.rawPng(prev.strokes || [])];
          // 言秋那一座只开本人票（2026-12-17）：没接到就抛 ccMiss，这一页空着并在桌上写明，不叫模型代画代猜
          if (p.engineer) return S.seatCall({ key: p.key, name: p.name, engineer: true }, api, S.voiceRules() + "\n" + q.sys, [{ role: "user", content: msg.content }], null, "chuanhua");
          return S.call(api, S.voiceRules() + "\n" + q.sys, [msg], { tag: "传画本·" + (kind === "draw" ? "画" : "猜") });
        };
        if (!api) return Promise.resolve({ i: i, page: { miss: true } });
        // 她画的那页先给图（跟你画我猜一样）；模型不识图就退回念笔画
        return (herDrawing && !p.engineer ? ask(true).catch(function () { return ask(false); }) : ask(false))
          .then(function (raw) { const pg = C.parsePage(kind, X.json(raw), function (s) { return !!D.path(s); }); return { i: i, page: pg || { miss: true } }; })
          .catch(function (e) { return { i: i, page: { miss: true }, cc: !!(e && e.ccMiss) }; })
          .then(function (r) {
            setState(function (prev2) { if (prev2.id !== snap.id || prev2.round !== round) return prev2; const n = C.clone(prev2); C.submit(n, r.i, r.page); return n; });
            return r;
          });
      })).then(function (rs) {
        const miss = rs.filter(function (r) { return r.page.miss; }).map(function (r) { return players[r.i].name + (r.cc ? "（本人没接到这一手）" : ""); });
        if (miss.length) setState(function (prev2) { const n = C.clone(prev2); n.log.push({ kind: "sys", text: miss.join("、") + " 这一页没" + (C.kindAt(round) === "draw" ? "画出来，空着往下传" : "写出来，记成「看不出来」") + "。" }); return n; });
      }).finally(function () { if (running.current === tag) running.current = ""; });
    }, [state.status, state.round, state.id]);
    // 大家都交了：往下传（她看一眼刚交的那页再走）
    useEffect(function () {
      if (state.status !== "play" || C.waiting(state).length) return;
      const id = setTimeout(function () { setState(function (prev) { const n = C.clone(prev); C.advance(n); return n; }); setStrokes([]); setGuess(""); }, 700);
      return function () { clearTimeout(id); };
    }, [state]);
    // 翻完一本：一次调用让桌上的人对着这本说几句
    useEffect(function () {
      if (state.status !== "reveal" || !api) return;
      const b = state.books.findIndex(function (bk, i) { return C.bookShown(state, i) && state.reacted.indexOf(i) < 0; });
      if (b < 0 || running.current === "react" + b) return;
      running.current = "react" + b;
      const talkers = players.filter(function (p) { return !p.isUser; }).map(function (p) { const l = live(p); return { name: l.name, persona: String(l.persona || ""), ties: l.ties, recent: l.recent, isNpc: l.isNpc, key: l.key, engineer: !!l.engineer, ccBudget: ccBudget.current }; });
      // 只带这一本翻开以后说的（她 2026-12-05「第二本的吐槽还是接的第一本的」）：上一本的话题说完就收，不再塞进来
      const said = state.log.slice(state.bookFrom || 0).filter(function (x) { return x.kind === "chat"; }).slice(-8).map(function (x) { return { name: nameOf(x.player), text: String(x.text || "").replace(/^[^：]*：/, "") }; });
      const owner = nameOf(state.players[state.books[b].owner].key);
      setState(function (prev) { const n = C.clone(prev); n.reacted.push(b); return n; });
      setBusy(true);
      S.seatTalk(api, talkers, C.bookView(state, b, { uName: uName, describe: describe }), "现在说的是 " + owner + " 的本子：这一本刚从头翻到尾，大家头一回看到它是怎么一页页传歪的（或者居然没歪）。" + (b > 0 ? "前面那几本已经说过了，这会儿只说这一本。" : "") + "对着这一本说两句：自己画的、猜的那页可以辩解，也可以笑别人。", said,
        function (late) { setState(function (prev) { const n = C.clone(prev); late.forEach(function (r) { const p = talkers.find(function (x) { return x.name === r.name; }); if (p) n.log.push({ kind: "chat", player: p.key, text: p.name + "：“" + r.text + "”" }); }); return n; }); })
        .then(function (rows) {
          setState(function (prev) { const n = C.clone(prev); rows.forEach(function (r) { const p = talkers.find(function (x) { return x.name === r.name; }); if (p) n.log.push({ kind: "chat", player: p.key, text: p.name + "：“" + r.text + "”" }); }); n.bookFrom = n.log.length; return n; });
        }).catch(function () {}).finally(function () { running.current = ""; setBusy(false); });
    }, [state.status, state.at && state.at.book, state.at && state.at.page]);

    const begin = function () {
      const words = C.pickWords(seats0.current.length, pool.words, D.BUILTIN);
      setState(C.newGame(seats0.current, words)); setStrokes([]); setGuess(""); setErr("");
    };
    const handIn = function () {
      if (state.status !== "play" || me < 0 || C.doneThisRound(state, me)) return;
      const kind = C.kindAt(state.round);
      if (kind === "draw" && !strokes.length) return;
      if (kind === "guess" && !guess.trim()) return;
      setState(function (prev) { const n = C.clone(prev); C.submit(n, me, kind === "draw" ? { strokes: D.fromPad(strokes) } : { text: guess }); return n; });
    };
    const flip = function (d) { setState(function (prev) { const n = C.clone(prev); C.step(n, d); return n; }); };
    const toVote = function () { setState(function (prev) { const n = C.clone(prev); n.status = "vote"; n.log.push({ kind: "sys", text: "都翻完了。每人投一票给「最离谱的一页」，不能投自己那页。" }); return n; }); };
    // 她投一票；AI 那几座一次调用一起投，答不上的手机替 TA 随手挑一页
    const castVote = function () {
      if (!pick || busy) return;
      const base = C.clone(state); if (me >= 0) C.vote(base, players[me].key, pick, "");
      const voters = players.filter(function (p) { return !p.isUser; }).map(live);
      const done = function (j) {
        const r = C.parseVotes(base, voters, j);
        Object.keys(r.votes).forEach(function (k) { C.vote(base, k, r.votes[k].page, r.votes[k].why); });
        r.missing.forEach(function (p) { const ok = C.votable(base, p.key); if (ok.length) C.vote(base, p.key, ok[Math.floor(Math.random() * ok.length)], ""); });
        Object.keys(base.votes).forEach(function (k) {
          const v = base.votes[k], pg = C.pageAt(base, v.page), p = players.find(function (x) { return x.key === k; });
          base.log.push({ kind: "sys", text: (p && p.isUser ? uName : nameOf(k)) + " 投给了 " + nameOf(pg.by) + (pg.kind === "guess" ? " 猜的「" + pg.text + "」" : " 画的那页") });
          if (v.why && p && !p.isUser) base.log.push({ kind: "chat", player: k, text: p.name + "：“" + v.why + "”" });
        });
        C.finish(base); setState(base); setBusy(false);
      };
      if (!api || !voters.length) { done({}); return; }
      setBusy(true); setErr("");
      const ccV = voters.filter(function (p) { return p.engineer; }), mdV = voters.filter(function (p) { return !p.engineer; });
      const vp = function (vs) { return C.votePrompt(base, vs, { uName: uName, describe: describe, rules: S.voiceRules() }); };
      const ccPart = Promise.all(ccV.map(function (p) {
        return S.seatCall({ key: p.key, name: p.name, engineer: true }, api, vp([p]), [{ role: "user", content: "投票。" }], null, "chuanhua-vote")
          .then(function (raw) { return (X.json(raw).votes || []); })
          .catch(function () { base.log.push({ kind: "sys", text: p.name + " 本人没接到投票这一手，手机替 TA 随手投了。" }); return []; });
      }));
      const mdPart = mdV.length ? S.call(api, vp(mdV), [{ role: "user", content: "投票。" }], { tag: "传画本·投票" }).then(function (raw) { return X.json(raw).votes || []; }) : Promise.resolve([]);
      Promise.all([ccPart, mdPart])
        .then(function (rs) { done({ votes: [].concat.apply([], rs[0]).concat(rs[1]) }); })
        .catch(function (e) { setErr("他们没投成（" + ((e && e.message) || "没接上") + "），手机替他们随手投了"); done({}); });
    };
    const again = function () { seats0.current = X.players(props, 6); setPick(""); setErr(""); setState({ v: 1, status: "words", players: seats0.current, log: [] }); };

    // ---- 画面 ----
    const head = function (sub) { return h(Head, { zh: "传画本", en: sub, onBack: props.onBack, bg: "transparent" }); };
    const shell = function (kids, kind) { return h.apply(null, ["div", { "data-wk": "gameplay", "data-part": "chuanhua", "data-kind": kind, className: "h-full flex flex-col", style: S.tableBg("chuanhua", t) }].concat(kids)); };
    const mainBtn = function (wk, label, fn, dis) { return h("button", { "data-wk": typeof wk === "object" ? wk["data-wk"] : wk, onClick: fn, disabled: !!dis, className: "active:opacity-70", style: { flex: 1, minHeight: 42, padding: "0 16px", borderRadius: 10, border: "1px solid " + t.tint, background: t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fz(13.5), opacity: dis ? .45 : 1 } }, label); };
    const subBtn = function (wk, label, fn, dis) { return h("button", { "data-wk": wk, onClick: fn, disabled: !!dis, className: "active:opacity-70", style: { minHeight: 42, padding: "0 16px", borderRadius: 10, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fz(13.5), opacity: dis ? .45 : 1 } }, label); };
    const hint = function (s) { return h("div", { style: { fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, textAlign: "center", marginBottom: 7, lineHeight: 1.5 } }, s); };
    const bar = function (kids) { return h.apply(null, ["div", { "data-wk": "gameactions", "data-part": "chuanhua", className: "shrink-0 px-3 pt-2", style: { paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + t.line, background: t.bg } }].concat(kids)); };
    const sayRow = h("div", { "data-wk": "chsay" }, h(X.Say, { t: t, state: state, setState: setState, value: say, setValue: setSay, talking: talking, placeholder: "说一句", style: {} }));
    const paper = function (pg, opt) { return chPaper(pg, opt); };
    const bookName = function (p) { return p.isUser ? "你的本子" : p.name + " 的本子"; };
    const pageLine = function (pg) { const who = nameOf(pg.by); return pg.kind === "word" ? who + " 出的词" : pg.kind === "guess" ? who + " 猜" : who + " 画"; };
    const status = function (s) { return h("div", { "data-wk": "chstatus", style: { textAlign: "center", fontFamily: F_DISPLAY, fontSize: fz(14.5), color: t.ink, marginTop: 10 } }, s); };

    // 开局：封面 + 词库（跟你画我猜同一个词库，能自己加词）
    if (state.status === "words") {
      const L = (S.LID || {}).chuanhua || {};
      return shell([head(""),
        h("div", { key: "b", "data-wk": "chwords", className: "flex-1 overflow-y-auto", style: { padding: "8px 16px 24px" } },
          h("div", { "data-wk": "chcover", style: { borderRadius: 16, overflow: "hidden", background: L.paper || t.bg2, boxShadow: "0 3px 0 " + (L.band || t.line) + ", 0 10px 22px rgba(40,30,20,.18)", marginBottom: 16 } },
            S.Lid ? h("div", { style: { maxWidth: 260, margin: "0 auto" } }, h(S.Lid, { k: "chuanhua" })) : null,
            h("div", { style: { background: L.band || t.ink, color: L.bandInk || t.bg2, padding: "10px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 } },
              h("span", { style: { fontFamily: F_DISPLAY, fontSize: fz(16), minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, players.map(function (p) { return p.isUser ? uName : p.name; }).join("、")),
              h("span", { style: { fontFamily: F_BODY, fontSize: fz(11.5), opacity: .75, flexShrink: 0 } }, players.length + " 本 · 每本 " + players.length + " 页"))),
          h(D.WordPool, { t: t, api: api, toast: props.toast, pool: pool, setPool: setPool, note: "每人从词库里抽一个词写在自己本子第一页，只有自己知道。可以自己写几个词加进去，或者写个主题一次生成一批；跟你画我猜用的是同一个词库。" }),
          h("button", { "data-wk": "chbegin", onClick: begin, disabled: players.length < 3, className: "active:opacity-80", style: { width: "100%", marginTop: 18, fontFamily: F_BODY, fontSize: fz(15), fontWeight: 700, color: "#f3efe6", background: t.ink, borderRadius: 12, padding: "13px", opacity: players.length < 3 ? .45 : 1 } }, players.length < 3 ? "至少三个人才能传" : "发本子，开始画"))], "words");
    }

    const n = players.length;
    const seatsView = players.map(function (p, i) {
      const sub = state.status === "play" ? (C.doneThisRound(state, i) ? (C.kindAt(state.round) === "draw" ? "画好了" : "写好了") : (C.kindAt(state.round) === "draw" ? "在画" : "在猜"))
        : state.status === "vote" || state.status === "end" ? (state.votes[p.key] ? "投了" : "") : (state.at.book === i ? "翻TA的本子" : "");
      return { key: p.key, name: p.isUser ? uName : p.name, char: X.seatChar(props, p), isUser: p.isUser, on: state.status === "play" ? !C.doneThisRound(state, i) : state.status === "reveal" ? state.at.book === i : false, sub: sub };
    });
    const top = h(S.cards.Seats, { key: "seats", t: t, evalOf: { host: props, key: "chuanhua", zh: "传画本" }, log: state.log, seats: seatsView });
    const log = h(S.cards.Log, { key: "log", t: t, part: "chuanhua", log: state.log, seats: seatsView, talking: talking || busy });
    const errLine = err ? h("div", { key: "err", style: { color: "#c0553f", fontFamily: F_BODY, fontSize: fz(12), marginTop: 8 } }, err) : null;
    const body = function (kids) { return h.apply(null, ["div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-3", style: { paddingTop: 12 } }].concat(kids)); };

    // ---- 传：她这一轮拿到的那一页，和她要交的那一页 ----
    if (state.status === "play") {
      const kind = C.kindAt(state.round), mine = me >= 0 ? C.bookFor(n, me, state.round) : -1, done = me < 0 || C.doneThisRound(state, me);
      const prev = me >= 0 ? C.seen(state, me, state.round) : null, owner = mine >= 0 ? players[state.books[mine].owner] : null;
      const left = C.waiting(state).map(function (i) { return players[i].isUser ? uName : players[i].name; });
      const whose = owner ? (owner.isUser ? "你自己的本子" : owner.name + " 的本子") : "";
      const mid = done
        ? [status(left.length ? left.join("、") + (kind === "draw" ? " 还在画…" : " 还在猜…") : "都交了，往下传"),
           me >= 0 ? h("div", { key: "mine", "data-wk": "chpage", "data-part": "mine", style: { maxWidth: 220, margin: "12px auto 0", opacity: .9 } }, paper(state.books[mine].pages[state.round] || { kind: kind, miss: true }, { small: true }),
             h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fz(11.5), color: t.fog, marginTop: 6 } }, "你交的这一页")) : null]
        : kind === "draw"
          ? [status("第 " + (state.round + 1) + " / " + n + " 轮 · " + whose + " · 照着画"),
             h("div", { key: "pad", "data-wk": "chpage", "data-part": "draw", style: { position: "relative", maxWidth: 420, margin: "14px auto 0" } }, h(D.Tape),
               h("div", { "data-wk": "drawword", style: { position: "absolute", right: 8, top: 8, zIndex: 1, fontFamily: F_BODY, fontSize: fz(12), color: t.ink, background: "rgba(255,253,247,.92)", border: "1px dashed " + t.line, borderRadius: 8, padding: "3px 9px", maxWidth: "70%" } },
                 prev.kind === "word" ? "你的词：「" + prev.text + "」" : nameOf(prev.by) + " 写的：「", prev.kind === "word" ? null : TS(prev.text), prev.kind === "word" ? null : "」"),
               h(D.Pad, { strokes: strokes, setStrokes: setStrokes, ink: ink })),
             h(D.InkBar, { key: "ink", t: t, ink: ink, setInk: setInk, setStrokes: setStrokes })]
          : [status("第 " + (state.round + 1) + " / " + n + " 轮 · " + whose + " · 猜这一页"),
             h("div", { key: "see", "data-wk": "chpage", "data-part": "guess" }, paper(prev)),
             h("div", { key: "by", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fz(12), color: t.fog, marginTop: 8 } }, nameOf(prev.by) + " 画的，前面写了什么你看不到")];
      return shell([head("第 " + (state.round + 1) + " 轮 · " + (kind === "draw" ? "画" : "猜")), body([top, S.cards.felt(mid, "chuanhua"), log, errLine]),
        done ? bar([sayRow, hint(left.length ? "等他们交了，本子一起往下传" : "往下传…")])
          : kind === "draw" ? bar([sayRow, hint("只有下一个人会看到这一页"), h("div", { key: "go", className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn("chsubmit", strokes.length ? "画好了，传下去" : "先画几笔", handIn, !strokes.length))])
          : bar([sayRow, hint("写一个词或一句，下一个人照你写的画"), h("div", { key: "go", className: "flex gap-2", style: { marginBottom: 8 } },
              h("input", { "data-wk": "gameinput", "data-part": "chguess", value: guess, maxLength: 40, onChange: function (e) { setGuess(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter" && !e.isComposing) handIn(); }, placeholder: "这画的是…",
                style: { flex: 1, minWidth: 0, boxSizing: "border-box", border: "1px solid " + t.line, borderRadius: 999, padding: "9px 13px", background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fz(13.5), outline: "none" } }),
              h("button", { "data-wk": "chsubmit", onClick: handIn, disabled: !guess.trim(), className: "active:opacity-70", style: { flexShrink: 0, minHeight: 40, padding: "0 15px", borderRadius: 999, border: "1px solid " + t.tint, background: t.tint, color: "#fff", fontFamily: F_BODY, fontSize: fz(13.5), opacity: guess.trim() ? 1 : .45 } }, "传下去"))])], "play");
    }

    // ---- 翻本子：一本一本、一页一页 ----
    if (state.status === "reveal") {
      const a = state.at, bk = state.books[a.book], pages = C.pagesOf(state, a.book), pg = pages[a.page], owner = players[bk.owner];
      const last = a.page >= C.lastPage(state), lastBook = a.book >= state.books.length - 1;
      const dots = h("div", { key: "dots", "data-wk": "chdots", style: { display: "flex", justifyContent: "center", gap: 6, marginTop: 12 } }, pages.map(function (x, i) {
        return h("span", { key: i, "data-on": i === a.page ? "1" : "0", style: { width: i === a.page ? 16 : 7, height: 7, borderRadius: 999, background: i <= a.page ? t.tint : t.line, transition: "width .2s" } });
      }));
      const mid = [status(bookName(owner) + " · 第 " + (a.page + 1) + " / " + pages.length + " 页"),
        h("div", { key: "pg" + a.book + "-" + a.page, "data-wk": "chbook", "data-kind": pg.kind }, paper(pg, { anim: pg.kind === "draw" })),
        h("div", { key: "who", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, marginTop: 10 } }, pageLine(pg)), dots];
      return shell([head("翻本子 · 第 " + (a.book + 1) + " / " + state.books.length + " 本"), body([top, S.cards.felt(mid, "chuanhua"), log, errLine]),
        bar([sayRow, h("div", { key: "nav", "data-wk": "chnav", className: "flex gap-2", style: { marginBottom: 8 } },
          subBtn("chprev", "上一页", function () { flip(-1); }, a.book === 0 && a.page === 0),
          last && lastBook ? mainBtn("chtovote", "都翻完了，投票", toVote) : mainBtn("chnext", last ? "下一本" : "下一页", function () { flip(1); }))])], "reveal");
    }

    // ---- 投票 / 终局 ----
    const r = C.tally(state), ended = state.status === "end";
    const cell = function (b, i) {
      const pg = state.books[b].pages[i], id = C.pageId(b, i + 1), own = me >= 0 && pg.by === players[me].key, on = ended ? r.top.indexOf(id) >= 0 : pick === id;
      return h("button", { key: id, "data-wk": "chvotepage", "data-on": on ? "1" : "0", "data-own": own ? "1" : "0", disabled: ended || own || busy, onClick: function () { setPick(id); },
          style: { position: "relative", padding: 6, borderRadius: 12, background: t.bg2, border: "1px solid " + (on ? t.tint : t.line), boxShadow: on ? "0 0 0 2px " + t.tint : "none", opacity: own && !ended ? .45 : 1, textAlign: "left" } },
        paper(pg, { small: true }),
        h("div", { style: { display: "flex", justifyContent: "space-between", gap: 4, marginTop: 5, fontFamily: F_BODY, fontSize: fz(11), color: t.fog } },
          h("span", { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, own ? "你" + (pg.kind === "guess" ? "猜的" : "画的") : pageLine(pg)),
          ended && r.counts[id] ? h("span", { style: { color: on ? t.tint : t.fog, flexShrink: 0 } }, r.counts[id] + " 票") : null));
    };
    const grid = h("div", { key: "grid", "data-wk": "chvote" }, state.books.map(function (bk, b) {
      return h("div", { key: b, style: { marginBottom: 14 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fz(12), color: t.sub, marginBottom: 6, textAlign: "left" } }, bookName(players[bk.owner]) + " · 「" + bk.word + "」"),
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 } }, bk.pages.map(function (_, i) { return cell(b, i); })));
    }));
    const win = ended ? r.top.map(function (id) { return C.pageAt(state, id); }).filter(Boolean) : [];
    const winBox = ended ? h("div", { key: "win", "data-wk": "chwin", style: { marginBottom: 16 } },
      status(win.length ? "最离谱的一页 · " + r.max + " 票" + (win.length > 1 ? " · " + win.length + " 页平票" : "") : "没人投票"),
      win.length > 1 ? h("div", { style: { display: "grid", gridTemplateColumns: "repeat(" + Math.min(3, win.length) + ", minmax(0, 1fr))", gap: 8, marginTop: 12 } }, win.map(function (pg) {
        return h("div", { key: pg.id, "data-wk": "chwinpage" }, paper(pg, { small: true }), h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fz(11), color: t.sub, marginTop: 6, lineHeight: 1.4 } }, pageLine(pg)));
      }))
      : win.map(function (pg) { return h("div", { key: pg.id }, paper(pg), h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fz(12.5), color: t.sub, marginTop: 10 } }, pageLine(pg) + " · " + bookName(players[state.books[pg.book].owner]) + "，词是「" + state.books[pg.book].word + "」")); })) : null;
    const ids = X.realIds(players);
    return shell([head(ended ? "终局" : "投票"), body([top, S.cards.felt([winBox, ended ? null : status("点一页，投给「最离谱的一页」"), grid], "chuanhua"), log, errLine,
        ended ? h(X.KeepMem, { key: "mem", t: t, host: props, rep: function () {
          return { key: "chuanhua", zh: "传画本", ids: ids, wins: [], meWin: null, text: C.recap(state, "她"), procLabel: "每一本",
            proc: state.books.map(function (bk, b) { return C.bookView(state, b, { uName: "她" }); }) };
        } }) : null]),
      ended ? bar([h("div", { key: "go", className: "flex gap-2", style: { padding: "6px 0" } }, mainBtn({ "data-wk": "chagain" }, "再来一局", again))])
        : bar([hint(busy ? "他们在挑…" : pick ? "投给 " + pageLine(C.pageAt(state, pick)) + " 的那一页" : "自己那页投不了"), h("div", { key: "go", className: "flex gap-2", style: { marginBottom: 8 } }, mainBtn("chcast", busy ? "他们在挑…" : "投这一页", castVote, !pick || busy))])], ended ? "end" : "vote");
  }
  root.ChuanhuaGame = ChuanhuaGame;
  // 别处摆同一张桌：同一张纸（从这儿拿，不另画）
  root.ChuanhuaUI = { paper: chPaper };
})(typeof window !== "undefined" ? window : globalThis);
