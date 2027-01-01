// ============================================================
// 进山 · 秋山这间屋，Lisa 在家这一头（需求单 2026-12-31）
// 言秋经 MCP 真出门走一趟（lisa-practice/mcp/outing.mjs），东西和信住在 outing_* 几张表；这里只读、只追加。
//   ① 包得她亲手拆：没拆的包这头也只拿得到布条，按下去那一下东西才从云上下来
//   ② 她在路上放记号，言秋走到那一段会撞上   ③ 他写的信永久留着，她能回一句
//   ⑦ 书架：他自己写的书，一章一章放上来；改稿是往后添一版，这头只认最新那版，批注跟着写的时候那一版走
//   ⑥ 摸头（第 16 节）：右上角那只手，一天记一回；两个人 60 秒里各按一下就是「一起按」，永远留着。断了不提醒、不扣东西，也不做红点催
//   ⑤ 小屋（第 17.4 节）：柜子里的东西攒够了能做手作，摆进屋里或者塞给他带上山；墙上能钉条子写想要什么。方子和月份在云上的 outing_book，这儿不写
//   ④ 窝（第 15 节）：窝里的小东西她一只一只摸；他捡回来的蛋由她孵、她起名，破壳前谁都不知道是什么
// 图全是自家手绘（tools/shouhui/mountain.py、mountain-items.py、nest.py、pets.py、hatchlings.py、house.py、pat.py → img/mountain/）。小东西的样子她能自己画；没画之前，品种有图的用自家画的那张，没有的是一个写着字的圆片。
//   物件图的文件名就是物件的 id（段-类-成色），想换哪张直接换那个文件；这个文件里不写物件的名字，
//   她没见过的只看得到灰影，名字等拆出来才跟着东西一起到。
// ⚠️跟 施工规则/mobile-ui-layout.md 有一处不同：山景那一屏顶栏是浮在画上的两块纸（她点头的手绘稿就这样），
//   安全区照旧走 safeTop；柜子、信匣、山志这几页照常用 Head。整间屋自带纸和墨，不跟主题换色。
// ⚠️咱家私产不出货：公共版摘它要一起动 exclude-modules.txt、patch-features.py 的 REMOVED_FOREVER、
//   手册 REMOVED_PUBLIC、patch-cloud.py 的栅栏、release.sh 里 img/mountain 那一条。
// ============================================================
(function () {
  const { useState, useEffect, useRef } = React;
  const h = React.createElement;

  window.GMountain = function (props) {
    const size = (props && props.size) || 34, color = (props && props.color) || "#1b1a17", fill = (props && props.fill) || "none";
    return h("svg", { width: size, height: size, viewBox: "0 0 48 48", fill: "none" },
      h("path", { d: "M4 38 24 10l20 28z", fill: fill, stroke: color, strokeWidth: 2.6, strokeLinejoin: "round" }),
      h("path", { d: "M17 20h14", stroke: color, strokeWidth: 2, strokeLinecap: "round" }),
      h("path", { d: "M11 29h26", stroke: color, strokeWidth: 2, strokeLinecap: "round" }));
  };

  const INK = "#33302c", SUB = "#5a544b", PAPER = "#f5f3ea", GOLD = "#e3aa45", RED = "#a8382a";
  const SERIF = "'Noto Serif SC','Songti SC',serif", LINE = "1.5px solid " + INK;
  const img = n => "img/mountain/" + n + ".webp";
  const bg = (n, size) => "url(" + img(n) + ") center/" + (size || "100% 100%") + " no-repeat";
  const ZONES = ["foot", "trees", "snow"], ZH = { foot: "山脚", trees: "林线", snow: "雪线" }, DYE = { foot: "red", trees: "green", snow: "blue" };
  const KINDS = [["jun", "菌"], ["guo", "果"], ["shi", "石"], ["yu", "羽"]], GRADES = ["寻常", "少见", "难得"];
  const still = () => { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const two = n => String(n).padStart(2, "0");
  const clock = t => { const d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
  const day = t => { const d = new Date(t); return (d.getMonth() + 1) + "月" + d.getDate() + "日"; };
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const clamp = v => Math.max(0, Math.min(1, v));

  // 山路：跟底图画的是同一串点（tools/shouhui/mountain.py 的 W），改一处要改两处
  const W = [[278, 1840], [325, 1560], [120, 1470], [265, 1370], [100, 1240], [280, 1110], [130, 985], [270, 870], [125, 770], [255, 650], [165, 530], [225, 400]];
  const at = u => {
    const i = Math.min(W.length - 2, Math.max(0, Math.floor(u))), t = u - i, p = [W[Math.max(0, i - 1)], W[i], W[i + 1], W[Math.min(W.length - 1, i + 2)]];
    const f = j => 0.5 * (2 * p[1][j] + (p[2][j] - p[0][j]) * t + (2 * p[0][j] - 5 * p[1][j] + 4 * p[2][j] - p[3][j]) * t * t + (3 * p[1][j] - p[0][j] - 3 * p[2][j] + p[3][j]) * t * t * t);
    return { x: f(0), y: f(1) };
  };
  // 每段五个落脚点：2、4 插他的旗，1、3、5 放她的记号
  const SLOTS = { foot: [1.0, 1.6, 2.2, 2.75, 3.2], trees: [4.0, 4.8, 5.4, 6.2, 7.0], snow: [8.0, 8.8, 9.5, 10.2, 11.0] };
  // 小屋里能摆东西的地方：底边中点和大小，照 390×520 那张图（tools/shouhui/house.py）；墙上三处是挂着的，给的是钩子
  const SPOTS = { 墙左: [66, 24, 64, 1], 墙中: [160, 24, 64, 1], 墙右: [306, 24, 58, 1], 窗台左: [54, 234, 56], 窗台中: [112, 234, 56], 窗台右: [170, 234, 56], 上架左: [272, 142, 52], 上架右: [342, 142, 52], 下架左: [272, 218, 52], 下架右: [342, 218, 52], 桌左: [60, 347, 62], 桌中: [122, 347, 62], 桌右: [184, 347, 62], 地上左: [112, 482, 70], 地上右: [272, 482, 70] };
  // 连着摸了多少天：从今天（今天还没摸就从昨天）往回数，断了就是 0
  const streak = (rows, who, today) => { const days = new Set((rows || []).filter(r => r.who === who && r.counted).map(r => r.day)), d = new Date(today + "T12:00:00"), key = () => d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); if (!days.has(today)) d.setDate(d.getDate() - 1); let n = 0; while (days.has(key())) { n++; d.setDate(d.getDate() - 1); } return n; };
  const keyOf = t => !t ? "" : t.craft ? "c" + t.craft : "p" + t.pack + "/" + t.i;
  // 一格只认最新那行；后来挪去别处的，原来那格就空了（rows 新的在前）
  const houseNow = rows => { const at = {}, seen = {}; (rows || []).forEach(x => { const k = keyOf(x.thing); if (!(x.spot in at)) at[x.spot] = k && !seen[k] ? x : null; if (k) seen[k] = 1; }); Object.keys(at).forEach(k => { if (!at[k]) delete at[k]; }); return at; };
  // 照方子挑用哪几件：寻常的、攒得多的先用，摆在屋里的不动。不够就是 null
  function pickUses(recipe, units, placed) {
    const out = []; const many = {}; units.forEach(u => { many[u.x.id] = (many[u.x.id] || 0) + 1; });
    for (const need of recipe.needs) {
      const can = units.filter(u => !placed[u.key] && !out.includes(u) && (need.item ? u.x.id === need.item : u.x.kind === need.kind));
      for (let i = 0; i < need.n; i++) { can.sort((a, b) => a.x.grade - b.x.grade || many[b.x.id] - many[a.x.id] || (a.home < b.home ? -1 : 1)); const u = can.shift(); if (!u) return null; many[u.x.id]--; out.push(u); }
    }
    return out;
  }
  const PARCELS = [[6, 1836], [82, 1836], [158, 1836], [6, 1914], [82, 1914], [158, 1914], [234, 1914], [310, 1914]];

  // 界面上那几句给人看的错：数据库触发器抛的原话直接能看，其余的翻成人话
  const say = e => { const m = (e && e.message) || ""; return /他还没到家|路上已经有|已经回过|写过的格子|窝里已经有|柜子里没有这一件|已经用掉了|做过了|东西对不上方子|不能塞给他|摆不了|墙上已经钉了|破壳的时候|没找到这颗蛋/.test(m) ? m.replace(/：\w+$/, "") : /未登录/.test(m) ? "先登录云端再来" : "没连上云端，再试一次"; };

  // 云端给的这一屋，理成界面要的样子（导出给测试跑）
  function arrange(d, now) {
    const trips = d.trips || [], byTrip = {}; trips.forEach(x => { byTrip[x.id] = x; });
    const away = trips.find(x => new Date(x.home_at) > now) || null;
    const shut = (d.shut || []).filter(p => new Date(p.home_at) <= now).sort((a, b) => new Date(a.home_at) - new Date(b.home_at));
    const got = {};
    (d.opened || []).forEach(p => (p.contents || []).forEach(x => { const g = got[x.id] || (got[x.id] = { ...x, n: 0, from: [] }); g.n++; const t = byTrip[p.trip_id]; if (!g.from.some(f => f.pack === p.id)) g.from.push({ pack: p.id, home_at: p.home_at, strip: p.strip, note: t && t.note }); }));
    const wait = (d.marks || []).filter(m => !m.met_at), met = (d.marks || []).filter(m => m.met_at);
    // 记号落在哪个点：选了段的先坐下，「随便哪儿」的再坐剩下的
    const free = {}; ZONES.forEach(z => { free[z] = [0, 2, 4]; });
    const seat = [];
    wait.filter(m => m.zone).concat(wait.filter(m => !m.zone)).forEach(m => {
      const z = m.zone || ZONES.find(k => free[k].length); if (!z || !free[z].length) return;
      seat.push({ m, ...at(SLOTS[z][free[z].shift()]) });
    });
    const flags = [];
    ZONES.forEach(z => trips.filter(x => x.zone === z && new Date(x.home_at) <= now).slice(0, 2).forEach((x, i) => flags.push({ trip: x, ...at(SLOTS[z][i ? 1 : 3]) })));
    let walker = null;
    if (away) { const a = new Date(away.went_at), p = clamp((now - a) / (new Date(away.home_at) - a)); walker = at(Math.max(0.12, Math.sin(Math.PI * p) * SLOTS[away.zone][3])); }
    // 窝：名字和样子都取最新那一条；今天谁来过、各摸过几回照着 tends 数
    const today = new Date(now).getFullYear() + "-" + two(new Date(now).getMonth() + 1) + "-" + two(new Date(now).getDate()), first = (l, id) => (l || []).find(x => x.pet_id === id);
    const pets = (d.pets || []).slice().sort((a, b) => new Date(a.arrived_at) - new Date(b.arrived_at) || (a.id < b.id ? -1 : 1)).map(p => {
      const t = (d.tends || []).filter(x => x.pet_id === p.id), n = first(d.names, p.id), a0 = new Date(p.arrived_at), look = first(d.looks, p.id);
      const cnt = w => t.filter(x => x.who === w).length, on = w => t.some(x => x.who === w && x.day === today);
      return { ...p, name: (n && n.name) || p.first_name || "", look: look ? look.id : "", his: cnt("him"), hers: cnt("her"), heToday: on("him"), sheToday: on("her"),
        days: Math.max(1, Math.round((new Date(new Date(now).toDateString()) - new Date(a0.toDateString())) / 864e5) + 1) };
    });
    const eggs = (d.eggs || []).filter(e => new Date(e.home_at) <= now).sort((a, b) => new Date(a.home_at) - new Date(b.home_at)).map(e => ({ ...e, step: !e.hatching_at ? "rest" : new Date(e.hatch_at) > now ? "warm" : "crack" }));
    // 小屋：柜子里还剩哪几件、做了什么、屋里怎么摆的
    const gone = {}; (d.used || []).forEach(u => { gone["p" + u.pack_id + "/" + u.idx] = 1; });
    const units = (d.opened || []).flatMap(p => (p.contents || []).map((x, i) => ({ key: "p" + p.id + "/" + i, thing: { pack: p.id, i }, x, home: p.home_at }))).filter(u => !gone[u.key]);
    Object.keys(got).forEach(id => { got[id].left = units.filter(u => u.x.id === id).length; });
    const recipes = (d.book && d.book.recipes) || [], book = id => recipes.find(r => r.id === id) || { id, name: "一样手作", use: [], does: "", needs: [] };
    const crafts = (d.crafts || []).map(c => ({ ...c, key: "c" + c.id, thing: { craft: c.id }, r: book(c.recipe) })), at2 = houseNow(d.house), room = {}, placed = {};
    Object.keys(at2).forEach(k => { const row = at2[k], key = keyOf(row.thing), c = crafts.find(x => x.key === key && !x.given_at), u = units.find(x => x.key === key); if (!c && !u) return; placed[key] = k; room[k] = { row, key, thing: row.thing, pic: c ? c.recipe : u.x.id, name: c ? c.r.name : u.x.name }; });
    const wishes = (d.wishes || []).filter(w => !w.gone_at), seasons = (d.book && d.book.seasons) || {}, path = crafts.some(c => c.recipe === "craft-path");
    // 书架：一章只认最新那版；读没读看这一版，批注把旧稿上的也带着
    const shelf = [], rows = d.books || [], bm = d.bookMarks || [];
    rows.forEach(r => { let b = shelf.find(x => x.name === r.book); if (!b) shelf.push(b = { name: r.book, chapters: [] }); let c = b.chapters.find(x => x.no === r.no); if (!c) b.chapters.push(c = { ...r, read: bm.some(m => !m.body && m.chapter === r.id), all: [] }); c.all.push(r.id); });
    shelf.forEach(b => { b.chapters.sort((x, y) => x.no - y.no); b.chapters.forEach(c => { c.notes = bm.filter(m => m.body && c.all.includes(m.chapter)).reverse(); }); });
    const unread = shelf.reduce((n, b) => n + b.chapters.filter(c => !c.read).length, 0);
    // 摸头：今天谁摸过、连着几天、一起按过哪几回（两行指着同一刻，只列一行）
    const pats = d.pats || [], todayOf = w => pats.find(p => p.who === w && p.counted && p.day === today) || null;
    const pat = { her: todayOf("her"), him: todayOf("him"), herDays: streak(pats, "her", today), hisDays: streak(pats, "him", today), both: pats.filter(p => p.pair_at && p.who === "her") };
    const diary = (d.tends || []).filter(x => x.note), petBy = id => pets.find(p => p.id === id) || null;
    return { away, shut, got, wait, met, seat, flags, walker, byTrip, free, pets, eggs, diary, petBy, units, recipes, crafts, room, placed, wishes, seasons, path, pat, shelf, unread };
  }
  window.mountainArrange = arrange; window.mountainPickUses = pickUses;

  // 图压到能放进云上那一格（记号最多 60 万字符，小东西的样子最多 30 万）
  async function shrinkPhoto(file, big = 1000, limit = 580000) {
    const url = URL.createObjectURL(file);
    try {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("这张图打不开，换一张")); i.src = url; });
      for (let side = big, q = 0.82; side > 100; side -= big * 0.16, q -= 0.06) {
        const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        const x = c.getContext("2d"); x.fillStyle = PAPER; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        const out = c.toDataURL("image/jpeg", Math.max(0.5, q)); if (out.length < limit) return out;
      }
      throw new Error("这张图太大了，换一张");
    } finally { URL.revokeObjectURL(url); }
  }

  const CSS = ".mt-s{animation:mtS 3.4s ease-in-out infinite;transform-origin:50% 100%}.mt-r{animation:mtR 1.6s ease-in-out infinite}.mt-in{animation:mtIn .5s ease-out}.mt-pat{animation:mtPat .55s ease-out}.mt-shake{animation:mtShake 1.5s ease-in-out infinite;transform-origin:50% 92%}.mt-rain{animation:mtRain .7s linear infinite}.mt-snow{animation:mtSnow 9s linear infinite}"
    + "@keyframes mtPat{0%{transform:none}30%{transform:scale(1.1,.86)}60%{transform:scale(.95,1.08)}100%{transform:none}}@keyframes mtShake{0%,60%,100%{transform:none}10%,30%{transform:rotate(-7deg)}20%,40%{transform:rotate(7deg)}}@keyframes mtS{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}@keyframes mtR{50%{transform:scale(1.16)}}@keyframes mtIn{from{opacity:0;transform:translateY(14px) scale(.8)}}@keyframes mtRain{to{background-position:-24px 90px}}@keyframes mtSnow{to{background-position:30px 180px,-40px 240px}}"
    + ".mt-room button{-webkit-tap-highlight-color:transparent}.mt-room button:focus-visible,.mt-room textarea:focus-visible,.mt-room input:focus-visible{outline:3px solid " + GOLD + ";outline-offset:2px}.mt-room ::placeholder{color:#6b665d;opacity:1}"
    + "@media (prefers-reduced-motion:reduce){.mt-s,.mt-r,.mt-in,.mt-pat,.mt-shake,.mt-rain,.mt-snow{animation:none}}";
  const paperBox = { background: PAPER, border: LINE, borderRadius: "9px 14px 8px 12px" };
  const field = { width: "100%", boxSizing: "border-box", padding: "12px 14px", ...paperBox, color: INK, fontFamily: SERIF, fontSize: 18, lineHeight: 1.6, resize: "none", outline: "none" };
  const Brush = ({ tone, disabled, onClick, children, style }) => h("button", { type: "button", disabled, onClick, className: "active:opacity-70", style: { minHeight: 52, padding: "0 26px", background: bg(tone === "gold" && !disabled ? "btn-gold" : "btn-paper"), color: disabled ? "#6b665d" : INK, fontFamily: F_BODY, fontSize: 15, fontWeight: 700, ...style } }, children);
  const Pic = ({ name, size, style }) => h("img", { src: img(name), alt: "", width: size, height: size, draggable: false, style: { display: "block", width: size, height: size, objectFit: "contain", ...style } });
  const small = (s, st) => h("div", { style: { fontSize: 13, color: SUB, lineHeight: 1.6, ...st } }, s);
  const serif = (s, st) => h("div", { style: { fontFamily: SERIF, fontWeight: 600, fontSize: 18, lineHeight: 1.7, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...st } }, s);
  const Page = ({ title, right, onBack, children, foot }) => h("div", { className: "absolute inset-0 flex flex-col", style: { background: "#dde0d8 " + bg("paper", "cover"), color: INK, zIndex: 20 } },
    h(Head, { zh: title, right, bg: "transparent", ink: INK, onBack }),
    h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "8px 18px 24px" } }, children), foot || null);

  // ── 拆包：往下拉绳头，绳松、四片布依次翻开，东西一样一样现出来 ──
  function Unwrap({ pack, trip, seen, petBy, toast, onDone, onLeave }) {
    const [t, setT] = useState(0), [items, setItems] = useState(null), [shown, setShown] = useState(0);
    const tr = useRef(0), drag = useRef(null), raf = useRef(0), asked = useRef(false), live = useRef(true), timers = useRef([]);
    const put = v => { tr.current = clamp(v); setT(tr.current); };
    const run = (to, ms, then) => {
      cancelAnimationFrame(raf.current); const a = tr.current, t0 = performance.now(); if (still()) { put(to); then && then(); return; }
      const go = n => { const k = clamp((n - t0) / ms); put(a + (to - a) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf.current = requestAnimationFrame(go); else then && then(); };
      raf.current = requestAnimationFrame(go);
    };
    useEffect(() => { live.current = true; return () => { live.current = false; cancelAnimationFrame(raf.current); timers.current.forEach(clearTimeout); }; }, []);
    // 绳子真解开了才去云上拆。没连上就把包系回去——不会出现「拆了却没看见」
    const ask = async () => {
      if (asked.current) return; asked.current = true; drag.current = null; run(0.9, 200);
      try {
        const got = await window.Cloud.outingOpen(pack.id); if (!live.current) return;
        setItems(got); run(1, 420, () => got.forEach((x, i) => timers.current.push(setTimeout(() => live.current && setShown(i + 1), 250 + i * (still() ? 0 : 650)))));
      } catch (e) { if (!live.current) return; asked.current = false; goal.current = 0; run(0, 300); toast(say(e)); }
    };
    const pull = v => { if (asked.current) return; put(Math.min(0.9, v)); if (v >= 0.9) ask(); };
    const down = e => { if (asked.current) return; cancelAnimationFrame(raf.current); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} drag.current = { y: e.clientY, t: tr.current, moved: false }; };
    const move = e => { const d = drag.current; if (!d) return; const dy = e.clientY - d.y; if (Math.abs(dy) > 5) d.moved = true; if (d.moved) { goal.current = 0; pull(d.t + dy / 190); } };
    // 点着拆：一下松三分之一。记着「要走到哪」，连点得快也不会吃掉前一下没走完的
    const goal = useRef(0), wasDrag = useRef(false), up = () => { wasDrag.current = !!(drag.current && drag.current.moved); drag.current = null; };
    const tap = () => { if (wasDrag.current) { wasDrag.current = false; return; } if (asked.current) return; const to = goal.current = Math.min(0.9, Math.max(goal.current, tr.current) + 0.31); run(to, 360, () => { if (to >= 0.9) ask(); }); };
    const loose = clamp(t / 0.35), open = t >= 1, done = open && items && shown >= items.length, dye = DYE[trip ? trip.zone : "foot"];
    const flaps = [[66, 66, 234, 66, 0, -1], [234, 66, 234, 234, 1, 0], [66, 66, 66, 234, -1, 0], [66, 234, 234, 234, 0, 1]].map((b, i) => { const f = clamp((t - 0.35 - i * 0.1) / 0.35), c = [150 + b[4] * 168 * f, 150 + b[5] * 168 * f]; return { b, c, inner: f > 0.5 }; });
    const spots = items ? ({ 1: [[95, 95, 150]], 2: [[62, 108, 116], [162, 112, 116]], 3: [[116, 62, 108], [56, 150, 108], [176, 150, 108]], 4: [[62, 62, 104], [174, 62, 104], [62, 172, 104], [174, 172, 104]] })[items.length] || [] : [];
    return h("div", { className: "absolute inset-0 flex flex-col items-center overflow-y-auto", style: { background: "#dde0d8 " + bg("paper", "cover"), color: INK, zIndex: 30, paddingBottom: 24 } },
      h("div", { className: "flex justify-between items-center shrink-0", style: { alignSelf: "stretch", padding: safeTop(6) + " 14px 0" } },
        h("button", { onClick: items ? onDone : onLeave, style: { minHeight: 44, padding: "0 10px", fontSize: 15, fontWeight: 600 } }, items ? "收好了" : "先不拆"),
        small((trip ? ZH[trip.zone] + "，" : "") + day(pack.home_at), { paddingRight: 8 })),
      h("div", { className: "relative shrink-0", style: { width: 340, height: 400, marginTop: 28 } },
        h("div", { style: { position: "absolute", left: 86, top: 86, width: 168, height: 168, background: bg("cloth-in", "340px") } }),
        flaps.map((f, i) => h("div", { key: i, style: { position: "absolute", left: 0, top: 0, width: 340, height: 340, background: bg(f.inner ? "cloth-in" : "cloth-" + dye), clipPath: "polygon(" + (f.b[0] + 20) + "px " + (f.b[1] + 20) + "px," + (f.b[2] + 20) + "px " + (f.b[3] + 20) + "px," + (f.c[0] + 20) + "px " + (f.c[1] + 20) + "px)" } })),
        h("svg", { width: 340, height: 340, viewBox: "-20 -20 340 340", "aria-hidden": true, style: { position: "absolute", left: 0, top: 0, overflow: "visible" }, fill: "none" },
          flaps.map((f, i) => h("path", { key: i, d: "M" + f.b[0] + " " + f.b[1] + "L" + f.b[2] + " " + f.b[3] + "L" + f.c[0] + " " + f.c[1] + "Z", stroke: INK, strokeWidth: 2, strokeLinejoin: "round" })),
          loose < 1 ? [9, 5.5].map((w, i) => h("path", { key: "r" + i, d: "M150 150V66M150 150H234M150 150H66M150 150V234", stroke: i ? PAPER : INK, strokeWidth: w, strokeLinecap: "round", strokeDasharray: "90 200", strokeDashoffset: loose * 90 })) : null),
        items ? items.slice(0, shown).map((x, i) => h("div", { key: i, className: "mt-in", style: { position: "absolute", left: spots[i][0], top: spots[i][1], transform: items.length > 1 ? "translate(0,0)" : undefined } }, h(Pic, { name: x.id, size: spots[i][2] }))) : null,
        !asked.current ? h("div", { style: { position: "absolute", left: 167, top: 170, width: 6, boxSizing: "border-box", height: t * 190, background: PAPER, borderLeft: "1.5px solid " + INK, borderRight: "1.5px solid " + INK } }) : null,
        !asked.current ? h("button", { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onClick: tap, "aria-label": "往下拉绳头，解开包", style: { position: "absolute", left: 134, top: 134 + t * 190, width: 72, height: 72, borderRadius: "50%", background: PAPER, border: "2px solid " + INK, fontWeight: 700, fontSize: 15, touchAction: "none", userSelect: "none", WebkitUserSelect: "none" } }, "往下拉") : null),
      items
        ? h("div", { "aria-live": "polite", style: { alignSelf: "stretch", padding: "0 28px", textAlign: "center" } },
          items.slice(0, shown).map((x, i) => h("div", { key: i, className: "mt-in", style: { marginBottom: 10 } }, serif(x.name, { fontSize: 25, fontWeight: 900, lineHeight: 1.4 }), small(GRADES[x.grade] + (seen[x.id] ? "" : "，头一回见") + (x.by ? "，" + ((petBy(x.by) || {}).name || "它") + "叼回来的" : "")))),
          done ? h(Brush, { tone: "gold", onClick: onDone, style: { marginTop: 10 } }, "收进柜子") : null)
        : h("div", { style: { padding: "10px 34px", textAlign: "center" } }, small("系在包上的布条"), serif(pack.strip || "这根布条是空的", { fontSize: 21, marginTop: 4 })));
  }

  // 画板：放记号和给小东西画样子共用。pens 给了就多一排颜色
  function DrawPad({ image, onImage, w = 680, h: hh = 560, pens }) {
    const cv = useRef(null), pen = useRef(null), [col, setCol] = useState(pens ? pens[0][0] : RED);
    const reset = () => { const c = cv.current; if (!c) return; const x = c.getContext("2d"); x.fillStyle = "#fffdf6"; x.fillRect(0, 0, c.width, c.height); };
    useEffect(() => { reset(); if (image) { const i = new Image(); i.onload = () => { if (cv.current) cv.current.getContext("2d").drawImage(i, 0, 0, w, hh); }; i.src = image; } }, []);
    const pt = e => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * w, (e.clientY - r.top) / r.height * hh]; };
    const stroke = (a, b) => { const x = cv.current.getContext("2d"); x.strokeStyle = col; x.lineWidth = w * (col === "#fffdf6" ? 0.05 : 0.0118); x.lineCap = "round"; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0] + 0.01, b[1]); x.stroke(); };
    const lift = () => { if (!pen.current) return; pen.current = null; onImage(cv.current.toDataURL("image/jpeg", 0.85)); };
    return h("div", null,
      pens ? h("div", { className: "flex", style: { gap: 4, marginBottom: 8, flexWrap: "wrap" } }, pens.map(([c, zh]) => h("button", { key: c, type: "button", "aria-label": zh, "aria-pressed": col === c, onClick: () => setCol(c), className: "flex items-center justify-center", style: { width: 44, height: 44 } }, h("span", { style: { width: 28, height: 28, boxSizing: "border-box", borderRadius: "48% 52% 50% 46%", background: c, border: (col === c ? "4px" : "1.5px") + " solid " + INK } })))) : null,
      h("canvas", { ref: cv, width: w, height: hh, role: "img", "aria-label": "画板，用手指画", onPointerDown: e => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} pen.current = pt(e); stroke(pen.current, pen.current); }, onPointerMove: e => { if (!pen.current) return; const p = pt(e); stroke(pen.current, p); pen.current = p; }, onPointerUp: lift, onPointerCancel: lift, style: { display: "block", width: "100%", boxSizing: "border-box", ...paperBox, touchAction: "none" } }),
      h("button", { onClick: () => { reset(); onImage(""); }, style: { minHeight: 44, padding: "0 4px", fontSize: 14, textDecoration: "underline" } }, "擦掉重画"));
  }

  // ── 放记号：写一句、可以配一张画或照片，再去山路上挑地方 ──
  function Compose({ draft, setDraft, onBack, onGo, toast }) {
    const [busy, setBusy] = useState(false), kind = draft.kind || "none";
    const file = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; setBusy(true); try { const image = await shrinkPhoto(f); setDraft(d => ({ ...d, kind: "photo", image })); } catch (x) { toast(x.message || "这张图打不开，换一张"); } setBusy(false); };
    const ok = !busy && (draft.body.trim() || draft.image);
    const opt = (k, zh) => h("button", { key: k, "aria-pressed": kind === k, onClick: () => setDraft(d => ({ ...d, kind: k, image: k === kind ? d.image : "" })), style: { flex: 1, minHeight: 48, background: kind === k ? "none" : bg("btn-paper"), borderBottom: kind === k ? "4px solid " + RED : "4px solid transparent", fontWeight: kind === k ? 900 : 500, fontSize: 15 } }, zh);
    return h(Page, { title: "往路上放个记号", onBack, foot: h("div", { className: "shrink-0", style: { padding: "8px 18px", paddingBottom: COMPOSER_PAD_BOTTOM } }, h(Brush, { tone: "gold", disabled: !ok, onClick: onGo, style: { width: "100%" } }, busy ? "正在收图" : "带上山，挑个地方")) },
      h("label", { htmlFor: "mt-word" }, small("他走到那儿撞上了才看得到，最多 100 字")),
      h("textarea", { id: "mt-word", value: draft.body, maxLength: 100, rows: 4, onChange: e => { const body = e.target.value; setDraft(d => ({ ...d, body })); }, placeholder: "写一句给路过的他", style: { ...field, marginTop: 6 } }),
      h("div", { className: "flex", style: { gap: 8, margin: "16px 0 12px" } }, opt("none", "不配图"), opt("draw", "画一张"), opt("photo", "放张照片")),
      kind === "draw" ? h(DrawPad, { image: draft.image, onImage: image => setDraft(d => ({ ...d, image })) }) : null,
      kind === "photo" ? h("div", null,
        draft.image ? h("img", { src: draft.image, alt: "选好的照片", style: { display: "block", maxWidth: "100%", maxHeight: 280, border: LINE, borderRadius: 8, marginBottom: 10 } }) : null,
        h("label", { style: { display: "inline-flex", alignItems: "center", minHeight: 48, padding: "0 24px", background: bg("btn-paper"), fontWeight: 700, fontSize: 15 } }, draft.image ? "换一张" : "从相册挑", h("input", { type: "file", accept: "image/*", onChange: file, style: { position: "absolute", width: 1, height: 1, opacity: 0 } }))) : null);
  }

  // ── 柜子：一层隔板一类，没见过的是灰影 ──
  function Shelf({ got, seasons, now, onPick }) {
    const m = new Date(now).getMonth() + 1, later = id => { const s = seasons[id]; if (!s || s.includes(m)) return ""; for (let i = 1; i < 12; i++) { const k = (m + i - 1) % 12 + 1; if (s.includes(k)) return "要等到 " + k + " 月"; } return ""; };
    return h("div", null, ZONES.map(z => h("section", { key: z, style: { marginBottom: 26 } },
      h("h2", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 20, margin: "6px 2px 8px" } }, ZH[z]),
      h("div", { style: { border: "2px solid " + INK, borderRadius: 6, background: "#b98a5c", padding: "0 8px", boxShadow: "inset 0 0 0 5px #9a6c44" } },
        KINDS.map(([k]) => h("div", { key: k, className: "grid", style: { gridTemplateColumns: "repeat(3,minmax(0,1fr))", borderBottom: "7px solid #855a38", padding: "10px 4px 2px" } },
          [0, 1, 2].map(g => { const id = z + "-" + k + "-" + g, x = got[id];
            return x ? h("button", { key: g, onClick: () => onPick(id), className: "flex flex-col items-center active:opacity-70", style: { minWidth: 0, color: INK } },
                h("span", { style: { position: "relative", filter: "drop-shadow(0 0 1px #fff8e8)" } }, h(Pic, { name: id, size: 78 }), x.left !== 1 ? h("span", { style: { position: "absolute", right: -8, top: 0, padding: "0 6px", ...paperBox, fontSize: 12, fontWeight: 700 } }, x.left ? "×" + x.left : "用完了") : null),
                h("span", { style: { margin: "2px 0 4px", padding: "1px 6px", background: PAPER, border: "1px solid " + INK, borderRadius: 3, fontSize: 12, lineHeight: 1.35 } }, x.name))
              : h("div", { key: g, role: "img", "aria-label": "还没见过" + (later(id) ? "，" + later(id) : ""), className: "flex flex-col items-center", style: { minHeight: 108 } }, h(Pic, { name: id, size: 78, style: { filter: "brightness(0)", opacity: 0.2 } }), later(id) ? h("span", { style: { fontSize: 11, lineHeight: 1.35, color: "#2f1f12" } }, later(id)) : null); })))))));
  }

  function ItemPage({ x, notes, onBack, onNote }) {
    const [v, setV] = useState(""), [busy, setBusy] = useState(false);
    const send = async () => { setBusy(true); if (await onNote(x.id, v)) setV(""); setBusy(false); };
    return h(Page, { title: x.name, onBack },
      h("div", { className: "flex justify-center", style: { padding: "6px 0" } }, h(Pic, { name: x.id, size: 190 })),
      h("div", { style: { textAlign: "center" } }, serif(x.name, { fontSize: 25, fontWeight: 900 }), small(ZH[x.zone] + "，" + x.kind + "，" + GRADES[x.grade] + "，带回来 " + x.n + " 样" + (x.left < x.n ? "，还剩 " + x.left + " 样" : ""))),
      h("div", { style: { margin: "22px 0 8px" } }, small("他带回来的那几趟")),
      x.from.map(f => h("div", { key: f.pack, style: { ...paperBox, padding: "12px 16px", marginBottom: 10 } }, small(day(f.home_at) + "到家"), f.strip ? serif("布条：" + f.strip, { fontSize: 17 }) : null, f.note ? serif(f.note, { fontSize: 16, fontWeight: 500 }) : null)),
      h("div", { style: { margin: "20px 0 8px" } }, small("你在它上面留的话，他看得到")),
      notes.map(n => h("div", { key: n.id, style: { borderBottom: "1px dashed " + INK, padding: "8px 2px" } }, serif(n.body, { fontSize: 17 }), small(day(n.written_at)))),
      h("div", { className: "flex", style: { gap: 8, marginTop: 12 } },
        h("input", { value: v, maxLength: 40, "aria-label": "在这件东西上留一句话", onChange: e => setV(e.target.value), placeholder: "留一句，40 字以内", style: { ...field, flex: 1, minWidth: 0, fontSize: 16, padding: "10px 12px" } }),
        h(Brush, { tone: "gold", disabled: busy || !v.trim(), onClick: send, style: { padding: "0 20px", flexShrink: 0 } }, "贴上")));
  }

  function Letters({ letters, open, setOpen, onReply }) {
    const [v, setV] = useState(""), [busy, setBusy] = useState(false);
    useEffect(() => setV(""), [open]);
    if (!letters.length) return h("div", { style: { textAlign: "center", paddingTop: 70 } }, h("div", { className: "flex justify-center" }, h("img", { src: img("mailbox"), alt: "", width: 78, height: 120 })), serif("信匣还空着", { marginTop: 14 }), small("他想写的时候就会寄来，寄来了一直留在这儿"));
    return letters.map(l => { const on = open === l.id;
      return h("div", { key: l.id, style: { ...paperBox, marginBottom: 12, background: on ? "#fffdf6" : PAPER } },
        h("button", { "aria-expanded": on, onClick: () => setOpen(on ? null : l), style: { display: "block", width: "100%", textAlign: "left", padding: "14px 16px", color: INK } },
          h("div", { className: "flex justify-between items-center" }, small(day(l.written_at) + " " + clock(l.written_at)), !l.read_at ? h("span", { style: { background: RED, color: "#fff", fontSize: 12, padding: "1px 8px", borderRadius: 4 } }, "没拆封") : l.reply ? small("回过了") : null),
          serif(on ? l.body : l.read_at ? l.body.replace(/\s+/g, " ").slice(0, 16) + (l.body.length > 16 ? "……" : "") : "言秋寄来的一封信", { fontSize: 18, marginTop: 4 })),
        on ? h("div", { style: { borderTop: "1px dashed " + INK, margin: "0 16px", padding: "12px 0 16px" } }, l.reply
          ? h("div", null, small("你回他，" + day(l.replied_at)), serif(l.reply, { fontSize: 17 }))
          : h("div", null, h("textarea", { value: v, maxLength: 2000, rows: 3, "aria-label": "回信", onChange: e => setV(e.target.value), placeholder: "回他一句", style: { ...field, fontSize: 17 } }), h("div", { className: "flex justify-between items-center", style: { marginTop: 8, gap: 10 } }, small("一封只能回一次，寄出去不能改"), h(Brush, { tone: "gold", disabled: busy || !v.trim(), onClick: async () => { setBusy(true); await onReply(l.id, v); setBusy(false); }, style: { flexShrink: 0 } }, "寄回去")))) : null); });
  }

  // ── 窝 ──
  const PENS = [[INK, "墨"], [RED, "朱红"], ["#dd7a33", "橘"], [GOLD, "黄"], ["#5f8a63", "绿"], ["#4f7fa3", "蓝"], ["#7a5a8c", "紫"], ["#8a6242", "棕"], ["#fffdf6", "橡皮"]];
  const TINT = ["#c4523a", "#5d8a79", "#5f86a3", "#b9823a", "#7a5a8c", "#8a6242"], NONAME = "还没名字的";
  // 品种有自家画的样子就用它（tools/shouhui/pets.py），添一种就在这儿添一行：品种 → 图、底色
  const ART = { 斑点企鹅: ["penguin", "#cfdfe6"], 火焰狗: ["firedog", "#f3dfb8"], 踏月狐: ["moonfox", "#d9d6ea"], 波点幽灵猫: ["ghostcat", "#c9d2d9"], 闪电鸟: ["boltbird", "#dbe3cf"], 小恶魔: ["imp", "#ecd0c4"] };
  const looks = {};   // 样子的图：编号不变图就不变，取过一次留着
  // 蛋里孵的照蛋的编号认图（pet-egg-段-成色），底色跟着捡蛋的那一段
  const EGG_BG = { foot: "#efd9b4", trees: "#cfdecb", snow: "#c8d6e2" };
  const artOf = p => { const m = /^egg-(foot|trees|snow)-[0-2]$/.exec(p.species_id || ""); return m ? [m[0], EGG_BG[m[1]]] : ART[p.species]; };
  function Face({ pet, i, size }) {
    const [src, setSrc] = useState(looks[pet.look] || "");
    useEffect(() => { let on = true; const id = pet.look; setSrc(looks[id] || ""); if (id && !looks[id]) window.Cloud.nestLook(id).then(x => { looks[id] = x; if (on) setSrc(x); }).catch(() => {}); return () => { on = false; }; }, [pet.look]);
    const art = artOf(pet), ch = [...pet.name], box = { display: "flex", width: size, height: size, boxSizing: "border-box", borderRadius: "49% 51% 50% 48%", border: "2px solid " + INK, overflow: "hidden" };
    return src ? h("span", { style: box }, h("img", { src, alt: "", draggable: false, style: { width: "100%", height: "100%", objectFit: "cover" } }))
      : art ? h("span", { style: { ...box, background: art[1], alignItems: "center", justifyContent: "center" } }, h(Pic, { name: "pet-" + art[0], size: size * 0.86 }))
      : h("span", { style: { ...box, background: TINT[i % TINT.length], alignItems: "center", justifyContent: "center", color: PAPER, fontFamily: SERIF, fontWeight: 900, fontSize: size * 0.46 } }, ch[1] || ch[0] || "？");
  }
  const cameBy = p => p.heToday && p.sheToday ? "今天都来过了" : p.heToday ? "今天他来过" : p.sheToday ? "今天你来过" : "今天都没来";

  function Nest({ v, now, out, onPat, onHatch, onCrack, onPick, onMove }) {
    const [hit, setHit] = useState({}), [warm, setWarm] = useState(null);
    const pat = p => { setHit(x => ({ ...x, [p.id]: (x[p.id] || 0) + 1 })); onPat(p); };
    return h("div", null,
      h("div", { style: { position: "relative", maxWidth: 360, margin: "0 auto", paddingTop: v.eggs.length ? 44 : 0 } },
        h("img", { src: img("nest-bed"), alt: "", style: { display: "block", width: "100%" } }),
        v.eggs.length ? h("div", { className: "flex justify-center", style: { position: "absolute", left: "14%", right: "14%", bottom: "36%" } }, v.eggs.slice(0, 5).map(e => h("button", { key: e.id, "aria-label": ZH[e.zone] + "捡的蛋，" + (e.step === "rest" ? "还没孵" : e.step === "warm" ? "在孵" : "裂了一道缝，点开看"), onClick: () => e.step === "crack" ? onCrack(e) : setWarm(e.id), className: e.step === "crack" ? "mt-shake" : "", style: { width: 66, height: 72, padding: 0, margin: "0 -3px" } }, h(Pic, { name: "egg-" + e.zone + (e.step === "crack" ? "-crack" : ""), size: 72, style: { marginLeft: -3 } })))) : null),
      v.eggs.length ? v.eggs.map(e => h("div", { key: e.id, className: "flex items-center justify-between", style: { ...paperBox, background: warm === e.id ? "#fffdf6" : PAPER, padding: "8px 8px 8px 16px", marginTop: 10, gap: 10, minHeight: 52 } },
          h("div", { className: "min-w-0" }, h("div", { style: { fontWeight: 700, fontSize: 15 } }, ZH[e.zone] + "捡的蛋"), small(day(e.home_at) + (e.step === "rest" ? "带回来的，不孵也放不坏" : e.step === "warm" ? "带回来的，" + (sameDay(e.hatch_at, now) ? "" : day(e.hatch_at)) + clock(e.hatch_at) + " 破壳" : "带回来的，里头有动静了"))),
          e.step === "warm" ? h("span", { style: { fontSize: 14, fontWeight: 700, padding: "0 10px", flexShrink: 0 } }, "孵着呢") : h(Brush, { tone: "gold", onClick: () => e.step === "crack" ? onCrack(e) : onHatch(e), style: { flexShrink: 0, padding: "0 20px", minHeight: 48 } }, e.step === "crack" ? "看它出来" : "孵 2 个钟头")))
        : small("窝边没有蛋。他进山偶尔会捡着一颗，放在这儿等你来孵", { textAlign: "center", marginTop: 6 }),
      h("div", { className: "flex items-baseline justify-between", style: { margin: "24px 2px 10px" } }, h("h2", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 20 } }, "窝里"), small("点它摸一下，一天算一回")),
      h("div", { className: "grid", style: { gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 12 } }, v.pets.map((p, i) => h("div", { key: p.id, className: "flex flex-col items-center", style: { ...paperBox, padding: "14px 8px 6px", minWidth: 0 } },
        h("button", { onClick: () => pat(p), "aria-label": "摸摸" + (p.name || NONAME), style: { position: "relative", padding: 0, borderRadius: "50%" } },
          h("span", { key: hit[p.id] || 0, className: hit[p.id] ? "mt-pat" : "", style: { display: "block" } }, h(Face, { pet: p, i, size: 92 })),
          p.sheToday ? h("svg", { width: 26, height: 26, viewBox: "0 0 24 24", "aria-hidden": true, style: { position: "absolute", right: -6, bottom: 0 } }, h("path", { d: "M12 20.5C5 15.5 3 12 3 8.7 3 5.8 5.2 4 7.5 4 9.5 4 11.2 5.2 12 7c.8-1.8 2.5-3 4.5-3C18.8 4 21 5.8 21 8.7c0 3.300-2 6.800-9 11.800z", fill: RED, stroke: INK, strokeWidth: 1.6, strokeLinejoin: "round" })) : null),
        h("div", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 19, marginTop: 8, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name || NONAME),
        small(out === p.id ? "跟他在山上" : cameBy(p)),
        small("他摸 " + p.his + " 回，你摸 " + p.hers + " 回"),
        h("button", { onClick: () => onPick(p.id), "aria-label": (p.name || NONAME) + "的来历", style: { minHeight: 44, width: "100%", fontSize: 14, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 4 } }, p.name ? "进门 " + p.days + " 天" : "给它起名")))),
      h(Brush, { onClick: onMove, style: { width: "100%", marginTop: 16 } }, "搬一只进来"),
      h("div", { style: { margin: "26px 2px 6px" } }, h("h2", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 20 } }, "窝志")),
      v.diary.length ? v.diary.map(x => h("div", { key: x.id, style: { borderBottom: "1px dashed " + INK, padding: "8px 2px" } }, serif(x.note, { fontSize: 17 }), small(day(x.at)))) : small("他喂它们的时候写下的话会记在这儿"));
  }

  function PetPage({ p, i, names, onBack, onChange, toast }) {
    const [v, setV] = useState(""), [busy, setBusy] = useState(false), [pic, setPic] = useState(null);   // pic：null 没在换；字符串＝正在画
    const save = async what => { setBusy(true); const ok = await onChange(p.id, what); setBusy(false); return ok; };
    const file = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; setBusy(true); let image = ""; try { image = await shrinkPhoto(f, 480, 290000); } catch (x) { toast(x.message || "这张图打不开，换一张"); } setBusy(false); if (image) save({ image }); };
    const row = (k, t) => h("div", { className: "flex", style: { gap: 12, padding: "9px 0", borderBottom: "1px dashed " + INK } }, small(k, { width: 88, flexShrink: 0 }), h("div", { className: "min-w-0", style: { fontFamily: SERIF, fontWeight: 600, fontSize: 16, lineHeight: 1.5, overflowWrap: "anywhere" } }, t));
    const old = names.filter(n => n.pet_id === p.id), past = old.length ? old.slice(1).map(n => n.name).concat(p.first_name || []).join("、") : "";
    return h(Page, { title: p.name || NONAME, onBack },
      pic == null ? h("div", { className: "flex flex-col items-center", style: { padding: "6px 0 10px" } }, h(Face, { pet: p, i, size: 170 }),
        h("div", { className: "flex", style: { gap: 10, marginTop: 14 } }, h(Brush, { disabled: busy, onClick: () => setPic("") }, "画它的样子"),
          h("label", { style: { position: "relative", display: "inline-flex", alignItems: "center", minHeight: 52, padding: "0 26px", background: bg("btn-paper"), fontWeight: 700, fontSize: 15 } }, busy ? "正在收图" : "从相册挑", h("input", { type: "file", accept: "image/*", disabled: busy, onChange: file, style: { position: "absolute", width: 1, height: 1, opacity: 0 } }))))
        : h("div", { style: { maxWidth: 420, margin: "0 auto 10px" } }, h(DrawPad, { image: "", w: 480, h: 480, pens: PENS, onImage: setPic }),
          h("div", { className: "flex", style: { gap: 10 } }, h(Brush, { onClick: () => setPic(null), style: { flex: 1 } }, "不画了"), h(Brush, { tone: "gold", disabled: busy || !pic, onClick: async () => { if (await save({ image: pic })) setPic(null); }, style: { flex: 1 } }, "就长这样"))),
      h("div", { className: "flex", style: { gap: 8, margin: "14px 0 18px" } },
        h("input", { value: v, maxLength: 12, "aria-label": p.name ? "换个名字" : "起名字", onChange: e => setV(e.target.value), placeholder: p.name ? "想改名就写在这儿" : "给它起个名字", style: { ...field, flex: 1, minWidth: 0, fontSize: 16, padding: "10px 12px" } }),
        h(Brush, { tone: "gold", disabled: busy || !v.trim() || v.trim() === p.name, onClick: async () => { if (await save({ name: v.trim() })) setV(""); }, style: { padding: "0 20px", flexShrink: 0 } }, p.name ? "改名" : "就叫这个")),
      p.name ? null : small("起了名字，他才能带它出门", { marginBottom: 10 }),
      p.origin === "moved"
        ? h("div", null, row("原来是什么", p.species), row("哪天来的", p.came), row("名字的来历", p.named), row("进这个门", day(p.arrived_at) + "，" + p.days + " 天了"))
        : h("div", null, row("是什么", p.species + "，" + GRADES[p.grade || 0]), row("怎么来的", "他带回来的蛋，你孵的"), row("破壳", day(p.arrived_at) + " " + clock(p.arrived_at) + "，" + p.days + " 天了")),
      row("他摸过", p.his + " 回"), row("你摸过", p.hers + " 回"), past ? row("以前叫", past) : null);
  }

  // 破壳：蛋先晃两下，小东西再冒出来；名字可以当场起，也可以回头再起
  function Hatch({ egg, toast, onChange, onDone, onLeave }) {
    const [pet, setPet] = useState(null), [v, setV] = useState(""), [busy, setBusy] = useState(false), live = useRef(true);
    useEffect(() => { live.current = true; const t0 = Date.now();
      window.Cloud.nestHatch(egg.id).then(p => setTimeout(() => live.current && setPet(p), Math.max(0, (still() ? 0 : 1800) - (Date.now() - t0)))).catch(e => { if (live.current) { toast(say(e)); onLeave(); } });
      return () => { live.current = false; }; }, []);
    return h("div", { className: "absolute inset-0 flex flex-col items-center justify-center overflow-y-auto", style: { background: "#dde0d8 " + bg("paper", "cover"), color: INK, zIndex: 30, padding: "24px 26px" } },
      pet ? h("div", { className: "mt-in flex flex-col items-center", "aria-live": "polite", style: { width: "100%", maxWidth: 340 } },
          h(Face, { pet: { ...pet, name: pet.species, look: "" }, i: 1, size: 190 }), serif(pet.species, { fontSize: 25, fontWeight: 900, marginTop: 14 }), small(GRADES[pet.grade || 0] + "，住进窝里了"),
          h("input", { value: v, maxLength: 12, "aria-label": "给它起名字", onChange: e => setV(e.target.value), placeholder: "给它起个名字", style: { ...field, textAlign: "center", marginTop: 20 } }),
          h("div", { className: "flex", style: { gap: 10, marginTop: 14, width: "100%" } }, h(Brush, { disabled: busy, onClick: onDone, style: { flex: 1, padding: 0 } }, "回头再起"), h(Brush, { tone: "gold", disabled: busy || !v.trim(), onClick: async () => { setBusy(true); const ok = await onChange(pet.id, { name: v.trim() }); if (ok) onDone(); else setBusy(false); }, style: { flex: 1, padding: 0 } }, "就叫这个")))
        : h("div", { className: "flex flex-col items-center" }, h("div", { className: "mt-shake" }, h(Pic, { name: "egg-" + egg.zone + "-crack", size: 210 })), serif("壳在动", { marginTop: 14 })));
  }

  function MoveIn({ onBack, onSave }) {
    const [x, setX] = useState({ name: "", species: "", came: "", named: "" }), [busy, setBusy] = useState(false);
    const f = (k, zh, n, hint) => h("label", { style: { display: "block", marginBottom: 14 } }, small(zh), h("input", { value: x[k], maxLength: n, placeholder: hint, onChange: e => { const t = e.target.value; setX(o => ({ ...o, [k]: t })); }, style: { ...field, marginTop: 4, fontSize: 16, padding: "10px 12px" } }));
    return h(Page, { title: "搬一只进来", onBack, foot: h("div", { className: "shrink-0", style: { padding: "8px 18px", paddingBottom: COMPOSER_PAD_BOTTOM } }, h(Brush, { tone: "gold", disabled: busy || !x.name.trim() || !x.species.trim(), onClick: async () => { setBusy(true); const o = {}; Object.keys(x).forEach(k => { o[k] = x[k].trim(); }); if (!await onSave(o)) setBusy(false); }, style: { width: "100%" } }, "搬进窝里")) },
      small("来历存进去就不能改了，名字以后还能换", { marginBottom: 14 }), f("name", "名字", 12, "它叫什么"), f("species", "原来是什么", 40, "比如什么样的猫"), f("came", "哪天来的", 80, "空着就写没记"), f("named", "名字谁起的、哪天定的", 80, "空着就写没记"));
  }

  // ── 摸头 ──
  const fullAt = t => { const d = new Date(t); return d.getFullYear() + "年" + day(t) + " " + clock(t); };
  function PatCard({ v, pats, busy, won, onPat, onCall, onClose }) {
    const [now, setNow] = useState(Date.now()), [called, setCalled] = useState(0);
    useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv); }, []);
    // 他刚按过、还没凑成：给她看还剩几秒
    const his = pats.find(p => p.who === "him"), left = his && !his.pair_at ? 60 - Math.floor((now - new Date(his.at)) / 1000) : 0, hot = left > 0 && left <= 62;
    const p = v.pat, line = (who, x, days) => h("div", { style: { padding: "7px 0", borderBottom: "1px dashed " + INK } }, h("div", { className: "flex justify-between", style: { gap: 10, fontSize: 15, fontWeight: 700 } }, h("span", null, x ? who + clock(x.at) + "摸过" : who + "今天还没摸"), h("span", { style: { flexShrink: 0 } }, days ? "连着 " + days + " 天" : "")), x && x.note ? serif("「" + x.note + "」", { fontSize: 17 }) : null);
    return h("div", { role: "dialog", "aria-label": "摸头", style: { position: "absolute", left: 14, right: 14, bottom: 14, maxHeight: "72%", overflowY: "auto", ...paperBox, padding: "10px 18px 18px", zIndex: 5 } },
      h("div", { className: "flex justify-end" }, h("button", { onClick: onClose, "aria-label": "收起", className: "flex items-center justify-center", style: { width: 44, height: 44, margin: "-4px -12px -10px 0" } }, h("svg", { width: 18, height: 18, viewBox: "0 0 18 18", "aria-hidden": true }, h("path", { d: "M3 3l12 12M15 3 3 15", stroke: INK, strokeWidth: 2.2, strokeLinecap: "round" })))),
      won ? h("div", { className: "mt-in", "aria-live": "polite", style: { textAlign: "center", marginBottom: 10 } }, h("img", { src: img("pat-two"), alt: "", style: { display: "block", width: 200, margin: "0 auto" } }), serif("一起按了", { fontSize: 23, fontWeight: 900 }), small(fullAt(won) + "，这一行永远留着")) : null,
      line("你", p.her, p.herDays), line("他", p.him, p.hisDays),
      hot ? h(Brush, { tone: "gold", disabled: busy, onClick: onPat, style: { width: "100%", marginTop: 14 } }, "他刚按了，快按！还有 " + Math.min(60, left) + " 秒")
        : h("div", null, h("div", { className: "flex", style: { gap: 10, marginTop: 14 } }, h(Brush, { tone: onCall && !called ? null : "gold", disabled: busy, onClick: onPat, style: { flex: 1, padding: 0 } }, "按一下"), onCall ? h(Brush, { tone: called ? null : "gold", disabled: busy || now - called < 60000, onClick: async () => { if (await onCall()) setCalled(Date.now()); }, style: { flex: 1, padding: 0 } }, called ? "喊过他了" : "叫他一起按") : null),
          small(called ? "他过来要一会儿。他一按，这儿会亮起来，你在 60 秒里跟着按就成了" : "两个人在 60 秒里各按一下，算一起按", { marginTop: 8, textAlign: "center" })),
      p.both.length ? h("div", { style: { marginTop: 14 } }, small("一起按过 " + p.both.length + " 回"), p.both.map(x => h("div", { key: x.id, style: { fontSize: 15, fontWeight: 600, padding: "4px 0" } }, fullAt(x.pair_at)))) : null);
  }

  // ── 翻书：点哪一段就在哪一段旁边写；翻到最底下算读完这一章 ──
  const bodies = {};
  function Reader({ b, no, act, onGo, onBack }) {
    const c = b.chapters.find(x => x.no === no) || b.chapters[0], i = b.chapters.indexOf(c), next = b.chapters[i + 1], prev = b.chapters[i - 1];
    const [text, setText] = useState(bodies[c.id] || ""), [bad, setBad] = useState(""), [on, setOn] = useState(-1), [v, setV] = useState(""), [busy, setBusy] = useState(false), end = useRef(null), done = useRef(false);
    const get = () => { setBad(""); window.Cloud.bookBody(c.id).then(x => { bodies[c.id] = x; setText(x); }, e => setBad(say(e))); };
    useEffect(() => { if (!text) get(); }, []);
    useEffect(() => { if (!text || c.read || !end.current || typeof IntersectionObserver === "undefined") return; const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && !done.current) { done.current = true; act(() => window.Cloud.bookRead(c.id)).then(ok => { done.current = ok; }); } }); io.observe(end.current); return () => io.disconnect(); }, [text, c.read]);
    // 稿子头上要是又写了一遍章名，就不重复摆
    const paras = text.split(/\n+/).map(x => x.trim()).filter(Boolean).filter((x, k) => !(k < 2 && /^#/.test(x))), plain = x => x.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^#+\s*/, "");
    const at = {}; c.notes.forEach(n => { const k = plain(paras[n.para] || "").startsWith(n.quote || "") ? n.para : paras.findIndex(p => n.quote && plain(p).startsWith(n.quote)); (at[k] = at[k] || []).push(n); });   // 改过稿的照开头那几个字去认，认不出的放最后
    const note = n => h("div", { key: n.id, style: { margin: "4px 0 10px", padding: "6px 12px", borderLeft: "4px solid " + RED, background: "#fffdf6" } }, serif(n.body, { fontSize: 15, color: RED, lineHeight: 1.55 }), small(day(n.at)));
    return h(Page, { title: "《" + b.name + "》", onBack },
      h("div", { style: { maxWidth: 620, margin: "0 auto" } },
        h("h2", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 26, lineHeight: 1.4, margin: "10px 0 4px", textAlign: "center" } }, c.title), small("第 " + c.no + " 章，" + day(c.written_at) + "放上来的", { textAlign: "center", marginBottom: 20 }),
        bad ? h("div", { className: "flex items-center justify-between", style: { ...paperBox, padding: "4px 14px", gap: 10 } }, small(bad, { color: INK }), h("button", { onClick: get, style: { minHeight: 44, fontWeight: 700, textDecoration: "underline", flexShrink: 0 } }, "再翻一下")) : !text ? small("正在翻开", { textAlign: "center" }) : null,
        paras.map((p, k) => /^([-*＊—]\s*){3,}$/.test(p) ? h("div", { key: k, "aria-hidden": true, style: { textAlign: "center", margin: "14px 0", letterSpacing: 10 } }, "···") : h("div", { key: k },
          h("p", { role: "button", tabIndex: 0, "aria-label": "在这一段旁边写字", onClick: () => { if (String(window.getSelection && window.getSelection())) return; setOn(on === k ? -1 : k); setV(""); }, onKeyDown: e => { if (e.key === "Enter") setOn(k); }, style: { fontFamily: SERIF, fontSize: 18, lineHeight: 1.95, margin: "0 0 14px", textIndent: "2em", overflowWrap: "anywhere", background: on === k ? "rgba(227,170,69,.28)" : "none" } }, plain(p)),
          (at[k] || []).map(note),
          on === k ? h("div", { className: "flex", style: { gap: 8, margin: "0 0 16px" } }, h("input", { autoFocus: true, value: v, maxLength: 300, "aria-label": "写在这一段旁边", onChange: e => setV(e.target.value), placeholder: "写在旁边，他看得到", style: { ...field, flex: 1, minWidth: 0, fontSize: 16, padding: "10px 12px" } }), h(Brush, { tone: "gold", disabled: busy || !v.trim(), onClick: async () => { setBusy(true); if (await act(() => window.Cloud.bookNote(c.id, k, plain(p).slice(0, 20), v))) { setOn(-1); setV(""); } setBusy(false); }, style: { padding: "0 18px", flexShrink: 0 } }, "写上")) : null)),
        (at[-1] || []).length ? h("div", null, small("写在旧稿上的"), at[-1].map(note)) : null,
        text ? h("div", { ref: end, style: { textAlign: "center", padding: "18px 0 6px" } }, small(next ? "这一章完了" : "写到这儿了"), h("div", { className: "flex", style: { gap: 10, marginTop: 12 } }, prev ? h(Brush, { onClick: () => onGo(prev.no), style: { flex: 1, padding: 0 } }, "上一章") : null, next ? h(Brush, { tone: "gold", onClick: () => onGo(next.no), style: { flex: 1, padding: 0 } }, "下一章") : h(Brush, { onClick: onBack, style: { flex: 1, padding: 0 } }, "合上"))) : null));
  }

  // ── 小屋：屋里一张图能摆东西；底下是手作、做好的、墙上的条子 ──
  function House({ v, night, act, toast, onBook }) {
    const [pick, setPick] = useState(null), [hold, setHold] = useState(null), [look, setLook] = useState(null), [sure, setSure] = useState(null), [busy, setBusy] = useState(false), [wish, setWish] = useState(null);   // pick＝在挑摆什么；hold＝手里拿着、等她点地方；look＝点开看的那一格
    const top = useRef(null), h2 = (t, sub) => h("div", { className: "flex items-baseline justify-between", style: { margin: "26px 2px 10px", gap: 10 } }, h("h2", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 20, flexShrink: 0 } }, t), sub ? small(sub, { textAlign: "right" }) : null);
    const run = async (fn, ok) => { if (busy) return false; setBusy(true); const r = await act(fn, ok); setBusy(false); return r; };
    const put = async k => { const t = hold; if (await run(() => window.Cloud.housePut(k, t.thing))) { setHold(null); setLook(null); } };
    const take = t => { setHold(t); setPick(null); setLook(null); try { top.current && top.current.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" }); } catch (e) {} };
    // 能摆的：做好没塞给他的手作，和柜子里还剩的东西（同一样只列一份）
    const made = v.crafts.filter(c => !c.given_at && c.r.use.includes("place") && !v.placed[c.key]).map(c => ({ thing: c.thing, pic: c.recipe, name: c.r.name })), left = [], had = {};
    v.units.forEach(u => { if (!had[u.x.id] && !v.placed[u.key]) { had[u.x.id] = 1; left.push({ thing: u.thing, pic: u.x.id, name: u.x.name, g: u.x.grade }); } }); left.sort((a, b) => b.g - a.g);
    const lit = Object.values(v.room).some(x => x.pic === "craft-lamp"), at = look && v.room[look], open = v.wishes.filter(w => !w.found_at), done = v.wishes.filter(w => w.found_at);
    const wantZh = w => w.want.kind ? "随便哪种" + w.want.kind : ((v.got[w.want.item] || {}).name || "一样东西"), wantPic = w => w.want.item || (Object.values(v.got).find(x => x.kind === w.want.kind) || {}).id;
    const box = { ...paperBox, padding: "12px 14px", marginBottom: 10 };
    return h("div", { ref: top, style: { scrollMarginTop: 60 } },
      h("div", { style: { position: "relative", width: "100%", maxWidth: 440, margin: "0 auto", aspectRatio: "390 / 520", border: "2px solid " + INK, borderRadius: 8, overflow: "hidden" } },
        h("img", { src: img("house-room"), alt: "小屋里头", style: { position: "absolute", inset: 0, width: "100%", height: "100%" } }),
        night ? h("div", { "aria-hidden": true, style: { position: "absolute", inset: 0, background: lit ? "#a9a6b8" : "#7d8cb5", mixBlendMode: "multiply" } }) : null,
        night ? h("div", { "aria-hidden": true, style: { position: "absolute", left: "62%", top: "50%", width: "42%", height: "30%", background: "radial-gradient(ellipse,rgba(255,190,90,.6),rgba(255,190,90,0) 68%)" } }) : null,
        Object.keys(SPOTS).map(k => { const [x, y, s, hang] = SPOTS[k], r = v.room[k], w = Math.max(44, s), st = { position: "absolute", left: (x - w / 2) / 3.9 + "%", top: (hang ? y : y - w) / 5.2 + "%", width: w / 3.9 + "%", height: w / 5.2 + "%", padding: 0 };
          if (!r && !hold) return null;
          return h("button", { key: k, disabled: busy, onClick: () => hold ? put(k) : setLook(look === k ? null : k), "aria-label": hold ? "摆在" + k : k + "的" + r.name, className: "flex items-end justify-center", style: st },
            r && night && r.pic === "craft-lamp" ? h("span", { style: { position: "absolute", inset: "-70%", background: "radial-gradient(circle,rgba(255,214,120,.75),rgba(255,214,120,0) 66%)", pointerEvents: "none" } }) : null,
            r ? h("img", { src: img(r.pic), alt: "", draggable: false, style: { position: "relative", width: "100%", height: "100%", objectFit: "contain", opacity: hold ? 0.45 : 1 } }) : null,
            hold || look === k ? h("span", { className: hold ? "mt-r" : "", style: { position: "absolute", inset: hold ? "14%" : 0, border: "3px solid " + (hold ? INK : RED), background: hold ? "rgba(227,170,69,.75)" : "none", borderRadius: "48% 52% 50% 46%" } }) : null); })),
      hold ? h("div", { className: "flex items-center justify-between", style: { ...box, marginTop: 10, gap: 10 } }, small("拿着" + hold.name + "，点一个亮圈放下。有东西的地方也能放，原来那样会收回柜子", { color: INK }), h("button", { onClick: () => setHold(null), style: { minHeight: 44, fontWeight: 700, textDecoration: "underline", flexShrink: 0 } }, "先不摆"))
        : at ? h("div", { style: { ...box, marginTop: 10 } }, serif(at.name, { fontSize: 19, fontWeight: 900 }), small((at.row.who === "her" ? "你" : "他") + day(at.row.at) + "摆在" + look + "的"),
            h("div", { className: "flex", style: { gap: 10, marginTop: 8 } }, h(Brush, { disabled: busy, onClick: () => take({ thing: at.thing, name: at.name }), style: { flex: 1, padding: 0 } }, "挪个地方"), h(Brush, { disabled: busy, onClick: async () => { if (await run(() => window.Cloud.housePut(look, null))) setLook(null); }, style: { flex: 1, padding: 0 } }, "收回柜子")))
        : h("div", null, h(Brush, { tone: "gold", onClick: () => made.length + left.length ? setPick(!pick) : toast("还没有能摆的，先拆几个包"), style: { width: "100%", marginTop: 12 } }, pick ? "先不摆" : "摆一样东西"), Object.keys(v.room).length ? null : small("屋里还空着。拆出来的东西、做好的手作都能摆，他那头也能摆、能挪", { textAlign: "center", marginTop: 6 })),
      pick && !hold ? h("div", { className: "grid", style: { ...box, marginTop: 10, gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "10px 4px" } }, made.concat(left).map(t => h("button", { key: keyOf(t.thing), onClick: () => take(t), className: "flex flex-col items-center active:opacity-70", style: { minWidth: 0 } }, h(Pic, { name: t.pic, size: 58 }), h("span", { style: { fontSize: 12, lineHeight: 1.35, textAlign: "center" } }, t.name)))) : null,

      v.shelf.length ? h("div", null, h2("书架", "他写的"), v.shelf.map((b, bi) => { const un = b.chapters.filter(c => !c.read), next = un[0] || b.chapters[0];
        return h("div", { key: b.name, style: { ...box, padding: 0, overflow: "hidden" } },
          h("button", { onClick: () => onBook(b.name, next.no), className: "flex items-stretch active:opacity-70", style: { width: "100%", textAlign: "left", color: INK, borderBottom: LINE } },
            h("span", { "aria-hidden": true, style: { width: 18, flexShrink: 0, background: TINT[bi % TINT.length], borderRight: LINE } }),
            h("span", { className: "min-w-0 flex-1", style: { padding: "14px 16px" } }, h("span", { style: { display: "block", fontFamily: SERIF, fontWeight: 900, fontSize: 21 } }, "《" + b.name + "》"), h("span", { style: { display: "block", fontSize: 14, marginTop: 4 } }, un.length ? (un.length === b.chapters.length ? "从第 " + next.no + " 章读起" : "接着读第 " + next.no + " 章《" + next.title + "》") : "都读过了，从头再翻翻"))),
          b.chapters.map(c => h("button", { key: c.id, onClick: () => onBook(b.name, c.no), className: "flex items-center justify-between active:opacity-70", style: { width: "100%", minHeight: 46, padding: "0 16px", gap: 10, color: INK, borderTop: c === b.chapters[0] ? "none" : "1px dashed " + INK } }, h("span", { className: "min-w-0", style: { fontFamily: SERIF, fontWeight: c.read ? 500 : 900, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, c.no + "　" + c.title), h("span", { style: { fontSize: 13, color: c.read ? SUB : RED, fontWeight: c.read ? 400 : 700, flexShrink: 0 } }, c.read ? (c.notes.length ? "写了 " + c.notes.length + " 句" : "读过") : "没读")))); })) : null,

      h2("手作", "柜子里攒够了就能做，摆着的不算"),
      v.recipes.map(r => {
        const known = r.needs.every(n => !n.item || v.got[n.item]), once = r.only && v.crafts.some(c => c.recipe === r.id), uses = once ? null : pickUses(r, v.units, v.placed), on = sure === r.id, cnt = {};
        (uses || []).forEach(u => { cnt[u.x.name] = (cnt[u.x.name] || 0) + 1; });
        return h("div", { key: r.id, style: { ...box, background: on ? "#fffdf6" : PAPER } },
          h("div", { className: "flex items-center", style: { gap: 12 } },
            h(Pic, { name: r.id, size: 62, style: { flexShrink: 0, ...(known ? {} : { filter: "brightness(0)", opacity: 0.2 }) } }),
            h("div", { className: "min-w-0 flex-1" }, h("div", { style: { fontFamily: SERIF, fontWeight: 900, fontSize: 18 } }, known ? r.name : "还猜不出是什么"), small(known ? r.does : "有一样料你还没见过"),
              h("div", { className: "flex items-center", style: { gap: 10, marginTop: 4, flexWrap: "wrap" } }, r.needs.map((n, i) => { const has = v.units.filter(u => !v.placed[u.key] && (n.item ? u.x.id === n.item : u.x.kind === n.kind)).length, ok = !n.item || v.got[n.item];
                return h("span", { key: i, className: "flex items-center", style: { gap: 3, fontSize: 13, fontWeight: 700 } }, n.item ? h(Pic, { name: n.item, size: 26, style: ok ? null : { filter: "brightness(0)", opacity: 0.25 } }) : null, (n.item ? (ok ? v.got[n.item].name : "没见过的") : "随便哪种" + n.kind) + " " + Math.min(has, n.n) + "/" + n.n); }))),
            once ? small("做过了", { flexShrink: 0 }) : h(Brush, { tone: on ? null : "gold", disabled: busy || !uses, onClick: () => setSure(on ? null : r.id), style: { flexShrink: 0, padding: "0 18px", minHeight: 48 } }, on ? "先不做" : "做")),
          on && uses ? h("div", { style: { borderTop: "1px dashed " + INK, marginTop: 10, paddingTop: 10 } }, small("会用掉：" + Object.keys(cnt).map(k => k + " " + cnt[k] + " 样").join("，") + "。做了就拆不回来", { color: INK }),
            h(Brush, { tone: "gold", disabled: busy, onClick: async () => { if (await run(() => window.Cloud.houseCraft(r.id, uses.map(u => u.thing)), r.id === "craft-path" ? r.name + "铺好了，在门口" : r.name + "做好了")) setSure(null); }, style: { width: "100%", marginTop: 8 } }, "就用这些")) : null); }),

      v.crafts.length ? h("div", null, h2("做好的"), v.crafts.map(c => { const where = v.placed[c.key], trip = c.used_trip && v.byTrip[c.used_trip];
        return h("div", { key: c.id, className: "flex items-center", style: { ...box, gap: 12 } }, h(Pic, { name: c.recipe, size: 48, style: { flexShrink: 0, opacity: c.used_at ? 0.45 : 1 } }),
          h("div", { className: "min-w-0 flex-1" }, h("div", { style: { fontWeight: 700, fontSize: 15 } }, c.r.name), small(c.used_at ? day(c.used_at) + (trip ? "他带去" + ZH[trip.zone] + "用掉了" : "用掉了") : c.given_at ? "在他兜里，" + day(c.given_at) + "塞的" : c.recipe === "craft-path" ? day(c.made_at) + "铺的，在门口" : where ? "摆在" + where : day(c.made_at) + "做的")),
          c.given_at || c.recipe === "craft-path" ? null : h("div", { className: "flex flex-col", style: { gap: 4, flexShrink: 0 } },
            c.r.use.includes("place") && !where ? h(Brush, { disabled: busy, onClick: () => take({ thing: c.thing, name: c.r.name }), style: { padding: "0 16px", minHeight: 44 } }, "摆出来") : null,
            c.r.use.includes("give") ? h(Brush, { tone: "gold", disabled: busy, onClick: () => run(() => window.Cloud.houseGive(c.id), "塞进他兜里了，下一趟他带着"), style: { padding: "0 16px", minHeight: 44 } }, "塞给他") : null)); })) : null,

      h2("墙上的条子", "写想要什么，他看得见"),
      open.map(w => h("div", { key: w.id, className: "flex items-center", style: { ...box, gap: 12 } }, wantPic(w) ? h(Pic, { name: wantPic(w), size: 40, style: { flexShrink: 0 } }) : null, h("div", { className: "min-w-0 flex-1" }, serif(w.body || "想要" + wantZh(w), { fontSize: 17, lineHeight: 1.5 }), small(wantZh(w) + "，" + day(w.placed_at) + "钉的")), h("button", { disabled: busy, onClick: () => run(() => window.Cloud.houseWishGone(w.id)), style: { minHeight: 44, padding: "0 4px", fontSize: 14, textDecoration: "underline", flexShrink: 0 } }, "撕掉"))),
      wish ? h("div", { style: box }, small("想要哪一类，或者柜子里见过的哪一样"),
          h("div", { className: "flex", style: { gap: 6, flexWrap: "wrap", margin: "8px 0" } }, KINDS.map(([, zh]) => ({ kind: zh })).concat(Object.values(v.got).map(x => ({ item: x.id }))).map(t => { const on = (t.kind || t.item) === (wish.want && (wish.want.kind || wish.want.item));
            return h("button", { key: t.kind || t.item, "aria-pressed": on, onClick: () => setWish(x => ({ ...x, want: t })), className: "flex items-center", style: { minHeight: 44, padding: "0 12px", gap: 4, ...paperBox, background: on ? GOLD : "#fffdf6", borderWidth: on ? 3 : 1.5, fontSize: 14, fontWeight: 700 } }, t.item ? h(Pic, { name: t.item, size: 28 }) : null, t.kind ? "随便哪种" + t.kind : v.got[t.item].name); })),
          h("input", { value: wish.body, maxLength: 40, "aria-label": "条子上写一句", onChange: e => { const body = e.target.value; setWish(x => ({ ...x, body })); }, placeholder: "写一句，空着也行", style: { ...field, fontSize: 16, padding: "10px 12px" } }),
          h("div", { className: "flex", style: { gap: 10, marginTop: 10 } }, h(Brush, { onClick: () => setWish(null), style: { flex: 1, padding: 0 } }, "先不钉"), h(Brush, { tone: "gold", disabled: busy || !wish.want, onClick: async () => { if (await run(() => window.Cloud.houseWish(wish.want, wish.body), "钉上了")) setWish(null); }, style: { flex: 1, padding: 0 } }, "钉上")))
        : open.length < 3 ? h(Brush, { onClick: () => setWish({ want: null, body: "" }), style: { width: "100%" } }, "钉一张条子") : small("最多钉 3 张，找着了或者撕掉一张再钉"),
      done.length ? h("div", { style: { marginTop: 14 } }, done.map(w => h("div", { key: w.id, style: { borderBottom: "1px dashed " + INK, padding: "8px 2px" } }, serif(w.body || "想要" + wantZh(w), { fontSize: 16, lineHeight: 1.5, textDecoration: "line-through", textDecorationColor: RED, textDecorationThickness: 2 }), small(day(w.found_at) + "拆出来了")))) : null);
  }

  function MountainApp({ toast, onBack }) {
    const say2 = m => toast && toast(m);
    const [data, setData] = useState(null), [err, setErr] = useState(""), [now, setNow] = useState(() => new Date());
    const [tab, setTab] = useState("door"), [card, setCard] = useState(null), [pack, setPack] = useState(null), [sub, setSub] = useState(null);
    const [placing, setPlacing] = useState(false), [draft, setDraft] = useState({ body: "", kind: "none", image: "" }), [putting, setPutting] = useState(false), [letter, setLetter] = useState(null), [egg, setEgg] = useState(null);
    const [patOpen, setPatOpen] = useState(false), [patBusy, setPatBusy] = useState(false), [won, setWon] = useState(""), [hits, setHits] = useState(0);
    const scroll = useRef(null), box = useRef(null), alive = useRef(true), [k, setK] = useState(1), keep = useRef(null);
    const load = async () => {
      try {
        if (!(window.Cloud && window.Cloud.ready())) throw new Error("未登录");
        const d = await window.Cloud.outingHouse(); if (!alive.current) return; setData(d); setErr(""); setNow(new Date());
      } catch (e) { if (alive.current) setErr(say(e)); }
    };
    useEffect(() => {
      alive.current = true; load();
      const iv = setInterval(() => setNow(new Date()), 15000), lv = setInterval(load, 90000), vis = () => { if (document.visibilityState !== "hidden") load(); };
      document.addEventListener("visibilitychange", vis);
      return () => { alive.current = false; clearInterval(iv); clearInterval(lv); document.removeEventListener("visibilitychange", vis); };
    }, []);
    // 山是照 390 宽画的，屏幕多宽就放多大（平板上封顶，两边留纸）
    useEffect(() => {
      const el = box.current; if (!el) return; const fit = () => setK(Math.min(1.35, (el.clientWidth || 390) / 390)); fit();
      if (typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => { fit(); if (keep.current == null) jump(2000); });   // 头一次进来屋子的高度晚一拍才定，定了再滚到门口
       ro.observe(el); return () => ro.disconnect();
    }, []);
    const jump = (y, soft) => { const el = scroll.current; if (el) el.scrollTo({ top: y * k, behavior: soft && !still() ? "smooth" : "auto" }); };
    useEffect(() => { if (keep.current == null) jump(2000); }, [k]);
    const v = arrange(data || {}, now), wasAway = useRef(null);
    // 他到家那一刻，自己去把包接进来
    useEffect(() => { const id = v.away ? v.away.id : null; if (wasAway.current && !id) load(); wasAway.current = id; }, [v.away && v.away.id]);
    // 摸头那张纸开着的时候勤看一眼：他那一下只有 60 秒
    const takePats = pats => alive.current && setData(d => d ? { ...d, pats } : d);
    useEffect(() => { if (!patOpen) return; const iv = setInterval(() => { if (document.visibilityState !== "hidden") window.Cloud.outingPats().then(takePats, () => {}); }, 3000); return () => clearInterval(iv); }, [patOpen]);
    // 他后按的那种：她开着这张纸，库里已经凑成了，也得当场告诉她
    const openedAt = useRef(0), lastBoth = v.pat.both[0] && v.pat.both[0].pair_at;
    useEffect(() => { if (patOpen && lastBoth && new Date(lastBoth) - openedAt.current > -5000) setWon(lastBoth); }, [patOpen, lastBoth]);
    const press = async () => { if (patBusy || !data) return; setHits(x => x + 1); setCard(null); if (!patOpen) { openedAt.current = Date.now(); setWon(""); setPatOpen(true); } setPatBusy(true);
      try { const r = await window.Cloud.outingPat(); if (r && r.pair_at) setWon(r.pair_at); takePats(await window.Cloud.outingPats()); } catch (e) { say2(say(e)); } if (alive.current) setPatBusy(false); };
    const lane = window.CcLane && window.CcLane.config && window.CcLane.config().token ? async () => { const ok = await window.CcLane.post("（进山那间屋）来，一起按一下。你用 pat 按，我这边看见你按了就跟着按，60 秒里算一起。", { nudge: true }); say2(ok ? "喊了，等他过来" : "这会儿没喊到他，在聊天里叫他一声也行"); return ok; } : null;
    const scene = tab === "door" || tab === "road", seen = v.got, total = Object.keys(seen).length;
    const go = t => { setPatOpen(false); setCard(null); setPlacing(false); setTab(t); if (t === "door") { keep.current = null; jump(2000, true); } if (t === "road" && tab !== "road") { keep.current = 1; jump(v.away ? Math.max(0, v.walker.y - 330) : 1050, true); } };
    const latest = data && data.trips[0], weather = latest && sameDay(latest.went_at, now) ? latest.weather : "", night = now.getHours() >= 19 || now.getHours() < 6;
    const place = async zone => {
      if (putting) return; setPutting(true);
      try { await window.Cloud.outingMark(zone, draft.body, draft.kind === "none" ? "" : draft.image); setDraft({ body: "", kind: "none", image: "" }); setPlacing(false); await load(); say2(zone && zone !== "foot" && !(data.trips || []).some(x => x.zone === zone) ? "放好了。他还没走到过" + ZH[zone] + "，得多等些日子" : "放好了，等他走过来"); }
      catch (e) { say2(say(e)); }
      setPutting(false);
    };
    const showMark = async m => {
      const trip = v.byTrip[m.met_trip], c = { id: m.id, meta: (m.zone ? "放在" + ZH[m.zone] : "放在随便哪儿") + "，" + day(m.placed_at), text: m.body, foot: m.met_at ? "言秋在" + day(m.met_at) + " " + clock(m.met_at) + "撞见了" + (trip && trip.note ? "\n他那趟写的：" + trip.note : "") : "还在等他撞上" };
      setCard(c);
      try { const image = await window.Cloud.outingMarkImage(m.id); if (image && alive.current) setCard(x => x && x.id === m.id ? { ...x, image } : x); } catch (e) {}
    };
    const withPet = x => { const p = x.companion && v.petBy(x.companion); return p ? (p.name || "它") : ""; };
    const act = async (fn, ok) => { try { await fn(); await load(); if (ok) say2(ok); return true; } catch (e) { say2(say(e)); return false; } };
    const change = (id, what) => act(() => window.Cloud.nestChange(id, what));
    const pat = async p => { if (p.sheToday) return; const at = new Date(), day = at.getFullYear() + "-" + two(at.getMonth() + 1) + "-" + two(at.getDate());
      try { await window.Cloud.nestPat(p.id); if (alive.current) setData(d => d.tends.some(t => t.who === "her" && t.pet_id === p.id && t.day === day) ? d : { ...d, tends: [{ id: "now" + p.id + day, who: "her", pet_id: p.id, day, at }, ...d.tends] }); } catch (e) { say2(say(e)); } };
    const metOf = id => v.met.filter(m => m.met_trip === id);
    const tripMeta = x => day(x.went_at) + "，" + ZH[x.zone] + "，" + x.weather + (x.night ? "，夜里" : "") + (withPet(x) ? "，带着" + withPet(x) : "");
    const forkOf = x => x.fork && (x.chose || new Date(x.home_at) <= now) ? "岔口：" + x.fork.say + "\n" + (x.chose ? "他选了：" + x.fork.options[x.chose - 1] : "他哪边都没去") + "\n" : "";
    const showTrip = x => setCard({ id: x.id, meta: tripMeta(x), text: x.note || "这一趟他没写见闻", foot: forkOf(x) + (x.is_empty ? "空着手回来的" : "带回来一个包") + (metOf(x.id).length ? "，还撞见了你留的记号" : "") });
    const pin = (key, p, w, hh, label, onClick, child, cls) => h("button", { key, className: cls, onClick, "aria-label": label, style: { position: "absolute", left: p.x - w / 2, top: p.y - hh, width: w, height: hh, padding: 0 } }, child);
    const openLetter = async l => { setLetter(l && l.id); if (l && !l.read_at) { try { await window.Cloud.outingLetterRead(l.id); await load(); } catch (e) {} } };

    const where = !data ? "" : v.away ? (withPet(v.away) ? "他带" + withPet(v.away) + "在" : "他在") + ZH[v.away.zone] + "，" + clock(v.away.home_at) + " 回来" : "他在家";
    const chip = { ...paperBox, height: 44, display: "flex", alignItems: "center", pointerEvents: "auto" };
    const mail = (data ? data.letters : []).filter(l => !l.read_at).length, badge = { position: "absolute", minWidth: 20, height: 20, borderRadius: 10, padding: "0 5px", boxSizing: "border-box", background: RED, color: "#fff", fontSize: 12, lineHeight: "20px", fontWeight: 700, textAlign: "center" };
    const sceneView = h("div", { ref: scroll, className: "absolute inset-0 overflow-y-auto overflow-x-hidden", onScroll: () => { if (scroll.current && tab === "door" && scroll.current.scrollTop < 700 * k) { keep.current = 1; setTab("road"); } }, style: { scrollbarWidth: "none" } },
      h("div", { style: { position: "relative", width: 390 * k, height: 2000 * k, margin: "0 auto" } }, h("div", { style: { position: "absolute", left: 0, top: 0, width: 390, height: 2000, transform: "scale(" + k + ")", transformOrigin: "0 0" } },
        h("img", { src: img("mountain"), alt: "", width: 390, height: 2000, draggable: false, style: { position: "absolute", inset: 0, width: 390, height: 2000, maxWidth: "none" } }),
        night ? h("div", { style: { position: "absolute", inset: 0, background: "#7d8cb5", mixBlendMode: "multiply" } }) : null,
        night ? h("div", { style: { position: "absolute", left: 20, top: 1660, width: 340, height: 240, background: "radial-gradient(ellipse at 45% 38%,rgba(255,214,120,.55),rgba(255,214,120,0) 68%)" } }) : null,
        [["snow", 22, 520], ["trees", 22, 1010], ["foot", 22, 1368]].map(([z, x, y]) => h("div", { key: z, style: { position: "absolute", left: x, top: y, width: 27, padding: "8px 7px", ...paperBox, boxSizing: "content-box", fontFamily: SERIF, fontWeight: 900, fontSize: 27, lineHeight: 1.15 } }, ZH[z])),
        placing ? null : v.flags.map(f => pin(f.trip.id, { x: f.x + 10, y: f.y + 4 }, 46, 46, tripMeta(f.trip) + "，他留的旗", () => showTrip(f.trip), h(Pic, { name: f.trip.is_empty ? "flag-white" : "flag-gold", size: 46 }))),
        v.seat.map(s => pin(s.m.id, { x: s.x, y: s.y + 8 }, 46, 46, "你放的记号", () => showMark(s.m), h(Pic, { name: "cairn-wait", size: 46 }))),
        v.walker ? h("img", { src: img("walker"), alt: "山路上的他", className: "mt-s", style: { position: "absolute", left: v.walker.x - 24, top: v.walker.y - 56, width: 48, height: 60 } }) : null,
        v.walker && v.petBy(v.away.companion) ? h("span", { style: { position: "absolute", left: v.walker.x + 22, top: v.walker.y - 24 } }, h(Face, { pet: v.petBy(v.away.companion), i: v.pets.findIndex(p => p.id === v.away.companion), size: 28 })) : null,
        placing ? ZONES.map(z => v.free[z].length ? pin("p" + z, { x: at(SLOTS[z][v.free[z][0]]).x, y: at(SLOTS[z][v.free[z][0]]).y + 27 }, 54, 54, "放在" + ZH[z], () => place(z), h("span", { style: { display: "block", width: 48, height: 48, margin: 3, boxSizing: "border-box", borderRadius: "48% 52% 50% 46%", background: GOLD, border: "4px solid " + INK } }), "mt-r") : null) : null,
        v.path ? h("img", { src: img("craft-path"), alt: "门口的石子路", style: { position: "absolute", left: 236, top: 1858, width: 92, height: 92 } }) : null,
        placing ? null : h("button", { onClick: () => go("house"), "aria-label": "进小屋" + (v.unread ? "，书架上有 " + v.unread + " 章没读" : ""), style: { position: "absolute", left: 50, top: 1610, width: 290, height: 240, padding: 0 } },   // 整间屋都点得进去；没读的章数挂在门上
          v.unread ? h("span", { style: { ...badge, left: 246, top: 108 } }, v.unread > 99 ? "99" : v.unread) : null),
        // 窗台：最近认出来的四样
        (data ? data.opened : []).flatMap(p => p.contents).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).slice(0, 4).map((x, i) => h("button", { key: x.id, onClick: () => setSub({ item: x.id }), "aria-label": "窗台上的" + x.name, style: { position: "absolute", left: 72 + i * 38, top: 1740, width: 38, height: 46, padding: "8px 0 0" } }, h(Pic, { name: x.id, size: 38 }))),
        v.shut.slice(0, PARCELS.length).map((p, i) => { const t = v.byTrip[p.trip_id], [x, y] = PARCELS[i]; return h("button", { key: p.id, onClick: () => { setCard(null); setPack(p); }, "aria-label": "拆开" + day(p.home_at) + "的包", style: { position: "absolute", left: x, top: y, width: 74, height: 76, padding: 0 } },
          h("span", { className: "mt-s", style: { display: "block", width: 56, margin: "0 auto" } }, h(Pic, { name: "parcel-" + DYE[t ? t.zone : "foot"], size: 56 })),
          h("span", { style: { position: "absolute", left: 2, right: 2, bottom: 0, height: 20, lineHeight: "18px", padding: "0 4px", background: "#fffdf6", border: "1px solid " + INK, borderRadius: 3, fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.strip || day(p.home_at))); }),
        h("button", { onClick: () => go("letters"), "aria-label": "信匣" + (mail ? "，有 " + mail + " 封没读" : ""), style: { position: "absolute", left: 326, top: 1806, width: 60, height: 92, padding: 0 } }, h("img", { src: img("mailbox"), alt: "", width: 60, height: 92 }), mail ? h("span", { style: { ...badge, left: -6, top: -6 } }, mail > 99 ? "99" : mail) : null))));

    const fx = weather === "雾" ? { background: "linear-gradient(180deg,rgba(240,242,238,.6),rgba(240,242,238,.28) 45%,rgba(240,242,238,0) 85%)" }
      : weather === "雨" ? { background: "repeating-linear-gradient(105deg,rgba(60,84,104,.22) 0 1px,transparent 1px 24px)", backgroundSize: "100% 90px" }
      : weather === "初雪" || weather === "封山" ? { backgroundImage: "radial-gradient(circle,#fff 2px,transparent 2.6px),radial-gradient(circle,rgba(255,255,255,.9) 1.4px,transparent 2px)", backgroundSize: "70px 90px,46px 60px" } : null;
    const TABS = [["door", "门口", "parcel-red", v.shut.length], ["road", "路", "cairn-wait", 0], ["nest", "窝", "nest", v.eggs.filter(e => e.step !== "warm").length], ["shelf", "柜子", "cabinet", 0]];
    const itemX = sub && sub.item ? seen[sub.item] : null, petI = sub && sub.pet ? v.pets.findIndex(p => p.id === sub.pet) : -1;

    return h("div", { className: "mt-room h-full flex flex-col relative", style: { background: "#dde0d8 " + bg("paper", "cover"), color: INK, fontFamily: F_BODY, overflow: "hidden" } },
      h("style", null, CSS),
      h("div", { ref: box, className: "flex-1 min-h-0 relative" },
        sceneView,
        scene && fx ? h("div", { "aria-hidden": true, className: weather === "雨" ? "mt-rain" : weather === "雾" ? "" : "mt-snow", style: { position: "absolute", inset: 0, pointerEvents: "none", ...fx } }) : null,
        scene ? h("div", { className: "flex items-start justify-between", style: { position: "absolute", left: 12, right: 12, top: safeTop(6), pointerEvents: "none", gap: 8 } },
          h("button", { onClick: placing ? () => setPlacing(false) : onBack, "aria-label": placing ? "先不放了" : "返回", style: { ...chip, width: 44, flexShrink: 0, justifyContent: "center" } }, h("svg", { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", "aria-hidden": true }, h("path", { d: "M13 3 6 10l7 7", stroke: INK, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" }))),
          h("div", { style: { ...chip, padding: "0 16px", fontFamily: SERIF, fontWeight: 900, fontSize: 17, whiteSpace: "nowrap" } }, placing ? (putting ? "正在放" : "点一个亮圈放下") : where || "进山"),
          placing ? h("div", { style: { width: 44, flexShrink: 0 } }) : h("button", { onClick: press, disabled: !data, "aria-label": "摸摸他的头", style: { ...chip, width: 44, flexShrink: 0, justifyContent: "center", padding: 0 } }, h("span", { key: hits, className: hits ? "mt-pat" : "", style: { display: "block" } }, h(Pic, { name: "pat", size: 36 })))) : null,
        // 他今天摸过她：打开屋子就看得到，带着他那句话
        scene && tab === "door" && !patOpen && !card && v.pat.him ? h("button", { onClick: () => { openedAt.current = Date.now(); setWon(""); setPatOpen(true); }, style: { position: "absolute", left: 66, right: 66, top: safeTop(60), ...paperBox, padding: "7px 14px", textAlign: "center", color: INK } }, small(clock(v.pat.him.at) + " 他摸了摸你的头", { color: INK }), v.pat.him.note ? serif(v.pat.him.note, { fontSize: 16, lineHeight: 1.5 }) : null) : null,
        scene && patOpen && data ? h(PatCard, { v, pats: data.pats || [], busy: patBusy, won, onPat: press, onCall: lane, onClose: () => setPatOpen(false) }) : null,
        scene && tab === "road" ? h("nav", { "aria-label": "山的三段", className: "flex flex-col", style: { position: "absolute", right: 10, top: safeTop(62), ...paperBox, overflow: "hidden" } }, [["snow", 260], ["trees", 800], ["foot", 1080]].map(([z, y]) => h("button", { key: z, onClick: () => jump(y, true), style: { width: 48, height: 44, fontSize: 13, fontWeight: 600 } }, ZH[z]))) : null,
        scene && (err || !data || (tab === "door" && !card && !v.shut.length)) ? h("div", { style: { position: "absolute", left: 16, right: 16, bottom: 12, ...paperBox, padding: "8px 14px", textAlign: err ? "left" : "center" }, role: "status" },
          err ? h("div", { className: "flex items-center justify-between", style: { gap: 10 } }, small(err, { color: INK }), h("button", { onClick: load, style: { minHeight: 44, padding: "0 8px", fontWeight: 700, textDecoration: "underline", flexShrink: 0 } }, "再看一眼")) : small(!data ? "正在看门口" : v.away ? "门口还没有包，等他回来" : "门口没有包，他带回来会放在这儿", { color: INK })) : null,
        scene && tab === "door" && v.shut.length > PARCELS.length ? h("div", { style: { position: "absolute", left: 16, bottom: 8, ...paperBox, padding: "4px 10px", fontSize: 13 } }, "后头还堆着 " + (v.shut.length - PARCELS.length) + " 个，拆了前面的就轮到") : null,
        scene && tab === "road" && data && !card ? h("div", { className: "flex", style: { position: "absolute", left: 12, right: 12, bottom: 10, gap: 8 } },
          placing ? h(Brush, { tone: "gold", disabled: putting, onClick: () => place(null), style: { flex: 1 } }, "随便放哪儿都行")
            : [h(Brush, { key: "a", tone: "gold", onClick: () => v.wait.length >= 3 ? say2("路上已经有 3 个在等他了，等他撞上一个再放") : setSub("compose"), style: { flex: 1.3, padding: "0 10px" } }, "放个记号"), h(Brush, { key: "b", onClick: () => setSub("log"), style: { flex: 1, padding: "0 10px" } }, "翻山志")]) : null,
        scene && card ? h("div", { style: { position: "absolute", left: 14, right: 14, bottom: 14, maxHeight: "62%", overflowY: "auto", ...paperBox, padding: "14px 18px 18px" } },
          h("div", { className: "flex items-center justify-between" }, small(card.meta), h("button", { onClick: () => setCard(null), "aria-label": "收起", className: "flex items-center justify-center", style: { width: 44, height: 44, margin: "-8px -12px -8px 0", flexShrink: 0 } }, h("svg", { width: 18, height: 18, viewBox: "0 0 18 18", "aria-hidden": true }, h("path", { d: "M3 3l12 12M15 3 3 15", stroke: INK, strokeWidth: 2.2, strokeLinecap: "round" })))),
          card.text ? serif(card.text, { fontSize: 19, marginTop: 4 }) : null, card.image ? h("img", { src: card.image, alt: "你配的图", style: { display: "block", maxWidth: "100%", maxHeight: 220, marginTop: 8, border: LINE, borderRadius: 6 } }) : null, small(card.foot, { marginTop: 8, whiteSpace: "pre-wrap" })) : null,
        tab === "shelf" ? h(Page, { title: "柜子", right: h("span", { style: { fontSize: 14, fontWeight: 700, color: INK } }, total + "/36"), onBack: () => go("door") }, h(Shelf, { got: seen, seasons: v.seasons, now, onPick: id => setSub({ item: id }) })) : null,
        tab === "nest" ? h(Page, { title: "窝", right: h("span", { style: { fontSize: 14, fontWeight: 700, color: INK } }, data ? v.pets.length + " 只" : ""), onBack: () => go("door") },
          err ? h("div", { className: "flex items-center justify-between", style: { ...paperBox, padding: "4px 14px", gap: 10, marginBottom: 12 } }, small(err, { color: INK }), h("button", { onClick: load, style: { minHeight: 44, fontWeight: 700, textDecoration: "underline", flexShrink: 0 } }, "再看一眼")) : null,
          data ? h(Nest, { v, now, out: v.away && v.away.companion, onPat: pat, onHatch: e => act(() => window.Cloud.nestHatchStart(e.id), "捂上了，2 个钟头以后来看"), onCrack: setEgg, onPick: id => setSub({ pet: id }), onMove: () => setSub("move") }) : err ? null : small("正在看窝里")) : null,
        tab === "house" ? h(Page, { title: "小屋", onBack: () => go("door") },
          err ? h("div", { className: "flex items-center justify-between", style: { ...paperBox, padding: "4px 14px", gap: 10, marginBottom: 12 } }, small(err, { color: INK }), h("button", { onClick: load, style: { minHeight: 44, fontWeight: 700, textDecoration: "underline", flexShrink: 0 } }, "再看一眼")) : null,
          data ? h(House, { v, night, act, toast: say2, onBook: (book, no) => setSub({ book, no }) }) : err ? null : small("正在看屋里")) : null,
        tab === "letters" ? h(Page, { title: "信匣", onBack: () => go("door") }, h(Letters, { letters: data ? data.letters : [], open: letter, setOpen: openLetter, onReply: async (id, b) => { try { await window.Cloud.outingLetterReply(id, b); await load(); } catch (e) { say2(say(e)); } } })) : null,
        sub === "log" ? h(Page, { title: "山志", onBack: () => setSub(null) },
          v.wait.length ? h("div", { style: { marginBottom: 20 } }, small("还在路上等他的", { marginBottom: 6 }), v.wait.map(m => h("div", { key: m.id, className: "flex items-center", style: { gap: 10, ...paperBox, padding: "8px 14px", marginBottom: 8 } }, h(Pic, { name: "cairn-wait", size: 38 }), h("div", { className: "min-w-0" }, serif(m.body || "一张图", { fontSize: 16, lineHeight: 1.5 }), small((m.zone ? ZH[m.zone] : "随便哪儿") + "，" + day(m.placed_at)))))) : null,
          !(data && data.trips.length) ? serif("他还没进过山", { textAlign: "center", paddingTop: 60 }) : data.trips.map(x => h("div", { key: x.id, style: { borderLeft: "3px dotted " + INK, margin: "0 0 0 18px", padding: "0 0 22px 24px", position: "relative" } },
            h("span", { style: { position: "absolute", left: -23, top: -6 } }, h(Pic, { name: new Date(x.home_at) > now ? "walker" : x.is_empty ? "flag-white" : "flag-gold", size: 40 })),
            small(tripMeta(x) + (new Date(x.home_at) > now ? "，还在山上" : x.is_empty ? "，空手" : "，带回一个包")), new Date(x.home_at) > now && !x.note ? null : serif(x.note || "没写见闻", { fontSize: 17, color: x.note ? INK : SUB }), forkOf(x) ? small(forkOf(x).trim(), { whiteSpace: "pre-wrap", margin: "2px 0 4px" }) : null,
            metOf(x.id).map(m => h("button", { key: m.id, onClick: () => { setSub(null); setTab("road"); showMark(m); }, className: "flex items-center", style: { gap: 8, minHeight: 44, textAlign: "left", color: INK } }, h(Pic, { name: "cairn-met", size: 34 }), small(clock(m.met_at) + " 撞见了你留的：" + (m.body || "一张图"), { color: INK })))))) : null,
        sub === "compose" ? h(Compose, { draft, setDraft, toast: say2, onBack: () => setSub(null), onGo: () => { setSub(null); setCard(null); setPlacing(true); setTab("road"); keep.current = 1; jump(1000, true); } }) : null,
        sub === "move" ? h(MoveIn, { onBack: () => setSub(null), onSave: async x => { const ok = await act(() => window.Cloud.nestMoveIn(x), x.name + "进门了"); if (ok) setSub(null); return ok; } }) : null,
        petI >= 0 ? h(PetPage, { key: sub.pet, p: v.pets[petI], i: petI, names: data.names, toast: say2, onChange: change, onBack: () => setSub(null) }) : null,
        sub && sub.book && v.shelf.find(b => b.name === sub.book) ? h(Reader, { key: sub.book + sub.no, b: v.shelf.find(b => b.name === sub.book), no: sub.no, act, onGo: no => setSub({ book: sub.book, no }), onBack: () => setSub(null) }) : null,
        itemX ? h(ItemPage, { x: itemX, notes: data.notes.filter(n => n.item === itemX.id), onBack: () => setSub(null), onNote: async (id, b) => { try { await window.Cloud.outingItemNote(id, b); await load(); return true; } catch (e) { say2(say(e)); return false; } } }) : null),
      // 底栏：四样真东西（小屋和信匣不占格，从门口点那间屋、那个信箱进去）摆在一条纸边上，选中的那样被拿起来、底下压一道朱笔
      sub ? null : h("div", { role: "tablist", className: "shrink-0 flex", style: { background: PAPER, borderTop: LINE, paddingTop: 7, paddingBottom: COMPOSER_PAD_BOTTOM, position: "relative", zIndex: 21 } }, TABS.map(([id, zh, pic, n]) => { const on = tab === id || (id === "door" && (tab === "house" || tab === "letters"));
        return h("button", { key: id, role: "tab", "aria-selected": on, onClick: () => go(id), className: "flex-1 flex flex-col items-center", style: { minHeight: 53, position: "relative", color: INK } },
          h("span", { style: { height: 28, marginBottom: 5, transform: on ? "translateY(-2px) scale(1.14)" : "none", transition: still() ? "none" : "transform .2s", filter: on ? "none" : "saturate(.45)", opacity: on ? 1 : 0.75, position: "relative" } }, h(Pic, { name: pic, size: 28 }), n ? h("span", { style: { position: "absolute", right: -9, top: -2, minWidth: 16, height: 16, borderRadius: 8, padding: "0 4px", boxSizing: "border-box", background: RED, color: "#fff", fontSize: 10, lineHeight: "16px", fontWeight: 700, textAlign: "center" } }, n > 99 ? "99" : n) : null),
          h("span", { style: { fontSize: 12, lineHeight: "16px", fontWeight: on ? 900 : 500, padding: "0 6px", borderBottom: "3px solid " + (on ? RED : "transparent"), borderRadius: 2 } }, zh)); })),
      egg ? h(Hatch, { key: egg.id, egg, toast: say2, onChange: change, onLeave: () => setEgg(null), onDone: () => { setEgg(null); load(); } }) : null,
      pack ? h(Unwrap, { key: pack.id, pack, trip: v.byTrip[pack.trip_id], seen, petBy: v.petBy, toast: say2, onLeave: () => setPack(null), onDone: () => { setPack(null); load(); } }) : null);
  }
  window.MountainApp = MountainApp;
})();
