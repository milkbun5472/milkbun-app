// 模拟器（她 2026-12-13「能不能做那种模拟器功能，选了几个角色然后写个世界观类型让 ai 合理生成一些模拟器剧情」）
//
// 一局：挑几个角色，写一句世界观，时间一段一段往前走。角色各有自己想要的东西，你不在场他们也照样动。
// 你每段排几件事（这段做什么、找谁、送什么托谁、往世界里丢一件事），一起提交，一次调用把这一整段写完。
//
// 省调用（她：「一次调用最大化」——按次计费，写多写少一个价）：
//   · 开局一次：世界、身份、几项数值、每个人想要什么，外加一副三十来张的事件牌；
//   · 往后每段一次：经过、每个人做了什么、她排的事各自怎样、一份小报、数值和关系的变化；
//   · 抽事件、数值加减、关系线变色、走到结局条件，全在这里算，不调用；
//   · 收尾一次：年表和每个人的结局。
//
// 存档：x_sims（一局一条）。模型调用在 app.js（props.gen），这里只管料、页面和存档。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect;
  const KEY = "x_sims";
  const S = v => String(v == null ? "" : v).trim();
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const lj = (k, fb) => (typeof loadJSON === "function" ? loadJSON(k, fb) : fb);
  const load = () => { const v = lj(KEY, []); return Array.isArray(v) ? v : []; };
  const ping = () => { try { window.dispatchEvent(new CustomEvent("sim-changed")); } catch (e) {} };
  const save = list => { try { saveJSON(KEY, list); } catch (e) {} ping(); };
  const patchOne = (id, fn) => save(load().map(x => x.id === id ? Object.assign({}, x, fn(x) || {}) : x));
  const uid = () => "sim_" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const UNITS = [{ k: "年", zh: "一年" }, { k: "季", zh: "一季" }, { k: "月", zh: "一个月" }];
  const clampTurns = n => Math.max(4, Math.min(60, Math.round(Number(n) || 16)));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ME = "me";

  // ── 纯算的那几样（不调用）──
  // 关系：{a,b,v,note}，v 在 -10..10。a/b 是名字（她写成 ME）
  const relKey = (a, b) => [a, b].sort().join("\u0001");
  function applyRels(rels, deltas) {
    const map = {}; (rels || []).forEach(r => { if (r && r.a && r.b && r.a !== r.b) map[relKey(r.a, r.b)] = Object.assign({}, r); });
    (deltas || []).forEach(d => {
      if (!d || !d.a || !d.b || d.a === d.b) return;
      const k = relKey(d.a, d.b), cur = map[k] || { a: d.a, b: d.b, v: 0, note: "" };
      cur.v = clamp(Math.round((Number(cur.v) || 0) + (Number(d.d) || 0)), -10, 10);
      if (S(d.note)) cur.note = S(d.note).slice(0, 40);
      map[k] = cur;
    });
    return Object.keys(map).map(k => map[k]);
  }
  // 数值：{k,name,v,max,end}；end＝这一项归零就结束
  function applyStats(stats, deltas) {
    const out = (stats || []).map(s => Object.assign({}, s));
    (deltas || []).forEach(d => { const s = out.find(x => x.k === d.k || x.name === d.k); if (s) s.v = clamp(Math.round((Number(s.v) || 0) + (Number(d.d) || 0)), 0, Number(s.max) || 100); });
    return out;
  }
  const deadBy = stats => (stats || []).find(s => s.end && (Number(s.v) || 0) <= 0) || null;
  // 抽一张没抽过的事件牌
  function drawEvent(g) {
    const left = (g.deck || []).map((e, i) => i).filter(i => (g.used || []).indexOf(i) < 0);
    if (!left.length) return null;
    return left[Math.floor(Math.random() * left.length)];
  }
  const whenLabel = (g, n) => "第 " + n + " " + (g.unit === "季" ? "季" : g.unit === "月" ? "个月" : "年");

  // ── 给模型的说明（人设、记忆由 app.js 那边整份带上；这里只说这一次要什么）──
  const SCHEMA_OPEN = "{\"title\":\"这一局的名字\",\"intro\":\"开局一段\",\"me\":{\"role\":\"她在这个世界是谁\",\"desc\":\"她的处境\"},\"stats\":[{\"k\":\"英文短键\",\"name\":\"数值名\",\"v\":50,\"max\":100,\"end\":false}],\"people\":[{\"name\":\"角色原名\",\"role\":\"在这个世界是谁\",\"goal\":\"想要什么\",\"fear\":\"怕什么\",\"secret\":\"藏着的事\",\"status\":\"开局时在做什么\"}],\"rels\":[{\"a\":\"名字或 me\",\"b\":\"名字或 me\",\"v\":0,\"note\":\"几个字\"}],\"places\":[\"地名\"],\"deck\":[{\"t\":\"事件名\",\"desc\":\"起因和可能的走向\"}]}";
  const SCHEMA_TURN = "{\"story\":\"这一段的经过\",\"happen\":[{\"who\":\"名字\",\"did\":\"这段做了什么\"}],\"results\":[{\"act\":\"她排的那件事\",\"res\":\"结果\"}],\"news\":[{\"t\":\"标题\",\"b\":\"正文\"}],\"stats\":[{\"k\":\"数值键\",\"d\":0}],\"rels\":[{\"a\":\"名字或 me\",\"b\":\"名字或 me\",\"d\":0,\"note\":\"几个字\"}],\"people\":[{\"name\":\"名字\",\"status\":\"现在在做什么\",\"goal\":\"想要的东西变了才写\"}],\"gist\":\"一句话记下这一段\",\"hooks\":\"留给下一段的伏笔\",\"over\":false,\"why\":\"\"}";
  const SCHEMA_END = "{\"chronicle\":[{\"when\":\"第几段\",\"line\":\"一句\"}],\"endings\":[{\"name\":\"名字\",\"end\":\"这个人的结局\"}],\"me\":\"她的结局\",\"epilogue\":\"收尾一段\"}";

  function worldBlock(g, ctx) {
    const u = ctx.userName || "她";
    return "【这一局】" + (g.title || "") + "\n世界：" + g.world
      + "\n时间一段是" + (UNITS.find(x => x.k === g.unit) || UNITS[0]).zh + "，一共 " + g.maxTurns + " 段，现在走到" + whenLabel(g, g.turn || 0) + "。"
      + (g.me ? "\n" + u + "在这里是：" + S(g.me.role) + (g.me.desc ? "。" + S(g.me.desc) : "") : "")
      + (g.stats && g.stats.length ? "\n【数值】" + g.stats.map(s => s.name + " " + s.v + "/" + s.max + (s.end ? "（归零就结束）" : "")).join("、") : "")
      + (g.people && g.people.length ? "\n【人物】\n" + g.people.map(p => "· " + p.name + "：" + [p.role, p.goal && "想要" + p.goal, p.fear && "怕" + p.fear, p.secret && "藏着：" + p.secret, p.status && "现在：" + p.status].filter(Boolean).join("；")).join("\n") : "")
      + (g.rels && g.rels.length ? "\n【关系】（-10 到 10）\n" + g.rels.map(r => (r.a === ME ? u : r.a) + "—" + (r.b === ME ? u : r.b) + " " + r.v + (r.note ? "（" + r.note + "）" : "")).join("\n") : "")
      + (g.places && g.places.length ? "\n【地方】" + g.places.join("、") : "");
  }
  function openInstruction(g, ctx) {
    const u = ctx.userName || "她", names = (ctx.castNames || []).join("、");
    return "要开一局模拟：时间一段一段往前走，" + names + " 和 " + u + " 都在这个世界里过日子。世界是：" + g.world + "\n"
      + "这是开局，把这一局要用的料一次备齐，往后每一段都从这里取：\n"
      + "· me：" + u + "在这个世界是什么身份、开局处境如何。\n"
      + "· stats：三到五项这个世界里要紧的数值（照世界来定，比如修行的世界有修为和寿元、宫里有圣宠、开店有本钱），v 是开局值，max 是上限；有一项归零就算这一局走到头的，end 写 true，最多两项。\n"
      + "· people：每个角色各一条，name 照原名写。照他们原来的人设落进这个世界：身份跟着世界换，性子、说话、在意的东西是他本人的。每个人都要有自己真心想要的东西（goal）、怕的东西（fear）、一件别人不知道的事（secret）——这些会推着他自己行动，不是围着" + u + "转。\n"
      + "· rels：这几个人之间、跟" + u + "（写 me）之间开局的关系，v 从 -10 到 10，note 几个字。照他们原来的关系网和人设来定，没有交集的就从这个世界里的身份来。\n"
      + "· places：这个世界里会反复出现的几处地方。\n"
      + "· deck：三十张左右的事件牌，是往后可能发生的事：奇遇、灾祸、来人、节日、冲突、机会、谣言、旧事翻出来……各种分量都要有，有的只关一个人，有的牵动所有人。desc 写起因和几种可能的走向，不写定结局。牌和牌之间要拉开，别都是同一种事。\n"
      + "· intro：开局一段，交代世界、" + u + "的处境、几个人此刻各在哪里。\n"
      + "title 起一个这一局的名字。";
  }
  function turnInstruction(g, plan, ctx) {
    const u = ctx.userName || "她", n = (g.turn || 0) + 1;
    const segs = g.segs || [], gists = segs.map((s, i) => "· " + whenLabel(g, i + 1) + "：" + S(s.gist)).join("\n");
    const last = segs.length ? S(segs[segs.length - 1].story) : "";
    const ev = (plan.events || []).map(i => g.deck[i]).filter(Boolean);
    const acts = [plan.self && "这一段自己：" + plan.self].concat((plan.meet || []).filter(m => S(m.text)).map(m => "找" + m.name + "：" + m.text)).concat(plan.give ? ["送东西／托人办事：" + plan.give] : []).concat(plan.stir ? ["她往世界里丢了一件事：" + plan.stir] : []).filter(Boolean);
    return worldBlock(g, ctx) + "\n\n"
      + (gists ? "【前面几段】\n" + gists + "\n" : "")
      + (last ? "【上一段的经过（后半）】\n" + last.slice(-2500) + "\n" : "")
      + (g.hooks ? "【上一段留下的伏笔】" + g.hooks + "\n" : "")
      + "\n现在写" + whenLabel(g, n) + "这一整段。\n"
      + (acts.length ? "【" + u + "这一段排的事】\n" + acts.map(a => "· " + a).join("\n") + "\n" : "【" + u + "这一段什么都没排，就看他们自己过】\n")
      + (ev.length ? "【这一段碰上的事】（从事件牌里抽的，照这个世界和人物来展开，走向由人物自己的选择定）\n" + ev.map(e => "· " + e.t + "：" + e.desc).join("\n") + "\n" : "")
      + "\n这一段里每个角色都在照自己想要的东西行动：结盟、闹翻、暗中做事、示好、失手、得手，有的事" + u + "知道，有的不知道（不知道的也照写，读的人能看见）。" + u + "排的每件事都要有结果，结果照人物的性子和世界的规矩来，不一定顺她的意。\n"
      + "· story：这一段的经过，写成几段正文，有具体的场面和几句人物原话。\n"
      + "· happen：每个角色这一段各自做了什么，一人一条。\n"
      + "· results：" + u + "排的每件事各一条结果；她没排就留空数组。\n"
      + "· news：一份这个世界的小报或传闻，两三条，坊间是怎么传这一段的事的，传得不一定准。\n"
      + "· stats：这一段数值怎么变，k 用开局那几项的键，d 是变多少（一段一般在 -20 到 20 之间）。\n"
      + "· rels：这一段谁和谁的关系变了，d 是变多少（-4 到 4），note 几个字写为什么；没变的不写。\n"
      + "· people：谁现在在做什么；想要的东西变了才写 goal。\n"
      + "· gist 一句话记下这一段，hooks 留给下一段的伏笔。\n"
      + "· over：这一段走完这个世界里" + u + "的路就真到头了（死了、离开了、大局已定）才写 true，why 写为什么；平常都是 false。";
  }
  function endInstruction(g, ctx) {
    const u = ctx.userName || "她";
    return worldBlock(g, ctx) + "\n\n【走过的每一段】\n" + (g.segs || []).map((s, i) => "· " + whenLabel(g, i + 1) + "：" + S(s.gist)).join("\n")
      + (g.overWhy ? "\n【怎么走到头的】" + g.overWhy : "")
      + "\n\n这一局走完了，写收尾：chronicle 是年表，挑最要紧的那些事，一段一两条；endings 是每个角色的结局，照他一路的选择和他自己想要的东西来，有好有坏；me 是" + u + "的结局；epilogue 收尾一段。";
  }

  // ── 页面 ──
  const chip = (t, on, label, onClick, wk, key) => h("button", { key: key || label, "data-wk": wk, "data-on": on ? "1" : "0", onClick, className: "active:opacity-70",
    style: { fontFamily: F_BODY, fontSize: fs(12.5), padding: "5px 12px", borderRadius: 999, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: on ? t.bg2 : t.sub } }, label);
  const label = (t, text, sub) => h("div", { style: { marginTop: 18, marginBottom: 8 } },
    h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, text),
    sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.55 } }, sub) : null);
  const area = (t, value, onChange, ph, rows, wk) => h("textarea", { "data-wk": wk || "simtext", value, onChange: e => onChange(e.target.value), placeholder: ph, rows: rows || 2,
    className: "w-full outline-none", style: { fontFamily: F_BODY, fontSize: fs(13.5), lineHeight: 1.6, color: t.ink, background: t.bg2 || "#fff", border: "1px solid " + t.line, borderRadius: 10, padding: "9px 11px", resize: "none" } });
  const bigBtn = (t, text, onClick, disabled, wk, part) => h("button", { "data-wk": wk, "data-part": part || "", onClick, disabled, className: "w-full active:opacity-80 disabled:opacity-40",
    style: { marginTop: 14, padding: "12px 0", borderRadius: 12, border: "none", background: t.ink, color: t.bg2, fontFamily: F_BODY, fontSize: fs(14.5), letterSpacing: ".06em" } }, text);
  const paras = (t, text) => S(text).split(/\n+/).filter(Boolean).map((p, i) => h("p", { key: i, style: { fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.85, color: t.ink, margin: "0 0 10px", textIndent: "2em" } }, p));

  function NewGame({ t, chars, onStart, busy }) {
    const [ids, setIds] = useState([]), [world, setWorld] = useState(""), [unit, setUnit] = useState("年"), [turns, setTurns] = useState(16);
    const tog = id => setIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : l.concat([id]));
    return h("div", { className: "flex-1 overflow-y-auto px-5 pb-12" },
      label(t, "谁在这个世界里", "挑一个或几个。他们会照自己原来的人设落进去，身份跟着世界换，性子还是他们自己的。"),
      h("div", { className: "flex flex-wrap gap-2" }, chars.map(c => chip(t, ids.indexOf(c.id) >= 0, c.remark || c.name, () => tog(c.id), "simwho", c.id))),
      label(t, "什么世界", "一句也行，几千字的设定也行：修仙、宫斗、末世求生、民国开戏班、开一家咖啡店……"),
      area(t, world, setWorld, "写这个世界是什么样", 4, "simworld"),
      label(t, "一段多长", "每过一段调用一次。一段越长，一局花的次数越少。"),
      h("div", { className: "flex flex-wrap gap-2" }, UNITS.map(u => chip(t, unit === u.k, u.zh, () => setUnit(u.k), "simunit", u.k))),
      label(t, "一共几段", "走到这么多段就收尾；中途有人死了、大局定了也会提前收尾。"),
      h("div", { className: "flex items-center gap-3" },
        h("button", { "data-wk": "simturns", "data-part": "minus", onClick: () => setTurns(n => clampTurns(n - 2)), style: { width: 34, height: 34, borderRadius: 999, border: "1px solid " + t.line, color: t.ink } }, "－"),
        h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: t.ink, minWidth: 40, textAlign: "center" } }, turns),
        h("button", { "data-wk": "simturns", "data-part": "plus", onClick: () => setTurns(n => clampTurns(n + 2)), style: { width: 34, height: 34, borderRadius: 999, border: "1px solid " + t.line, color: t.ink } }, "＋"),
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog } }, "开局一次、每段一次、收尾一次，大约 " + (turns + 2) + " 次调用")),
      bigBtn(t, busy ? "在搭这个世界…（一两分钟）" : "开局", () => { if (!ids.length) return window.toast && toast("先挑谁在里面"); if (!S(world)) return window.toast && toast("先写这是什么世界"); onStart({ ids, world: S(world), unit, maxTurns: clampTurns(turns) }); }, !!busy, "simgo", "open"));
  }

  // 关系图：她在中间，角色围一圈；线的颜色跟着好坏走，粗细跟着深浅走
  function RelGraph({ t, g, userName }) {
    const names = [ME].concat((g.people || []).map(p => p.name)), W = 320, H = 320, cx = W / 2, cy = H / 2, R = 120;
    // 所有人（她在最上面）排在一圈上：放中间的话，人少时两个角色之间那条线会正好穿过她
    const pos = {}; names.forEach((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / names.length; pos[n] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    const col = v => v >= 6 ? "#c0567a" : v >= 2 ? "#d9946e" : v > -2 ? "#a9a196" : v > -6 ? "#7d8fb3" : "#3f5d9e";
    const rels = (g.rels || []).filter(r => pos[r.a] && pos[r.b]);
    return h("div", { "data-wk": "simrel" },
      h("svg", { viewBox: "0 0 " + W + " " + H, style: { width: "100%", maxWidth: 420, display: "block", margin: "0 auto" } },
        rels.map((r, i) => h("line", { key: "l" + i, x1: pos[r.a][0], y1: pos[r.a][1], x2: pos[r.b][0], y2: pos[r.b][1], stroke: col(r.v), strokeWidth: 1 + Math.abs(r.v) / 3, strokeOpacity: .75, strokeDasharray: r.v < 0 ? "5 4" : "none" })),
        names.map(n => h("g", { key: n }, h("circle", { cx: pos[n][0], cy: pos[n][1], r: n === ME ? 20 : 16, fill: n === ME ? t.ink : t.bg2 || "#fff", stroke: t.ink, strokeWidth: 1.2 }),
          h("text", { x: pos[n][0], y: pos[n][1] + (n === ME ? 34 : 30), textAnchor: "middle", style: { fontFamily: F_BODY, fontSize: 11, fill: t.ink } }, n === ME ? userName || "我" : n)))),
      h("div", { style: { marginTop: 10 } }, rels.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).map((r, i) => h("div", { key: i, style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } },
        h("span", { style: { color: col(r.v) } }, "●"), " " + (r.a === ME ? userName || "我" : r.a) + " — " + (r.b === ME ? userName || "我" : r.b) + "　" + (r.v > 0 ? "+" : "") + r.v + (r.note ? "　" + r.note : "")))));
  }

  function Game({ t, g, props, userName, onBack }) {
    const [tab, setTab] = useState("log"), [busy, setBusy] = useState(""), [err, setErr] = useState("");
    const [plan, setPlan] = useState(() => Object.assign({ self: "", meet: [], give: "", stir: "", events: [] }, g.draft || {}));
    const setP = p => { const next = Object.assign({}, plan, p); setPlan(next); patchOne(g.id, () => ({ draft: next })); };
    const done = !!g.end, atEnd = !done && ((g.turn || 0) >= g.maxTurns || !!g.over || !!deadBy(g.stats));
    const go = async () => {
      if (busy) return; setBusy("turn"); setErr("");
      const auto = drawEvent(Object.assign({}, g, { used: (g.used || []).concat(plan.events || []) }));   // 每段代码再抽一张碰上的事
      const p2 = Object.assign({}, plan, { events: (plan.events || []).concat(auto != null ? [auto] : []) });
      try {
        const d = await props.gen("turn", g, ctx => turnInstruction(g, p2, ctx), SCHEMA_TURN);
        if (!d || !S(d.story)) throw new Error("这一段没写出来，再过一次试试");
        const seg = { n: (g.turn || 0) + 1, story: S(d.story), gist: S(d.gist).slice(0, 120), happen: Array.isArray(d.happen) ? d.happen : [], results: Array.isArray(d.results) ? d.results : [], news: Array.isArray(d.news) ? d.news : [], plan: p2, ts: Date.now() };
        patchOne(g.id, x => {
          const people = (x.people || []).map(pp => { const u = (d.people || []).find(q => q && q.name === pp.name); return u ? Object.assign({}, pp, S(u.status) ? { status: S(u.status) } : {}, S(u.goal) ? { goal: S(u.goal) } : {}) : pp; });
          const stats = applyStats(x.stats, d.stats);
          return { segs: (x.segs || []).concat([seg]), turn: (x.turn || 0) + 1, stats, rels: applyRels(x.rels, d.rels), people, used: (x.used || []).concat(p2.events || []), hooks: S(d.hooks), over: !!d.over, overWhy: d.over ? S(d.why) : (deadBy(stats) ? deadBy(stats).name + "归零了" : ""), draft: null, ts: Date.now() };
        });
        setPlan({ self: "", meet: [], give: "", stir: "", events: [] });
      } catch (e) { setErr(String(e && e.message || e).slice(0, 160)); }
      finally { setBusy(""); }
    };
    const finish = async () => {
      if (busy) return; setBusy("end"); setErr("");
      try {
        const d = await props.gen("end", g, ctx => endInstruction(g, ctx), SCHEMA_END);
        if (!d) throw new Error("收尾没写出来，再试一次");
        patchOne(g.id, () => ({ end: { chronicle: Array.isArray(d.chronicle) ? d.chronicle : [], endings: Array.isArray(d.endings) ? d.endings : [], me: S(d.me), epilogue: S(d.epilogue), ts: Date.now() } }));
      } catch (e) { setErr(String(e && e.message || e).slice(0, 160)); }
      finally { setBusy(""); }
    };
    const draw = () => { const i = drawEvent(Object.assign({}, g, { used: (g.used || []).concat(plan.events || []) })); if (i == null) return window.toast && toast("事件牌抽完了"); setP({ events: (plan.events || []).concat([i]) }); };
    const tabs = [["log", "经过"], ["rel", "关系"], ["who", "人物"], ["news", "小报"]].concat(done ? [["end", "结局"]] : []);
    const meetOf = name => (plan.meet || []).find(m => m.name === name);
    const togMeet = name => setP({ meet: meetOf(name) ? plan.meet.filter(m => m.name !== name) : (plan.meet || []).concat([{ name, text: "" }]) });
    return h("div", { "data-wk": "simpage", "data-part": "game", className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: g.title || "模拟器", sub: whenLabel(g, g.turn || 0) + " / 共 " + g.maxTurns, onBack,
        right: h("button", { "data-wk": "simdel", onClick: () => { const go = () => { save(load().filter(x => x.id !== g.id)); onBack(); }; if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这一局？", "这一局的经过、小报和结局都会删掉，删了找不回来。", go, "删掉"); else go(); },
          style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, padding: "4px 6px" } }, "删掉") }),
      // 数值条
      h("div", { "data-wk": "simstats", className: "shrink-0 px-5 pb-2 flex flex-wrap", style: { gap: "6px 14px" } }, (g.stats || []).map(s => h("div", { key: s.k, style: { minWidth: 90, flex: "1 1 90px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: s.end && s.v <= 0 ? "#b23a2e" : t.fog } }, s.name + " " + s.v + "/" + s.max),
        h("div", { style: { height: 4, borderRadius: 2, background: t.line, overflow: "hidden" } }, h("div", { style: { width: clamp(100 * s.v / (s.max || 100), 0, 100) + "%", height: "100%", background: s.end ? "#b23a2e" : t.ink } }))))),
      // 一排页签：选中的那格下面一道线
      h("div", { "data-wk": "simtabs", className: "shrink-0 flex px-5", style: { borderBottom: "1px solid " + t.line } }, tabs.map(([k, zh]) => h("button", { key: k, "data-wk": "simtab", "data-on": tab === k ? "1" : "0", onClick: () => setTab(k),
        style: { flex: 1, padding: "9px 0 8px", fontFamily: F_BODY, fontSize: fs(13.5), color: tab === k ? t.ink : t.fog, borderBottom: "2px solid " + (tab === k ? t.ink : "transparent"), marginBottom: -1 } }, zh))),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-12", style: { paddingTop: 12 } },
        tab === "log" ? h("div", null,
          g.intro ? h("div", { "data-wk": "simseg", "data-part": "intro" }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13), color: t.fog, margin: "4px 0 8px" } }, "开局" + (g.me ? " · 你是" + S(g.me.role) : "")), paras(t, g.intro)) : null,
          (g.segs || []).map(s => h("div", { key: s.n, "data-wk": "simseg", style: { borderTop: "1px dashed " + t.line, paddingTop: 12, marginTop: 8 } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13), color: t.fog, marginBottom: 8 } }, whenLabel(g, s.n)),
            paras(t, s.story),
            (s.results || []).length ? h("div", { style: { margin: "4px 0 8px" } }, s.results.map((r, i) => h("div", { key: i, style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, "◇ " + S(r.act) + " → " + S(r.res)))) : null,
            (s.happen || []).length ? h("div", { style: { margin: "4px 0" } }, s.happen.map((x, i) => h("div", { key: i, style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 1.7 } }, S(x.who) + "：" + S(x.did)))) : null)),
          done ? h("div", { style: { marginTop: 16, fontFamily: F_BODY, fontSize: fs(13), color: t.fog, textAlign: "center" } }, "这一局走完了，看「结局」那一页")
          : atEnd ? h("div", null, h("div", { style: { marginTop: 16, fontFamily: F_BODY, fontSize: fs(13), color: t.sub, lineHeight: 1.7 } }, g.overWhy ? "走到头了：" + g.overWhy : "走满 " + g.maxTurns + " 段了。"),
              bigBtn(t, busy === "end" ? "在写收尾…" : "收尾：写年表和每个人的结局", finish, !!busy, "simgo", "end"))
          : h("div", { "data-wk": "simplan", style: { marginTop: 14, padding: 14, borderRadius: 14, border: "1px solid " + t.line, background: t.bg2 || "#fff" } },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, "这一段你要做什么"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.55 } }, "都可以空着。排好了点下面那颗，一次调用把" + whenLabel(g, (g.turn || 0) + 1) + "整段写完。"),
              label(t, "自己", null), area(t, plan.self, v => setP({ self: v }), "这一段做什么、去哪、跟谁", 2, "simself"),
              label(t, "找谁", "点名字，再写想跟 TA 说什么、做什么"),
              h("div", { className: "flex flex-wrap gap-2" }, (g.people || []).map(p => chip(t, !!meetOf(p.name), p.name, () => togMeet(p.name), "simmeet", p.name))),
              (plan.meet || []).map(m => h("div", { key: m.name, style: { marginTop: 8 } }, area(t, m.text, v => setP({ meet: plan.meet.map(x => x.name === m.name ? Object.assign({}, x, { text: v }) : x) }), "找" + m.name + "：", 2, "simmeettext"))),
              label(t, "送东西、托人办事", null), area(t, plan.give, v => setP({ give: v }), "送谁什么，托谁去做什么", 2, "simgive"),
              label(t, "往世界里丢一件事", "自己写一件，或者从这一局的事件牌里抽一张"),
              area(t, plan.stir, v => setP({ stir: v }), "比如今年大旱、来了个陌生人", 2, "simstir"),
              h("button", { "data-wk": "simdraw", onClick: draw, className: "active:opacity-70", style: { marginTop: 8, padding: "5px 12px", borderRadius: 999, border: "1px dashed " + t.line, color: t.tint || t.sub, fontFamily: F_BODY, fontSize: fs(12.5) } }, "抽一张事件牌"),
              (plan.events || []).map(i => g.deck[i] ? h("div", { key: i, style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.6 } }, "◆ " + S(g.deck[i].t) + "：" + S(g.deck[i].desc)) : null),
              h("div", { style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(11), color: t.fog } }, "每段还会另外随机碰上一件事。"),
              bigBtn(t, busy === "turn" ? "这一段在写…（一两分钟）" : "过" + (UNITS.find(x => x.k === g.unit) || UNITS[0]).zh, go, !!busy, "simgo", "turn")),
          err ? h("div", { "data-wk": "simerr", style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(12), color: "#b23a2e", lineHeight: 1.6 } }, err) : null)
        : tab === "rel" ? h(RelGraph, { t, g, userName })
        : tab === "who" ? h("div", null, g.me ? h("div", { "data-wk": "simperson", style: { marginBottom: 12 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, (userName || "你") + " · " + S(g.me.role)), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, S(g.me.desc))) : null,
            (g.people || []).map(p => h("div", { key: p.name, "data-wk": "simperson", style: { borderTop: "1px dashed " + t.line, padding: "10px 0" } },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, p.name + (p.role ? " · " + p.role : "")),
              [["想要", p.goal], ["怕", p.fear], ["现在", p.status]].filter(x => S(x[1])).map(([k, v]) => h("div", { key: k, style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, k + "：" + v)),
              done && p.secret ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 1.7 } }, "藏着的事：" + p.secret) : null)),
            done ? null : h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 8 } }, "每个人藏着的事，收尾以后才在这里摊开。"))
        : tab === "news" ? h("div", null, (g.segs || []).slice().reverse().filter(s => (s.news || []).length).map(s => h("div", { key: s.n, "data-wk": "simnews", style: { marginBottom: 14 } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(12.5), color: t.fog, borderBottom: "2px solid " + t.ink, paddingBottom: 3, marginBottom: 6 } }, whenLabel(g, s.n) + " · 小报"),
            s.news.map((x, i) => h("div", { key: i, style: { marginBottom: 8 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: t.ink } }, S(x.t)), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, S(x.b)))))),
            (g.segs || []).some(s => (s.news || []).length) ? null : h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog } }, "过完第一段就有小报了。"))
        : g.end ? h("div", { "data-wk": "simend" },
            g.end.epilogue ? paras(t, g.end.epilogue) : null,
            g.end.me ? h("div", { style: { margin: "10px 0" } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, userName || "你"), h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub, lineHeight: 1.8 } }, g.end.me)) : null,
            (g.end.endings || []).map((e, i) => h("div", { key: i, style: { margin: "10px 0" } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink } }, S(e.name)), h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub, lineHeight: 1.8 } }, S(e.end)))),
            (g.end.chronicle || []).length ? h("div", { style: { marginTop: 16 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14.5), color: t.ink, marginBottom: 6 } }, "年表"),
              g.end.chronicle.map((c, i) => h("div", { key: i, style: { display: "flex", gap: 10, fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, h("span", { style: { flexShrink: 0, color: t.fog, minWidth: 64 } }, S(c.when)), h("span", null, S(c.line))))) : null)
        : null));
  }

  function Sim(props) {
    const t = useTheme();
    const [list, setList] = useState(load), [openId, setOpenId] = useState(""), [view, setView] = useState("shelf"), [busy, setBusy] = useState(false);
    useEffect(() => { const f = () => setList(load()); window.addEventListener("sim-changed", f); return () => window.removeEventListener("sim-changed", f); }, []);
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const userName = props.userName || "我";
    const back = () => { if (view !== "shelf") { setView("shelf"); setOpenId(""); } else props.onBack && props.onBack(); };
    const start = async cfg => {
      if (busy) return; setBusy(true);
      const g0 = { id: uid(), ts: Date.now(), world: cfg.world, unit: cfg.unit, maxTurns: cfg.maxTurns, charIds: cfg.ids, turn: 0, segs: [], used: [] };
      try {
        const d = await props.gen("open", g0, ctx => openInstruction(g0, ctx), SCHEMA_OPEN);
        if (!d || !Array.isArray(d.people)) throw new Error("这个世界没搭起来，再点一次试试");
        const names = cfg.ids.map(id => (chars.find(c => c.id === id) || {}).name).filter(Boolean);
        const stats = (Array.isArray(d.stats) ? d.stats : []).filter(s => s && S(s.name)).slice(0, 5).map((s, i) => ({ k: S(s.k) || "s" + i, name: S(s.name).slice(0, 8), v: clamp(Math.round(Number(s.v) || 50), 0, Number(s.max) || 100), max: Math.max(1, Math.round(Number(s.max) || 100)), end: !!s.end }));
        const people = d.people.filter(p => p && S(p.name)).map(p => ({ name: S(p.name), role: S(p.role), goal: S(p.goal), fear: S(p.fear), secret: S(p.secret), status: S(p.status) }));
        names.forEach(n => { if (!people.some(p => p.name === n)) people.push({ name: n, role: "", goal: "", fear: "", secret: "", status: "" }); });
        const g = Object.assign(g0, { title: S(d.title) || "模拟器", intro: S(d.intro), me: d.me || null, stats, people, rels: applyRels([], (Array.isArray(d.rels) ? d.rels : []).map(r => ({ a: r.a, b: r.b, d: r.v, note: r.note }))),
          places: (Array.isArray(d.places) ? d.places : []).map(S).filter(Boolean).slice(0, 12), deck: (Array.isArray(d.deck) ? d.deck : []).filter(e => e && S(e.t)).map(e => ({ t: S(e.t), desc: S(e.desc) })) });
        save([g].concat(load())); setOpenId(g.id); setView("game");
      } catch (e) { window.toast && toast("没开成：" + String(e && e.message || e).slice(0, 80)); }
      finally { setBusy(false); }
    };
    const g = openId ? list.find(x => x.id === openId) : null;
    if (view === "game" && g) return h(Game, { key: g.id, t, g, props, userName, onBack: back });
    if (view === "new") return h("div", { "data-wk": "simpage", "data-part": "new", className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: "新开一局", onBack: back }), h(NewGame, { t, chars, onStart: start, busy }));
    return h("div", { "data-wk": "simpage", "data-part": "shelf", className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: "模拟器", onBack: back }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-12" },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 1.7, margin: "4px 0 12px" } }, "挑几个角色，写一句世界观，时间一段一段往前走。他们各有自己想要的东西，你不在的时候也照样动。"),
        bigBtn(t, "新开一局", () => setView("new"), false, "simnew"),
        list.map(x => h("button", { key: x.id, "data-wk": "simcard", onClick: () => { setOpenId(x.id); setView("game"); }, className: "w-full text-left active:opacity-70",
          style: { display: "block", marginTop: 12, padding: "12px 14px", borderRadius: 14, border: "1px solid " + t.line, background: t.bg2 || "#fff" } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, x.title || "模拟器"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, marginTop: 3 } }, (x.people || []).map(p => p.name).join("、") + " · " + (x.end ? "已收尾" : whenLabel(x, x.turn || 0) + " / " + x.maxTurns)),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, x.world))),
        null));
  }
  window.SimApp = Sim;
  window.SimKit = { load, save, patchOne, applyRels, applyStats, drawEvent, deadBy, openInstruction, turnInstruction, endInstruction, SCHEMA_OPEN, SCHEMA_TURN, SCHEMA_END };
})();
