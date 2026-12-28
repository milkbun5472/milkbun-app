// ============================================================
// 造物集·上云（她 2026-12-28「可是我就是想图片上云」）
//   图早就能上云（跟照片同一个图库、同一条上传队列）；缺的是「哪张图是谁的」这份文字，没有它图在云上也认不出来。
//   云存档是一整行，装不下造物集（js/cloud.js 的 MAKER_KEY 照旧拦着），所以这里一个 app 一个文件，放进放图的那个桶：
//     <用户>/maker/<id>__now.json    现在这份（能压就压）
//     <用户>/maker/<id>__d2026-12-27.json  那一天最后的样子，留最近三天；拿云上的盖本机之前，本机那份也先存成一份 …L
//     <用户>/maker/<id>__meta.json   名字、时间、校验，列单子用
//   两条死规矩：
//     1. 云上那份比我上次存的新、又不是这台存的 → 不盖，标出来让她挑（旧设备一开机把新的盖掉，出过事）。
//     2. 拿不准云上有没有（列不出来、读不到）→ 这次不传，下次再说。
//   默认关着，她自己开。记在 x_mkCloud（造物集那一家，只留本机）：{ on, user, dev, apps: { id: { sig, ts } } }
// ============================================================
(function (g) {
  "use strict";
  const S = v => String(v == null ? "" : v), B = "maker", ST = "x_mkCloud", DAYS = 3, LATER = 45000;
  const pad = n => S(n).padStart(2, "0"), dayOf = t => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const st = () => { const v = loadJSON(ST, null) || {}; if (!v.dev) v.dev = Math.random().toString(36).slice(2, 10); if (!v.apps) v.apps = {}; return v; };
  const put = p => { saveJSON(ST, Object.assign(st(), p)); ping(); };
  const mark = (id, x) => { const v = st(); v.apps = Object.assign({}, v.apps, { [id]: x }); saveJSON(ST, v); ping(); };
  const state = {};   // id → "up" 在传 / "newer" 云上的更新 / "bad" 没传上
  const ping = () => { try { g.dispatchEvent(new CustomEvent("makercloud")); } catch (e) {} };
  const show = (id, s) => { if (s) state[id] = s; else delete state[id]; ping(); };
  const M = () => g.Maker, C = () => g.Cloud;
  const sum = t => { let a = 7; for (let i = 0; i < t.length; i++) a = (a * 31 + t.charCodeAt(i)) | 0; return (a >>> 0).toString(36) + t.length.toString(36); };
  const sigOf = id => { const a = M().appOf(id) || {}; return sum([a.name, a.desc, a.icon].join("|")) + "." + sum(M().htmlOf(id)) + "." + sum(JSON.stringify(M().dataOf(id))); };
  async function zip(t) { const raw = new Blob([t], { type: "application/json" }); if (typeof CompressionStream !== "function") return raw; try { return new Blob([await new Response(raw.stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer()], { type: "application/gzip" }); } catch (e) { return raw; } }
  async function unzip(b) { const u = new Uint8Array(await b.slice(0, 2).arrayBuffer()); return u[0] === 31 && u[1] === 139 ? await new Response(b.stream().pipeThrough(new DecompressionStream("gzip"))).text() : await b.text(); }
  const why = () => C().mediaErr === "nobucket" ? "云上还没建放图片的地方：设置 → 数据 → 云同步，把「建表内容」再跑一次" : "没传上去，看看网络，过会儿再试";
  const send = async (name, blob) => { if (!await C().mediaPut(B, name, blob)) throw new Error(why()); };
  const read = async name => { const b = await C().mediaGet(B, name); if (!b) throw new Error("云上那份没读到，过会儿再试"); return JSON.parse(await unzip(b)); };
  async function names() { const u = C() && C().getUser ? await C().getUser() : null; if (!u) throw new Error("要先登录云同步"); const v = st(); if (v.user !== u.id) { saveJSON(ST, Object.assign(v, { user: u.id, on: v.user ? false : v.on, apps: v.user ? {} : v.apps })); if (v.user && !v.on) ping(); }
    const l = await C().mediaList(B); if (!l) throw new Error(why()); return l; }
  const daysIn = (l, id) => [...l].filter(n => n.indexOf(id + "__d") === 0).map(n => n.slice(id.length + 3, -5)).sort().reverse();
  const packOf = id => { const a = M().appOf(id); return { v: 1, ts: Date.now(), app: a, html: M().htmlOf(id), data: M().dataOf(id) }; };
  let line = Promise.resolve();
  const inLine = f => { const p = line.then(f, f); line = p.catch(() => {}); return p; };
  // 传一个。force＝她看过了，说就用本机这份
  async function upNow(id, force, have) {
    if (!st().on || !M().appOf(id) || !M().htmlOf(id).trim()) return "skip"; const sig = sigOf(id), was = st().apps[id] || {}; if (was.sig === sig && !force) return "same";
    show(id, "up");
    try { const l = have || await names(); if (!st().on) { show(id, ""); return "skip"; } const metaN = id + "__meta.json", nowN = id + "__now.json", meta = l.has(metaN) ? await read(metaN) : null;
      if (meta && meta.sig === sig) { mark(id, { sig, ts: meta.ts }); show(id, ""); return "same"; }
      if (meta && !force && meta.dev !== st().dev && meta.ts > (was.ts || 0)) { show(id, "newer"); return "newer"; }
      // 换天了：云上那份是前一天最后的样子，先留成一份再盖
      if (meta && l.has(nowN) && (force || dayOf(meta.ts) !== dayOf(Date.now()))) { const old = await C().mediaGet(B, nowN); if (!old) throw new Error(why()); const n = id + "__d" + dayOf(meta.ts) + ".json"; await send(n, old); l.add(n); }
      const p = packOf(id); await send(nowN, await zip(JSON.stringify(p))); l.add(nowN);
      await send(metaN, new Blob([JSON.stringify({ id, name: p.app.name, desc: p.app.desc || "", icon: p.app.icon || "", hue: p.app.hue, ts: p.ts, sig, dev: st().dev, imgs: M().picsIn(p.data).length })], { type: "application/json" })); l.add(metaN);
      mark(id, { sig, ts: p.ts }); show(id, ""); for (const d of daysIn(l, id).slice(DAYS)) await C().mediaDel(B, id + "__d" + d + ".json"); return "ok";
    } catch (e) { show(id, "bad"); throw e; }
  }
  const up = (id, force) => inLine(() => upNow(id, force));
  const dirty = new Set(); let tm = 0;
  async function flush() { clearTimeout(tm); tm = 0; const l = [...dirty]; dirty.clear(); for (const id of l) try { await up(id); } catch (e) { dirty.add(id); } }
  // 存了东西就记一笔，歇下来 45 秒再传；切到后台马上传
  function touch(id) { if (!st().on) return; dirty.add(id); clearTimeout(tm); tm = setTimeout(flush, LATER); }
  function scan() { if (!st().on) return Promise.resolve([]); return inLine(async () => { const l = await names(), out = []; for (const a of M().listAll()) try { out.push([a.id, await upNow(a.id, false, l)]); } catch (e) { out.push([a.id, "bad"]); } return out; }); }
  // 云上有哪些
  async function cloud() { const l = await names(), ids = [...l].filter(n => /__meta\.json$/.test(n)).map(n => n.slice(0, -11)), out = []; for (let i = 0; i < ids.length; i += 5) (await Promise.all(ids.slice(i, i + 5).map(id => read(id + "__meta.json").then(m => Object.assign(m, { id, days: daysIn(l, id) }), () => null)))).forEach(m => m && out.push(m)); return out.sort((a, b) => b.ts - a.ts); }
  // 拿回来。本机已经有的：本机那份先存上云，存不上就不动
  function back(id, day) { return inLine(async () => { const l = await names(), p = await read(id + (day ? "__d" + day : "__now") + ".json"); if (!p || !S(p.html).trim() || !p.app || S(p.app.id) !== id || !p.data || typeof p.data !== "object") throw new Error("云上这份不完整，换一天的试试");
      if (M().appOf(id)) { await send(id + "__d" + dayOf(Date.now()) + "L.json", await zip(JSON.stringify(packOf(id)))); }
      M().putBack(p.app, p.html, p.data); const meta = !day && l.has(id + "__meta.json") ? await read(id + "__meta.json").catch(() => null) : null; mark(id, meta ? { sig: sigOf(id), ts: meta.ts } : { sig: "", ts: Date.now() }); show(id, ""); if (day) touch(id); return p.app.name; }); }
  // 从云上删掉：几份都删；本机也没有这个 app 了，它的图一起删
  function wipe(id) { return inLine(async () => { const l = await names(); if (!M().appOf(id) && l.has(id + "__now.json")) { const p = await read(id + "__now.json"); for (const k of M().refsIn(p.data)) await C().mediaDel("selfies", k); } for (const n of [...l].filter(n => n.indexOf(id + "__") === 0)) if (!await C().mediaDel(B, n)) throw new Error(why()); const v = st(); delete v.apps[id]; saveJSON(ST, v); ping(); }); }
  // 图：造物集用到的那些，云上缺几张
  async function lack() { const have = await C().mediaList("selfies"); if (!have) throw new Error(why()); const all = [...new Set(M().listAll().flatMap(a => M().refsIn(M().dataOf(a.id))))]; return { all: all.length, miss: all.filter(k => !have.has(k)) }; }
  async function fill(on) { const { miss } = await lack(); let ok = 0, bad = 0, row = 0; for (const k of miss) { const b = await mediaLocalRead("selfies", k); if (b && b.size && await C().mediaPut("selfies", k, b)) { ok++; row = 0; } else { bad++; if (b && ++row >= 3) throw new Error("传了 " + ok + " 张，" + why()); } on(ok + bad, miss.length); } return { ok, bad }; }
  const setOn = on => { put({ on: !!on }); };
  g.MakerCloud = { st, setOn, up, scan, touch, flush, cloud, back, wipe, lack, fill, state, isOn: () => !!st().on };

  // ───────── 那一页 ─────────
  if (typeof React === "undefined" || !React.useState) return; const { useState, useEffect } = React, h = (...a) => React.createElement(...a), fs = n => "calc(" + n + "px * var(--app-fs, 1))", say = m => g.__toast && g.__toast(m), err = e => say(S(e && e.message || e).slice(0, 120));
  const when = t => { const m = Math.round((Date.now() - t) / 60000), d = new Date(t); return m < 1 ? "刚刚" : m < 60 ? m + " 分钟前" : dayOf(t) === dayOf(Date.now()) ? "今天 " + pad(d.getHours()) + ":" + pad(d.getMinutes()) : (d.getMonth() + 1) + " 月 " + d.getDate() + " 日 " + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  function CloudPage({ c, onBack }) {
    const { Top, css, Face } = g.MakerBits, { Small } = g.MakerHands, [, bump] = useState(0), [list, setList] = useState(null), [bad, setBad] = useState(""), [open, setOpen] = useState(""), [busy, setBusy] = useState(""), [im, setIm] = useState(null), v = st(), apps = M().listAll();
    const load = () => cloud().then(l => { setList(l); setBad(""); }, e => { setList([]); setBad(S(e && e.message || e)); }), pics = () => lack().then(setIm, () => setIm(null));
    useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("makercloud", on); load(); pics(); return () => g.removeEventListener("makercloud", on); }, []);
    const act = (k, f, done) => async () => { if (busy) return; setBusy(k); try { const r = await f(); if (done) say(typeof done === "function" ? done(r) : done); } catch (e) { err(e); } setBusy(""); load(); };
    const row = (key, face, zh, sub, onClick, warn) => h("button", { key, "data-wk": "makerbtn", "data-part": "cloudrow", disabled: !!busy, onClick, className: "active:opacity-70", style: { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 62, padding: "8px 2px", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", color: c.ink, textAlign: "left", fontFamily: F_BODY } }, face, h("span", { style: { flex: 1, minWidth: 0 } }, h("span", { style: { display: "block", fontSize: fs(15), overflowWrap: "anywhere" } }, zh), h("span", { style: { display: "block", marginTop: 2, fontSize: fs(12.5), lineHeight: 1.5, color: warn ? "#a23b34" : c.sub } }, sub)));
    const btn = (k, zh, onClick, main) => h("button", { key: k, "data-wk": "makerbtn", "data-part": k, disabled: !!busy, onClick, style: Object.assign(css.btn(c, main), { width: "100%", minHeight: 46, marginTop: 8, opacity: busy ? .5 : 1 }) }, zh);
    const face = a => h(Face, { app: a, size: 42 }), here = id => (list || []).find(x => x.id === id), only = (list || []).filter(x => !apps.some(a => a.id === x.id));
    const more = (id, name, local) => { const m = here(id); return h("div", { key: id + "+", style: { padding: "4px 0 16px", borderBottom: "1px solid " + c.line } },
      local && v.on ? btn("cloudup", state[id] === "newer" ? "用这台手机的，盖掉云上的" : "现在就存一次", act(id, () => up(id, state[id] === "newer"), "存好了"), true) : null,
      m ? [local ? null : btn("cloudback", "拿回来", act(id, () => back(id), n => "「" + n + "」拿回来了，图打开时再一张张取"), true), local ? btn("cloudback", "换成云上的（" + when(m.ts) + "）", () => requestAppConfirm("换成云上的？", "这台手机上的「" + name + "」会换成 " + when(m.ts) + " 存的那份。现在这份会先存到云上，叫「换之前的」，反悔了能换回来。", act(id, () => back(id), "换好了"), "换")) : null,
        m.days.map(d => btn("cloudday", (/L$/.test(d) ? d.slice(5, 10) + " 换之前的那份" : d.slice(5) + " 最后的样子"), () => requestAppConfirm("退回这一份？", local ? "现在这份会先存到云上，反悔了能换回来。" : "拿回来的是那一天最后的样子。", act(id, () => back(id, d), "换好了"), "就要这份", null, { danger: false }))),
        h("button", { "data-wk": "makerbtn", "data-part": "cloudwipe", disabled: !!busy, onClick: () => requestAppConfirm("从云上删掉？", local ? "云上「" + name + "」的几份都删，这台手机上的不动。云存着的话，过会儿会再存一份新的。" : "这台手机上已经没有它了，云上再删就找不回来，它的图也一起删。想留着就先拿回来，在「改一改」里导出一份。", act(id, () => wipe(id), "删掉了"), "删掉"), style: Object.assign(css.link(c), { minHeight: 44 }) }, "从云上删掉")] : null); };
    return h("div", { "data-wk": "makercloud", className: "h-full flex flex-col", style: { background: c.bg, color: c.ink } }, h(Top, { c, zh: "存到云上", onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "16px", paddingBottom: "calc(30px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h(Small, { c }, "代码、存的东西和图，都放进你云同步那边放图片的地方，不占云存档。改了会自己存，留最近三天。换手机登录以后，来这一页拿回来。"),
        bad ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: "#a23b34", lineHeight: 1.6, margin: "6px 0" } }, bad) : null,
        btn("cloudon", v.on ? "自动存：开着" : "开始自动存", () => { if (v.on) { setOn(false); say("不自动存了，云上的还留着"); return; } if (bad && !(list || []).length && /登录|建放/.test(bad)) { say(bad); return; } setOn(true); act("scan", scan, r => { const n = r.filter(x => x[1] === "bad").length; return n ? n + " 个没存上，点它再试" : "都存好了"; })(); }, !v.on),
        im && im.all ? (im.miss.length ? btn("cloudimg", busy.indexOf("img") === 0 ? "在传图 " + busy.slice(4) : "还有 " + im.miss.length + " 张图没上云，现在传", async () => { if (busy) return; setBusy("img"); try { const r = await fill((a, b) => setBusy("img " + a + " / " + b)); say("传好了 " + r.ok + " 张" + (r.bad ? "，" + r.bad + " 张本机也找不到了" : "")); } catch (e) { err(e); } setBusy(""); pics(); }) : h(Small, { c, top: 10 }, "图 " + im.all + " 张，云上都有了")) : null,
        h(Small, { c, top: 8 }, "图多的留意云上还剩多少地方，免费的那种几百张就能占掉一大半。"),
        apps.length ? h("div", { style: { marginTop: 14 } }, apps.map(a => { const s = state[a.id], w = v.apps[a.id], m = here(a.id); return [row(a.id, face(a), a.name, s === "up" ? "在存…" : s === "newer" ? "云上的更新，是别的设备存的。点开挑用哪份" : s === "bad" ? "没存上，点开再试" : m ? "存过，" + when(m.ts) : !list ? "在看…" : v.on ? "还没存" : w ? "云上没有" : "只在这台手机上", () => setOpen(o => o === a.id ? "" : a.id), s === "newer" || s === "bad"), open === a.id ? more(a.id, a.name, true) : null]; })) : null,
        only.length ? h("div", { style: { marginTop: 22 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17) } }, "云上有、这台没有的"), only.map(m => [row(m.id, face(m), m.name, when(m.ts) + (m.imgs ? "，" + m.imgs + " 张图" : ""), () => setOpen(o => o === m.id ? "" : m.id)), open === m.id ? more(m.id, m.name, false) : null])) : null));
  }
  g.MakerCloud.CloudPage = CloudPage;
  // 开着：进造物集过几秒把每一个对一遍，漏传的补上；切走时马上传
  try { setTimeout(() => { scan().catch(() => {}); }, 6000); document.addEventListener("visibilitychange", () => { if (document.hidden) { if (dirty.size) flush(); } else if (dirty.size) touch([...dirty][0]); }); g.addEventListener("online", () => { if (dirty.size) flush(); }); } catch (e) {}
})(window);
