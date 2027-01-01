// 造物集·美化（她 2027-01-01「造物集能不能多一页单独做美化，跟造物集一样，只是从做 html 改成做任意一页的美化」→「做吧，也是可以跟秋秋做或者跟角色做」）
//   挑一页（或整个 App）、挑跟谁做（秋秋／某个角色），边聊边改一段 CSS；写的时候照那一页真有的挂点写。
//   「去那一页看看」走主题工作台原有的预览台（真页面上预览，屏幕上浮回程条），「用上」写进全 App 的页面 CSS（主题工作台那一格），
//   每一件用注释圈起来，再改、撤掉只动自己那一截，别的 CSS 一个字不碰。作品存在 x_mkStyles。
(function () {
  const g = typeof window !== "undefined" ? window : globalThis;
  const h = React.createElement, { useState, useRef, useEffect } = React;
  const S = x => String(x == null ? "" : x);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const KEY = "x_mkStyles";
  const listAll = () => (loadJSON(KEY, []) || []).filter(x => x && x.id);
  const saveAll = l => saveJSON(KEY, l.slice(0, 60));
  const one = id => listAll().find(x => x.id === id) || null;
  const patch = (id, fn) => { const l = listAll().map(x => x.id === id ? Object.assign({}, x, fn(x)) : x); saveAll(l); return l.find(x => x.id === id); };
  const TS = () => g.ThemeStudio || null;
  // 能挑的：每一页各写各的（主题工作台「页面 CSS」那一页一格，她 2027-01-01「要每个 app 单独写包括线上线下」），
  //   外加某个人的聊天窗、某个人的线下——这两格存在那个人自己的聊天设置／线下设置里，跟聊天设置里「TA 的聊天长相」是同一格
  const pagesList = () => [{ zh: "某个人的聊天窗", kind: "chat", page: "thread" }, { zh: "某个人的线下", kind: "offline", page: "offline" }]
    .concat(((TS() && TS().PAGES) || []).map(x => ({ zh: x[0] === "all" ? "整个 App（所有页都用）" : S(x[1]), kind: x[0] === "all" ? "all" : "page", page: S(x[0]) })));
  const kindOf = w => w.kind || (w.page === "all" ? "all" : "page");
  // 这一件该写进哪一格：读出那一格现在的 CSS、写回去
  const slotGet = w => { const k = kindOf(w);
    if (k === "chat" || k === "offline") return S(((loadJSON(k === "chat" ? "x_chatSettings" : "x_offlineSettings", {}) || {})[w.charId] || {}).customCSS);
    const t = TS() && TS().load ? TS().load() : {}; return k === "all" ? S(t.globalCSS) : S((t.pageCSS || {})[w.page]); };
  const slotSet = (w, css, props) => { const k = kindOf(w);
    if (k === "chat") { if (!props.onPatchChatSetting) throw new Error("这一页没接聊天窗写入口"); props.onPatchChatSetting(w.charId, { customCSS: css }); return; }
    if (k === "offline") { if (!props.onPatchOfflineSetting) throw new Error("这一页没接线下写入口"); props.onPatchOfflineSetting(w.charId, { customCSS: css }); return; }
    const t = TS().load(); if (k === "all") TS().commit(Object.assign({}, t, { globalCSS: css }));
    else { const pc = Object.assign({}, t.pageCSS || {}); if (css.trim()) pc[w.page] = css; else delete pc[w.page]; TS().commit(Object.assign({}, t, { pageCSS: pc })); } };
  const mark = id => ["/* 美化·" + id + " 开始 */", "/* 美化·" + id + " 结束 */"];
  const strip = (css, id) => { const [a, b] = mark(id), s = S(css), i = s.indexOf(a), j = s.indexOf(b); return i >= 0 && j > i ? (s.slice(0, i).replace(/\n+$/, "") + "\n" + s.slice(j + b.length).replace(/^\n+/, "")).trim() : s; };
  const withBlock = (css, w) => { const base = strip(css, w.id), [a, b] = mark(w.id); return S(w.css).trim() ? (base ? base + "\n\n" : "") + a + "\n/* " + S(w.name) + " · " + S(w.zh) + " */\n" + S(w.css).trim() + "\n" + b : base; };
  const used = w => { try { return slotGet(w).indexOf(mark(w.id)[0]) >= 0; } catch (e) { return false; } };

  function Studio({ c, props, onBack, openId }) {
    const Bits = g.MakerBits || {}, css = Bits.css, Top = Bits.Top;
    const [v, setV] = useState(() => openId && one(openId) ? { p: "desk", id: openId } : { p: "list" });
    const [, bump] = useState(0);
    if (v.p === "new") return h(NewPage, { c, props, onBack: () => setV({ p: "list" }), onMade: id => setV({ p: "desk", id }) });
    if (v.p === "desk" && one(v.id)) return h(Desk, { key: v.id, c, props, id: v.id, onBack: () => setV({ p: "list" }) });
    const l = listAll().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const who = w => w.partner === "qiu" ? "秋秋" : ((props.allChars || []).find(x => x.id === w.partner) || {}).name || "TA";
    return h("div", { "data-wk": "mkstylepage", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      Top ? h(Top, { c, zh: "美化", onBack }) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "16px 16px 40px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: c.sub, lineHeight: 1.7, marginBottom: 12 } }, "挑一页、挑跟秋秋还是跟哪个角色一起，说想要什么样子，TA 照那一页的挂点写 CSS。能先去那一页看看，满意了点「用上」：每一页写进那一页自己的 CSS，某个人的聊天窗、线下写进那个人自己那一格；再改、撤掉只动这一件自己那一截。"),
        h("button", { "data-wk": "makerbtn", "data-part": "stylenew", onClick: () => setV({ p: "new" }), className: "active:opacity-70", style: Object.assign({}, css ? css.btn(c, true) : {}, { width: "100%", minHeight: 52 }) }, "美化一页"),
        l.length ? h("div", { style: { marginTop: 18 } }, l.map(w => h("div", { key: w.id, "data-wk": "mkstylerow", "data-used": used(w) ? "1" : "0", className: "flex items-center", style: { gap: 10, background: c.card, borderLeft: "4px solid " + c.dye, padding: "0 12px", marginBottom: 8 } },
          h("button", { onClick: () => setV({ p: "desk", id: w.id }), style: { flex: 1, minWidth: 0, minHeight: 60, border: "none", background: "transparent", textAlign: "left", color: c.ink, padding: 0, fontFamily: F_BODY } },
            h("div", { style: { fontSize: fs(14.5) } }, S(w.name) || S(w.zh)),
            h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 3 } }, S(w.zh) + " · 跟" + who(w) + (used(w) ? " · 用着" : ""))),
          h("button", { "data-wk": "makerbtn", "data-part": "styledrop", onClick: () => requestAppConfirm("删掉这一件？", used(w) ? "它正用着，删掉会一起撤下来。" : "聊过的和写的 CSS 会一起删。", () => { if (used(w)) { try { slotSet(w, strip(slotGet(w), w.id), props); } catch (e) {} } saveAll(listAll().filter(x => x.id !== w.id)); bump(n => n + 1); }, "删掉"), style: { minHeight: 44, padding: "0 6px", border: "none", background: "transparent", color: c.sub, fontFamily: F_BODY, fontSize: fs(12.5) } }, "删")))) : null));
  }

  function NewPage({ c, props, onBack, onMade }) {
    const Bits = g.MakerBits || {}, css = Bits.css, Top = Bits.Top;
    const [page, setPage] = useState(null), [partner, setPartner] = useState("qiu"), [whose, setWhose] = useState("");
    const chip = (on, zh, fn, part, key) => h("button", { key: key || zh, "data-wk": "makerbtn", "data-part": part, "data-on": on ? "1" : "0", onClick: fn, className: "active:opacity-70", style: { minHeight: 40, padding: "0 12px", margin: "0 8px 8px 0", border: "1px solid " + (on ? c.dye : c.line), background: on ? c.dye : c.card, color: on ? c.onDye : c.ink, fontFamily: F_BODY, fontSize: fs(13) } }, zh);
    const chars = (props.allChars || []).filter(x => x && !x.npc).slice(0, 40);
    const perChar = page && (page.kind === "chat" || page.kind === "offline"), whoC = chars.find(x => x.id === whose);
    const go = () => { if (!page) { if (props.toast) props.toast("先挑一页"); return; } if (perChar && !whoC) { if (props.toast) props.toast("先挑是谁的"); return; }
      const zh = perChar ? (whoC.remark || whoC.name) + (page.kind === "chat" ? "的聊天窗" : "的线下") : page.zh;
      const w = { id: "st" + Date.now().toString(36), name: "", kind: page.kind, page: page.page, charId: perChar ? whoC.id : "", zh, partner, rows: [], css: "", ts: Date.now() };
      saveAll([w].concat(listAll())); onMade(w.id); };
    return h("div", { "data-wk": "mkstylenew", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      Top ? h(Top, { c, zh: "美化哪一页", onBack }) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "16px 16px 30px" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), margin: "0 0 10px" } }, "哪一页"),
        h("div", { style: { display: "flex", flexWrap: "wrap", maxHeight: 260, overflowY: "auto" } }, pagesList().map((p, i) => chip(page && page.zh === p.zh, p.zh, () => setPage(p), "stylepagepick", p.zh + i))),
        perChar ? h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), margin: "18px 0 10px" } }, "是谁的") : null,
        perChar ? h("div", { style: { display: "flex", flexWrap: "wrap" } }, chars.map(x => chip(whose === x.id, x.remark || x.name, () => setWhose(x.id), "stylewhose", "w" + x.id))) : null,
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), margin: "18px 0 10px" } }, "跟谁一起做"),
        h("div", { style: { display: "flex", flexWrap: "wrap" } }, [chip(partner === "qiu", "秋秋", () => setPartner("qiu"), "stylemate", "qiu")].concat(chars.map(x => chip(partner === x.id, x.remark || x.name, () => setPartner(x.id), "stylemate", x.id)))),
        h("button", { "data-wk": "makerbtn", "data-part": "stylego", onClick: go, className: "active:opacity-70", style: Object.assign({}, css ? css.btn(c, true) : {}, { width: "100%", minHeight: 52, marginTop: 18 }) }, "开始")));
  }

  function Desk({ c, props, id, onBack }) {
    const Bits = g.MakerBits || {}, css = Bits.css, Top = Bits.Top;
    const [w, setW] = useState(() => one(id)), [txt, setTxt] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [showCss, setShowCss] = useState(false), [pics, setPics] = useState([]);
    const box = useRef(null), picIn = useRef(null);
    useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [w.rows.length, busy]);
    const ta = w.partner === "qiu" ? null : (props.allChars || []).find(x => x.id === w.partner), who = ta ? (ta.remark || ta.name) : "秋秋";
    const put = fn => setW(patch(id, fn));
    const send = async () => { const t = txt.trim(); if ((!t && !pics.length) || busy) return;
      const rows = w.rows.concat([{ role: "user", content: t || "（发了图，照这个感觉来）" }]); put(() => ({ rows, ts: Date.now() })); setTxt(""); setBusy(true); setErr("");
      try {
        const r = await props.onStyle({ partner: w.partner, page: kindOf(w) === "all" ? "all" : w.page, zh: w.zh, rows, css: w.css, images: pics });
        setPics([]);
        put(x => ({ rows: x.rows.concat((r.say || []).map(s => ({ role: "assistant", content: S(s) }))).concat(S(r.css).trim() && S(r.css).trim() !== S(x.css).trim() ? [{ role: "note", content: "改了一版 CSS" }] : []),
          css: S(r.css).trim() || x.css, name: x.name || S(r.name).slice(0, 16), ts: Date.now() }));
      } catch (e) { setErr(S(e && e.message || e).slice(0, 120)); }
      setBusy(false); };
    const addPics = async e => { const l = [...(e.target.files || [])].slice(0, 2); e.target.value = ""; const got = []; for (const f of l) { try { got.push(typeof resizeImageFile === "function" ? await resizeImageFile(f, 900, 0.85) : await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f); })); } catch (er) {} } setPics(p => p.concat(got).slice(0, 2)); };
    // 试穿：页面那几格走主题工作台的预览（不落盘）；某个人的聊天窗／线下没有草稿层，先用上、回来不满意点「撤下来」
    const themeWith = cur => { const t = TS().current ? TS().current() : TS().load(), k = kindOf(cur);
      if (k === "all") return Object.assign({}, t, { globalCSS: withBlock(t.globalCSS, cur) });
      return Object.assign({}, t, { pageCSS: Object.assign({}, t.pageCSS || {}, { [cur.page]: withBlock((t.pageCSS || {})[cur.page], cur) }) }); };
    const perChar = kindOf(w) === "chat" || kindOf(w) === "offline";
    const peek = () => { if (!TS() || !S(w.css).trim()) return;
      if (perChar) { apply(); if (props.toast) props.toast("先用上了：去" + w.zh + "看看，不满意回来点「撤下来」"); return; }
      TS().preview(themeWith(w), 10 * 60000);
      const page = kindOf(w) === "all" ? "home" : w.page;
      if (g.__themePeekOpen) g.__themePeekOpen({ page, zh: w.zh, back: "maker", styleId: w.id });
      const why = g.__goScreen ? g.__goScreen(page) : "没去成"; if (why && props.toast) props.toast(why); };
    const apply = () => { if (!TS() || !S(w.css).trim()) return; try { slotSet(w, withBlock(slotGet(w), w), props); } catch (e) { setErr(S(e && e.message || e)); return; } put(() => ({ usedTs: Date.now() })); if (props.toast) props.toast("用上了：" + w.zh); };
    const unuse = () => { if (!TS()) return; try { slotSet(w, strip(slotGet(w), w.id), props); } catch (e) { setErr(S(e && e.message || e)); return; } put(() => ({ usedTs: 0 })); if (props.toast) props.toast("撤下来了"); };
    const copy = async () => { try { await navigator.clipboard.writeText(S(w.css)); if (props.toast) props.toast("CSS 复制好了"); } catch (e) { setShowCss(true); } };
    const isUsed = used(w), me = props.me || {};
    const bub = (r, i) => r.role === "note" ? h("div", { key: i, "data-wk": "mkstylenote", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: c.sub, padding: "12px 0 2px" } }, S(r.content))
      : h("div", { key: i, "data-wk": "mkstylebub", "data-who": r.role === "user" ? "me" : "ta", style: { display: "flex", justifyContent: r.role === "user" ? "flex-end" : "flex-start", marginTop: 8 } },
        h("div", { style: { maxWidth: "76%", padding: "9px 13px", fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: r.role === "user" ? c.dye : c.card, color: r.role === "user" ? c.onDye : c.ink } }, S(r.content)));
    const small = (zh, fn, part, on) => h("button", { "data-wk": "makerbtn", "data-part": part, onClick: fn, disabled: on === false, className: "active:opacity-70 disabled:opacity-40", style: Object.assign({}, css ? css.btn(c, part === "styleapply") : {}, { flex: 1, minWidth: 0, minHeight: 44, padding: "0 6px", fontSize: fs(13) }) }, zh);
    return h("div", { "data-wk": "mkstyledesk", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } },
      Top ? h(Top, { c, zh: S(w.name) || w.zh, onBack }) : null,
      h("div", { style: { flexShrink: 0, padding: "10px 14px", background: c.card, borderBottom: "1px solid " + c.line } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub } }, w.zh + " · 跟" + who + " · " + (S(w.css).trim() ? (isUsed ? "用着" : "写好了，还没用上") : "还没写")),
        h("div", { style: { display: "flex", gap: 8, marginTop: 8 } },
          small("去那一页看看", peek, "stylepeek", !!S(w.css).trim()),
          isUsed ? small("撤下来", unuse, "styleunuse") : small("用上", apply, "styleapply", !!S(w.css).trim()),
          small(showCss ? "收起 CSS" : "看 CSS", () => setShowCss(x => !x), "stylecss"),
          small("复制", copy, "stylecopy", !!S(w.css).trim())),
        showCss ? h("textarea", { "data-wk": "input", "aria-label": "CSS", value: S(w.css), onChange: e => put(() => ({ css: e.target.value })), rows: 8, spellCheck: false, style: Object.assign({}, css ? css.field(c) : {}, { marginTop: 8, fontFamily: "ui-monospace,monospace", fontSize: fs(12) }) }) : null),
      h("div", { ref: box, className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "6px 14px 14px" } },
        w.rows.length ? w.rows.map(bub) : h("div", { style: { textAlign: "center", padding: "30px 16px", fontFamily: F_BODY, fontSize: fs(13), color: c.sub, lineHeight: 1.7 } }, "跟" + who + "说说「" + w.zh + "」想改成什么样：颜色、字、圆角、背景、像什么东西都行，也能发张参考图。"),
        busy ? h("div", { style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub } }, who + "在写…") : null,
        err ? h("div", { "data-wk": "makerfail", style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6 } }, "没写成：" + err) : null),
      pics.length ? h("div", { style: { flexShrink: 0, padding: "6px 14px 0", fontFamily: F_BODY, fontSize: fs(12), color: c.sub, background: c.card } }, "带着 " + pics.length + " 张图 · ", h("button", { onClick: () => setPics([]), style: { border: "none", background: "transparent", color: c.sub, textDecoration: "underline" } }, "不带了")) : null,
      h("div", { "data-wk": "mkstylebar", style: { flexShrink: 0, display: "flex", gap: 8, alignItems: "flex-end", borderTop: "1px solid " + c.line, padding: "9px 12px", paddingBottom: "calc(8px + " + (typeof COMPOSER_PAD_BOTTOM !== "undefined" ? COMPOSER_PAD_BOTTOM : "0px") + ")", background: c.card } },
        h("button", { "data-wk": "makerbtn", "data-part": "stylepic", "aria-label": "发参考图", onClick: () => picIn.current && picIn.current.click(), style: { width: 42, height: 42, flexShrink: 0, border: "1px solid " + c.line, background: c.bg, color: c.ink, fontSize: fs(18) } }, "+"),
        h("input", { ref: picIn, type: "file", accept: "image/*", multiple: true, style: { display: "none" }, onChange: addPics }),
        h("textarea", { "data-wk": "input", "aria-label": "说点什么", value: txt, rows: 1, onChange: e => setTxt(e.target.value), placeholder: "想改成什么样", style: Object.assign({}, css ? css.field(c) : {}, { flex: 1, minWidth: 0, minHeight: 42, resize: "none" }) }),
        h("button", { "data-wk": "makerbtn", "data-part": "stylesend", onClick: send, disabled: busy || (!txt.trim() && !pics.length), className: "active:opacity-70 disabled:opacity-30", style: Object.assign({}, css ? css.btn(c, true) : {}, { minHeight: 42, padding: "0 14px" }) }, "发")));
  }

  g.MakerStyle = { Studio, strip, withBlock, mark, pagesList, kindOf };
})();
