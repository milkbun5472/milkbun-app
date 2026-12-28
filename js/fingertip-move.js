// 近在指尖·搬家（她 2026-12-28「app 里的数据能转移进去吗」「要是好几份咋搬」）
//   造物集里那份（可能好几份）→ 自带的。只抄文字，图不抄第二遍：两边记的是图库里同一张，删的时候 maker.js 会看别处还用不用。
//   旧的一份不删、不改内容，只从主屏上收下来。抄完逐格对一遍，图一张张点名；对不上就整个退回去。
(function (g) {
  "use strict";
  const S = v => String(v == null ? "" : v), F = () => g.Fingertip, M = () => g.Maker, FT = "ft", J = v => JSON.stringify(v);
  const olds = () => M().listAll().filter(a => a.id !== FT && (/<title>\s*近在指尖\s*<\/title>/.test(M().htmlOf(a.id).slice(0, 4000)) || /^近在指尖/.test(S(a.name)))).filter(a => M().dataOf(a.id).people);
  const need = () => { const c = M().appOf(FT) || {}; return !c.moved && !F().keys().some(k => k.indexOf("p:") === 0); };
  const picsUsed = (d, id) => { const t = J([d["p:" + id], d["tale:" + id]]); return Object.keys(d).filter(k => k.indexOf("img:") === 0 && t.includes('"' + k.slice(4) + '"')); };
  // 每个人在哪几份里、各有多少张图：[{ id, name, in: [{ app, name, pics, last }] }]
  function survey() { const m = new Map(); olds().forEach(a => { const d = M().dataOf(a.id); (Array.isArray(d.people) ? d.people : []).forEach(p => { const v = p && d["p:" + p.id]; if (!v) return; if (!m.has(p.id)) m.set(p.id, { id: p.id, name: S(v.name || p.name), in: [] }); m.get(p.id).in.push({ app: a.id, name: a.name, pics: picsUsed(d, p.id).length, last: Number(v.last) || 0 }); }); }); const l = [...m.values()]; l.forEach(p => p.in.sort((x, y) => y.pics - x.pics || y.last - x.last)); return l; }
  function gather(pickOf) {
    const ppl = survey(), from = {}, count = {}; ppl.forEach(p => { const want = pickOf && pickOf[p.id], x = p.in.find(y => y.app === want) || p.in[0]; from[p.id] = x.app; count[x.app] = (count[x.app] || 0) + 1; });
    const main = olds().sort((a, b) => (count[b.id] || 0) - (count[a.id] || 0))[0]; if (!main) throw new Error("没找到造物集里的近在指尖");
    const D = {}, dOf = id => D[id] || (D[id] = M().dataOf(id)), out = {}, md = dOf(main.id); Object.keys(md).forEach(k => { if (!/^(p|tale|img):/.test(k) && k !== "job" && k !== "people") out[k] = md[k]; });
    // 别的几份里她自己传的声音也带上
    olds().forEach(a => { const d = dOf(a.id); if (a.id === main.id) return; (Array.isArray(d.snds) ? d.snds : []).forEach(x => { if (x && d["snd:" + x.id] && !(out.snds || []).some(y => y.id === x.id)) { out.snds = (out.snds || []).concat(x); out["snd:" + x.id] = d["snd:" + x.id]; } }); });
    out.people = ppl.map(p => { const d = dOf(from[p.id]); out["p:" + p.id] = d["p:" + p.id]; if (d["tale:" + p.id]) out["tale:" + p.id] = d["tale:" + p.id]; picsUsed(d, p.id).forEach(k => { out[k] = d[k]; }); return d.people.find(x => x.id === p.id); });
    // 不挂在谁身上的图（自己写的画风、小游戏里的）跟着用到它的那几格走
    const rest = J(Object.keys(out).filter(k => k.indexOf("img:") !== 0).map(k => out[k])); Object.keys(md).filter(k => k.indexOf("img:") === 0 && !out[k] && rest.includes('"' + k.slice(4) + '"')).forEach(k => { out[k] = md[k]; });
    return { out, main, ppl, from };
  }
  async function move(pickOf) {
    const { out, main, ppl } = gather(pickOf), ks = Object.keys(out), undo = () => { F().clear(); };
    try { for (const k of ks) if (F().set(k, out[k]) === false) throw new Error("手机存不下了，一样都没搬，旧的那份没动"); for (const k of ks) if (J(F().get(k)) !== J(out[k])) throw new Error("「" + k + "」抄过来对不上，已经退回去了，旧的那份没动"); } catch (e) { undo(); throw e; }
    const refs = M().refsIn(out), have = new Set(typeof idbImgKeys === "function" ? await idbImgKeys() : refs), miss = refs.filter(k => !have.has(k));
    // 点过头的、挂的世界书、线路，照主要那份；选过的人几份合起来
    const all = olds(), u = k => [...new Set(all.flatMap(a => Array.isArray(a[k]) ? a[k] : []))], c = Object.assign({}, main, F().card(), { moved: Date.now(), cast: u("cast"), desk: undefined, mate: undefined, pin: undefined, cat: undefined, bar: main.bar, daily: main.daily });
    const y = loadJSON("x_mkDaily_" + main.id, null); if (y) { saveJSON("x_mkDaily_" + FT, y); dropStored("x_mkDaily_" + main.id); }
    M().putCard(c); all.forEach(a => M().patchApp(a.id, { home: false, name: a.name === "近在指尖" ? "旧指尖" : a.name, daily: 0 }));
    if (g.MakerFloats && g.MakerFloats.adopt) all.sort((a, b) => (a.id === main.id ? -1 : b.id === main.id ? 1 : 0)).forEach(a => g.MakerFloats.adopt(a.id, FT));
    return { people: ppl.length, imgs: refs.length, miss: miss.length };
  }
  g.FingertipMove = { olds, need, survey, gather, move };

  if (typeof React === "undefined" || !React.useState) return; const { useState } = React, h = (...a) => React.createElement(...a), fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  g.FingertipMove.Page = function FingertipMovePage({ c, onBack, onGo }) {
    const { Top, css } = g.MakerBits, [ppl] = useState(survey), [pick, setPick] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(null), many = olds().length > 1, p = (x, s) => h("div", { style: Object.assign({ fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.7, color: c.ink, marginTop: 10 }, s) }, x);
    const btn = (zh, fn, main) => h("button", { "data-wk": "makerbtn", "data-part": main ? "ftgo" : "ftskip", disabled: busy, onClick: fn, style: Object.assign(css.btn(c, main), { width: "100%", minHeight: 50, marginTop: 10, opacity: busy ? .5 : 1 }) }, zh), fresh = () => { M().putCard(Object.assign({}, M().appOf(FT), { moved: Date.now() })); onGo(); };
    const body = done ? [p("搬好了：" + done.people + " 个人，" + done.imgs + " 张图" + (done.miss ? "。有 " + done.miss + " 张这台手机上本来就没有，传过云的打开时会自己取回来。" : "，一张张点过，都在。"), { fontSize: fs(16) }), p("造物集里那份没删，改叫「旧指尖」，从主屏上收起来了。用几天没问题再去删，这边的图不会跟着没。", { color: c.sub }), btn("进去看看", onGo, true)]
      : !ppl.length ? [p("给 TA 一张立绘，伸手去碰。头发、脸、耳朵、手，碰哪儿、怎么碰，TA 的反应都不一样。", { fontSize: fs(16) }), p("要花的调用：画一身立绘一次；一种表情一次，想要几种画几种；让 TA 有反应写一次。画什么、画多少都是你自己点，每颗按钮上写着花几次，不会自己画。平时碰 TA 不花。"), p("立绘和表情能在角色档案里看到。", { color: c.sub }), btn("进去", fresh, true)]
      : [p("造物集里已经有" + (many ? " " + olds().length + " 份" : "一份") + "近在指尖，把它搬过来？", { fontSize: fs(16) }), p("图不重画，也不多占一份地方。那份留着不删。", { color: c.sub }),
        h("div", { style: { marginTop: 16 } }, ppl.map(x => { const on = pick[x.id] || x.in[0].app; return h("div", { key: x.id, style: { padding: "12px 0", borderBottom: "1px solid " + c.line, fontFamily: F_BODY } }, h("div", { style: { fontSize: fs(15.5) } }, x.name || "没名字", x.in.length === 1 ? h("span", { style: { marginLeft: 10, fontSize: fs(13), color: c.sub } }, x.in[0].pics + " 张图") : null),
          x.in.length > 1 ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 } }, x.in.map(y => h("button", { key: y.app, "data-wk": "makerbtn", "data-part": "ftpick", "aria-pressed": on === y.app, disabled: busy, onClick: () => setPick(o => Object.assign({}, o, { [x.id]: y.app })), style: { minHeight: 44, padding: "6px 14px", border: "1.5px solid " + (on === y.app ? c.dye : c.line), background: on === y.app ? c.dye : "transparent", color: on === y.app ? c.card : c.ink, fontFamily: F_BODY, fontSize: fs(13.5) } }, "「" + y.name + "」" + y.pics + " 张图"))) : null); })),
        err ? p(err, { color: "#a23b34" }) : null, btn(busy ? "在搬…" : "搬过来", async () => { setBusy(true); setErr(""); try { setDone(await move(pick)); } catch (e) { setErr(S(e && e.message || e)); } setBusy(false); }, true), btn("不搬，从空的开始", () => requestAppConfirm("从空的开始？", "造物集里那份还在，照样能玩。这边画了人以后就不能再整份搬了。", fresh, "从空的开始", null, { danger: false }))];
    return h("div", { "data-wk": "makerdetail", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } }, h(Top, { c, zh: "近在指尖", onBack }), h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "14px 18px", paddingBottom: "calc(30px + " + COMPOSER_PAD_BOTTOM + ")" } }, body));
  };
})(window);
