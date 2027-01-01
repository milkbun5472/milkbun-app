// ============================================================
// 造物集·伸手的那几样（她 2026-12-23「1-5做一下宝宝」）：给照片、记提醒／写日历、TA念出来、看一眼她的日子、摆到主屏上。
//   都是秋秋机自己画的页，app 只能请她来点；她没点头，什么都不会发生。Runner（maker.js）里接。
// ============================================================
(function (g) {
  "use strict";
  const { useState, useEffect, useRef } = React;
  const h = (...a) => React.createElement(...a);
  const S = v => String(v == null ? "" : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const PHOTO_MAX = 20, SEE_MAX = 9, SAY_MAX = 1500, WIDGET_MAX = 400000;
  const say = m => { if (g.__toast) g.__toast(m); };

  // ───────── 收拾 app 递过来的东西 ─────────
  // 交给模型看的图：只认图片本身，不认网址，也不收图库里别人的记号
  const pics = v => (Array.isArray(v) ? v : v ? [v] : []).map(S).filter(x => /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(x)).slice(0, SEE_MAX);
  const REPEATS = [["none", "不重复"], ["daily", "每天"], ["weekly", "每周"], ["biweekly", "每两周"], ["monthly", "每月"], ["monthlyEnd", "每月最后一天"], ["yearly", "每年"]];
  const pad = n => S(n).padStart(2, "0");
  const ymd = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const dayOk = v => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(S(v)); if (!m) return ""; const d = new Date(+m[1], m[2] - 1, +m[3]); return d.getMonth() === m[2] - 1 && d.getDate() === +m[3] ? ymd(d) : ""; };
  const timeOk = v => { const m = /^(\d{1,2}):(\d{2})/.exec(S(v).trim()); return m && +m[1] < 24 && +m[2] < 60 ? pad(m[1]) + ":" + m[2] : ""; };
  function cleanPlan(kind, o, today) {
    o = o && typeof o === "object" ? o : { title: S(o) };
    const title = S(o.title || o.text).replace(/\s+/g, " ").trim().slice(0, 40); if (!title) throw new Error(kind === "event" ? "没说是什么安排" : "没说要提醒什么");
    const rp = REPEATS.some(x => x[0] === o.repeat) ? o.repeat : "none";
    return { title, date: dayOk(o.date) || ymd(today), time: timeOk(o.time), end: timeOk(o.end), repeat: kind === "event" && rp === "daily" ? "none" : rp, place: kind === "event" ? S(o.place).trim().slice(0, 40) : "", note: S(o.note).trim().slice(0, 120) };
  }
  // 主屏上那一小块：只留画面。脚本、外链、能跳走的都摘掉（那边的小窗也不让跑脚本、没有网）
  function cleanWidget(html) {
    let t = S(html).trim(); if (!t) throw new Error("没给要摆上去的画面");
    t = t.replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, "").replace(/<(iframe|object|embed|form)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<\/?(?:meta|base|link|iframe|object|embed|form|html|head|body|title)\b[^>]*>/gi, "").replace(/<!doctype[^>]*>/gi, "");
    if (t.length > WIDGET_MAX) throw new Error("摆到主屏上的那一块太大了，图缩小一点"); if (!t.trim()) throw new Error("没给要摆上去的画面");
    return t;
  }
  // 能直接戳的摆件（她 2026-12-25「放到主屏幕的摆件然后可以也直接戳」）：app 只交图和字，动作由秋秋机自己画——照旧不让它的脚本上主屏
  const POKE_MAX = 900000;
  function cleanPoke(o) {
    o = o && typeof o === "object" ? o : {}; const image = pics([o.image])[0]; if (!image) throw new Error("摆件要给一张图片"); if (image.length > POKE_MAX) throw new Error("摆件的图太大了，缩小一点");
    const n = v => Math.max(0, Math.min(1, Number(v) || 0)), lines = v => (Array.isArray(v) ? v : v ? [v] : []).map(x => S(x).replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean).slice(0, 16);
    // 看时候说的（浮着的小人用）：times 是几点到几点，days 是哪一天，idle 是没人戳时自己冒的
    const num = (v, a, b) => Math.max(a, Math.min(b, Math.round(Number(v) || 0))), more = {};
    if (Array.isArray(o.times)) more.times = o.times.slice(0, 12).map(x => ({ from: num(x && x.from, 0, 24), to: num(x && x.to, 0, 24), lines: lines(x && x.lines) })).filter(x => x.lines.length);
    if (Array.isArray(o.days)) more.days = o.days.slice(0, 120).map(x => ({ y: num(x && x.y, 0, 9999), m: num(x && x.m, 1, 12), d: num(x && x.d, 1, 31), lines: lines(x && x.lines) })).filter(x => x.lines.length);
    if (o.idle) more.idle = lines(o.idle);
    // 别的样子（睡着、生气、开心、坐着）和碰上什么事说什么（开始听歌、隔了好久回来、在哪一页）
    if (o.poses && typeof o.poses === "object") { const p = {}; ["sleep", "mad", "happy", "sit", ...Array.from({ length: 12 }, (_, i) => "own" + (i + 1))].forEach(k => { const u = o.poses[k] && pics([o.poses[k]])[0]; if (u && u.length <= POKE_MAX) p[k] = u; }); if (Object.keys(p).length) more.poses = p; }
    if (o.on && typeof o.on === "object") { const p = {}; ["song", "back", "low", "long", "read", "study", "ledger", "forum", "takeout", "shop", "camera", "wake"].forEach(k => { const l = lines(o.on[k]); if (l.length) p[k] = l; }); if (Object.keys(p).length) more.on = p; }
    // 脾气和作息（她 2026-12-27「每个角色性格作息不一样的吧」）：全由 app 照这个人写，没给就不睡也不生气
    if (o.tm && typeof o.tm === "object") { const m = o.tm, ok = /^(sleep|mad|happy|sit|own([1-9]|1[0-2]))$/, re = {}; Object.keys(m.react && typeof m.react === "object" ? m.react : {}).slice(0, 24).forEach(k => { const l = (Array.isArray(m.react[k]) ? m.react[k] : []).map(S).filter(x => ok.test(x)); if (/^[a-z]{2,10}$/.test(k) && l.length) re[k] = l.slice(0, 6); });
      const hr = v => Math.max(0, Math.min(24, Number(v) || 0));
      more.tm = { sleep: (Array.isArray(m.sleep) ? m.sleep : []).slice(0, 3).map(x => [hr(x && x[0]), hr(x && x[1])]).filter(x => x[0] !== x[1]), wake: /^(clear|doze|grumpy)$/.test(m.wake) ? m.wake : "clear", mad: num(m.mad, 0, 60), madFor: num(m.madFor || 9, 4, 180), sit: Math.max(0, Math.min(1, Number(m.sit) || 0)), react: re }; }
    return { ...more, image, stand: o.fit === "stand", name: S(o.name).trim().slice(0, 20), focus: Array.isArray(o.focus) ? [n(o.focus[0]), n(o.focus[1])] : [.5, .3], lines: lines(o.lines),
      spots: (Array.isArray(o.spots) ? o.spots : []).slice(0, 24).map(x => ({ x: n(x && x.x), y: n(x && x.y), ...(x && x.w && x.h ? { w: n(x.w), h: n(x.h) } : {}), ...(x && x.sore ? { sore: true } : {}), lines: lines(x && x.lines) })) };
  }
  const LIFE = { calendar: ["日历", "这个月日历上的安排和备忘录里的提醒：日期、时间、叫什么"], weather: ["天气", "今天的天气，不说你在哪儿"], ledger: ["账本", "这个月记账每一类花了多少，不给每一笔"], closet: ["衣柜", "你衣柜里每一身叫什么、什么样"] };
  const lifeKinds = v => { const l = (Array.isArray(v) ? v : v ? [v] : Object.keys(LIFE)).map(S).filter(x => LIFE[x] && x !== "closet"); return [...new Set(l)]; };

  // ───────── 页面的壳：顶栏、滚动区、底下一颗按钮 ─────────
  function Sheet({ c, zh, wk, onBack, ok, onOk, off, children }) {
    const { Top, css } = g.MakerBits;
    return h("div", { "data-wk": wk, className: "flex flex-col", style: { position: "absolute", inset: 0, zIndex: 6, background: c.bg, color: c.ink } },
      h(Top, { c, zh, onBack }), h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "16px" } }, children),
      h("div", { style: { flexShrink: 0, padding: "10px 16px", paddingBottom: "calc(12px + " + COMPOSER_PAD_BOTTOM + ")" } },
        h("button", { "data-wk": "makerbtn", "data-part": "handok", disabled: !!off, onClick: onOk, style: Object.assign(css.btn(c, true), { width: "100%", minHeight: 48, opacity: off ? .45 : 1 }) }, ok)));
  }
  const Small = ({ c, children, top }) => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.6, margin: (top || 0) + "px 0 8px" } }, children);

  // 点了就直接开相册（她 2026-12-24「为啥点选照片不会直接开要跳到这个页面」）：app 在小窗里，自己开不了选择器；
  //   她在小窗里点的那一下，消息一到这边当场替它开。必须在收到消息的那一刻同步开，晚一步浏览器就不认她点过了。
  //   开不出来（浏览器不认）或者她取消了，底下垫着的那一页还在，照旧能自己点、能画。
  function pickNow(many) {
    try { if (navigator.userActivation && !navigator.userActivation.isActive) return null;
      const el = document.createElement("input"), o = { files: null, on: null, drop: () => el.remove() }; el.type = "file"; el.accept = ANY_FILE; el.multiple = !!many; el.style.display = "none";
      el.onchange = () => { o.files = [...(el.files || [])]; el.remove(); if (o.on && o.files.length) o.on(o.files); };
      document.body.appendChild(el); el.click(); return o; } catch (e) { return null; }
  }
  const useEarly = (early, fn) => useEffect(() => { if (!early) return; early.on = fn; if (early.files && early.files.length) fn(early.files); return () => { early.on = null; early.drop(); }; }, []);

  // ───────── 给它照片 ─────────
  const drawn = new Map();   // 每个 app 上一张已经递过去的画，免得下次打开又冒出来
  function PhotoPage({ c, app, req, props, draw, early, onDone }) {
    const max = Math.max(1, Math.min(PHOTO_MAX, Number(req.max) || 1)), [list, setList] = useState([]), [busy, setBusy] = useState(false), ref = useRef(null);
    const add = async l0 => { const files = l0.slice(0, max === 1 ? 1 : max - list.length); if (!files.length) return; setBusy(true); const got = [];
      for (const f of files) try { got.push(await resizeImageFile(f, 1280, .86)); } catch (x) { say("有一张读不出来"); }
      if (max === 1 && got.length) { onDone(got); return; }   // 只要一张的，挑完就给它，不再多点一下
      setBusy(false); setList(l => max === 1 ? got.slice(0, 1).concat(got.length ? [] : l) : l.concat(got).slice(0, max)); };
    useEarly(early, add);
    // 不贴手机里的，现画一张也行（她 2026-12-23「这种不能生图吗」）：画里有谁由她在这儿挑，app 只拿到画好的图。走开了照样画完，回来接着用
    const key = "maker:photo:" + app.id, { css } = g.MakerBits, [ask, setAsk] = useState(() => S(req.ask).slice(0, 600)), [size, setSize] = useState("wide"), [ids, setIds] = useState([]), [err, setErr] = useState(""), box = useRef(null);
    const take = u => { if (!u || drawn.get(key) === u) return; setErr(""); setList(l => l.indexOf(u) >= 0 ? l : max === 1 ? [u] : l.concat([u]).slice(0, max)); };
    const spent = us => { const u = g.BackgroundGeneration.state(key).result; if (u && us.indexOf(u) >= 0) drawn.set(key, u); };   // 用掉了、不要了的才算递过去；画完没用就退出的，下次还在
    const task = g.BackgroundGeneration.useTask(key, take, e => setErr(S(e)));
    useEffect(() => { const s = g.BackgroundGeneration.state(key); if (!s.busy && s.status === "done") take(s.result); }, []);
    useEffect(() => { fitTextarea(box.current, 200); }, [ask]);
    const go = () => { const t = ask.trim(); if (!t) { say("先写要画什么"); return; } setErr(""); draw(key, { ask: t, ids, size }).catch(e => setErr(S(e && e.message || e))); };
    const all = [{ id: "me", name: props.me.name, avatarImage: props.me.avatarImage }].concat(props.allChars.filter(p => !p.npc));
    const n = list.length;
    return h(Sheet, { c, wk: "makerphoto", zh: S(req.title).slice(0, 14) || "选照片", onBack: () => onDone([]), ok: n ? "给它" + (n > 1 ? "这 " + n + " 张" : "这张") : "先选一张", off: !n || busy, onOk: () => { spent(list); onDone(list); } },
      h(Small, { c }, "「" + app.name + "」只拿得到你在这儿选的" + (max > 1 ? "，最多 " + max + " 张" : "这一张") + "。它要给 TA 看的话，照片会交给你的模型。"),
      h("div", { style: { display: "grid", gridTemplateColumns: max === 1 ? "1fr" : "1fr 1fr", gap: 12, marginTop: 14 } },
        list.map((u, i) => h("div", { key: i, style: { position: "relative", background: "#fff", padding: "8px 8px 26px", boxShadow: "0 3px 9px rgba(20,30,40,.22)", transform: "rotate(" + (i % 2 ? 1.1 : -.9) + "deg)" } },
          h("img", { src: u, alt: "", style: { display: "block", width: "100%", aspectRatio: max === 1 ? undefined : "1", maxHeight: max === 1 ? "52vh" : undefined, objectFit: max === 1 ? "contain" : "cover" } }),
          h("button", { "data-wk": "makerbtn", "data-part": "photodrop", "aria-label": "不要这张", onClick: () => { spent([u]); setList(l => l.filter((_, k) => k !== i)); }, style: { position: "absolute", right: 0, bottom: 0, minWidth: 44, minHeight: 30, border: "none", background: "transparent", color: "#5d6c74", fontFamily: F_BODY, fontSize: fs(12.5) } }, "不要"))),
        n < max || max === 1 ? h("button", { "data-wk": "makerbtn", "data-part": "photoadd", disabled: busy, onClick: () => ref.current && ref.current.click(), className: "active:opacity-70", style: { minHeight: n && max === 1 ? 48 : 170, position: "relative", border: "none", background: c.card, color: c.dye, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: F_BODY, fontSize: fs(14) } },
          n && max === 1 ? null : h("svg", { "aria-hidden": "true", width: 30, height: 30, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M4 7h3l1.6-2.4h6.8L17 7h3v12H4zM12 16.2a3.4 3.4 0 100-6.8 3.4 3.4 0 000 6.8z" })),
          busy ? "在读…" : n && max === 1 ? "换一张" : "从手机里选，或者现拍",
          // 虚线自己画：iPhone 上按钮的左右虚线边画不出来
          h("svg", { "aria-hidden": "true", width: "100%", height: "100%", style: { position: "absolute", inset: 0, pointerEvents: "none" } }, h("rect", { x: 1, y: 1, width: "100%", height: "100%", fill: "none", stroke: c.dye, strokeWidth: 1.5, strokeDasharray: "7 5", style: { width: "calc(100% - 2px)", height: "calc(100% - 2px)" } }))) : null),
      n < max || max === 1 ? h("div", { "data-wk": "makerphotodraw", style: { marginTop: 22, background: c.card, border: "1px solid " + c.line, padding: "14px 16px 16px" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17) } }, "或者画一张"),
        h("textarea", { ref: box, "data-wk": "input", "aria-label": "要画什么", value: ask, rows: 2, maxLength: 600, onChange: e => setAsk(e.target.value), placeholder: "画面里有什么，什么画风，还是要像照片", style: Object.assign(css.field(c), { marginTop: 8, background: "transparent" }) }),
        h(Small, { c, top: 12 }, "画里有谁（长相照各自的外貌和参考照，不选就不指定）"),
        h("div", { className: "overflow-x-auto", style: { display: "flex", gap: 12, padding: "4px 3px 6px" } }, all.map(p => { const on = ids.indexOf(p.id) >= 0;
          return h("button", { key: p.id, "data-wk": "makerpickone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => setIds(l => on ? l.filter(x => x !== p.id) : l.length >= 10 ? l : l.concat([p.id])), style: { flexShrink: 0, width: 58, background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
            h("div", { style: { display: "inline-block", padding: 2, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, h(Avatar, { character: p, size: 42 })), h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.remark || p.name)); })),
        h("div", { style: { display: "flex", gap: 8, marginTop: 10 } }, [["wide", "横"], ["square", "方"], ["tall", "竖"]].map(x => h("button", { key: x[0], "data-wk": "makerbtn", "data-part": "drawsize", "aria-pressed": size === x[0], onClick: () => setSize(x[0]), style: Object.assign(css.btn(c, size === x[0]), { minWidth: 44, padding: "0 12px", borderWidth: 1 }) }, x[1])),
          h("button", { "data-wk": "makerbtn", "data-part": "photodraw", disabled: task.busy, onClick: go, className: task.busy ? "animate-pulse" : "", style: Object.assign(css.btn(c, true), { flex: 1, padding: "0 8px" }) }, task.busy ? "在画…" : "画出来")),
        err ? h("div", { "data-wk": "makerfail", style: { fontFamily: F_BODY, fontSize: fs(13), color: "#a23b34", marginTop: 10, lineHeight: 1.6, wordBreak: "break-word" } }, "没画成：" + err) : null,
        h(Small, { c, top: 10 }, "花一次生图，要等一两分钟，走开也会画完。")) : null,
      h("input", { ref, type: "file", accept: ANY_FILE, multiple: max > 1, style: { display: "none" }, onChange: e => { const l = [...(e.target.files || [])]; e.target.value = ""; add(l); } }));
  }

  // ───────── 记提醒／写日历：app 起个稿，她改完点了才写进去 ─────────
  function PlanPage({ c, app, kind, init, to, props, onDone }) {
    const ev = kind === "event", { css } = g.MakerBits, [v, setV] = useState(init), [ids, setIds] = useState(to || []), [busy, setBusy] = useState(false);
    const put = k => e => { const x = e.target.value; setV(o => Object.assign({}, o, { [k]: x })); }, ppl = props.allChars.filter(p => !p.npc || ids.indexOf(p.id) >= 0);
    const row = (zh, el) => h("label", { style: { display: "flex", alignItems: "center", gap: 12, minHeight: 52, borderBottom: "1px solid " + c.line, fontFamily: F_BODY, fontSize: fs(14), color: c.sub } }, h("span", { style: { flexShrink: 0, width: 62 } }, zh), el);
    const inp = (k, o) => h("input", Object.assign({ "data-wk": "input", value: v[k], onChange: put(k), style: { flex: 1, minWidth: 0, minHeight: 44, border: "none", outline: "none", background: "transparent", color: c.ink, fontFamily: F_BODY, fontSize: fs(16), textAlign: "left" } }, o));
    const go = async () => { if (busy) return; setBusy(true); try { await (ev ? props.onEvent : props.onRemind)(Object.assign({ app: app.name, ids }, v, { title: v.title.trim(), note: v.note.trim() })); onDone(true); } catch (e) { say(S(e && e.message || e).slice(0, 80)); setBusy(false); } };
    return h(Sheet, { c, wk: "makerplanask", zh: ev ? "写进日历" : "记个提醒", onBack: () => onDone(false), ok: busy ? "在写…" : ev ? "写进日历" : "记下来", off: busy || !v.title.trim() || !v.date, onOk: go },
      h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "14px 16px 4px" } },
        h("input", { "data-wk": "input", "aria-label": "叫什么", value: v.title, maxLength: 40, onChange: put("title"), style: { display: "block", width: "100%", boxSizing: "border-box", minHeight: 44, border: "none", outline: "none", background: "transparent", color: c.ink, fontFamily: F_DISPLAY, fontSize: fs(21) } }),
        row("哪天", inp("date", { type: "date" })), row(ev ? "几点" : "几点", inp("time", { type: "time" })), ev && v.time ? row("到几点", inp("end", { type: "time" })) : null, ev ? row("在哪儿", inp("place", { maxLength: 40, placeholder: "可以空着" })) : null, row("备注", inp("note", { maxLength: 120, placeholder: "可以空着" }))),
      h(Small, { c, top: 18 }, "多久一次"),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } }, REPEATS.filter(x => !ev || x[0] !== "daily").map(x => { const on = v.repeat === x[0]; return h("button", { key: x[0], "data-wk": "makerbtn", "data-part": "repeat", "aria-pressed": on, onClick: () => setV(o => Object.assign({}, o, { repeat: x[0] })), style: Object.assign(css.btn(c, on), { padding: "0 12px", fontSize: fs(13), borderWidth: 1 }) }, x[1]); })),
      ev ? h(Small, { c, top: 18 }, "写进你自己的日历，看得到你日历的人也会知道。以后在日历里改、删。")
        : [h(Small, { key: "t", c, top: 18 }, v.time ? "到点弹一下。秋秋机没开着的时候弹不出来，三个小时以内打开会补一下。在备忘录里改、删。" : "没填几点，就只记在备忘录里那一天，不会弹。"),
          ppl.length ? h(Small, { key: "w", c, top: 14 }, "让谁也知道（不选就只有你自己）") : null,
          h("div", { key: "g", style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(68px, 1fr))", gap: "14px 6px" } }, ppl.map(p => { const on = ids.indexOf(p.id) >= 0;
            return h("button", { key: p.id, "data-wk": "makerpickone", "data-on": on ? "1" : "0", "aria-pressed": on, onClick: () => setIds(l => on ? l.filter(x => x !== p.id) : l.concat([p.id])), style: { background: "transparent", border: "none", padding: 0, textAlign: "center", color: c.ink } },
              h("div", { style: { display: "inline-block", padding: 3, borderRadius: "50%", boxShadow: on ? "0 0 0 2.5px " + c.dye : "none" } }, h(Avatar, { character: p, size: 46 })), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.remark || p.name)); }))]);
  }

  // ───────── 花钱、退钱、收钱（她 2026-12-31「但是她们做那种订酒店之类的话」）─────────
  //   app 自己动不了钱：每一笔都弹这一页，她点了才算。付多少不设上限；退只能退在这个 app 付过的；app 给她发钱也不设上限（她 2026-12-31「都是虚拟钱了」）。
  //   每个 app 一本小账 x_makerMoney = { [app id]: [{ id, ts, kind: pay|earn, title, amount, by, back }] }，金额一律是钱包里的那种钱
  const FX = { CNY: 1, USD: 7.1, EUR: 7.8, GBP: 9.1, JPY: .047, KRW: .0051, HKD: .91, TWD: .22, CAD: 5.2, AUD: 4.7, SGD: 5.4, THB: .21 }, r2 = n => Math.round(Number(n) * 100) / 100, MONEY = "x_makerMoney";
  const moneyLog = id => { const l = (loadJSON(MONEY, {}) || {})[id]; return Array.isArray(l) ? l : []; };
  const moneyPut = (id, l) => { const all = Object.assign({}, loadJSON(MONEY, {})); all[id] = l.slice(0, 400); saveJSON(MONEY, all); };
  function cleanMoney(kind, id, o) {
    o = o && typeof o === "object" ? o : {}; const title = S(o.title).replace(/\s+/g, " ").trim().slice(0, 40), note = S(o.note).trim().slice(0, 200);
    if (kind === "refund") { const x = moneyLog(id).find(y => y.kind === "pay" && y.id === S(o.id)); if (!x) throw new Error("没有这一笔付款，退不了"); const left = r2(x.amount - (x.back || 0)); if (left <= 0) throw new Error("这一笔已经全退过了"); const n = o.amount == null ? left : r2(Number(o.amount) * (x.rate || 1)); if (!(n > 0)) throw new Error("没说退多少"); return { kind, id: x.id, title: title || x.title, note, amount: Math.min(left, n), by: x.by, paid: x.amount }; }
    const cur = S(o.currency || "CNY").trim().toUpperCase(), rate = FX[cur], raw = Number(o.amount); if (!title) throw new Error(kind === "pay" ? "没说买的是什么" : "没说这笔钱是什么"); if (!rate) throw new Error("不认识这种钱：" + cur.slice(0, 8)); if (!(raw > 0) || !isFinite(raw)) throw new Error("金额不对"); const amount = r2(raw * rate); if (!(amount > 0) || amount > 1e8) throw new Error("金额不对");
    return { kind, title, note, amount, rate, was: cur === "CNY" ? "" : raw.toLocaleString("en-US") + " " + cur };
  }
  // 点了以后记进这个 app 的小账；返回给 app 的只有这一笔，余额不给
  function moneyDone(id, v, by) { const l = moneyLog(id);
    if (v.kind === "refund") { moneyPut(id, l.map(x => x.id === v.id ? Object.assign({}, x, { back: r2((x.back || 0) + v.amount) }) : x)); return { id: v.id, amount: v.amount }; }
    const x = { id: v.kind + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(), kind: v.kind, title: v.title, amount: v.amount }; if (v.kind === "pay") Object.assign(x, { by: by || "me", rate: v.rate, back: 0 }); moneyPut(id, [x, ...l]); return { id: x.id, amount: x.amount }; }
  // 真去动钱的那一下：付款页和「以后不用问」共用
  const moneyGo = (M, app, v, by) => { const o = { amount: v.amount, title: v.title, app: app.name, by: v.kind === "refund" ? v.by : by }; if ((v.kind === "pay" ? M.pay(o) : v.kind === "refund" ? M.refund(o) : M.earn(o)) === false) throw new Error("没付成"); return moneyDone(app.id, v, by); };
  // 她给过「以后不用问」的 app：直接走，弹一句；钱不够、卡没了就返回 null，照旧弹页。十秒里连着动八笔以上多半是它写坏了在打转，也弹页
  const fast = {};
  function moneyFast(M, app, v, how) {
    if (!how) return null; const now = Date.now(), l = fast[app.id] = (fast[app.id] || []).filter(t => now - t < 10000); if (l.length >= 8) return null;
    if (v.kind === "pay") { const card = how === "me" ? null : M.cards().find(x => x.charId === how); if ((how === "me" ? M.spendable() : card ? card.remain : -1) < v.amount) return null; }
    const r = moneyGo(M, app, v, how); l.push(now); say(v.kind === "pay" ? "付了 " + yuan(v.amount) + "：" + v.title : v.kind === "refund" ? "退回来 " + yuan(v.amount) + "：" + v.title : "收到 " + yuan(v.amount) + "：" + v.title); return r;
  }
  const yuan = n => "¥" + r2(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
  function MoneyPage({ c, app, v, props, onDone }) {
    const M = props.money, pay = v.kind === "pay", back = v.kind === "refund", cards = pay ? M.cards() : [], have = r2(M.spendable()), [by, setBy] = useState("me"), [busy, setBusy] = useState(false), [free, setFree] = useState(false), card = cards.find(x => x.charId === by), room = by === "me" ? have : card ? card.remain : 0, poor = pay && room < v.amount;
    const kin = back && v.by !== "me" ? props.allChars.find(p => p.id === v.by) : null, once = useRef(false);
    const go = () => { if (once.current || poor) return; once.current = true; setBusy(true); try { const r = moneyGo(M, app, v, by); onDone(Object.assign(r, { free: free ? by : "" })); } catch (e) { once.current = false; say(S(e && e.message || e).slice(0, 80)); setBusy(false); } };
    const row = (id, zh, sub, off) => { const on = by === id; return h("button", { key: id, "data-wk": "makerpayby", "data-on": on ? "1" : "0", "aria-pressed": on, disabled: off, onClick: () => setBy(id), style: { display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 58, padding: "8px 2px", border: "none", borderBottom: "1px solid " + c.line, background: "transparent", color: c.ink, textAlign: "left", opacity: off ? .45 : 1 } },
      h("span", { "aria-hidden": "true", style: { flexShrink: 0, width: 20, height: 20, boxSizing: "border-box", borderRadius: 10, border: on ? "6px solid " + c.dye : "1.5px solid " + c.sub } }), h("span", { style: { flex: 1, minWidth: 0 } }, h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(15.5) } }, zh), h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginTop: 2 } }, sub))); };
    return h(Sheet, { c, wk: "makermoney", zh: pay ? "付款" : back ? "退款" : "收钱", onBack: () => onDone(false), ok: busy ? "等一下…" : poor ? (by === "me" ? "余额不够" : "额度不够") : (pay ? "付 " : back ? "收下退款 " : "收下 ") + yuan(v.amount), off: busy || poor, onOk: go },
      h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "22px 18px 18px", textAlign: "center" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: c.sub } }, "「" + app.name + "」" + (app.src === "mine" ? "" : " · 别人做的 app")),
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(40), lineHeight: 1.25, margin: "8px 0 4px", overflowWrap: "anywhere" } }, (pay ? "" : "+ ") + yuan(v.amount)),
        v.was ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, marginBottom: 6 } }, "原价 " + v.was + "，按大概的汇率折的") : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(16.5), lineHeight: 1.5, overflowWrap: "anywhere" } }, typeof transShow === "function" ? transShow(v.title) : v.title),
        v.note ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: c.sub, lineHeight: 1.6, marginTop: 8, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, typeof transShow === "function" ? transShow(v.note) : v.note) : null),
      pay ? [h(Small, { key: "t", c, top: 20 }, "用什么付"), row("me", "我的钱包", poor && by === "me" ? "还能花 " + yuan(have) + "，差 " + yuan(v.amount - have) : have >= v.amount ? "付完还能花 " + yuan(have - v.amount) : "还能花 " + yuan(have)),
        ...cards.map(x => row(x.charId, x.name + "的亲属卡", "还能刷 " + yuan(x.remain) + (x.remain < v.amount ? "，不够" : "，花的是TA的钱，TA会看到这一笔"), x.remain < v.amount)), h(Small, { key: "e", c, top: 16 }, by === "me" ? "点了才扣，钱包账单里记一笔。" : "点了才扣，记在TA那张卡的账单里。")]
        : h(Small, { c, top: 18 }, back ? (v.by === "me" ? "退回你的钱包。" : "当时刷的是" + (kin ? kin.remark || kin.name : "TA") + "的亲属卡，钱退回TA账上，额度也还回去。") + (v.amount < v.paid ? "这一笔当时付了 " + yuan(v.paid) + "。" : "") : "点了才进账，记进你的钱包账单。"),
      h("div", { "data-wk": "makermoneyfree", style: { display: "flex", alignItems: "center", gap: 14, minHeight: 60, marginTop: 14, borderTop: "1px solid " + c.line, paddingTop: 10 } }, h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(15) } }, "以后不用问我"), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: c.sub, lineHeight: 1.5, marginTop: 2 } }, "「" + app.name + "」付款、退款、给钱都直接走，只弹一句。" + (pay && by !== "me" && card ? "付款都刷" + card.name + "的卡。" : "") + "在「改一改」里能收回。")), h(Toggle, { on: free, onChange: () => setFree(x => !x) }))); }

  // ───────── 摆到主屏上：先看清楚长什么样 ─────────
  const SIZES = [["short", "2 × 1", 2, 1], ["square", "2 × 2", 2, 2], ["wide", "4 × 1", 4, 1], ["large", "4 × 2", 4, 2]];
  function WidgetPage({ c, app, html, poke, size, onDone }) {
    const { css } = g.MakerBits, [k, setK] = useState(size), s = SIZES.find(x => x[0] === k) || SIZES[1];
    return h(Sheet, { c, wk: "makerwidget", zh: "摆到主屏", onBack: () => onDone(""), ok: "摆上去", onOk: () => onDone(k) },
      h(Small, { c }, poke ? "摆在主屏上直接戳，戳不同的地方反应不一样。点右上角的小箭头打开「" + app.name + "」。" : "摆在主屏上不用点开就看得见，点它就打开「" + app.name + "」。画面由这个 app 自己换。"),
      h("div", { style: { display: "flex", justifyContent: "center", alignItems: "center", minHeight: 230, margin: "10px 0 18px", background: "repeating-linear-gradient(45deg, " + c.line + " 0 1px, transparent 1px 9px)" } },
        h("div", { style: { width: s[2] === 4 ? "100%" : "50%", height: s[3] * 86, borderRadius: 17, overflow: "hidden", boxShadow: "0 5px 16px rgba(20,30,40,.25)" } }, poke ? h(g.HomePokeFace, { poke }) : h(g.HomeAppFace, { html }))),
      h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } }, SIZES.map(x => h("button", { key: x[0], "data-wk": "makerbtn", "data-part": "wsize", "aria-pressed": x[0] === k, onClick: () => setK(x[0]), style: css.btn(c, x[0] === k) }, x[1]))),
      h(Small, { c, top: 16 }, "长按它能挪、改大小、从主屏拿掉。"));
  }

  // ───────── TA念出来：一次一段；iOS 不让自己响的时候，小条变成一颗「点这里听」 ─────────
  function useVoice() {
    const [st, setSt] = useState(null), cur = useRef({ n: 0, aud: null, end: null });
    const stop = v => { const x = cur.current; x.n++; if (x.aud) try { x.aud.pause(); } catch (e) {} const end = x.end; x.aud = x.end = null; setSt(null); if (end) end(!!v); };
    useEffect(() => () => stop(false), []);
    // quiet＝app 里开着「自动念」：一句接一句地念，不把「在念」那条顶出来（每次都顶，小窗就一缩一缩的）；苹果要点一下才肯出声时照样摆出来，
    //   点过的那个播放器留着接着用，后面几句就不用再点
    // 对口型（她 2026-12-30「能不能实现立绘对口型之类的」）：整段音频先离线解出来，算好每 40 毫秒多响，放到哪儿就报到哪儿。只报 0 到 1 的一个数，不碰正在放的那只播放器
    const lipsOf = (x, level) => { let env = null, tm = 0, was = -1, n = 0; const say = v => { v = Math.round(v * 20) / 20; if (v !== was) { was = v; try { level(v); } catch (e) {} } };
      const load = async blob => { const me = ++n; env = null; try { const v = await g.LookTalk.envOf(blob); if (me === n) env = v; } catch (e) {} };
      tm = setInterval(() => { const a = x.aud; say(env && a && !a.paused && !a.ended ? env[Math.floor((a.currentTime + .05) / .04)] || 0 : 0); }, 45);
      return { load, end: () => { clearInterval(tm); n++; say(0); } }; };
    const speak = async (char, text, emo, gate, quiet, level) => {
      stop(false); const x = cur.current, me = x.n, live = () => cur.current.n === me, name = char.remark || char.name, vid = S(char.voiceId).trim(), opt = emo ? { emo } : {};
      const wake = () => { const a = new Audio(); a.play().catch(() => {}); x.aud = a; return a; }, bar = v => { if (!quiet) setSt(v); }; let aud = quiet && x.keep ? (x.aud = x.keep) : wake();
      if (!(await ttsCached(text, vid, opt))) await gate(); if (!live()) return false;
      bar({ name, s: "gen" });
      const lips = typeof level === "function" ? lipsOf(x, level) : null;
      return new Promise((ok0, no0) => { const ok = v => { if (lips) lips.end(); ok0(v); }, no = e => { if (lips) lips.end(); no0(e); }; x.end = ok;
        const run = () => ttsPlayStream(aud, text, vid, opt, { live, onPiece: lips ? lips.load : null, onStart: () => { if (live()) { if (quiet) setSt(null); else setSt({ name, s: "on" }); } } }).then(() => { if (live()) stop(true); }, e => { if (!live()) return;
          if (e && e.name === "NotAllowedError") { setSt({ name, s: "tap", go: () => { aud = x.keep = wake(); setSt({ name, s: "gen" }); run(); } }); return; }
          x.end = null; stop(false); no(e); });
        run(); });
    };
    return { st, speak, stop };
  }
  function VoiceBar({ c, st, onStop, low }) {
    if (!st) return null; const tap = st.s === "tap";
    return h("div", { "data-wk": "makervoice", "data-state": st.s, style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 10, padding: "4px 14px", paddingBottom: low ? "calc(4px + " + COMPOSER_PAD_BOTTOM + ")" : 4, background: c.card, borderTop: "1px solid " + c.line, color: c.ink, fontFamily: F_BODY, fontSize: fs(13.5) } },
      h("span", { "aria-hidden": "true", className: tap ? "" : "animate-pulse", style: { display: "flex", alignItems: "center", gap: 3, height: 18 } }, [8, 16, 11, 18, 7].map((n, i) => h("i", { key: i, style: { width: 3, height: tap ? 4 : n, background: c.dye } }))),
      tap ? h("button", { "data-wk": "makerbtn", "data-part": "voicetap", onClick: st.go, style: { flex: 1, minHeight: 44, border: "none", background: "transparent", color: c.dye, textAlign: "left", fontFamily: F_BODY, fontSize: fs(14), fontWeight: 600 } }, "点这里听" + st.name + "念")
        : h("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, st.name + (st.s === "gen" ? "清了清嗓子…" : "在念")),
      h("button", { "data-wk": "makerbtn", "data-part": "voicestop", onClick: onStop, style: { minWidth: 52, minHeight: 44, border: "none", background: "transparent", color: c.sub, fontFamily: F_BODY, fontSize: fs(13.5) } }, tap ? "算了" : "停"));
  }

  g.MakerHands = { Sheet, Small, pickNow, useEarly, pics, cleanPlan, cleanWidget, cleanPoke, LIFE, lifeKinds, SIZES, PhotoPage, PlanPage, WidgetPage, MoneyPage, cleanMoney, moneyDone, moneyFast, moneyLog, useVoice, VoiceBar, SAY_MAX };
})(window);
