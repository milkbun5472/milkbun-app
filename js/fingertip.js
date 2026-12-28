// ============================================================
// 近在指尖（自带的，她 2026-12-28「你觉得我的指尖要不要做成正式功能」「可以」）
//   画面和玩法就是造物集那一份（js/fingertip-app.js，照 造物集作品/近在指尖.html 写出来的），仍在造物集的小窗里跑；
//   不一样的只有两处：自带的（人人都有、不能改代码不能删），存法拆开——
//     x_mkFtKeys＝存了哪几格；x_mkFt_<格名>＝那一格。十几个人几十张图不再挤在一格里（她：「我十几个角色每个生成几十张图」）。
//   开机就装这一份小的：主屏图标、角色档案里的立绘要用；大的那份进去才装。
// ============================================================
(function (g) {
  "use strict";
  const ID = "ft", KEYS = "x_mkFtKeys", K = k => "x_mkFt_" + k, S = v => String(v == null ? "" : v);
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 12.5V6.300a1.400 1.400 0 0 1 2.800 0v4.200M10.300 10V4.400a1.400 1.400 0 0 1 2.800 0V10M13.100 10V5.400a1.400 1.400 0 0 1 2.800 0v6.100M15.900 11V8.400a1.400 1.400 0 0 1 2.800 0v6.100c0 3.800-2.600 6.500-6 6.500-2.700 0-4.200-1.100-5.600-3.400L4.600 14a1.500 1.500 0 0 1 2.500-1.600l.9 1.200"/></svg>';
  const card = () => ({ id: ID, builtin: 1, name: "近在指尖", desc: "给TA一张立绘，伸手去碰：头发、脸、耳朵、手，碰哪儿、怎么碰，反应都不一样", icon: ICON, hue: 340, home: true, src: "mine", ts: 1 });
  // 名片清单里没有它就补一张（不落盘，等它自己被改到才跟着存）；名字、图标、自带这几样照这份的
  const withCard = l => { l = (Array.isArray(l) ? l : []).filter(x => x && x.id); const c = card(), i = l.findIndex(x => x.id === ID); return i < 0 ? l.concat(c) : l.map(x => x.id === ID ? Object.assign({}, x, { builtin: 1, name: c.name, desc: c.desc, icon: c.icon, hue: c.hue }) : x); };
  const keys = () => { const v = loadJSON(KEYS, []); return Array.isArray(v) ? v : []; };
  const get = k => { const v = loadJSON(K(k), null); return v === undefined ? null : v; };
  function set(k, v) { const l = keys(); if (v === undefined || v === null) { if (l.includes(k)) saveJSON(KEYS, l.filter(x => x !== k)); dropStored(K(k)); return true; } if (saveJSON(K(k), v) === false) return false; return l.includes(k) || saveJSON(KEYS, l.concat(k)) !== false; }
  const all = () => { const o = {}; keys().forEach(k => { const v = get(k); if (v !== null) o[k] = v; }); return o; };
  const clear = () => { keys().forEach(k => dropStored(K(k))); dropStored(KEYS); };
  // 一个人的立绘：[{ name, now 正摆着的, img 图库里的记号, faces: [{ name, img }] }]，没画过是空的
  const ref = k => { const m = /^qiu-img:(mk_img_\w+)$/.exec(S(k && get("img:" + k))); return m ? m[1] : ""; };
  function looksOf(id) { const p = get("p:" + id); return (p && Array.isArray(p.looks) ? p.looks : []).map(l => l && { name: S(l.name), now: l.id === p.look, img: ref(l.img), faces: Object.keys(l.faces || {}).map(n => ({ name: n, img: ref(l.faces[n]) })).filter(x => x.img) }).filter(l => l && l.img); }
  g.Fingertip = { ID, card, withCard, keys, get, set, all, clear, looksOf };

  // ───────── 角色档案里的「立绘」 ─────────
  if (typeof React === "undefined" || !React.useState) return; const h = (...a) => React.createElement(...a), fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const Thumb = ({ k, on, label, big, onTap, t }) => { const u = useIdbImgUrl(k); return h("button", { "data-wk": "castlook", "aria-label": label, onClick: () => onTap(u), className: "active:opacity-70", style: { flexShrink: 0, width: big ? 96 : 64, padding: 0, border: "none", background: "transparent", textAlign: "center" } },
    h("span", { style: { display: "block", width: "100%", aspectRatio: "3 / 4", borderRadius: 11, background: t.line + (u ? " url(" + u + ") 50% 14% / cover" : ""), boxShadow: on ? "0 0 0 2.5px " + t.accent : "none" } }), h("span", { style: { display: "block", marginTop: 6, fontFamily: F_BODY, fontSize: fs(12), lineHeight: 1.35, color: on ? t.ink : t.sub, overflowWrap: "anywhere" } }, label)); };
  g.CastLooks = function CastLooks({ id, name }) {
    const t = useTheme(), [list] = React.useState(() => looksOf(id)), [at, setAt] = React.useState(() => Math.max(0, looksOf(id).findIndex(x => x.now))), [see, setSee] = React.useState(null);
    const go = () => requestAppConfirm("去近在指尖？", "这一页改了还没存的会丢，先点右上角「存档」。", () => { g.__openSub = { screen: "maker", sub: ID }; g.__goScreen("maker"); }, "去", null, { danger: false }), cur = list[at], row = { display: "flex", gap: 10, overflowX: "auto", padding: "4px 3px 6px", margin: "0 -3px" };
    const link = zh => h("button", { "data-wk": "castlookgo", onClick: go, className: "active:opacity-60", style: { minHeight: 44, padding: 0, border: "none", background: "transparent", color: t.accent, fontFamily: F_BODY, fontSize: fs(13.5) } }, zh);
    if (!list.length) return h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 1.6 } }, "还没给" + (name || "TA") + "画过立绘。", h("br"), link("去近在指尖画"));
    return h("div", { "data-wk": "castlooks" }, h("div", { style: row }, list.map((l, i) => h(Thumb, { key: l.img, t, k: l.img, big: true, on: i === at, label: l.name || "第 " + (i + 1) + " 身", onTap: u => { if (i === at) u && setSee(u); else setAt(i); } }))),
      cur.faces.length ? [h("div", { key: "n", style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog } }, "这一身的表情"), h("div", { key: "f", style: row }, cur.faces.map(f => h(Thumb, { key: f.img, t, k: f.img, label: f.name, onTap: u => u && setSee(u) })))] : null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, lineHeight: 1.6 } }, "点一下选这一身，再点看大图。"), link("去近在指尖"), see ? h(ImageViewer, { items: [{ src: see }], at: 0, zoomable: true, onClose: () => setSee(null) }) : null); };
})(window);
