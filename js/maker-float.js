// 浮着的小人（她 2026-12-26「指尖那个小组件有没有办法做成悬浮的然后戳戳也能说话」「可以搞好几个，指尖一个app也能放好几个出来」）
//   造物集的 app 把图和话交过来（qiu.float），这边画、这边答，不跑它的脚本、不花调用。哪一页都浮着，最多 FLOAT_MAX 个。
//   x_mkFloats：[{ id, app, key, name, x, y, s 大小, talk 会不会自己开口 }]；图和话各存各的 x_mkFloat_<id>
//   戳了几下记在 x_mkPokeF_<app>：{ key: 几下 }，app 下次打开用 qiu.pokes() 读走
(function (g) {
  const FLOAT_MAX = 8, LIST = "x_mkFloats", FK = id => "x_mkFloat_" + id, PK = app => "x_mkPokeF_" + app, SIZES = [76, 104, 138];
  const S = v => String(v == null ? "" : v), tell = () => { try { g.dispatchEvent(new Event("makerfloats")); } catch (e) {} };
  const list = () => { const v = loadJSON(LIST, []); return (Array.isArray(v) ? v : []).filter(x => x && x.id); };
  const save = l => { saveJSON(LIST, l); tell(); };
  const idOf = (app, key) => app + "_" + S(key).replace(/[^\w-]/g, "").slice(0, 60);
  // 新来的错开摆，别叠在一起
  function put(app, key, poke, update) {
    const id = idOf(app, key), l = list(), had = l.find(x => x.id === id);
    if (!had && update) return false;
    if (!had && l.length >= FLOAT_MAX) throw new Error("已经浮着 " + FLOAT_MAX + " 个了，先收起来一个");
    if (saveJSON(FK(id), poke) === false) throw new Error("存不下了");
    const W = g.innerWidth || 390, H = g.innerHeight || 800;
    save(had ? l.map(x => x.id === id ? Object.assign({}, x, { name: poke.name, v: Date.now() }) : x) : l.concat({ id, app, key: S(key), name: poke.name, x: l.length % 2 ? 4 : W - SIZES[1], y: Math.max(90, Math.min(H - 220, H * .3 + (l.length % 4) * 96)), s: 1, talk: true, v: Date.now() }));
    return true;
  }
  const drop = id => { save(list().filter(x => x.id !== id)); try { dropStored(FK(id)); } catch (e) {} };
  const patch = (id, p) => save(list().map(x => x.id === id ? Object.assign({}, x, p) : x));
  const dropApp = app => { list().filter(x => x.app === app).forEach(x => drop(x.id)); try { dropStored(PK(app)); } catch (e) {} };
  const takePokes = app => { const v = loadJSON(PK(app), null); if (v) try { dropStored(PK(app)); } catch (e) {} return v && typeof v === "object" ? v : {}; };

  // 这会儿该说的：今天有日子的先说，再是这个钟点的
  function timely(poke, now) {
    const d = now instanceof Date ? now : new Date(), H = d.getHours(), in1 = t => t.from <= t.to ? H >= t.from && H < t.to : H >= t.from || H < t.to;
    const days = (poke.days || []).filter(x => x.m === d.getMonth() + 1 && x.d === d.getDate() && (!x.y || x.y === d.getFullYear())).flatMap(x => x.lines);
    return { days, times: (poke.times || []).filter(in1).flatMap(x => x.lines) };
  }
  const one = (a, last) => { const r = a.filter(x => x !== last), l = r.length ? r : a; return l[Math.floor(Math.random() * l.length)] || ""; };
  // 戳在哪儿：给了框的按框算，好几个框里认最小的；只给了点的认最近的
  function spotAt(poke, u, v, ar) {
    let best = -1, bd = 9, area = 9;
    poke.spots.forEach((s, i) => { const d = Math.hypot(Math.max(0, Math.abs(s.x - u) - (s.w || 0) / 2) * ar, Math.max(0, Math.abs(s.y - v) - (s.h || 0) / 2)), a = (s.w || 0) * (s.h || 0); if (d < bd - .004 || (Math.abs(d - bd) <= .004 && a < area)) { bd = d; best = i; area = a; } });
    return best;
  }
  function answer(poke, spot, n, now, last) {
    if (n >= 6 && poke.lines.length) return one(poke.lines, last);
    const t = timely(poke, now), r = Math.random();
    if (t.days.length && r < .4) return one(t.days, last);
    if (t.times.length && r < .62) return one(t.times, last);
    const L = spot >= 0 ? poke.spots[spot].lines : [];
    return one(L.length ? L : t.times.length ? t.times : poke.lines, last);
  }
  const aside = (poke, now, last) => { const t = timely(poke, now); return one(t.days.length && Math.random() < .5 ? t.days : (poke.idle || []).concat(t.times), last); };

  // 溜达到哪儿（她 2026-12-26「要！可以溜达」）：主屏上满屏走，别的页只在她放的那块附近转，不走到正看的字上去
  function stroll(from, home, W, H, wide, rnd) {
    const r = rnd || Math.random, rx = wide ? W : 90, ry = wide ? 150 : 46; let x = from.x, y = from.y;
    for (let i = 0; i < 8; i++) { const d = 50 + r() * (wide ? 150 : 70); x = Math.max(home.x - rx, Math.min(home.x + rx, from.x + (r() < .5 ? -d : d))); y = Math.max(home.y - ry, Math.min(home.y + ry, from.y + (r() - .5) * (wide ? 90 : 40))); x = Math.max(0, Math.min(W, x)); y = Math.max(48, Math.min(H, y)); if (Math.abs(x - from.x) > 34) break; }
    return { x: Math.round(x), y: Math.round(y) };
  }
  g.MakerFloats = { stroll, FLOAT_MAX, list, put, drop, patch, dropApp, takePokes, idOf, timely, spotAt, answer, aside, pokeOf: id => loadJSON(FK(id), null) };
  if (typeof React === "undefined" || !React.useState) return;
  const { useState, useEffect, useRef } = React, h = React.createElement, fs = n => "calc(" + n + "px * var(--app-fs, 1))";

  function Float({ f, now, onOpen, shy, chatty, wide }) {
    const poke = React.useMemo(() => loadJSON(FK(f.id), null), [f.id, f.v]), el = useRef(null), img = useRef(null), dr = useRef(null), mem = useRef({ n: 0, t: 0, say: "", hide: 0 });
    const [pos, setPos] = useState({ x: f.x, y: f.y }), [say, setSay] = useState(""), [menu, setMenu] = useState(false), [ar, setAr] = useState(.6);
    const H = SIZES[f.s] || SIZES[1], W = poke && poke.stand ? Math.round(H * ar) : Math.round(H * .8), hh = poke && poke.stand ? H : W;
    const clear = typeof useFloatKeepClear === "function" ? useFloatKeepClear() : 0, fit = p => ({ x: Math.max(0, Math.min(g.innerWidth - W, p.x)), y: Math.max(48, Math.min(g.innerHeight - hh - 10 - Math.min(clear, g.innerHeight - 200), p.y)) });
    // 放哪儿就停哪儿，不往边上吸（她 2026-12-26「能不能不靠边啊，跟小世界那个一样可以屏幕自由动」）
    const side = pos.x + W / 2 < g.innerWidth / 2 ? "l" : "r";
    useEffect(() => { const on = () => setPos(p => fit(p)); on(); g.addEventListener("resize", on); return () => g.removeEventListener("resize", on); }, [W, hh, clear]);
    useEffect(() => () => clearTimeout(mem.current.hide), []);
    // 自己走走：一摇一摆挪过去；一碰就停在当场。只在内存里挪，她亲手放的那个地方不改
    const at = useRef(pos), run = useRef(null), still = useRef({}); at.current = pos; still.current = { say, shy, menu };
    const walk = f.walk == null ? !!(poke && poke.stand) : !!f.walk;
    const halt = () => { const a = run.current; if (!a || !el.current) return; run.current = null; const r = el.current.getBoundingClientRect(), q = { x: r.left, y: r.top }; el.current.style.left = q.x + "px"; el.current.style.top = q.y + "px"; a.go.onfinish = null; a.go.cancel(); if (a.sway) a.sway.cancel(); at.current = q; setPos(q); };
    useEffect(() => {
      if (!walk || shy || menu || !poke || (g.matchMedia && g.matchMedia("(prefers-reduced-motion:reduce)").matches)) { halt(); return; }
      let tm = 0; const later = ms => { tm = setTimeout(step, ms); };
      const step = () => {
        const e = el.current; if (!e || !e.animate || document.hidden || dr.current || run.current || still.current.say) { later(5000); return; }
        const from = at.current, to = fit(stroll(from, { x: f.x, y: f.y }, g.innerWidth - W, g.innerHeight - hh - 10, wide)), dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy); if (len < 20) { later(6000); return; }
        const ms = len / 34 * 1000, lean = dx > 0 ? 3 : -3, go = e.animate([{ transform: "none" }, { transform: "translate(" + dx + "px," + dy + "px)" }], { duration: ms, easing: "linear", fill: "forwards" });
        const sway = img.current && img.current.animate([{ transform: "rotate(" + (lean - 4) + "deg)" }, { transform: "translateY(-4px) rotate(" + lean + "deg)" }, { transform: "rotate(" + (lean + 4) + "deg)" }, { transform: "translateY(-4px) rotate(" + lean + "deg)" }, { transform: "rotate(" + (lean - 4) + "deg)" }], { duration: 620, iterations: Infinity });
        run.current = { go, sway }; go.onfinish = () => { halt(); later(9000 + Math.random() * 24000); };
      };
      later(3500 + Math.random() * 7000); return () => { clearTimeout(tm); halt(); };
    }, [walk, shy, menu, wide, f.x, f.y, W, hh]);
    useEffect(() => { if (!menu) return; const off = e => { if (el.current && !el.current.contains(e.target)) setMenu(false); }; document.addEventListener("pointerdown", off, true); return () => document.removeEventListener("pointerdown", off, true); }, [menu]);
    const talk = t => { if (!t) return; const m = mem.current; m.say = t; setSay(t); clearTimeout(m.hide); m.hide = setTimeout(() => setSay(""), 2800 + t.length * 95); };
    useEffect(() => { if (chatty && poke) talk(aside(poke, now(), mem.current.say)); }, [chatty]);
    if (!poke || !poke.image) return null;
    const jump = dir => { const i = img.current; if (i && i.animate) i.animate([{ transform: "none" }, { transform: "scale(1.08,.9) rotate(" + 3 * dir + "deg)" }, { transform: "scale(.95,1.06) rotate(" + -4 * dir + "deg)" }, { transform: "scale(1.02,.98) rotate(" + 1.5 * dir + "deg)" }, { transform: "none" }], { duration: 560, easing: "ease-out" }); };
    const hit = e => {
      const r = img.current.getBoundingClientRect(), k = poke.stand ? { x: 0, y: 0, w: 1, h: 1 } : (() => { const nw = img.current.naturalWidth || 1, nh = img.current.naturalHeight || 1, q = Math.max(r.width / nw, r.height / nh), w = r.width / (nw * q), v = r.height / (nh * q); return { x: (1 - w) * poke.focus[0], y: (1 - v) * poke.focus[1], w, h: v }; })();
      const u = k.x + (e.clientX - r.left) / r.width * k.w, v = k.y + (e.clientY - r.top) / r.height * k.h, m = mem.current, t = Date.now(); m.n = t - m.t < 1300 ? m.n + 1 : 1; m.t = t;
      talk(answer(poke, spotAt(poke, u, v, ar), m.n, now(), m.say)); if (m.n >= 6) m.n = 0; jump(e.clientX - r.left < r.width / 2 ? 1 : -1);
      const c = loadJSON(PK(f.app), null) || {}; c[f.key] = (c[f.key] || 0) + 1; saveJSON(PK(f.app), c);
    };
    const down = e => { if (e.target.closest && e.target.closest("[data-wk=mkfloatmenu]")) return; halt(); const p = { sx: e.clientX, sy: e.clientY, ox: at.current.x, oy: at.current.y, move: false, long: 0 }; dr.current = p; try { el.current.setPointerCapture(e.pointerId); } catch (x) {} p.long = setTimeout(() => { if (dr.current === p && !p.move) { dr.current = null; setSay(""); setMenu(true); } }, 480); };
    const move = e => { const p = dr.current; if (!p) return; const dx = e.clientX - p.sx, dy = e.clientY - p.sy; if (!p.move && Math.abs(dx) + Math.abs(dy) < 8) return; p.move = true; clearTimeout(p.long); p.at = fit({ x: p.ox + dx, y: p.oy + dy }); setPos(p.at); };
    const up = e => { const p = dr.current; if (!p) return; dr.current = null; clearTimeout(p.long); if (e.type === "pointercancel") return; if (p.move) { const q = fit(p.at || pos); setPos(q); patch(f.id, q); return; } if (menu) { setMenu(false); return; } hit(e); };
    const item = (part, zh, fn) => h("button", { key: part, "data-wk": "mkfloatbtn", "data-part": part, onClick: fn, className: "active:opacity-60", style: { display: "block", width: "100%", minHeight: 42, padding: "0 14px", border: "none", borderTop: part === "open" ? "none" : "1px solid rgba(90,60,70,.12)", background: "transparent", textAlign: "left", color: "#3f2b33", fontFamily: F_BODY, fontSize: fs(14), whiteSpace: "nowrap" } }, zh);
    const beside = side === "l" ? { left: "100%", marginLeft: 6 } : { right: "100%", marginRight: 6 }, zoom = poke.stand ? null : 1.55, mid = (pos.x + W / 2) / g.innerWidth;
    return h("div", { ref: el, "data-wk": "mkfloat", "data-side": side, role: "button", "aria-label": "戳一下" + S(f.name), onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onContextMenu: e => e.preventDefault(),
      style: { position: "fixed", left: pos.x, top: pos.y, width: W, height: hh, zIndex: menu ? 47 : 45, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", cursor: "pointer", transition: "opacity .18s", opacity: shy ? .2 : 1, pointerEvents: shy ? "none" : "auto" } },
      h("div", { style: poke.stand ? { width: "100%", height: "100%" } : { width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", border: "3px solid #fff", boxSizing: "border-box", boxShadow: "0 4px 14px rgba(60,30,40,.28)", background: "#f3d9d6" } },
        h("img", { ref: img, src: poke.image, alt: "", draggable: false, onLoad: e => { const i = e.target; if (i.naturalHeight) setAr(Math.max(.35, Math.min(1.3, i.naturalWidth / i.naturalHeight))); }, style: { display: "block", width: "100%", height: "100%", pointerEvents: "none", objectFit: poke.stand ? "contain" : "cover", objectPosition: poke.stand ? "50% 100%" : (poke.focus[0] * 100) + "% " + (poke.focus[1] * 100) + "%", transformOrigin: poke.stand ? "50% 100%" : (poke.focus[0] * 100) + "% " + (poke.focus[1] * 100) + "%", scale: zoom, translate: poke.stand ? "none" : "0 " + Math.max(0, Math.min(13, Math.floor(poke.focus[1] * 55) - 1)) + "%", filter: poke.stand ? "drop-shadow(0 3px 5px rgba(50,25,35,.3))" : "none" } })),
      // 话在头顶；太靠上就放脚下。靠着哪边就从哪边对齐，不伸出屏幕
      say && !shy && !menu ? h("div", { style: Object.assign({ position: "absolute", left: 8 - pos.x, width: g.innerWidth - 16, display: "flex", pointerEvents: "none", boxSizing: "border-box" }, pos.y < 150 ? { top: "100%", marginTop: 6 } : { bottom: "100%", marginBottom: 6 },
        mid < .36 ? { justifyContent: "flex-start", paddingLeft: Math.max(0, pos.x - 8) } : mid > .64 ? { justifyContent: "flex-end", paddingRight: Math.max(0, g.innerWidth - pos.x - W - 8) } : { justifyContent: "center", transform: "translateX(" + Math.round(pos.x + W / 2 - g.innerWidth / 2) + "px)" }) },
        h("div", { "data-wk": "mkfloatsay", style: { maxWidth: 210, padding: "8px 13px", borderRadius: 16, background: "rgba(255,252,250,.97)", color: "#3a2730", boxShadow: "0 4px 16px rgba(60,30,40,.2)", fontFamily: F_BODY, fontSize: fs(13.5), lineHeight: 1.5, overflowWrap: "anywhere" } }, typeof transShow === "function" ? transShow(say) : say)) : null,
      menu ? h("div", { "data-wk": "mkfloatmenu", onPointerDown: e => e.stopPropagation(), onPointerUp: e => e.stopPropagation(), style: Object.assign({ position: "absolute", borderRadius: 16, overflow: "hidden", background: "#fffaf8", boxShadow: "0 8px 28px rgba(60,30,40,.26)", minWidth: 148 }, pos.y > g.innerHeight - 330 ? { bottom: 0 } : { top: 0 }, beside) },
        item("open", "打开" + S((((loadJSON("x_makerApps", []) || []).find(a => a && a.id === f.app)) || {}).name || "它"), () => { setMenu(false); onOpen(f.app); }), f.s < SIZES.length - 1 ? item("big", "大一点", () => patch(f.id, { s: f.s + 1 })) : null, f.s > 0 ? item("small", "小一点", () => patch(f.id, { s: f.s - 1 })) : null,
        item("walk", walk ? "站着别动" : "自己溜达", () => { patch(f.id, { walk: !walk }); setMenu(false); }), item("talk", f.talk ? "别自己说话" : "偶尔自己说句话", () => { patch(f.id, { talk: !f.talk }); setMenu(false); }), item("away", "收起来", () => drop(f.id))) : null);
  }
  // 挂在 App 最外层：打字时变淡、点得穿，正开着的那个 app 自己的小人先让开
  function MakerFloatLayer({ now, hidden, screen, onOpen }) {
    const [, bump] = useState(0), [typing, setTyping] = useState(false), [turn, setTurn] = useState(null);
    useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("makerfloats", on); return () => g.removeEventListener("makerfloats", on); }, []);
    useEffect(() => { const is = () => { const a = document.activeElement; setTyping(!!a && (/^(TEXTAREA|IFRAME)$/.test(a.tagName) || a.isContentEditable || (a.tagName === "INPUT" && !/^(range|checkbox|radio|button|submit|color|file)$/.test(a.type)))); }, later = () => setTimeout(is, 60); document.addEventListener("focusin", later); document.addEventListener("focusout", later); return () => { document.removeEventListener("focusin", later); document.removeEventListener("focusout", later); }; }, []);
    const l = list(), some = l.some(x => x.talk);
    // 隔几分钟随便哪个冒一句；切到后台、打字、藏着的时候不说
    const st = useRef({}); st.current = { typing, hidden };
    useEffect(() => { if (!some) return; let tm = 0; const go = () => { tm = setTimeout(() => { const c = list().filter(x => x.talk); if (c.length && !document.hidden && !st.current.typing && !st.current.hidden) setTurn({ id: c[Math.floor(Math.random() * c.length)].id, t: Date.now() }); go(); }, 150000 + Math.random() * 270000); }; go(); return () => clearTimeout(tm); }, [some]);
    if (hidden || !l.length) return null;
    const open = screen === "maker" ? S(g.__makerOpen) : "";
    return h(React.Fragment, null, l.filter(x => x.app !== open).map(x => h(Float, { key: x.id, f: x, now, onOpen, wide: screen === "home", shy: typing, chatty: turn && turn.id === x.id ? turn.t : 0 })));
  }
  g.MakerFloatLayer = MakerFloatLayer;
})(typeof window !== "undefined" ? window : globalThis);
