// ============================================================
// 一起听·边听边说（她 2026-09-29：「有人说一起听想做成这样」——网易云那种两只头像挂在唱片上、
//   谁说话谁冒气泡）。上下文走 companionHead（整份 buildBundle）。
//   ⚠️说的每一句都【原样落进单聊】（她 2026-09-29：「为啥不直接做气泡也落在单聊而不是小条」）——
//   从一起听房进来时落进那间房（talkKey＝房的 chatKey，她 2026-10-15）。
//   回到单聊往上一翻就是那几句，不再是一条「一起听了几首」的小条。listenLogText 只留着认旧存档里的小条。
// ⚠️自己开口按次花钱：一首歌最多一句、两句之间至少隔 AUTO_GAP_S 秒；总闸在
//   设置 → 自动生成 →「一起听时开口」，页面上那颗是同一格（window.__setAutoFromPage）。
// ============================================================
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_listenTalk";   // { [charId]: { talk:[{role,content,ts,song}] } }
  const KEEP = 40, FEED = 12, SHOW = 3, AUTO_GAP_S = 90, BUBBLE_MS = 9000, STEP_MS = 2600;

  function load() { const v = loadJSON(KEY, {}); return v && typeof v === "object" ? v : {}; }
  function talkOf(charId) { const r = load()[charId]; return (r && Array.isArray(r.talk)) ? r.talk : []; }
  function push(charId, rows) {
    const all = load(), cur = talkOf(charId);
    all[charId] = { talk: cur.concat(rows).slice(-KEEP) };
    saveJSON(KEY, all);
  }

  // 回到单聊时那一句（单聊回话、recentChat、聊天卡片三处都调它）
  function listenLogText(m, uName, cName) {
    const u = uName || "她", c = cName || "你";
    const said = (m.lines || []).map(function (x) { return (x.who === "user" ? u : c) + "：" + String(x.text || ""); }).join("\n");
    return "【你们俩刚在「一起听」里戴着同一副耳机听了一会儿歌" + ((m.songs || []).length ? "：" + m.songs.map(function (s) { return "《" + s + "》"; }).join("、") : "")
      + "。这件事发生在这个位置，现在回到了聊天】" + (said ? "\n【当时边听边说的最后几句·原话】\n" + said : "");
  }

  function parseSay(raw) {
    const s = String(raw || "").trim();
    const m = s.match(/\{[\s\S]*\}/);
    if (m) { try { const d = JSON.parse(m[0]); const arr = Array.isArray(d.say) ? d.say : (d.say ? [d.say] : []); return arr.map(function (x) { return String(x || "").trim(); }).filter(Boolean); } catch (e) {} }
    return s && !/^[\[{]/.test(s) ? [s] : [];
  }
  // 状态卡那几格（她 2026-10-15：「在一起听里面打字状态卡不会变」）：跟说的话同一份 JSON 里带回来，
  //   交给 app 那头按单聊/房间各自写进状态卡。没写的格子就是没变。
  function parseState(raw) {
    const m = String(raw || "").match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      const d = JSON.parse(m[0]), out = {};
      const mood = d.mood && typeof d.mood === "object" ? d.mood.label : d.mood;
      if (mood) out.mood = String(mood).trim();
      ["thought", "action"].forEach(function (k) { if (typeof d[k] === "string" && d[k].trim() && d[k].trim() !== "null") out[k] = d[k].trim(); });
      return Object.keys(out).length ? out : null;
    } catch (e) { return null; }
  }

  // mode：reply＝她说了一句；auto＝歌放着，TA想说就说（可以不说）
  async function askListen(p, char, song, lyric, mode, text) {
    const uName = (p.profile && p.profile.name) || "对方";
    const past = talkOf(p.talkKey || char.id).slice();
    if (mode === "reply" && past.length && past[past.length - 1].role === "user") past.pop();
    const talk = past.slice(-FEED).map(function (m) { return (m.role === "user" ? uName : char.name) + "：" + String(m.content || "") + (m.song ? "（在放《" + m.song + "》时）" : ""); }).join("\n");
    const sys = companionHead(p.ctxFor, char)
      + "【此刻】你和「" + uName + "」戴着同一副耳机在一起听歌，正放着《" + (song.title || "这首歌") + "》" + (song.artist ? " - " + song.artist : "")
      + (lyric.at ? "，放到 " + lyric.at : "") + "。你们在一起，你说的话是说出口的。\n"
      + (lyric.lines.length ? "【刚唱过的几句词（到此刻为止）】\n" + lyric.lines.join("\n") + "\n" : "【这一段没有歌词可看，你只听得到旋律】\n")
      + (talk ? "【你们刚才边听边说过的｜已经发生过的，不是这一轮要回的话】\n" + talk + "\n" : "")
      + (mode === "auto"
        ? "歌正放着，没人问你。这一段你真有反应才说一两句，没什么想说的就给空数组——安静一起听本来就是常态。\n"
        : "")
      + "她让你切歌、点歌，或者你自己想换一首时，在 songSwitch 里写要放的歌名（想跳下一首写「下一首」、回上一首写「上一首」），不在歌单里的也行；不换就填 null。\n"
      + "一条就是一个气泡，短一点，像凑在耳边说的话。只输出 JSON：{\"say\":[\"你说的话\"],\"songSwitch\":null,\"mood\":\"此刻中文心情词\",\"action\":\"此刻在做什么，一句\",\"thought\":\"没说出口的念头，没有就填 null\"}";
    const msg = mode === "auto" ? "（歌放着）" : text;
    const raw = await callAI(p.active, sys, [{ role: "user", content: msg }], { biFor: char, maxTokens: 65000, logFrom: "一起听" });
    const say = parseSay(raw), st = parseState(raw);
    // 切歌（她 2026-10-19：「一起听里面还是不会切歌」）——单聊里TA能切，耳机这儿反倒一直没给这一格。
    //   换歌走 app 那头同一个 taSwitchSong（歌单里没有的也会去搜）
    try {
      const mm = String(raw || "").match(/\{[\s\S]*\}/), d = mm ? JSON.parse(mm[0]) : null, sw = d && typeof d.songSwitch === "string" ? d.songSwitch.trim() : "";
      if (sw && sw.toLowerCase() !== "null" && typeof window !== "undefined" && typeof window.__taSwitchSong === "function") setTimeout(function () { window.__taSwitchSong(sw); }, 900);
    } catch (e) {}
    if (st && p.onState) try { p.onState(char.id, st); } catch (e) {}
    return say;
  }

  function lyricWindow(lines, active, cur) {
    const out = [];
    if (Array.isArray(lines) && active >= 0) for (let i = Math.max(0, active - 5); i <= active; i++) if (lines[i] && lines[i].text) out.push(lines[i].text);
    const s = Math.max(0, Math.floor(cur || 0));
    return { lines: out, at: s ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") : "" };
  }

  // 播放页上那一块：两只头像挂在封面上方，谁说话谁冒气泡；底下一行小输入
  // props：partner, profile, song, player{t,dur,playing}, lyricLines, lyricActive, active, ctxFor, toast, t(主题)
  function ListenTalk(props) {
    const partner = props.partner, song = props.song, t = props.t;
    // 这一份记录挂在谁名下：一起听房里进来的挂在那间房（talkKey＝房的 chatKey），别处挂在这个人身上
    const tk = props.talkKey || (partner && partner.id);
    const [rows, setRows] = useState(() => tk ? talkOf(tk) : []);
    const [txt, setTxt] = useState("");
    const [busy, setBusy] = useState(false);
    const [showLog, setShowLog] = useState(false);
    const [, setTick] = useState(0);
    const busyRef = useRef(false), lastAutoRef = useRef(0), spokeForRef = useRef({});
    const autoOn = () => !!(window.__autoRefreshOn && window.__autoRefreshOn("listen"));
    const [auto, setAuto] = useState(autoOn);
    useEffect(() => { setRows(tk ? talkOf(tk) : []); }, [tk]);
    // 气泡按时间淡掉：有气泡挂着时每秒刷一下
    useEffect(() => { const iv = setInterval(() => setTick(x => x + 1), 1000); return () => clearInterval(iv); }, []);

    // 同一句两处落：这一页的气泡（x_listenTalk）＋单聊里真的一条消息
    const add = list => {
      if (!partner) return;
      push(tk, list); setRows(talkOf(tk));
      if (props.onToChat) props.onToChat(partner.id, list);
    };
    const ask = async (mode, text) => {
      if (!partner || !song || busyRef.current) return;
      if (!props.active) { props.toast && props.toast("请先到设置配置 API"); return; }
      busyRef.current = true; setBusy(true);
      try {
        const lw = lyricWindow(props.lyricLines, props.lyricActive, props.player && props.player.t);
        const say = await askListen(props, partner, song, lw, mode, text);
        // 一次说了好几句：一句接一句冒出来（showAt 错开），不然同一刻挤上去，只看得到最后三泡
        const t0 = Date.now();
        if (say.length) add(say.map((s, i) => ({ role: "assistant", content: s, ts: t0, showAt: t0 + i * STEP_MS, song: song.title || "" })));
        else if (mode !== "auto") props.toast && props.toast((partner.remark || partner.name) + " 听得入神，没出声");
      } catch (e) { if (mode !== "auto") props.toast && props.toast("没接上：" + ((e && e.message) || "重试一下")); }
      finally { busyRef.current = false; setBusy(false); }
    };
    // 自己开口：一首歌最多一句，放到四分之一以后、剩下三成以前，两句之间至少隔 AUTO_GAP_S 秒
    const pl = props.player || {};
    useEffect(() => {
      if (!auto || !autoOn() || !partner || !song || !pl.playing || !pl.dur || busyRef.current || !props.active) return;
      if (spokeForRef.current[song.id]) return;
      const f = pl.t / pl.dur;
      if (f < 0.25 || f > 0.7) return;
      if (Date.now() - lastAutoRef.current < AUTO_GAP_S * 1000) return;
      spokeForRef.current[song.id] = 1; lastAutoRef.current = Date.now();
      ask("auto");
    }, [Math.floor(pl.t || 0), auto]);

    const send = () => {
      const v = txt.trim(); if (!v || busy || !partner) return;
      add([{ role: "user", content: v, ts: Date.now(), song: (song && song.title) || "" }]); setTxt("");
      ask("reply", v);
    };
    const flip = () => { const n = !auto; setAuto(n); if (window.__setAutoFromPage) window.__setAutoFromPage("listen", null, n); };
    if (!partner) return null;

    const now = Date.now();
    // 她的气泡跟TA的回话一起走（她 2026-09-29：「等回复很久我的气泡消失了他才回」）：
    //   她那句的钟从【TA接上她的那一刻】起算——就是她后面第一条TA的话；
    //   还在等TA（busy）时一直挂着，不开始淡。TA的气泡照旧从自己冒出来那刻算。
    const clockOf = r => {
      if (r.role !== "user") return r.showAt || r.ts || 0;
      const k = rows.indexOf(r), reply = rows.slice(k + 1).find(x => x.role !== "user");
      return reply ? (reply.ts || 0) : busy ? now : (r.ts || 0);
    };
    const live = rows.filter(r => clockOf(r) <= now && now - clockOf(r) < BUBBLE_MS).slice(-SHOW);
    const mine = live.filter(r => r.role === "user"), theirs = live.filter(r => r.role !== "user");
    const bubble = (r, i, side) => h("div", { key: (r.ts || 0) + "_" + i, style: {
        maxWidth: 150, padding: "7px 11px", borderRadius: 14, marginTop: 6, background: "rgba(255,255,255,.88)", color: "#2d2a26",
        boxShadow: "0 3px 10px rgba(30,28,24,.14)", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.5, wordBreak: "break-word",
        [side === "l" ? "borderTopRightRadius" : "borderTopLeftRadius"]: 4,
        opacity: Math.max(0.25, 1 - Math.max(0, now - clockOf(r) - BUBBLE_MS * 0.6) / (BUBBLE_MS * 0.4)), transition: "opacity .6s" } }, transShow(r.content));
    const me = props.profile || {};
    const head = (who, isMe) => h("div", { "data-wk": "block", style: { width: 54, height: 54, borderRadius: 999, padding: 2, background: "rgba(255,255,255,.7)", boxShadow: "0 4px 12px rgba(30,28,24,.2)" } },
      isMe ? (me.avatarImage ? h("img", { src: typeof resolveImg === "function" ? resolveImg(me.avatarImage) : me.avatarImage, alt: "", style: { width: 50, height: 50, borderRadius: 999, objectFit: "cover" } })
        : h("div", { style: { width: 50, height: 50, borderRadius: 999, background: t.bg2, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: "calc(18px * var(--app-fs, 1))", color: t.ink } }, String(me.name || "我").slice(0, 1)))
        : h(Avatar, { character: who, size: 50, radius: 999 }));
    // 两只头像分开站，中间一根波浪线、正中一颗心，底下一行小字（她 2026-09-29 给的样子）；
    // 气泡分到两侧：TA 的在左、她的在右（她说「我在右边」），浮在封面两边（封面那块本来就留着空位）
    const wave = h("svg", { "aria-hidden": "true", width: 96, height: 24, viewBox: "0 0 96 24", style: { flexShrink: 0, margin: "0 2px" } },
      h("path", { d: "M2 12 q6 -7 12 0 t12 0 t12 0", fill: "none", stroke: t.ink, strokeOpacity: .4, strokeWidth: 1.3, strokeLinecap: "round" }),
      h("path", { d: "M58 12 q6 -7 12 0 t12 0 t12 0", fill: "none", stroke: t.ink, strokeOpacity: .4, strokeWidth: 1.3, strokeLinecap: "round" }),
      h("path", { d: "M48 18 C41 13 40.5 7.5 44.2 6.6 C46 6.2 47.3 7.2 48 8.6 C48.7 7.2 50 6.2 51.8 6.6 C55.5 7.5 55 13 48 18 Z", fill: "none", stroke: t.ink, strokeOpacity: .75, strokeWidth: 1.4, strokeLinejoin: "round" }));
    const col = (list, side) => h("div", { style: { position: "absolute", top: 104, [side === "l" ? "left" : "right"]: 0, width: "46%", display: "flex", flexDirection: "column",
        alignItems: side === "l" ? "flex-start" : "flex-end", pointerEvents: "none", zIndex: 3 } },
      list.map((r, i) => bubble(r, i, side)),
      side === "l" && busy ? h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, "…") : null);
    const stage = h("div", { style: { position: "relative", paddingTop: 8, height: 96 } },
      h("div", { className: "flex items-center justify-center" }, head(partner, false), wave, head(null, true)),
      h("div", { style: { textAlign: "center", marginTop: 6, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".08em", color: t.fog } }, props.roomName ? "在「" + props.roomName + "」里听 · 说的话落在这间房" : "同一首歌，同一刻"),
      col(theirs, "l"), col(mine, "r"));
    const bar = h("div", { className: "flex items-center", style: { gap: 8, width: "100%", maxWidth: 340, marginTop: 14 } },
      h("input", { "data-wk": "input", value: txt, onChange: e => setTxt(e.target.value), onKeyDown: e => { if (e.key === "Enter") send(); },
        placeholder: "跟 " + (partner.remark || partner.name) + " 说…",
        style: { flex: 1, minWidth: 0, height: 38, borderRadius: 999, border: "1px solid " + t.line, background: t.bg2, color: t.ink, padding: "0 14px", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", outline: "none" } }),
      h("button", { onClick: send, disabled: busy || !txt.trim(), className: "active:opacity-70",
        style: { height: 38, padding: "0 14px", borderRadius: 999, background: t.ink, color: t.bg, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", opacity: busy || !txt.trim() ? .45 : 1 } }, "说"),
      h("button", { onClick: flip, "aria-pressed": String(auto), className: "active:opacity-70",
        style: { height: 38, padding: "0 10px", borderRadius: 999, border: "1px dashed " + (auto ? (t.accent || t.ink) : t.line), color: auto ? (t.accent || t.ink) : t.fog, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", whiteSpace: "nowrap" } },
        auto ? "TA 会开口" : "TA 不开口"));
    // 刚才说的：气泡九秒就淡，不进单聊时（或者想往回看）在这儿翻这份记录
    const who = r => r.role === "user" ? ((props.profile && props.profile.name) || "我") : (partner.remark || partner.name);
    const log = rows.length ? h("div", { className: "w-full", style: { maxWidth: 340, marginTop: 8 } },
      h("button", { onClick: () => setShowLog(v => !v), "data-wk": "listenlog", className: "active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.fog, padding: "6px 0", minHeight: 32 } },
        (showLog ? "收起" : "刚才说的") + "（" + rows.length + "）"),
      showLog ? h("div", { "data-wk": "block", style: { maxHeight: 240, overflowY: "auto", padding: "8px 12px", borderRadius: 12, background: t.bg2, border: "1px solid " + t.line } },
        rows.map((r, i) => h("div", { key: (r.ts || 0) + "_" + i, style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.6, color: t.ink, marginBottom: 4 } },
          h("span", { style: { color: t.fog } }, who(r) + "："), r.content,
          r.song ? h("span", { style: { color: t.fog, fontSize: "calc(10.5px * var(--app-fs, 1))" } }, "  《" + r.song + "》") : null))) : null) : null;
    return { stage: stage, bar: h(React.Fragment, null, bar, log) };
  }

  window.ListenTalk = { KEY, listenLogText, askListen, lyricWindow, parseSay, parseState, useTalk: ListenTalk };
  window.listenLogText = listenLogText;
})();
