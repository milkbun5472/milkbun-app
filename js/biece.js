// 别册（她 2026-12-05：「想要一个单独番外功能」）
//
// 一个单独的 app：她给一个梗（可以很长，几千字的设定都行），挑一个角色来执笔，
// 写一篇番外。不连载，一篇写完。写出来默认不进角色记忆；她可以在写之前、或者读完以后打开「记进 TA 的记忆」。
//
// 跟别处的分别：文章 app 是「刷」（一群陌生作者写一堆）；卡池番外挂在卡上要券；小剧场是一拍一拍演。
// 这里是【她点的、角色自己写的、她收着的】。
//
// 存档：x_biece（大仓库，saveJSON 自己进 IDB）；没写完的草稿 x_bieceDraft（失焦/离开时存，不在每个字上存）。
// 模型调用在 app.js（props.gen），这里只管料、页面和存档。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_biece", DRAFT = "x_bieceDraft";
  const PROMPT_MAX = 20000;   // 梗本身要能放几千字的设定（她 2026-12-05）
  const LEN_MIN = 300, LEN_MAX = 20000;
  const clampLen = n => Math.max(LEN_MIN, Math.min(LEN_MAX, Math.round(Number(n) || 4000)));
  const LENS = [{ k: 2000, zh: "两千字上下" }, { k: 4000, zh: "四千字上下" }, { k: 8000, zh: "八千字上下" }];
  const POVS = [{ k: "char", zh: "TA 的第一人称" }, { k: "me", zh: "你的第一人称" }, { k: "third", zh: "第三人称" }];
  const S = v => String(v == null ? "" : v).trim();
  const uid = () => "bc_" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const tx = v => (typeof transShow === "function" ? transShow(v) : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const load = () => { const v = typeof loadJSON === "function" ? loadJSON(KEY, []) : []; return Array.isArray(v) ? v : []; };
  const save = list => { try { saveJSON(KEY, list); } catch (e) {} try { window.dispatchEvent(new CustomEvent("biece-changed")); } catch (e) {} };
  const patchOne = (id, fn) => save(load().map(x => x.id === id ? Object.assign({}, x, fn(x) || {}) : x));
  const dayOf = ts => { const d = new Date(ts || 0); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); };

  // ── 给执笔的那位的任务说明（人设、心情、反八股由 runProbe 那边整份带上；这里只说这一次写什么）──
  function instruction(st, ctx) {
    const me = ctx.userName || "她", w = ctx.writerName || "你";
    const cast = (ctx.cast || []).map(c => "· " + c.name + (c.brief ? "：" + c.brief : "")).join("\n");
    const pov = st.pov === "me" ? "用" + me + "的第一人称（「我」是" + me + "）" : st.pov === "third" ? "用第三人称" : "用你自己的第一人称（「我」是" + w + "）";
    return [
      "【这是一篇番外】你亲手给" + me + "写一篇番外：不是你们真发生过的事，是另一种可能里的你们。由你执笔，文字是你的手笔、你的偏好。",
      "【她给的梗和设定（照这个写，设定里写明的规则一律守住）】\n" + S(st.prompt || "没有指定，你自己挑一个你想写给她看的。"),
      st.setting ? "【世界／背景】" + S(st.setting) : "",
      "【出场的人】" + (st.withMe ? me + "（就是她本人）、" : "") + w + (cast ? "\n" + cast : ""),
      "【写法】" + pov + "叙述；一篇写完、有头有尾，不要写成连载开头；约 " + st.len + " 字，宁可写足也别草草收尾。分段写，段与段之间空一行。",
      "【交出来的东西】title：这篇的题目（自己起）；body：正文全文；gist：一句话说这篇写了什么（不超过 60 字，给以后的你自己看）。"
    ].filter(Boolean).join("\n\n");
  }
  const SCHEMA = "{\"title\":\"题目\",\"body\":\"正文全文，段与段之间空一行\",\"gist\":\"一句话写了什么\"}";

  // 写一篇：先落一张「正在写」的稿子，写完回填。离开页面也照样写完存下（不挂在组件上）
  async function write(st, gen, onDone) {
    const id = st.id || uid();
    const base = Object.assign({}, st, { id, ts: st.ts || Date.now(), status: "writing", err: "" });
    const list = load(); save(list.some(x => x.id === id) ? list.map(x => x.id === id ? base : x) : [base].concat(list));
    try {
      const d = await gen(base, instruction);
      const body = S(d && d.body);
      if (!body) throw new Error("这次没写出东西来，再试一次");
      patchOne(id, () => ({ status: "done", title: S(d.title).slice(0, 40) || "无题", body, gist: S(d.gist).slice(0, 80), doneTs: Date.now() }));
      if (onDone) onDone(Object.assign({}, base, load().find(x => x.id === id) || {}));
      return true;
    } catch (e) {
      patchOne(id, () => ({ status: "fail", err: String((e && e.message) || e).slice(0, 120) }));
      return false;
    }
  }

  function Biece(props) {
    const t = useTheme();
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("biece-changed", on); return () => window.removeEventListener("biece-changed", on); }, []);
    const [view, setView] = useState("shelf");   // shelf | new | read
    const [openId, setOpenId] = useState("");
    const [who, setWho] = useState("");          // 架子上只看谁执笔的
    const list = load();
    const charOf = id => chars.find(c => c.id === id);
    const back = () => { if (view !== "shelf") { setView("shelf"); setOpenId(""); } else props.onBack && props.onBack(); };
    const page = (title, body, right) => h("div", { "data-wk": "biecepage", "data-part": view, className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: title, onBack: back, right }), h("div", { className: "flex-1 overflow-y-auto px-5 pb-12" }, body));
    if (view === "new") return page("写一篇", h(Compose, { t, chars, props, onDone: id => { setOpenId(id); setView("read"); } }));
    if (view === "read") { const st = list.find(x => x.id === openId); if (st) return page(st.title || "正在写", h(Reader, { t, st, writer: charOf(st.writerId), props, onGone: () => setView("shelf") })); }
    const shown = list.filter(x => !who || x.writerId === who);
    const writers = chars.filter(c => list.some(x => x.writerId === c.id));
    return page("别册", h(React.Fragment, null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, lineHeight: 1.7, marginTop: 6 } }, "正文之外的另一种你们。给一个梗，让 TA 亲手写一篇。"),
      // 谁写的：一排头像，点了只看 TA 的；再点一下回到全部
      writers.length > 1 ? h("div", { className: "flex overflow-x-auto", style: { gap: 12, marginTop: 14, paddingBottom: 2 } },
        writers.map(c => h("button", { key: c.id, "data-wk": "biecewho", "data-on": who === c.id ? "1" : "0", onClick: () => setWho(w => w === c.id ? "" : c.id), className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 52, opacity: !who || who === c.id ? 1 : .4 } },
          h(Avatar, { character: c, size: 40, radius: 999 }),
          h("span", { style: { marginTop: 4, maxWidth: 52, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(10.5), color: who === c.id ? t.ink : t.sub } }, c.name)))) : null,
      // 新写一篇：一张空稿纸
      h("button", { "data-wk": "biecenew", onClick: () => setView("new"), className: "w-full active:opacity-70", style: { marginTop: 16, padding: "18px 16px", borderRadius: 4, border: "1.5px dashed " + t.line, background: "transparent", textAlign: "left", display: "flex", alignItems: "center", gap: 12 } },
        h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(26), color: t.sub, lineHeight: 1 } }, "＋"),
        h("span", null, h("span", { style: { display: "block", fontFamily: F_DISPLAY, fontSize: fs(16), color: t.ink } }, "写一篇新的"),
          h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 3 } }, "梗多长都行，几千字的设定也能放"))),
      !shown.length ? h("div", { style: { padding: "40px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog } }, "还没有番外。") : null,
      // 一篇一张稿纸：左边一道彩色装订，右上一枚执笔人的小印，题目、一句写了什么、日子
      shown.map((st, i) => { const c = charOf(st.writerId); const tone = TONES[i % TONES.length];
        return h("button", { key: st.id, "data-wk": "biecesheet", "data-status": st.status || "done", onClick: () => { setOpenId(st.id); setView("read"); }, className: "w-full active:opacity-80",
          style: { position: "relative", display: "block", marginTop: 16, padding: "16px 16px 14px 22px", textAlign: "left", borderRadius: 3, background: "#fffdf8", transform: "rotate(" + (i % 2 ? .5 : -.5) + "deg)",
            boxShadow: "0 1px 0 #efe7da, 0 2px 0 #fbf6ee, 0 3px 0 #ece3d4, 0 10px 18px -12px rgba(70,50,30,.45)",
            backgroundImage: "repeating-linear-gradient(180deg, transparent 0 25px, rgba(170,150,120,.13) 25px 26px)" } },
          h("span", { "aria-hidden": "true", style: { position: "absolute", left: 0, top: 0, bottom: 0, width: 7, background: tone, borderRadius: "3px 0 0 3px" } }),
          c ? h("span", { style: { position: "absolute", right: 12, top: 12, borderRadius: 999, padding: 2, border: "1px solid " + tone } }, h(Avatar, { character: c, size: 26, radius: 999 })) : null,
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), color: "#3b3129", lineHeight: 1.45, paddingRight: 40, wordBreak: "break-all" } },
            st.status === "writing" ? "（" + (c ? c.name : "TA") + " 正在写…）" : st.status === "fail" ? "（没写成）" : tx(st.title || "无题")),
          st.gist ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: "#6d5f52", lineHeight: 1.7, marginTop: 6 } }, tx(st.gist)) : null,
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: "#a3958a", marginTop: 8 } }, (c ? c.name + " 写 · " : "") + dayOf(st.ts) + (st.memId ? " · 记着" : ""))); })
    ));
  }
  const TONES = ["#c98b8b", "#8fa98d", "#c9a66b", "#8e9fc0", "#b493b8", "#7fa9a8"];

  // ── 写一篇：执笔的人、谁出场、梗、背景、视角、长短、进不进记忆 ──
  function Compose({ t, chars, props, onDone }) {
    const d0 = (typeof loadJSON === "function" ? loadJSON(DRAFT, null) : null) || {};
    const [f, setF] = useState(() => Object.assign({ writerId: (chars[0] || {}).id || "", castIds: [], withMe: true, prompt: "", setting: "", pov: "char", len: 4000, remember: false }, d0));
    const [busy, setBusy] = useState(false);
    const fRef = useRef(f); fRef.current = f;
    // 草稿：不在每个字上存（typing-hot-path），离开这页和失焦时存一次
    const keep = () => { try { saveJSON(DRAFT, fRef.current); } catch (e) {} };
    useEffect(() => keep, []);
    const set = p => setF(o => Object.assign({}, o, p));
    const label = (zh, sub) => h("div", { style: { marginTop: 22 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, zh),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, sub) : null);
    const face = (c, on, onClick, wkp) => h("button", Object.assign({ key: c.id, onClick, className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 56 } }, wkp),
      h("span", { style: { borderRadius: 999, padding: 2, border: "2px solid " + (on ? t.ink : "transparent"), opacity: on ? 1 : .55 } }, h(Avatar, { character: c, size: 40, radius: 999 })),
      h("span", { style: { marginTop: 4, maxWidth: 56, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(11), color: on ? t.ink : t.fog } }, c.name));
    const pick = (opts, cur, onPick, wk) => h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 8 } },
      opts.map(o => h("button", { key: o.k, "data-wk": wk, "data-on": cur === o.k ? "1" : "0", onClick: () => onPick(o.k), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: cur === o.k ? t.ink : t.sub } },
        h("span", { style: { width: 14, height: 14, borderRadius: 999, border: "1.5px solid " + (cur === o.k ? t.ink : t.line), background: cur === o.k ? "radial-gradient(" + t.ink + " 45%, transparent 50%)" : "transparent" } }), o.zh)));
    const writer = chars.find(c => c.id === f.writerId);
    const field = { width: "100%", border: 0, borderBottom: "1px solid " + t.line, background: "transparent", color: t.ink, fontFamily: F_BODY, fontSize: fs(14), padding: "8px 0", outline: "none", borderRadius: 0 };
    const go = async () => {
      if (!writer || busy) return; setBusy(true); keep();
      const st = { id: uid(), ts: Date.now(), writerId: writer.id, castIds: f.castIds.filter(id => id !== writer.id), withMe: !!f.withMe, prompt: S(f.prompt).slice(0, PROMPT_MAX), setting: S(f.setting).slice(0, 600), pov: f.pov, len: clampLen(f.len), remember: !!f.remember };
      onDone(st.id);   // 先翻到那一页看着它写
      const ok = await write(st, props.gen, done => { if (done.remember && props.onRemember) props.onRemember(done); });
      if (ok) { try { saveJSON(DRAFT, null); } catch (e) {} }
      else if (props.toast) props.toast("没写成，稿子里点「重写」再试");
    };
    if (!chars.length) return h("div", { style: { padding: 40, textAlign: "center", fontFamily: F_BODY, color: t.fog } }, "先去建一个角色");
    return h("div", { "data-wk": "biececompose" },
      label("谁来写", "这篇由 TA 执笔，用 TA 的口气和偏好写"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.map(c => face(c, f.writerId === c.id, () => set({ writerId: c.id }), { "data-wk": "biecewriter" }))),
      label("还有谁出场", "可以不选；点头像加进来"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.filter(c => c.id !== f.writerId).map(c => face(c, f.castIds.indexOf(c.id) >= 0, () => set({ castIds: f.castIds.indexOf(c.id) >= 0 ? f.castIds.filter(x => x !== c.id) : f.castIds.concat([c.id]) }), { "data-wk": "biececast" }))),
      h("div", { "data-wk": "biecewithme", className: "flex items-center justify-between", style: { marginTop: 12, minHeight: 40 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "你也在故事里"), h(Toggle, { on: f.withMe, onChange: v => set({ withMe: !!v }) })),
      label("梗", "想看什么就写什么，设定、人物关系、规则写多长都行；空着就让 TA 自己挑"),
      h("textarea", { "data-wk": "biecepromptbox", value: f.prompt, rows: 5, onBlur: keep, placeholder: "比如：如果我们是……",
        onChange: e => { set({ prompt: e.target.value.slice(0, PROMPT_MAX) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 420); },
        style: Object.assign({}, field, { marginTop: 8, padding: "10px 12px", border: "1px solid " + t.line, borderRadius: 12, lineHeight: 1.7, resize: "none", minHeight: 120 }) }),
      h("div", { style: { textAlign: "right", fontFamily: F_BODY, fontSize: fs(10.5), color: t.fog, marginTop: 4 } }, f.prompt.length + " / " + PROMPT_MAX),
      label("世界／背景", "可空：古风、校园、末世、换了身份……"),
      h("input", { "data-wk": "biecesetting", value: f.setting, onChange: e => set({ setting: e.target.value.slice(0, 600) }), onBlur: keep, placeholder: "不写就照梗里的来", style: field }),
      label("谁来讲"), pick(POVS.map(o => Object.assign({}, o, { zh: o.k === "char" ? (writer ? writer.name : "TA") + " 的第一人称" : o.zh })), f.pov, k => set({ pov: k }), "biecepov"),
      label("写多长", "点一个，或者自己填字数（" + LEN_MIN + "～" + LEN_MAX + "）"), pick(LENS, f.len, k => set({ len: k }), "biecelen"),
      // 自己填（她 2026-12-05「字数能不能自由一点自己填」）：打字时只记数字，失焦再夹进范围
      h("div", { className: "flex items-center", style: { gap: 8, marginTop: 6 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub } }, "约"),
        h("input", { "data-wk": "biecelennum", type: "text", inputMode: "numeric", value: String(f.len || ""), onChange: e => set({ len: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0 }),
          onBlur: () => { set({ len: clampLen(fRef.current.len) }); keep(); }, style: Object.assign({}, field, { width: 90, textAlign: "center" }) }),
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub } }, "字")),
      h("div", { "data-wk": "bieceremember", className: "flex items-center justify-between", style: { marginTop: 22, minHeight: 44 } },
        h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "写完记进 TA 的记忆"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, "记成「给你写过这样一篇番外」，不会当成真发生过的事。读完也能再开再关")),
        h(Toggle, { on: f.remember, onChange: v => set({ remember: !!v }) })),
      h("button", { "data-wk": "biecego", onClick: go, disabled: busy || !writer, className: "w-full active:opacity-70 disabled:opacity-40",
        style: { marginTop: 26, minHeight: 46, borderRadius: 999, background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: fs(15) } }, busy ? "交给 TA 了…" : "让 " + (writer ? writer.name : "TA") + " 写"),
      h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 8 } }, "花一次调用。写长一点要等一会儿，离开这页也会写完。"));
  }

  // ── 读一篇 ──
  function Reader({ t, st, writer, props, onGone }) {
    const [sure, setSure] = useState(false);
    const nm = writer ? writer.name : "TA";
    const redo = () => write(Object.assign({}, st, { title: "", body: "", gist: "" }), props.gen, done => { if (done.memId && props.onRemember) props.onRemember(done); });
    if (st.status === "writing") return h("div", { "data-wk": "biecereader", style: { padding: "60px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: t.fog, lineHeight: 2 } }, nm + " 正在写。", h("br"), "可以先去别处，写完会在架子上。");
    const paras = String(st.body || "").split(/\n\s*\n|\n/).map(S).filter(Boolean);
    const link = (label, onClick, wkp, col) => h("button", Object.assign({ onClick, className: "active:opacity-50", style: { minHeight: 36, fontFamily: F_BODY, fontSize: fs(13), color: col || t.ink, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: t.line } }, wkp), label);
    return h("div", { "data-wk": "biecereader" },
      st.status === "fail" ? h("div", { style: { marginTop: 18, fontFamily: F_BODY, fontSize: fs(12.5), color: "#b0503f", lineHeight: 1.7 } }, "没写成：" + (st.err || "") ) : null,
      st.body ? h("div", { style: { marginTop: 16, padding: "24px 20px 28px", borderRadius: 4, background: "#fffdf8", boxShadow: "0 10px 22px -14px rgba(70,50,30,.45)" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(21), color: "#3b3129", lineHeight: 1.4, textAlign: "center" } }, tx(st.title || "无题")),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "#a3958a", textAlign: "center", marginTop: 6 } }, nm + " 写 · " + dayOf(st.ts)),
        h("div", { "aria-hidden": "true", style: { width: 28, height: 1, background: "#d9cdbd", margin: "16px auto 18px" } }),
        paras.map((p, i) => h("p", { key: i, style: { fontFamily: F_BODY, fontSize: fs(15), color: "#3f352d", lineHeight: 2, textIndent: "2em", margin: "0 0 .9em", wordBreak: "break-word" } }, tx(p)))) : null,
      st.prompt ? h("details", { style: { marginTop: 18 } }, h("summary", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, "当时给的梗"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.8, whiteSpace: "pre-wrap", marginTop: 6 } }, st.prompt)) : null,
      st.body ? h("div", { "data-wk": "biecemem", "data-on": st.memId ? "1" : "0", className: "flex items-center justify-between", style: { marginTop: 18, minHeight: 44 } },
        h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "记进 " + nm + " 的记忆"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2 } }, st.memId ? "TA 记得给你写过这篇" : "现在 TA 不记得这篇")),
        h(Toggle, { on: !!st.memId, onChange: v => { if (v) props.onRemember && props.onRemember(st); else props.onForget && props.onForget(st); } })) : null,
      h("div", { className: "flex flex-wrap", style: { gap: 18, marginTop: 10 } },
        link("重写", redo, { "data-wk": "biecereroll" }),
        link(sure ? "真的删掉" : "删掉", () => { if (!sure) { setSure(true); return; } if (st.memId && props.onForget) props.onForget(st); save(load().filter(x => x.id !== st.id)); onGone(); }, { "data-wk": "biecedel" }, sure ? "#b0503f" : t.fog)));
  }

  window.BieceKit = { clampLen, KEY, load, save, patchOne, instruction, write, SCHEMA, PROMPT_MAX };
  window.BieceApp = Biece;
})();
