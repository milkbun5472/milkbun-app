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
  const say = m => { if (g.__toast) g.__toast(m); };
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

  const hueOf = t => { let n = 0; for (const ch of S(t)) n = (n * 31 + ch.charCodeAt(0)) % 360; return n; };
  const whoOf = (w, props) => w.partner === "qiu" ? { id: "qiu", name: "秋秋" } : (props.allChars || []).find(x => x.id === w.partner) || null;
  const zhOf = (w, props) => w.partner === "qiu" ? "秋秋" : ((whoOf(w, props) || {}).remark || (whoOf(w, props) || {}).name || "TA");

  // 挑哪一页：跟造物集挑人一样，盖一整页
  function PagePick({ c, props, init, onDone, onBack }) {
    const Bits = g.MakerBits || {}, css = Bits.css, Top = Bits.Top;
    const [pg, setPg] = useState(init ? init.pg : null), [whose, setWhose] = useState(init ? init.charId : ""), [q, setQ] = useState("");
    const chars = (props.allChars || []).filter(x => x && !x.npc);
    const per = pg && (pg.kind === "chat" || pg.kind === "offline");
    const l = pagesList().filter(x => !q || x.zh.indexOf(q) >= 0);
    const row = (on, zh, fn, part, key) => h("button", { key, "data-wk": "makerbtn", "data-part": part, "data-on": on ? "1" : "0", onClick: fn, className: "active:opacity-70", style: { minHeight: 40, padding: "0 12px", margin: "0 8px 8px 0", border: "1.5px solid " + (on ? c.dye : c.line), borderRadius: 4, background: on ? c.dye : c.card, color: on ? c.onDye : c.ink, fontFamily: F_BODY, fontSize: fs(13) } }, zh);
    const ok = pg && (!per || whose);
    return h("div", { "data-wk": "mkstylepick", className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh: "美化哪一页", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 16px" } },
        h("input", { "data-wk": "input", value: q, onChange: e => setQ(e.target.value), placeholder: "找一页", style: Object.assign(css.field(c), { marginBottom: 12, fontSize: fs(14) }) }),
        h("div", { style: { display: "flex", flexWrap: "wrap" } }, l.map((x, i) => row(pg && pg.zh === x.zh, x.zh, () => setPg(x), "stylepagepick", x.zh + i))),
        per ? h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), margin: "14px 0 10px" } }, "是谁的") : null,
        per ? h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: "14px 6px" } }, chars.map(p => { const on = whose === p.id;
          return h("button", { key: p.id, "data-wk": "makerpickone", "data-part": "stylewhose", "data-on": on ? "1" : "0", onClick: () => setWhose(p.id), style: { background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
            h("div", { style: { display: "inline-block", padding: 3, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, h(Avatar, { character: p, size: 50 })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.remark || p.name)); })) : null),
      h("div", { style: { flexShrink: 0, padding: "10px 16px 12px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "stylepageok", disabled: !ok, onClick: () => onDone({ pg, charId: per ? whose : "" }), style: Object.assign(css.btn(c, true), { width: "100%", opacity: ok ? 1 : .45 }) }, "就这一页")));
  }

  // 美化那一面墙：跟造物集首页同一套（棚布、洞洞板、启事、吊牌），只是启事问的是「想把哪一页改成什么样」
  function Studio({ c, props, onBack, openId, tabs }) {
    const Bits = g.MakerBits || {}, Top = Bits.Top, Notice = Bits.Notice, Tag = Bits.Tag, Label = Bits.Label, PickPage = Bits.PickPage;
    const [v, setV] = useState(() => openId && one(openId) ? { p: "desk", id: openId } : { p: "list" });
    const [want, setWant] = useState(() => S(loadJSON("x_mkStyleDraft", ""))), [pics, setPics] = useState([]), [tgt, setTgt] = useState(() => loadJSON("x_mkStyleTgt", null)), [, bump] = useState(0);
    const sc = useRef(null);
    const tgtZh = t => !t || !t.pg ? "" : (t.pg.kind === "chat" || t.pg.kind === "offline") ? (((props.allChars || []).find(x => x.id === t.charId) || {}).name || "TA") + (t.pg.kind === "chat" ? "的聊天窗" : "的线下") : t.pg.zh;
    const make = (partner, first) => { const w = { id: "st" + Date.now().toString(36), name: "", kind: tgt.pg.kind, page: tgt.pg.page, charId: tgt.charId || "", zh: tgtZh(tgt), partner, rows: [], css: "", ts: Date.now(), first: first || "", firstPics: pics };
      saveAll([w].concat(listAll())); setWant(""); saveJSON("x_mkStyleDraft", ""); setPics([]); setV({ p: "desk", id: w.id }); };
    const onWay = k => { if (!tgt || !tgt.pg) { setV({ p: "pick", then: k }); return; } const t = want.trim();
      if (k === "mate") { setV({ p: "mate" }); return; } if (!t && !pics.length) { say("先写一句想改成什么样"); return; } make("qiu", t || "（照图来）"); };
    if (v.p === "desk" && one(v.id)) return h(Desk, { key: v.id, c, props, id: v.id, onBack: () => setV({ p: "list" }) });
    const body = h("div", { "data-wk": "mkstylepage", className: "h-full flex flex-col", style: { position: "relative", background: c.bg, color: c.ink } },
      h(Top, { c, zh: "造物集", onBack, awning: true }),
      h("div", { ref: sc, "data-wk": "makerbody", className: "flex-1 min-h-0 overflow-y-auto", style: Object.assign(Bits.board(c), { padding: "50px 16px", paddingBottom: "calc(30px + " + COMPOSER_PAD_BOTTOM + ")" }) },
        tabs || null,
        h(Notice, { c, value: want, onChange: e => setWant(e.target.value), onBlur: () => saveJSON("x_mkStyleDraft", want), onWay, pics, setPics, title: "想把哪一页改成什么样？", hint: "颜色、字、圆角、背景、像什么东西都行，也能贴张参考图。",
          extra: h("button", { "data-wk": "makerbtn", "data-part": "stylepage", onClick: () => setV({ p: "pick" }), className: "active:opacity-70", style: { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, marginTop: 8, padding: "0 12px", border: "1.5px solid " + c.dye, borderRadius: 4, background: tgt && tgt.pg ? c.dye : "transparent", color: tgt && tgt.pg ? c.onDye : c.dye, fontFamily: F_BODY, fontSize: fs(13) } }, tgt && tgt.pg ? tgtZh(tgt) + " ›" : "挑一页 ›"),
          ways: [["build", "秋秋来改", "花一次调用"], ["mate", "和TA一起改", "边聊边改"]] }),
        (() => { const l = listAll().sort((a, b) => (b.ts || 0) - (a.ts || 0)); if (!l.length) return null;
          return [h(Label, { key: "l", c, zh: "我做的美化", sub: "点开接着改；用着的会标出来" }),
            h("div", { key: "g", style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "10px 16px", alignItems: "start" } }, l.map((w, i) => { const a = { id: w.id, name: S(w.name) || S(w.zh), hue: hueOf(w.zh) }, p = whoOf(w, props), on = used(w);
              return h(Tag, { key: w.id, c, app: a, i, part: "style", tone: { bg: "hsl(" + a.hue + ",30%,38%)", ink: "#fff" }, onClick: () => setV({ p: "desk", id: w.id }),
                foot: h("button", { "data-wk": "makerbtn", "data-part": "styledrop", onClick: () => requestAppConfirm("删掉这一件？", on ? "它正用着，删掉会一起撤下来。" : "聊过的和写的 CSS 会一起删。", () => { if (on) { try { slotSet(w, strip(slotGet(w), w.id), props); } catch (e) {} } saveAll(listAll().filter(x => x.id !== w.id)); bump(n => n + 1); }, "删掉"), style: { width: "100%", minHeight: 44, border: "none", borderTop: "1.5px dashed " + c.line, background: "transparent", color: c.sub, fontFamily: F_BODY, fontSize: fs(12.5) } }, "删掉") },
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16.5), lineHeight: 1.3, overflowWrap: "anywhere" } }, a.name),
                h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: c.sub, marginTop: 4 } }, S(w.zh) + (on ? " · 用着" : "")),
                p ? h("div", { style: { display: "flex", alignItems: "center", gap: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: c.sub, marginTop: 7 } }, p.id === "qiu" ? null : h(Avatar, { character: p, size: 20 }), "和" + zhOf(w, props)) : null); }))]; })()));
    const over = v.p === "pick" ? h(PagePick, { c, props, init: tgt, onBack: () => setV({ p: "list" }), onDone: t => { setTgt(t); saveJSON("x_mkStyleTgt", t); setV({ p: "list" }); } })
      : v.p === "mate" ? h(PickPage, { c, req: { max: 1, title: "和谁一起改", note: "TA 会照自己的性格出主意、照你说的写。" }, characters: (props.allChars || []), me: props.me || {}, onBack: () => setV({ p: "list" }),
          onDone: ids => { if (!ids || !ids[0]) { setV({ p: "list" }); return; } make(ids[0], want.trim()); } }) : null;
    return over ? h("div", { className: "h-full", style: { position: "relative" } }, body, over) : body;
  }

  // 边聊边改：跟造物集「一起造」同一个样子——顶上一条工作台，中间是两边头像的气泡，底下输入栏
  function Desk({ c, props, id, onBack }) {
    const Bits = g.MakerBits || {}, css = Bits.css, Top = Bits.Top;
    const [w, setW] = useState(() => one(id)), [txt, setTxt] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [showCss, setShowCss] = useState(false), [pics, setPics] = useState([]);
    const box = useRef(null), picIn = useRef(null);
    useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [w.rows.length, busy, showCss]);
    const ta = whoOf(w, props), who = zhOf(w, props);
    const put = fn => setW(patch(id, fn));
    const ask = async (rows, imgs) => { setBusy(true); setErr("");
      try {
        const cur = one(id), r = await props.onStyle({ partner: cur.partner, page: kindOf(cur) === "all" ? "all" : cur.page, zh: cur.zh, rows, css: cur.css, images: imgs || [] });
        put(x => ({ rows: x.rows.concat((r.say || []).map(s => ({ role: "assistant", content: S(s) }))).concat(S(r.css).trim() && S(r.css).trim() !== S(x.css).trim() ? [{ role: "note", content: "改了一版 CSS" }] : []),
          css: S(r.css).trim() || x.css, name: x.name || S(r.name).slice(0, 16), ts: Date.now() }));
      } catch (e) { setErr(S(e && e.message || e).slice(0, 120)); }
      setBusy(false); };
    // 启事上写的那句：进来就替她发出去
    useEffect(() => { const x = one(id); if (x && x.first && !x.rows.length) { const rows = [{ role: "user", content: x.first }], im = x.firstPics || []; put(() => ({ rows, first: "", firstPics: [] })); ask(rows, im); } }, []);
    const send = () => { const t = txt.trim(); if ((!t && !pics.length) || busy) return; const rows = w.rows.concat([{ role: "user", content: t || "（发了图，照这个感觉来）" }]); put(() => ({ rows, ts: Date.now() })); setTxt(""); const im = pics; setPics([]); ask(rows, im); };
    const addPics = async e => { const l = [...(e.target.files || [])].slice(0, 3); e.target.value = ""; const got = []; for (const f of l) { try { got.push(await resizeImageFile(f, 1280, .86)); } catch (er) {} } setPics(p => p.concat(got).slice(0, 3)); };
    const perChar = kindOf(w) === "chat" || kindOf(w) === "offline";
    const themeWith = cur => { const t = TS().current ? TS().current() : TS().load(), k = kindOf(cur);
      if (k === "all") return Object.assign({}, t, { globalCSS: withBlock(t.globalCSS, cur) });
      return Object.assign({}, t, { pageCSS: Object.assign({}, t.pageCSS || {}, { [cur.page]: withBlock((t.pageCSS || {})[cur.page], cur) }) }); };
    const apply = () => { if (!TS() || !S(w.css).trim()) return; try { slotSet(w, withBlock(slotGet(w), w), props); } catch (e) { setErr(S(e && e.message || e)); return; } put(() => ({ usedTs: Date.now() })); say("用上了：" + w.zh); };
    const unuse = () => { if (!TS()) return; try { slotSet(w, strip(slotGet(w), w.id), props); } catch (e) { setErr(S(e && e.message || e)); return; } put(() => ({ usedTs: 0 })); say("撤下来了"); };
    // 试穿：页面那几格走主题工作台的预览（不落盘）；某个人的聊天窗／线下没有草稿层，先用上、回来不满意点「撤下来」
    const peek = () => { if (!TS() || !S(w.css).trim()) return;
      if (perChar) { apply(); say("先用上了：去" + w.zh + "看看，不满意回来点「撤下来」"); return; }
      TS().preview(themeWith(w), 10 * 60000); const page = kindOf(w) === "all" ? "home" : w.page;
      if (g.__themePeekOpen) g.__themePeekOpen({ page, zh: w.zh, back: "maker", styleId: w.id });
      const why = g.__goScreen ? g.__goScreen(page) : "没去成"; if (why) say(why); };
    const copy = async () => { try { await navigator.clipboard.writeText(S(w.css)); say("CSS 复制好了"); } catch (e) { setShowCss(true); } };
    const isUsed = used(w), has = !!S(w.css).trim();
    const skin = typeof BUBBLE_SKIN === "object" ? BUBBLE_SKIN : {}, me = { id: "me", name: (props.me || {}).name, avatarImage: (props.me || {}).avatarImage };
    const face = x => x && x.id === "qiu" ? h("div", { style: { width: 40, height: 40, borderRadius: 10, background: c.dye, color: c.onDye, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: fs(18) } }, "秋") : h(Avatar, { character: x, size: 40, radius: 10 });
    const row = (who2, key, first, kid, kind) => h("div", { key, "data-wk": "makerdeskrow", "data-who": who2, className: "flex items-start", style: { gap: 8, flexDirection: who2 === "me" ? "row-reverse" : "row", marginTop: first ? 14 : 5 } },
      h("div", { style: { width: 40, flexShrink: 0 } }, first ? face(who2 === "me" ? me : ta) : null),
      h("div", { "data-wk": "mkstylebub", "data-who": who2, style: { maxWidth: "72%", minWidth: 0, padding: kind ? "13px 14px" : "9px 13px", fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
        background: who2 === "me" ? skin.myBg || c.dye : skin.charBg || c.card, color: who2 === "me" ? skin.myText || c.onDye : skin.charText || c.ink, border: (who2 === "me" ? skin.myBorder : skin.charBorder) || "none" } }, kid));
    const bub = (r, i) => r.role === "note" ? h("div", { key: i, "data-wk": "makerdesknote", style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: c.sub, padding: "16px 0 2px" } }, S(r.content))
      : row(r.role === "user" ? "me" : "ta", i, !i || w.rows[i - 1].role !== r.role, S(r.content));
    const last = w.rows.filter(r => r.role !== "note").slice(-1)[0];
    const clip = "polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px)";
    const sb = (zh, fn, part, solid, off) => h("button", { key: part, "data-wk": "makerbtn", "data-part": part, disabled: !!off, onClick: fn, className: "active:opacity-70", style: Object.assign(css.btn(c, solid), { flex: 1, minWidth: 0, padding: "0 6px", fontSize: fs(13), opacity: off ? .45 : 1 }) }, zh);
    const bench = h("div", { "data-wk": "makerbench", style: { flexShrink: 0, padding: "10px 14px", background: c.card, borderBottom: "1px solid " + c.line } },
      h("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
        h("div", { "aria-hidden": "true", style: { width: 36, height: 44, flexShrink: 0, background: "hsl(" + hueOf(w.zh) + ",30%,38%)", clipPath: clip, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: F_DISPLAY, fontSize: fs(18) } }, [...(S(w.name) || S(w.zh) || "美")][0]),
        h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, S(w.name) || w.zh),
          h("div", { style: { fontSize: fs(12), color: c.sub, marginTop: 2 } }, w.zh + " · " + (busy ? "在写" : has ? (isUsed ? "用着" : "写好了，还没用上") : "还没写")))),
      h("div", { style: { display: "flex", gap: 8, marginTop: 10 } }, sb("去看看", peek, "stylepeek", false, !has), isUsed ? sb("撤下来", unuse, "styleunuse") : sb("用上", apply, "styleapply", true, !has), sb(showCss ? "收起" : "CSS", () => setShowCss(x => !x), "stylecss"), sb("复制", copy, "stylecopy", false, !has)),
      showCss ? h("textarea", { "data-wk": "input", "aria-label": "CSS", value: S(w.css), onChange: e => put(() => ({ css: e.target.value })), rows: 8, spellCheck: false, style: Object.assign(css.field(c), { marginTop: 8, fontFamily: "ui-monospace,monospace", fontSize: fs(12) }) }) : null);
    return h("div", { "data-wk": "mkstyledesk", className: "h-full flex flex-col", style: { position: "relative", background: c.bg, color: c.ink } },
      h(Head, { zh: who, sub: busy ? "正在输入" : "一起美化", bg: "transparent", ink: c.ink, onBack }),
      bench,
      h("div", { ref: box, "data-wk": "makerdesktalk", style: { flex: 1, minHeight: 0, overflowY: "auto", padding: "4px 12px 14px" } },
        w.rows.length ? w.rows.map(bub) : h("div", { style: { textAlign: "center", padding: "34px 20px 10px" } },
          h("div", { style: { display: "inline-flex", alignItems: "center" } }, face(me), h("div", { "aria-hidden": "true", style: { width: 46, borderTop: "2px dashed " + c.dye } }), face(ta)),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), marginTop: 18 } }, "「" + w.zh + "」想改成什么样"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: c.sub, lineHeight: 1.7, marginTop: 6 } }, "跟" + who + "说说，每说一轮 TA 就改一版 CSS。")),
        busy ? row("ta", "typing", !last || last.role === "user", h(TypingDots, { color: c.sub }), "typing") : null,
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", lineHeight: 1.6, padding: "8px 0 0 48px", wordBreak: "break-word" } }, who + "没回成：" + err) : null,
        !busy && last && last.role === "user" ? h("button", { "data-wk": "makerbtn", "data-part": "again", onClick: () => ask(w.rows, []), style: Object.assign(css.link(c), { fontSize: fs(12), marginLeft: 44 }) }, "让TA回") : null),
      pics.length ? h("div", { style: { flexShrink: 0, background: c.card, borderTop: "1px solid " + c.line, padding: "8px 12px 0", fontFamily: F_BODY, fontSize: fs(12), color: c.sub } }, "带着 " + pics.length + " 张图 · ", h("button", { onClick: () => setPics([]), style: css.link(c) }, "不带了")) : null,
      h("div", { "data-wk": "makerdeskbar", style: { flexShrink: 0, display: "flex", gap: 8, alignItems: "flex-end", borderTop: "1px solid " + c.line, padding: "9px 12px", paddingBottom: "calc(8px + " + COMPOSER_PAD_BOTTOM + ")", background: c.card } },
        h("button", { "data-wk": "makerbtn", "data-part": "deskpic", "aria-label": "发图", onClick: () => picIn.current && picIn.current.click(), className: "active:opacity-70 flex items-center justify-center shrink-0", style: { width: 42, height: 42, border: "1px solid " + c.line, borderRadius: 4, background: "transparent", color: c.dye } },
          h("svg", { "aria-hidden": "true", width: 21, height: 21, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.2h.01" }))),
        h("input", { ref: picIn, type: "file", accept: "image/*", multiple: true, style: { display: "none" }, onChange: addPics }),
        h("textarea", { "data-wk": "input", "aria-label": "说点什么", value: txt, rows: 1, onChange: e => setTxt(e.target.value), placeholder: "边改边聊", style: Object.assign(css.field(c), { flex: 1, minWidth: 0, minHeight: 42, padding: "8px 12px" }) }),
        h("button", { "data-wk": "makerbtn", "data-part": "desksend", "aria-label": "发出去", onMouseDown: e => e.preventDefault(), disabled: busy || (!txt.trim() && !pics.length), onClick: send, className: "active:opacity-70 disabled:opacity-30 flex items-center justify-center shrink-0", style: { width: 42, height: 42, border: "none", borderRadius: 4, background: c.dye, color: c.onDye } },
          h("svg", { "aria-hidden": "true", width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M4 12l16-8-6 16-2.5-6.5z" })))));
  }

  g.MakerStyle = { Studio, strip, withBlock, mark, pagesList, kindOf };
})();
