// 造物集·app 之间的联动（她 2026-12-24「能不能做到和别的app联动」「做吧」）。
//   两样：① 往外放一条刚发生的事，别的 app 听得到（share／hear）；② 带着一段字、一张图跳进另一个 app（hand／given）。
//   只认放出来的那几条，谁也翻不到别人的存档；听谁由她在这一页上勾，存在听的那个 app 名片上（hearOk）。
//   x_makerFeed＝放出来的事，一行 { id, a 谁放的, title, text, kind, data, ts }，不存图：图只在跳过去的那一下带着，放在内存里。
(function (g) {
  "use strict";
  const { useState } = React;
  const h = (...a) => React.createElement(...a);
  const S = v => String(v == null ? "" : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const FEED = "x_makerFeed", KEEP = 20, ALL = 200, DAYS = 30, DATA_MAX = 2000;
  const line = (s, n) => S(s).replace(/\s+/g, " ").trim().slice(0, n);

  const feed = () => { const l = loadJSON(FEED, []); return (Array.isArray(l) ? l : []).filter(x => x && x.a && Date.now() - x.ts < DAYS * 86400000); };
  const feedOf = id => feed().filter(x => x.a === id);
  // data 要能原样存：存不成文字的、太大的，当场说出来，不悄悄丢
  function cleanItem(o) {
    o = o && typeof o === "object" ? o : { text: o }; const title = line(o.title, 40), text = S(o.text).trim().slice(0, 600); if (!title && !text) throw new Error("没说发生了什么");
    let data = null; if (o.data != null) { let s; try { s = JSON.stringify(o.data); } catch (e) { s = null; } if (!s) throw new Error("data 存不了"); if (s.length > DATA_MAX) throw new Error("data 太大了，最多 " + DATA_MAX + " 个字"); data = JSON.parse(s); }
    return { title, text, kind: line(o.kind, 20), data };
  }
  // 一个 app 最多留 20 条，旧的先走；同样的话十分钟里只算一条
  function share(app, o) {
    const x = cleanItem(o), now = Date.now(); let l = feed(); const had = l.find(y => y.a === app.id && y.title === x.title && y.text === x.text && now - y.ts < 600000); if (had) return had.id;
    const id = "mf_" + now.toString(36) + Math.random().toString(36).slice(2, 6), mine = l.filter(y => y.a === app.id), cut = new Set(mine.slice(0, Math.max(0, mine.length - KEEP + 1)).map(y => y.id));
    l = l.filter(y => !cut.has(y.id)).concat([Object.assign({ id, a: app.id, ts: now }, x)]).slice(-ALL); if (saveJSON(FEED, l) === false) throw new Error("没存进去"); return id;
  }
  const dropFeed = id => { const l = feed(); if (l.some(x => x.a === id)) saveJSON(FEED, l.filter(x => x.a !== id)); };
  // 听得到的：她勾过、现在还在的那几个。名字照现在的叫法，改了名也对得上
  function hear(ok, o, nameOf) {
    o = o && typeof o === "object" ? o : {}; const since = Number(o.since) || 0, kind = line(o.kind, 20), n = Math.max(1, Math.min(60, Number(o.n) || 20));
    return feed().filter(x => ok.indexOf(x.a) >= 0 && nameOf(x.a) && x.ts > since && (!kind || x.kind === kind)).sort((a, b) => a.ts - b.ts).slice(-n).map(x => ({ id: x.id, app: nameOf(x.a), title: x.title, text: x.text, kind: x.kind, data: x.data, ts: x.ts }));
  }
  // 带过去的那一份：放在内存里，只有收的那个 app 拿得到，拿一次就没了
  let gift = null;
  const give = (to, from, o) => { gift = { to, item: Object.assign({ from }, o) }; };
  const given = id => { if (!gift || gift.to !== id) return null; const x = gift.item; gift = null; return x; };

  // 挑 app 的那一页：听谁（能勾几个）／带去哪儿（只挑一个，上面摆着要带的东西）
  function AppsPage({ c, app, one, init, item, apps, onDone }) {
    const { Sheet, Small } = g.MakerHands, { Face } = g.MakerBits, [on, setOn] = useState(() => (init || []).filter(id => apps.some(a => a.id === id)));
    const tap = id => setOn(l => one ? [id] : l.indexOf(id) >= 0 ? l.filter(x => x !== id) : l.concat([id]));
    return h(Sheet, { c, wk: "makerlink", zh: one ? "带去哪个 app" : "听哪几个 app", onBack: () => onDone(null), ok: one ? "带过去" : on.length ? "就听这几个" : "都不听", off: one && !on.length, onOk: () => onDone(on) },
      one ? h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "14px 16px", marginBottom: 14, color: c.ink, fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.6 } },
        item.title ? h("div", { style: { fontWeight: 600, overflowWrap: "anywhere" } }, transShow(item.title)) : null, item.image ? h("img", { src: item.image, alt: "", style: { display: "block", maxWidth: "100%", maxHeight: 200, margin: "8px 0" } }) : null, item.text ? h("div", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 160, overflowY: "auto" } }, transShow(item.text)) : null)
        : h(Small, { c }, "勾上的那几个，它们往外放的事「" + app.name + "」都听得到，比如破了一桩案子、来了一位客人。只有放出来的那几句，看不到它们存的东西；「" + app.name + "」让模型写东西时可能会用上。以后在「改一改」里换。"),
      apps.map(a => { const sel = on.indexOf(a.id) >= 0, n = feedOf(a.id).length; return h("button", { key: a.id, "data-wk": "makerbtn", "data-part": "linkapp", "aria-pressed": sel, onClick: () => tap(a.id), className: "active:opacity-70", style: { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, padding: "8px 4px", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", color: c.ink, textAlign: "left" } },
        h(Face, { app: a, size: 40 }), h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("span", { style: { display: "block", fontSize: fs(15), overflowWrap: "anywhere" } }, a.name), one ? null : h("span", { style: { display: "block", fontSize: fs(12), color: c.sub } }, n ? "放出来过 " + n + " 条" : "还没往外放过")),
        h("span", { "aria-hidden": "true", style: { width: 22, height: 22, flexShrink: 0, borderRadius: one ? "50%" : 5, border: "1.5px solid " + (sel ? c.dye : c.line), background: sel ? c.dye : "transparent", display: "flex", alignItems: "center", justifyContent: "center" } }, sel ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: c.card, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M5 12.5l4.500 4.500L19 7" })) : null)); }));
  }
  g.MakerLink = { share, hear, feed, feedOf, dropFeed, cleanItem, give, given, AppsPage };
})(window);
