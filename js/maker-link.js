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
  function hear(ok, o, nameOf, own) {
    o = o && typeof o === "object" ? o : {}; const since = Number(o.since) || 0, kind = line(o.kind, 20), n = Math.max(1, Math.min(60, Number(o.n) || 20));
    const l = feed().filter(x => ok.indexOf(x.a) >= 0 && nameOf(x.a)).map(x => ({ id: x.id, app: nameOf(x.a), title: x.title, text: x.text, kind: x.kind, data: x.data, ts: x.ts, k: x.a }));
    if (own) ok.filter(ownName).forEach(id => ownNews(id, own).forEach(x => l.push(Object.assign({ k: id }, x))));
    const by = {}; l.filter(x => x.ts > since && (!kind || x.kind === kind)).sort((a, b) => b.ts - a.ts).forEach(x => (by[x.k] = by[x.k] || []).push(x));
    // 几处轮着拿：论坛一天几十条，不轮着的话别处的一条都挤不进来
    const out = [], qs = Object.keys(by).map(k => by[k]); while (out.length < n && qs.some(q => q.length)) qs.forEach(q => { if (q.length && out.length < n) out.push(q.shift()); });
    return out.sort((a, b) => a.ts - b.ts).map(x => { const y = Object.assign({}, x); delete y.k; return y; });
  }
  // 带过去的那一份：放在内存里，只有收的那个 app 拿得到，拿一次就没了
  let gift = null;
  const give = (to, from, o) => { gift = { to, item: Object.assign({ from }, o) }; };
  const given = id => { if (!gift || gift.to !== id) return null; const x = gift.item; gift = null; return x; };

  // 自带的 app（她 2026-12-24「那和我们自带的app呢」「做吧」）：现读现给，不另存一份。只给大家本来就看得见的：
  //   朋友圈设了给谁看的不给；论坛只报帖子上显示的那个名字，匿名和小号背后是谁一个字不带；
  //   小房间只给「带回主聊天」的那几段交接——没带出门的照旧出不了门。
  const OWN = [["@moments", "朋友圈", "大家发了什么、底下谁说了什么；设了只给谁看的不算"], ["@forum", "论坛", "最近的帖子，名字照帖子上显示的，匿名还是匿名"],
    ["@read", "一起读", "在读哪本、读到第几页、最近的批注"], ["@rooms", "小房间", "只有带回主聊天的那几段"]];
  const ownName = id => (OWN.find(x => x[0] === id) || [])[1] || "";
  const arr = k => { const l = loadJSON(k, []); return Array.isArray(l) ? l.filter(Boolean) : []; };
  const OWN_DO = {
    "@moments": o => arr("x_moments").filter(m => m.ts <= o.now && !(m.visibleTo || []).length && !(m.hiddenFrom || []).length).map(m => { const by = m.mine ? o.me : o.nameOf(m.characterId); if (!by) return null;
      const said = (m.comments || []).filter(c => c && c.text).slice(-4).map(c => S(c.author) + "：" + line(c.text, 60)); return { id: m.id, title: by + "发了一条朋友圈", text: [line(m.content, 300), m.image && !/^(iv_|img_|data:|https?:|blob:)/.test(S(m.image)) ? "配图：" + line(m.image, 80) : "", said.length ? "评论：" + said.join("；") : ""].filter(Boolean).join("\n"), ts: m.ts }; }),
    "@forum": o => arr("x_forumPosts").filter(p => p.ts <= o.now && (!p.visibleAt || Number(p.visibleAt) <= o.now)).map(p => ({ id: p.id, title: (p.anon || p.board === "匿名吧" ? "匿名" : line(p.authorName, 30) || "有人") + "在论坛「" + S(p.board) + "」发帖：" + line(p.title, 60), text: line(p.body, 400), ts: p.ts })),
    "@read": o => arr("x_read_books").filter(b => b.lastReadTs && (b.page || (b.annotations || []).length)).map(b => { const who = b.partnerId ? o.nameOf(b.partnerId) : "", an = (b.annotations || []).filter(a => a && a.note).slice(-3);
      return { id: b.id, title: o.me + (who ? "和" + who + "一起" : "") + "在读《" + line(b.title, 40) + "》，读到第 " + ((Number(b.page) || 0) + 1) + " 页", text: an.map(a => (a.who === "user" ? o.me : S(a.charName) || who || "TA") + "批注：" + line(a.note, 100)).join("\n"), ts: b.lastReadTs }; }),
    "@rooms": o => { const CR = g.ChatRooms; if (!CR || !CR.readSummaries) return []; return CR.readSummaries().map(x => { const who = o.nameOf(x.personId); return who && x.summary ? { id: x.id, title: o.me + "和" + who + "在小房间「" + line(x.roomName || "侧房", 24) + "」里", text: line(x.summary, 600), ts: Number(x.toTs || x.ts) || 0 } : null; }); }
  };
  function ownNews(id, o) { try { const from = o.now - DAYS * 86400000; return (OWN_DO[id] ? OWN_DO[id](o) : []).filter(x => x && x.ts > from && x.ts <= o.now).sort((a, b) => a.ts - b.ts).slice(-40).map(x => Object.assign({ app: ownName(id), kind: ownName(id), data: null }, x)); } catch (e) { return []; } }

  // 挑 app 的那一页：听谁（能勾几个）／带去哪儿（只挑一个，上面摆着要带的东西）
  function AppsPage({ c, app, one, init, item, apps, onDone }) {
    const { Sheet, Small } = g.MakerHands, { Face } = g.MakerBits, [on, setOn] = useState(() => (init || []).filter(id => ownName(id) || apps.some(a => a.id === id)));
    const tap = id => setOn(l => one ? [id] : l.indexOf(id) >= 0 ? l.filter(x => x !== id) : l.concat([id]));
    const row = (id, face, zh, sub) => { const sel = on.indexOf(id) >= 0; return h("button", { key: id, "data-wk": "makerbtn", "data-part": "linkapp", "aria-pressed": sel, onClick: () => tap(id), className: "active:opacity-70", style: { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 60, padding: "8px 4px", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", color: c.ink, textAlign: "left" } },
      face, h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY } }, h("span", { style: { display: "block", fontSize: fs(15), overflowWrap: "anywhere" } }, zh), sub ? h("span", { style: { display: "block", fontSize: fs(12), color: c.sub, lineHeight: 1.5 } }, sub) : null),
      h("span", { "aria-hidden": "true", style: { width: 22, height: 22, flexShrink: 0, borderRadius: one ? "50%" : 5, border: "1.5px solid " + (sel ? c.dye : c.line), background: sel ? c.dye : "transparent", display: "flex", alignItems: "center", justifyContent: "center" } }, sel ? h("svg", { width: 14, height: 14, viewBox: "0 0 24 24", fill: "none", stroke: c.card, strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M5 12.5l4.500 4.500L19 7" })) : null)); };
    return h(Sheet, { c, wk: "makerlink", zh: one ? "带去哪个 app" : "听哪几个 app", onBack: () => onDone(null), ok: one ? "带过去" : on.length ? "就听这几个" : "都不听", off: one && !on.length, onOk: () => onDone(on) },
      one ? h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "14px 16px", marginBottom: 14, color: c.ink, fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.6 } },
        item.title ? h("div", { style: { fontWeight: 600, overflowWrap: "anywhere" } }, transShow(item.title)) : null, item.image ? h("img", { src: item.image, alt: "", style: { display: "block", maxWidth: "100%", maxHeight: 200, margin: "8px 0" } }) : null, item.text ? h("div", { style: { whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 160, overflowY: "auto" } }, transShow(item.text)) : null)
        : h(Small, { c }, "勾上的那几个，里面刚发生的事「" + app.name + "」听得到，它让模型写东西时可能会用上。它没有网，带不出去。以后在「改一改」里换。"),
      one ? null : [h(Small, { key: "t", c, top: 14 }, "秋秋机自带的"), OWN.map(([id, zh, sub]) => row(id, null, zh, sub))],
      one || !apps.length ? null : h(Small, { c, top: 20 }, "造物集里的：它们自己往外放的那几句，看不到存的东西"),
      apps.map(a => { const n = one ? 0 : feedOf(a.id).length; return row(a.id, h(Face, { app: a, size: 40 }), a.name, one ? "" : n ? "放出来过 " + n + " 条" : "还没往外放过"); }));
  }
  g.MakerLink = { share, hear, feed, feedOf, dropFeed, cleanItem, give, given, AppsPage, OWN, ownName, ownNews };
})(window);
