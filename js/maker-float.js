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
  // 让他们聊天（她 2026-12-26「怎么让他们聊天啊」「三个人之类的呢」）：对话由 app 提前备好交过来，凑到一起就放一段，不花调用
  //   x_mkChat_<app>：{ "甲的key|乙的key"（排过序，二到四个人）: [{ n 放过几遍, l: [[谁的key, 说什么]] }] }
  const CK = app => "x_mkChat_" + app, CHAT_MAX = 120, chatKey = ks => [...new Set((ks || []).map(S).filter(Boolean))].sort().join("|");
  function setChats(app, who, rows) {
    const k = chatKey(who), ks = k.split("|"), all = loadJSON(CK(app), null) || {}; if (ks.length < 2 || ks.length > 4) throw new Error("聊天要两到四个人");
    const old = new Map((all[k] || []).map(x => [JSON.stringify(x.l), x.n || 0]));
    const l = (Array.isArray(rows) ? rows : []).map(r => (Array.isArray(r) ? r : []).map(x => x && [S(x.k), S(x.s).replace(/\s+/g, " ").trim().slice(0, 160)]).filter(x => x && ks.includes(x[0]) && x[1]).slice(0, 12)).filter(r => r.length > 1 && new Set(r.map(x => x[0])).size > 1).slice(-CHAT_MAX).map(x => ({ n: old.get(JSON.stringify(x)) || 0, l: x }));
    if (l.length) all[k] = l; else delete all[k];
    if (saveJSON(CK(app), all) === false) throw new Error("存不下了"); return l.length;
  }
  // 放得最少的先放；一样少就照写的先后，后面的常接着前面的事往下说
  // 这段话只在什么钟点说得通（她 2026-12-27「大晚上的说下午吗」）：话里提到早上、下午、晚上的，只在那个时候放
  const TIMES = [[/早上|早安|早晨|清晨|清早|大早|早饭|早餐|早点铺|おはよう|good\s*mor(?:ning|row|n)\b/i, 5, 11], [/中午|正午|午饭|午餐|午休|お昼/, 11, 14], [/下午|午后|afternoon|昼過ぎ|昼下がり/i, 12, 18], [/傍晚|黄昏|日落|夕方|\bdusk\b/i, 16, 20], [/晚上|今晚|晚饭|晚餐|晚安|夜宵|こんばんは|おやすみ|今夜|good\s*(?:evening|night)|tonight/i, 17, 5], [/半夜|深夜|凌晨|三更|大晚上|夜中|midnight/i, 21, 5]];
  function chatFits(l, hour) {
    const t = l.map(x => x[1]).join("\n").replace(/(?:明天|昨天|后天|前天|每天|天天|昨|明|改天|哪天|下次|上次|上回|周[一二三四五六日末])(?:的|个)?(?:一大早|早上|早晨|早|晚上|晚|下午|中午|半夜|凌晨|傍晚)/g, ""), hit = TIMES.filter(x => x[0].test(t)); if (!hit.length || !Number.isFinite(hour)) return true;
    const ok = (x, h) => x[1] < x[2] ? h >= x[1] && h < x[2] : h >= x[1] || h < x[2], H = Math.floor(hour), both = Array.from({ length: 24 }, (_, h) => h).some(h => hit.every(x => ok(x, h))); return both ? hit.every(x => ok(x, H)) : hit.some(x => ok(x, H));
  }
  function nextChat(app, key, hour) { const all = loadJSON(CK(app), null) || {}, l = (all[key] || []).filter(x => chatFits(x.l, hour) && !x.l.some(y => MARK.test(y[1]))); if (!l.length) return null; const m = Math.min(...l.map(x => x.n || 0)), x = l.find(x => (x.n || 0) === m); x.n = m + 1; saveJSON(CK(app), all); return x.l; }
  const gap = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h));
  // 凑没凑齐：里头每个人都挨着另一个，连成一堆。boxes：{ key: {x,y,w,h} }
  function together(ks, boxes, near) { if (ks.some(k => !boxes[k])) return false; const seen = new Set([ks[0]]), q = [ks[0]]; while (q.length) { const a = q.pop(); ks.forEach(b => { if (!seen.has(b) && gap(boxes[a], boxes[b]) <= near) { seen.add(b); q.push(b); } }); } return seen.size === ks.length; }
  // 往一块儿走：站成一排，不出屏；人多站不下就挨紧一点
  function lineUp(bs, W) { const w = bs.reduce((n, b) => n + b.w + 6, -6), x0 = Math.max(0, Math.min(W - Math.min(w, W), bs[0].x)), k = w > W ? (W - bs[bs.length - 1].w) / (w - bs[bs.length - 1].w) : 1, foot = bs[0].y + bs[0].h; let x = 0; return bs.map(b => { const o = { x: Math.round(x0 + x * k), y: Math.round(foot - b.h) }; x += b.w + 6; return o; }); }
  const dropApp = app => { try { dropStored(CK(app)); } catch (e) {} list().filter(x => x.app === app).forEach(x => drop(x.id)); try { dropStored(PK(app)); } catch (e) {} };
  // 搬家：小人、话、对话簿换个主人；那边已经浮着同一个的就留在原处
  function adopt(from, to) { let l = list(); l.filter(x => x.app === from).forEach(x => { const id = idOf(to, x.key); if (l.some(y => y.id === id)) return; const p = loadJSON(FK(x.id), null); if (!p || saveJSON(FK(id), p) === false) return; l = l.map(y => y.id === x.id ? Object.assign({}, y, { id, app: to }) : y); try { dropStored(FK(x.id)); } catch (e) {} });
    save(l); const a = loadJSON(CK(from), null); if (a) { const b = loadJSON(CK(to), null) || {}; Object.keys(a).forEach(k => { if (!b[k]) b[k] = a[k]; }); saveJSON(CK(to), b); } }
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

  // 别叠在一起（她 2026-12-27 截图：一个站在另一个身上，话也被挡住）：两块盖住了多少，照小的那块算
  const cover = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h2 = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h2 > 0 ? w * h2 / Math.min(a.w * a.h, b.w * b.h) : 0; };
  const worst = (b, others) => others.reduce((n, o) => Math.max(n, cover(b, o)), 0);
  // 离现在最近的空地；挤得没有空地就挑盖得最少的
  function clearSpot(b, others, W, H) {
    let best = null, top = 48; const xs = [b.x], ys = [b.y]; others.forEach(o => { xs.push(o.x - b.w - 4, o.x + o.w + 4); ys.push(o.y - b.h - 4, o.y + o.h + 4); });
    xs.forEach(x => ys.forEach(y => { const p = { x: Math.max(0, Math.min(W - b.w, x)), y: Math.max(top, Math.min(H - b.h, y)), w: b.w, h: b.h }, bad = worst(p, others), score = (bad < .04 ? 0 : bad * 10000) + Math.hypot(p.x - b.x, p.y - b.y); if (!best || score < best.score) best = { score, x: Math.round(p.x), y: Math.round(p.y) }; }));
    return { x: best.x, y: best.y };
  }
  // 溜达到哪儿（她 2026-12-26「要！可以溜达」）：主屏上满屏走，别的页只在她放的那块附近转，不走到正看的字上去
  function stroll(from, home, W, H, wide, rnd) {
    const r = rnd || Math.random, rx = wide ? W : 90, ry = wide ? 150 : 46; let x = from.x, y = from.y;
    for (let i = 0; i < 8; i++) { const d = 50 + r() * (wide ? 150 : 70); x = Math.max(home.x - rx, Math.min(home.x + rx, from.x + (r() < .5 ? -d : d))); y = Math.max(home.y - ry, Math.min(home.y + ry, from.y + (r() - .5) * (wide ? 90 : 40))); x = Math.max(0, Math.min(W, x)); y = Math.max(48, Math.min(H, y)); if (Math.abs(x - from.x) > 34) break; }
    return { x: Math.round(x), y: Math.round(y) };
  }
  // 碰上什么事说什么（她 2026-12-27「小人知道你在干嘛」）：{歌}{人} 换成正在放的那首
  const fill = (t, v) => S(t).replace(/[{｛]\s*歌\s*[}｝]/g, (v && v.title) || "这首").replace(/[{｛]\s*人\s*[}｝]/g, (v && v.artist) || "这个人");
  // {歌}{人} 只有正在放歌那一组换得了（她 2026-12-27 截图：把「{人}」原样念了出来）：混进别的组里的不说
  const MARK = /[{｛]\s*[歌人]\s*[}｝]/;
  function tidy(p) {
    if (!p) return p; const ok = l => (l || []).filter(x => !MARK.test(x)), g2 = l => (l || []).map(x => ({ ...x, lines: ok(x.lines) })), o = { ...p, lines: ok(p.lines), spots: g2(p.spots) };
    if (p.idle) o.idle = ok(p.idle); if (p.times) o.times = g2(p.times); if (p.days) o.days = g2(p.days); if (p.on) o.on = Object.fromEntries(Object.entries(p.on).map(([k, l]) => [k, k === "song" ? l : ok(l)])); return o;
  }
  // 睡没睡：TA今天的行程写着就照行程，没写才照平时的作息（TA那边的钟点）；没定过作息的不睡
  function asleep(poke, life) {
    if (!poke || !poke.poses || !poke.poses.sleep || !poke.tm) return false; if (life && life.asleep != null) return !!life.asleep;
    const H = life ? life.hour : 12; return poke.tm.sleep.some(([a, b]) => a < b ? H >= a && H < b : H >= a || H < b);
  }
  // 戳到第几下会烦：TA自己的耐心，再按这会儿的关系和心情松一点紧一点；0 是怎么戳都不恼
  const patience = (poke, life) => { const n = poke && poke.tm ? poke.tm.mad : 0; return n ? Math.max(2, Math.round(n * Math.max(.6, Math.min(1.5, (life && life.ease) || 1)))) : 0; };
  g.MakerFloats = { tidy, chatFits, cover, clearSpot, fill, asleep, patience, setChats, nextChat, chatKey, together, lineUp, stroll, FLOAT_MAX, list, put, drop, patch, dropApp, adopt, takePokes, idOf, timely, spotAt, answer, aside, pokeOf: id => loadJSON(FK(id), null) };
  if (typeof React === "undefined" || !React.useState) return;
  const { useState, useEffect, useRef } = React, h = React.createElement, fs = n => "calc(" + n + "px * var(--app-fs, 1))";

  // 气泡点不了，挂不了「译」：备话时带着译文的，直接摆在下面一行
  const zhOf = t => { try { if (localStorage.getItem("x_noTranslate") === "1") return ""; const c = typeof transCacheGet === "function" ? transCacheGet(t) : null; return c && c.zh && c.zh !== t ? (typeof toSimplified === "function" ? toSimplified(c.zh) : c.zh) : ""; } catch (e) { return ""; } };
  function Float({ f, now, onOpen, shy, chatty, wide, live, onBreak, onDrop, onVoice, lifeOf, others }) {
    const poke = React.useMemo(() => tidy(loadJSON(FK(f.id), null)), [f.id, f.v]), el = useRef(null), img = useRef(null), dr = useRef(null), mem = useRef({ n: 0, t: 0, say: "", hide: 0 });
    const [pos, setPos] = useState({ x: f.x, y: f.y }), [say, setSay] = useState(""), [menu, setMenu] = useState(false), [ar, setAr] = useState(.6);
    const H = SIZES[f.s] || SIZES[1], W = poke && poke.stand ? Math.round(H * ar) : Math.round(H * .8), hh = poke && poke.stand ? H : W;
    const clear = typeof useFloatKeepClear === "function" ? useFloatKeepClear() : 0, fit = p => ({ x: Math.max(0, Math.min(g.innerWidth - W, p.x)), y: Math.max(48, Math.min(g.innerHeight - hh - 10 - Math.min(clear, g.innerHeight - 200), p.y)) });
    // 放哪儿就停哪儿，不往边上吸（她 2026-12-26「能不能不靠边啊，跟小世界那个一样可以屏幕自由动」）
    const side = pos.x + W / 2 < g.innerWidth / 2 ? "l" : "r";
    useEffect(() => { const on = () => setPos(p => fit(p)); on(); g.addEventListener("resize", on); return () => g.removeEventListener("resize", on); }, [W, hh, clear]);
    useEffect(() => () => clearTimeout(mem.current.hide), []);
    // 自己走走：一摇一摆挪过去；一碰就停在当场。只在内存里挪，她亲手放的那个地方不改
    const at = useRef(pos), run = useRef(null), still = useRef({}); at.current = pos; still.current = { say, shy, menu, sleep: still.current.sleep };
    const walk = f.walk == null ? !!(poke && poke.stand) : !!f.walk;
    const stay = useRef(0), goTo = useRef(null);
    // 换样子：戳烦了生气，半夜没人碰就睡着，走累了坐一会儿
    const [pose, setPose] = useState(""), pt = useRef(0), woke = useRef(0), heat = useRef({ n: 0, t: 0 }), has = k => !!(poke && poke.poses && poke.poses[k]);
    const act = (k, ms) => { clearTimeout(pt.current); setPose(has(k) ? k : ""); if (has(k) && ms) pt.current = setTimeout(() => setPose(""), ms); };
    const react = (ev, ms, p) => { const l = ((poke && poke.tm && poke.tm.react[ev]) || []).filter(has); if (l.length && Math.random() < (p == null ? 1 : p)) act(l[Math.floor(Math.random() * l.length)], ms); };
    useEffect(() => { const go = () => { if (!asleep(poke, lifeOf(f.key))) { setPose(p => p === "sleep" ? "" : p); return; } if (Date.now() > woke.current && !still.current.say && !dr.current) act("sleep"); }; const a = setTimeout(go, 6000), t = setInterval(go, 15000); return () => { clearTimeout(a); clearInterval(t); }; }, [f.v]);
    useEffect(() => () => clearTimeout(pt.current), []);
    const halt = () => { const a = run.current; if (!a || !el.current) return; run.current = null; const r = el.current.getBoundingClientRect(), q = { x: r.left, y: r.top }; el.current.style.left = q.x + "px"; el.current.style.top = q.y + "px"; a.go.onfinish = null; a.go.cancel(); if (a.sway) a.sway.cancel(); at.current = q; setPos(q); };
    useEffect(() => {
      if (!walk || shy || menu || !poke || (g.matchMedia && g.matchMedia("(prefers-reduced-motion:reduce)").matches)) { halt(); return; }
      let tm = 0; const later = ms => { tm = setTimeout(step, ms); };
      const step = () => {
        const e = el.current; if (!e || !e.animate || document.hidden || dr.current || run.current || still.current.say || still.current.sleep || Date.now() < stay.current) { later(5000); return; }
        // 先看好落脚的地方和路上有没有人：试几个，挑不盖着别人、也不从别人身上穿过去的
        const ob = others(f.id); let spot = null, bad = 9; for (let i = 0; i < 9 && bad > .04; i++) { const q = fit(stroll(at.current, { x: f.x, y: f.y }, g.innerWidth - W, g.innerHeight - hh - 10, wide)), n = Math.max(worst({ x: q.x, y: q.y, w: W, h: hh }, ob), ...[.25, .5, .75].map(k => .6 * worst({ x: at.current.x + (q.x - at.current.x) * k, y: at.current.y + (q.y - at.current.y) * k, w: W, h: hh }, ob))); if (n < bad) { bad = n; spot = q; } }
        if (bad > .3) { later(7000); return; }
        go2(spot, () => { if (poke.tm && Math.random() < poke.tm.sit) act("sit"); else react("rest", 9000, .35); later(9000 + Math.random() * 24000); }) || later(6000);
      };
      const go2 = (to, then) => {
        const e = el.current, from = at.current, dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy); if (len < 20 || !e || !e.animate) return false; act("");
        const ms = len / 34 * 1000, lean = dx > 0 ? 3 : -3, go = e.animate([{ transform: "none" }, { transform: "translate(" + dx + "px," + dy + "px)" }], { duration: ms, easing: "linear", fill: "forwards" });
        const sway = img.current && img.current.animate([{ transform: "rotate(" + (lean - 4) + "deg)" }, { transform: "translateY(-4px) rotate(" + lean + "deg)" }, { transform: "rotate(" + (lean + 4) + "deg)" }, { transform: "translateY(-4px) rotate(" + lean + "deg)" }, { transform: "rotate(" + (lean - 4) + "deg)" }], { duration: 620, iterations: Infinity });
        run.current = { go, sway, to }; go.onfinish = () => { halt(); if (then) then(); }; return true;
      };
      goTo.current = to => { if (dr.current) return; halt(); clearTimeout(tm); if (!go2(fit(to), () => later(15000))) later(15000); };
      later(3500 + Math.random() * 7000); return () => { clearTimeout(tm); goTo.current = null; halt(); };
    }, [walk, shy, menu, wide, f.x, f.y, W, hh]);
    useEffect(() => { if (!menu) return; const off = e => { if (el.current && !el.current.contains(e.target)) setMenu(false); }; document.addEventListener("pointerdown", off, true); return () => document.removeEventListener("pointerdown", off, true); }, [menu]);
    const talk = t => { if (!t) return; const m = mem.current; m.say = t; setSay(t); clearTimeout(m.hide); m.hide = setTimeout(() => setSay(""), 2800 + t.length * 95); };
    useEffect(() => { if (chatty && poke && !still.current.sleep) talk(aside(poke, now(), mem.current.say)); }, [chatty]);
    // 交给外面那层：在哪儿、让TA说一句、叫TA过去、先别走
    still.current.sleep = pose === "sleep"; still.current.pose = pose;
    live.current[f.id] = { poke, react, sleep: () => still.current.sleep, f, box: () => { const r = el.current && el.current.getBoundingClientRect(); if (!r || !r.width) return null; const p = still.current.pose && img.current ? img.current.getBoundingClientRect() : null, w = p && p.width > W ? p.width : W; return { x: r.left - (w - W) / 2, y: r.top, w, h: hh }; }, goal: () => run.current && run.current.to, say: (t, ms) => { if (!t) { clearTimeout(mem.current.hide); setSay(""); return; } if (run.current) halt(); setSay(t); clearTimeout(mem.current.hide); mem.current.hide = setTimeout(() => setSay(""), ms); jump(Math.random() < .5 ? 1 : -1); }, talking: () => !!still.current.say, stay: ms => { stay.current = Date.now() + ms; }, go: to => { if (!goTo.current) return; const p = still.current.pose && img.current ? img.current.getBoundingClientRect().width : 0; goTo.current({ x: to.x + (p > W ? (p - W) / 2 : 0), y: to.y }); }, walks: () => !!goTo.current, can: () => !!goTo.current && !still.current.sleep, busy: () => !!(dr.current || still.current.menu), ms: t => 1500 + t.length * 105 };
    useEffect(() => () => { delete live.current[f.id]; onBreak(f.id); }, []);
    if (!poke || !poke.image) return null;
    function jump(dir) { const i = img.current; if (i && i.animate) i.animate([{ transform: "none" }, { transform: "scale(1.08,.9) rotate(" + 3 * dir + "deg)" }, { transform: "scale(.95,1.06) rotate(" + -4 * dir + "deg)" }, { transform: "scale(1.02,.98) rotate(" + 1.5 * dir + "deg)" }, { transform: "none" }], { duration: 560, easing: "ease-out" }); }
    const hit = e => { onBreak(f.id);
      const r = img.current.getBoundingClientRect(), k = poke.stand ? { x: 0, y: 0, w: 1, h: 1 } : (() => { const nw = img.current.naturalWidth || 1, nh = img.current.naturalHeight || 1, q = Math.max(r.width / nw, r.height / nh), w = r.width / (nw * q), v = r.height / (nh * q); return { x: (1 - w) * poke.focus[0], y: (1 - v) * poke.focus[1], w, h: v }; })();
      const u = k.x + (e.clientX - r.left) / r.width * k.w, v = k.y + (e.clientY - r.top) / r.height * k.h, m = mem.current, t = Date.now(); m.n = t - m.t < 1300 ? m.n + 1 : 1; m.t = t;
      const sp = spotAt(poke, u, v, ar), q = heat.current, tm = poke.tm; let cross = m.n >= 6;
      // 定过脾气的照TA的耐心算：碰最碰不得的那处一下顶三下，隔几秒不戳就消了
      if (tm) { q.n = (t - q.t < 2600 ? q.n : 0) + (sp >= 0 && poke.spots[sp].sore ? 3 : 1); q.t = t; const cap = patience(poke, lifeOf(f.key)); cross = pose === "mad" || (cap > 0 && q.n >= cap); }
      const line = pose === "sleep" && poke.on && (poke.on.wake || []).length ? one(poke.on.wake, m.say) : answer(poke, sp, cross ? 6 : 1, now(), m.say); talk(line); if (f.voice) onVoice(f, line); if (m.n >= 6) m.n = 0;
      if (pose === "sleep") { const w = tm ? tm.wake : "clear"; woke.current = t + (w === "doze" ? 7000 : 180000); act(""); if (w === "grumpy") act("mad", 7000); } else { if (!(tm && tm.wake === "doze")) woke.current = Math.max(woke.current, t + 60000); if (cross && tm) { if (pose !== "mad") act("mad", tm.madFor * 1000); } else if (pose === "sit") act(""); else if (!pose) react("poke", 5000, .3); } jump(e.clientX - r.left < r.width / 2 ? 1 : -1);
      const c = loadJSON(PK(f.app), null) || {}; c[f.key] = (c[f.key] || 0) + 1; saveJSON(PK(f.app), c);
    };
    const down = e => { if (e.target.closest && e.target.closest("[data-wk=mkfloatmenu]")) return; halt(); const p = { sx: e.clientX, sy: e.clientY, ox: at.current.x, oy: at.current.y, move: false, long: 0 }; dr.current = p; try { el.current.setPointerCapture(e.pointerId); } catch (x) {} p.long = setTimeout(() => { if (dr.current === p && !p.move) { dr.current = null; onBreak(f.id); setSay(""); setMenu(true); } }, 480); };
    const move = e => { const p = dr.current; if (!p) return; const dx = e.clientX - p.sx, dy = e.clientY - p.sy; if (!p.move && Math.abs(dx) + Math.abs(dy) < 8) return; if (!p.move) onBreak(f.id); p.move = true; clearTimeout(p.long); p.at = fit({ x: p.ox + dx, y: p.oy + dy }); setPos(p.at); };
    const up = e => { const p = dr.current; if (!p) return; dr.current = null; clearTimeout(p.long); if (e.type === "pointercancel") return; if (p.move) { const q = fit(p.at || pos); setPos(q); patch(f.id, q); onDrop(f.id); return; } if (menu) { setMenu(false); return; } hit(e); };
    const item = (part, zh, fn) => h("button", { key: part, "data-wk": "mkfloatbtn", "data-part": part, onClick: fn, className: "active:opacity-60", style: { display: "block", width: "100%", minHeight: 42, padding: "0 14px", border: "none", borderTop: part === "open" ? "none" : "1px solid rgba(90,60,70,.12)", background: "transparent", textAlign: "left", color: "#3f2b33", fontFamily: F_BODY, fontSize: fs(14), whiteSpace: "nowrap" } }, zh);
    const beside = side === "l" ? { left: "100%", marginLeft: 6 } : { right: "100%", marginRight: 6 }, zoom = poke.stand ? null : 1.55, mid = (pos.x + W / 2) / g.innerWidth;
    // 气泡放头顶还是脚下：头顶不够高就放脚下；两边都行时挑不盖着别人的那边
    const under = (() => { if (!say) return false; if (pos.y < 96) return true; const room = g.innerHeight - pos.y - hh > 150, hb = Math.min(110, 34 + Math.ceil(say.length / 13) * 21 + (zhOf(say) ? 22 : 0)), bx = Math.max(8, Math.min(g.innerWidth - 218, pos.x + W / 2 - 105)), ob = others(f.id), up = worst({ x: bx, y: pos.y - hb - 6, w: 210, h: hb }, ob), dn = worst({ x: bx, y: pos.y + hh + 6, w: 210, h: hb }, ob); return room && (pos.y < 150 ? dn <= up + .1 : dn + .1 < up); })();
    return h("div", { ref: el, "data-wk": "mkfloat", "data-side": side, role: "button", "aria-label": "戳一下" + S(f.name), onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onContextMenu: e => e.preventDefault(),
      style: { position: "fixed", left: pos.x, top: pos.y, width: W, height: hh, zIndex: menu ? 47 : say && !shy ? 46 : 45, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", cursor: "pointer", transition: "opacity .18s", opacity: shy ? .2 : 1, pointerEvents: shy ? "none" : "auto" } },
      h("div", { style: poke.stand ? { width: "100%", height: "100%" } : { width: "100%", height: "100%", borderRadius: "50%", overflow: "hidden", border: "3px solid #fff", boxSizing: "border-box", boxShadow: "0 4px 14px rgba(60,30,40,.28)", background: "#f3d9d6" } },
        pose && has(pose) ? h("img", { key: "pose", "data-pose": pose, ref: img, src: poke.poses[pose], alt: "", draggable: false, style: { position: "absolute", left: "50%", bottom: 0, height: "100%", width: "auto", maxWidth: "none", translate: "-50% 0", pointerEvents: "none", transformOrigin: "50% 100%", filter: "drop-shadow(0 3px 5px rgba(50,25,35,.3))" } }) : h("img", { key: "base", ref: img, src: poke.image, alt: "", draggable: false, onLoad: e => { const i = e.target; if (i.naturalHeight) setAr(Math.max(.35, Math.min(1.3, i.naturalWidth / i.naturalHeight))); }, style: { display: "block", width: "100%", height: "100%", pointerEvents: "none", objectFit: poke.stand ? "contain" : "cover", objectPosition: poke.stand ? "50% 100%" : (poke.focus[0] * 100) + "% " + (poke.focus[1] * 100) + "%", transformOrigin: poke.stand ? "50% 100%" : (poke.focus[0] * 100) + "% " + (poke.focus[1] * 100) + "%", scale: zoom, translate: poke.stand ? "none" : "0 " + Math.max(0, Math.min(13, Math.floor(poke.focus[1] * 55) - 1)) + "%", filter: poke.stand ? "drop-shadow(0 3px 5px rgba(50,25,35,.3))" : "none" } })),
      // 话在头顶；太靠上就放脚下。靠着哪边就从哪边对齐，不伸出屏幕
      say && !shy && !menu ? h("div", { style: Object.assign({ position: "absolute", left: 8 - pos.x, width: g.innerWidth - 16, display: "flex", pointerEvents: "none", boxSizing: "border-box" }, under ? { top: "100%", marginTop: 6 } : { bottom: "100%", marginBottom: 6 },
        mid < .36 ? { justifyContent: "flex-start", paddingLeft: Math.max(0, pos.x - 8) } : mid > .64 ? { justifyContent: "flex-end", paddingRight: Math.max(0, g.innerWidth - pos.x - W - 8) } : { justifyContent: "center", transform: "translateX(" + Math.round(pos.x + W / 2 - g.innerWidth / 2) + "px)" }) },
        h("div", { "data-wk": "mkfloatsay", style: { maxWidth: 210, padding: "8px 13px", borderRadius: 16, background: "rgba(255,252,250,.97)", color: "#3a2730", boxShadow: "0 4px 16px rgba(60,30,40,.2)", fontFamily: F_BODY, fontSize: fs(13.5), lineHeight: 1.5, overflowWrap: "anywhere" } }, say, zhOf(say) ? h("div", { "data-wk": "mkfloatzh", style: { marginTop: 3, fontSize: fs(12), opacity: .68 } }, zhOf(say)) : null)) : null,
      menu ? h("div", { "data-wk": "mkfloatmenu", onPointerDown: e => e.stopPropagation(), onPointerUp: e => e.stopPropagation(), style: Object.assign({ position: "absolute", borderRadius: 16, overflow: "hidden", background: "#fffaf8", boxShadow: "0 8px 28px rgba(60,30,40,.26)", minWidth: 148 }, pos.y > g.innerHeight - 330 ? { bottom: 0 } : { top: 0 }, beside) },
        item("open", "打开" + S((((loadJSON("x_makerApps", []) || []).find(a => a && a.id === f.app)) || {}).name || "它"), () => { setMenu(false); onOpen(f.app); }), f.s < SIZES.length - 1 ? item("big", "大一点", () => patch(f.id, { s: f.s + 1 })) : null, f.s > 0 ? item("small", "小一点", () => patch(f.id, { s: f.s - 1 })) : null,
        item("walk", walk ? "站着别动" : "自己溜达", () => { patch(f.id, { walk: !walk }); setMenu(false); }), item("talk", f.talk ? "别自己说话" : "偶尔自己说句话", () => { patch(f.id, { talk: !f.talk }); setMenu(false); }), item("voice", f.voice ? "别出声" : "说话出声", () => { setMenu(false); onVoice(f, f.voice ? null : ""); }), item("away", "收起来", () => drop(f.id))) : null);
  }
  // 挂在 App 最外层：打字时变淡、点得穿，正开着的那个 app 自己的小人先让开
  function MakerFloatLayer({ now, hidden, screen, onOpen, chars, song, life }) {
    const [, bump] = useState(0), [typing, setTyping] = useState(false), [turn, setTurn] = useState(null);
    useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("makerfloats", on); return () => g.removeEventListener("makerfloats", on); }, []);
    useEffect(() => { const is = () => { const a = document.activeElement; setTyping(!!a && (/^(TEXTAREA|IFRAME)$/.test(a.tagName) || a.isContentEditable || (a.tagName === "INPUT" && !/^(range|checkbox|radio|button|submit|color|file)$/.test(a.type)))); }, later = () => setTimeout(is, 60); document.addEventListener("focusin", later); document.addEventListener("focusout", later); return () => { document.removeEventListener("focusin", later); document.removeEventListener("focusout", later); }; }, []);
    // 出声：戳了才念，念过的存着，再听不花钱。text：null 关掉，"" 打开
    const aud = useRef(null), vn = useRef(0), lf = useRef(null); lf.current = life; const lifeOf = id => { try { return lf.current ? lf.current(id) : null; } catch (e) { return null; } };
    const voice = (f, text) => {
      const say = t => { if (window.__toast) window.__toast(t); }; if (text === null) { vn.current++; if (aud.current) aud.current.pause(); patch(f.id, { voice: false }); return; }
      const c = (chars || []).find(x => x && x.id === f.key), vid = S(c && c.voiceId).trim(), bad = typeof ttsReady !== "function" || !ttsReady() ? "还没配语音：去 设置 · 语音 TTS 配一家" : !vid ? S(f.name) + "还没有声音：去 TA 的角色档案里填声音 ID" : "";
      if (bad) { say(bad); if (text) patch(f.id, { voice: false }); return; } if (text === "") { patch(f.id, { voice: true }); say("戳了会出声。没念过的一句花一次语音，念过的不再花"); return; }
      const t = S(text).replace(/[（(][^）)]*[）)]/g, "").trim(); if (!t) return; const me = ++vn.current, live = () => vn.current === me; if (!aud.current) aud.current = new Audio(); aud.current.pause(); aud.current.removeAttribute("src"); aud.current.play().catch(() => {});
      ttsPlayStream(aud.current, t, vid, {}, { live, onStart: () => {} }).catch(e => { if (live() && !(e && e.name === "NotAllowedError")) say("没念出来：" + S(e && e.message).slice(0, 60)); });
    };
    useEffect(() => () => { vn.current++; if (aud.current) aud.current.pause(); }, []);
    const l = list(), some = l.some(x => x.talk);
    // 隔几分钟随便哪个冒一句；切到后台、打字、藏着的时候不说
    const st = useRef({}); st.current = { typing, hidden };
    useEffect(() => { if (!some) return; let tm = 0; const go = () => { tm = setTimeout(() => { const c = list().filter(x => x.talk); if (c.length && !talkNow.current && !document.hidden && !st.current.typing && !st.current.hidden) setTurn({ id: c[Math.floor(Math.random() * c.length)].id, t: Date.now() }); go(); }, 150000 + Math.random() * 270000); }; go(); return () => clearTimeout(tm); }, [some]);
    // 聊天：凑到一起就放一段。她亲手拖到一起的马上聊；自己碰上的，同一堆人隔几分钟才再聊；主屏上隔一阵会互相走过去
    const live = useRef({}), talkNow = useRef(null), cool = useRef({}), tick = useRef(null);
    const stop = id => { const c = talkNow.current; if (!c || (id && !c.ids.includes(id))) return; talkNow.current = null; clearTimeout(c.tm); c.ids.forEach(i => { const o = live.current[i]; if (o) { o.stay(1500); if (i !== id) o.say(""); } }); };
    const groupsNow = () => { const by = {}; list().forEach(x => { if (live.current[x.id]) (by[x.app] = by[x.app] || {})[x.key] = x; }); return Object.keys(by).flatMap(app => { const all = loadJSON(CK(app), null) || {}; return Object.keys(all).filter(k => (all[k] || []).length && k.split("|").every(q => by[app][q])).map(k => ({ app, k, ks: k.split("|"), fs: k.split("|").map(q => by[app][q]) })); }).sort((a, b) => b.ks.length - a.ks.length); };
    // 别人这会儿在哪儿，正走着的按要去的地方算
    const others = id => list().filter(x => x.id !== id && live.current[x.id]).map(x => { const o = live.current[x.id], b = o.box(), t = o.goal(); return b && t ? { ...b, x: t.x, y: t.y } : b; }).filter(Boolean);
    // 站在别人身上了就挪开：让肯走的、没在说话的那个走；两个都不肯走（她让站着别动的）就不动
    const apart = () => { if (talkNow.current) return; const l2 = list().map(x => live.current[x.id]).filter(o => o && !o.busy() && !o.goal()); for (let i = 0; i < l2.length; i++) for (let j = i + 1; j < l2.length; j++) { const a = l2[i].box(), b = l2[j].box(); if (!a || !b || cover(a, b) < .12) continue; const m = [l2[j], l2[i]].filter(o => o.walks() && !o.talking()).sort((p, q) => p.sleep() - q.sleep())[0]; if (!m) continue; m.go(clearSpot(m.box(), others(m.f.id), g.innerWidth, g.innerHeight - 10)); return; } };
    const start = gr => {
      const rows = nextChat(gr.app, gr.k, now().getHours()); if (!rows) { cool.current[gr.app + gr.k] = Date.now(); return; } const idBy = {}; gr.fs.forEach(x => { idBy[x.key] = x.id; });
      const c = { ids: gr.fs.map(x => x.id), tm: 0 }; talkNow.current = c; cool.current[gr.app + gr.k] = Date.now(); let i = 0;
      // 上下站着聊，气泡会盖住底下那个：先并排站好再开口（她让站着别动的不挪）
      const os = gr.fs.map(x => live.current[x.id]), bs = os.map(o => o.box()); let lead = 0;
      if (bs.every(Boolean) && os.every(o => o.walks()) && bs.some((a, n) => bs.some((b, m) => n < m && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > Math.min(a.w, b.w) * .35))) {
        const r = bs.map((b, n) => [b, os[n]]).sort((a, b) => a[0].x - b[0].x), to = lineUp(r.map(x => x[0]), g.innerWidth), top = Math.min(...to.map(p => p.y)), down = Math.max(0, 150 - top); let far = 0;
        r.forEach((x, n) => { const p = { x: to[n].x, y: to[n].y + down }; far = Math.max(far, Math.hypot(p.x - x[0].x, p.y - x[0].y)); x[1].go(p); x[1].stay(far / 34 * 1000 + 9000); }); lead = far / 34 * 1000 + 300;
      }
      const next = () => { if (talkNow.current !== c) return; if (i >= rows.length) { talkNow.current = null; cool.current[gr.app + gr.k] = Date.now(); return; } const [k, t] = rows[i++], o = live.current[idBy[k]]; if (!o) { stop(); return; } const ms = o.ms(t); c.ids.forEach(q => { const p = live.current[q]; if (p) { p.stay(ms + 4000); if (q !== idBy[k]) p.say(""); } }); o.say(t, ms); o.react("chat", ms, .3); c.tm = setTimeout(next, ms + 260); };
      if (lead > 600) c.tm = setTimeout(next, lead); else next();
    };
    // must：她刚放下的那个，跟TA有关的才算，不管隔没隔够
    tick.current = must => {
      if (talkNow.current || document.hidden || st.current.typing || st.current.hidden) return; const gs = groupsNow().filter(x => !must || x.fs.some(q => q.id === must)); if (!gs.length) return;
      for (const gr of gs) { const bx = {}; if (gr.fs.some(x => live.current[x.id].busy())) continue; gr.fs.forEach(x => { bx[x.key] = live.current[x.id].box(); }); if ((must || (gr.fs.every(x => x.talk) && Date.now() - (cool.current[gr.app + gr.k] || 0) > 240000)) && together(gr.ks, bx, 56)) { start(gr); return; } }
    };
    useEffect(() => { if (l.length < 2 || hidden || typing) { stop(); return; }
      let born = Date.now() + 25000 + Math.random() * 40000; const t = setInterval(() => { tick.current(""); if (!document.hidden) apart(); if (Date.now() < born || talkNow.current || screen !== "home" || document.hidden) return; born = Date.now() + 200000 + Math.random() * 240000;
        const gs = groupsNow().filter(x => x.fs.every(q => q.talk && live.current[q.id].can() && !live.current[q.id].busy()) && Date.now() - (cool.current[x.app + x.k] || 0) > 200000); if (!gs.length) return; const gr = gs[Math.floor(Math.random() * gs.length)], os = gr.fs.map(x => live.current[x.id]), bs = os.map(o => o.box()); if (bs.some(b => !b)) return;
        const r = bs.map((b, i) => [b, os[i]]).sort((a, b) => a[0].x - b[0].x), to = lineUp(r.map(x => x[0]), g.innerWidth); r.forEach((x, i) => { x[1].stay(30000); x[1].go(to[i]); }); }, 1500);
      return () => { clearInterval(t); }; }, [l.length, hidden, typing, screen]);
    useEffect(() => () => stop(), []);
    // 知道你在干嘛：碰上事了，浮着的里面挑一个备过这种话的说一句。每种事隔够了才再说
    const said = useRef({}), hear = useRef(null);
    hear.current = (k, gapMs, v) => { if (hidden || document.hidden || st.current.typing || talkNow.current || Date.now() - (said.current[k] || 0) < gapMs) return false; const c = list().filter(x => { const o = live.current[x.id]; return x.talk && o && !o.sleep() && !o.busy() && o.poke && o.poke.on && (o.poke.on[k] || []).length; }); if (!c.length) return false; const o = live.current[c[Math.floor(Math.random() * c.length)].id], L = o.poke.on[k], t = fill(one(L, said.current["_" + k]), v); said.current[k] = Date.now(); said.current["_" + k] = t; o.stay(9000); o.say(t, 2800 + t.length * 110); o.react(k, 9000); return true; };
    const sid = song && song.id;
    useEffect(() => { if (!sid) return; const t = setTimeout(() => hear.current("song", 600000, song), 7000); return () => clearTimeout(t); }, [sid]);
    useEffect(() => { const t = setTimeout(() => hear.current(screen, 7200000), 8000); return () => clearTimeout(t); }, [screen]);
    useEffect(() => {
      let since = Date.now(), bat = null, tm = 0; const SEEN = "x_mkFloatSeen", mark = () => { if (!document.hidden && list().length) saveJSON(SEEN, Date.now()); };
      const back = () => { const p = Number(loadJSON(SEEN, 0)) || 0; mark(); if (p && Date.now() - p > 10800000) { since = Date.now(); clearTimeout(tm); tm = setTimeout(() => hear.current("back", 3600000), 3500); } };
      const vis = () => { if (document.hidden) saveJSON(SEEN, Date.now()); else back(); }, low = () => { if (bat && !bat.charging && bat.level <= .2) hear.current("low", 7200000); };
      back(); document.addEventListener("visibilitychange", vis); if (navigator.getBattery) navigator.getBattery().then(b => { bat = b; b.addEventListener("levelchange", low); setTimeout(low, 12000); }).catch(() => {});
      const t = setInterval(() => { mark(); if (Date.now() - since > 2700000) hear.current("long", 7200000); }, 60000);
      return () => { clearInterval(t); clearTimeout(tm); document.removeEventListener("visibilitychange", vis); if (bat) bat.removeEventListener("levelchange", low); };
    }, []);
    if (hidden || !l.length) return null;
    const open = screen === "maker" ? S(g.__makerOpen) : "";
    return h(React.Fragment, null, l.filter(x => x.app !== open).map(x => h(Float, { key: x.id, f: x, live, lifeOf, onVoice: voice, others, onBreak: stop, onDrop: id => setTimeout(() => tick.current(id), 120), now, onOpen, wide: screen === "home", shy: typing, chatty: turn && turn.id === x.id ? turn.t : 0 })));
  }
  g.MakerFloatLayer = MakerFloatLayer;
})(typeof window !== "undefined" ? window : globalThis);
