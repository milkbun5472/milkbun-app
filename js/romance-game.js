"use strict";
// ============================================================
// 恋爱剧本（界面）：你和一个角色，三章、一幕一张场景牌，各自悄悄选，一起亮；结尾翻底牌，TA 写这段关系的结局。
//   规则、结算、提示词都在 js/romance-core.js。一幕只问 TA 一次（选项＋亮牌时说的话＋心里话），收尾再问一次写结局。
//   她这一幕选的、写的那一句，等 TA 选完才进这一局；TA 的心里话等翻底牌才上屏。
//   games.js 那头把牌桌公共的几样（找座位、问 TA、存档、对战条、气泡、收进记忆）装在 props.kit 里递过来。
// ============================================================
(function (root) {
  const h = React.createElement, { useState, useRef, useEffect } = React, C = root.RomanceCore;
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const show = s => (typeof transShow === "function" ? transShow(s) : s);
  // 性格轴一条：中间是 0，两头是 ±6；她一颗实心点、TA 一颗空心点
  function AxisRow(props) {
    const t = props.t, a = props.a, pos = v => (50 - (v / C.AX_MAX) * 46) + "%";
    const dot = (v, mine) => h("span", { style: { position: "absolute", top: "50%", left: pos(v), width: 12, height: 12, marginLeft: -6, marginTop: -6, borderRadius: 999,
      background: mine ? t.tint : t.bg, border: "2px solid " + (mine ? t.tint : props.hot) } });
    return h("div", { "data-wk": "romanceaxis", style: { display: "flex", alignItems: "center", gap: 8, padding: "5px 0" } },
      h("span", { style: { width: 30, textAlign: "right", fontFamily: F_BODY, fontSize: fs(11.5), color: t.sub, flexShrink: 0 } }, a.pos),
      h("div", { style: { position: "relative", flex: 1, height: 14 } },
        h("span", { style: { position: "absolute", left: 0, right: 0, top: 6, height: 2, borderRadius: 2, background: t.line } }),
        h("span", { style: { position: "absolute", left: "50%", top: 2, width: 1, height: 10, background: t.fog } }),
        dot(props.ta, false), dot(props.me, true)),
      h("span", { style: { width: 30, fontFamily: F_BODY, fontSize: fs(11.5), color: t.sub, flexShrink: 0 } }, show(a.neg)));
  }
  // 一幕亮牌：夹在对话里的那张小卡
  function RevealCard(props) {
    const t = props.t, r = props.r, sc = C.sceneOf(props.s, r.scene), sign = v => (v > 0 ? "+" : "") + v;
    return h("div", { "data-wk": "romancereveal", "data-same": r.same ? "1" : "0", style: { margin: "4px 0", padding: "10px 12px", borderRadius: 13, background: t.bg2, border: "1px solid " + (r.same ? t.tint : t.line) } },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginBottom: 6 } }, "第 " + r.n + " 幕 · " + sc.title),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, lineHeight: 1.6 } }, props.uName + "：" + sc.opts[r.mine].t),
      r.line ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, lineHeight: 1.6, paddingLeft: 12 } }, show("「" + r.line + "」")) : null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, lineHeight: 1.6 } }, props.cName + "：" + sc.opts[r.yours].t),
      h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(12), color: r.same ? t.tint : t.sub } },
        (r.same ? "想到一块去了 · " : "") + "满意度 你 " + sign(r.dMe) + "，" + props.cName + " " + sign(r.dTa)),
      r.guessMe != null && r.guessMe >= 0 ? h("div", { "data-wk": "romanceguessres", style: { marginTop: 3, fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog } },
        "你押 " + props.cName + " 选 " + String.fromCharCode(65 + r.guessMe) + (r.hitMe ? "，押中 +1" : "，没押中") + "；" + props.cName + " 押你选 " + (r.guessTa >= 0 ? String.fromCharCode(65 + r.guessTa) + (r.hitTa ? "，押中了" : "，没押中") : "（没押）")) : null);
  }
  function RomanceGame(props) {
    const K = props.kit, t = props.t, api = props.active, cfg = props.config || {};
    const seat = K.players(props, 2).find(p => !p.isUser) || null;
    const char = seat ? (props.characters || []).find(c => String(c.id) === seat.key) : null;
    const pf = props.profile || {}, uName = typeof userName === "function" ? userName(pf) : (pf.name || "我"), cName = char ? (char.remark || char.name) : "TA";
    const PT = s => (typeof characterText === "function" && char ? characterText(char, s) : s);
    const hot = (K.lid && K.lid.hot) || t.tint;
    const restored = props.savedState && props.savedState.state;
    const [s, setS] = useState(() => (restored && restored.status !== "done" ? restored : C.newGame()));
    const [lines, setLines] = useState(() => (restored && restored.status !== "done" ? restored.log.map(r => ({ rn: r.n })) : []));
    const [guess, setGuess] = useState(-1), [writing, setWriting] = useState(false), [dg, setDg] = useState("");
    const [pick, setPick] = useState(-1), [line, setLine] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [showCards, setShowCards] = useState(true), [swOpen, setSwOpen] = useState(false);
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);
    useEffect(() => {
      if (s.status === "done") { K.clear(); return; }
      K.save({ config: cfg, state: s, label: s.status === "play" ? "第 " + (s.i + 1) + " 幕 · 满意度 " + s.me.sat + " / " + s.ta.sat : "演完了，还没写结局" });
    }, [s]);
    const push = ls => setLines(x => x.concat(ls.map(l => Object.assign({ at: Date.now() }, l))));
    // TA 带着你俩的近况上场：开局页「注入最近聊天」开着就带最近的聊天，另按这一幕搜 TA 生活里的人和记忆
    const recent = "";   // 关系网和最近聊天都由座位那一份带（K.identity → seatIdentity），这儿不再另拼
    const who0 = K.identity(seat) + K.gNote({ char: char }) + (recent ? "\n【你们最近聊的】" + recent : "");
    const whoFor = q => who0 + (props.lifeFor && char ? String(props.lifeFor(char.id, q) || "") : "");
    const ask = (sys, tag, turn, expect) => K.route(seat, api, K.rules() + sys, [{ role: "user", content: tag === "结局" ? "写吧。" : "亮牌吧。" }], { game: "romance", turnId: s.id + "#" + turn, expect: expect, timeout: 150000, ai: { tag: "恋爱剧本·" + tag } })
      .then(r => { if (r.ccUnavailable) throw new Error(r.error); return K.json(r.value); });
    // 编这一幕（A＋D）：每一幕开始前一次调用，照你们俩的事、接着上一幕往下写；编不出来就用牌库那张兜底，别卡住
    const writeTag = useRef("");
    useEffect(() => {
      if (s.status !== "play" || C.ready(s)) return;
      const tag = s.id + "#" + s.i; if (writeTag.current === tag) return; writeTag.current = tag;
      if (!api && !(seat && seat.engineer)) { setS(C.settleScene(s, null)); return; }
      setWriting(true);
      const last = s.log[s.log.length - 1], lastSc = last ? C.sceneOf(s, last.scene) : null;
      const q = [cName, uName, lastSc ? lastSc.title + " " + lastSc.opts[last.yours].t : "我们", C.CHAPTERS.find(c => c.n === C.chOfSlot(s.i)).name].join(" ");
      const memo = [(seat && seat.recent) ? "最近聊的：\n" + String(seat.recent).slice(-800) : "", props.lifeFor && char ? String(props.lifeFor(char.id, q) || "") : ""].filter(Boolean).join("\n");
      ask(C.writePrompt({ uName: uName, cName: cName, who: (seat && seat.persona ? "\n" + String(seat.persona).slice(0, 1200) : "") + (seat && seat.ties ? "\n关系：" + seat.ties : ""), memo: memo, state: s }), "编剧", "w" + s.i, "{\"title\":\"\",\"text\":\"\",\"opts\":[]}")
        .then(p => C.readScene(s, p)).catch(() => null)
        .then(sc0 => { if (alive.current) setS(cur => cur.id === s.id && cur.i === s.i && !C.ready(cur) ? C.settleScene(cur, sc0) : cur); })
        .finally(() => { if (alive.current) setWriting(false); });
    }, [s.id, s.i, s.status]);
    const sc = C.ready(s) ? C.current(s) : null, ch = C.chapterOf(s);
    const needMine = C.needDestiny(s, "me");
    // 单独说一句（她 2026-12-05「恋爱剧本也是要可以单独说话」）：不亮牌，TA 马上接。走公共的 seatTalk——
    //   人设、关系网、按话题召回的记忆都由那一份带；只摆桌上看得见的（性格条、满意度、这一幕的牌、前几幕亮过的），两个人的底牌一张都不摆
    const [talking, setTalking] = useState(false);
    const talkNow = () => {
      const said = line.trim().slice(0, 120); if (!said || talking || busy) return;
      setLine(""); push([{ me: true, text: said }]);
      if (!api && !(seat && seat.engineer)) return;
      setTalking(true);
      const scene = "两个人的性格条和满意度（大家都看得见）：\n" + uName + "：" + C.axLine(s.me) + "，满意度 " + s.me.sat + "\n" + cName + "：" + C.axLine(s.ta) + "，满意度 " + s.ta.sat + "\n\n这一幕：" + (sc ? sc.title + "——" + sc.text : "（还没翻）") + "\n\n前几幕：\n" + C.historyText(s, uName);
      const recentSaid = lines.filter(l => l.text).slice(-6).map(l => ({ name: l.me ? uName : cName, text: l.text }));
      K.talk(api, [{ name: cName, persona: (seat && seat.persona) || "", ties: seat && seat.ties, recent: seat && seat.recent, key: char && char.id, isNpc: false }], scene,
        C.talkWhy({ state: s, uName: uName, said: said }), recentSaid.concat([{ name: uName, text: said }]))
        .then(rows => { if (!alive.current) return; const mine = (rows || []).filter(r => r && r.text); if (mine.length) push(mine.map(r => ({ id: char && char.id, name: cName, text: String(r.text).slice(0, 200) }))); })
        .catch(() => {}).finally(() => { if (alive.current) setTalking(false); });
    };
    const submit = () => {
      if (busy || !sc || pick < 0 || guess < 0 || needMine) return;
      if (!api && !(seat && seat.engineer)) { setErr("先在设置里配好线路"); return; }
      setBusy(true); setErr("");
      const mine = pick, myGuess = guess, said = line.trim().slice(0, 120);
      // 这一幕亮牌前聊的（上一张亮牌卡之后的那几句）：TA 挑的时候看得到，C「先谈再亮」
      let from = 0; lines.forEach((l, k) => { if (l.rn != null) from = k + 1; });
      const talk = lines.slice(from).filter(l => l.text).slice(-10).map(l => (l.me ? uName : cName) + "：" + l.text).join("\n");
      // 提示词只拿 state：她这一幕的 pick 和那一句还在组件里，没进 s
      ask(C.scenePrompt({ uName: uName, who: whoFor(sc.title + " " + sc.text), state: s, talk: talk, sayFree: K.sayFree }), "一幕", "s" + s.i, "{\"pick\":\"A\",\"guess\":\"B\",\"say\":[\"...\"],\"thought\":\"...\"}")
        .then(p => {
          const r = C.readReply(s, p); if (!r) throw new Error("没选出一项来");
          const n = C.resolve(C.applyTaDestiny(s, r), mine, r.pick, { line: said, say: r.say, thought: r.thought, guessMe: myGuess, guessTa: r.guess });
          if (!alive.current) return;
          push([{ rn: n.log.length }].concat(r.say.map(x => ({ id: char && char.id, name: cName, text: x.slice(0, 200) }))));
          setS(n); setPick(-1); setGuess(-1); setLine("");
        })
        .catch(e => { if (alive.current) setErr(cName + " 没接上：" + e.message + "（你选的还在，再点一次）"); })
        .finally(() => { if (alive.current) setBusy(false); });
    };
    const choose = id => { try { setS(C.setDestiny(s, "me", id)); setSwOpen(false); setErr(""); } catch (e) { setErr(e.message); } };
    const writeEnding = () => {
      if (busy) return;
      if (!api && !(seat && seat.engineer)) { setErr("先在设置里配好线路"); return; }
      setBusy(true); setErr("");
      ask(C.endingPrompt({ uName: uName, cName: cName, who: whoFor("结局 以后"), state: s }), "结局", "end", "{\"title\":\"...\",\"story\":\"...\"}")
        .then(p => {
          const story = String(p.story || "").trim(); if (!story) throw new Error("没写出结局来");
          if (alive.current) setS(Object.assign({}, s, { status: "done", ending: { title: String(p.title || "").trim().slice(0, 30), story: story.slice(0, 3000) } }));
        })
        .catch(e => { if (alive.current) setErr(cName + " 没写完：" + e.message + "（再点一次）"); })
        .finally(() => { if (alive.current) setBusy(false); });
    };
    const again = () => { setLines([]); setPick(-1); setGuess(-1); setDg(""); setLine(""); setErr(""); setS(C.newGame()); };
    // 翻底牌之前先猜 TA 藏的结局（B）：猜好了才翻
    const needGuessDest = s.status === "reveal" && !s.me.destGuess;
    const v = s.status !== "play" && !needGuessDest ? C.verdict(s) : null;
    const btn = (label, on, primary, dis, wk) => h("button", { "data-wk": wk, disabled: busy || dis, onClick: on, className: "active:opacity-70",
      style: { minHeight: 42, padding: "0 16px", borderRadius: 10, fontFamily: F_BODY, fontSize: fs(13.5), border: "1px solid " + (primary ? t.tint : t.line), background: primary ? t.tint : t.bg2, color: primary ? "#fff" : t.ink, opacity: busy || dis ? .5 : 1, flexShrink: 0 } }, label);
    const sub = x => h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginBottom: 6 } }, x);
    const box = (wk, kids, extra) => h("div", Object.assign(typeof wk === "object" ? wk : { "data-wk": wk }, { style: Object.assign({ background: t.bg2, border: "1px solid " + t.line, borderRadius: 13, padding: "10px 12px", marginBottom: 12 }, extra || {}) }), kids);
    const dCard = (id, on, onClick, wk) => { const d = C.destiny(id); return h("button", { key: id, "data-wk": typeof wk === "object" ? wk["data-wk"] : wk, "data-on": on ? "1" : "0", disabled: busy || !onClick, onClick: onClick,
      style: { display: "block", width: "100%", textAlign: "left", minHeight: 44, padding: "8px 11px", marginBottom: 6, borderRadius: 10, border: "1px solid " + (on ? t.tint : t.line), background: on ? t.tint + "14" : t.bg, color: t.ink, fontFamily: F_BODY } },
      h("div", { style: { fontSize: fs(14), fontFamily: F_DISPLAY } }, d.name), h("div", { style: { fontSize: fs(11.5), color: t.sub, lineHeight: 1.5, marginTop: 2 } }, show(d.goal))); };
    const traitRow = (id, p, met) => { const tr = C.trait(id), a = C.axis(tr.axis); return h("div", { key: id, "data-wk": "romancetrait", "data-met": met == null ? "" : met ? "1" : "0", style: { display: "flex", gap: 8, alignItems: "baseline", padding: "3px 0", fontFamily: F_BODY } },
      h("span", { style: { fontSize: fs(13.5), color: t.ink, flexShrink: 0 } }, tr.name),
      h("span", { style: { flex: 1, minWidth: 0, fontSize: fs(11.5), color: t.fog } }, "往「" + (tr.dir > 0 ? a.pos : a.neg) + "」走到 " + C.NEED + "，现在" + C.axText(p.ax[tr.axis], tr.axis)),
      met == null ? null : h("span", { style: { fontSize: fs(12), color: met ? t.tint : t.fog, flexShrink: 0 } }, met ? "成了 +1" : "没成")); };
    const headSub = s.status === "play" ? "第 " + ch.n + " 章 · " + ch.name + " · 第 " + (s.i + 1) + " / " + s.scenes.length + " 幕" : s.status === "reveal" ? "演完了 · 翻底牌" : "结局";
    return h("div", { "data-wk": "gameplay", "data-part": "romance", className: "h-full flex flex-col", style: K.table("romance", t) },
      h(Head, { zh: "恋爱剧本", sub: headSub, onBack: props.onBack, bg: "transparent" }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-3", style: { paddingTop: 12 } },
        h(K.VsBar, { t: t, evalOf: { host: props, key: "romance", zh: "恋爱剧本" }, seats: [
          { key: "me", name: uName, char: { name: uName, avatarImage: pf.avatarImage, color: pf.color }, isUser: true, on: !busy && s.status === "play", sub: "满意度 " + s.me.sat },
          { key: "ta", name: cName, char: char, on: busy, sub: busy ? "在想…" : "满意度 " + s.ta.sat }] }),
        // 两个人都看得见的：性格轴
        box({ "data-wk": "romanceaxes" }, [sub("性格（实心是你，空心是 " + cName + "；两个人都看得见）")].concat(C.AXES.map(a => h(AxisRow, { key: a.id, t: t, a: a, me: s.me.ax[a.id], ta: s.ta.ax[a.id], hot: hot })))),
        // 只有她看得见的：自己的底牌
        s.status === "play" ? box({ "data-wk": "romancecards" }, [
          h("button", { key: "h", onClick: () => setShowCards(!showCards), style: { minHeight: 36, width: "100%", textAlign: "left", fontFamily: F_BODY, fontSize: fs(12), color: t.fog, background: "transparent" } }, (showCards ? "▾ " : "▸ ") + "我的底牌（" + cName + " 看不到）"),
          showCards ? h("div", { key: "b" },
            s.me.traits.map(id => traitRow(id, s.me, null)),
            h("div", { style: { marginTop: 8, borderTop: "1px dashed " + t.line, paddingTop: 8 } },
              s.me.destiny ? h("div", null,
                sub("我定的结局" + (s.me.switched ? "（换过一次了）" : "")), dCard(s.me.destiny, true, null, { "data-wk": "romancedestiny" }),
                C.canSwitch(s, "me") ? (swOpen ? h("div", null, sub("换成哪一张（只能换一次）"), s.me.deal.filter(x => x !== s.me.destiny).map(id => dCard(id, false, () => choose(id), "romancedestiny")),
                  h("button", { onClick: () => setSwOpen(false), style: { minHeight: 36, fontFamily: F_BODY, fontSize: fs(12), color: t.fog, background: "transparent" } }, "不换了"))
                  : h("button", { "data-wk": "romanceswitch", onClick: () => setSwOpen(true), style: { minHeight: 36, fontFamily: F_BODY, fontSize: fs(12), color: t.tint, background: "transparent" } }, "换一个结局（整局只能换一次，最后一幕之前）")) : null)
              : needMine ? null : h("div", null, sub("手里的三张结局（第二章开头挑一张）"), s.me.deal.map(id => dCard(id, false, null, { "data-wk": "romancedestiny" }))))) : null]) : null,
        needMine ? box({ "data-wk": "romancepick" }, [sub("第二章开始了：悄悄定一张结局，" + cName + " 也在定。之后能换一次。")].concat(s.me.deal.map(id => dCard(id, false, () => choose(id), "romancedestiny"))), { border: "1px solid " + t.tint }) : null,
        // 规则（她 2026-12-05「恋爱剧本是啥 玩不懂」）：公共的那一折，跟政变、花火、情书同一个
        h(K.Rules, { t: t, part: "romance", title: "规则：恋爱剧本怎么玩" },
          K.rulesSec(t, "一句话", ["你和 " + cName + " 演一段你们俩的故事：各藏一个小心思，看这段关系最后被拉向谁想要的结局。"]),
          K.rulesSec(t, "开局", ["你们各自暗拿 3 张性格牌（想演成的样子）和 3 张结局牌（想走到的结局），对方看不到。",
            "性格有 " + C.AXES.length + " 条：" + C.AXES.map(a => a.pos + "／" + a.neg).join("、") + "。两个人的性格条和满意度（0 到 " + C.SAT_MAX + "，从 5 开始）都摆在桌上，大家看得见。"]),
          K.rulesSec(t, "每一幕", ["一共 " + C.total() + " 幕，分三章：" + C.CHAPTERS.map(c => c.name + " " + c.count + " 幕").join("、") + "。",
            "每一幕都是照你们俩的记忆和近况现编的，接着上一幕你们的选择往下走；偶尔会插进一件意外。",
            "亮牌前可以先在底下那格跟 " + cName + " 说话：试探、劝、诈都行，TA 也会为了自己的结局套你的话。",
            "你们各自偷偷从三个做法里挑一个，再押对方会选哪一个，然后一起亮。押中一次 1 分。",
            "挑的一样：两个人满意度各 +2。挑的不一样：各自看对方那个做法落在自己身上是暖还是凉，满意度 +1、不动或 -1。",
            "你挑的做法还会把你的性格往某一头推一格。"]),
          K.rulesSec(t, "结局牌", ["第二章开头，从三张结局里悄悄定一张当目标；最后一幕之前还能换一次。", "六种结局：" + C.DESTINIES.map(d => d.name + "（" + d.goal + "）").join("；") + "。"]),
          K.rulesSec(t, "算分", ["翻底牌之前，你先猜 " + cName + " 藏的是哪个结局，TA 也在最后一幕猜你的，猜中 " + C.GUESS_DEST + " 分。",
            "最后两边亮底牌：每张性格牌，那条性格往牌上的方向走到 " + C.NEED + " 格以上算成，1 分；定下的结局达成，3 分；再加上押中的次数。", cName + " 会写一段你们这个故事的结局。"])),
        h(K.TalkLog, { t: t, lines: lines.map(l => {
          if (l.rn == null) return l;
          const r = s.log.find(x => x.n === l.rn); if (!r) return null;
          return Object.assign({}, l, { node: h(RevealCard, { t: t, s: s, r: r, uName: uName, cName: cName }) });
        }).filter(Boolean), busy: busy || talking, uName: uName, me: { name: uName, avatarImage: pf.avatarImage, color: pf.color }, charOf: () => char, maxHeight: "none", empty: s.status === "play" && !s.log.length ? "一幕一张牌，你和 " + cName + " 各自悄悄选，一起亮" : "" }),
        // 这一幕的牌
        sc ? box({ "data-wk": "romancescene" }, [
          h("div", { key: "c", style: { fontFamily: F_BODY, fontSize: fs(11), color: hot, marginBottom: 4 } }, "第 " + ch.n + " 章 · " + ch.name),
          h("div", { key: "t", style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: t.ink } }, show(sc.title)),
          h("div", { key: "x", style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.sub, lineHeight: 1.7, margin: "4px 0 10px" } }, show(sc.text)),
          h("div", { key: "o" }, sc.opts.map((o, k) => h("button", { key: k, "data-wk": "romanceopt", "data-on": pick === k ? "1" : "0", disabled: busy || needMine, onClick: () => setPick(k),
            style: { display: "block", width: "100%", textAlign: "left", minHeight: 44, padding: "9px 12px", marginBottom: 7, borderRadius: 10, border: "1px solid " + (pick === k ? t.tint : t.line), background: pick === k ? t.tint + "14" : t.bg,
              color: t.ink, fontFamily: F_BODY, fontSize: fs(14), opacity: needMine ? .5 : 1 } },
            String.fromCharCode(65 + k) + ". " + o.t,
            h("span", { style: { display: "block", fontSize: fs(11), color: t.fog, marginTop: 2 } }, Object.keys(o.ax).map(a => { const x = C.axis(a); return (o.ax[a] > 0 ? x.pos : x.neg) + " " + Math.abs(o.ax[a]); }).join(" · "))))),
          // 押 TA 选哪项（B）：押中一次 1 分
          h("div", { key: "g", "data-wk": "romanceguess", style: { display: "flex", alignItems: "center", gap: 6, marginTop: 4 } },
            h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub } }, "押 " + cName + " 会选"),
            sc.opts.map((o, k) => h("button", { key: k, "data-wk": "romanceguessopt", "data-on": guess === k ? "1" : "0", disabled: busy || needMine, onClick: () => setGuess(k),
              style: { minWidth: 44, minHeight: 40, borderRadius: 10, border: "1px solid " + (guess === k ? t.tint : t.line), background: guess === k ? t.tint + "14" : t.bg, color: t.ink, fontFamily: F_DISPLAY, fontSize: fs(14) } }, String.fromCharCode(65 + k))))
        ], { background: t.bg2, border: "1px solid " + hot }) : null,
        s.status === "play" && !sc ? box({ "data-wk": "romancewriting" }, [sub(writing ? "在写这一幕…（照你们俩的事，接着上一幕往下编）" : "这一幕准备中…")]) : null,
        // 翻底牌前：猜 TA 藏的结局
        needGuessDest ? box({ "data-wk": "romancedestguess" }, [sub("翻底牌之前：猜 " + cName + " 藏的是哪个结局（猜中 +" + C.GUESS_DEST + "）")].concat(C.DESTINIES.map(d => dCard(d.id, dg === d.id, () => setDg(d.id), { "data-wk": "romancedestguessopt" })))) : null,
        // 翻底牌
        v ? box({ "data-wk": "romanceverdict" }, [
          sub("底牌翻开了"),
          h("div", { key: "m", style: { marginBottom: 10 } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink, marginBottom: 4 } }, "你 · " + v.me.score + " 分 · 满意度 " + s.me.sat),
            s.me.traits.map(id => traitRow(id, s.me, C.traitMet(s.me, id))),
            s.me.destiny ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: v.me.met ? t.tint : t.sub, marginTop: 4 } }, "结局「" + C.destiny(s.me.destiny).name + "」" + (v.me.met ? "成了 +3" : "没成") + (s.me.switched ? "（中途换过）" : "") + "：" + C.destiny(s.me.destiny).goal) : null),
          h("div", { key: "t" },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink, marginBottom: 4 } }, cName + " · " + v.ta.score + " 分 · 满意度 " + s.ta.sat),
            s.ta.traits.map(id => traitRow(id, s.ta, C.traitMet(s.ta, id))),
            s.ta.destiny ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: v.ta.met ? t.tint : t.sub, marginTop: 4 } }, "结局「" + C.destiny(s.ta.destiny).name + "」" + (v.ta.met ? "成了 +3" : "没成") + (s.ta.switched ? "（中途换过）" : "") + "：" + C.destiny(s.ta.destiny).goal) : null),
          h("div", { key: "rd", "data-wk": "romancereads", style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7, marginTop: 8 } },
            "押对方选哪项：你押中 " + v.me.reads + " 次（+" + v.me.reads + "），" + cName + " 押中 " + v.ta.reads + " 次（+" + v.ta.reads + "）。",
            h("br"), "猜结局：你猜「" + (C.destiny(s.me.destGuess) || {}).name + "」" + (v.me.guessHit ? "，猜中 +" + C.GUESS_DEST : "，没猜中") + "；" + cName + (s.ta.destGuess ? " 猜你「" + C.destiny(s.ta.destGuess).name + "」" + (v.ta.guessHit ? "，猜中 +" + C.GUESS_DEST : "，没猜中") : " 没猜")),
          s.log.some(r => r.thought) ? h("div", { key: "th", "data-wk": "romancethought", style: { marginTop: 10, borderTop: "1px dashed " + t.line, paddingTop: 8 } }, sub(PT("他每一幕心里在想什么")),
            s.log.filter(r => r.thought).map(r => h("div", { key: r.n, style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub, lineHeight: 1.7, marginBottom: 6 } },
              h("span", { style: { color: t.fog, fontSize: fs(11.5) } }, "第 " + r.n + " 幕「" + C.sceneOf(s, r.scene).title + "」 "), show(r.thought)))) : null]) : null,
        s.ending ? box({ "data-wk": "romanceending" }, [
          s.ending.title ? h("div", { key: "t", style: { fontFamily: F_DISPLAY, fontSize: fs(19), color: t.ink, textAlign: "center", marginBottom: 8 } }, show(s.ending.title)) : null,
          h("div", { key: "s", style: { fontFamily: F_BODY, fontSize: fs(14), color: t.ink, lineHeight: 1.85, whiteSpace: "pre-wrap" } }, show(s.ending.story))]) : null,
        err ? h("div", { style: { color: "#c0553f", fontFamily: F_BODY, fontSize: fs(12), marginTop: 8, whiteSpace: "pre-wrap" } }, err) : null,
        s.status === "done" ? h(K.KeepMem, { t: t, host: props, rep: () => ({ key: "romance", zh: "恋爱剧本", ids: char && !(seat && seat.engineer) ? [char.id] : [], wins: [], meWin: null, text: C.recap(s, "她", cName), procLabel: "每一幕",
          proc: s.log.map(r => { const x = C.sceneOf(s, r.scene); return x.title + "：她「" + x.opts[r.mine].t + "」" + cName + "「" + x.opts[r.yours].t + "」"; }) }) }) : null),
      h("div", { "data-wk": "romancebar", className: "shrink-0 px-4 pt-2", style: { paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + t.line, background: t.bg } },
        s.status === "play" ? h("div", { className: "flex gap-2", style: { padding: "6px 0", alignItems: "center" } },
          h("input", { "data-wk": "gameinput", "data-part": "romance", value: line, onChange: e => setLine(e.target.value.slice(0, 120)), onKeyDown: e => { if (e.key === "Enter") submit(); },
            placeholder: "说一句：点「说」单独说，或者亮牌时一起带上", style: { flex: 1, minWidth: 0, minHeight: 42, padding: "9px 11px", borderRadius: 10, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fs(13.5) } }),
          btn(talking ? "…" : "说", talkNow, false, !line.trim() || talking || busy, "romancetalk"),
          btn(busy ? "等" + PT("他") + "…" : "亮牌", submit, true, pick < 0 || guess < 0 || needMine || !sc, "romancesend"))
        : needGuessDest ? h("div", { className: "flex gap-2", style: { padding: "6px 0", alignItems: "center" } },
          h("div", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, dg ? "猜「" + C.destiny(dg).name + "」" : "先在上面挑一个"),
          btn("猜好了，翻底牌", () => { try { setS(C.setDestGuess(s, "me", dg)); } catch (e) { setErr(e.message); } }, true, !dg, "romancedestguessok"))
        : s.status === "reveal" ? h("div", { className: "flex gap-2", style: { padding: "6px 0", alignItems: "center" } },
          h("div", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, cName + " 写这段关系最后成了什么样（一次调用）"),
          btn(busy ? "在写…" : "看结局", writeEnding, true, false, "romanceend"))
        : h("div", { className: "flex gap-2", style: { padding: "6px 0" } }, h("div", { style: { flex: 1 } }), btn("再来一局", again, true, false, "romanceagain"))));
  }
  root.RomanceGame = RomanceGame;
})(typeof window !== "undefined" ? window : globalThis);
