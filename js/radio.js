// 电台（她 2026-12-05：「选角色做节目（可以好几个角色），有几种类型也可以自定义；然后选谁进来收听」
//   「可以设置读多少、读哪些；节目单能跳着听；热线先不做；单独 app」）
//
// 一档节目＝几个主持＋一种类型（现成的或自己写的）＋谁在收听。点「录一期」写出一整期：
//   开场、串场、几首歌、听众来信（收听的那几位写的，她自己也能先投一封）、收尾。
// 一期是一张节目单：能顺着往下播（主持的话用各自的音色念、歌接 App 的播放），也能点哪段听哪段。
// 念多少由她定：哪几类念（开场／串场／来信／收尾），每段最多念几个字。
//
// 存档：x_radio（节目和每一期）、x_radioMail（她给下一期投的信）。模型调用、搜歌、放歌在 app.js（props）。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_radioShows";   // 不用 x_radio：九月撤掉的旧电台可能在老存档里留着这把键，形状不一样
  const EP_MAX = 60;
  const TYPES = [
    { k: "night", zh: "深夜情感", desc: "夜里慢慢聊，读来信、聊心事，语速慢，留安静的空当。" },
    { k: "music", zh: "音乐推荐", desc: "以放歌为主，每首歌前后讲讲为什么选它、它让人想起什么。" },
    { k: "talk", zh: "吐槽脱口秀", desc: "热闹，主持之间互相接梗、拌嘴，拿来信和身边事开涮。" },
    { k: "story", zh: "故事时间", desc: "讲一个短故事或怪谈，中间穿插歌当配乐，结尾留一点余味。" },
    { k: "advice", zh: "情感咨询", desc: "收听众的烦恼来信，主持认真出主意，也会吵起来各执一词。" },
    { k: "custom", zh: "自己写", desc: "" }
  ];
  const KINDS = [{ k: "open", zh: "开场" }, { k: "talk", zh: "串场" }, { k: "letter", zh: "来信" }, { k: "close", zh: "收尾" }];
  const DEF_READ = { kinds: ["open", "talk", "letter", "close"], cap: 0 };   // cap 0＝整段念
  const S = v => String(v == null ? "" : v).trim();
  const uid = p => (p || "rd_") + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const tx = v => (typeof transShow === "function" ? transShow(v) : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const lj = (k, fb) => (typeof loadJSON === "function" ? loadJSON(k, fb) : fb);
  const load = () => Object.assign({ shows: [], eps: [] }, lj(KEY, null) || {});
  const ping = () => { try { window.dispatchEvent(new CustomEvent("radio-changed")); } catch (e) {} };
  const save = d => { try { saveJSON(KEY, d); } catch (e) {} ping(); };
  const patch = fn => { const d = load(); save(Object.assign({}, d, fn(d) || {})); };
  const patchEp = (id, fn) => patch(d => ({ eps: d.eps.map(e => e.id === id ? Object.assign({}, e, fn(e) || {}) : e) }));
  const typeOf = show => TYPES.find(x => x.k === (show && show.type)) || TYPES[0];
  const dayOf = ts => { const d = new Date(ts || 0); return (d.getMonth() + 1) + "." + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

  // ── 给模型的这一期任务（人设、谁在收听的料由 app.js 拼好传进来）──
  function instruction(show, ctx) {
    const ty = typeOf(show), me = ctx.userName || "她";
    const hosts = (ctx.hosts || []).map(c => c.name).join("、");
    const mail = (ctx.mail || []).filter(m => S(m.text));
    return [
      "【这一期电台节目】节目叫「" + (show.name || "无名电台") + "」，由" + hosts + "主持。" + (ctx.hosts && ctx.hosts.length > 1 ? "几位主持一起播：互相接话、打断、拌嘴、配合，各说各的话，口气照各自的人设。" : ""),
      "【节目类型】" + (show.type === "custom" ? S(show.desc) || "主持自己定" : ty.zh + "：" + ty.desc + (S(show.desc) ? "\n另外：" + S(show.desc) : "")),
      "【主持的人设】\n" + (ctx.hostBrief || ""),
      ctx.listenBrief ? "【这一期在收听、会写信来的人】\n" + ctx.listenBrief + "\n他们照各自的性子和跟主持、跟" + me + "的关系写信：可以点歌、提问、吐槽、匿名说心事；写信的人署自己的名字或一个化名。" : "",
      ctx.relLines ? "【这几个人之间、跟" + me + "之间是什么关系（关系网里写好的，照这个来）】\n" + ctx.relLines : "",
      "【" + me + "也在收听】" + (mail.length ? "她这期投了信，务必念到、认真回：\n" + mail.map(m => "· " + S(m.text)).join("\n") : "她没投信；主持可以随口提到她，也可以不提。"),
      ctx.prevTitles && ctx.prevTitles.length ? "【往期】这档节目播过：" + ctx.prevTitles.join("；") + "。可以接着往期的话头，别重复同一套开场。" : "",
      "【这是一档真在播的节目】主持的话是对着麦克风说出口的：口语、有停顿、会口误会笑场，别写成散文或旁白；不要写舞台说明和动作描写。",
      "【一期的结构】按播出顺序给出 segs：open（开场）→ 若干 talk（串场）、song（放一首歌）、letter（读一封来信并回应）交替 → close（收尾）。" +
        "歌 " + (ctx.songN || 4) + " 首左右，挑真实存在、主流平台搜得到的歌，跟节目和来信对得上；来信 " + (ctx.letterN || 2) + " 封以上。整期主持说的话加起来 " + (ctx.words || 2500) + " 字上下。",
      "【交出来的东西】title：这一期的标题；segs：数组，每段 {kind, who, text, from, song}。" +
        "kind 是 open/talk/song/letter/close；who 是这段谁在说（主持的名字，几位一起说就分成几段）；text 是说出口的话（song 段写主持报歌那一两句）；" +
        "letter 段的 from 是写信人的署名，letter 段的 text 先原样写出信的内容，再写主持的回应，用一行「——」隔开；song 段的 song 是 {title, artist}。"
    ].filter(Boolean).join("\n\n");
  }
  const SCHEMA = "{\"title\":\"这一期的标题\",\"segs\":[{\"kind\":\"open|talk|song|letter|close\",\"who\":\"主持名\",\"text\":\"说出口的话\",\"from\":\"来信署名（letter 才有）\",\"song\":{\"title\":\"歌名\",\"artist\":\"歌手\"}}]}";

  // 录一期：先落「正在录」，写完把每首歌搜成真曲再回填。离开页面照样录完
  async function record(show, gen, findSong) {
    const id = uid("ep_");
    const ep = { id, showId: show.id, ts: Date.now(), status: "rec", title: "", segs: [], err: "" };
    patch(d => ({ eps: [ep].concat(d.eps).slice(0, EP_MAX) }));
    try {
      const out = await gen(show, instruction);
      const raw = Array.isArray(out && out.segs) ? out.segs : [];
      if (!raw.length) throw new Error("这一期没录出东西，再试一次");
      const segs = [];
      for (const r of raw) {
        const kind = ["open", "talk", "song", "letter", "close"].indexOf(r && r.kind) >= 0 ? r.kind : "talk";
        const seg = { id: uid("sg_"), kind, who: S(r.who).slice(0, 20), text: S(r.text).slice(0, 2000), from: S(r.from).slice(0, 20) };
        if (kind === "song" && r.song && S(r.song.title)) {
          seg.want = { title: S(r.song.title).slice(0, 60), artist: S(r.song.artist).slice(0, 40) };
          try { seg.song = findSong ? await findSong(seg.want) : null; } catch (e) { seg.song = null; }
        }
        if (seg.text || seg.want) segs.push(seg);
      }
      patchEp(id, () => ({ status: "done", title: S(out.title).slice(0, 40) || "这一期", segs }));
      return true;
    } catch (e) {
      patchEp(id, () => ({ status: "fail", err: String((e && e.message) || e).slice(0, 120) }));
      return false;
    }
  }
  // 念哪一段、念多少（她：「可以设置读多少、读哪些」）
  const readable = (show, seg) => { const r = Object.assign({}, DEF_READ, show && show.read); return seg.kind !== "song" && r.kinds.indexOf(seg.kind) >= 0; };
  const readText = (show, seg) => { const r = Object.assign({}, DEF_READ, show && show.read); const t = String(seg.text || "").replace(/\n?——\n?/g, "。"); return r.cap > 0 ? t.slice(0, r.cap) : t; };

  function RadioApp(props) {
    const t = useTheme();
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("radio-changed", on); return () => window.removeEventListener("radio-changed", on); }, []);
    const [view, setView] = useState({ v: "list" });   // list | edit(showId?) | show(showId) | ep(epId)
    const d = load();
    const charOf = id => chars.find(c => c.id === id);
    const back = () => { if (view.v === "ep") { const e = d.eps.find(x => x.id === view.id); setView(e ? { v: "show", id: e.showId } : { v: "list" }); } else if (view.v !== "list") setView({ v: "list" }); else props.onBack && props.onBack(); };
    const page = (part, title, body, right) => h("div", { "data-wk": "radiopage", "data-part": part, className: "h-full flex flex-col", style: { background: RT.bg } },
      h(Head, { zh: title, onBack: back, right, bg: RT.bg, ink: RT.ink }), h("div", { className: "flex-1 overflow-y-auto px-5 pb-14" }, body));
    if (view.v === "edit") return page("edit", view.id ? "改节目" : "开一档节目", h(ShowEdit, { chars, show: d.shows.find(s => s.id === view.id), onDone: id => setView(id ? { v: "show", id } : { v: "list" }) }));
    if (view.v === "show") { const show = d.shows.find(s => s.id === view.id); if (show) return page("show", show.name || "节目", h(ShowPage, { show, chars, charOf, props, eps: d.eps.filter(e => e.showId === show.id), onEp: id => setView({ v: "ep", id }) }),
      h("button", { "data-wk": "radioeditbtn", onClick: () => setView({ v: "edit", id: show.id }), className: "active:opacity-50", style: { minWidth: 40, height: 34, fontFamily: F_BODY, fontSize: fs(12.5), color: RT.ink } }, "改")); }
    if (view.v === "ep") { const ep = d.eps.find(e => e.id === view.id), show = ep && d.shows.find(s => s.id === ep.showId); if (ep && show) return page("ep", ep.title || "这一期", h(EpPage, { ep, show, charOf, props })); }
    // ── 频道列表：一档节目一格调频刻度 ──
    return page("list", "电台", h(React.Fragment, null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog, marginTop: 6, lineHeight: 1.7 } }, "挑几个人开一档节目，再挑谁来收听。每一期点「录一期」现录。"),
      d.shows.map((s, i) => { const hs = (s.hosts || []).map(charOf).filter(Boolean); const n = d.eps.filter(e => e.showId === s.id).length;
        return h("button", { key: s.id, "data-wk": "radioshow", onClick: () => setView({ v: "show", id: s.id }), className: "w-full active:opacity-80",
          style: { display: "flex", alignItems: "center", gap: 14, marginTop: 14, padding: "14px 14px", borderRadius: 16, background: RT.card, textAlign: "left", boxShadow: "inset 0 0 0 1px " + RT.line } },
          h("div", { style: { flexShrink: 0, width: 58, textAlign: "center" } },
            h("div", { style: { fontFamily: "'Courier New',monospace", fontSize: fs(17), color: RT.amber, letterSpacing: ".04em" } }, freqOf(s, i)),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(9.5), color: RT.fog, letterSpacing: ".2em" } }, "FM")),
          h("div", { className: "flex-1 min-w-0" },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: RT.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.name || "无名电台"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 3 } }, typeOf(s).zh + " · " + (n ? n + " 期" : "还没播过"))),
          h("div", { className: "flex", style: { flexShrink: 0 } }, hs.slice(0, 3).map((c, k) => h("span", { key: c.id, style: { marginLeft: k ? -8 : 0, borderRadius: 999, boxShadow: "0 0 0 2px " + RT.card } }, h(Avatar, { character: c, size: 28, radius: 999 }))))); }),
      h("button", { "data-wk": "radionew", onClick: () => setView({ v: "edit" }), className: "w-full active:opacity-70",
        style: { marginTop: 16, minHeight: 50, borderRadius: 16, border: "1.5px dashed " + RT.line, color: RT.ink, fontFamily: F_DISPLAY, fontSize: fs(15), background: "transparent" } }, "＋ 开一档节目")));
  }
  // 电台自己一套颜色：深色的收音机面板，琥珀色的刻度和指示灯（不跟主题走：电台本来就是这个样子）
  const RT = { bg: "#1c1b1f", card: "#26252b", ink: "#ece6da", sub: "#b9b1a3", fog: "#8a8478", line: "rgba(236,230,218,.14)", amber: "#f2b25c", on: "#ff8a4c" };
  const freqOf = (s, i) => { let n = 0; String(s.id || i).split("").forEach(ch => { n = (n * 31 + ch.charCodeAt(0)) % 2000; }); return (87.5 + (n % 205) / 10).toFixed(1); };

  // ── 开一档／改一档 ──
  function ShowEdit({ chars, show, onDone }) {
    const [f, setF] = useState(() => Object.assign({ name: "", hosts: [], type: "night", desc: "", listeners: [], read: DEF_READ }, show || {}));
    const set = p => setF(o => Object.assign({}, o, p));
    const flip = (k, id) => set({ [k]: f[k].indexOf(id) >= 0 ? f[k].filter(x => x !== id) : f[k].concat([id]) });
    const label = (zh, sub) => h("div", { style: { marginTop: 24 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, zh),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2, lineHeight: 1.6 } }, sub) : null);
    const face = (c, on, onClick, wkp) => h("button", Object.assign({ key: c.id, onClick, className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 56 } }, wkp),
      h("span", { style: { borderRadius: 999, padding: 2, border: "2px solid " + (on ? RT.amber : "transparent"), opacity: on ? 1 : .5 } }, h(Avatar, { character: c, size: 40, radius: 999 })),
      h("span", { style: { marginTop: 4, maxWidth: 56, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(11), color: on ? RT.ink : RT.fog } }, c.name));
    const field = { width: "100%", border: 0, borderBottom: "1px solid " + RT.line, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), padding: "8px 0", outline: "none", borderRadius: 0 };
    const read = Object.assign({}, DEF_READ, f.read);
    const ok = f.hosts.length > 0;
    const go = () => {
      if (!ok) return;
      const s = Object.assign({}, f, { id: f.id || uid("sh_"), name: S(f.name) || (chars.find(c => c.id === f.hosts[0]) || {}).name + " 的电台", desc: S(f.desc).slice(0, 2000), listeners: f.listeners.filter(id => f.hosts.indexOf(id) < 0) });
      patch(d => ({ shows: d.shows.some(x => x.id === s.id) ? d.shows.map(x => x.id === s.id ? s : x) : d.shows.concat([s]) }));
      onDone(s.id);
    };
    return h("div", { "data-wk": "radioedit" },
      label("节目名", "不写就叫「谁的电台」"),
      h("input", { "data-wk": "radioname", value: f.name, onChange: e => set({ name: e.target.value.slice(0, 24) }), placeholder: "比如：凌晨两点的收音机", style: field }),
      label("谁来主持", "可以选好几个，一起播"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.map(c => face(c, f.hosts.indexOf(c.id) >= 0, () => flip("hosts", c.id), { "data-wk": "radiohost" }))),
      label("什么节目"),
      h("div", { className: "flex flex-wrap", style: { gap: 8, marginTop: 10 } }, TYPES.map(ty => h("button", { key: ty.k, "data-wk": "radiotype", "data-on": f.type === ty.k ? "1" : "0", onClick: () => set({ type: ty.k }), className: "active:opacity-60",
        style: { padding: "8px 12px", borderRadius: 10, background: f.type === ty.k ? RT.amber : RT.card, color: f.type === ty.k ? "#1c1b1f" : RT.sub, fontFamily: F_BODY, fontSize: fs(13) } }, ty.zh))),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 8, lineHeight: 1.6 } }, f.type === "custom" ? "在下面写这档节目是干什么的、什么调调" : typeOf(f).desc),
      h("textarea", { "data-wk": "radiodesc", value: f.desc, rows: 3, onChange: e => { set({ desc: e.target.value.slice(0, 2000) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 240); },
        placeholder: f.type === "custom" ? "比如：两个人假装在开美食节目，其实一直在吵架" : "还想加点什么（可空）",
        style: Object.assign({}, field, { marginTop: 8, padding: "8px 10px", border: "1px solid " + RT.line, borderRadius: 10, lineHeight: 1.7, resize: "none" }) }),
      label("谁在收听", "选进来的人会给节目写信、点歌；你自己一直在听"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.filter(c => f.hosts.indexOf(c.id) < 0).map(c => face(c, f.listeners.indexOf(c.id) >= 0, () => flip("listeners", c.id), { "data-wk": "radiolistener" }))),
      label("念出来", "主持的话用各自的音色念（要先给 TA 配好音色）。挑哪几类念，每段最多念多少字"),
      h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 8 } }, KINDS.map(k => { const on = read.kinds.indexOf(k.k) >= 0;
        return h("button", { key: k.k, "data-wk": "radioreadkind", "data-on": on ? "1" : "0", onClick: () => set({ read: Object.assign({}, read, { kinds: on ? read.kinds.filter(x => x !== k.k) : read.kinds.concat([k.k]) }) }), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: on ? RT.ink : RT.fog } },
          h("span", { style: { width: 16, height: 16, borderRadius: 4, border: "1.5px solid " + (on ? RT.amber : RT.line), background: on ? RT.amber : "transparent", color: "#1c1b1f", fontSize: 11, lineHeight: "13px", textAlign: "center" } }, on ? "✓" : ""), k.zh); })),
      h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "每段最多念"),
        h("input", { "data-wk": "radioreadcap", inputMode: "numeric", value: read.cap ? String(read.cap) : "", placeholder: "全部", onChange: e => set({ read: Object.assign({}, read, { cap: Math.min(3000, Number(e.target.value.replace(/\D/g, "").slice(0, 4)) || 0) }) }), style: Object.assign({}, field, { width: 70, textAlign: "center", padding: "4px 0" }) }),
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "字")),
      h("button", { "data-wk": "radiosave", onClick: go, disabled: !ok, className: "w-full active:opacity-70 disabled:opacity-40",
        style: { marginTop: 28, minHeight: 46, borderRadius: 999, background: RT.amber, color: "#1c1b1f", fontFamily: F_DISPLAY, fontSize: fs(15) } }, show ? "存好" : "开这档节目"),
      show ? h("button", { "data-wk": "radiodelshow", onClick: () => { if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这档节目？", "录过的每一期也一起删。", () => { patch(d => ({ shows: d.shows.filter(x => x.id !== show.id), eps: d.eps.filter(e => e.showId !== show.id) })); onDone(null); }, "删掉"); },
        className: "w-full active:opacity-60", style: { marginTop: 14, minHeight: 36, fontFamily: F_BODY, fontSize: fs(12.5), color: RT.fog } }, "删掉这档节目") : null);
  }

  // ── 一档节目：录一期、投一封信、往期 ──
  function ShowPage({ show, chars, charOf, props, eps, onEp }) {
    const [mail, setMail] = useState("");
    const [busy, setBusy] = useState(false);
    const hs = (show.hosts || []).map(charOf).filter(Boolean), ls = (show.listeners || []).map(charOf).filter(Boolean);
    const go = async () => {
      if (busy || !hs.length) return; setBusy(true);
      const m = S(mail); setMail("");
      const ok = await record(show, (s, ins) => props.gen(s, ins, { mail: m ? [{ text: m }] : [], prevTitles: eps.filter(e => e.status === "done").slice(0, 5).map(e => e.title) }), props.findSong);
      setBusy(false);
      if (ok) { const e = load().eps.find(x => x.showId === show.id); if (e) onEp(e.id); } else if (props.toast) props.toast("这一期没录成，再点一次");
    };
    const row = (zh, list) => list.length ? h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8 } },
      h("span", { style: { width: 34, fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog } }, zh),
      h("div", { className: "flex flex-wrap", style: { gap: 6 } }, list.map(c => h("span", { key: c.id, className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: fs(12.5), color: RT.sub } }, h(Avatar, { character: c, size: 20, radius: 999 }), c.name)))) : null;
    return h("div", { "data-wk": "radioshowpage" },
      h("div", { style: { marginTop: 8, padding: "16px 16px 14px", borderRadius: 18, background: RT.card, boxShadow: "inset 0 0 0 1px " + RT.line } },
        h("div", { className: "flex items-baseline", style: { gap: 10 } },
          h("span", { style: { fontFamily: "'Courier New',monospace", fontSize: fs(26), color: RT.amber } }, freqOf(show, 0)),
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: RT.fog, letterSpacing: ".2em" } }, "FM · " + typeOf(show).zh)),
        row("主持", hs), row("收听", ls)),
      h("div", { style: { marginTop: 20 } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, "给下一期投封信"),
        h("textarea", { "data-wk": "radiomail", value: mail, rows: 2, onChange: e => { setMail(e.target.value.slice(0, 600)); if (typeof fitTextarea === "function") fitTextarea(e.target, 200); }, placeholder: "点歌、问个问题、吐个槽（可空）",
          style: { width: "100%", marginTop: 8, padding: "8px 10px", border: "1px solid " + RT.line, borderRadius: 10, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(13.5), lineHeight: 1.7, resize: "none", outline: "none" } })),
      h("button", { "data-wk": "radiorec", onClick: go, disabled: busy || !hs.length, className: "w-full active:opacity-70 disabled:opacity-40",
        style: { marginTop: 14, minHeight: 48, borderRadius: 999, background: busy ? RT.card : RT.on, color: busy ? RT.sub : "#1c1b1f", fontFamily: F_DISPLAY, fontSize: fs(15), display: "flex", alignItems: "center", justifyContent: "center", gap: 8 } },
        h("span", { style: { width: 9, height: 9, borderRadius: 999, background: busy ? RT.on : "#1c1b1f", animation: busy ? "radioBlink 1s infinite" : "none" } }), busy ? "正在录…" : "录一期"),
      h("style", null, "@keyframes radioBlink{50%{opacity:.25}}"),
      h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), color: RT.fog, marginTop: 8 } }, "录一期花一次调用；念出来按字数另算。离开这页也会录完。"),
      eps.length ? h("div", { style: { marginTop: 24, fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, "往期") : null,
      eps.map(e => h("button", { key: e.id, "data-wk": "radioep", "data-status": e.status, onClick: () => onEp(e.id), className: "w-full flex items-baseline active:opacity-60", style: { gap: 10, padding: "12px 0", borderBottom: "1px solid " + RT.line, textAlign: "left" } },
        h("span", { className: "flex-1 min-w-0", style: { fontFamily: F_BODY, fontSize: fs(14), color: e.status === "fail" ? RT.fog : RT.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
          e.status === "rec" ? "正在录…" : e.status === "fail" ? "没录成" : tx(e.title)),
        h("span", { style: { flexShrink: 0, fontFamily: F_BODY, fontSize: fs(11), color: RT.fog } }, dayOf(e.ts)))));
  }

  // ── 一期：节目单。顺着播（念＋放歌），也能点哪段听哪段 ──
  function EpPage({ ep, show, charOf, props }) {
    const tp = useTtsPlayer();
    const [cur, setCur] = useState(-1);         // 正在播第几段
    const [auto, setAuto] = useState(false);    // 顺着往下播
    const autoRef = useRef(false); autoRef.current = auto;
    const segs = ep.segs || [];
    const hostOf = name => (show.hosts || []).map(charOf).filter(Boolean).find(c => c.name === name || c.remark === name) || (show.hosts || []).map(charOf).filter(Boolean)[0];
    const canTts = typeof ttsReady === "function" && ttsReady();
    const stopAll = () => { setAuto(false); setCur(-1); tp.stop(); };
    useEffect(() => () => { autoRef.current = false; }, []);
    // 播第 i 段：念的段念完、歌那段放完，顺着播时接下一段
    const playAt = i => {
      if (i < 0 || i >= segs.length) { stopAll(); return; }
      const sg = segs[i]; setCur(i);
      const next = () => { if (autoRef.current) setTimeout(() => playAt(i + 1), 300); };
      if (sg.kind === "song") {
        if (sg.song && props.playSong) { props.playSong(sg.song); if (autoRef.current) songWait.current = { id: sg.song.id, i }; }
        else next();
        return;
      }
      const host = hostOf(sg.who);
      if (canTts && readable(show, sg) && host && host.voiceId) tp.toggle("rd" + i, readText(show, sg), host.voiceId, undefined, next);
      else if (autoRef.current) setTimeout(() => playAt(i + 1), Math.min(8000, 1200 + String(sg.text || "").length * 40));   // 不念的段停一会儿让她看
    };
    // 歌放完（或者她切走了）就接下一段
    const songWait = useRef(null);
    const pl = props.player || {};
    useEffect(() => {
      const w = songWait.current; if (!w || !autoRef.current) return;
      const done = (pl.songId && pl.songId !== w.id) || (pl.songId === w.id && pl.dur > 0 && pl.t >= pl.dur - 1.2);
      if (done) { songWait.current = null; if (pl.songId === w.id && props.pausePlay) props.pausePlay(); playAt(w.i + 1); }
    }, [pl.songId, pl.t, pl.dur]);
    if (ep.status === "rec") return h("div", { style: { padding: "80px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: RT.fog } }, "正在录这一期…");
    if (ep.status === "fail") return h("div", { style: { padding: "60px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: RT.fog, lineHeight: 2 } }, "这一期没录成。", h("br"), ep.err || "");
    const icon = k => ({ open: "▶", talk: "◆", song: "♪", letter: "✉", close: "■" })[k] || "◆";
    return h("div", { "data-wk": "radioeppage" },
      h("div", { className: "flex items-center", style: { gap: 12, marginTop: 10 } },
        h("button", { "data-wk": "radioplayall", onClick: () => { if (auto) stopAll(); else { setAuto(true); autoRef.current = true; playAt(cur >= 0 ? cur : 0); } }, className: "active:opacity-70",
          style: { width: 54, height: 54, borderRadius: 999, background: RT.amber, color: "#1c1b1f", fontSize: fs(20), display: "flex", alignItems: "center", justifyContent: "center", boxShadow: auto ? "0 0 0 6px rgba(242,178,92,.18)" : "none" } }, auto ? "■" : "▶"),
        h("div", { className: "flex-1 min-w-0" },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: RT.ink } }, auto ? "正在播" : "从头播"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2 } }, canTts ? "点下面哪段就从哪段听" : "还没配语音：主持的话只出字，歌照放"))),
      h("div", { style: { marginTop: 18 } }, segs.map((sg, i) => { const on = cur === i; const host = sg.kind !== "song" ? hostOf(sg.who) : null;
        const parts = sg.kind === "letter" ? String(sg.text || "").split(/\n?——\n?/) : [sg.text];
        return h("button", { key: sg.id || i, "data-wk": "radioseg", "data-kind": sg.kind, "data-on": on ? "1" : "0", onClick: () => { if (on && !auto) { tp.stop(); setCur(-1); return; } playAt(i); }, className: "w-full flex active:opacity-70",
          style: { gap: 12, padding: "12px 10px", margin: "0 -10px", borderRadius: 12, textAlign: "left", background: on ? "rgba(242,178,92,.10)" : "transparent" } },
          h("span", { style: { flexShrink: 0, width: 22, textAlign: "center", fontSize: fs(12), color: on ? RT.amber : RT.fog, paddingTop: 2 } }, icon(sg.kind)),
          h("div", { className: "flex-1 min-w-0" },
            sg.kind === "song" ? h(React.Fragment, null,
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: on ? RT.amber : RT.ink } }, sg.song ? sg.song.title + (sg.song.artist ? " · " + sg.song.artist : "") : (sg.want ? sg.want.title + "（没搜到）" : "")),
              sg.text ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: RT.sub, marginTop: 3, lineHeight: 1.6 } }, tx(sg.text)) : null)
            : h(React.Fragment, null,
              h("div", { className: "flex items-center", style: { gap: 6, marginBottom: 3 } },
                host ? h(Avatar, { character: host, size: 18, radius: 999 }) : null,
                h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog } }, sg.kind === "letter" ? "来信 · " + (sg.from || "匿名") : (sg.who || "")),
                readable(show, sg) && canTts && host && host.voiceId ? null : h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: RT.fog, opacity: .7 } }, "不念")),
              sg.kind === "letter" ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub, lineHeight: 1.7, padding: "6px 10px", borderLeft: "2px solid " + RT.line, marginBottom: 6, fontStyle: "italic" } }, tx(parts[0])) : null,
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(14), color: on ? RT.ink : RT.sub, lineHeight: 1.8, whiteSpace: "pre-wrap" } }, tx(sg.kind === "letter" ? parts.slice(1).join("\n") || "" : sg.text)))),
          on && tp.play && tp.play.st === "gen" ? h("span", { style: { flexShrink: 0, fontSize: fs(11), color: RT.amber } }, "…") : null); })));
  }

  window.RadioKit = { KEY, TYPES, load, save, patch, instruction, record, readable, readText, SCHEMA };
  window.RadioApp = RadioApp;
})();
