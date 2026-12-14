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
  // 读写都走内存里那一份（她 2026-12-13「对话还是卡」）：几局连着存档点一起有一两兆，原来每选一下都要整份解析、整份写一遍、再整份解析回来。
  //   现在点了先改内存、马上刷新界面；真正写进存储等手停下来四百毫秒再写一次，切到后台、关页前立刻写掉
  let _mem = null, _flushT = 0, _dirty = false;
  const flush = () => { clearTimeout(_flushT); _flushT = 0; if (_mem && _dirty) { _dirty = false; try { saveJSON(KEY, _mem); } catch (e) {} } };
  // 离开模拟器就写掉、丢掉内存那份：别处（导入、云端恢复）改过的存档，下次进来照存储里的读，不会被旧的盖回去
  const release = () => { flush(); _mem = null; };
  const load = () => { if (_mem) return _mem; const v = lj(KEY, []); return (_mem = Array.isArray(v) ? v : []); };
  const ping = () => { try { window.dispatchEvent(new CustomEvent("sim-changed")); } catch (e) {} };
  const save = list => { _mem = list; _dirty = true; clearTimeout(_flushT); _flushT = setTimeout(flush, 400); ping(); };
  try { document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); }); window.addEventListener("pagehide", flush); } catch (e) {}
  const patchOne = (id, fn, snap) => save(load().map(x => { if (x.id !== id) return x; const next = fn(x) || {}; return Object.assign({}, x, snap ? withSnap(x, next) : next); }));
  const uid = () => "sim_" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  // 一段多长（群友 2026-12-14 许愿：开头想玩细一点、后面想快进）：多了「一小时」「一天」；一局里每段都能换（见 g.segUnit）
  const UNITS = [{ k: "时", zh: "一小时" }, { k: "日", zh: "一天" }, { k: "月", zh: "一个月" }, { k: "季", zh: "一季" }, { k: "年", zh: "一年" }];
  const UNIT_ONE = { 时: "小时", 日: "天", 月: "个月", 季: "季", 年: "年" };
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
  // 存档点（她 2026-12-13 可玩性第二样）：每段刚写完（对话还没选）存一份，开局那份是第 0 段；最多留 8 份。
  //   读档＝回到那一刻：可以重选那一段的对话、重排下一段的事再过。专属界面那页（很长、跟进度无关）不进存档点
  const SNAP_MAX = 12;
  const snapOf = x => { const c = Object.assign({}, x); delete c.snaps; delete c.ui; delete c.uiMode; delete c.uiErr; delete c.uiTried; delete c.draft; delete c.portraits; delete c.bgs; return JSON.parse(JSON.stringify(c)); };
  const withSnap = (x, next) => { const merged = Object.assign({}, x, next); return Object.assign(next, { snaps: (x.snaps || []).concat([{ n: merged.turn || 0, ts: Date.now(), gist: (merged.segs || []).length ? S(merged.segs[merged.segs.length - 1].gist) : "开局", state: snapOf(merged) }]).slice(-SNAP_MAX) }); };
  function restoreSnap(gid, k) {
    patchOne(gid, x => { const sn = (x.snaps || [])[k]; if (!sn) return {};
      // 读档不吞后面的（群友 2026-12-14「怎么读档把后面都读没了」）：后面的存档点都留着，读之前的这一刻也另存一份「读档前」，想回来再读它
      const before = { n: x.turn || 0, ts: Date.now(), before: true, gist: "读档前的进度" + ((x.segs || []).length ? "：" + S(x.segs[x.segs.length - 1].gist).slice(0, 40) : ""), state: snapOf(x) };
      const keep = { snaps: (x.snaps || []).concat([before]).slice(-SNAP_MAX), ui: x.ui, uiMode: x.uiMode, uiErr: x.uiErr, uiTried: x.uiTried, draft: null, portraits: x.portraits, bgs: x.bgs };
      const out = Object.assign({}, sn.state, keep);
      Object.keys(x).forEach(f => { if (!(f in out)) out[f] = undefined; });
      return out; });
  }
  // 东西：{name, desc, from}。「名字：说明」拆开；得到同名的不重复
  const parseItem = v => { const t = S(v); if (!t) return null; const i = t.search(/[：:]/); return i > 0 ? { name: t.slice(0, i).trim().slice(0, 12), desc: t.slice(i + 1).trim().slice(0, 60) } : { name: t.slice(0, 12), desc: "" }; };
  const hasItem = (g, nm) => (g.items || []).some(it => it.name === S(nm) || S(nm).indexOf(it.name) >= 0 || it.name.indexOf(S(nm)) >= 0);
  const applyItems = (items, gain, lose, n) => (items || []).filter(it => !(lose || []).some(l => l === it.name || it.name.indexOf(l) >= 0 || l.indexOf(it.name) >= 0)).concat((gain || []).filter(gi => !(items || []).some(it => it.name === gi.name)).map(gi => Object.assign({ from: n }, gi)));
  // 钱、商店、兑换（她 2026-12-13「加物资和商店兑换所」）：钱名和数由模型照世界定；商店每段一批；东西带价钱的能卖回一半
  // 地图：开局铺的区域（regions）；旧的局只有一串地名，排成一块
  const regionsOf = g => Array.isArray(g.regions) && g.regions.length ? g.regions : [{ name: S(g.title) || "这里", terrain: "城郭", adj: [], nodes: (g.places || []).map(nm => ({ name: nm, kind: "地标" })) }];
  const placesOf = g => regionsOf(g).reduce((a, r) => a.concat((r.nodes || []).map(n => S(typeof n === "string" ? n : n.name))), []).filter(Boolean);
  const AP = 3;
  const stepsLeft = g => Math.max(0, AP - (g.walked || []).length);
  const normSpots = (a, g) => (Array.isArray(a) ? a : []).filter(x => x && S(x.place) && Array.isArray(x.lines) && x.lines.length && Array.isArray(x.choices) && x.choices.length).slice(0, 3).map(x => Object.assign({}, x, { place: S(x.place), title: S(x.title).slice(0, 16), met: false }));
  // 可选玩法（她 2026-12-13「能不能搞一些让模型判定这个题材需不需要加」）：开局由模型照题材挑；旧的局没有 systems，钱照旧、另外三样不开
  const SYS = ["level", "quests", "dates", "money", "schedule", "factions", "collect"];
  // 日程：一段排几格，每格挑一件事，效果照开局写好的当场算；阵营：几股势力各有一个声望（-10 到 10）；收集：一套要集的东西，集齐有奖励
  const SLOTS = 4;
  const normActs = (a, g) => (Array.isArray(a) ? a : []).filter(x => x && S(x.name)).slice(0, 6).map(x => ({ name: S(x.name).slice(0, 8), desc: S(x.desc).slice(0, 40), stats: (Array.isArray(x.stats) ? x.stats : []).filter(y => y && S(y.k)).map(y => ({ k: S(y.k), d: clamp(Math.round(Number(y.d) || 0), -10, 10) })), money: Math.round(Number(x.money) || 0), xp: Math.max(0, Math.round(Number(x.xp) || 0)) }));
  const normFactions = a => (Array.isArray(a) ? a : []).filter(x => x && S(x.name)).slice(0, 4).map(x => ({ name: S(x.name).slice(0, 10), desc: S(x.desc).slice(0, 60), v: clamp(Math.round(Number(x.v) || 0), -10, 10) }));
  const applyFactions = (fs0, ds) => (fs0 || []).map(f => { const d = (ds || []).filter(y => y && (S(y.name) === f.name || f.name.indexOf(S(y.name)) >= 0 || S(y.name).indexOf(f.name) >= 0)).reduce((a, y) => a + (Number(y.d) || 0), 0); return d ? Object.assign({}, f, { v: clamp(Math.round(f.v + d), -10, 10), last: Math.round(d) }) : Object.assign({}, f, { last: 0 }); });
  const findCollect = (col, names) => col ? Object.assign({}, col, { items: col.items.map(it => it.got || !(names || []).some(n => S(n) && (S(n) === it.name || it.name.indexOf(S(n)) >= 0 || S(n).indexOf(it.name) >= 0)) ? it : Object.assign({}, it, { got: true, new: true })) }) : col;
  const colDone = col => !!col && col.items.length > 0 && col.items.every(it => it.got);
  const sysOn = (g, k) => Array.isArray(g.systems) ? g.systems.indexOf(k) >= 0 : k === "money";
  const LV_NEED = 100;
  const addXp = (lv, d) => { if (!lv || !(Number(d) > 0)) return { lv, up: "" }; let i = lv.i || 0, xp = (Number(lv.xp) || 0) + Math.round(Number(d)), up = ""; while (xp >= LV_NEED && i < lv.stages.length - 1) { xp -= LV_NEED; i++; up = lv.stages[i]; } if (i >= lv.stages.length - 1) xp = Math.min(xp, LV_NEED); return { lv: Object.assign({}, lv, { i, xp }), up }; };
  const normQuests = (a, n) => (Array.isArray(a) ? a : []).filter(q => q && S(q.title)).slice(0, 3).map((q, j) => ({ id: "q" + (n || 0) + "_" + j + "_" + Math.floor(Math.random() * 1e4), title: S(q.title).slice(0, 20), from: S(q.from).slice(0, 12), desc: S(q.desc).slice(0, 120), reward: { money: Math.max(0, Math.round(Number(q.reward && q.reward.money) || 0)), item: S(q.reward && q.reward.item), d: clamp(Math.round(Number(q.reward && q.reward.d) || 0), -3, 3) }, status: "open", at: n || 0 }));
  const actZh = (g, a) => (a.stats || []).map(y => { const st = (g.stats || []).find(z => z.k === y.k || z.name === y.k); return st && y.d ? st.name + (y.d > 0 ? "+" : "") + y.d : ""; }).concat(a.money && moneyOf(g) ? [g.money.name + (a.money > 0 ? "+" : "") + a.money] : []).concat(a.xp && sysOn(g, "level") && g.level ? [g.level.name + "+" + a.xp] : []).filter(Boolean).join(" ");
  // 委托一定有报酬（群友 2026-12-14「模拟器委托老不生成钱，花的钱比赚的多」）：开了钱的局，模型没写钱的委托补一份，照开局钱数算
  const fillReward = (qs, g) => !moneyOf(g) ? qs : qs.map(q => q.reward.money > 0 ? q : Object.assign({}, q, { reward: Object.assign({}, q.reward, { money: Math.max(10, Math.round((Number(g.money.start) || Number(g.money.v) || 100) * (q.reward.item ? 0.1 : 0.25))) }) }));
  const qKey = t => S(t).replace(/[\s「」『』《》"'“”‘’（）()【】\[\]·，,。.!！?？:：]/g, "");
  const rewardZh = (g, r) => [r.money && moneyOf(g) ? r.money + " " + g.money.name : "", r.item ? (parseItem(r.item) || {}).name : "", r.d ? "好感 " + (r.d > 0 ? "+" : "") + r.d : ""].filter(Boolean).join("、");
  const moneyOf = g => g && g.money && S(g.money.name) ? g.money : null;
  const canPay = (g, cost) => !(cost < 0) || !!(moneyOf(g) && (Number(g.money.v) || 0) >= -cost);
  const addMoney = (m, d) => m ? Object.assign({}, m, { v: Math.max(0, Math.round((Number(m.v) || 0) + (Number(d) || 0))) }) : m;
  const KINDS = ["gift", "tool", "special"];
  const normShop = a => (Array.isArray(a) ? a : []).filter(x => x && S(x.name)).slice(0, 6).map(x => ({ name: S(x.name).slice(0, 12), price: Math.max(0, Math.round(Number(x.price) || 0)), desc: S(x.desc).slice(0, 60), kind: KINDS.indexOf(S(x.kind)) >= 0 ? S(x.kind) : "tool", for: S(x.for) }));
  const normTrades = a => (Array.isArray(a) ? a : []).filter(x => x && Array.isArray(x.give) && x.give.map(S).filter(Boolean).length && parseItem(x.get)).slice(0, 3).map(x => ({ give: x.give.map(S).filter(Boolean).slice(0, 3), get: S(x.get) }));
  const tradeOk0 = (g, t) => !!t && !t.done && t.give.every(nm => hasItem(g, nm));
  const sellPrice = it => it && it.price ? Math.max(1, Math.floor(it.price / 2)) : 0;
  // 背着她的戏能不能看：好感／伏笔／数值到了就解锁
  function secretOpen(g, x) {
    const gt = x && x.gate || {}, v = Number(gt.v) || 0;
    if (gt.type === "aff") { const r = (g.rels || []).find(y => (y.a === "me" && y.b === gt.name) || (y.b === "me" && y.a === gt.name)); return Math.round(((r ? r.v : 0) + 10) * 5) >= affV(gt.v); }
    if (gt.type === "thread") { const w = String(gt.word || "").trim(); return !!w && (g.threads || []).some(t => String(t.text || "").indexOf(w) >= 0); }
    if (gt.type === "stat") { const st = (g.stats || []).find(y => y.k === gt.name || y.name === gt.name); return !!st && st.v >= v; }
    return false;
  }
  function gateZh(g, x) {
    const gt = x && x.gate || {};
    if (gt.type === "aff") { const r = (g.rels || []).find(y => (y.a === "me" && y.b === gt.name) || (y.b === "me" && y.a === gt.name)); return gt.name + " 好感到 " + affV(gt.v) + "（现在 " + Math.round(((r ? r.v : 0) + 10) * 5) + "）"; }
    if (gt.type === "thread") return "埋下过跟「" + S(gt.word) + "」有关的事";
    if (gt.type === "stat") { const st = (g.stats || []).find(y => y.k === gt.name || y.name === gt.name); return (st ? st.name : gt.name) + " 到 " + gt.v + (st ? "（现在 " + st.v + "）" : ""); }
    return "";
  }
  // 结局条件：每条算满没满（数值看当前值、好感看 0-100、伏笔看埋过的里有没有那几个字），进度＝满了几条/一共几条
  // 好感门槛：说好的是 0 到 100，模型时常照关系那套 -10 到 10、或者 0 到 20 来写（她 2026-12-13 截图「好感 ≥ 18」，实际早就九十多了）。
  //   20 以内的照那两种尺子折成 0 到 100
  const affV = v => { const n = Number(v) || 0; return n <= 10 ? clamp(Math.round((n + 10) * 5), 0, 100) : n <= 20 ? Math.round(n * 5) : clamp(Math.round(n), 0, 100); };
  function routeProgress(g, rt) {
    const conds = [];
    (rt.stats || []).forEach(c => { const st = (g.stats || []).find(x => x.k === c.k || x.name === c.k); if (!st) return; const ok = c.op === "<=" ? st.v <= Number(c.v) : st.v >= Number(c.v); conds.push({ zh: st.name + (c.op === "<=" ? " ≤ " : " ≥ ") + c.v, ok, now: st.v }); });
    (rt.aff || []).forEach(c => { const r = (g.rels || []).find(x => (x.a === "me" && x.b === c.name) || (x.b === "me" && x.a === c.name)); const v = Math.round(((r ? r.v : 0) + 10) * 5); const cv = affV(c.v), ok = c.op === "<=" ? v <= cv : v >= cv; conds.push({ zh: c.name + " 好感" + (c.op === "<=" ? " ≤ " : " ≥ ") + cv, ok, now: v }); });
    (Array.isArray(rt.items) ? rt.items : []).forEach(w => { const ww = S(w); if (!ww) return; conds.push({ zh: "拿到「" + ww + "」", ok: hasItem(g, ww) }); });
    if (rt.money && Number(rt.money.v) > 0 && moneyOf(g)) { const v = Number(g.money.v) || 0, ok = rt.money.op === "<=" ? v <= Number(rt.money.v) : v >= Number(rt.money.v); conds.push({ zh: g.money.name + (rt.money.op === "<=" ? " ≤ " : " ≥ ") + rt.money.v, ok, now: v }); }
    (rt.threads || []).forEach(w => { const ww = String(w || "").trim(); if (!ww) return; const ok = (g.threads || []).some(t => String(t.text || "").indexOf(ww) >= 0); conds.push({ zh: "埋下过「" + ww + "」", ok }); });
    const met = conds.filter(c => c.ok).length;
    return { conds, met, total: conds.length, pct: conds.length ? met / conds.length : 0, done: conds.length > 0 && met === conds.length };
  }
  const bestRoute = g => { const rs = (g.routes || []).map((r, i) => ({ r, i, p: routeProgress(g, r) })); rs.sort((a, b) => (b.p.done - a.p.done) || (b.p.pct - a.p.pct) || (a.i - b.i)); return rs[0] || null; };
  // 图鉴：走到过的结局，跨局收着（她能看到自己集了几种）
  const ACH = "x_simEndings";
  const achList = () => { const v = lj(ACH, []); return Array.isArray(v) ? v : []; };
  const deadBy = stats => (stats || []).find(s => s.end && (Number(s.v) || 0) <= 0) || null;
  // 抽一张没抽过的事件牌
  function drawEvent(g) {
    const left = (g.deck || []).map((e, i) => i).filter(i => (g.used || []).indexOf(i) < 0);
    if (!left.length) return null;
    return left[Math.floor(Math.random() * left.length)];
  }
  // 段的单位：中途换过就按「第几段（多长）」说；没换过照原来「第几年」
  const segUnitOf = (g, n) => { const sg = (g.segs || [])[n - 1]; return (sg && sg.unit) || (n === (g.turn || 0) + 1 && g.segUnit) || g.unit; };
  const whenLabel = (g, n) => g.mixedUnit ? "第 " + n + " 段（" + ((UNITS.find(x => x.k === segUnitOf(g, n)) || {}).zh || "") + "）" : "第 " + n + " " + (UNIT_ONE[g.unit] || "年");

  // ── 给模型的说明（人设、记忆由 app.js 那边整份带上；这里只说这一次要什么）──
  const SCHEMA_OPEN = "{\"title\":\"这一局的名字\",\"systems\":[\"挑中的玩法\"],\"level\":{\"name\":\"这条阶梯叫什么\",\"stages\":[\"从低到高每一级的名字\"]},\"quests\":[{\"title\":\"委托名\",\"from\":\"托的人\",\"desc\":\"要做什么\",\"reward\":{\"money\":0,\"item\":\"\",\"d\":0}}],\"dateIdeas\":[{\"name\":\"角色原名\",\"idea\":\"适合约 TA 去做的事\"}],\"schedule\":[{\"name\":\"一件日常的事\",\"desc\":\"一句\",\"stats\":[{\"k\":\"数值键\",\"d\":0}],\"money\":0,\"xp\":0}],\"factions\":[{\"name\":\"势力名\",\"desc\":\"一句\",\"v\":0}],\"collect\":{\"name\":\"这一套叫什么\",\"items\":[{\"name\":\"一样\",\"hint\":\"去哪、怎么才可能找到（一句）\"}],\"reward\":\"集齐以后会怎样\"},\"money\":{\"name\":\"这个世界里钱叫什么\",\"v\":100},\"shop\":[{\"name\":\"东西名\",\"price\":10,\"desc\":\"一句说明\",\"kind\":\"gift\",\"for\":\"最会喜欢它的角色原名（没有就空）\"}],\"trades\":[{\"give\":[\"要交出去的东西名\"],\"get\":\"换来的东西：一句说明\"}],\"art\":\"这一局画立绘和场景用的画风（一句：画法、色调、光感，照这个世界的气质）\",\"intro\":\"开局一段\",\"me\":{\"role\":\"她在这个世界是谁\",\"desc\":\"她的处境\"},\"stats\":[{\"k\":\"英文短键\",\"name\":\"数值名\",\"v\":50,\"max\":100,\"end\":false}],\"people\":[{\"name\":\"角色原名\",\"role\":\"在这个世界是谁\",\"goal\":\"想要什么\",\"fear\":\"怕什么\",\"secret\":\"藏着的事\",\"status\":\"开局时在做什么\",\"at\":\"开局待在哪（地名）\"}],\"rels\":[{\"a\":\"名字或 me\",\"b\":\"名字或 me\",\"v\":0,\"note\":\"几个字\"}],\"regions\":[{\"name\":\"区域名\",\"terrain\":\"城郭\",\"adj\":[\"挨着的区域名\"],\"nodes\":[{\"name\":\"地名\",\"kind\":\"住处\"}]}],\"spots\":[{\"place\":\"地名\",\"title\":\"几个字\",\"who\":\"在场的角色原名（没有就空）\",\"lines\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"choices\":[{\"text\":\"她可以怎么做\",\"reply\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"d\":0,\"stats\":[],\"plant\":\"\",\"gain\":[],\"money\":0}]}],\"deck\":[{\"t\":\"事件名\",\"desc\":\"起因和可能的走向\"}],\"scenes\":[{\"place\":\"在哪\",\"who\":\"这场对话的主角（角色原名）\",\"play\":\"\",\"secs\":0,\"def\":0,\"right\":0,\"lines\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"choices\":[{\"text\":\"她可以怎么回\",\"reply\":[{\"who\":\"名字\",\"text\":\"一句\"}],\"d\":0,\"stats\":[{\"k\":\"数值键\",\"d\":0}],\"rels\":[{\"a\":\"名字\",\"b\":\"名字或 me\",\"d\":0}],\"plant\":\"选了会埋下的事（没有就空）\",\"trigger\":\"选了以后下一段一定会发生的事（没有就空）\",\"need\":\"要有哪件东西才能这么选（没有就空）\",\"gain\":[\"选了得到的东西：一句说明\"],\"lose\":[\"选了失去的东西名\"],\"odds\":0,\"money\":0,\"xp\":0,\"factions\":[],\"found\":[],\"failReply\":[{\"who\":\"名字\",\"text\":\"一句\"}],\"failD\":0,\"failPlant\":\"\"}]}],\"agenda\":[\"开头这段的安排（几个字）\"],\"items\":[\"开局她身上的东西：一句说明\"],\"routes\":[{\"name\":\"结局名\",\"desc\":\"这个结局大概是什么样\",\"hint\":\"怎么才走得到（一句）\",\"stats\":[{\"k\":\"数值键\",\"op\":\">=\",\"v\":0}],\"aff\":[{\"name\":\"角色原名\",\"op\":\">=\",\"v\":0}],\"threads\":[\"要埋下过的伏笔里会出现的词\"],\"items\":[\"要拿到手的东西名（没有就空）\"],\"money\":{\"op\":\">=\",\"v\":0}}],\"ideas\":{\"self\":[\"自己可以做的事\"],\"meet\":[{\"name\":\"名字\",\"text\":\"可以找 TA 做什么\"}],\"give\":[\"可以送什么、托谁办什么\"],\"stir\":[\"可以往世界里丢的事\"]}}";
  const SCHEMA_TURN = "{\"story\":\"这一段的经过\",\"xp\":0,\"questResults\":[{\"title\":\"委托名\",\"ok\":true,\"note\":\"一句\"}],\"quests\":[],\"dateIdeas\":[{\"name\":\"角色原名\",\"idea\":\"\"}],\"factions\":[{\"name\":\"势力名\",\"d\":0,\"why\":\"一句\"}],\"found\":[\"这一段找到的那几样（照原名）\"],\"income\":0,\"spend\":0,\"incomeWhy\":\"钱为什么变\",\"shop\":[{\"name\":\"东西名\",\"price\":10,\"desc\":\"一句说明\",\"kind\":\"gift\",\"for\":\"\"}],\"trades\":[],\"happen\":[{\"who\":\"名字\",\"did\":\"这段做了什么\"}],\"results\":[{\"act\":\"她排的那件事\",\"res\":\"结果\"}],\"news\":[{\"t\":\"标题\",\"b\":\"正文\"}],\"stats\":[{\"k\":\"数值键\",\"d\":0}],\"rels\":[{\"a\":\"名字或 me\",\"b\":\"名字或 me\",\"d\":0,\"note\":\"几个字\"}],\"people\":[{\"name\":\"名字\",\"status\":\"现在在做什么\",\"at\":\"这一段多半待在哪（地名）\",\"goal\":\"想要的东西变了才写\"}],\"spots\":[{\"place\":\"地名\",\"title\":\"几个字\",\"who\":\"\",\"lines\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"choices\":[{\"text\":\"她可以怎么做\",\"reply\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"d\":0,\"stats\":[],\"plant\":\"\",\"gain\":[],\"money\":0}]}],\"gist\":\"一句话记下这一段\",\"hooks\":\"留给下一段的伏笔\",\"scenes\":[{\"place\":\"在哪\",\"who\":\"这场对话的主角（角色原名）\",\"play\":\"\",\"secs\":0,\"def\":0,\"right\":0,\"lines\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"choices\":[{\"text\":\"她可以怎么回\",\"reply\":[{\"who\":\"名字\",\"text\":\"一句\"}],\"d\":0,\"stats\":[{\"k\":\"数值键\",\"d\":0}],\"rels\":[{\"a\":\"名字\",\"b\":\"名字或 me\",\"d\":0}],\"plant\":\"选了会埋下的事（没有就空）\",\"trigger\":\"选了以后下一段一定会发生的事（没有就空）\",\"need\":\"要有哪件东西才能这么选（没有就空）\",\"gain\":[\"选了得到的东西：一句说明\"],\"lose\":[\"选了失去的东西名\"],\"odds\":0,\"money\":0,\"xp\":0,\"factions\":[],\"found\":[],\"failReply\":[{\"who\":\"名字\",\"text\":\"一句\"}],\"failD\":0,\"failPlant\":\"\"}]}],\"diary\":\"她这一段的日记\",\"impress\":[{\"name\":\"名字\",\"tags\":[\"几个字\"]}],\"agenda\":[\"下一段开头的安排（几个字）\"],\"ideas\":{\"self\":[\"自己可以做的事\"],\"meet\":[{\"name\":\"名字\",\"text\":\"可以找 TA 做什么\"}],\"give\":[\"可以送什么、托谁办什么\"],\"stir\":[\"可以往世界里丢的事\"]},\"resolved\":[\"这一段了结了的伏笔（照原文抄）\"],\"gain\":[\"这一段她得到的东西：一句说明\"],\"lose\":[\"这一段她失去的东西名\"],\"crisis\":{\"title\":\"\",\"desc\":\"\",\"within\":3,\"fail\":\"不管它的后果\"},\"crisisDone\":false,\"secrets\":[{\"who\":[\"角色原名\"],\"place\":\"在哪\",\"title\":\"几个字\",\"lines\":[{\"who\":\"名字或旁白\",\"text\":\"一句\"}],\"gate\":{\"type\":\"aff|thread|stat\",\"name\":\"角色原名或数值键\",\"v\":70,\"word\":\"伏笔里的词\"},\"hint\":\"怎么才窥见得到（一句）\"}],\"caused\":[\"这一段里因为她之前的选择才发生的事\"],\"over\":false,\"why\":\"\"}";
  // 每段交的格式只列这一局开着的那几栏（她 2026-12-13「1」：格式一长回得慢、费钱，还容易写不完被截断）
  function schemaTurn(g) {
    let o; try { o = JSON.parse(SCHEMA_TURN); } catch (e) { return SCHEMA_TURN; }
    const off = { level: !(sysOn(g, "level") && g.level), quests: !sysOn(g, "quests"), dates: !sysOn(g, "dates"), factions: !(sysOn(g, "factions") && (g.factions || []).length), collect: !(sysOn(g, "collect") && g.collect), money: !moneyOf(g) };
    const drop = (obj, ks) => ks.forEach(k => { delete obj[k]; });
    const top = [], ch = [];
    if (off.level) { top.push("xp"); ch.push("xp"); }
    if (off.quests) top.push("questResults", "quests");
    if (off.dates) top.push("dateIdeas");
    if (off.factions) { top.push("factions"); ch.push("factions"); }
    if (off.collect) { top.push("found"); ch.push("found"); }
    if (off.money) { top.push("income", "spend", "incomeWhy", "shop", "trades"); ch.push("money"); }
    drop(o, top);
    (o.scenes || []).forEach(sc => (sc.choices || []).forEach(c => drop(c, ch)));
    (o.spots || []).forEach(sp => (sp.choices || []).forEach(c => drop(c, ch)));
    return JSON.stringify(o);
  }
  const SCHEMA_END = "{\"chronicle\":[{\"when\":\"第几段\",\"line\":\"一句\"}],\"endings\":[{\"name\":\"名字\",\"end\":\"这个人的结局\"}],\"me\":\"她的结局\",\"epilogue\":\"收尾一段\"}";

  function worldBlock(g, ctx) {
    const u = ctx.userName || "她";
    return "【这一局】" + (g.title || "") + "\n世界：" + g.world
      + "\n时间一段是" + ((UNITS.find(x => x.k === segUnitOf(g, (g.turn || 0) + 1)) || {}).zh || "一年") + (g.mixedUnit ? "（这一局每段长短不一，前面几段各是多长见下面的记录）" : "") + "，一共 " + g.maxTurns + " 段，现在走到" + whenLabel(g, g.turn || 0) + "。"
      + (g.me ? "\n" + u + "在这里是：" + S(g.me.role) + (g.me.desc ? "。" + S(g.me.desc) : "") : "")
      + (g.stats && g.stats.length ? "\n【数值】" + g.stats.map(s => s.name + " " + s.v + "/" + s.max + (s.end ? "（归零就结束）" : "")).join("、") : "")
      + (g.people && g.people.length ? "\n【人物】\n" + g.people.map(p => "· " + p.name + "：" + [p.role, p.goal && "想要" + p.goal, p.fear && "怕" + p.fear, p.secret && "藏着：" + p.secret, p.status && "现在：" + p.status].filter(Boolean).join("；")).join("\n") : "")
      + (g.rels && g.rels.length ? "\n【关系】（-10 到 10）\n" + g.rels.map(r => (r.a === ME ? u : r.a) + "—" + (r.b === ME ? u : r.b) + " " + r.v + (r.note ? "（" + r.note + "）" : "")).join("\n") : "")
      + (g.places && g.places.length ? "\n【地方】" + g.places.join("、") : "");
  }
  // 一场带选项的对话（她 2026-12-13 贴的韩剧式互动截图「界面有按钮互动」）：跟正文同一次调用写好，选项后面怎么接、好感加减多少也提前写好，
  //   她点着往下走不再调用；选了什么记下来，下一段带进去
  // 一段里两三场带选项的对话（她 2026-12-13「为啥没有那种当下一段一段对话可以触发事件影响下一段」）：跟正文同一次写好，
  //   每个选项事先写好后果——数值、关系、埋一件事（记成伏笔，几段以后还能炸）、点一件事（下一段一定发生）；点着走不调用，下一段必须接
  const sceneRule = (u, first) => "· scenes：" + (first ? "开局" : "这一段里") + "挑两到三个不同的时刻，各写成一场" + u + "在场的面对面对话。每场：place 在哪；who 是跟她对话的那个角色；lines 是对话本身，五到十句，who 写说话的人（叙述写「旁白」），每句短，像真人说话。"
    + "choices 是三个" + u + "可以怎么回的选项，口吻、方向各不一样（不分对错，也不是好坏两头加一个中间）。每个选项写好选了以后的后果：reply 是对方接下来两三句；d 是那个角色对她的关系变多少（-3 到 3）；stats 是数值变多少（用开局那几项的键，没有就空数组）；rels 是还牵动了谁和谁的关系（没有就空数组）；"
    + "plant 是这么回会埋下的一件事，写成一句已经成立的事实（比如答应了什么、拿走了什么、被谁看见了），以后会有后果，没有就空；trigger 是选了以后下一段一定会发生的一件事，没有就空。三个选项的后果要真的不一样，至少有一个选项带 plant 或 trigger。"
    // 物品、掷骰子（她 2026-12-13 可玩性第四、七样）
    + "选项还可以：（这一局有钱的话）money 写选了以后她的钱变多少（花钱写负数，不涉及钱就 0）；need 写要有她身上哪件东西才能这么选（照下面她身上的东西写原名，没有就空）；gain 是选了得到的东西（「名字：一句说明」）；lose 是选了失去的东西名。"
    + "冒险的选项写 odds（成功率 1 到 99，照她相关数值的高低定；稳的选项不写或写 0），并写好失败时的 failReply（对方两三句）、failD（失败时关系变多少）、failPlant（失败埋下的事，没有就空）；reply／d／plant 是成功时的。三个选项里最多一个带 odds。"
    // 单场里的小玩法（她 2026-12-13「134 可以」第三样）：同一次写好，换一种选法，不多调用
    + "几场里可以有一场换个玩法（不是每段都要，照这一刻合不合适来）：play 写 timed 是来不及多想的时刻——secs 是给她几秒（5 到 12），def 是时间到了没选时算选了第几个（从 0 数，通常是最被动的那个）；play 写 guess 是猜对方此刻心里在想什么——三个选项写成三种猜测，right 是猜中的那个（从 0 数），猜中的那个 d 高一些，reply 是对方被说中或者没被说中的反应。普通的一场 play 留空。\n";
  // 行事簿里给她现成的几样（她 2026-12-13「排一排那里能不能给我几个选项，有时候会懒得自己写」）：跟这一段同一次写好，点一下填进去
  const ideasRule = u => "· ideas：下一段" + u + "可以排的事，给她挑：self 三条她自己可以做的事；meet 三条可以找谁做什么（name 写角色原名）；give 两条可以送什么、托谁办什么；stir 两条可以往这个世界里丢的事。每条一句、具体、照眼下的局面和人物来，方向彼此拉开，有稳的也有冒险的。\n";
  function openInstruction(g, ctx) {
    const u = ctx.userName || "她", names = (ctx.castNames || []).join("、");
    const sa = g.startAff && Object.keys(g.startAff).length ? "【开局时每个人对" + u + "的好感】（0 到 100，她自己定的，rels 里他们和 me 那一条照这个写，intro 和开头几场也照这个亲疏来）" + Object.keys(g.startAff).map(n => n + " " + g.startAff[n]).join("；") + "\n" : "";
    return "要开一局模拟：时间一段一段往前走，" + names + " 和 " + u + " 都在这个世界里过日子。世界是：" + g.world + "\n" + sa
      + (g.legend ? "【这个世界里流传的旧事】很久以前（或者就在不远的过去）这个世界里发生过《" + g.legend.title + "》那一局：" + (g.legend.route ? "最后走到了「" + g.legend.route + "」。" : "") + g.legend.epilogue + (g.legend.endings ? "那时候的人：" + g.legend.endings : "") + "——这一局是新的故事，那些事在这里是人们口耳相传的旧事、传说或者留下的痕迹，可以有人提起、有遗物、有后人，但别把这一局写成那一局的重复。\n" : "")
      + "这是开局，把这一局要用的料一次备齐，往后每一段都从这里取：\n"
      + "· me：" + u + "在这个世界是什么身份、开局处境如何。\n"
      + "· stats：三到五项这个世界里要紧的数值（照世界来定，比如修行的世界有修为和寿元、宫里有圣宠、开店有本钱），v 是开局值，max 是上限；有一项归零就算这一局走到头的，end 写 true，最多两项。\n"
      + "· people：每个角色各一条，name 照原名写。照他们原来的人设落进这个世界：身份跟着世界换，性子、说话、在意的东西是他本人的。每个人都要有自己真心想要的东西（goal）、怕的东西（fear）、一件别人不知道的事（secret）——这些会推着他自己行动，不是围着" + u + "转。\n"
      + "· rels：这几个人之间、跟" + u + "（写 me）之间开局的关系，v 从 -10 到 10，note 几个字。照他们原来的关系网和人设来定，没有交集的就从这个世界里的身份来。\n"
      + "· regions：把这个世界铺成一张地图：两到四块区域，每块 name、terrain（从 " + TERRS.join("、") + " 里挑最像的）、adj（跟哪几块挨着）、nodes（这一块里会反复去的两到四个地方，name 和 kind，kind 从 " + NKINDS.join("、") + " 里挑）。" + u + "住的、工作或上学的地方、跟每个人有关的地方都要在里面。\n"
      + "· 每个人的 at：开局待在哪个地方（照上面的地名写）。\n"
      + spotRule(u)
      + "· deck：三十张左右的事件牌，是往后可能发生的事：奇遇、灾祸、来人、节日、冲突、机会、谣言、旧事翻出来……各种分量都要有，有的只关一个人，有的牵动所有人。desc 写起因和几种可能的走向，不写定结局。牌和牌之间要拉开，别都是同一种事。\n"
      + "· intro：开局一段，交代世界、" + u + "的处境、几个人此刻各在哪里。\n"
      + sceneRule(u, true)
      + "· agenda：开局这一段" + u + "大概会经过的几件事，三到五条，每条几个字。\n"
      + ideasRule(u)
      + "· items：开局" + u + "身上带着的一两样东西，照她的身份来，「名字：一句说明」。\n"
      + sysRule(u)
      + shopRule(u, true)
      // 结局分支（她 2026-12-13「都可以，一个一个来」第一样）：开局就定好几条路和走到的条件，条件由这边算，收尾照走到的那条写
      + "· routes：这一局可能走到的四到六种结局，有好有坏、方向拉开（跟谁的关系走到底、名利、离开、毁灭……照这个世界来）。每种写 name、desc、hint（" + u + "怎么才走得到，一句，不剧透细节），以及达成条件：stats 是数值条件（k 用上面数值的键，op 是 >= 或 <=，v 是数），aff 是对某个角色的好感条件（0 到 100），threads 是一路上要埋下过的伏笔里会出现的几个字（可以空）。每种一到三个条件，别都靠同一项数值；至少一种坏结局是数值掉下去走到的。\n"
      + "title 起一个这一局的名字。";
  }
  const TERRS = ["山地", "平原", "森林", "水泽", "荒漠", "城郭", "雪原", "海岸", "草原", "雨林", "峡谷", "火山"], NKINDS = ["城镇", "遗迹", "野外", "地标", "住处", "工作", "吃喝", "购物", "消遣", "学习", "出行"];
  // 地图上的事（她 2026-12-13「一轮里面除了对话还可以去地图触发事件」）：同一次写好藏在地点上，她这一段走到才碰上，没走到就错过
  const spotRule = u => "· spots：两三件藏在地图上的事，各在一个不同的地方（照地图上的地名写 place），" + u + "这一段走到那里才会碰上，没走到就错过：可以是撞见某个人在做什么、发现一样东西、一件小事找上门。title 几个字；who 是在场的角色（没有就空）；lines 三到六句；choices 两三个她可以怎么做，每个照对话选项那样写好 reply、d、stats、plant、gain、money。别放在她住的地方。\n";
  const sysRule = u => "· systems：从下面几种玩法里挑最合这个世界和题材的一到三种，不合的不要硬加：level 境界或等级（有一条往上爬的阶梯：修仙、西幻、职场、娱乐圈、学业……）；quests 委托板（常有人托她办事、给报酬：江湖、西幻、末世、经营、侦探……）；dates 约会（跟人一对一相处是主线：恋爱、同居、青梅竹马、校园……）；money 钱和商店（买卖交换在这个世界里有意思）；schedule 日程（日子是一格一格过的、靠安排时间养成：校园、职场、练习生、经营……）；factions 阵营声望（世界里有几股势力在角力：宫斗、江湖、末世、民国……）；collect 收集（这个世界里有一套值得集齐的东西：信物、传说、星图、猫……任何题材都行，但别为了凑而凑）。\n"
    + "挑了 level：level 写 name（这条阶梯叫什么）和 stages（五到八级，从低到高每一级的名字，" + u + "开局在第一级）。挑了 quests：quests 写两三张开局就贴着的委托，title、from（托的人：角色原名，或者这个世界里的一个身份）、desc（要做什么、难在哪）、reward（money 给多少钱、item 给的东西「名字：一句说明」、d 托的人对她的好感变多少）。挑了 dates：dateIdeas 给每个人写一件适合约 TA 去做的事。挑了 schedule：schedule 写四到六件她日常能做的事，name、desc、做一格以后数值怎么变（stats，用开局那几项的键，一格一般 -5 到 8）、money（打工这类赚钱写正数，花钱写负数）、xp（开了 level 才写）。挑了 factions：factions 写两到四股势力，name、desc、v（她开局在那边的声望，-10 到 10，一般在 -2 到 2）。挑了 collect：collect 写这一套叫什么（name）、六到十样（items：name 和 hint，hint 写去哪、做什么才可能碰到）、reward（集齐以后会怎样，一句）。没挑的就留空：level、collect 写 null，quests、dateIdeas、schedule、factions 写空数组；没挑 money 的话 money 写 null、shop 和 trades 写空数组。\n";
  // 每段那几样（只说这一局开了的）
  const sysTurnRule = (g, u) => (sysOn(g, "level") && g.level ? "· xp：这一段" + u + "在「" + g.level.name + "」上长进了多少（0 到 40，看她这一段做的事）；对话选项里也可以写 xp（0 到 15）。\n" : "")
    + (sysOn(g, "quests") ? "· questResults：" + u + "接下的每张委托各一条结果，title 照原文抄，ok 成没成，note 一句怎么成的、怎么砸的（经过里也要写到）；她没接就空数组。quests：新贴出来的一两张委托，写法同开局，没有就空数组。\n" : "")
    + (sysOn(g, "dates") ? "· dateIdeas：下一段每个人适合约去做的事，一人一件，照你们现在的关系来。\n" : "")
    + (sysOn(g, "factions") && (g.factions || []).length ? "· factions：这一段" + u + "在哪几股势力那边的声望变了，d 是变多少（-3 到 3），why 一句；没变的不写。对话选项里也可以写 factions（同样的写法）。\n" : "")
    + (sysOn(g, "collect") && g.collect ? "· found：这一段" + u + "找到了「" + g.collect.name + "」里的哪几样（照原名写，没找到就空数组）；对话选项和地图上的事里也可以写 found。别一段给太多，一段零到两样。\n" : "");
  const shopRule = (u, first) => (first ? "· money：这个世界里的钱叫什么（照世界来，不一定是钱）、" + u + "开局手上有多少（照她的身份，够买两三样东西）。\n" : "· income：这一段" + u + "挣到的钱（打工、受赏、做成买卖、别人给的），不写负数；平常一段大约是开局钱数的一到两成，她这一段做了来钱的事就多给。spend：这一段日常开销、被偷、意外花掉的钱（买东西、委托另算，不算在这里），一般比 income 少，只有她这段乱花或者出了事才更多。incomeWhy 一句写这一段钱是怎么来、怎么去的。\n")
    + "· shop：" + (first ? "开局" : "下一段") + "在这个世界里能买到的四五样东西，name、price（照这个世界的物价和她手头的钱）、desc。kind 写 gift 是适合送人的（for 写最会喜欢它的那个角色原名），tool 是用得上的道具（选项里 need 写得到它），special 是能换来线索、门路或者打开一件事的。\n"
    + "· trades：" + (first ? "" : "这一段新冒出来的") + "一两条拿东西换东西的门路：give 写要交出去的东西名（可以是她现在还没有、要去拿的），get 写换来的东西（「名字：一句说明」）；没有就空数组。\n"
    + "钱和东西是用来推动故事、换来关系和门路的：东西要跟人物和局面有关，买到、送出、换到都会在后面的经过里有回响，不是让她攒数字。\n";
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
      + (g.lastChoice ? "【上一段那场对话，" + u + "是这么回" + g.lastChoice.who + "的】「" + g.lastChoice.text + "」" + (g.lastChoice.reply ? "，对方接的是：" + g.lastChoice.reply : "") + "——这一段从这里接着往下，别当没发生过。\n" : "")
      + ((g.chosenLog || []).length ? "【上一段那几场对话，" + u + "是这么选的】（都已经发生了，这一段要写出它们的后果）\n" + g.chosenLog.map(c => "· 对" + c.who + "：「" + c.text + "」" + (c.custom ? "（这句是她自己说的，不在给她的选项里：这一段先写对方当场怎么接，再写它带来的后果，关系怎么变写进 rels）" : "") + (c.reply ? "，对方：" + c.reply : "") + (c.plant ? "；埋下：" + c.plant : "")).join("\n") + "\n" : "")
      + ((g.pending || []).length ? "【这一段一定会发生的事】（是" + u + "之前的选择点出来的，必须在这一段里发生，写进 caused）\n" + g.pending.map(t => "· " + t.text).join("\n") + "\n" : "")
      + ((g.items || []).length ? "【" + u + "身上的东西】" + g.items.map(it => it.name + (it.desc ? "（" + it.desc + "）" : "")).join("、") + "——选项和经过里可以用到，用掉了写进 lose。\n" : "")
      + ((g.edits || []).length ? "【" + u + "刚改了这一局的设定】（从这一段起照新的写，自然地过渡过去，不用在正文里解释为什么变了）" + g.edits.join("；") + "\n" : "")
      + (moneyOf(g) ? "【" + u + "手上的" + g.money.name + "】" + g.money.v + "\n" : "")
      + (sysOn(g, "level") && g.level ? "【" + u + "的" + g.level.name + "】" + g.level.stages[g.level.i || 0] + "（" + (g.level.xp || 0) + "/" + LV_NEED + "）" + (g.lvUp ? "；她刚升到「" + g.lvUp + "」，这一段写出升上去以后的变化：别人的眼光、能做的事、新的麻烦" : "") + "\n" : "")
      + ((g.quests || []).filter(q => q.status === "taken").length ? "【" + u + "这一段接下的委托】（这一段里写她去办，写进 questResults）\n" + g.quests.filter(q => q.status === "taken").map(q => "· " + q.title + "（" + q.from + " 托的）：" + q.desc).join("\n") + "\n" : "")
      + (sysOn(g, "schedule") && (g.week || []).filter(Boolean).length ? "【" + u + "这一段的日程】" + g.week.filter(Boolean).join("、") + "（这几格的数值这边会照日程另算，stats 里别再重复算它们；经过里写她这么过日子的样子）\n" : "")
      + (sysOn(g, "factions") && (g.factions || []).length ? "【各方对" + u + "的态度】" + g.factions.map(f => f.name + " " + f.v + "（" + (f.v >= 6 ? "很看重她，会找她办大事、给她门路" : f.v >= 2 ? "友好" : f.v > -2 ? "没什么交情" : f.v > -6 ? "提防她" : "视她为敌，会使绊子") + "）").join("；") + "\n" : "")
      + (sysOn(g, "collect") && g.collect ? "【「" + g.collect.name + "」】已经找到：" + (g.collect.items.filter(it => it.got).map(it => it.name).join("、") || "还没有") + "；还没找到：" + g.collect.items.filter(it => !it.got).map(it => it.name + "（" + it.hint + "）").join("、") + (colDone(g.collect) && !g.collect.told ? "。她刚集齐了，这一段要写出：" + g.collect.reward : "") + "\n" : "")
      + (g.date && S(g.date.name) ? "【" + u + "这一段约了" + g.date.name + "】" + (S(g.date.place) ? "在" + g.date.place + "，" : "") + "想" + (S(g.date.idea) || "一起待一会儿") + "：scenes 的第一场就写成这次约会，who 写" + g.date.name + "，照你们现在的关系写，选项写她在约会里怎么做。\n" : "")
      + ((g.walked || []).length ? "【" + u + "这一段在地图上走过】" + [S(g.walkFrom)].concat(g.walked).filter(Boolean).join(" → ") + ((g.spots || []).filter(x => x.met).length ? "；碰上了：" + g.spots.filter(x => x.met).map(x => x.place + "「" + x.title + "」").join("、") : "") + "\n" : "")
      + "【地图上的地方】" + placesOf(g).join("、") + (S(g.at) ? "；" + u + "眼下在" + g.at : "") + "\n"
      + ((g.gifts || []).length ? "【" + u + "这一段送出去的东西】（对方收到了，这一段写出收下以后的反应和变化）" + g.gifts.map(x => "给" + x.to + "：" + x.item).join("；") + "\n" : "")
      + (g.crisis && !g.crisis.done ? ((g.crisis.due - n) < 0 ? "【危机到期了】「" + g.crisis.title + "」没解决：这一段必须写出后果——" + g.crisis.fail + "\n" : "【眼下的危机】「" + g.crisis.title + "」：" + g.crisis.desc + "（还剩 " + (g.crisis.due - n + 1) + " 段，不管的后果：" + g.crisis.fail + "）——这一段解决了就把 crisisDone 写 true。\n") : "")
      + (() => { const hot = (g.people || []).map(pp => { const r = (g.rels || []).find(y => (y.a === ME && y.b === pp.name) || (y.b === ME && y.a === pp.name)); return { name: pp.name, v: Math.round(((r ? r.v : 0) + 10) * 5) }; }).filter(x => x.v >= 80 || x.v <= 20);
          // 角色主动找她（她 2026-12-13 可玩性第六样）：好感很高或很低的人，这一段的第一场由 TA 主动开口
          return hot.length ? "【这一段会主动来找" + u + "的人】" + hot.map(x => x.name + "（好感 " + x.v + "，" + (x.v >= 80 ? "很亲近：求她帮忙、交心、表白、拉她一起做什么" : "很糟：找她算账、摊牌、警告、拉拢她的对手") + "）").join("、") + "——scenes 的第一场写成 TA 主动来找她，照 TA 的性子开口。\n" : ""; })()
      + ((g.secrets || []).filter(x => x.seen && !x.told).length ? "【" + u + "新窥见的事】（她背地里看到了这些，现在她知道了；这一段可以写她知道以后的变化，但角色们不一定知道她知道）\n" + g.secrets.filter(x => x.seen && !x.told).map(x => "· " + (x.who || []).join("和") + "：" + x.title + "——" + (x.lines || []).map(l => S(l.text)).join(" ").slice(0, 200)).join("\n") + "\n" : "")
      + ((g.threads || []).filter(t => !t.done).length ? "【还没了结的伏笔】（之前" + u + "的选择埋下的，可以这一段炸，也可以再压着；了结了的照原文抄进 resolved）\n" + g.threads.filter(t => !t.done).map(t => "· " + t.text + "（第" + t.from + "段埋下）").join("\n") + "\n" : "")
      + "\n现在写" + whenLabel(g, n) + "这一整段。\n"
      + (acts.length ? "【" + u + "这一段排的事】\n" + acts.map(a => "· " + a).join("\n") + "\n" : "【" + u + "这一段什么都没排，就看他们自己过】\n")
      + (ev.length ? "【这一段碰上的事】（从事件牌里抽的，照这个世界和人物来展开，走向由人物自己的选择定）\n" + ev.map(e => "· " + e.t + "：" + e.desc).join("\n") + "\n" : "")
      + "\n这一段里每个角色都在照自己想要的东西行动：结盟、闹翻、暗中做事、示好、失手、得手，有的事" + u + "知道，有的不知道（不知道的也照写，读的人能看见）。" + u + "排的每件事都要有结果，结果照人物的性子和世界的规矩来，不一定顺她的意。\n"
      + "· story：这一段的经过，写成几段正文。挑这一段里最要紧的一两个场面写细：在哪、谁说了什么原话、手上在做什么、气氛怎么变；其余的事几句带过，不用每个人、每件事都挨个交代一遍。像一个人在给朋友讲这段日子，平常话，有详有略，不写成大事记，也不写成散文诗。\n"
      + "· happen：每个角色这一段各自做了什么，一人一条。\n"
      + "· results：" + u + "排的每件事各一条结果；她没排就留空数组。\n"
      + "· news：一份这个世界的小报或传闻，两三条，坊间是怎么传这一段的事的，传得不一定准；口气是街头巷尾的人添油加醋地传话，不是公文、不是新闻通稿。\n"
      + "· stats：这一段数值怎么变，k 用开局那几项的键，d 是变多少（一段一般在 -20 到 20 之间）。\n"
      + "· rels：这一段谁和谁的关系变了，d 是变多少（-4 到 4），note 几个字写为什么；没变的不写。\n"
      + "· people：谁现在在做什么；想要的东西变了才写 goal。\n"
      + "· gist 一句话记下这一段，hooks 留给下一段的伏笔。\n"
      + sceneRule(u, false)
      // 背着她的戏（她 2026-12-13 可玩性第三样）：同一次写好先藏起来，条件到了才看得见；看过的下一段算她知道了
      + "· secrets：一到两段" + u + "不在场时角色之间发生的事：两个角色背着她说的话，或者某个人独自做的事，跟这一段的局面和各人想要的东西有关，有她不知道的真相。每段：who 是在场的角色（一两个），place，title 几个字，lines 五到十句（叙述写「旁白」）。"
      + "gate 是" + u + "怎么才窥见得到：type 为 aff 时 name 写角色原名、v 写对她的好感要到多少（0 到 100）；type 为 thread 时 word 写她要埋下过的伏笔里会出现的几个字；type 为 stat 时 name 写数值键、v 写要到多少。条件要比眼下高一点，要她努力才够得着。hint 写一句怎么才窥见得到，不剧透内容。\n"
      + "· gain／lose：这一段" + u + "得到的东西（「名字：一句说明」）和失去的东西（原名）；东西要具体、以后用得上（信、钥匙、药、信物、证据……照这个世界来），没有就空数组。\n"
      + "· crisis：偶尔（不是每段）出一件必须在几段内解决的大事：title、desc、within（几段内，2 到 4）、fail（不管它的后果）；眼下已经有一件没解决的危机就不要再出，写 null。crisisDone：眼下那件危机这一段被解决了才写 true。\n"
      + "· caused：这一段里哪几件事是因为" + u + "之前的选择才发生的，一件一句；没有就空数组。\n"
      + "· resolved：哪几条伏笔这一段了结了，照上面原文一字不改抄过来；没有就空数组。\n"
      + "· diary：" + u + "用自己的口吻写的这一段的日记，三五句，记她自己看见的、在意的，她不知道的事不写进去；像她晚上随手记几笔，想到哪写到哪，不总结、不抒情升华。\n"
      + "· impress：每个角色在" + u + "眼里现在是什么印象，各两三个短词。\n"
      + "· agenda：下一段开头" + u + "大概会经过的几件事，三到五条，每条几个字。\n"
      + (moneyOf(g) ? shopRule(u, false) : "")
      + "· people 里每个人的 at：这一段多半待在哪个地方（照地图上的地名写）。\n"
      + sysTurnRule(g, u)
      + spotRule(u)
      + ideasRule(u)
      + "· over：这一段走完这个世界里" + u + "的路就真到头了（死了、离开了、大局已定）才写 true，why 写为什么；平常都是 false。";
  }
  function endInstruction(g, ctx) {
    const u = ctx.userName || "她";
    return worldBlock(g, ctx) + "\n\n【走过的每一段】\n" + (g.segs || []).map((s, i) => "· " + whenLabel(g, i + 1) + "：" + S(s.gist)).join("\n")
      + (g.overWhy ? "\n【怎么走到头的】" + g.overWhy : "")
      + (ctx.route ? "\n【这一局走到的结局】「" + ctx.route.name + "」：" + S(ctx.route.desc) + (ctx.routeDone ? "（条件都满足了）" : "（条件没全满足，是最接近的那一条；照它写，但写出差了一点的那种味道）") + "——epilogue、me 和每个人的结局都照这一条来写。" : "")
      + "\n\n这一局走完了，写收尾：chronicle 是年表，挑最要紧的那些事，一段一两条；endings 是每个角色的结局，照他一路的选择和他自己想要的东西来，有好有坏；me 是" + u + "的结局；epilogue 收尾一段。";
  }

  // ── 页面 ──
  // 长相（她 2026-12-13「你这个界面好敷衍」）：一卷编年的样子——米黄纸、墨色字、朱砂点睛、金线分隔。
  //   一局是一册卷宗；一段是一章，大字纪年、首字放大；小报是一张坊间小报；结局是一条年表竖线。自己一套配色，不跟主题跑（跟别册、邮票册一样）
  const P = { bg: "#f2ecdf", paper: "#fbf7ee", ink: "#2b2620", sub: "#5d554a", fog: "#9a8f80", line: "rgba(43,38,32,.13)", red: "#a8432f", gold: "#b08a4a", green: "#4d6b58", blue: "#55698f" };
  const SERIF = "'Noto Serif SC','Songti SC',serif";
  const grainBg = "radial-gradient(rgba(120,95,60,.06) 1px, transparent 1.3px) 0 0 / 6px 6px";
  const CN = "〇一二三四五六七八九";
  const cnNum = n => n <= 10 ? (n === 10 ? "十" : CN[n]) : n < 20 ? "十" + CN[n - 10] : n < 100 ? CN[Math.floor(n / 10)] + "十" + (n % 10 ? CN[n % 10] : "") : String(n);
  const unitZh = g => g.mixedUnit ? "段" : g.unit === "时" ? "小时" : g.unit === "日" ? "天" : g.unit === "季" ? "季" : g.unit === "月" ? "月" : "年";
  const avatarOf = (props, name) => { if (name === ME) return props.meAvatar || ""; const c = (props.characters || []).find(x => x && x.name === name); return c && c.avatarImage ? (typeof resolveImg === "function" ? resolveImg(c.avatarImage) : c.avatarImage) : ""; };
  function Face({ src, name, size, ring }) {
    const s = size || 36;
    return h("span", { "data-wk": "simface", style: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: s, height: s, borderRadius: "50%", flexShrink: 0, overflow: "hidden", background: "#e6dccb", color: P.sub, fontFamily: SERIF, fontSize: s * .42, boxShadow: ring ? "0 0 0 2px " + P.paper + ", 0 0 0 3.5px " + ring : "0 0 0 1.5px " + P.paper } },
      src ? h("img", { src, alt: "", style: { width: "100%", height: "100%", objectFit: "cover", display: "block" } }) : S(name).slice(0, 1) || "？");
  }
  const sectionHead = (no, title, sub) => h("div", { "data-wk": "simsechead", style: { display: "flex", alignItems: "baseline", gap: 10, margin: "26px 0 10px" } },
    no ? h("span", { style: { fontFamily: SERIF, fontSize: fs(22), color: P.red, lineHeight: 1 } }, no) : null,
    h("div", null, h("div", { style: { fontFamily: SERIF, fontSize: fs(16), color: P.ink, fontWeight: 600, letterSpacing: ".04em" } }, title),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 3, lineHeight: 1.55 } }, sub) : null));
  const field = (value, onChange, ph, rows, wk, lined) => h("textarea", { "data-wk": wk || "simtext", value, onChange: e => onChange(e.target.value), placeholder: ph, rows: rows || 2,
    className: "w-full outline-none", style: { display: "block", fontFamily: SERIF, fontSize: fs(14), lineHeight: "1.9em", color: P.ink, background: lined ? "repeating-linear-gradient(180deg, transparent 0 calc(1.9em - 1px), rgba(176,138,74,.25) calc(1.9em - 1px) 1.9em) " + P.paper : P.paper, backgroundAttachment: "local", border: "1px solid " + P.line, borderRadius: 12, padding: "8px 12px", resize: "none", boxShadow: "inset 0 1px 3px rgba(60,45,25,.05)" } });
  const pill = (on, text, onClick, wk, key) => h("button", { key: key || text, "data-wk": wk, "data-on": on ? "1" : "0", onClick, className: "active:opacity-70",
    style: { fontFamily: F_BODY, fontSize: fs(12.5), padding: "6px 13px", borderRadius: 999, border: "1px solid " + (on ? P.ink : P.line), background: on ? P.ink : P.paper, color: on ? P.paper : P.sub } }, text);
  const mainBtn = (text, onClick, disabled, wk, part, busy) => h("button", { "data-wk": wk, "data-part": part || "", onClick, disabled, className: "w-full active:opacity-85 disabled:opacity-60",
    style: { position: "relative", overflow: "hidden", marginTop: 16, padding: "14px 0", borderRadius: 14, border: "none", background: "linear-gradient(180deg,#3a332b,#241f1a)", color: "#f5eddc", fontFamily: SERIF, fontSize: fs(15.5), letterSpacing: ".18em", boxShadow: "0 8px 18px -10px rgba(36,31,26,.7)" } },
    busy ? h("span", { "data-wk": "simbusybar", style: { position: "absolute", left: 0, bottom: 0, height: 2, width: "40%", background: P.gold, animation: "simslide 1.6s ease-in-out infinite" } }) : null, text);
  // 首字放大是浮动的：包一层 flow-root，段落短的时候下面的东西不会钻到大字旁边
  const paras = (text, drop) => h("div", { style: { display: "flow-root" } }, S(text).split(/\n+/).filter(Boolean).map((p, i) => h("p", { key: i, style: { fontFamily: SERIF, fontSize: fs(15), lineHeight: 1.95, color: P.ink, margin: "0 0 12px", textIndent: drop && i === 0 ? 0 : "2em", textAlign: "justify" } },
    drop && i === 0 ? [h("span", { key: "d", style: { float: "left", fontSize: "2.6em", lineHeight: .95, margin: "4px 6px 0 0", color: P.red } }, p.slice(0, 1)), p.slice(1)] : p)));
  const STYLE_TAG = h("style", { key: "simcss" }, "@keyframes simslide{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}@keyframes simpulse{0%,100%{opacity:.35}50%{opacity:1}}");
  const pageStyle = { background: P.bg + " " , backgroundImage: grainBg, color: P.ink };

  function NewGame({ chars, onStart, busy, props, preset }) {
    const pr = preset || {};
    const [ids, setIds] = useState(() => (pr.ids || []).filter(id => chars.some(c => c.id === id))), [world, setWorld] = useState(pr.world || ""), [unit, setUnit] = useState(pr.unit || "年"), [turns, setTurns] = useState(pr.maxTurns || 16), [wantUI, setWantUI] = useState(false), [withChat, setWithChat] = useState(!!pr.withChat), [maskId, setMaskId] = useState(pr.maskId || ""), [aff, setAff] = useState(() => Object.assign({}, pr.aff || {})), [loreIds, setLoreIds] = useState(() => (pr.loreIds || []).slice()), [useLegend, setUseLegend] = useState(!!pr.legend);
    const tog = id => setIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : l.concat([id]));
    const GENRES = ["恋爱", "同居日常", "合租室友", "青梅竹马", "校园", "职场", "娱乐圈", "小镇生活", "经营一家店", "修仙", "宫斗", "江湖", "民国", "末世求生", "西幻"];
    const UNIT_SUB = { 时: "一段就是一两个场面，写得最细", 日: "一天里的来回", 月: "适合一段很紧的日子", 季: "适合一两年里的起落", 年: "适合过完一生、看谁走到最后" };
    return h("div", { className: "flex-1 overflow-y-auto px-5 pb-16" },
      pr.legend ? h("button", { "data-wk": "simlegend", "data-on": useLegend ? "1" : "0", onClick: () => setUseLegend(v => !v), className: "w-full text-left active:opacity-80", style: { display: "block", marginTop: 14, padding: "12px 14px", borderRadius: 14, background: useLegend ? "#2f2923" : P.paper, color: useLegend ? "#f6ecd8" : P.ink, border: "1px solid " + (useLegend ? P.gold : P.line) } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5) } }, (useLegend ? "● " : "○ ") + "让上一局成为这个世界的传说"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), opacity: .75, marginTop: 4, lineHeight: 1.55 } }, "《" + pr.legend.title + "》" + (pr.legend.route ? "走到了「" + pr.legend.route + "」" : "") + "。打开的话，这一局里的人会听说过那时候的事；关掉就是全新的一局。")) : null,
      sectionHead("一", "谁在这个世界里", "挑一个或几个。他们照原来的人设落进去，身份跟着世界换，性子还是自己的。"),
      h("div", { "data-wk": "simwhogrid", style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(70px, 1fr))", gap: 10 } }, chars.map(c => { const on = ids.indexOf(c.id) >= 0;
        return h("button", { key: c.id, "data-wk": "simwho", "data-on": on ? "1" : "0", onClick: () => tog(c.id), className: "active:opacity-70", style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 4px 8px", borderRadius: 14, background: on ? "#efe3cd" : "transparent", border: "1px solid " + (on ? P.gold : "transparent") } },
          h(Face, { src: c.avatarImage ? (typeof resolveImg === "function" ? resolveImg(c.avatarImage) : c.avatarImage) : "", name: c.name, size: 46, ring: on ? P.red : null }),
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: on ? P.ink : P.sub, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, c.remark || c.name)); })),
      // 你在这个世界用哪张面具（她 2026-12-13）：不挑就照旧跟着第一个角色认的那张
      (props.masks || []).length ? h("div", { "data-wk": "simmask", style: { marginTop: 14 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 8 } }, "你是谁"),
        h("div", { className: "flex flex-wrap gap-2" },
          [{ id: "", name: "跟着第一个人认的面具" }].concat(props.masks).map(m => h("button", { key: m.id || "auto", "data-wk": "simmaskpick", "data-on": maskId === m.id ? "1" : "0", onClick: () => setMaskId(m.id), className: "active:opacity-70", style: { display: "flex", alignItems: "center", gap: 6, padding: m.id ? "3px 12px 3px 3px" : "6px 12px", borderRadius: 999, background: maskId === m.id ? "#efe3cd" : P.paper, border: "1px solid " + (maskId === m.id ? P.red : P.line), fontFamily: F_BODY, fontSize: fs(12), color: maskId === m.id ? P.ink : P.sub } },
            m.id ? h(Face, { src: m.avatar || "", name: m.name, size: 24 }) : null, m.name)))) : null,
      // 每个人开局对你的好感（群友 2026-12-14）：不动就照这个世界和人设自己来
      ids.length ? h("div", { "data-wk": "simstartaff", style: { marginTop: 14 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 6 } }, "开局的好感（不动就让这个世界自己定）"),
        ids.map(id => { const c = chars.find(x => x.id === id); if (!c) return null; const v = aff[id] == null ? 50 : aff[id];
          return h("div", { key: id, style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 6 } },
            h("span", { style: { width: 64, flexShrink: 0, fontFamily: F_BODY, fontSize: fs(12.5), color: P.ink, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" } }, c.remark || c.name),
            h("input", { "data-wk": "simaffslider", type: "range", min: 0, max: 100, step: 5, value: v, onChange: e => setAff(o => Object.assign({}, o, { [id]: Number(e.target.value) })), style: { flex: 1, accentColor: P.red } }),
            h("span", { style: { width: 64, flexShrink: 0, textAlign: "right", fontFamily: F_BODY, fontSize: fs(11.5), color: v === 50 ? P.fog : P.ink } }, v === 50 ? "自己定" : v + (v >= 80 ? " 很亲" : v >= 60 ? " 熟" : v <= 20 ? " 敌对" : v <= 40 ? " 疏远" : ""))); })) : null,
      sectionHead("二", "什么世界", "一句也行，几千字的设定也行。点下面的词先垫一个，再往后补。"),
      h("div", { className: "flex flex-wrap gap-2", style: { marginBottom: 10 } }, GENRES.map(x => pill(false, x, () => setWorld(w => S(w) ? w + "，" + x : x), "simgenre", x))),
      field(world, setWorld, "这个世界是什么样，你们在里面过什么日子", 5, "simworld", true),
      // 另外挂几条世界书（群友 2026-12-14「设定有点多的情况下」）：这一局开局和每一段都整条带上
      (props.lores || []).length ? h("div", { "data-wk": "simlores", style: { marginTop: 10 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 6 } }, "另外挂世界书" + (loreIds.length ? "（" + loreIds.length + "）" : "") + "：勾上的整条带进这一局"),
        h("div", { className: "flex flex-wrap gap-2", style: { maxHeight: 150, overflowY: "auto" } }, props.lores.map(e => { const on = loreIds.indexOf(e.id) >= 0;
          return h("button", { key: e.id, "data-wk": "simlore", "data-on": on ? "1" : "0", onClick: () => setLoreIds(l => on ? l.filter(x => x !== e.id) : l.concat([e.id]).slice(0, 12)), style: { padding: "4px 11px", borderRadius: 999, background: on ? P.ink : P.paper, color: on ? "#f5eddc" : P.sub, border: "1px solid " + (on ? P.ink : P.line), fontFamily: F_BODY, fontSize: fs(12) } }, e.title); }))) : null,
      sectionHead("三", "时间怎么走", "每过一段调用一次。先定一个，玩的时候每一段过之前都还能换长短。"),
      h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 8 } }, UNITS.map(u => { const on = unit === u.k;
        return h("button", { key: u.k, "data-wk": "simunit", "data-on": on ? "1" : "0", onClick: () => setUnit(u.k), className: "active:opacity-70", style: { padding: "12px 8px", borderRadius: 14, textAlign: "left", background: on ? P.ink : P.paper, border: "1px solid " + (on ? P.ink : P.line) } },
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: on ? "rgba(245,237,220,.65)" : P.fog } }, "每段"), h("div", { style: { fontFamily: SERIF, fontSize: fs(17), color: on ? "#f5eddc" : P.ink, marginTop: 1 } }, u.zh),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: on ? "rgba(245,237,220,.7)" : P.fog, marginTop: 4, lineHeight: 1.45 } }, UNIT_SUB[u.k])); })),
      h("div", { "data-wk": "simturns", style: { marginTop: 16, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
        h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub } }, "一共走"),
          h("span", { style: { fontFamily: SERIF, fontSize: fs(24), color: P.red } }, turns, h("span", { style: { fontSize: fs(13), color: P.sub, marginLeft: 4 } }, "段"))),
        h("input", { type: "range", min: 4, max: 60, step: 1, value: turns, onChange: e => setTurns(clampTurns(e.target.value)), style: { width: "100%", accentColor: P.red, marginTop: 6 } }),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, lineHeight: 1.55 } }, "开局一次、每段一次、收尾一次，大约 " + (turns + 2) + " 次调用。中途有人没了、大局定了，会提前收尾。")),
      // 专属界面不强制（她 2026-12-13「不是强制要新写界面的吧」）：默认不写，用内置那套；打开才在开局后多写一页，进了一局也能随时点「生成界面」
      h("button", { "data-wk": "simwantui", "data-on": wantUI ? "1" : "0", onClick: () => setWantUI(v => !v), className: "w-full text-left active:opacity-80", style: { display: "flex", alignItems: "center", gap: 12, marginTop: 16, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + (wantUI ? P.gold : P.line) } },
        h("span", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink } }, "让模型照这个世界写一套专属界面"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 3, lineHeight: 1.55 } }, "开局后多花一次调用、多等一会儿；不开就用内置的界面，进了一局以后想要也能再点「生成界面」。")),
        h("span", { style: { width: 42, height: 24, borderRadius: 999, background: wantUI ? P.red : "rgba(43,38,32,.18)", position: "relative", flexShrink: 0, transition: "background .2s" } }, h("span", { style: { position: "absolute", top: 3, left: wantUI ? 21 : 3, width: 18, height: 18, borderRadius: 999, background: "#fff", transition: "left .2s" } }))),
      h("button", { "data-wk": "simwithchat", "data-on": withChat ? "1" : "0", onClick: () => setWithChat(v => !v), className: "w-full text-left active:opacity-80", style: { display: "flex", alignItems: "center", gap: 12, marginTop: 10, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + (withChat ? P.gold : P.line) } },
        h("span", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink } }, "带上最近的聊天"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 3, lineHeight: 1.55 } }, "每个人和你最近十几句聊天一起带进去，只用来认你们这两天的气氛和口吻，聊过的事不会搬进这个世界。不开就只带人设和记忆。")),
        h("span", { style: { width: 42, height: 24, borderRadius: 999, background: withChat ? P.red : "rgba(43,38,32,.18)", position: "relative", flexShrink: 0, transition: "background .2s" } }, h("span", { style: { position: "absolute", top: 3, left: withChat ? 21 : 3, width: 18, height: 18, borderRadius: 999, background: "#fff", transition: "left .2s" } }))),
      mainBtn(busy ? "在铺开这个世界" : "开 局", () => { if (!ids.length) return window.toast && toast("先挑谁在里面"); if (!S(world)) return window.toast && toast("先写这是什么世界"); onStart({ ids, world: S(world), unit, maxTurns: clampTurns(turns), wantUI, withChat, maskId, aff, loreIds, legend: pr.legend && useLegend ? pr.legend : null }); }, !!busy, "simgo", "open", busy),
      busy ? h("div", { style: { marginTop: 8, textAlign: "center", fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog } }, "身份、数值、每个人的心事、三十来张事件牌一起备，要一两分钟") : null);
  }

  // 关系图：所有人排一圈（她在最上面），节点是头像；暖色线是好、冷色虚线是坏，粗细是深浅
  function RelGraph({ g, props, userName }) {
    const names = [ME].concat((g.people || []).map(p => p.name)), W = 330, H = 330, cx = W / 2, cy = H / 2 + 4, R = 118;
    const pos = {}; names.forEach((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / names.length; pos[n] = [cx + R * Math.cos(a), cy + R * Math.sin(a)]; });
    const col = v => v >= 6 ? "#b5476b" : v >= 2 ? "#c98a5b" : v > -2 ? "#b4ab9d" : v > -6 ? "#6f82a8" : "#3c568f";
    const rels = (g.rels || []).filter(r => pos[r.a] && pos[r.b]);
    const nm = n => n === ME ? userName || "我" : n;
    return h("div", { "data-wk": "simrel" },
      h("div", { style: { position: "relative", width: "100%", maxWidth: 380, margin: "4px auto 0", aspectRatio: "1 / 1" } },
        h("svg", { viewBox: "0 0 " + W + " " + H, style: { position: "absolute", inset: 0, width: "100%", height: "100%" } },
          h("circle", { cx, cy, r: R, fill: "none", stroke: P.line, strokeDasharray: "2 5" }),
          rels.map((r, i) => h("line", { key: i, x1: pos[r.a][0], y1: pos[r.a][1], x2: pos[r.b][0], y2: pos[r.b][1], stroke: col(r.v), strokeWidth: 1.2 + Math.abs(r.v) / 2.6, strokeLinecap: "round", strokeOpacity: .85, strokeDasharray: r.v < 0 ? "6 5" : "none" }))),
        names.map(n => h("div", { key: n, style: { position: "absolute", left: (pos[n][0] / W * 100) + "%", top: (pos[n][1] / H * 100) + "%", transform: "translate(-50%,-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 3 } },
          h(Face, { src: avatarOf(props, n), name: nm(n), size: n === ME ? 46 : 40, ring: n === ME ? P.red : P.gold }),
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.ink, background: "rgba(251,247,238,.9)", padding: "0 5px", borderRadius: 6, whiteSpace: "nowrap" } }, nm(n))))),
      h("div", { style: { display: "flex", justifyContent: "center", gap: 14, margin: "6px 0 14px", fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog } },
        [["#b5476b", "很好"], ["#c98a5b", "不错"], ["#b4ab9d", "平平"], ["#6f82a8", "有隙"], ["#3c568f", "敌对"]].map(([c, z]) => h("span", { key: z }, h("span", { style: { color: c } }, "━ "), z))),
      rels.slice().sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).map((r, i) => h("div", { key: i, "data-wk": "simrelrow", style: { display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px solid " + P.line } },
        h("div", { style: { display: "flex" } }, h(Face, { src: avatarOf(props, r.a), name: nm(r.a), size: 26 }), h("span", { style: { marginLeft: -8 } }, h(Face, { src: avatarOf(props, r.b), name: nm(r.b), size: 26 }))),
        h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.ink } }, nm(r.a) + " · " + nm(r.b)), r.note ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 1 } }, r.note) : null),
        h("span", { style: { fontFamily: SERIF, fontSize: fs(16), color: col(r.v), minWidth: 30, textAlign: "right" } }, (r.v > 0 ? "+" : "") + r.v))));
  }

  // ── 一局里：游戏主界面（她 2026-12-13 贴的「韩剧式剧情互动」那几张：「不是照抄，但我想要这种的，界面有按钮互动」）──
  //   顶上一条状态栏，中间一块场景（可以画成图），左边一列按钮，右边一张这一段的安排便签，底下「今日事件」点开就是那场带选项的对话。
  //   按钮打开的都是这一页里的一张纸：行事簿、地图、人物、日记、小报、关系
  const pct = v => Math.round((clamp(Number(v) || 0, -10, 10) + 10) * 5);
  const relWithMe = (g, name) => (g.rels || []).find(r => (r.a === ME && r.b === name) || (r.b === ME && r.a === name));
  const portraitOf = (props, name) => { const c = (props.characters || []).find(x => x && x.name === name); const src = c && (c.refPhoto || c.avatarImage); return src ? (typeof resolveImg === "function" ? resolveImg(src) : src) : avatarOf(props, name); };
  // 画好的场景按地点存（g.bgs），立绘按人存（g.portraits）；没画的地点退回「画这一幕」那张，没画立绘的退回角色卡的参考照
  const MEPIC = "__me";
  // 双语角色（她 2026-12-13 截图「翻译键没接上」）：台词是「原文 | 中译」，跟聊天里同一个劈法，原文照常显示，译文点「译」才出
  const biOf = t => { const r = typeof splitBilingual === "function" ? splitBilingual(S(t), false) : null; return r && r.zh ? { text: S(r.text), zh: S(r.zh) } : { text: S(t), zh: "" }; };
  const bgOf = (g, place) => (g.bgs || {})[S(place)] || g.sceneImg || "";
  function Portrait({ g, props, name, style }) {
    const k = (g.portraits || {})[name] || null, url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k) : null, src = url || (!k && name !== MEPIC ? portraitOf(props, name) : "");
    // 画出来的是抠好的透明底：整个人放进去、脚下对齐，不裁、不加圆角
    return src ? h("img", { src, alt: "", style: url ? Object.assign({}, style, { objectFit: "contain", objectPosition: "center bottom", borderRadius: 0, background: "transparent", maskImage: "none", WebkitMaskImage: "none" }) : style }) : null;
  }
  // 地图那一页的图：区域色块、路、地点；你在哪（红圈）、谁在哪（名字头一个字）、哪儿好像有事（问号），相邻能走的地方描深
  const TINT = { 山地: "#d9d0c2", 平原: "#dde2cd", 森林: "#cfdac8", 水泽: "#cdd8dc", 荒漠: "#e4d9c2", 城郭: "#ddd3d6", 雪原: "#e6eaee", 海岸: "#d3dde0", 草原: "#dbe3c9", 雨林: "#c7d6c4", 峡谷: "#ddd0c4", 火山: "#dccbc4" };
  function SimMap({ g, built, sel, onSel, here, steps, done }) {
    if (!built) return h("div", { style: { padding: 20, textAlign: "center", fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "这张地图还没铺开");
    const adj = (window.TrpgMap.mapAdjacent(built.edges, here) || []), at = {};
    (g.people || []).forEach(p => { const n = S(p.at); if (n) (at[n] = at[n] || []).push(p.name); });
    const spotAt = {}; (g.spots || []).forEach(x => { if (!x.met) spotAt[x.place] = 1; });
    const hasSpot = nm => Object.keys(spotAt).some(k => k === nm || nm.indexOf(k) >= 0 || k.indexOf(nm) >= 0);
    return h("div", { "data-wk": "simmapsvg", style: { borderRadius: 16, overflow: "hidden", border: "1px solid " + P.line, background: "#f4ede2" } },
      h("svg", { viewBox: "0 0 " + built.W + " " + built.H, style: { width: "100%", display: "block" } },
        built.regions.map(r => h("path", { key: "b" + r.name, d: r.blob, fill: TINT[r.terrain] || "#e6dccb", stroke: "rgba(120,100,80,.35)", strokeWidth: 1, opacity: .85 })),
        built.regions.map(r => h("text", { key: "t" + r.name, x: r.cx, y: r.cy - 22, textAnchor: "middle", fontSize: 11, fill: "rgba(90,75,60,.6)", fontFamily: SERIF }, r.name)),
        built.roads.map((rd, i) => { const near = (rd.a === here && adj.indexOf(rd.b) >= 0) || (rd.b === here && adj.indexOf(rd.a) >= 0);
          return h("path", { key: "r" + i, d: rd.d, fill: "none", stroke: near && !done && steps ? P.red : "rgba(110,90,70,.55)", strokeWidth: near ? 1.6 : 1.1, strokeDasharray: "5 4", strokeLinecap: "round" }); }),
        built.nodes.map(nd => { const me = nd.name === here, can = !done && steps > 0 && adj.indexOf(nd.name) >= 0, ppl = at[nd.name] || [], on = sel === nd.name;
          return h("g", { key: nd.name, "data-wk": "simmapnode", "data-on": on ? "1" : "0", onClick: () => onSel(nd.name), style: { cursor: "pointer" } },
            h("circle", { cx: nd.x, cy: nd.y, r: 16, fill: "transparent" }),
            me ? h("circle", { cx: nd.x, cy: nd.y, r: 10, fill: "none", stroke: P.red, strokeWidth: 1.4 }, h("animate", { attributeName: "r", values: "8;13;8", dur: "1.8s", repeatCount: "indefinite" }), h("animate", { attributeName: "opacity", values: ".9;.15;.9", dur: "1.8s", repeatCount: "indefinite" })) : null,
            h("circle", { cx: nd.x, cy: nd.y, r: me ? 6 : 5, fill: me ? P.red : on ? P.ink : can ? "#fff" : "#f7f1e6", stroke: can || on ? P.ink : "rgba(90,75,60,.55)", strokeWidth: can ? 1.6 : 1.1 }),
            h("text", { x: nd.x, y: nd.y + 17, textAnchor: "middle", fontSize: 10.5, fill: P.ink, fontFamily: F_BODY, style: { paintOrder: "stroke", stroke: "#f4ede2", strokeWidth: 3 } }, nd.name),
            hasSpot(nd.name) && !done ? h("text", { x: nd.x + 8, y: nd.y - 6, fontSize: 11, fontWeight: 700, fill: "#a4442e" }, "?") : null,
            ppl.slice(0, 3).map((nm, i) => h("g", { key: nm }, h("circle", { cx: nd.x - 9 + i * 9, cy: nd.y - 13, r: 6, fill: "#7f6f9d", stroke: "#fff", strokeWidth: 1 }), h("text", { x: nd.x - 9 + i * 9, y: nd.y - 10.5, textAnchor: "middle", fontSize: 7, fill: "#fff", fontFamily: F_BODY }, nm.slice(0, 1))))); })),
      h("div", { style: { display: "flex", justifyContent: "space-between", padding: "6px 10px", fontFamily: F_BODY, fontSize: fs(11), color: P.sub, background: "rgba(255,255,255,.55)" } },
        h("span", null, "你在 " + (here || "—")), h("span", null, done ? "" : "这一段还能走 " + steps + " 步")));
  }
  // 这一段过完的总账（她 2026-12-13「4」）：过之前那份对过之后那份，变了的都摆出来
  function recapOf(a, b) {
    const n = b.turn || 0, out = { n, gist: S(((b.segs || [])[(b.segs || []).length - 1] || {}).gist), rows: [] }, add = (k, t, tone) => out.rows.push({ k, t, tone: tone || 0 });
    (b.stats || []).forEach(st => { const o = (a.stats || []).find(x => x.k === st.k); const d = st.v - (o ? o.v : st.v); if (d) add("数值", st.name + " " + (o ? o.v : st.v) + " → " + st.v + "（" + (d > 0 ? "+" : "") + d + "）", d > 0 ? 1 : -1); });
    (b.people || []).forEach(p => { const v0 = pct((relWithMe(a, p.name) || {}).v), v1 = pct((relWithMe(b, p.name) || {}).v); if (v0 !== v1) add("好感", p.name + " " + v0 + "% → " + v1 + "%", v1 > v0 ? 1 : -1); });
    if (moneyOf(b) && moneyOf(a) && b.money.v !== a.money.v) add("钱", b.money.name + " " + a.money.v + " → " + b.money.v, b.money.v > a.money.v ? 1 : -1);
    if (b.level && a.level && ((b.level.i || 0) !== (a.level.i || 0) || b.level.xp !== a.level.xp)) add(b.level.name, (b.level.i !== a.level.i ? "升到了「" + b.level.stages[b.level.i] + "」" : b.level.stages[b.level.i || 0]) + "（" + (b.level.xp || 0) + "/" + LV_NEED + "）", 1);
    const nm0 = (a.items || []).map(x => x.name), nm1 = (b.items || []).map(x => x.name);
    nm1.filter(x => nm0.indexOf(x) < 0).forEach(x => add("得到", x, 1)); nm0.filter(x => nm1.indexOf(x) < 0).forEach(x => add("失去", x, -1));
    (b.quests || []).forEach(q => { const o = (a.quests || []).find(y => y.id === q.id); if (o && o.status === "taken" && (q.status === "done" || q.status === "fail")) add("委托", q.title + (q.status === "done" ? " 办成了" : " 没办成") + (q.note ? "：" + q.note : ""), q.status === "done" ? 1 : -1); });
    (b.factions || []).forEach(f => { const o = (a.factions || []).find(y => y.name === f.name); if (o && o.v !== f.v) add("阵营", f.name + " " + o.v + " → " + f.v, f.v > o.v ? 1 : -1); });
    if (b.collect) b.collect.items.forEach((it, i) => { const o = a.collect && a.collect.items[i]; if (it.got && !(o && o.got)) add("收集", "找到了「" + it.name + "」", 1); });
    if (b.crisis && !b.crisis.done && !(a.crisis && !a.crisis.done && a.crisis.title === b.crisis.title)) add("危机", b.crisis.title + "（" + Math.max(1, b.crisis.due - n) + " 段内）", -1);
    if (a.crisis && !a.crisis.done && b.crisis && b.crisis.done) add("危机", a.crisis.title + "：" + (b.crisis.result || "过去了"), 1);
    const last = (b.segs || [])[(b.segs || []).length - 1] || {}; (last.caused || []).forEach(c => add("因为你", c, 0));
    return out;
  }
  // 「这一局怎么玩」（她 2026-12-13「3」）：照这一局开着的东西现编，开局第一次进来自动弹一次
  // 一局排成一篇能读的（她 2026-12-13「6」）：开局、每一段的正文和她在那一段做的选择、结局，按顺序接起来
  function storyText(g, userName) {
    const u = userName || "我", out = ["《" + (g.title || "模拟器") + "》", ""];
    if (S(g.world)) out.push("（" + S(g.world).slice(0, 120) + "）", "");
    if (S(g.intro)) out.push(S(g.intro), "");
    (g.segs || []).forEach(sg => {
      out.push("—— " + whenLabel(g, sg.n) + " ——", "");
      if (S(sg.story)) out.push(S(sg.story), "");
      const picks = (g.choiceHist || []).filter(c => c.n === sg.n);
      if (picks.length) out.push(picks.map(c => "（" + (c.who ? "对" + c.who + "，" : "") + u + "选了：" + S(c.text) + (c.ok === false ? "，没成" : "") + "）").join("\n"), "");
    });
    const e = g.end;
    if (e) {
      out.push("—— 终 ——", "");
      if (e.route && e.route.name) out.push("结局 · " + e.route.name, "");
      if (S(e.epilogue)) out.push(S(e.epilogue), "");
      (e.endings || []).forEach(x => { if (S(x.name) && S(x.end)) out.push(S(x.name) + "：" + S(x.end)); });
      if (S(e.me)) out.push(u + "：" + S(e.me));
      if ((e.chronicle || []).length) out.push("", "年表", ...(e.chronicle || []).map(c => "· " + S(c.when) + "  " + S(c.line)));
    }
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function helpLines(g) {
    const L = [["每一段", "先在「行事」里排这一段要做的事：自己做什么、找谁、送东西或托人、往世界里丢一件事，还能抽事件牌。排好了点底下的大按钮过这一段。过完会有两三场对话，点「今日事件」看，看完做选择，选什么当场算。"],
      ["地图", "「地图」上红圈是你在哪。每一段能走 " + AP + " 步，走到相邻的地方算一步；带问号的地方藏着事，走到才碰上，没走到就错过。"]];
    if (sysOn(g, "level") && g.level) L.push([g.level.name, "从「" + g.level.stages[0] + "」爬到「" + g.level.stages[g.level.stages.length - 1] + "」，一共 " + g.level.stages.length + " 级。每段照你做的事长进，有的选项也会加，攒满 " + LV_NEED + " 升一级。"]);
    if (sysOn(g, "schedule")) L.push(["日程", "每段排 " + SLOTS + " 格，每格挑一件日常的事，效果写在旁边，过这一段时照排的算。"]);
    if (sysOn(g, "quests")) L.push(["委托", "有人托你办事，点「接下」这一段去办（一段最多两张），下一段写成没成，成了报酬当场到账。"]);
    if (sysOn(g, "dates")) L.push(["约会", "一段约一个人，挑在哪、做什么；下一段第一场就是这次约会。"]);
    if (sysOn(g, "factions") && (g.factions || []).length) L.push(["阵营", g.factions.map(f => f.name).join("、") + " 各有一个对你的声望。选择会让这边升那边降，很看重你的会找你办大事，视你为敌的会使绊子。"]);
    if (sysOn(g, "collect") && g.collect) L.push([g.collect.name, "一共 " + g.collect.items.length + " 样，收集册里写着去哪可能碰到，集齐了会有事发生。"]);
    if (moneyOf(g)) L.push([g.money.name, "你现在有 " + g.money.v + "。有的选项要花钱或给钱；「商店」每段换一批货，买来的能卖回一半；兑换所拿东西换东西；人物详情里能送礼物。"]);
    if ((g.routes || []).length) L.push(["结局", "一共 " + g.routes.length + " 种，「更多」里的「结局」写着每种要满足什么、离哪个最近。"]);
    if ((g.secrets || []).length) L.push(["暗处", "有背着你发生的事，条件到了才看得见。"]);
    L.push(["读档", "每过一段都会存一个档，选错了可以回到那一段重选。"]);
    return L;
  }
  function SceneImg({ k }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k || null) : null;
    return url ? h("img", { src: url, alt: "", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }) : null;
  }
  const ICONS = {
    plan: "M5 4h14v16H5z M8 8h8 M8 12h8 M8 16h5",
    map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14",
    who: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 11a2.5 2.5 0 1 0 0-5 M18 14c1.8.6 3 2.2 3 4.5",
    diary: "M6 3h11a2 2 0 0 1 2 2v16H8a2 2 0 0 1-2-2z M6 19a2 2 0 0 1 2-2h11 M10 7h5",
    news: "M4 5h13v14H6a2 2 0 0 1-2-2z M17 9h3v8a2 2 0 0 1-2 2 M7 9h7 M7 13h7 M7 16h4",
    bag: "M5 8h14l-1 12H6z M9 8V6a3 3 0 0 1 6 0v2",
    week: "M4 5h16v15H4z M4 9h16 M8 3v4 M16 3v4 M8 13h3 M13 13h3 M8 17h3",
    faction: "M5 21V4 M5 4h11l-2 4 2 4H5",
    collect: "M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z",
    level: "M4 20h4v-5H4z M10 20h4V10h-4z M16 20h4V4h-4z",
    quest: "M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3 M12 3v2",
    date: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z",
    endnow: "M5 4v16 M5 4h12l-2 4 2 4H5",
    edit: "M4 20h4L19 9l-4-4L4 16z M13 7l4 4",
    more: "M5 12h.01 M12 12h.01 M19 12h.01",
    recap: "M4 19V5 M4 19h16 M8 15l3-4 3 2 4-6",
    help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2-2.3 3.5 M12 17h.01",
    shop: "M4 9l1.5-5h13L20 9 M4 9h16v11H4z M4 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3 M10 20v-5h4v5",
    secret: "M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z M4 4l16 16",
    saves: "M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4 M12 8v4l3 2",
    route: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z",
    rel: "M7 7a2.5 2.5 0 1 0 0 .1z M17 7a2.5 2.5 0 1 0 0 .1z M12 18a2.5 2.5 0 1 0 0 .1z M8.5 9l2.5 6.5 M15.5 9L13 15.5 M9.5 7h5"
  };
  const icon = (d, c) => h("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: c || "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d }));

  // ── 模型自己写的界面（她 2026-12-13「我是想要写了 prompt 让模型生成这种界面」）──
  //   开局以后让模型照这个世界写一整页界面（HTML＋CSS＋一点脚本），存在这一局里；往后每段只把新数据递进去，界面自己重画，不另调用。
  //   界面关在一个隔离的小窗里（sandbox，只开脚本，不同源）：碰不到存档、钥匙、别的页面，只能用下面这几个动作跟模拟器传话，
  //   真正存档、调模型的还是这边的代码。画不出来、报错、按钮没接上——自动退回内置界面，右上角也永远能换回去
  const UI_ACTIONS = "choose(选项序号 0/1/2, 第几场 0 起，不传就是还没选的第一场)、plan(字段对象：self 自己做什么／give 送东西托人／stir 往世界丢一件事，传哪个改哪个)、meet(人名, 想说的话)、place(地名)、draw()、go()、open(页名：scene 对话／plan 行事簿／diary 日记／news 小报／rel 关系图／who 人物／map 地图／route 结局分支／saves 读档／bag 背包／secret 暗处／end 结局)、finish()、seen(暗处第几条)、drawWho(人名) 画这个人的立绘、drawMe() 画她自己的立绘、drawPlace(地名) 画这个地方的场景图、saveImg('who'/'me'/'place', 人名或地名) 把画好的图存进相册、useItem(东西名) 把用上这件东西排进这一段、remember() 收尾以后把这一局记进他们的记忆、buy(东西名) 从商店买、sell(东西名) 把身上带价钱的东西卖回一半、trade(第几条，从 0 数) 兑换、gift(东西名, 人名) 把身上的东西送给这个人、walk(地名) 在地图上走到相邻的地方（走到藏着事的地方会自动打开那场对话）、takeQuest(第几张，从 0 数) 接下或放下一张委托、date(人名, 地名, 想做什么) 约这个人（人名传空就是取消）、week(第几格从 0 数, 事情名) 排这一段的日程（事情名传空就是空出这格）、say(她自己写的一句话, 第几场) 不用选项、她自己回一句（每场选项下面放一个输入框）、segUnit(时/日/月/季/年) 改这一段多长";
  function uiInstruction(g, ctx) {
    const u = ctx.userName || "她";
    return "给一个手机上的文字模拟游戏写一整页界面。这一局的世界是：" + g.world + "（这一局叫「" + (g.title || "") + "」，" + u + "在里面是" + S(g.me && g.me.role) + "，同在这个世界的有 " + (g.people || []).map(p => p.name + (p.role ? "（" + p.role + "）" : "")).join("、") + "）。\n\n"
      + "【风格】照这个世界来定：配色、字体感、装饰、布局都要一眼看出是这个世界的游戏界面，像一款精心做过美术的手游主界面。用纯 CSS 画装饰（渐变、边框、阴影、纹理、形状），不引用任何外部图片、字体、脚本或网址。\n"
      + "【尺寸】竖屏手机，屏幕宽度不定（常见 360～430px），所有宽度用百分比、flex 或 grid 自适应，不写死像素宽度，整页铺满（html、body 高 100%、宽 100%），整页铺满全屏，四周留出安全区：顶部至少 env(safe-area-inset-top)+12px，底部至少 env(safe-area-inset-bottom)+12px（会换成这台手机真实的数）；关闭按钮、弹层顶上的标题也要照这个让开状态栏。页面本身可以上下滚，整页不横向滚；一排横着摆、可能超出屏幕宽的东西（人物卡、事件牌这类），那一排自己要能左右滑（overflow-x:auto），或者换成多行。字号不小于 12px。文字不截成省略号（不用 text-overflow:ellipsis、line-clamp）：放不下的就换行，或者点一下展开看全，" + u + "的身份介绍、人物的 goal／fear／status 这些都要能看全。\n"
      + "【数据】页面加载时 window.SIM 已经在了。你必须定义一个全局函数 render(data)，每次数据变了都会被调用一次，界面要完全照 data 重画（第一次也是它画的）。data 的样子：\n"
      + "{ title, world, unit(年/季/月), now(现在走到哪，比如「第三月」「开局」「终」，顶上显示进度就用它), next(下一段是第几，行事簿标题用它), turn(已经过了几段), maxTurns, done(收尾了), atEnd(该收尾了), busy(正在写：\"turn\"/\"end\"/\"\"), error,\n"
      + "  me:{name, role, desc, avatar}, stats:[{name, v, max, end(归零就结束), delta(上一段变了多少)}],\n"
      + "  people:[{name, role, goal, fear, status, tags:[印象词], affection(0-100 好感), avatar, portrait}],\n"
      + "  map:{w, h, regions:[{name, terrain, x, y, path(SVG 路径)}], nodes:[{name, region, kind, x, y}], roads:[{a, b, path}], here(她在哪), near:[相邻能走的地名], steps(这一段还能走几步), hints:[好像藏着事的地名]} 或 null；people 里每个人还有 at(在哪),\n"
      + "  systems:[这一局开着的玩法], level:{name, stages, i, now(现在这一级), xp, need(升一级要多少), up(刚升到的那一级，没有是空)} 或 null, quests:[{title, from, desc, reward(报酬，一句), status(open 贴着／taken 她接了／done 办成／fail 砸了), note}] 或 null, date:{name, place, idea} 或 null(她这一段约的人), dateIdeas:[{name, idea}] 或 null,\n"
      + "  schedule:{acts:[{name, desc, effect(做一格的效果)}], week:[这一段每一格排的事，空字符串是空着]} 或 null, factions:[{name, desc, v(-10 到 10 的声望), last(上一段变了多少)}] 或 null, collect:{name, reward, done, items:[{name(没找到是空), hint, got, new(刚找到)}]} 或 null,\n"
      + "  money:{name, v} 或 null(她的钱), shop:[{name, price, desc, kind(gift 送人／tool 道具／special 门路), for(最会喜欢它的人), canBuy}], trades:[{give:[要交的东西], get(换来的「名字：说明」), ok(凑齐了), done(换过了)}],\n"
      + "  places:[地名], agenda:[这一段的安排], plan:{self, give, stir, meet:[{name,text}], events:[抽到的事件名]}, deckLeft(事件牌还剩几张),\n"
      + "  scene:{place, who(对话的角色), lines:[{who,text}], choices:[选项文字], chosen(选了第几个，没选是 null), reply:[{who,text}]} 或 null,\n"
      + "  scenes:[跟 scene 一样的几场，另加 effect(选完的后果，一句)](这一段的两三场对话，scene 是其中还没选的第一场),\n"
      + "  scenes 里每场还有 choiceInfo:[{odds(成功率，0 是稳的), need(要的东西), locked(身上没有，不能选)}] 和 roll／ok(掷骰结果)；play 是这一场的玩法：timed 限时（secs 秒内不选就自动 choose(def)，做一条倒计时）、guess 猜对方心里在想什么（选完后 right 是猜中的那个，显示猜没猜中），空就是普通的一场；\n"
      + "  items:[{name, desc}](她身上的东西), crisis:{title, desc, fail, left(还剩几段)} 或 null,\n"
      + "  secrets:[{n, open, title, who, place, lines} 或 {n, open:false, hint, need}](背着她发生的事；没解锁的只有提示，内容看不到),\n"
      + "  routes:[{name, hint, desc(收尾后才有), met, total, done, conds:[{text, ok, now}]}](这一局的几种结局和达成进度), reached(走到的结局名，收尾后才有),\n"
      + "  threads:[{text, from, done}](她的选择埋下的伏笔), pending:[下一段一定会发生的事], caused:[上一段因为她的选择才发生的事],\n"
      + "  last:{gist, diary, story, news:[{t,b}], results:[{act,res}], happen:[{who,did}]} 或 null,\n"
      + "  history:[{n(第几段), gist, diary, news:[{t,b}]}](从早到晚), rels:[{a, b, v(-10 到 10), note}](a/b 是名字，" + u + "写成 me 的名字),\n"
      + "  ideas:{self:[句子], meet:[{name,text}], give:[句子], stir:[句子]}(给" + u + "现成挑的几样), drawn:[{t, desc}](这一段已经抽到的事件牌),\n"
      + "  end:{epilogue, me, endings:[{name,end}], chronicle:[{when,line}]} 或 null }\n"
      + "lines、reply 里每句可能带 zh（外语台词的中文翻译）：有 zh 的那句旁边放一个小小的「译」，点了在下面显示翻译，默认不显示。avatar、portrait 是图片地址，可能是空字符串（空的话画一个带名字头一个字的圆）。画好的图：drawnPortraits 是已经画了立绘的人名（这些人的 portrait 就是透明底、抠好的立绘，可以直接叠在场景上），myPortrait 是她自己的立绘（空就是没画），bgs 是 {地名: 场景图地址}；canDraw 为真才有画图功能，drawing 不为空时表示正在画（\"w:人名\"／\"me\"／\"p:地名\"），那颗按钮显示成在画、禁用。remembered 是已经记进记忆了，canRemember 为真才有这个功能。\n"
      + "【按钮】界面上要有按钮让" + u + "玩，改动只通过 SIM 上的这几个函数：" + UI_ACTIONS + "。\n"
      // 她 2026-12-13：「这个界面为啥不会被模型写的美化渲染到」——点开的几页原来是 open() 弹出内置页；现在都要在它自己这一页里做
      + "【这几块都要在你这一页里做出来，用你同一套风格】（做成能切换的面板、抽屉或弹层，点了在页面里打开，不要跳走）：\n"
      + "· 对话：scenes 一场接一场，每场的 lines 一句一句点着往下看（像视觉小说，名字牌＋对话框），看完出 choices 做成按钮调 choose(选项序号, 第几场)；chosen 不为 null 时显示选了哪个、reply 和 effect，再接下一场。\n"
      + "· 伏笔：threads 里没了结的显眼地挂着（了结的划掉），pending 写成「下一段会发生」，caused 写成「因为你之前的选择」。\n"
      + "· 行事簿：自己／送东西托人／往世界丢一件事三个输入框（改完调 plan，值从 data.plan 回填），每个人一个「找 TA」（调 meet），ideas 里的现成几样做成可点的小签（点了把那句填进去调 plan 或 meet），地点（places，点了调 place；data.plan.self 里有「去某地」的那个地点画成选中的样子），找 TA（data.plan.meet 里有这个人的就画成已约的样子，按钮字换成「已约」，再点取消），抽事件牌按钮（draw）和已抽到的 drawn（标题和完整说明都看得清），以及过这一段的大按钮（go）。\n"
      + "· 日记：history 每段一页（gist、diary），加上几项数值和它们的 delta。\n"
      + "· 小报：history 里每段的 news，最新的在上面。\n"
      + "· 人物：每个人点开看详情（portrait 大图、role、affection、tags、goal、fear、status）。\n"
      + "· 关系：rels 列出来（谁和谁、v 的好坏、note），能画成图更好。\n"
      + "· 背包：items 一格一格摆出来。危机：crisis 不为 null 时在主界面显眼处挂着倒计时。选项：odds 大于 0 的标成功率、locked 的置灰写需要什么；选完 roll 不为空时把掷出的点数和成没成显示出来。\n"
      + "· 暗处：secrets 里解锁了的能点开一句句看，没解锁的显示成上了锁的卡（hint 和 need）。她点开一段解锁了的就调 seen(第几条，从 0 数) 记成看过了。\n"
      + "· 结局分支：routes 每条一张卡，hint、进度条和每个条件满没满（ok）；离得最近的那条标出来。\n"
      + "· 结局：done 且 end 不为空时显示 epilogue、每个人的 endings、me 的结局和 chronicle 年表。\n"
      + "· 读档：放一个按钮调 open('saves')（这一块用模拟器自己的页面，不用你做）。\n"
      + "· 画图（canDraw 为真时）：人物详情里有「画立绘／重画」（drawWho）和画好以后的「存图」（saveImg('who', 名字)）；她自己那块有「画我的立绘」（drawMe）；地图上每个地方有「画这里」（drawPlace）和画好以后的「存图」；对话场面的背景用 bgs 里这场地点的图，立绘用说话那个人画好的 portrait，她说话时有 myPortrait 就把她也放上去。\n"
      + "· 境界（level 不为空时）：主界面显眼处写着 now 和 xp/need 的进度条，点开看整条阶梯，up 不为空时显示刚升上去。委托板（quests 不为空时）：一张张委托卡，open 的能点「接下」、taken 的能点「放下」（takeQuest），一段最多接两张；done、fail 的写结果和 note。约会（dateIdeas 不为空时）：挑一个人、一个地方（places 或 map 里的地名）、想做什么（dateIdeas 里那人的那条可以点着填），点「约」调 date；date 不为空就显示约好了，能取消（date 传空人名）。\n"
      + "· 日程（schedule 不为空时）：一段 " + SLOTS + " 格，每格从 acts 里挑一件，调 week(第几格, 事情名)，写清每件事的效果。阵营（factions 不为空时）：每股势力一条声望条（-10 到 10，正负两边颜色不同）和 desc、last 的变化。收集（collect 不为空时）：一格一格的收集册，没找到的显示问号和 hint，new 的标「新」，done 时显示 reward。\n"
      + "· 地图（map 不为空时）：用 map 里的坐标和路径在 viewBox 0 0 w h 的 SVG 里画出区域、路和地点，标出她在哪（here）、谁在哪（people 的 at）、hints 那几处加一个问号；点 near 里的地方、steps 大于 0 时调 walk(地名) 走过去，不相邻的标成走不到。\n"
      + "· 钱和商店（money 不为空时）：主界面显眼处写着 money.name 和数目；做一个商店面板，shop 每样写名字、价钱、说明，canBuy 为真才能点「买」（buy）；兑换所列 trades（give 交出去的、get 换来的，ok 为真才能点「换」调 trade，done 是换过了）；背包里 sell 大于 0 的东西有「卖」（sell，写能卖多少）；人物详情里有「送礼物」，从背包里挑一样调 gift(东西名, 人名)，for 是这个人的东西标出来「他会喜欢」；选项的 choiceInfo.money 不为 0 时标出花多少、得多少。\n"
      + "· 背包里每样东西有「用上」（useItem）。结局页有「记进他们的记忆」（remember，remembered 为真就显示已经记了）。\n"
      + "open() 只在你实在做不出某一块时当退路用。atEnd 时显示收尾按钮调 finish。busy 不为空时过这一段、收尾的按钮变成等待的样子并禁用。error 不为空时在显眼处显示出来。\n"
      + "【主界面要摆出来的】" + u + "的头像身份、几项数值（带条和 delta）、现在第几段、人物和好感、这一段的安排或" + u + "排了的事、今日事件（scene 的第一句或 last.gist）。\n"
      + "【界面自己的状态】看到第几句、开着哪个面板、选中了哪个人这类只属于界面的状态，全部存在 window.SIM.ui 这个对象里：脚本一开头写 window.SIM.ui = window.SIM.ui || { 每一项的初始值 }（嵌套的对象、列表也在这里给好初始值，用的时候不会读到 undefined），之后它一直在、不会被清空，render(data) 每次都从 SIM.ui 读回来接着画；不要在 render 里把它们重置成初始值，也不要用 render 里的局部变量记——每次数据一变 render 就会重新跑一遍，记在局部变量里的进度会回到开头。点「下一句」这类按钮时，在按钮的点击处理里改 SIM.ui 里的进度，再调 render(SIM.data) 重画；render 自己里面不要再调 render。\n"
      + "【写法】所有文字用 textContent 或自己转义后再放进页面，别直接拼 innerHTML 里的数据。脚本只写原生 JS，不要模块、不要框架。整页控制在三万五千字符以内。\n"
      + "【交出来】只交一整份 HTML（从 <!doctype html> 到 </html>），前后不要任何说明，不要用代码块包起来。";
  }
  // 递进小窗的那份数据：只给界面要用的。图递 Blob 过去（小窗那边自己开成地址）：
  //   原来换成 data: 地址，每点一下就把几张图的整串 base64 再抄一遍递过去，手机上点了要卡好一会儿（她 2026-12-13「点了很卡点不动」）
  const _picCache = {};
  async function asDataUrl(src) {
    if (!src) return "";
    if (_picCache[src]) return _picCache[src];
    try { const b = await (await fetch(src)).blob(); return (_picCache[src] = b); } catch (e) { return ""; }
  }
  // 这一局里画好的图（存在 idb 的键），按键记住，不每次重读
  async function keyUrl(k) {
    if (!k) return ""; if (_picCache[k]) return _picCache[k];
    if (typeof idbImgGet !== "function") return "";
    try { const b = await idbImgGet(k); return b ? (_picCache[k] = b) : ""; } catch (e) { return ""; }
  }
  async function uiData(g, props, plan, busy, err, userName, drawing) {
    const bgs = {}; for (const pl of Object.keys(g.bgs || {})) { const u = await keyUrl(g.bgs[pl]); if (u) bgs[pl] = u; }
    const last = (g.segs || [])[(g.segs || []).length - 1] || null, scl = scenesOf(g), sc = scl[curIdx(g)] || null;
    const pics = {}; for (const p of (g.people || [])) { const pu = await keyUrl((g.portraits || {})[p.name]); pics[p.name] = { a: await asDataUrl(avatarOf(props, p.name)), p: pu || await asDataUrl(portraitOf(props, p.name)) }; }
    const chosen = sc && sc.chosen != null ? (sc.choices || [])[sc.chosen] : null;
    return { now: g.end ? "终" : (g.turn || 0) ? "第" + cnNum(g.turn) + unitZh(g) : "开局", next: "第" + cnNum(Math.min(g.maxTurns, (g.turn || 0) + 1)) + unitZh(g), canDraw: !!props.drawScene, drawing: drawing || "", bgs, myPortrait: await keyUrl((g.portraits || {})[MEPIC]), drawnPortraits: Object.keys(g.portraits || {}).filter(n => n !== MEPIC), remembered: !!g.remembered, canRemember: !!props.remember,
      title: g.title || "", world: g.world || "", unit: unitZh(g), turn: g.turn || 0, maxTurns: g.maxTurns, done: !!g.end, atEnd: !g.end && ((g.turn || 0) >= g.maxTurns || !!g.over || !!deadBy(g.stats)), busy: busy || "", error: err || "",
      me: { name: userName || "我", role: S(g.me && g.me.role), desc: S(g.me && g.me.desc), avatar: await asDataUrl(props.meAvatar) },
      stats: (g.stats || []).map(s => { const dd = last && (last.delta || []).find(x => x.k === s.k); return { name: s.name, v: s.v, max: s.max, end: !!s.end, delta: dd ? dd.d : 0 }; }),
      people: (g.people || []).map(p => ({ at: p.at || "", name: p.name, role: p.role, goal: p.goal, fear: p.fear, status: p.status, tags: p.tags || [], affection: pct((relWithMe(g, p.name) || {}).v), avatar: pics[p.name].a, portrait: pics[p.name].p })),
      map: (() => { const K = window.TrpgMap; let b = null; try { b = K ? K.mapBuild(g.id, regionsOf(g), 360, 460, 5, 4) : null; } catch (e) {} if (!b) return null;
        return { w: b.W, h: b.H, regions: b.regions.map(r => ({ name: r.name, terrain: r.terrain, x: r.cx, y: r.cy, path: r.blob })), nodes: b.nodes.map(n => ({ name: n.name, region: n.region, kind: n.kind, x: n.x, y: n.y })), roads: b.roads.map(r => ({ a: r.a, b: r.b, path: r.d })), here: g.at || "", near: K.mapAdjacent(b.edges, g.at) || [], steps: stepsLeft(g), hints: (g.spots || []).filter(x => !x.met).map(x => x.place) }; })(),
      systems: Array.isArray(g.systems) ? g.systems : ["money"], level: sysOn(g, "level") && g.level ? { name: g.level.name, stages: g.level.stages, i: g.level.i || 0, now: g.level.stages[g.level.i || 0], xp: g.level.xp || 0, need: LV_NEED, up: g.lvUp || "" } : null,
      quests: sysOn(g, "quests") ? (g.quests || []).map(q => ({ title: q.title, from: q.from, desc: q.desc, reward: rewardZh(g, q.reward), status: q.status, note: q.note || "" })) : null,
      schedule: sysOn(g, "schedule") ? { acts: (g.schedule || []).map(a => ({ name: a.name, desc: a.desc, effect: actZh(g, a) })), week: Array.from({ length: SLOTS }, (_, i) => (g.week || [])[i] || "") } : null,
      factions: sysOn(g, "factions") ? (g.factions || []).map(f => ({ name: f.name, desc: f.desc, v: f.v, last: f.last || 0 })) : null,
      collect: sysOn(g, "collect") && g.collect ? { name: g.collect.name, reward: g.collect.reward, done: colDone(g.collect), items: g.collect.items.map(it => ({ name: it.got ? it.name : "", hint: it.hint, got: !!it.got, new: !!it.new })) } : null,
      date: sysOn(g, "dates") ? (g.date || null) : null, dateIdeas: sysOn(g, "dates") ? (g.dateIdeas || []) : null,
      money: moneyOf(g) ? { name: g.money.name, v: g.money.v } : null, shop: (g.shop || []).map(x => Object.assign({ canBuy: !!moneyOf(g) && (Number(g.money.v) || 0) >= x.price }, x)), trades: (g.trades || []).map(t => ({ give: t.give, get: t.get, done: !!t.done, ok: tradeOk0(g, t) })),
      places: g.places || [], agenda: g.agenda || [], plan: { self: plan.self || "", give: plan.give || "", stir: plan.stir || "", meet: plan.meet || [], events: (plan.events || []).map(i => (g.deck[i] || {}).t).filter(Boolean) },
      deckLeft: Math.max(0, (g.deck || []).length - (g.used || []).length - (plan.events || []).length),
      scene: sc ? { place: S(sc.place), who: S(sc.who), lines: (sc.lines || []).map(l => Object.assign({ who: S(l.who) }, biOf(l.text))), choices: (sc.choices || []).map(c => S(c.text)), chosen: sc.chosen != null ? sc.chosen : null, reply: chosen ? (chosen.reply || []).map(l => Object.assign({ who: S(l.who) }, biOf(l.text))) : [] } : null,
      scenes: scl.map(y => { const ch = y.chosen != null ? (y.choices || [])[y.chosen] : null; return { place: S(y.place), who: S(y.who), play: S(y.play), secs: clamp(Number(y.secs) || 8, 4, 15), def: Number(y.def) || 0, right: y.chosen != null ? Number(y.right) || 0 : null, lines: (y.lines || []).map(l => Object.assign({ who: S(l.who) }, biOf(l.text))), choices: (y.choices || []).map(c => S(c.text)), choiceInfo: (y.choices || []).map(c => ({ odds: Number(c.odds) || 0, need: S(c.need), money: Number(c.money) || 0, locked: !!(S(c.need) && !hasItem(g, c.need)) || !canPay(g, Number(c.money) || 0) })), chosen: y.chosen != null ? y.chosen : null, roll: y.roll || null, ok: y.ok !== false, reply: ch ? ((y.ok === false ? ch.failReply : ch.reply) || []).map(l => Object.assign({ who: S(l.who) }, biOf(l.text))) : [], effect: ch ? [S(ch.plant) && "记下了：" + S(ch.plant), S(ch.trigger) && "下一段会发生：" + S(ch.trigger)].filter(Boolean).join(" · ") : "" }; }),
      threads: (g.threads || []).map(t => ({ text: t.text, from: t.from, done: !!t.done })),
      items: (g.items || []).map(it => ({ name: it.name, desc: it.desc || "", kind: it.kind || "", for: it.for || "", sell: sellPrice(it) })),
      crisis: g.crisis && !g.crisis.done ? { title: g.crisis.title, desc: g.crisis.desc, fail: g.crisis.fail, left: Math.max(1, g.crisis.due - (g.turn || 0)) } : null,
      secrets: (g.secrets || []).map(x => { const op = !!x.seen || secretOpen(g, x); return op ? { n: x.n, open: true, title: x.title, who: x.who || [], place: x.place, lines: (x.lines || []).map(l => Object.assign({ who: S(l.who) }, biOf(l.text))) } : { n: x.n, open: false, hint: x.hint || "", need: gateZh(g, x) }; }),
      routes: (g.routes || []).map(rt => { const pr = routeProgress(g, rt); return { name: rt.name, hint: rt.hint, desc: g.end ? rt.desc : "", met: pr.met, total: pr.total, done: pr.done, conds: pr.conds.map(c => ({ text: c.zh, ok: c.ok, now: c.now == null ? null : c.now })) }; }), reached: g.end && g.end.route ? g.end.route.name : "", pending: (g.pending || []).map(t => t.text), caused: last ? last.caused || [] : [],
      last: last ? { gist: last.gist, diary: last.diary || "", story: last.story, news: last.news || [], results: last.results || [], happen: last.happen || [] } : null,
      history: (g.segs || []).map(x => ({ n: x.n, gist: x.gist || "", diary: x.diary || "", news: x.news || [] })),
      rels: (g.rels || []).map(r => ({ a: r.a === ME ? userName || "我" : r.a, b: r.b === ME ? userName || "我" : r.b, v: r.v, note: r.note || "" })),
      ideas: g.ideas || { self: [], meet: [], give: [], stir: [] },
      drawn: (plan.events || []).map(i => g.deck[i]).filter(Boolean).map(e => ({ t: e.t, desc: e.desc })),
      end: g.end ? { epilogue: g.end.epilogue || "", me: g.end.me || "", endings: g.end.endings || [], chronicle: g.end.chronicle || [] } : null };
  }
  // render 里又调 render（先搭架子再调一次自己填内容、或者写成了无限套）：里面那次不立刻进去，等外面这次画完再补跑，最多连补三次，不会爆栈也不会漏画
  // 正在输入时不重画、也不让它自己的 resize 重画：键盘一弹视口就变，整页重画会把正在点的输入框拆掉，键盘跟着收回去（她 2026-12-13「约见男主那个框键盘跳不出来」）
  const BRIDGE = "<script>(function(){var P=function(t,a){parent.postMessage({__sim:1,type:t,args:a||[]},'*')};var ok=false;var CSS=document.createElement('style');CSS.textContent='html,body{max-width:100%!important;overflow-x:hidden!important}*,*::before,*::after{box-sizing:border-box}img,svg,canvas,video{max-width:100%}';(document.head||document.documentElement).appendChild(CSS);var fixWide=function(){try{var vw=document.documentElement.clientWidth;if(document.documentElement.scrollWidth<=vw+2&&document.body.scrollWidth<=vw+2)return;var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];var r=e.getBoundingClientRect();if(r.right<=vw+2&&r.width<=vw+2)continue;var p=e.parentElement,inRow=false;while(p&&p!==document.body){var o=getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll'){inRow=true;break}p=p.parentElement}if(inRow)continue;e.style.maxWidth='100%';e.style.minWidth='0';if(r.width>vw+2){e.style.width='auto'}e.style.overflowWrap='anywhere'}}catch(x){}};var fixTall=function(){try{var vh=window.innerHeight;var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];var cs=getComputedStyle(e);if(cs.webkitLineClamp&&cs.webkitLineClamp!=='none'){e.style.webkitLineClamp='unset';if(cs.display==='-webkit-box')e.style.display='block';e.style.overflow='visible'}if(e.scrollHeight<=e.clientHeight+2)continue;var oy=cs.overflowY;if(oy!=='hidden'&&oy!=='clip'&&!(oy==='auto'&&e.style.overflowX==='auto'))continue;if(e.getBoundingClientRect().height>vh*0.85)continue;e.style.height='auto';e.style.maxHeight='none';if(oy==='hidden'||oy==='clip')e.style.overflowY='visible'}}catch(x){}};var fixRows=function(){try{var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];if(e.children.length<2||e.scrollWidth<=e.clientWidth+4)continue;var cs=getComputedStyle(e);if(cs.overflowX==='auto'||cs.overflowX==='scroll')continue;if(cs.display.indexOf('flex')<0&&cs.display.indexOf('grid')<0&&cs.whiteSpace!=='nowrap')continue;e.style.overflowX='auto';e.style.webkitOverflowScrolling='touch';e.style.maxWidth='100%'}}catch(x){}};"
    + "window.SIM={data:null};['choose','plan','meet','place','draw','go','open','finish','seen','drawWho','drawMe','drawPlace','saveImg','useItem','remember','buy','sell','trade','gift','walk','takeQuest','date','week','say','segUnit'].forEach(function(k){window.SIM[k]=function(){P('act',[k].concat([].slice.call(arguments)))}});"
    + "window.addEventListener('error',function(e){P('error',[String(e.message||e)])});window.addEventListener('unhandledrejection',function(e){P('error',[String(e.reason&&e.reason.message||e.reason||'')])});"
    + "var typing=function(){var a=document.activeElement;return !!a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable)};var held=null;window.addEventListener('resize',function(e){if(typing())e.stopImmediatePropagation()},true);document.addEventListener('focusout',function(){setTimeout(function(){if(held&&!typing()){var d=held;held=null;draw(d)}},0)});var fixT=0,later=function(){clearTimeout(fixT);fixT=setTimeout(function(){try{fixWide();fixRows();fixTall()}catch(x){}},60)};var guard=function(){var f=window.render;if(f.__sim)return;var depth=0,again=null;var w=function(){if(depth>0){again=arguments;return}depth++;var r,n=0;try{r=f.apply(this,arguments);var top=arguments;while(again&&n<3){var a=again[0]!=null?again:top;again=null;n++;r=f.apply(this,a)}}finally{again=null;depth--}later();return r};w.__sim=1;window.render=w};var urls=[],old=[];var pics=function(o){if(o instanceof Blob){var u=URL.createObjectURL(o);urls.push(u);return u}if(Array.isArray(o))return o.map(pics);if(o&&typeof o==='object'){var r={};for(var k in o)r[k]=pics(o[k]);return r}return o};window.addEventListener('message',function(e){var d=e.data;if(!d||!d.__simData)return;old=old.concat(urls);urls=[];d={__simData:1,data:pics(d.data)};window.SIM.data=d.data;if(typing()){held=d;return}draw(d)});var draw=function(d){try{if(typeof window.render!=='function')throw new Error('没有 render(data)');if(!window.SIM.ui||typeof window.SIM.ui!=='object')window.SIM.ui={};guard();window.render(d.data);try{var bc=getComputedStyle(document.body).backgroundColor,hc=getComputedStyle(document.documentElement).backgroundColor,ok2=function(c){return c&&c!=='transparent'&&c!=='rgba(0, 0, 0, 0)'};P('bg',[ok2(bc)?bc:ok2(hc)?hc:''])}catch(x){}setTimeout(function(){var o=old;old=[];o.forEach(function(u){try{URL.revokeObjectURL(u)}catch(x){}})},3000);if(!ok){ok=true;P('rendered')}}catch(x){P('error',[String(x&&x.message||x)])}};"
    + "P('ready')})();<\/script>";
  function pickHtml(raw) {
    let t = String(raw || "");
    const fence = t.match(/```(?:html)?\s*([\s\S]*?)```/i); if (fence && /<html|<body|<div/i.test(fence[1])) t = fence[1];
    const a = t.search(/<!doctype html|<html/i); if (a > 0) t = t.slice(a);
    const b = t.toLowerCase().lastIndexOf("</html>"); if (b > 0) t = t.slice(0, b + 7);
    return /<(html|body|div)/i.test(t) ? t : "";
  }
  function withBridge(html) {
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + BRIDGE) : BRIDGE + html;
  }
  // 小窗里读不到手机的安全区（env() 在里面是 0）：照外面量出来的像素，把页面里写的 env(safe-area-inset-*) 换成实数再放进去。
  //   整页还是铺满全屏，只是它让开状态栏的那段边距真的有了（她 2026-12-13：先挪小窗让开，页面就不是全屏了）
  function safeInsets() {
    try { const d = document.createElement("div"); d.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.appendChild(d); const cs = getComputedStyle(d), o = { top: cs.paddingTop, right: cs.paddingRight, bottom: cs.paddingBottom, left: cs.paddingLeft }; d.remove(); return o; } catch (e) { return { top: "0px", right: "0px", bottom: "0px", left: "0px" }; }
  }
  function withSafe(html) { const o = safeInsets(); return String(html).replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,[^)]*)?\)/g, (m, k) => o[k] || "0px"); }
  function GenView({ g, props, plan, busy, err, userName, onAct, onFail, drawing, onBg }) {
    const onBgRef = React.useRef(onBg); onBgRef.current = onBg;
    const ref = React.useRef(null), okRef = React.useRef(false), readyRef = React.useRef(false);
    // 监听只挂一次，动作一律走最新那一份（不然拿到的是第一次画时的 busy、plan）
    const actRef = React.useRef(onAct), failRef = React.useRef(onFail); actRef.current = onAct; failRef.current = onFail;
    const cur = React.useRef(null); cur.current = { g, plan, busy, err, drawing };
    const shownIdx = React.useRef(null); const seenErr = React.useRef([]);
    const push = async () => { const f = ref.current; if (!f || !f.contentWindow || !readyRef.current) return; const c = cur.current; shownIdx.current = curIdx(c.g); try { f.contentWindow.postMessage({ __simData: 1, data: await uiData(c.g, props, c.plan, c.busy, c.err, userName, c.drawing) }, "*"); } catch (e) {} };
    useEffect(() => {
      const on = e => {
        const f = ref.current; if (!f || e.source !== f.contentWindow) return;
        const d = e.data || {}; if (!d.__sim) return;
        if (d.type === "ready") { readyRef.current = true; push(); }
        else if (d.type === "rendered") okRef.current = true;
        else if (d.type === "bg") { const c = String((d.args || [])[0] || ""); if (/^(rgb|#)/.test(c) && onBgRef.current) onBgRef.current(c); }
        else if (d.type === "error") { const m = String((d.args || [])[0] || "界面出错了"); if (!okRef.current) failRef.current(m); else if (seenErr.current.indexOf(m) < 0) { seenErr.current.push(m); window.toast && toast("这套界面这里出错了：" + m.slice(0, 60) + "（点右下「⋯」能用内置的）"); } }
        else if (d.type === "act") actRef.current(String((d.args || [])[0] || ""), (d.args || []).slice(1), shownIdx.current);
      };
      window.addEventListener("message", on);
      const tm = setTimeout(() => { if (!okRef.current) failRef.current("界面十几秒没画出来"); }, 15000);
      return () => { window.removeEventListener("message", on); clearTimeout(tm); };
    }, [g.ui]);
    useEffect(() => { push(); }, [g, plan, busy, err, drawing]);
    return h("iframe", { ref, "data-wk": "simgenui", title: g.title || "模拟器", sandbox: "allow-scripts", srcDoc: withSafe(withBridge(g.ui || "")), style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", background: "transparent" } });
  }

  // 这一段的几场对话（老存档只有一场 scene）；「当前那场」＝还没选的第一场，都选完了就是最后一场
  const scenesOf = g => Array.isArray(g.scenes) && g.scenes.length ? g.scenes : g.scene ? [g.scene] : [];
  const curIdx = g => { const l = scenesOf(g); const i = l.findIndex(x => x && x.chosen == null); return i >= 0 ? i : Math.max(0, l.length - 1); };
  const meName = (n, g) => n === "me" || n === "她" ? ME : n;
  // 选一个选项（对话页和模型写的界面共用）：后果当场生效——好感、数值、牵动的关系；埋下的记成伏笔，点出的下一段一定发生；选了什么都记下给下一段
  // 自己说的那一句：接到这场的选项后面当它选了，不算数值，下一段照这句写后果（对方怎么接、好感怎么变由那一段的 rels 算）
  function applyCustom(g, si, text) {
    const t = S(text).slice(0, 300); if (!t) return "";
    const list = scenesOf(g), idx = si == null ? curIdx(g) : si, sc = list[idx]; if (!sc || sc.chosen != null) return "";
    const lead = S(sc.who), n = (g.turn || 0) || 1;
    patchOne(g.id, x => { const sl = scenesOf(x).map((y, i) => i === idx ? Object.assign({}, y, { choices: (y.choices || []).concat([{ text: t, custom: true, reply: [{ who: "旁白", text: "（" + (lead || "对方") + "怎么接这句，下一段写）" }], d: 0 }]), chosen: (y.choices || []).length, ok: true }) : y);
      return { scenes: sl, scene: null, choiceHist: (x.choiceHist || []).concat([{ n, who: lead, text: t, ok: null, custom: true }]).slice(-60),
        chosenLog: (x.chosenLog || []).concat([{ who: lead, text: t, custom: true, reply: "", plant: "", trigger: "" }]) }; });
    return "记下了，下一段接着写";
  }
  function applyChoice(g, k, si) {
    const list = scenesOf(g), idx = si == null ? curIdx(g) : si, sc = list[idx] || {}, c = (sc.choices || [])[k], lead = S(sc.who);
    if (!c || sc.chosen != null) return "";
    if (S(c.need) && !hasItem(g, c.need)) return "";
    if (!canPay(g, Number(c.money) || 0)) return "";
    // 掷骰子：odds 是成功率，掷 1-100，≤ odds 就成；不成走 failReply／failD／failPlant
    const odds = Number(c.odds) || 0, roll = odds > 0 ? 1 + Math.floor(Math.random() * 100) : 0, ok = !odds || roll <= odds;
    const plant = S(ok ? c.plant : c.failPlant), trig = ok ? S(c.trigger) : "", n = (g.turn || 0) || 1;
    const gain = ok ? (Array.isArray(c.gain) ? c.gain : []).map(parseItem).filter(Boolean) : [], lose = ok ? (Array.isArray(c.lose) ? c.lose : []).map(S).filter(Boolean) : [];
    const dd = ok ? Number(c.d) || 0 : Number(c.failD) || 0;
    const relD = (lead ? [{ a: ME, b: lead, d: dd }] : []).concat((Array.isArray(c.rels) ? c.rels : []).map(r => ({ a: meName(S(r.a)), b: meName(S(r.b)), d: Number(r.d) || 0 })));
    const statD = ok && Array.isArray(c.stats) ? c.stats : [];
    patchOne(g.id, x => { const sl = scenesOf(x).map((y, i) => i === idx ? Object.assign({}, y, { chosen: k, roll: roll || null, ok }) : y);
      const lx = ok && sysOn(x, "level") ? addXp(x.level, c.xp) : { lv: x.level, up: "" };
      return { factions: ok && sysOn(x, "factions") && Array.isArray(c.factions) ? applyFactions(x.factions, c.factions) : x.factions, collect: ok && sysOn(x, "collect") && Array.isArray(c.found) ? findCollect(x.collect, c.found) : x.collect, level: lx.lv, lvUp: lx.up || x.lvUp || "", money: ok ? addMoney(x.money, c.money) : x.money, scenes: sl, scene: null, rels: applyRels(x.rels, relD), stats: applyStats(x.stats, statD), items: applyItems(x.items, gain, lose, n),
        threads: (x.threads || []).concat(plant ? [{ text: plant, from: n, done: false }] : []), pending: (x.pending || []).concat(trig ? [{ text: trig, from: n }] : []),
        choiceHist: (x.choiceHist || []).concat([{ n, who: lead, text: S(c.text), ok: odds ? ok : null }]).slice(-60),
        chosenLog: (x.chosenLog || []).concat([{ who: lead, text: S(c.text) + (odds ? (ok ? "（掷成了）" : "（没成）") : ""), reply: ((ok ? c.reply : c.failReply) || []).map(r => S(r.text)).join(" ").slice(0, 160), plant, trigger: trig }]) }; });
    // 选完弹一行看得见的后果
    const bits = (g.stats || []).map(st => { const d = statD.find(x => x && (x.k === st.k || x.k === st.name)); return d && Number(d.d) ? st.name + " " + (d.d > 0 ? "+" : "") + d.d : ""; }).filter(Boolean)
      .concat(lead && dd ? [lead + " " + (dd > 0 ? "+" : "") + dd] : []).concat(plant ? ["记下了：" + plant] : []).concat(trig ? ["下一段会发生：" + trig] : [])
      .concat(gain.map(it => "得到：" + it.name)).concat(lose.map(nm => "失去：" + nm)).concat(ok && Number(c.money) && moneyOf(g) ? [g.money.name + " " + (c.money > 0 ? "+" : "") + Math.round(c.money)] : []).concat(ok && Number(c.xp) > 0 && sysOn(g, "level") && g.level ? [g.level.name + " +" + Math.round(c.xp)] : []).concat(ok && sysOn(g, "factions") && Array.isArray(c.factions) ? c.factions.filter(y => y && S(y.name) && Number(y.d)).map(y => S(y.name) + " " + (y.d > 0 ? "+" : "") + Math.round(y.d)) : []).concat(ok && sysOn(g, "collect") && g.collect && Array.isArray(c.found) ? c.found.map(S).filter(n => n && g.collect.items.some(it => !it.got && (it.name === n || it.name.indexOf(n) >= 0 || n.indexOf(it.name) >= 0))).map(n => "找到：" + n) : []);
    if (odds) bits.unshift("掷出 " + roll + " / 要 ≤ " + odds + "：" + (ok ? "成了" : "没成"));
    return bits.join(" · ") || "记下了";
  }
  // 那场对话：立绘、名字牌、点一下往下走；走完给三个选项，选了以后对方接几句，好感当场加减（不调用）
  function SceneView({ g, props, userName, onClose, si, onNext, onJump, fresh }) {
    const all = scenesOf(g), sc = all[si] || {}, lines = Array.isArray(sc.lines) ? sc.lines : [], choices = Array.isArray(sc.choices) ? sc.choices : [];
    const chosen = sc.chosen != null ? choices[sc.chosen] : null;
    const [i, setI] = useState(sc.chosen != null && !fresh ? lines.length : 0), [ri, setRi] = useState(sc.chosen != null && !fresh ? 99 : 0);
    const reply = chosen ? ((sc.ok === false ? chosen.failReply : chosen.reply) || []) : [];
    // 到了选的时候，最后那句留在框里（问的是什么得看得见）
    const cur = i < lines.length ? lines[i] : chosen ? reply[Math.min(ri, reply.length - 1)] : lines[lines.length - 1] || null;
    const who = S(cur && cur.who), narr = !who || who === "旁白";
    const lead = S(sc.who);
    const [own, setOwn] = useState("");
    const [fx, setFx] = useState(""), [showZh, setShowZh] = useState(false), bi = biOf(cur && cur.text);
    const play = S(sc.play), secs = clamp(Number(sc.secs) || 8, 4, 15), right = clamp(Number(sc.right) || 0, 0, Math.max(0, choices.length - 1));
    const pick = (k, late) => { const r = applyChoice(g, k, si); if (r) { setRi(0); setFx((late ? "时间到了 · " : "") + (play === "guess" ? (k === right ? "猜中了 · " : "没猜中 · ") : "") + r); } };
    const next = () => { if (i < lines.length) setI(i + 1); else if (chosen && ri < reply.length - 1) setRi(ri + 1); };
    const atChoices = i >= lines.length && !chosen;
    // 限时那一场：到了选项就开始走，走完算选了 def 那个（锁着的跳过）
    const [left, setLeft] = useState(null);
    useEffect(() => {
      if (!atChoices || play !== "timed") return;
      const t0 = Date.now(); setLeft(secs);
      const iv = setInterval(() => { const l = secs - (Date.now() - t0) / 1000;
        if (l > 0) return setLeft(l);
        clearInterval(iv); setLeft(0);
        const ok = k => k >= 0 && k < choices.length && !(S(choices[k].need) && !hasItem(g, choices[k].need));
        const d = clamp(Number(sc.def) || 0, 0, choices.length - 1), k = ok(d) ? d : choices.findIndex((c, q) => ok(q));
        if (k >= 0) pick(k, true); }, 100);
      return () => clearInterval(iv);
    }, [atChoices, play]);
    const ended = chosen && i >= lines.length && ri >= reply.length - 1;
    // 背景和立绘按整屏固定，对话框浮在底下（她 2026-12-13「这个图片会跟着气泡动」：原来立绘按对话框上面剩的空间算高，一句话长了立绘就缩、就挪）
    return h("div", { "data-wk": "simscene", style: { position: "absolute", inset: 0, zIndex: 30, background: "#1d1a17", overflow: "hidden" } },
      h("div", { style: { position: "absolute", inset: 0, overflow: "hidden" } },
        h(SceneImg, { k: bgOf(g, sc.place) }),
        !bgOf(g, sc.place) ? h("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(180deg,#e9d7cf,#c9b3a8 55%,#8e776c)" } }) : null,
        h("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.25), transparent 30%, transparent 55%, rgba(0,0,0,.55))" } }),
        h("div", { style: { position: "absolute", left: 14, right: 58, top: "calc(env(safe-area-inset-top) + 12px)", width: "fit-content", maxWidth: "calc(100% - 72px)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", padding: "5px 12px", borderRadius: 999, background: "rgba(255,255,255,.85)", fontFamily: F_BODY, fontSize: fs(12), color: P.ink } }, "第" + cnNum((g.turn || 0) || 1) + unitZh(g) + (all.length > 1 ? " · 第 " + (si + 1) + "/" + all.length + " 场" : "") + (S(sc.place) ? " · " + S(sc.place) : "")),
        h("button", { "data-wk": "simsceneclose", onClick: onClose, style: { position: "absolute", right: 14, top: "calc(env(safe-area-inset-top) + 10px)", width: 34, height: 34, borderRadius: 999, background: "rgba(255,255,255,.85)", color: P.ink, fontSize: fs(16) } }, "×"),
        // 立绘脚下贴着屏幕底、身子接到对话框后面去（她 2026-12-13「而且被截断了」：原来底边浮在对话框上面，人像被拦腰切了一刀）
        // 自己画了立绘的话，两个人一左一右站着，谁说话谁亮（她 2026-12-13）；说话的是这一局里别的人，右边就换成那个人
        (() => { const meK = (g.portraits || {})[MEPIC], other = (g.people || []).some(x => x.name === who) ? who : lead, meTalk = !!userName && who === userName;
          const base = { position: "absolute", bottom: 0, objectFit: "cover", objectPosition: "top", borderRadius: "18px 18px 0 0", maskImage: "linear-gradient(180deg,#000 75%,transparent)", WebkitMaskImage: "linear-gradient(180deg,#000 75%,transparent)", transition: "filter .3s, opacity .3s" };
          if (!meK) return other ? h(Portrait, { g, props, name: other, style: Object.assign({}, base, { left: "50%", transform: "translateX(-50%)", height: "62vh", maxWidth: "86%", filter: narr ? "brightness(.8)" : "none" }) }) : null;
          return h(React.Fragment, null,
            other ? h(Portrait, { g, props, name: other, style: Object.assign({}, base, { right: "0", height: "56vh", maxWidth: "58%", filter: meTalk || narr ? "brightness(.6)" : "none" }) }) : null,
            h(Portrait, { g, props, name: MEPIC, style: Object.assign({}, base, { left: "0", height: "56vh", maxWidth: "58%", filter: meTalk ? "none" : "brightness(.6)", zIndex: meTalk ? 1 : 0 }) })); })()),
      h("div", { "data-wk": "simscenebox", style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "16px 14px calc(env(safe-area-inset-bottom) + 16px)", maxHeight: "70%", overflowY: "auto" } },
        cur ? h("div", { "data-wk": "simsceneline", onClick: next, style: { position: "relative", padding: narr ? "14px 16px" : "22px 16px 14px", borderRadius: 18, background: "rgba(255,252,248,.96)", boxShadow: "0 10px 30px -12px rgba(0,0,0,.5)", minHeight: 84 } },
          !narr ? h("span", { style: { position: "absolute", left: 14, top: -13, padding: "3px 12px", borderRadius: 999, background: who === userName ? P.red : "#7f6f9d", color: "#fff", fontFamily: F_BODY, fontSize: fs(12.5) } }, who) : null,
          h("div", { style: { fontFamily: SERIF, fontSize: fs(15), lineHeight: 1.75, color: narr ? P.sub : P.ink, fontStyle: narr ? "italic" : "normal" } }, bi.text),
          bi.zh && showZh ? h("div", { "data-wk": "simscenezh", style: { marginTop: 6, paddingTop: 6, borderTop: "1px dashed " + P.line, fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1.6, color: P.sub } }, bi.zh) : null,
          bi.zh ? h("button", { "data-wk": "simscenetr", "data-on": showZh ? "1" : "0", onClick: e => { e.stopPropagation(); setShowZh(v => !v); }, style: { position: "absolute", right: 34, bottom: 6, padding: "1px 8px", borderRadius: 999, border: "1px solid " + P.line, background: showZh ? P.ink : "transparent", color: showZh ? "#fff" : P.sub, fontFamily: F_BODY, fontSize: fs(11) } }, "译") : null,
          !atChoices && !ended ? h("span", { style: { position: "absolute", right: 14, bottom: 8, color: P.fog, fontSize: fs(11), animation: "simpulse 1.2s infinite" } }, "▼") : null) : null,
        atChoices ? h("div", { "data-wk": "simchoices", "data-part": play, style: { display: "flex", flexDirection: "column", gap: 8, marginTop: 10 } },
          play === "timed" && left != null ? h("div", { "data-wk": "simtimer", style: { height: 6, borderRadius: 3, background: "rgba(255,255,255,.35)", overflow: "hidden" } }, h("div", { style: { width: Math.max(0, left / secs * 100) + "%", height: "100%", background: left < 3 ? P.red : "#f6ecd8", transition: "width .1s linear" } })) : null,
          play === "guess" ? h("div", { "data-wk": "simguess", style: { alignSelf: "flex-start", padding: "3px 12px", borderRadius: 999, background: "rgba(47,41,35,.8)", color: "#f6ecd8", fontFamily: F_BODY, fontSize: fs(12) } }, "猜猜" + (lead || "对方") + "这会儿在想什么") : null,
          choices.map((c, k) => { const poor = !canPay(g, Number(c.money) || 0), locked = (S(c.need) && !hasItem(g, c.need)) || poor, odds = Number(c.odds) || 0;
          return h("button", { key: k, "data-wk": "simchoice", "data-part": locked ? "locked" : odds ? "risk" : "", onClick: () => { if (!locked) pick(k); }, className: "active:opacity-80",
          style: { display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: "12px 14px", borderRadius: 14, background: locked ? "rgba(230,224,216,.75)" : k === 0 ? "#fbe3e6" : "rgba(255,252,248,.95)", border: "1px solid rgba(255,255,255,.7)", boxShadow: "0 4px 14px -8px rgba(0,0,0,.4)", opacity: locked ? .7 : 1 } },
          h("span", { style: { fontFamily: SERIF, fontSize: fs(13), color: P.red, width: 16 } }, "ABC"[k] || ""),
          h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(14), color: P.ink, lineHeight: 1.5 } }, S(c.text),
            locked ? h("span", { style: { display: "block", fontSize: fs(11), color: P.fog, marginTop: 2 } }, poor ? "要花 " + (-Math.round(c.money)) + " " + g.money.name + "（不够）" : "需要：" + S(c.need) + "（身上没有）") : (Number(c.money) && moneyOf(g) ? h("span", { style: { display: "block", fontSize: fs(11), color: P.fog, marginTop: 2 } }, (c.money < 0 ? "花 " : "得 ") + Math.abs(Math.round(c.money)) + " " + g.money.name) : null),
            !locked && S(c.need) ? h("span", { style: { display: "block", fontSize: fs(11), color: P.green, marginTop: 2 } }, "用上：" + S(c.need)) : null),
          odds ? h("span", { style: { flexShrink: 0, padding: "2px 8px", borderRadius: 999, background: "rgba(43,38,32,.08)", fontFamily: F_BODY, fontSize: fs(11), color: P.sub } }, "成功率 " + odds + "%") : null); }),
          // 自己说（群友 2026-12-14「选项可以留个自定义」）：不另调用，当场只记下你是这么回的；后果和好感下一段写
          play !== "timed" ? h("div", { "data-wk": "simcustom", style: { display: "flex", gap: 8, alignItems: "flex-end", marginTop: 2 } },
            h("textarea", { "data-wk": "simtext", value: own, onChange: e => setOwn(e.target.value), rows: 1, placeholder: "或者自己说……", style: { flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(255,255,255,.7)", background: "rgba(255,252,248,.95)", fontFamily: F_BODY, fontSize: fs(14), color: P.ink, resize: "none" } }),
            h("button", { "data-wk": "simcustomgo", disabled: !S(own), onClick: () => { const r = applyCustom(g, si, own); if (r) { setRi(0); setFx(r); setOwn(""); } }, style: { flexShrink: 0, padding: "10px 14px", borderRadius: 14, background: S(own) ? P.ink : "rgba(43,38,32,.25)", color: "#f5eddc", fontFamily: F_BODY, fontSize: fs(13) } }, "就这么说")) : null) : null,
        ended && (fx || chosen) ? h("div", { "data-wk": "simscenefx", style: { marginTop: 10, padding: "8px 12px", borderRadius: 12, background: "rgba(255,248,236,.92)", fontFamily: F_BODY, fontSize: fs(12.5), color: P.red, lineHeight: 1.55 } },
          fx || [sc.roll ? "掷出 " + sc.roll + " / 要 ≤ " + chosen.odds + "：" + (sc.ok ? "成了" : "没成") : "", sc.ok !== false && chosen.plant && "记下了：" + S(chosen.plant), sc.ok === false && chosen.failPlant && "记下了：" + S(chosen.failPlant), sc.ok !== false && chosen.trigger && "下一段会发生：" + S(chosen.trigger)].filter(Boolean).join(" · ") || "选过了") : null,
        ended ? h("div", { style: { display: "flex", alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap", gap: 8, marginTop: 10 } },
          h("span", { style: { flex: 1, minWidth: 120, fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.85)" } }, lead ? lead + " 的好感 " + pct((relWithMe(g, lead) || {}).v) + "%" + (Number(chosen.d) ? "（" + (chosen.d > 0 ? "+" : "") + chosen.d + "）" : "") : ""),
          si < all.length - 1 ? h("button", { "data-wk": "simscenenext", onClick: onNext, style: { padding: "8px 16px", borderRadius: 999, background: P.red, fontFamily: F_BODY, fontSize: fs(13), color: "#fff" } }, "下一场（" + (si + 2) + "/" + all.length + "）")
          : h(React.Fragment, null, all.length > 1 && onJump ? h("button", { "data-wk": "simscenefirst", onClick: () => onJump(0), style: { padding: "8px 16px", borderRadius: 999, background: "rgba(255,255,255,.92)", fontFamily: F_BODY, fontSize: fs(13), color: P.ink } }, "从第一场重看") : null,
            h("button", { "data-wk": "simsceneback", onClick: onClose, style: { padding: "8px 16px", borderRadius: 999, background: "rgba(255,255,255,.92)", fontFamily: F_BODY, fontSize: fs(13), color: P.ink } }, "回到这一" + unitZh(g)))) : null));
  }

  function Game({ g, props, userName, onBack }) {
    const [readSec, setReadSec] = useState(-1);
    const [sheet, setSheet] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [sceneOpen, setSceneOpen] = useState(false), [whoOpen, setWhoOpen] = useState(""), [si, setSi] = useState(0), [fresh, setFresh] = useState(false);
    const scs = scenesOf(g), sc0 = scs[curIdx(g)] || null, openScene = i => { setSi(i == null ? (scs.length && scs.every(x => x.chosen != null) ? 0 : curIdx(g)) : i); setFresh(i == null && scs.length > 0 && scs.every(x => x.chosen != null)); setSceneOpen(true); };
    const openThreads = (g.threads || []).filter(t => !t.done);
    const [plan, setPlan] = useState(() => Object.assign({ self: "", meet: [], give: "", stir: "", events: [] }, g.draft || {}));
    const setP = p => { const next = Object.assign({}, plan, p); setPlan(next); patchOne(g.id, () => ({ draft: next })); };
    const done = !!g.end, atEnd = !done && ((g.turn || 0) >= g.maxTurns || !!g.over || !!deadBy(g.stats));
    const turnNow = g.turn || 0, last = (g.segs || [])[(g.segs || []).length - 1];
    const nm = n => n === ME ? userName || "我" : n;
    const go = async () => {
      if (busy) return; setBusy("turn"); setErr(""); setSheet("");
      const auto = drawEvent(Object.assign({}, g, { used: (g.used || []).concat(plan.events || []) }));
      const p2 = Object.assign({}, plan, { events: (plan.events || []).concat(auto != null ? [auto] : []) });
      try {
        const d = await props.gen("turn", g, ctx => turnInstruction(g, p2, ctx), schemaTurn(g));
        if (!d || !S(d.story)) throw new Error("这一段没写出来，再过一次试试");
        patchOne(g.id, x => {
          const people = (x.people || []).map(pp => { const u = (d.people || []).find(q => q && q.name === pp.name), im = (d.impress || []).find(q => q && q.name === pp.name);
            return Object.assign({}, pp, u && S(u.status) ? { status: S(u.status) } : {}, u && S(u.at) ? { at: S(u.at) } : {}, u && S(u.goal) ? { goal: S(u.goal) } : {}, im && Array.isArray(im.tags) ? { tags: im.tags.map(S).filter(Boolean).slice(0, 4) } : {}); });
          const stats = applyStats(x.stats, d.stats);
          const seg = { n: (x.turn || 0) + 1, unit: x.segUnit || x.unit, story: S(d.story), gist: S(d.gist).slice(0, 120), diary: S(d.diary), caused: (Array.isArray(d.caused) ? d.caused : []).map(S).filter(Boolean).slice(0, 6), happen: Array.isArray(d.happen) ? d.happen : [], results: Array.isArray(d.results) ? d.results : [], news: Array.isArray(d.news) ? d.news : [], plan: p2,
            delta: stats.map((s, k) => ({ k: s.k, d: s.v - ((x.stats || [])[k] || s).v })), ts: Date.now() };
          return { segs: (x.segs || []).concat([seg]), turn: (x.turn || 0) + 1, stats, rels: applyRels(x.rels, d.rels), people, used: (x.used || []).concat(p2.events || []), hooks: S(d.hooks),
            scenes: (Array.isArray(d.scenes) ? d.scenes : d.scene ? [d.scene] : []).filter(y => y && Array.isArray(y.lines)).slice(0, 4), scene: null, sceneImg: "",
            threads: (x.threads || []).map(t => !t.done && (d.resolved || []).some(r => S(r) && (S(r) === t.text || t.text.indexOf(S(r)) >= 0 || S(r).indexOf(t.text) >= 0)) ? Object.assign({}, t, { done: true, doneAt: (x.turn || 0) + 1 }) : t),
            pending: [], chosenLog: [],
            spots: normSpots(d.spots), walked: [], walkFrom: x.at || "", date: null, edits: [],
            ...(() => { const n = (x.turn || 0) + 1, lx = addXp(x.level, sysOn(x, "level") ? d.xp : 0), res = Array.isArray(d.questResults) ? d.questResults : [];
              let mD = 0, items2 = null, relD2 = [];
              const qs = (x.quests || []).map(q => { if (q.status !== "taken") return q; const r = res.find(y => y && qKey(y.title) && (qKey(y.title) === qKey(q.title) || qKey(q.title).indexOf(qKey(y.title)) >= 0 || qKey(y.title).indexOf(qKey(q.title)) >= 0)); if (!r) return q;
                const ok = r.ok !== false && r.ok !== "false"; if (ok) { if (q.reward.money) mD += q.reward.money; if (q.reward.item) items2 = (items2 || []).concat([parseItem(q.reward.item)].filter(Boolean)); if (q.reward.d && (x.people || []).some(p => p.name === q.from)) relD2.push({ a: ME, b: q.from, d: q.reward.d }); }
                return Object.assign({}, q, { status: ok ? "done" : "fail", note: S(r.note).slice(0, 80), doneAt: n }); });
              const told = x.collect && colDone(x.collect), col0 = x.collect ? Object.assign({}, x.collect, { items: x.collect.items.map(it => Object.assign({}, it, { new: false })) }) : null, col1 = sysOn(x, "collect") ? findCollect(col0, d.found) : col0;
              if (col1 && told) col1.told = true;
              return { factions: sysOn(x, "factions") ? applyFactions(x.factions, d.factions) : x.factions, collect: col1, level: lx.lv, lvUp: lx.up, quests: qs.filter(q => q.status !== "open" || n - (q.at || 0) <= 3).concat(sysOn(x, "quests") ? fillReward(normQuests(d.quests, n), x) : []).slice(-10), questFold: { m: mD, items: items2 || [], rels: relD2, n },
                dateIdeas: Array.isArray(d.dateIdeas) && d.dateIdeas.length ? d.dateIdeas.filter(y => y && S(y.name) && S(y.idea)).map(y => ({ name: S(y.name), idea: S(y.idea).slice(0, 40) })) : x.dateIdeas || [] }; })(),
            money: addMoney(x.money, (Number(d.income) || 0) - Math.max(0, Number(d.spend) || 0)), shop: Array.isArray(d.shop) && d.shop.length ? normShop(d.shop) : x.shop, trades: (x.trades || []).filter(t => !t.done).concat(normTrades(d.trades)).slice(-4), gifts: [],
            items: applyItems(x.items, (Array.isArray(d.gain) ? d.gain : []).map(parseItem).filter(Boolean), (Array.isArray(d.lose) ? d.lose : []).map(S).filter(Boolean), (x.turn || 0) + 1),
            crisis: (() => { const nn = (x.turn || 0) + 1, cur = x.crisis && !x.crisis.done ? x.crisis : null;
              if (cur && d.crisisDone) return Object.assign({}, cur, { done: true, result: "解决了", at: nn });
              if (cur && cur.due < nn) return Object.assign({}, cur, { done: true, result: "没解决", at: nn });   // 到期那一段写了后果，就收掉
              if (cur) return cur;
              const c2 = d.crisis && typeof d.crisis === "object" && S(d.crisis.title) ? d.crisis : null;
              return c2 ? { title: S(c2.title), desc: S(c2.desc), fail: S(c2.fail), due: nn + clamp(Math.round(Number(c2.within) || 3), 2, 4), from: nn, done: false } : (x.crisis || null); })(),
            secrets: (x.secrets || []).map(y => y.seen ? Object.assign({}, y, { told: true }) : y).concat((Array.isArray(d.secrets) ? d.secrets : []).filter(y => y && Array.isArray(y.lines) && y.lines.length).slice(0, 2).map(y => ({ n: (x.turn || 0) + 1, who: (Array.isArray(y.who) ? y.who : [y.who]).map(S).filter(Boolean), place: S(y.place), title: S(y.title) || "背着你的事", lines: y.lines, gate: y.gate || {}, hint: S(y.hint), seen: false }))), agenda: Array.isArray(d.agenda) ? d.agenda.map(S).filter(Boolean).slice(0, 6) : [], ideas: d.ideas && typeof d.ideas === "object" ? d.ideas : null, lastChoice: null,
            over: !!d.over, overWhy: d.over ? S(d.why) : (deadBy(stats) ? deadBy(stats).name + "归零了" : ""), draft: null, ts: Date.now() };
        }, true);
        // 委托的报酬：上面那一包里算好的，这里并进钱、背包、好感（跟这一段的经过分开算，免得互相盖掉）
        // 日程：这一段排的那几格，效果照开局写好的算（数值、钱、长进），算完清空
        patchOne(g.id, x => { const wk = (x.week || []).filter(Boolean); if (!wk.length || !sysOn(x, "schedule")) return { week: [] }; const acts = wk.map(nm => (x.schedule || []).find(a => a.name === nm)).filter(Boolean);
          const sd = acts.reduce((a, ac) => a.concat(ac.stats), []), md = acts.reduce((a, ac) => a + ac.money, 0), xd = acts.reduce((a, ac) => a + ac.xp, 0), lx = sysOn(x, "level") ? addXp(x.level, xd) : { lv: x.level, up: "" };
          return { week: [], stats: applyStats(x.stats, sd), money: md ? addMoney(x.money, md) : x.money, level: lx.lv, lvUp: lx.up || x.lvUp || "" }; });
        patchOne(g.id, x => { const f = x.questFold; if (!f) return {}; return { questFold: null, money: f.m ? addMoney(x.money, f.m) : x.money, items: f.items.length ? applyItems(x.items, f.items, [], f.n) : x.items, rels: f.rels.length ? applyRels(x.rels, f.rels) : x.rels }; });
        setPlan({ self: "", meet: [], give: "", stir: "", events: [] });
        { const after = load().find(y => y.id === g.id); if (after) { const rc = recapOf(g, after); patchOne(g.id, () => ({ recap: rc })); setSheet("recap"); } }
      } catch (e) { setErr(String(e && e.message || e).slice(0, 160)); }
      finally { setBusy(""); }
    };
    const finish = async () => {
      if (busy) return; setBusy("end"); setErr("");
      try {
        const br = bestRoute(g), route = br ? br.r : null;
        const d = await props.gen("end", g, ctx => endInstruction(g, Object.assign({}, ctx, { route, routeDone: !!(br && br.p.done) })), SCHEMA_END);
        if (!d) throw new Error("收尾没写出来，再试一次");
        patchOne(g.id, () => ({ end: { chronicle: Array.isArray(d.chronicle) ? d.chronicle : [], endings: Array.isArray(d.endings) ? d.endings : [], me: S(d.me), epilogue: S(d.epilogue), route: route ? { name: route.name, desc: route.desc, full: !!br.p.done } : null, ts: Date.now() } }));
        if (route) { try { const l = achList().filter(x => !(x.gid === g.id)); saveJSON(ACH, [{ gid: g.id, title: g.title || "", world: String(g.world || "").slice(0, 60), name: route.name, desc: S(route.desc), full: !!br.p.done, ts: Date.now() }].concat(l).slice(0, 300)); } catch (e) {} }
        setSheet("end");
      } catch (e) { setErr(String(e && e.message || e).slice(0, 160)); }
      finally { setBusy(""); }
    };
    const drawScene = async () => {
      if (busy || !props.drawScene) return; setBusy("img"); setErr("");
      const pl = S(sc0 && sc0.place);
      try { const k = await props.drawScene(g, { place: pl }); if (k) patchOne(g.id, x => pl ? { bgs: Object.assign({}, x.bgs, { [pl]: k }) } : { sceneImg: k }); }
      catch (e) { setErr("没画成：" + String(e && e.message || e).slice(0, 100)); }
      finally { setBusy(""); }
    };
    // 画一个地点／一个人的立绘：一次一张，画的时候那颗按钮写「在画…」
    const [drawing, setDrawing] = useState("");
    const drawOne = async (o, tag) => {
      if (drawing || !props.drawScene) return; setDrawing(tag);
      try { const k = await props.drawScene(g, o); if (k) patchOne(g.id, x => o.name || o.me ? { portraits: Object.assign({}, x.portraits, { [o.me ? MEPIC : o.name]: k }) } : { bgs: Object.assign({}, x.bgs, { [o.place]: k }) }); }
      catch (e) { window.toast && toast("没画成：" + String(e && e.message || e).slice(0, 60)); }
      finally { setDrawing(""); }
    };
    // 买、卖、换、送（她 2026-12-13）：都是这边当场算，不调用；送出去的记进 gifts，下一段的经过里写对方的反应
    const buy = nm => { const it = (g.shop || []).find(x => x.name === S(nm)); if (!it || done) return ""; if (!moneyOf(g)) return "这一局没有钱"; if ((Number(g.money.v) || 0) < it.price) return g.money.name + "不够";
      patchOne(g.id, x => ({ money: addMoney(x.money, -it.price), shop: (x.shop || []).filter(y => y.name !== it.name), items: (x.items || []).filter(y => y.name !== it.name).concat([{ name: it.name, desc: it.desc, from: (x.turn || 0) || 1, price: it.price, kind: it.kind, for: it.for }]) }));
      return "买下了" + it.name + "（-" + it.price + " " + g.money.name + "）"; };
    const sell = nm => { const it = (g.items || []).find(x => x.name === S(nm)), p = sellPrice(it); if (!it || !p || done || !moneyOf(g)) return "";
      patchOne(g.id, x => ({ money: addMoney(x.money, p), items: (x.items || []).filter(y => y.name !== it.name) }));
      return "卖掉了" + it.name + "（+" + p + " " + g.money.name + "）"; };
    const tradeOk = t => t && !t.done && t.give.every(nm => hasItem(g, nm));
    const trade = i => { const t = (g.trades || [])[i]; if (!tradeOk(t) || done) return ""; const got = parseItem(t.get);
      patchOne(g.id, x => ({ trades: (x.trades || []).map((y, j) => j === i ? Object.assign({}, y, { done: true }) : y), items: applyItems(x.items, [got], t.give, (x.turn || 0) || 1) }));
      return "换到了" + got.name; };
    const gift = (nm, to) => { const it = (g.items || []).find(x => x.name === S(nm)); if (!it || done || !(g.people || []).some(p => p.name === to)) return "";
      const d = it.for === to ? (it.kind === "gift" ? 3 : 2) : it.kind === "gift" ? 1 : 0;
      patchOne(g.id, x => ({ items: (x.items || []).filter(y => y.name !== it.name), rels: applyRels(x.rels, d ? [{ a: ME, b: to, d }] : []), gifts: (x.gifts || []).concat([{ to, item: it.name }]) }));
      return "把" + it.name + "送给了" + to + (d ? "（好感 +" + d + "）" : "") + "，下一段看" + to + "的反应"; };
    const [giftOpen, setGiftOpen] = useState(false);
    // 改设定（群友 2026-12-14「玩的过程中能修改」）：世界、另外挂的世界书、每个人的身份；改了的下一段起照新的写，也告诉模型改了什么
    const [ed, setEd] = useState(null);
    useEffect(() => { if (sheet !== "edit" && ed) setEd(null); }, [sheet]);
    const edOpen = () => setEd({ world: g.world || "", loreIds: (g.loreIds || []).slice(), roles: Object.fromEntries((g.people || []).map(p => [p.name, p.role || ""])) });
    const edSave = () => { if (!ed) return; const ch = [];
      if (S(ed.world) && S(ed.world) !== S(g.world)) ch.push("世界改成：" + S(ed.world).slice(0, 300));
      (g.people || []).forEach(p => { const r = S(ed.roles[p.name]); if (r !== S(p.role)) ch.push(p.name + " 的身份改成：" + r); });
      if (JSON.stringify(ed.loreIds) !== JSON.stringify(g.loreIds || [])) ch.push("挂的世界书换了");
      patchOne(g.id, x => ({ world: S(ed.world) || x.world, loreIds: ed.loreIds.slice(0, 12), people: (x.people || []).map(p => ed.roles[p.name] != null ? Object.assign({}, p, { role: S(ed.roles[p.name]) }) : p), edits: (x.edits || []).concat(ch).slice(-8) }));
      setEd(null); setSheet(""); say(ch.length ? "改好了，下一段起照新的写" : "没改什么"); };
    // 委托：一段最多接两张；约会：一段约一个人，下一段第一场写成那次约会
    const takeQuest = id => { const q = (g.quests || []).find(y => y.id === id); if (!q || done) return ""; if (q.status === "taken") { patchOne(g.id, x => ({ quests: (x.quests || []).map(y => y.id === id ? Object.assign({}, y, { status: "open" }) : y) })); return "放下了「" + q.title + "」"; }
      if (q.status !== "open") return ""; if ((g.quests || []).filter(y => y.status === "taken").length >= 2) return "一段最多接两张";
      patchOne(g.id, x => ({ quests: (x.quests || []).map(y => y.id === id ? Object.assign({}, y, { status: "taken" }) : y) })); return "接下了「" + q.title + "」，这一段去办"; };
    const setDate = (name, place, idea) => { if (done) return ""; if (!name) { patchOne(g.id, () => ({ date: null })); return "不约了"; } if (!(g.people || []).some(p => p.name === name)) return "";
      patchOne(g.id, () => ({ date: { name, place: S(place), idea: S(idea).slice(0, 60) } })); return "约好了" + name + "，下一段第一场就是"; };
    const setWeek = (i, nm) => { if (done || i < 0 || i >= SLOTS) return ""; if (nm && !(g.schedule || []).some(a => a.name === nm)) return ""; patchOne(g.id, x => { const w = (x.week || []).slice(); while (w.length < SLOTS) w.push(""); w[i] = nm || ""; return { week: w }; }); return nm ? "第" + (i + 1) + "格排了" + nm : "空出第" + (i + 1) + "格"; };
    const [wkSel, setWkSel] = useState(0);
    const [dateDraft, setDateDraft] = useState(() => g.date ? Object.assign({}, g.date) : { name: "", place: "", idea: "" });
    // 地图：走一步、到了碰上藏在那里的事就开成一场对话（她 2026-12-13「去地图触发事件」）
    const [mapSel, setMapSel] = useState("");
    const builtMap = React.useMemo(() => { const K = window.TrpgMap; try { return K ? K.mapBuild(g.id, regionsOf(g), 360, 460, 5, 4) : null; } catch (e) { return null; } }, [g.id, JSON.stringify(regionsOf(g))]);
    const walk = pl => { if (done || !builtMap) return ""; const adj = window.TrpgMap.mapAdjacent(builtMap.edges, g.at) || [];
      if (pl === g.at) return ""; if (adj.indexOf(pl) < 0) return "离得远，先走到旁边"; if (!stepsLeft(g)) return "这一段走不动了";
      const sp = (g.spots || []).findIndex(x => !x.met && (x.place === pl || pl.indexOf(x.place) >= 0 || x.place.indexOf(pl) >= 0));
      let at2 = -1;
      patchOne(g.id, x => { const out = { at: pl, walked: (x.walked || []).concat([pl]) };
        if (sp >= 0) { const spot = x.spots[sp], list = scenesOf(x).slice(); at2 = list.length;
          list.push({ place: spot.place, who: S(spot.who) || ((spot.lines || []).map(l => S(l.who)).find(w => w && w !== "旁白") || ""), lines: spot.lines, choices: spot.choices, spot: true, title: spot.title });
          out.scenes = list; out.scene = null; out.spots = x.spots.map((y, j) => j === sp ? Object.assign({}, y, { met: true }) : y); }
        return out; });
      if (sp >= 0) { setTimeout(() => { setSheet(""); openScene(at2); }, 50); return "在" + pl + "碰上了：" + g.spots[sp].title; }
      return "走到了" + pl; };
    const saveImg = async k => { if (!k || !props.saveImg) return; try { const ok = await props.saveImg(k); if (!ok && window.toast) toast("没存成"); } catch (e) { window.toast && toast("没存成"); } };
    const picBtn = (wk, part, label, on, dis) => h("button", { "data-wk": wk, "data-part": part, onClick: on, disabled: !!dis, className: "active:opacity-70", style: { padding: "5px 12px", borderRadius: 999, background: P.paper, border: "1px solid " + P.line, fontFamily: F_BODY, fontSize: fs(12), color: P.sub, opacity: dis ? .5 : 1 } }, label);
    const draw = () => { const i = drawEvent(Object.assign({}, g, { used: (g.used || []).concat(plan.events || []) })); if (i == null) return window.toast && toast("事件牌抽完了"); setP({ events: (plan.events || []).concat([i]) }); };
    const meetOf = name => (plan.meet || []).find(m => m.name === name);
    const togMeet = name => setP({ meet: meetOf(name) ? plan.meet.filter(m => m.name !== name) : (plan.meet || []).concat([{ name, text: "" }]) });
    const del = () => { const ok = () => { save(load().filter(x => x.id !== g.id)); onBack(); }; if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这一局？", "这一局的经过、小报和结局都会删掉，删了找不回来。", ok, "删掉"); else ok(); };
    // 模型写的界面：开局以后自动写一次；写不出来、画不出来就退回内置，她也能随时换回去或者换一套
    const uiOn = !!g.ui && g.uiMode !== "builtin"; const [uiBg, setUiBg] = useState("");
    const [barOpen, setBarOpen] = useState(false);
    const genUI = async () => {
      if (busy || !props.genUI) return; setBusy("ui"); setErr("");
      try {
        const html = pickHtml(await props.genUI(g, ctx => uiInstruction(g, ctx)));
        if (!html) throw new Error("没写出一整页界面，再试一次");
        patchOne(g.id, () => ({ ui: html, uiMode: "gen", uiErr: "" }));
      } catch (e) { patchOne(g.id, () => ({ uiErr: String(e && e.message || e).slice(0, 120) })); setErr("界面没生成：" + String(e && e.message || e).slice(0, 100)); }
      finally { setBusy(""); }
    };
    useEffect(() => { if (!g.helpSeen && !g.end) { patchOne(g.id, () => ({ helpSeen: true })); setSheet("help"); } }, []);
    useEffect(() => { if (g.wantUI && !g.ui && !g.uiTried && props.genUI) { patchOne(g.id, () => ({ uiTried: true })); genUI(); } }, []);
    const uiFail = msg => { patchOne(g.id, () => ({ uiMode: "builtin", uiErr: msg })); window.toast && toast("生成的界面没画出来，先用内置的：" + String(msg).slice(0, 120)); };
    const doRemember = () => { if (!props.remember || g.remembered || !window.confirm("给这一局里的每个人记一条记忆？")) return; Promise.resolve(props.remember(g)).then(n => { if (n) { patchOne(g.id, () => ({ remembered: Date.now() })); window.toast && toast("记好了"); } }).catch(e => window.toast && toast("没记成：" + String(e && e.message || e).slice(0, 40))); };
    // 专属界面里点了排进去的事，界面自己不一定画出选中的样子（她 2026-12-13「点了看不出来有没有反应」）：这边统一冒一句
    const say = t => { if (window.toast) toast(t); };
    // 选项：没说第几场的，算界面眼下显示的那一场（不是「还没选的第一场」）——卡住时连点几下，原来会一场接一场全替她选掉
    const lastChoose = React.useRef(0);
    const onAct = (k, a, shown) => {
      if (k === "choose") {
        if (Date.now() - lastChoose.current < 600) return; lastChoose.current = Date.now();
        // 界面递来的场次可能对不上（它自己数错了、或者那场已经选过）：依次试它说的、眼下显示的、还没选的第一场
        const ch = Number(a[0]) || 0, tries = [a[1] != null ? Number(a[1]) : null, shown, curIdx(g)].filter((x, i, arr) => x != null && !isNaN(x) && arr.indexOf(x) === i);
        let r = ""; for (const t of tries) { const sc = scs[t]; if (!sc || sc.chosen != null) continue; r = applyChoice(g, ch, t); if (r) break; }
        if (r) say(r); else if (scs.length && scs.every(x => x.chosen != null)) say("这几场都选过了"); else say("这个选项现在选不了");
        return; }
      if (k === "plan") { const o = a[0] && typeof a[0] === "object" ? a[0] : {}; const pp = {}; ["self", "give", "stir"].forEach(f => { if (typeof o[f] === "string") pp[f] = o[f].slice(0, 400); }); setP(pp); return; }
      if (k === "meet") { const name = S(a[0]), text = String(a[1] == null ? "" : a[1]).slice(0, 400); if (!(g.people || []).some(p => p.name === name)) return; const keep = text || !meetOf(name); setP({ meet: (plan.meet || []).filter(m => m.name !== name).concat(keep ? [{ name, text }] : []) }); say(keep ? "这一段去找" + name + (text ? "：" + text.slice(0, 24) : "") : "不找" + name + "了"); return; }
      if (k === "place") { const pl = S(a[0]); if (!pl) return; const has = S(plan.self).indexOf("去" + pl) >= 0; setP({ self: has ? S(plan.self).replace("去" + pl, "").replace(/^[，、\s]+|[，、\s]+$/g, "") : (S(plan.self) ? S(plan.self) + "，" : "") + "去" + pl }); say(has ? "不去" + pl + "了" : "这一段去" + pl); return; }
      if (k === "draw") { draw(); return; }
      // 画图、存图、用东西、记进记忆（她 2026-12-13「为啥不能加一个让他们写这个的页面」：原来只在内置界面里有）
      if (k === "drawWho") { const n = S(a[0]); if ((g.people || []).some(p => p.name === n)) { if (!drawing) say("在画" + n + "的立绘，画好了会换上"); drawOne({ name: n }, "w:" + n); } return; }
      if (k === "drawMe") { if (!drawing) say("在画你的立绘"); drawOne({ me: true }, "me"); return; }
      if (k === "drawPlace") { const pl = S(a[0]) || S(sc0 && sc0.place); if (pl) { if (!drawing) say("在画" + pl); drawOne({ place: pl }, "p:" + pl); } return; }
      if (k === "saveImg") { const kind = S(a[0]), n = S(a[1]); saveImg(kind === "me" ? (g.portraits || {})[MEPIC] : kind === "place" ? (g.bgs || {})[n] : (g.portraits || {})[n]); return; }
      if (k === "useItem") { const n = S(a[0]); if (!done && hasItem(g, n)) { setP({ self: (S(plan.self) ? S(plan.self) + "，" : "") + "用上" + n }); say("这一段用上" + n); } return; }
      if (k === "remember") { if (done && !g.remembered) doRemember(); return; }
      if (k === "say") { const r = applyCustom(g, a[1] != null ? Number(a[1]) : shown, S(a[0])); say(r || "这一场已经回过了"); return; }
      if (k === "segUnit") { const u = S(a[0]); if (UNITS.some(x => x.k === u) && !done) { patchOne(g.id, x => ({ segUnit: u, mixedUnit: x.mixedUnit || u !== x.unit })); say("这一段改成" + UNITS.find(x => x.k === u).zh); } return; }
      if (k === "week") { say(setWeek(Number(a[0]) || 0, S(a[1])) || "排不了"); return; }
      if (k === "takeQuest") { const q = (g.quests || [])[Number(a[0]) || 0]; say((q && takeQuest(q.id)) || "接不了"); return; }
      if (k === "date") { say(setDate(S(a[0]), S(a[1]), S(a[2])) || "约不了"); return; }
      if (k === "walk") { say(walk(S(a[0])) || "走不过去"); return; }
      if (k === "buy") { say(buy(a[0]) || "买不了"); return; }
      if (k === "sell") { say(sell(a[0]) || "这样东西卖不了"); return; }
      if (k === "trade") { say(trade(Number(a[0]) || 0) || "东西还没凑齐"); return; }
      if (k === "gift") { say(gift(a[0], S(a[1])) || "送不了"); return; }
      if (k === "seen") { const i = Number(a[0]); const x = (g.secrets || [])[i]; if (x && !x.seen && secretOpen(g, x)) patchOne(g.id, y => ({ secrets: (y.secrets || []).map((z, j) => j === i ? Object.assign({}, z, { seen: true }) : z) })); return; }
      if (k === "go") { if (!done && !atEnd) go(); return; }
      if (k === "finish") { if (atEnd) finish(); return; }
      if (k === "open") { const pg = S(a[0]); if (pg === "scene") { if (scs.length) openScene(); } else if (["plan", "diary", "news", "rel", "who", "map", "route", "saves", "secret", "bag", "shop", "level", "quest", "date", "week", "faction", "collect", "more", "help", "recap", "story", "endnow", "edit"].indexOf(pg) >= 0) setSheet(pg); else if (pg === "end" && g.end) setSheet("end"); }
    };
    // 现成的几样：点一下填进框里（再点同一条就拿掉）；找人那几条点了直接加上那个人和那句话
    const ideaRow = (k, put) => { const list = ((g.ideas || {})[k] || []).slice(0, 3); if (!list.length) return null;
      return h("div", { "data-wk": "simideas", "data-part": k, style: { display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 } }, list.map((it, i) => {
        const txt = k === "meet" ? S(it && it.text) : S(it), who = k === "meet" ? S(it && it.name) : "";
        const on = k === "meet" ? !!(plan.meet || []).find(m => m.name === who && m.text === txt) : S(plan[k]) === txt;
        if (!txt) return null;
        return h("button", { key: i, "data-wk": "simidea", "data-on": on ? "1" : "0", className: "active:opacity-70", onClick: () => {
            if (k === "meet") { if (!(g.people || []).some(p => p.name === who)) return; setP({ meet: (plan.meet || []).filter(m => m.name !== who).concat(on ? [] : [{ name: who, text: txt }]) }); }
            else put(on ? "" : txt); },
          style: { textAlign: "left", padding: "6px 11px", borderRadius: 12, border: "1px solid " + (on ? P.red : "rgba(176,138,74,.45)"), background: on ? "rgba(168,67,47,.08)" : "rgba(251,247,238,.8)", fontFamily: F_BODY, fontSize: fs(12), color: on ? P.red : P.sub, lineHeight: 1.45 } }, (who ? who + "：" : "") + txt); })); };
    const planned = [S(plan.self)].concat((plan.meet || []).map(m => "找" + m.name)).concat(S(plan.give) ? ["送东西／托人"] : []).concat(S(plan.stir) ? ["丢一件事"] : []).concat((plan.events || []).map(i => (g.deck[i] || {}).t)).filter(Boolean);

    // ── 顶上状态栏 ──
    // 两行（她 2026-12-13 截图「看不清顶上」：一行塞不下，字号一大数值就被挤成一条缝）：上面你和第几段，下面数值铺满一整行
    const hud = h("div", { "data-wk": "simhud", className: "shrink-0", style: { padding: "calc(env(safe-area-inset-top) + 8px) 12px 8px" } }, h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
      h("button", { "data-wk": "simback", onClick: onBack, style: { width: 32, height: 32, borderRadius: 999, background: "rgba(255,255,255,.8)", color: P.ink, flexShrink: 0, fontSize: fs(16) } }, "‹"),
      h("div", { style: { display: "flex", alignItems: "center", gap: 7, padding: "4px 12px 4px 4px", borderRadius: 999, background: "rgba(255,255,255,.85)", flex: 1, minWidth: 0 } },
        h(Face, { src: props.meAvatar, name: userName, size: 30, ring: P.red }),
        h("div", { style: { minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, userName),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(10), color: P.fog, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, g.me ? S(g.me.role) : "")),
        moneyOf(g) ? h("button", { "data-wk": "simmoney", onClick: () => setSheet("shop"), style: { marginLeft: "auto", flexShrink: 0, padding: "2px 8px", borderRadius: 999, background: "#f3e6c8", fontFamily: F_BODY, fontSize: fs(11), color: "#7a5a1e", whiteSpace: "nowrap" } }, g.money.name + " " + g.money.v) : null),
      props.genUI ? h("button", { "data-wk": "simuitoggle", "data-part": g.ui ? "gen" : "make", onClick: () => g.ui ? patchOne(g.id, () => ({ uiMode: "gen", uiErr: "" })) : genUI(), disabled: !!busy, style: { flexShrink: 0, padding: "6px 8px", borderRadius: 12, background: "rgba(255,255,255,.85)", fontFamily: F_BODY, fontSize: fs(11), color: P.sub, lineHeight: 1.2, whiteSpace: "nowrap" } }, busy === "ui" ? "在写…" : g.ui ? "专属界面" : "生成界面") : null,
      h("div", { style: { flexShrink: 0, textAlign: "center", padding: "4px 9px", borderRadius: 12, background: "rgba(255,255,255,.85)" } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(13), color: P.ink, lineHeight: 1.2 } }, done ? "终" : turnNow ? "第" + cnNum(turnNow) + unitZh(g) : "开局"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(9.5), color: P.fog } }, "共 " + g.maxTurns))),
      (g.stats || []).length ? h("div", { "data-wk": "simstats", style: { display: "flex", gap: 6, marginTop: 8, overflowX: "auto" } }, g.stats.map(s => { const low = s.end && s.v <= s.max * .2;
        return h("div", { key: s.k, "data-wk": "simstat", style: { flex: "1 0 auto", minWidth: 70, padding: "5px 10px 6px", borderRadius: 12, background: "rgba(255,255,255,.88)", border: "1px solid " + (low ? "rgba(168,67,47,.45)" : "transparent") } },
          h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 6 } }, h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: s.end ? P.red : P.sub, whiteSpace: "nowrap" } }, s.name), h("span", { style: { fontFamily: SERIF, fontSize: fs(15), color: low ? P.red : P.ink } }, s.v)),
          h("div", { style: { height: 3, borderRadius: 2, background: "rgba(43,38,32,.08)", marginTop: 4, overflow: "hidden" } }, h("div", { style: { width: clamp(100 * s.v / (s.max || 100), 0, 100) + "%", height: "100%", background: s.end ? P.red : P.gold } }))); })) : null);

    // ── 中间场景 ──
    // 左边那列只放这一段要动手的（她 2026-12-13「2」：十几颗挤不下）；翻看的收进「更多」
    const navMain = [["plan", "行事"], ["map", "地图"], ["who", "人物"]].concat(sysOn(g, "schedule") ? [["week", "日程"]] : []).concat(sysOn(g, "quests") ? [["quest", "委托"]] : []).concat(sysOn(g, "dates") ? [["date", "约会"]] : []).concat(moneyOf(g) || (g.shop || []).length ? [["shop", "商店"]] : []).concat([["bag", "背包"]]);
    const navMore = [["diary", "日记"], ["news", "小报"], ["rel", "关系"]].concat((g.routes || []).length ? [["route", "结局"]] : []).concat((g.secrets || []).length ? [["secret", "暗处"]] : []).concat(sysOn(g, "level") && g.level ? [["level", g.level.name.slice(0, 4)]] : []).concat(sysOn(g, "factions") ? [["faction", "阵营"]] : []).concat(sysOn(g, "collect") && g.collect ? [["collect", g.collect.name.slice(0, 4)]] : []).concat(g.recap ? [["recap", "这一" + unitZh(g)]] : []).concat([["help", "怎么玩"], ["edit", "改设定"], ["saves", "读档"]]).concat(!done && !atEnd ? [["endnow", "提前收尾"]] : []);
    const navBtn = (k, zh) => h("button", { key: k, "data-wk": "simnav", "data-part": k, onClick: () => setSheet(k), className: "active:scale-95", style: { flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: 54, padding: "7px 0 5px", borderRadius: 14, background: "rgba(255,252,248,.9)", boxShadow: "0 4px 12px -8px rgba(60,40,30,.6)", color: P.ink, transition: "transform .1s" } },
      icon(ICONS[k], "#8d6e74"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5) } }, zh));
    const agenda = planned.length ? planned : (g.agenda || []);
    const stage = h("div", { "data-wk": "simstage", style: { position: "relative", flex: 1, minHeight: 0, margin: "0 12px", borderRadius: 22, overflow: "hidden", boxShadow: "0 14px 30px -18px rgba(60,40,30,.7)" } },
      h(SceneImg, { k: bgOf(g, sc0 && sc0.place) }),
      !bgOf(g, sc0 && sc0.place) ? h("div", { style: { position: "absolute", inset: 0, background: "radial-gradient(ellipse at 30% 20%, #fdf0ee 0, transparent 60%), linear-gradient(170deg,#f3dfe0,#e7d3c4 60%,#d8c2b4)" } },
        h("div", { style: { position: "absolute", left: 0, right: 0, top: "34%", textAlign: "center", fontFamily: SERIF, color: "rgba(110,80,70,.55)" } },
          h("div", { style: { fontSize: fs(26), letterSpacing: ".3em" } }, S(sc0 && sc0.place) || (g.places || [])[0] || g.title || ""),
          props.drawScene && sc0 ? h("button", { "data-wk": "simdrawscene", onClick: drawScene, disabled: !!busy, style: { marginTop: 10, padding: "6px 14px", borderRadius: 999, border: "1px dashed rgba(110,80,70,.45)", fontFamily: F_BODY, fontSize: fs(12), color: "rgba(110,80,70,.8)" } }, busy === "img" ? "在画…" : "画这一幕（用生图）") : null)) : null,
      // 按钮一多就在这一列里上下滑，不压到底下的危机条和今日事件（她 2026-12-13 那一版加到九颗）
      h("div", { "data-wk": "simnavcol", style: { position: "absolute", left: 10, top: 10, bottom: (g.crisis && !g.crisis.done && !done ? 214 : 140), display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", paddingBottom: 4, scrollbarWidth: "none" } },
        navMain.map(([k, zh]) => navBtn(k, zh)).concat([navBtn("more", "更多")])),
      agenda.length ? h("div", { "data-wk": "simagenda", style: { position: "absolute", right: 10, top: 12, width: 132, padding: "16px 12px 10px", background: "#fffdf8", borderRadius: 4, transform: "rotate(1.5deg)", boxShadow: "0 6px 16px -10px rgba(60,40,30,.6)" } },
        h("span", { style: { position: "absolute", left: "50%", top: -7, width: 46, height: 14, marginLeft: -23, background: "rgba(232,180,190,.75)", transform: "rotate(-3deg)" } }),
        h("div", { style: { fontFamily: SERIF, fontSize: fs(12.5), color: "#b06a78", textAlign: "center", marginBottom: 6 } }, planned.length ? "这一段要做" : "这一段安排"),
        agenda.map((a, i) => h("div", { key: i, style: { display: "flex", gap: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: P.sub, lineHeight: 1.6 } }, h("span", { style: { color: "#d7a1ab" } }, "·"), h("span", null, a)))) : null,
      bgOf(g, sc0 && sc0.place) && props.drawScene && sc0 ? h("button", { "data-wk": "simdrawscene", onClick: drawScene, disabled: !!busy, style: { position: "absolute", right: 10, bottom: 92, padding: "4px 10px", borderRadius: 999, background: "rgba(255,255,255,.75)", fontFamily: F_BODY, fontSize: fs(11), color: P.sub } }, busy === "img" ? "在画…" : "重画") : null,
      h("div", { style: { position: "absolute", left: 10, right: 10, bottom: 10 } },
        g.crisis && !g.crisis.done && !done ? h("div", { "data-wk": "simcrisis", style: { marginBottom: 14, padding: "8px 12px", borderRadius: 12, background: "rgba(150,40,30,.9)", color: "#fff" } },
          h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } }, h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), letterSpacing: ".2em", opacity: .85 } }, "危机"), h("span", { style: { flex: 1, fontFamily: SERIF, fontSize: fs(14) } }, g.crisis.title),
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), fontWeight: 700 } }, "还剩 " + Math.max(1, g.crisis.due - turnNow) + " 段")),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), opacity: .9, marginTop: 3, lineHeight: 1.5 } }, g.crisis.desc + (g.crisis.fail ? "　不管的话：" + g.crisis.fail : ""))) : null,
        !done && (g.routes || []).length ? (() => { const br = bestRoute(g); return br && br.p.done && !atEnd ? h("button", { "data-wk": "simroutechip", "data-part": "done", onClick: () => setSheet("endnow"), style: { display: "inline-block", marginBottom: 14, marginRight: 6, padding: "3px 10px", borderRadius: 999, background: P.red, color: "#fff", fontFamily: F_BODY, fontSize: fs(11) } }, "已经走到「" + br.r.name + "」了 · 可以收尾") : br && br.p.met ? h("button", { "data-wk": "simroutechip", onClick: () => setSheet("route"), style: { display: "inline-block", marginBottom: 14, marginRight: 6, padding: "3px 10px", borderRadius: 999, background: "rgba(47,41,35,.82)", color: "#f6ecd8", fontFamily: F_BODY, fontSize: fs(11) } }, "离「" + br.r.name + "」" + (br.p.done ? "条件已满足" : "还差 " + (br.p.total - br.p.met) + " 条")) : null; })() : null,
        (g.secrets || []).some(x => !x.seen && secretOpen(g, x)) ? h("button", { "data-wk": "simsecretchip", onClick: () => setSheet("secret"), style: { display: "inline-block", marginBottom: 14, marginRight: 6, padding: "3px 10px", borderRadius: 999, background: "rgba(60,48,90,.85)", color: "#fff", fontFamily: F_BODY, fontSize: fs(11) } }, "有背着你的事能看了") : null,
        openThreads.length ? h("button", { "data-wk": "simthreadchip", onClick: () => setSheet("diary"), style: { display: "inline-block", marginBottom: 14, padding: "3px 10px", borderRadius: 999, background: "rgba(168,67,47,.85)", color: "#fff", fontFamily: F_BODY, fontSize: fs(11) } }, "伏笔 " + openThreads.length) : null,
        sc0 ? h("button", { "data-wk": "simevent", onClick: () => openScene(), className: "w-full active:opacity-90", style: { display: "block", textAlign: "left", position: "relative", padding: "18px 40px 12px 14px", borderRadius: 16, background: "rgba(255,252,248,.95)", boxShadow: "0 8px 20px -12px rgba(60,40,30,.6)" } },
          h("span", { style: { position: "absolute", left: 12, top: -11, padding: "2px 10px", borderRadius: 999, background: "#8a7aa8", color: "#fff", fontFamily: F_BODY, fontSize: fs(11) } }, scs.every(x => x.chosen != null) ? "看过了 · 再看一遍" : "今日事件" + (scs.length > 1 ? " · " + scs.filter(x => x.chosen == null).length + "/" + scs.length + " 场没看" : "")),
          h("div", { style: { fontFamily: SERIF, fontSize: fs(13.5), color: P.ink, lineHeight: 1.6, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, S(last ? last.gist : "") || S((sc0.lines || [])[0] && sc0.lines[0].text) || S(g.intro).slice(0, 60)),
          h("span", { style: { position: "absolute", right: 14, top: "50%", marginTop: -9, color: P.fog, fontSize: fs(14) } }, "›")) : null));

    // ── 底下的大按钮 ──
    const footer = h("div", { className: "shrink-0", style: { padding: "10px 12px calc(env(safe-area-inset-bottom) + 12px)" } },
      err ? h("div", { "data-wk": "simerr", style: { marginBottom: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: P.red, lineHeight: 1.5 } }, err) : null,
      done ? mainBtn("看结局", () => setSheet("end"), false, "simgo", "seeend")
      : atEnd ? mainBtn(busy === "end" ? "在写年表和结局" : "收 尾", finish, !!busy, "simgo", "end", busy === "end")
      : h("div", { style: { display: "flex", gap: 8 } },
          h("button", { "data-wk": "simgo", "data-part": "plan", onClick: () => setSheet("plan"), className: "active:opacity-80", style: { flex: "0 0 auto", padding: "0 16px", borderRadius: 14, background: "rgba(255,255,255,.9)", border: "1px solid " + P.line, fontFamily: F_BODY, fontSize: fs(13.5), color: P.ink } }, planned.length ? "改安排（" + planned.length + "）" : "排一排"),
          h("div", { style: { flex: 1 } }, h("div", { style: { marginTop: -16 } }, mainBtn(busy === "turn" ? "这一" + unitZh(g) + "正在发生" : "过这一" + unitZh(g), go, !!busy, "simgo", "turn", busy === "turn")))),
      busy === "turn" ? h("div", { style: { marginTop: 6, textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, "整段一次写完，要一两分钟；可以先去别处，回来就有了") : null);

    // ── 一张张纸（按钮打开的）──
    const sheetPage = (title, body, right) => h("div", { "data-wk": "simsheet", style: { position: "absolute", inset: 0, zIndex: 20, display: "flex", flexDirection: "column", background: P.bg, backgroundImage: grainBg } },
      h(Head, { zh: title, onBack: () => { setSheet(""); setWhoOpen(""); }, bg: "transparent", ink: P.ink, right: right || null }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-16", style: { paddingTop: 6 } }, body));
    let sheetEl = null;
    if (sheet === "plan") sheetEl = sheetPage("第" + cnNum(turnNow + 1) + unitZh(g) + " · 行事簿", h("div", { "data-wk": "simplan" },
      // 这一段多长（群友 2026-12-14）：每段过之前都能换；换成跟开局不一样的，这一局就按「第几段」记
      !done ? h("div", { "data-wk": "simsegunit", style: { marginBottom: 14 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 6 } }, "这一段多长"),
        h("div", { className: "flex flex-wrap gap-2" }, UNITS.map(u => { const on = (g.segUnit || g.unit) === u.k;
          return h("button", { key: u.k, "data-wk": "simsegunitpick", "data-on": on ? "1" : "0", onClick: () => patchOne(g.id, x => ({ segUnit: u.k, mixedUnit: x.mixedUnit || u.k !== x.unit })), style: { padding: "5px 12px", borderRadius: 999, background: on ? P.ink : P.paper, color: on ? "#f5eddc" : P.sub, border: "1px solid " + (on ? P.ink : P.line), fontFamily: F_BODY, fontSize: fs(12.5) } }, u.zh); }))) : null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.55 } }, "都可以空着。排好了回去点「过这一" + unitZh(g) + "」，一次调用把整段写完；另外还会随机碰上一件事。"),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 6px" } }, "自己"), ideaRow("self", v => setP({ self: v })), field(plan.self, v => setP({ self: v }), "这一段做什么、去哪、跟谁", 2, "simself"),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 6px" } }, "找谁 · 点头像，再写想跟 TA 说什么、做什么"),
      h("div", { style: { display: "flex", gap: 12, overflowX: "auto", paddingBottom: 2 } }, (g.people || []).map(p => { const on = !!meetOf(p.name);
        return h("button", { key: p.name, "data-wk": "simmeet", "data-on": on ? "1" : "0", onClick: () => togMeet(p.name), style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flexShrink: 0, opacity: on ? 1 : .75 } },
          h(Face, { src: avatarOf(props, p.name), name: p.name, size: 42, ring: on ? P.red : null }), h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: on ? P.ink : P.fog } }, p.name)); })),
      ideaRow("meet", null),
      (plan.meet || []).map(m => h("div", { key: m.name, style: { marginTop: 8 } }, field(m.text, v => setP({ meet: plan.meet.map(x => x.name === m.name ? Object.assign({}, x, { text: v }) : x) }), "找" + m.name + "：说什么、做什么", 2, "simmeettext"))),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 6px" } }, "送东西、托人办事"), ideaRow("give", v => setP({ give: v })), field(plan.give, v => setP({ give: v }), "送谁什么，托谁去做什么", 2, "simgive"),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 6px" } }, "往世界里丢一件事"), ideaRow("stir", v => setP({ stir: v })), field(plan.stir, v => setP({ stir: v }), "比如今年大旱、城里来了个陌生人", 2, "simstir"),
      // 事件牌一张一行、整段写全（她 2026-12-13「事件牌看不清」：原来窄牌斜着摆，字又小又被截掉一半）
      h("div", { style: { display: "flex", flexDirection: "column", gap: 10, padding: "12px 0 4px" } },
        (plan.events || []).map(i => g.deck[i] ? h("div", { key: i, "data-wk": "simcardev", style: { position: "relative", padding: "12px 14px 12px 16px", borderRadius: 12, background: "linear-gradient(160deg,#2f2923,#463829)", color: "#f6ecd8", boxShadow: "0 6px 14px -9px rgba(30,20,10,.7)", border: "1px solid " + P.gold } },
          h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.gold, letterSpacing: ".2em", flexShrink: 0 } }, "事件"),
            h("span", { style: { flex: 1, fontFamily: SERIF, fontSize: fs(16), lineHeight: 1.35 } }, S(g.deck[i].t)),
            h("button", { "data-wk": "simcardevdrop", onClick: () => setP({ events: plan.events.filter(x => x !== i) }), style: { flexShrink: 0, fontFamily: F_BODY, fontSize: fs(12), color: P.gold, padding: "2px 4px" } }, "放回去")),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: "#efe2c9", lineHeight: 1.7, marginTop: 6 } }, S(g.deck[i].desc))) : null),
        h("button", { "data-wk": "simdraw", onClick: draw, className: "active:opacity-70", style: { width: "100%", padding: "12px 0", borderRadius: 12, border: "1.5px dashed " + P.gold, color: "#8a6a34", fontFamily: SERIF, fontSize: fs(14.5), background: "rgba(251,247,238,.6)" } },
          "抽一张事件牌", h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginLeft: 8 } }, "还剩 " + Math.max(0, (g.deck || []).length - (g.used || []).length - (plan.events || []).length) + " 张"))),
      mainBtn("排好了", () => setSheet(""), false, "simplandone"),
      h("button", { "data-wk": "simdel", onClick: del, style: { display: "block", margin: "22px auto 0", fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "删掉这一局")));
    else if (sheet === "map") sheetEl = sheetPage("地图", h("div", { "data-wk": "simmap" },
      h(SimMap, { g, built: builtMap, sel: mapSel, onSel: setMapSel, here: g.at, steps: stepsLeft(g), done }),
      mapSel ? (() => { const nd = builtMap && builtMap.nodes.find(n => n.name === mapSel), adj = builtMap ? (window.TrpgMap.mapAdjacent(builtMap.edges, g.at) || []) : [], who = (g.people || []).filter(p => S(p.at) === mapSel), on = S(plan.self).indexOf("去" + mapSel) >= 0;
        const canWalk = !done && mapSel !== g.at && adj.indexOf(mapSel) >= 0 && stepsLeft(g) > 0;
        return h("div", { "data-wk": "simmapcard", style: { marginTop: 10, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
          h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } }, h("span", { style: { fontFamily: SERIF, fontSize: fs(17), color: P.ink } }, mapSel), h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, (nd ? nd.region + " · " + (nd.kind || "") : "") + (mapSel === g.at ? " · 你在这里" : ""))),
          who.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginTop: 4 } }, "这会儿在这里：" + who.map(p => p.name).join("、")) : null,
          h("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 } },
            mapSel !== g.at && !done ? h("button", { "data-wk": "simwalk", disabled: !canWalk, onClick: () => say(walk(mapSel)), style: { padding: "6px 14px", borderRadius: 999, background: canWalk ? P.red : "rgba(43,38,32,.12)", color: canWalk ? "#fff" : P.fog, fontFamily: F_BODY, fontSize: fs(12.5) } }, canWalk ? "走过去（还剩 " + stepsLeft(g) + " 步）" : stepsLeft(g) ? "离得远，先走到旁边" : "这一段走不动了") : null,
            !done ? h("button", { "data-wk": "simgoplan", onClick: () => setP({ self: on ? S(plan.self).replace("去" + mapSel, "").replace(/^[，、\s]+|[，、\s]+$/g, "") : (S(plan.self) ? S(plan.self) + "，" : "") + "去" + mapSel }), style: { padding: "6px 12px", borderRadius: 999, border: "1px solid " + (on ? P.red : P.line), color: on ? P.red : P.sub, fontFamily: F_BODY, fontSize: fs(12) } }, on ? "这段要去 ✓" : "排进这一段") : null,
            !done ? who.map(p => h("button", { key: p.name, "data-wk": "simmapmeet", onClick: () => { if (!meetOf(p.name)) togMeet(p.name); say("这一段去找" + p.name); }, style: { padding: "6px 12px", borderRadius: 999, border: "1px solid " + P.line, color: P.sub, fontFamily: F_BODY, fontSize: fs(12) } }, (meetOf(p.name) ? "已约 " : "找 ") + p.name)) : null)); })() : null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.55, margin: "16px 0 10px" } }, "每一段能走 " + AP + " 步，走到相邻的地方算一步；有的地方藏着事，走到才碰上。下面是各处的场景图。"),
      h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } }, placesOf(g).map((pl, i) => { const on = S(plan.self).indexOf(pl) >= 0;
        const bk = (g.bgs || {})[pl];
        return h("div", { key: pl }, h("button", { "data-wk": "simplace", "data-on": on ? "1" : "0", onClick: () => setP({ self: on ? S(plan.self).replace("去" + pl, "").replace(/^[，、\s]+|[，、\s]+$/g, "") : (S(plan.self) ? S(plan.self) + "，" : "") + "去" + pl }), className: "active:opacity-80",
          style: { width: "100%", height: 84, borderRadius: 16, position: "relative", overflow: "hidden", background: ["linear-gradient(150deg,#f4dfe1,#e6cfd6)", "linear-gradient(150deg,#e3ecdf,#cfdccd)", "linear-gradient(150deg,#efe5d2,#e0d1b6)", "linear-gradient(150deg,#dfe5ef,#c9d3e3)"][i % 4], border: "2px solid " + (on ? P.red : "transparent") } },
          bk ? h(SceneImg, { k: bk }) : null,
          h("span", { style: { position: "absolute", left: 8, bottom: 8, padding: bk ? "1px 8px" : 0, borderRadius: 8, background: bk ? "rgba(255,252,248,.85)" : "transparent", fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, pl),
          on ? h("span", { style: { position: "absolute", right: 8, top: 8, padding: "1px 6px", borderRadius: 8, background: "rgba(255,252,248,.85)", fontFamily: F_BODY, fontSize: fs(11), color: P.red } }, "这段要去") : null),
          props.drawScene ? h("div", { style: { display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" } },
            picBtn("simdrawplace", "draw", drawing === "p:" + pl ? "在画…" : bk ? "重画" : "画这里", () => drawOne({ place: pl }, "p:" + pl), drawing),
            bk ? picBtn("simdrawplace", "save", "存图", () => saveImg(bk)) : null) : null); }))));
    else if (sheet === "who") { const meK = (g.portraits || {})[MEPIC];
      const meRow = props.drawScene ? h("div", { "data-wk": "simmerow", style: { display: "flex", gap: 12, alignItems: "center", padding: 10, marginBottom: 12, borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
        h("div", { style: { width: 56, height: 70, borderRadius: 10, overflow: "hidden", background: "#e6dccb", flexShrink: 0 } }, meK ? h(Portrait, { g, props, name: MEPIC, style: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" } }) : null),
        h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink } }, (userName || "我") + (S(g.me && g.me.role) ? " · " + S(g.me.role) : "")),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 2, lineHeight: 1.5 } }, meK ? "对话里你说话时站在左边" : "画了以后，对话里你和对面一左一右站着"),
          h("div", { style: { display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" } },
            picBtn("simdrawme", "draw", drawing === "me" ? "在画…" : meK ? "重画我的立绘" : "画我的立绘", () => drawOne({ me: true }, "me"), drawing),
            meK ? picBtn("simdrawme", "save", "存图", () => saveImg(meK)) : null,
            meK ? picBtn("simdrawme", "off", "不用了", () => patchOne(g.id, x => { const o = Object.assign({}, x.portraits); delete o[MEPIC]; return { portraits: o }; })) : null))) : null;
      const p = whoOpen ? (g.people || []).find(x => x.name === whoOpen) : null;
      sheetEl = sheetPage(p ? p.name : "人物关系", p ? h("div", { "data-wk": "simpersondetail" },
          h("div", { style: { display: "flex", gap: 14, alignItems: "center" } },
            h("div", { style: { width: 96, height: 120, borderRadius: 16, overflow: "hidden", background: "#e6dccb", flexShrink: 0 } }, h(Portrait, { g, props, name: p.name, style: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" } })),
            h("div", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(20), color: P.ink } }, p.name), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog, marginTop: 2 } }, p.role),
              h("div", { style: { display: "flex", alignItems: "center", gap: 6, marginTop: 10 } }, h("span", { style: { color: "#e07a8f" } }, "♥"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: P.ink } }, "好感 " + pct((relWithMe(g, p.name) || {}).v) + "%")),
              h("div", { style: { height: 6, borderRadius: 3, background: "rgba(43,38,32,.08)", marginTop: 5, overflow: "hidden" } }, h("div", { style: { width: pct((relWithMe(g, p.name) || {}).v) + "%", height: "100%", background: "linear-gradient(90deg,#f0a5b4,#e07a8f)" } })))),
          !done && (g.items || []).length ? h("div", { "data-wk": "simgift", style: { marginTop: 12 } },
            h("button", { "data-wk": "simgiftbtn", onClick: () => setGiftOpen(v => !v), style: { padding: "5px 12px", borderRadius: 999, background: giftOpen ? P.ink : P.paper, color: giftOpen ? "#f5eddc" : P.sub, border: "1px solid " + P.line, fontFamily: F_BODY, fontSize: fs(12) } }, giftOpen ? "收起" : "送礼物"),
            giftOpen ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 } }, g.items.map(it => h("button", { key: it.name, "data-wk": "simgiftitem", onClick: () => { say(gift(it.name, p.name)); setGiftOpen(false); }, style: { padding: "5px 11px", borderRadius: 12, background: it.for === p.name ? "#fbe3e6" : P.paper, border: "1px solid " + (it.for === p.name ? P.red : P.line), fontFamily: F_BODY, fontSize: fs(12), color: P.ink } }, it.name + (it.for === p.name ? " · 会喜欢" : "")))) : null) : null,
          props.drawScene ? h("div", { "data-wk": "simportraitbar", style: { display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" } },
            picBtn("simdrawwho", "draw", drawing === "w:" + p.name ? "在画…" : (g.portraits || {})[p.name] ? "重画立绘" : "画立绘", () => drawOne({ name: p.name }, "w:" + p.name), drawing),
            (g.portraits || {})[p.name] ? picBtn("simdrawwho", "save", "存图", () => saveImg(g.portraits[p.name])) : null,
            (g.portraits || {})[p.name] ? picBtn("simdrawwho", "ref", "换回参考照", () => patchOne(g.id, x => { const o = Object.assign({}, x.portraits); delete o[p.name]; return { portraits: o }; })) : null) : null,
          (p.tags || []).length ? h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "18px 0 8px" } }, "印象"), h("div", { className: "flex flex-wrap gap-2" }, p.tags.map(t2 => h("span", { key: t2, style: { padding: "4px 12px", borderRadius: 999, background: "#f3e6e8", fontFamily: F_BODY, fontSize: fs(12), color: "#8d5d68" } }, t2)))) : null,
          [["想要", p.goal], ["怕", p.fear], ["现在", p.status]].filter(x => S(x[1])).map(([k, v]) => h("div", { key: k, style: { marginTop: 12, padding: "10px 12px", borderRadius: 12, background: P.paper, border: "1px solid " + P.line } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, k), h("div", { style: { fontFamily: SERIF, fontSize: fs(14), color: P.ink, marginTop: 2, lineHeight: 1.6 } }, v))),
          p.secret ? h("div", { style: { marginTop: 12, padding: "10px 12px", borderRadius: 12, background: P.paper, border: "1px dashed " + P.line } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.red } }, done ? "藏着的事" : "藏着的事 · 收尾后揭开"), h("div", { style: { fontFamily: SERIF, fontSize: fs(14), marginTop: 2, lineHeight: 1.6, color: done ? P.ink : "transparent", textShadow: done ? "none" : "0 0 8px rgba(93,85,74,.6)", userSelect: done ? "auto" : "none" } }, p.secret)) : null)
        : h("div", null, meRow, h("div", { "data-wk": "simwho2", style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 } }, (g.people || []).map(p2 => h("button", { key: p2.name, "data-wk": "simperson", onClick: () => setWhoOpen(p2.name), className: "active:opacity-80", style: { borderRadius: 14, overflow: "hidden", background: P.paper, border: "1px solid " + P.line, textAlign: "center", paddingBottom: 8 } },
            h("div", { style: { aspectRatio: "1 / 1.05", background: "#e6dccb", overflow: "hidden" } }, h(Portrait, { g, props, name: p2.name, style: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" } })),
            h("div", { style: { fontFamily: SERIF, fontSize: fs(13.5), color: P.ink, marginTop: 6 } }, p2.name),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog, margin: "1px 6px 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, p2.role),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "#d0647d", marginTop: 3 } }, "♥ " + pct((relWithMe(g, p2.name) || {}).v) + "%")))))); }
    else if (sheet === "diary") sheetEl = sheetPage("日记", h("div", { "data-wk": "simdiary" },
      (g.stats || []).length ? h("div", { "data-wk": "simgrow", style: { padding: "12px 14px", borderRadius: 16, background: P.paper, border: "1px solid " + P.line, marginBottom: 16 } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink, marginBottom: 8 } }, "成长记录"),
        g.stats.map(s => { const dd = last && (last.delta || []).find(x => x.k === s.k); return h("div", { key: s.k, style: { display: "flex", alignItems: "center", gap: 8, margin: "6px 0" } },
          h("span", { style: { width: 54, fontFamily: F_BODY, fontSize: fs(12), color: P.sub, whiteSpace: "nowrap", overflow: "hidden" } }, s.name),
          h("span", { style: { flex: 1, height: 6, borderRadius: 3, background: "rgba(43,38,32,.08)", overflow: "hidden" } }, h("span", { style: { display: "block", width: clamp(100 * s.v / (s.max || 100), 0, 100) + "%", height: "100%", background: s.end ? P.red : "linear-gradient(90deg,#a9b8d6,#7f93bd)" } })),
          h("span", { style: { width: 30, textAlign: "right", fontFamily: SERIF, fontSize: fs(13), color: P.ink } }, s.v),
          h("span", { style: { width: 30, fontFamily: F_BODY, fontSize: fs(11), color: dd && dd.d > 0 ? P.green : dd && dd.d < 0 ? P.red : P.fog } }, dd && dd.d ? (dd.d > 0 ? "+" : "") + dd.d : "")); })) : null,
      (g.threads || []).length ? h("div", { "data-wk": "simthreads", style: { padding: "12px 14px", borderRadius: 16, background: P.paper, border: "1px solid " + P.line, marginBottom: 16 } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink, marginBottom: 6 } }, "伏笔"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginBottom: 6 } }, "你在对话里的选择埋下的事，迟早会有后果"),
        g.threads.slice().reverse().map((t, i) => h("div", { key: i, style: { display: "flex", gap: 8, fontFamily: F_BODY, fontSize: fs(12.5), lineHeight: 1.65, color: t.done ? P.fog : P.ink } },
          h("span", { style: { color: t.done ? P.fog : P.red, flexShrink: 0, textDecoration: "none", display: "inline-block", fontSize: fs(11), paddingTop: 2 } }, t.done ? "已了结" : "●"), h("span", { style: { textDecoration: t.done ? "line-through" : "none" } }, t.text + "（第" + t.from + "段" + (t.done && t.doneAt ? "埋，第" + t.doneAt + "段了结" : "") + "）")))) : null,
      g.intro ? h("details", { style: { marginBottom: 12 } }, h("summary", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "开局"), h("div", { style: { marginTop: 8 } }, paras(g.intro, true))) : null,
      (g.segs || []).slice().reverse().map(s => h("div", { key: s.n, "data-wk": "simdiarypage", style: { position: "relative", marginBottom: 16, padding: "16px 16px 8px 26px", borderRadius: 8, background: "repeating-linear-gradient(180deg, transparent 0 27px, rgba(150,170,200,.25) 27px 28px) 0 22px / 100% 28px #fffdf8", boxShadow: "0 4px 14px -10px rgba(60,40,30,.5)" } },
        h("span", { style: { position: "absolute", left: 12, top: 0, bottom: 0, width: 1, background: "rgba(220,120,130,.4)" } }),
        h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: "#b06a78", marginBottom: 6 } }, "第" + cnNum(s.n) + unitZh(g) + (s.gist ? " · " + s.gist : "")),
        s.diary ? h("div", { style: { fontFamily: SERIF, fontSize: fs(14), color: P.ink, lineHeight: "28px", marginBottom: 8 } }, s.diary) : null,
        (s.caused || []).length ? h("div", { "data-wk": "simcaused", style: { margin: "2px 0 8px", padding: "6px 10px", borderRadius: 8, background: "rgba(168,67,47,.06)", fontFamily: F_BODY, fontSize: fs(12), color: P.red, lineHeight: 1.6 } }, "因为你之前的选择：" + s.caused.join("；")) : null,
        h("details", null, h("summary", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginBottom: 6 } }, "这一段完整的经过"),
          paras(s.story, false),
          (s.results || []).length ? h("div", { style: { margin: "6px 0 10px", padding: "8px 10px", borderLeft: "3px solid " + P.red, background: "rgba(168,67,47,.05)" } }, s.results.map((r, i) => h("div", { key: i, style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, lineHeight: 1.7 } }, S(r.act) + " → " + S(r.res)))) : null,
          (s.happen || []).map((x, i) => h("div", { key: i, style: { display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 6 } }, h(Face, { src: avatarOf(props, S(x.who)), name: S(x.who), size: 22 }), h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, lineHeight: 1.6 } }, S(x.who) + "：" + S(x.did))))))),
      (g.segs || []).length ? null : h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, marginTop: 30 } }, "过完第一段，第一页日记就有了")));
    else if (sheet === "news") sheetEl = sheetPage("小报", h("div", { "data-wk": "simnewswrap" }, (g.segs || []).slice().reverse().filter(s => (s.news || []).length).map(s => h("article", { key: s.n, "data-wk": "simnews", style: { margin: "6px 0 18px", padding: "14px 14px 6px", background: "#f7f1e2", border: "1px solid " + P.line } },
        h("div", { style: { textAlign: "center", borderBottom: "3px double " + P.ink, paddingBottom: 6, marginBottom: 10 } },
          h("div", { style: { fontFamily: SERIF, fontSize: fs(20), color: P.ink, letterSpacing: ".3em", fontWeight: 700 } }, "坊间小报"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog, marginTop: 2 } }, (g.title || "") + " · 第" + cnNum(s.n) + unitZh(g) + " · 传闻不保真")),
        s.news.map((x, i) => h("div", { key: i, style: { marginBottom: 10, paddingBottom: 10, borderBottom: i < s.news.length - 1 ? "1px solid " + P.line : "none" } },
          h("div", { style: { fontFamily: SERIF, fontSize: fs(i === 0 ? 17 : 15), color: P.ink, fontWeight: 700, lineHeight: 1.4 } }, S(x.t)),
          h("div", { style: { fontFamily: SERIF, fontSize: fs(13), color: P.sub, lineHeight: 1.8, marginTop: 4 } }, S(x.b)))))),
      (g.segs || []).some(s => (s.news || []).length) ? null : h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, marginTop: 30 } }, "过完第一段，第一期小报就出来了")));
    else if (sheet === "rel") sheetEl = sheetPage("关系", h(RelGraph, { g, props, userName }));
    else if (sheet === "level" && g.level) { const lv = g.level, i = lv.i || 0;
      sheetEl = sheetPage(lv.name, h("div", { "data-wk": "simlevel" },
        lv.stages.slice().reverse().map((st, rj) => { const j = lv.stages.length - 1 - rj, cur = j === i, past = j < i;
          return h("div", { key: j, "data-wk": "simstage", "data-on": cur ? "1" : "0", style: { display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", marginBottom: 6, borderRadius: 14, background: cur ? "#efe3cd" : P.paper, border: "1px solid " + (cur ? P.red : P.line), opacity: past || cur ? 1 : .55 } },
            h("span", { style: { width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: past ? P.ink : cur ? P.red : "transparent", border: "1px solid " + (past || cur ? "transparent" : P.line), color: past || cur ? "#fff" : P.fog, fontFamily: F_BODY, fontSize: fs(11) } }, past ? "✓" : String(j + 1)),
            h("div", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, st + (cur && g.lvUp === st ? "　刚升上来" : "")),
              cur && j < lv.stages.length - 1 ? h("div", { style: { marginTop: 6 } }, h("div", { style: { height: 6, borderRadius: 3, background: "rgba(43,38,32,.1)", overflow: "hidden" } }, h("div", { style: { width: Math.min(100, (lv.xp || 0) / LV_NEED * 100) + "%", height: "100%", background: P.red } })),
                h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 3 } }, (lv.xp || 0) + " / " + LV_NEED + "，到「" + lv.stages[j + 1] + "」")) : null)); }),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 10 } }, "每一段照你做的事长进，有的对话选项也会加。攒满一格就升一级，升上去以后的变化写在下一段里。")));
    }
    else if (sheet === "quest") { const qs = g.quests || [], taken = qs.filter(q => q.status === "taken").length;
      const card = q => { const on = q.status === "taken", fin = q.status === "done" || q.status === "fail";
        return h("div", { key: q.id, "data-wk": "simquest", "data-part": q.status, style: { padding: "12px 14px", marginBottom: 8, borderRadius: 14, background: on ? "#efe3cd" : P.paper, border: "1px " + (fin ? "dashed " : "solid ") + (on ? P.red : P.line), opacity: fin ? .75 : 1 } },
          h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } }, h("span", { style: { flex: 1, fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, q.title), h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, q.from ? q.from + " 托的" : "")),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub, lineHeight: 1.6, marginTop: 4 } }, q.desc),
          rewardZh(g, q.reward) ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "#7a5a1e", marginTop: 4 } }, "报酬：" + rewardZh(g, q.reward)) : null,
          fin ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: q.status === "done" ? "#3f7a4a" : P.red, marginTop: 6 } }, (q.status === "done" ? "办成了" : "没办成") + (q.note ? "：" + q.note : "")) :
          !done ? h("button", { "data-wk": "simtakequest", disabled: !on && taken >= 2, onClick: () => say(takeQuest(q.id)), style: { marginTop: 8, padding: "5px 14px", borderRadius: 999, background: on ? P.paper : P.ink, color: on ? P.sub : "#f5eddc", border: "1px solid " + P.line, fontFamily: F_BODY, fontSize: fs(12), opacity: !on && taken >= 2 ? .45 : 1 } }, on ? "放下" : "接下") : null); };
      sheetEl = sheetPage("委托", h("div", { "data-wk": "simquests" },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "接下的委托这一段去办，下一段写结果；一段最多接两张。贴久了没人接的会撤下去。"),
        qs.filter(q => q.status === "open" || q.status === "taken").map(card),
        !qs.some(q => q.status === "open" || q.status === "taken") ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, margin: "20px 0", textAlign: "center" } }, "眼下没有委托，下一段可能会贴新的") : null,
        qs.some(q => q.status === "done" || q.status === "fail") ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 8px" } }, "办过的") : null,
        qs.filter(q => q.status === "done" || q.status === "fail").slice().reverse().map(card)));
    }
    else if (sheet === "date") { const dd = dateDraft, setD = o => setDateDraft(Object.assign({}, dd, o)), ideasFor = (g.dateIdeas || []).filter(x => x.name === dd.name);
      const chip = (on, label, fn, wk) => h("button", { key: label, "data-wk": wk, "data-on": on ? "1" : "0", onClick: fn, style: { padding: "5px 12px", borderRadius: 999, background: on ? P.ink : P.paper, color: on ? "#f5eddc" : P.sub, border: "1px solid " + (on ? P.ink : P.line), fontFamily: F_BODY, fontSize: fs(12.5) } }, label);
      sheetEl = sheetPage("约会", h("div", { "data-wk": "simdate" },
        g.date ? h("div", { "data-wk": "simdatebooked", style: { padding: "12px 14px", marginBottom: 14, borderRadius: 14, background: "#fbe3e6", border: "1px solid " + P.red } },
          h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, "这一段约了 " + g.date.name),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginTop: 3, lineHeight: 1.6 } }, [g.date.place, g.date.idea].filter(Boolean).join("，") + "。下一段第一场就是这次约会。"),
          !done ? h("button", { "data-wk": "simundate", onClick: () => say(setDate("")), style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "不约了") : null) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 8 } }, "约谁"),
        h("div", { className: "flex flex-wrap gap-2" }, (g.people || []).map(p => chip(dd.name === p.name, p.name, () => setD({ name: p.name, idea: ((g.dateIdeas || []).find(x => x.name === p.name) || {}).idea || dd.idea }), "simdatewho"))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "14px 0 8px" } }, "在哪"),
        h("div", { className: "flex flex-wrap gap-2" }, placesOf(g).map(pl => chip(dd.place === pl, pl, () => setD({ place: dd.place === pl ? "" : pl }), "simdateplace"))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "14px 0 8px" } }, "想做什么"),
        ideasFor.length ? h("div", { className: "flex flex-wrap gap-2", style: { marginBottom: 8 } }, ideasFor.map(x => chip(dd.idea === x.idea, x.idea, () => setD({ idea: x.idea }), "simdateidea"))) : null,
        h("textarea", { "data-wk": "simtext", value: dd.idea, onChange: e => setD({ idea: e.target.value }), rows: 2, placeholder: "一起做点什么", style: { width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid " + P.line, background: P.paper, fontFamily: F_BODY, fontSize: fs(13.5), color: P.ink, resize: "none" } }),
        !done ? mainBtn(g.date ? "改成这样约" : "约 " + (dd.name || "TA"), () => { if (!dd.name) return say("先挑约谁"); say(setDate(dd.name, dd.place, dd.idea)); }, false, "simdatego") : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 10 } }, "一段约一个人。过这一段以后，下一段的第一场就写成这次约会，里面的选项照常算好感。")));
    }
    else if (sheet === "story") { const txt = storyText(g, userName);
      const copy = () => { try { navigator.clipboard.writeText(txt).then(() => say("复制好了"), () => say("没复制成")); } catch (e) { say("没复制成"); } };
      const file = () => { try { const f = new File([txt], (g.title || "模拟器") + ".txt", { type: "text/plain" }); if (typeof saveFile === "function") saveFile(f); } catch (e) { say("没存成"); } };
      sheetEl = sheetPage("整理成一篇", h("div", { "data-wk": "simstory" },
        h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 } },
          h("button", { "data-wk": "simstorybtn", "data-part": "copy", onClick: copy, style: { padding: "6px 14px", borderRadius: 999, background: P.ink, color: "#f5eddc", fontFamily: F_BODY, fontSize: fs(12.5) } }, "复制"),
          h("button", { "data-wk": "simstorybtn", "data-part": "file", onClick: file, style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + P.line, color: P.sub, fontFamily: F_BODY, fontSize: fs(12.5) } }, "存成文件"),
          props.toBiece ? h("button", { "data-wk": "simstorybtn", "data-part": "biece", disabled: !!g.bieceId, onClick: () => { const id = props.toBiece(g, txt); if (id) { patchOne(g.id, () => ({ bieceId: id })); say("放进别册了"); } }, style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + P.line, color: P.sub, fontFamily: F_BODY, fontSize: fs(12.5), opacity: g.bieceId ? .5 : 1 } }, g.bieceId ? "已经在别册里了" : "放进别册") : null),
        h("div", { style: { whiteSpace: "pre-wrap", fontFamily: SERIF, fontSize: fs(14.5), color: P.ink, lineHeight: 1.85 } }, txt)));
    }
    // 提前收尾（群友 2026-12-14）：不用走完设好的段数，照眼下的进度写结局
    else if (sheet === "endnow") { const br = bestRoute(g);
      sheetEl = sheetPage("提前收尾", h("div", { "data-wk": "simendnow" },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink, lineHeight: 1.7 } }, "现在走到" + whenLabel(g, turnNow || 1) + "，原定一共 " + g.maxTurns + " 段。"),
        br ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub, lineHeight: 1.65, marginTop: 8 } }, br.p.done ? "已经满足「" + br.r.name + "」的条件，收尾就照这个结局写。" : "离得最近的是「" + br.r.name + "」（" + br.p.met + "/" + br.p.total + "），条件没满，收尾时照眼下的局面写一个结局。") : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 8 } }, "收尾花一次调用，写年表、每个人的结局和你的结局。收完这一局就结束了；不满意可以去读档回到前面。"),
        mainBtn(busy === "end" ? "在写年表和结局" : "现在收尾", () => { setSheet(""); finish(); }, !!busy, "simendnowgo", "end", busy === "end")));
    }
    else if (sheet === "edit") { const e = ed;
      if (!e) { setTimeout(edOpen, 0); sheetEl = null; }
      else sheetEl = sheetPage("改设定", h("div", { "data-wk": "simedit" },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "改了的下一段起照新的写，模型也会知道你改了哪些。已经写过的几段不会变。"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 6 } }, "世界"),
        h("textarea", { "data-wk": "simtext", value: e.world, onChange: ev => setEd(Object.assign({}, e, { world: ev.target.value })), rows: 5, style: { width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid " + P.line, background: P.paper, fontFamily: F_BODY, fontSize: fs(13.5), color: P.ink, resize: "vertical" } }),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "14px 0 6px" } }, "每个人在这个世界是谁"),
        (g.people || []).map(p => h("div", { key: p.name, style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 } },
          h("span", { style: { width: 64, flexShrink: 0, fontFamily: F_BODY, fontSize: fs(12.5), color: P.ink } }, p.name),
          h("input", { "data-wk": "simtext", value: e.roles[p.name] || "", onChange: ev => setEd(Object.assign({}, e, { roles: Object.assign({}, e.roles, { [p.name]: ev.target.value }) })), style: { flex: 1, minWidth: 0, padding: "8px 10px", borderRadius: 10, border: "1px solid " + P.line, background: P.paper, fontFamily: F_BODY, fontSize: fs(13), color: P.ink } }))),
        (props.lores || []).length ? h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "14px 0 6px" } }, "另外挂的世界书"),
          h("div", { className: "flex flex-wrap gap-2", style: { maxHeight: 150, overflowY: "auto" } }, props.lores.map(l => { const on = e.loreIds.indexOf(l.id) >= 0;
            return h("button", { key: l.id, "data-wk": "simlore", "data-on": on ? "1" : "0", onClick: () => setEd(Object.assign({}, e, { loreIds: on ? e.loreIds.filter(x => x !== l.id) : e.loreIds.concat([l.id]).slice(0, 12) })), style: { padding: "4px 11px", borderRadius: 999, background: on ? P.ink : P.paper, color: on ? "#f5eddc" : P.sub, border: "1px solid " + (on ? P.ink : P.line), fontFamily: F_BODY, fontSize: fs(12) } }, l.title); }))) : null,
        mainBtn("存好", edSave, false, "simeditsave")));
    }
    else if (sheet === "help") sheetEl = sheetPage("这一局怎么玩", h("div", { "data-wk": "simhelp" },
      helpLines(g).map(([k, t]) => h("div", { key: k, "data-wk": "simhelprow", style: { padding: "11px 14px", marginBottom: 8, borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, k), h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub, lineHeight: 1.65, marginTop: 3 } }, t))),
      mainBtn("知道了", () => setSheet(""), false, "simhelpok")));
    else if (sheet === "recap" && g.recap) { const rc = g.recap;
      sheetEl = sheetPage(whenLabel(g, rc.n) + "发生了什么", h("div", { "data-wk": "simrecap" },
        rc.gist ? h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink, lineHeight: 1.7, marginBottom: 14 } }, rc.gist) : null,
        rc.rows.length ? rc.rows.map((r, i) => h("div", { key: i, "data-wk": "simrecaprow", "data-part": r.tone > 0 ? "up" : r.tone < 0 ? "down" : "", style: { display: "flex", gap: 10, alignItems: "baseline", padding: "8px 0", borderBottom: "1px dashed " + P.line } },
          h("span", { style: { flexShrink: 0, width: 44, fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, r.k),
          h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(13), color: r.tone > 0 ? "#3f7a4a" : r.tone < 0 ? P.red : P.ink, lineHeight: 1.6 } }, r.t))) :
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog } }, "这一段没什么变化"),
        mainBtn(scenesOf(g).length ? "去看这一段的对话" : "好", () => { setSheet(""); if (scenesOf(g).length) openScene(0); }, false, "simrecapok")));
    }
    else if (sheet === "more") sheetEl = sheetPage("更多", h("div", { "data-wk": "simmore", style: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 } },
      navMore.map(([k, zh]) => h("button", { key: k, "data-wk": "simmoreitem", "data-part": k, onClick: () => setSheet(k), className: "active:scale-95", style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "12px 0 10px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line, color: P.ink } },
        icon(ICONS[k] || ICONS.more, "#8d6e74"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5) } }, zh)))));
    else if (sheet === "week") { const wk = Array.from({ length: SLOTS }, (_, i) => (g.week || [])[i] || ""), acts = g.schedule || [];
      sheetEl = sheetPage("第" + cnNum(turnNow + 1) + unitZh(g) + " · 日程", h("div", { "data-wk": "simweek" },
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(" + SLOTS + ", 1fr)", gap: 8 } }, wk.map((nm, i) => h("button", { key: i, "data-wk": "simslot", "data-on": wkSel === i ? "1" : "0", onClick: () => setWkSel(i), style: { minHeight: 64, padding: "8px 4px", borderRadius: 12, background: nm ? "#efe3cd" : P.paper, border: "1.5px " + (nm ? "solid " : "dashed ") + (wkSel === i ? P.red : P.line), fontFamily: F_BODY, fontSize: fs(12.5), color: nm ? P.ink : P.fog, lineHeight: 1.4 } }, h("div", { style: { fontSize: fs(10), color: P.fog } }, "第" + (i + 1) + "格"), nm || "空着"))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, margin: "16px 0 8px" } }, "第" + (wkSel + 1) + "格做什么"),
        h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, acts.map(a => { const on = wk[wkSel] === a.name;
          return h("button", { key: a.name, "data-wk": "simact", "data-on": on ? "1" : "0", disabled: done, onClick: () => { setWeek(wkSel, on ? "" : a.name); if (!on && wkSel < SLOTS - 1) setWkSel(wkSel + 1); }, style: { display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "10px 12px", borderRadius: 14, background: on ? "#efe3cd" : P.paper, border: "1px solid " + (on ? P.red : P.line) } },
            h("div", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(14.5), color: P.ink } }, a.name), a.desc ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.sub, marginTop: 2 } }, a.desc) : null),
            h("span", { style: { flexShrink: 0, fontFamily: F_BODY, fontSize: fs(11), color: "#7a5a1e", maxWidth: "45%", textAlign: "right" } }, actZh(g, a))); })),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 12 } }, "一段排 " + SLOTS + " 格。过这一段时照排的算数值，正文里也会写你这么过日子的样子；空着的格子就是随便过。")));
    }
    else if (sheet === "faction") { sheetEl = sheetPage("阵营", h("div", { "data-wk": "simfactions" },
        (g.factions || []).map(f => { const pctV = (f.v + 10) * 5;
          return h("div", { key: f.name, "data-wk": "simfaction", style: { padding: "12px 14px", marginBottom: 8, borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
            h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } }, h("span", { style: { flex: 1, fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, f.name), h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: f.v >= 0 ? "#3f7a4a" : P.red } }, (f.v > 0 ? "+" : "") + f.v + (f.last ? "（" + (f.last > 0 ? "+" : "") + f.last + "）" : ""))),
            f.desc ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginTop: 3, lineHeight: 1.55 } }, f.desc) : null,
            h("div", { style: { position: "relative", height: 6, borderRadius: 3, background: "rgba(43,38,32,.1)", marginTop: 8, overflow: "hidden" } }, h("div", { style: { position: "absolute", left: f.v >= 0 ? "50%" : pctV + "%", width: Math.abs(f.v) * 5 + "%", top: 0, bottom: 0, background: f.v >= 0 ? "#6f9a6a" : P.red } }), h("div", { style: { position: "absolute", left: "50%", top: 0, bottom: 0, width: 1, background: "rgba(43,38,32,.35)" } })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 4 } }, f.v >= 6 ? "很看重你" : f.v >= 2 ? "友好" : f.v > -2 ? "没什么交情" : f.v > -6 ? "提防你" : "视你为敌")); }),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 6 } }, "声望从 -10 到 10。你做的事和对话里的选择会让这边升、那边降；很看重你的会找你办大事，视你为敌的会使绊子。")));
    }
    else if (sheet === "collect" && g.collect) { const col = g.collect, n = col.items.filter(it => it.got).length;
      sheetEl = sheetPage(col.name, h("div", { "data-wk": "simcollect" },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub, marginBottom: 12 } }, "集到 " + n + " / " + col.items.length + (colDone(col) ? "　集齐了" : "") + (col.reward ? "。集齐以后：" + (colDone(col) ? col.reward : "？") : "")),
        h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 } }, col.items.map((it, i) => h("div", { key: i, "data-wk": "simcolitem", "data-on": it.got ? "1" : "0", style: { position: "relative", minHeight: 92, padding: "10px 8px", borderRadius: 12, textAlign: "center", background: it.got ? "#efe3cd" : P.paper, border: "1px " + (it.got ? "solid " : "dashed ") + P.line } },
          it.new ? h("span", { style: { position: "absolute", right: 6, top: 4, fontFamily: F_BODY, fontSize: fs(10), color: P.red } }, "新") : null,
          h("div", { style: { fontFamily: SERIF, fontSize: fs(it.got ? 14 : 18), color: it.got ? P.ink : P.fog, marginBottom: 4 } }, it.got ? it.name : "？"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog, lineHeight: 1.45 } }, it.hint)))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginTop: 12 } }, "去提示里说的地方、做提示里说的事，就可能碰到；有的藏在对话选项和地图上的事里。")));
    }
    else if (sheet === "shop") { const m = moneyOf(g), KZ = { gift: "送人", tool: "道具", special: "门路" };
      sheetEl = sheetPage("商店", h("div", { "data-wk": "simshop" },
        m ? h("div", { "data-wk": "simmoneybig", style: { display: "flex", alignItems: "baseline", gap: 8, marginBottom: 14 } }, h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "手上的" + m.name), h("span", { style: { fontFamily: SERIF, fontSize: fs(24), color: P.ink } }, m.v)) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 8 } }, "这一段能买到的"),
        (g.shop || []).length ? h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } }, g.shop.map(it => { const ok = !done && m && m.v >= it.price;
          return h("div", { key: it.name, "data-wk": "simshopitem", "data-part": it.kind, style: { display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
            h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { display: "flex", alignItems: "center", gap: 6 } }, h("span", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, it.name), h("span", { style: { padding: "0 6px", borderRadius: 6, background: "#f1e7d6", fontFamily: F_BODY, fontSize: fs(10), color: P.sub } }, KZ[it.kind] || "")),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.sub, lineHeight: 1.55, marginTop: 2 } }, it.desc + (it.for ? "　" + it.for + "会喜欢" : ""))),
            h("button", { "data-wk": "simbuy", disabled: !ok, onClick: () => say(buy(it.name)), style: { flexShrink: 0, padding: "6px 12px", borderRadius: 999, background: ok ? P.ink : "rgba(43,38,32,.12)", color: ok ? "#f5eddc" : P.fog, fontFamily: F_BODY, fontSize: fs(12) } }, (m ? it.price + " " + m.name : "买"))); })) :
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "这一段没什么可买的，下一段会进新货"),
        (g.trades || []).length ? h("div", { "data-wk": "simtrades", style: { marginTop: 20 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.sub, marginBottom: 8 } }, "兑换所"),
          g.trades.map((t, i) => { const ok = !done && tradeOk(t); return h("div", { key: i, "data-wk": "simtrade", "data-on": t.done ? "1" : "0", style: { display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", marginBottom: 8, borderRadius: 14, background: P.paper, border: "1px dashed " + P.line, opacity: t.done ? .55 : 1 } },
            h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fs(12.5), color: P.ink, lineHeight: 1.6 } }, t.give.map(nm => h("span", { key: nm, style: { color: hasItem(g, nm) ? P.ink : P.fog } }, nm)).reduce((a2, b2, j) => j ? a2.concat(["、", b2]) : [b2], []), " → ", h("b", null, (parseItem(t.get) || {}).name), h("div", { style: { fontSize: fs(11), color: P.fog } }, (parseItem(t.get) || {}).desc || "")),
            t.done ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog } }, "换过了") : h("button", { "data-wk": "simdotrade", disabled: !ok, onClick: () => say(trade(i)), style: { flexShrink: 0, padding: "6px 12px", borderRadius: 999, background: ok ? P.red : "rgba(43,38,32,.12)", color: ok ? "#fff" : P.fog, fontFamily: F_BODY, fontSize: fs(12) } }, ok ? "换" : "没凑齐")); })) : null,
        (g.items || []).some(it => sellPrice(it)) && m ? h("div", { style: { marginTop: 18, fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog } }, "买来的东西在背包里能卖回一半的价。") : null)); }
    else if (sheet === "bag") sheetEl = sheetPage("背包", h("div", { "data-wk": "simbag" },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "你身上的东西。有些对话选项要有某样东西才能选；排事时点「用上」把它写进这一段。"),
      (g.items || []).length ? h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } }, g.items.map((it, i) => h("div", { key: i, "data-wk": "simitem", style: { padding: "12px 12px 10px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, it.name),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.sub, lineHeight: 1.55, marginTop: 3 } }, it.desc || ""),
        h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8 } }, h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog } }, it.from ? "第" + cnNum(it.from) + "段得到" : "开局带着"),
          !done && sellPrice(it) && moneyOf(g) ? h("button", { "data-wk": "simsellitem", onClick: () => say(sell(it.name)), style: { padding: "3px 8px", marginRight: 4, borderRadius: 999, border: "1px solid " + P.line, fontFamily: F_BODY, fontSize: fs(11), color: P.sub } }, "卖 " + sellPrice(it)) : null,
          !done ? h("button", { "data-wk": "simuseitem", onClick: () => { setP({ self: (S(plan.self) ? S(plan.self) + "，" : "") + "用上" + it.name }); setSheet("plan"); }, style: { padding: "3px 10px", borderRadius: 999, background: P.ink, color: "#f5eddc", fontFamily: F_BODY, fontSize: fs(11) } }, "用上") : null)))) :
        h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, marginTop: 30 } }, "身上还什么都没有"),
      (g.crisis && g.crisis.done) ? h("div", { style: { marginTop: 18, fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "上一件危机「" + g.crisis.title + "」：" + g.crisis.result) : null));
    else if (sheet === "secret") sheetEl = sheetPage("暗处", h("div", { "data-wk": "simsecrets" },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "你不在的时候，他们背着你发生的事。条件够了才窥见得到；看过的，下一段就算你知道了。"),
      (g.secrets || []).slice().reverse().map((x, ri) => { const k = (g.secrets || []).length - 1 - ri, open = x.seen || secretOpen(g, x), [rd, setRd] = [readSec === k, v => setReadSec(v ? k : -1)];
        return h("div", { key: k, "data-wk": "simsecret", "data-on": open ? "1" : "0", style: { marginBottom: 10, borderRadius: 16, overflow: "hidden", background: open ? "#231f2b" : P.paper, color: open ? "#ece4f3" : P.ink, border: "1px solid " + (open ? "#6f5f8f" : P.line) } },
          h("button", { onClick: () => { if (!open) return; setRd(!rd); if (!x.seen) patchOne(g.id, y => ({ secrets: (y.secrets || []).map((z, i) => i === k ? Object.assign({}, z, { seen: true }) : z) })); }, className: "w-full text-left", style: { display: "block", padding: "12px 14px" } },
            h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } },
              h("span", { style: { fontFamily: SERIF, fontSize: fs(15.5), flex: 1 } }, open ? x.title : "？？？"),
              h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: open ? "#b9a6d6" : P.fog } }, "第" + cnNum(x.n) + unitZh(g) + (open ? (x.seen ? " · 看过了" : " · 能看了") : " · 还看不到"))),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: open ? "rgba(236,228,243,.7)" : P.fog, marginTop: 4, lineHeight: 1.55 } }, open ? (x.who || []).join("、") + (x.place ? " · " + x.place : "") + (rd ? "" : " · 点开看") : (x.hint || "条件还不够") + (gateZh(g, x) ? "（" + gateZh(g, x) + "）" : ""))),
          open && rd ? h("div", { style: { padding: "0 14px 14px" } }, (x.lines || []).map((l, i) => { const who = S(l.who), narr = !who || who === "旁白";
            return h("div", { key: i, style: { marginTop: 8, fontFamily: SERIF, fontSize: fs(14), lineHeight: 1.75, color: narr ? "rgba(236,228,243,.65)" : "#ece4f3", fontStyle: narr ? "italic" : "normal" } }, narr ? S(l.text) : [h("span", { key: "n", style: { color: "#c9b2ef", marginRight: 6 } }, who), S(l.text)]); })) : null); })));
    else if (sheet === "saves") sheetEl = sheetPage("读档", h("div", { "data-wk": "simsaves" },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "每一段刚写完、对话还没选的时候自动存一份，最多留 " + SNAP_MAX + " 份。读档就回到那一刻：那一段的对话可以重选，下一段可以重新排事再过。读之前的进度会另存一份「读档前」，后面的存档点也都留着，想回来就再读回去。读档本身不花调用，重过一段照常算一次。"),
      (g.snaps || []).slice().reverse().map((sn, ri) => { const k = (g.snaps || []).length - 1 - ri, latest = sn.n === (g.turn || 0) && ri === 0, touched = !!g.end || scenesOf(g).some(x => x && x.chosen != null), now = latest && !touched;
        return h("div", { key: k, "data-wk": "simsave", style: { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", marginBottom: 8, borderRadius: 14, background: P.paper, border: "1px solid " + (now ? P.gold : P.line) } },
          h("div", { style: { flex: 1, minWidth: 0 } },
            h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, sn.before ? "读档前 · 第" + cnNum(sn.n || 0) + unitZh(g) : sn.n ? "第" + cnNum(sn.n) + unitZh(g) + "刚写完" : "开局"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, (sn.gist || "") + " · " + new Date(sn.ts).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }))),
          now ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.gold } }, "就是现在") :
          h("button", { "data-wk": "simsaveload", onClick: () => { const go2 = () => { restoreSnap(g.id, k); setSheet(""); window.toast && toast("回到" + (sn.n ? "第" + cnNum(sn.n) + unitZh(g) : "开局") + "了"); };
              if (typeof requestAppConfirm === "function") requestAppConfirm("读这一档？", (sn.before ? "回到上次读档之前的进度。" : "回到" + (sn.n ? "第" + cnNum(sn.n) + unitZh(g) + "刚写完" : "开局") + "的时候。") + "现在的进度会另存成一份「读档前」，想回来再读它。", go2, "读档"); else go2(); },
            style: { padding: "6px 14px", borderRadius: 999, background: P.ink, color: "#f5eddc", fontFamily: F_BODY, fontSize: fs(12.5) } }, latest ? "重选这一段" : "读档")); }),
      (g.snaps || []).length ? null : h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, marginTop: 30 } }, "这一局是有存档点以前开的，过完下一段就有了")));
    else if (sheet === "route") { const br = bestRoute(g);
      sheetEl = sheetPage("结局分支", h("div", { "data-wk": "simroutes" },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.6, marginBottom: 12 } }, "这一局可能走到的几种结局。收尾时照条件满足得最多的那一条写；集到的结局会收进架子上的「结局图鉴」。"),
        (g.routes || []).map((rt, i) => { const pr = routeProgress(g, rt), got = g.end && g.end.route && g.end.route.name === rt.name, near = !g.end && br && br.i === i && pr.met > 0;
          return h("div", { key: i, "data-wk": "simroute", "data-on": got ? "1" : "0", style: { marginBottom: 10, padding: "12px 14px", borderRadius: 16, background: got ? "#2f2923" : P.paper, color: got ? "#f6ecd8" : P.ink, border: "1px solid " + (got ? P.gold : pr.done ? P.red : P.line) } },
            h("div", { style: { display: "flex", alignItems: "baseline", gap: 8 } },
              h("span", { style: { fontFamily: SERIF, fontSize: fs(16), flex: 1 } }, rt.name),
              got ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.gold } }, "这一局的结局") : pr.done ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.red } }, "条件都满足了") : near ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.gold } }, "目前离它最近") : null),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: got ? "rgba(246,236,216,.8)" : P.sub, marginTop: 4, lineHeight: 1.6 } }, done || got ? rt.desc : rt.hint),
            pr.total ? h("div", { style: { height: 4, borderRadius: 2, background: got ? "rgba(255,255,255,.15)" : "rgba(43,38,32,.08)", margin: "8px 0 6px", overflow: "hidden" } }, h("div", { style: { width: Math.round(pr.pct * 100) + "%", height: "100%", background: pr.done ? P.red : P.gold } })) : null,
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 } }, pr.conds.map((c, k) => h("span", { key: k, style: { fontFamily: F_BODY, fontSize: fs(11), padding: "2px 8px", borderRadius: 999, background: c.ok ? "rgba(168,67,47,.12)" : got ? "rgba(255,255,255,.08)" : "rgba(43,38,32,.06)", color: c.ok ? P.red : got ? "rgba(246,236,216,.7)" : P.fog } }, (c.ok ? "✓ " : "") + c.zh + (c.now != null && !c.ok ? "（现在 " + c.now + "）" : ""))))); }))); }
    // 一局的长图回顾（她 2026-12-13 可玩性第八样）：结局页本身就排成一张能存的长图——谁、什么世界、走到哪个结局、关键的几个选择、每个人的结局、年表；右上「存图」走公共那颗
    else if (sheet === "end" && g.end) sheetEl = sheetPage("结局", h("div", { "data-wk": "simend" },
      h("div", { "data-wk": "simrecaphead", style: { textAlign: "center", padding: "6px 0 2px" } },
        h("div", { style: { display: "flex", justifyContent: "center", marginBottom: 8 } }, [ME].concat((g.people || []).map(pp => pp.name)).slice(0, 6).map((nmx, i) => h("span", { key: nmx, style: { marginLeft: i ? -8 : 0 } }, h(Face, { src: avatarOf(props, nmx), name: nm(nmx), size: 34, ring: nmx === ME ? P.red : P.gold })))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, lineHeight: 1.5 } }, S(g.world).slice(0, 60) + " · 共 " + (g.turn || 0) + " " + unitZh(g))),
      h("div", { style: { textAlign: "center", margin: "6px 0 16px" } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.gold, letterSpacing: ".4em" } }, "终 章"), h("div", { style: { fontFamily: SERIF, fontSize: fs(22), color: P.ink, marginTop: 6 } }, g.title || ""),
        g.end.route ? h("div", { "data-wk": "simendroute", style: { display: "inline-block", marginTop: 10, padding: "6px 16px", borderRadius: 999, background: "#2f2923", color: "#f6ecd8", fontFamily: SERIF, fontSize: fs(14), letterSpacing: ".1em" } }, "结局 · " + g.end.route.name + (g.end.route.full ? "" : "（差一点）")) : null),
      g.end.epilogue ? paras(g.end.epilogue, true) : null,
      h("div", { style: { display: "flex", flexDirection: "column", gap: 10, margin: "16px 0" } },
        (g.end.me ? [{ name: ME, end: g.end.me }] : []).concat(g.end.endings || []).map((e, i) => h("div", { key: i, "data-wk": "simending", style: { display: "flex", gap: 12, padding: 12, borderRadius: 16, background: P.paper, border: "1px solid " + P.line } },
          h(Face, { src: avatarOf(props, S(e.name)), name: nm(S(e.name)), size: 40, ring: e.name === ME ? P.red : P.gold }),
          h("div", { style: { flex: 1 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(15), color: P.ink } }, nm(S(e.name))), h("div", { style: { fontFamily: SERIF, fontSize: fs(13.5), color: P.sub, lineHeight: 1.8, marginTop: 3 } }, S(e.end)))))),
      (g.choiceHist || []).length ? h("div", { "data-wk": "simkeychoices", style: { marginTop: 20 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(16), color: P.ink, marginBottom: 8, letterSpacing: ".1em" } }, "你的选择"),
        g.choiceHist.slice(-12).map((c, i) => h("div", { key: i, style: { display: "flex", gap: 8, fontFamily: F_BODY, fontSize: fs(12.5), lineHeight: 1.65, color: P.sub, marginBottom: 2 } },
          h("span", { style: { color: P.gold, flexShrink: 0, minWidth: 44 } }, "第" + cnNum(c.n) + unitZh(g)), h("span", null, (c.who ? "对" + c.who + "：" : "") + "「" + c.text + "」" + (c.ok === true ? " 成了" : c.ok === false ? " 没成" : ""))))) : null,
      (g.end.chronicle || []).length ? h("div", { "data-wk": "simchron", style: { marginTop: 20 } }, h("div", { style: { fontFamily: SERIF, fontSize: fs(16), color: P.ink, marginBottom: 10, letterSpacing: ".1em" } }, "年 表"),
        h("div", { style: { borderLeft: "1.5px solid " + P.gold, marginLeft: 6, paddingLeft: 16 } }, g.end.chronicle.map((c, i) => h("div", { key: i, style: { position: "relative", paddingBottom: 12 } },
          h("span", { style: { position: "absolute", left: -22, top: 6, width: 9, height: 9, borderRadius: "50%", background: P.red, boxShadow: "0 0 0 3px " + P.bg } }),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.gold } }, S(c.when)), h("div", { style: { fontFamily: SERIF, fontSize: fs(13.5), color: P.ink, lineHeight: 1.7 } }, S(c.line)))))) : null,
      h("button", { "data-wk": "simreplay", onClick: () => props.onReplay && props.onReplay(g), style: { display: "block", width: "100%", marginTop: 26, padding: "12px 0", borderRadius: 14, border: "1.5px dashed " + P.gold, fontFamily: SERIF, fontSize: fs(15), color: "#8a6a34", background: "rgba(251,247,238,.6)" } }, "同一个世界，再开一局"),
      // 进不进记忆由她定（她 2026-12-13「4 选择进不进记忆」）：点了才给这一局里每个人记一条，写明是一起玩过的一局，不当成真发生过
      h("button", { "data-wk": "simtostory", onClick: () => setSheet("story"), className: "active:opacity-80", style: { display: "block", width: "100%", marginTop: 22, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line, textAlign: "left" } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(14), color: P.ink } }, "整理成一篇"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 3, lineHeight: 1.55 } }, "把开局、每一段的经过和你做的选择、结局按顺序排成一篇，能复制、存成文件，或者放进别册。")),
      props.remember ? h("div", { "data-wk": "simremember", "data-on": g.remembered ? "1" : "0", style: { marginTop: 22, padding: "12px 14px", borderRadius: 14, background: P.paper, border: "1px solid " + P.line } },
        h("div", { style: { fontFamily: SERIF, fontSize: fs(14), color: P.ink } }, g.remembered ? "他们记得这一局了" : "让他们记得这一局"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 3, lineHeight: 1.55 } }, g.remembered ? "已经给每个人记了一条，写的是你们一起玩过的一局，聊天里可能会提起。要撤回去记忆库里删。" : "给这一局里每个人记一条记忆：你们一起玩过这一局、走到了哪个结局、他在里面的结局。记了以后聊天里他可能会提起。不点就不记。"),
        !g.remembered ? h("button", { "data-wk": "simrememberbtn", onClick: doRemember, className: "active:opacity-80", style: { marginTop: 10, padding: "6px 14px", borderRadius: 999, background: P.red, color: "#fff", fontFamily: F_BODY, fontSize: fs(12.5) } }, "记进记忆") : null) : null,
      (g.snaps || []).length ? h("button", { "data-wk": "simtosaves", onClick: () => setSheet("saves"), style: { display: "block", margin: "24px auto 0", fontFamily: SERIF, fontSize: fs(14), color: P.red } }, "不满意这个结局？读档回去重走 →") : null,
      h("button", { "data-wk": "simdel", onClick: del, style: { display: "block", margin: "18px auto 0", fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "删掉这一局")),
      typeof PhoneShotBtn === "function" ? h(PhoneShotBtn, { color: P.ink, name: (g.title || "模拟器") + "·结局" }) : null);

    return h("div", { "data-wk": "simpage", "data-part": "game", className: "h-full flex flex-col", style: { position: "relative", background: "linear-gradient(180deg,#f7e8e8,#efe2d6)", color: P.ink } }, STYLE_TAG,
      // 专属界面让开状态栏和底下横条（小窗里读不到安全区，模型写的 env() 是 0，关闭按钮会画进状态栏点不到）；让出来的那两条涂成界面自己的底色
      uiOn ? h("div", { style: { position: "absolute", inset: 0, background: uiBg || "#141218" } },
          h(GenView, { onBg: c => setUiBg(c), key: g.ui.length + "_" + (g.turn || 0) + (g.end ? "e" : ""), g, props, plan, busy, err, userName, onAct, onFail: uiFail, drawing }),
          // 三颗收成一颗小的（她 2026-12-13 截图：那三颗压在界面的输入框上）：点开才摆出来
          !barOpen ? h("button", { "data-wk": "simuibtn", "data-part": "more", onClick: () => setBarOpen(true), style: { position: "absolute", right: 6, bottom: "calc(env(safe-area-inset-bottom) + 70px)", zIndex: 5, width: 30, height: 30, borderRadius: 999, background: "rgba(30,26,22,.45)", color: "#fff", fontFamily: F_BODY, fontSize: fs(13), lineHeight: 1 } }, "⋯") :
          h("div", { "data-wk": "simuibar", onClick: () => setBarOpen(false), style: { position: "absolute", right: 6, bottom: "calc(env(safe-area-inset-bottom) + 70px)", display: "flex", gap: 6, zIndex: 5 } },
            sc0 ? h("button", { "data-wk": "simuibtn", "data-part": "scene", onClick: () => openScene(), style: { padding: "4px 9px", borderRadius: 999, background: "rgba(138,122,168,.9)", color: "#fff", fontFamily: F_BODY, fontSize: fs(10.5) } }, scs.every(x => x.chosen != null) ? "再看对话" : "看对话") : null,
            h("button", { "data-wk": "simuibtn", "data-part": "builtin", onClick: () => patchOne(g.id, () => ({ uiMode: "builtin" })), style: { padding: "4px 9px", borderRadius: 999, background: "rgba(30,26,22,.55)", color: "#fff", fontFamily: F_BODY, fontSize: fs(10.5) } }, "内置界面"),
            h("button", { "data-wk": "simuibtn", "data-part": "regen", onClick: genUI, disabled: !!busy, style: { padding: "4px 9px", borderRadius: 999, background: "rgba(30,26,22,.55)", color: "#fff", fontFamily: F_BODY, fontSize: fs(10.5) } }, busy === "ui" ? "在写…" : "换一套"),
            h("button", { "data-wk": "simuibtn", "data-part": "back", onClick: onBack, style: { padding: "4px 9px", borderRadius: 999, background: "rgba(30,26,22,.55)", color: "#fff", fontFamily: F_BODY, fontSize: fs(10.5) } }, "退出")))
      : h(React.Fragment, null, hud, stage, footer), sheetEl,
      sceneOpen && scs[si] ? h(SceneView, { key: si + (fresh ? "f" : ""), g, props, userName, si, fresh, onNext: () => setSi(si + 1), onJump: k => { setFresh(true); setSi(k); }, onClose: () => setSceneOpen(false) }) : null);
  }

  function Sim(props) {
    const [list, setList] = useState(() => { release(); return load(); }), [openId, setOpenId] = useState(""), [view, setView] = useState("shelf"), [busy, setBusy] = useState(false), [preset, setPreset] = useState(null), [manage, setManage] = useState(false);
    // 在架子上删一局（她 2026-12-13「再搞个删除一局」）：右上「管理」，每局右边出一个「删掉」，先问一次
    const delGame = x => { const ok = () => { save(load().filter(y => y.id !== x.id)); }; if (typeof requestAppConfirm === "function") requestAppConfirm("删掉《" + (x.title || "这一局") + "》？", "这一局的经过、对话、存档点都会删掉，删了找不回来；结局图鉴里收过的那张留着。", ok, "删掉"); else ok(); };
    // 同一个世界再开一局（她 2026-12-13 可玩性第九样）：世界那句、人照旧填好（都能改），上一局怎么收的当成这个世界流传的旧事
    const replay = g => { setPreset({ world: g.world, ids: g.charIds || [], unit: g.unit, maxTurns: g.maxTurns, withChat: !!g.withChat, maskId: g.maskId || "", loreIds: g.loreIds || [], legend: { title: g.title || "", route: g.end && g.end.route ? g.end.route.name : "", epilogue: S(g.end && g.end.epilogue).slice(0, 300), me: S(g.end && g.end.me).slice(0, 120), endings: ((g.end && g.end.endings) || []).map(e => S(e.name) + "：" + S(e.end)).join("；").slice(0, 300) } }); setOpenId(""); setView("new"); };
    useEffect(() => { const f = () => setList(load()); window.addEventListener("sim-changed", f); return () => { window.removeEventListener("sim-changed", f); release(); }; }, []);
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const userName = props.userName || "我";
    const back = () => { if (view !== "shelf") { setView("shelf"); setOpenId(""); } else props.onBack && props.onBack(); };
    const start = async cfg => {
      if (busy) return; setBusy(true);
      const g0 = { id: uid(), ts: Date.now(), world: cfg.world, unit: cfg.unit, maxTurns: cfg.maxTurns, charIds: cfg.ids, turn: 0, segs: [], used: [], wantUI: !!cfg.wantUI, withChat: !!cfg.withChat, maskId: cfg.maskId || "", loreIds: (cfg.loreIds || []).slice(0, 12), startAff: (() => { const o = {}; (cfg.ids || []).forEach(id => { const c = chars.find(x => x.id === id); if (c && cfg.aff && cfg.aff[id] != null && Number(cfg.aff[id]) !== 50) o[c.name] = clamp(Math.round(Number(cfg.aff[id])), 0, 100); }); return Object.keys(o).length ? o : null; })(), legend: cfg.legend || null };
      try {
        const d = await props.gen("open", g0, ctx => openInstruction(g0, ctx), SCHEMA_OPEN);
        if (!d || !Array.isArray(d.people)) throw new Error("这个世界没搭起来，再点一次试试");
        const names = cfg.ids.map(id => (chars.find(c => c.id === id) || {}).name).filter(Boolean);
        const stats = (Array.isArray(d.stats) ? d.stats : []).filter(s => s && S(s.name)).slice(0, 5).map((s, i) => ({ k: S(s.k) || "s" + i, name: S(s.name).slice(0, 8), v: clamp(Math.round(Number(s.v) || 50), 0, Number(s.max) || 100), max: Math.max(1, Math.round(Number(s.max) || 100)), end: !!s.end }));
        const people = d.people.filter(p => p && S(p.name)).map(p => ({ name: S(p.name), role: S(p.role), goal: S(p.goal), fear: S(p.fear), secret: S(p.secret), status: S(p.status), at: S(p.at) }));
        names.forEach(n => { if (!people.some(p => p.name === n)) people.push({ name: n, role: "", goal: "", fear: "", secret: "", status: "" }); });
        const g = Object.assign(g0, { title: S(d.title) || "模拟器", art: S(d.art).slice(0, 80), intro: S(d.intro), me: d.me || null, stats, people, rels: applyRels([], (Array.isArray(d.rels) ? d.rels : []).map(r => ({ a: r.a, b: r.b, d: r.v, note: r.note }))),
          scenes: (Array.isArray(d.scenes) ? d.scenes : d.scene ? [d.scene] : []).filter(y => y && Array.isArray(y.lines)).slice(0, 4), agenda: Array.isArray(d.agenda) ? d.agenda.map(S).filter(Boolean).slice(0, 6) : [], ideas: d.ideas && typeof d.ideas === "object" ? d.ideas : null, money: d.money && S(d.money.name) ? { name: S(d.money.name).slice(0, 8), v: Math.max(0, Math.round(Number(d.money.v) || 0)), start: Math.max(0, Math.round(Number(d.money.v) || 0)) } : null, shop: normShop(d.shop), trades: normTrades(d.trades), items: (Array.isArray(d.items) ? d.items : []).map(parseItem).filter(Boolean).slice(0, 4).map(it => Object.assign({ from: 0 }, it)), routes: (Array.isArray(d.routes) ? d.routes : []).filter(r => r && S(r.name)).slice(0, 6).map(r => ({ name: S(r.name).slice(0, 16), desc: S(r.desc), hint: S(r.hint), stats: Array.isArray(r.stats) ? r.stats : [], aff: Array.isArray(r.aff) ? r.aff : [], threads: Array.isArray(r.threads) ? r.threads : [] })), systems: Array.isArray(d.systems) ? d.systems.map(S).filter(k => SYS.indexOf(k) >= 0).slice(0, 5) : null, level: d.level && Array.isArray(d.level.stages) && d.level.stages.map(S).filter(Boolean).length > 1 ? { name: S(d.level.name).slice(0, 8) || "等级", stages: d.level.stages.map(S).filter(Boolean).slice(0, 8).map(x => x.slice(0, 8)), i: 0, xp: 0 } : null, quests: normQuests(d.quests, 0), dateIdeas: Array.isArray(d.dateIdeas) ? d.dateIdeas.filter(x => x && S(x.name) && S(x.idea)).map(x => ({ name: S(x.name), idea: S(x.idea).slice(0, 40) })) : [], date: null, schedule: normActs(d.schedule), week: [], factions: normFactions(d.factions), collect: d.collect && Array.isArray(d.collect.items) && d.collect.items.length ? { name: S(d.collect.name).slice(0, 12) || "收集", reward: S(d.collect.reward).slice(0, 80), items: d.collect.items.filter(x => x && S(x.name)).slice(0, 10).map(x => ({ name: S(x.name).slice(0, 10), hint: S(x.hint).slice(0, 40), got: false })) } : null, regions: Array.isArray(d.regions) ? d.regions.filter(r => r && S(r.name) && Array.isArray(r.nodes)).slice(0, 4) : [], spots: normSpots(d.spots), walked: [], at: "", places: (Array.isArray(d.places) ? d.places : []).map(S).filter(Boolean).slice(0, 12), deck: (Array.isArray(d.deck) ? d.deck : []).filter(e => e && S(e.t)).map(e => ({ t: S(e.t), desc: S(e.desc) })) });
        if (g.systems && !g.systems.length) g.systems = null;
        if (g.systems && g.systems.indexOf("money") < 0) { g.money = null; g.shop = []; g.trades = []; }
        if (g.systems && g.systems.indexOf("level") >= 0 && !g.level) g.systems = g.systems.filter(k => k !== "level");
        if (g.systems) { if (!g.schedule.length) g.systems = g.systems.filter(k => k !== "schedule"); if (!g.factions.length) g.systems = g.systems.filter(k => k !== "factions"); if (!g.collect) g.systems = g.systems.filter(k => k !== "collect"); }
        if (g.quests && g.quests.length) g.quests = fillReward(g.quests, g);
        // 起始好感照她定的（群友 2026-12-14）：0-100 折成关系那一套 -10 到 10，模型写的那条照这个改
        if (g.startAff) Object.keys(g.startAff).forEach(n => { const v = clamp(Math.round((Number(g.startAff[n]) - 50) / 5), -10, 10); const r = (g.rels || []).find(y => (y.a === ME && y.b === n) || (y.b === ME && y.a === n)); if (r) r.v = v; else (g.rels = g.rels || []).push({ a: ME, b: n, v, note: "" }); });
        if (g.regions.length) g.places = placesOf(g);
        { const home = g.regions.reduce((a, r) => a || ((r.nodes || []).find(n => n && n.kind === "住处") || {}).name, ""); g.at = S(home) || (g.places || [])[0] || ""; g.walkFrom = g.at; }
        g.snaps = [{ n: 0, ts: Date.now(), gist: "开局", state: snapOf(g) }];
        save([g].concat(load())); setOpenId(g.id); setView("game");
      } catch (e) { window.toast && toast("没开成：" + String(e && e.message || e).slice(0, 80)); }
      finally { setBusy(false); }
    };
    const g = openId ? list.find(x => x.id === openId) : null;
    // 这一局挑了面具的：名字、头像都换成那张面具的
    const mk = g && g.maskId ? (props.masks || []).find(m => m.id === g.maskId) : null;
    if (view === "game" && g) return h(Game, { key: g.id, g, props: Object.assign({}, props, { onReplay: replay }, mk ? { meAvatar: mk.avatar || "", userName: mk.name } : {}), userName: mk ? mk.name : userName, onBack: back });
    if (view === "new") return h("div", { "data-wk": "simpage", "data-part": "new", className: "h-full flex flex-col", style: pageStyle }, STYLE_TAG,
      h(Head, { zh: preset ? "同一个世界，再开一局" : "新开一局", onBack: () => { setPreset(null); back(); }, bg: "transparent", ink: P.ink }), h(NewGame, { key: preset ? "re" : "new", chars, onStart: start, busy, props, preset }));
    return h("div", { "data-wk": "simpage", "data-part": "shelf", className: "h-full flex flex-col", style: pageStyle }, STYLE_TAG,
      h(Head, { zh: "", onBack: back, bg: "transparent", ink: P.ink, right: list.length ? h("button", { "data-wk": "simmanage", "data-on": manage ? "1" : "0", onClick: () => setManage(v => !v), style: { fontFamily: F_BODY, fontSize: fs(13), color: manage ? P.red : P.sub, padding: "4px 6px" } }, manage ? "完成" : "管理") : null }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-16" },
        h("div", { "data-wk": "simhero", style: { textAlign: "center", padding: "18px 10px 6px" } },
          h("div", { style: { fontFamily: SERIF, fontSize: fs(26), color: P.ink, letterSpacing: ".32em", marginLeft: ".32em" } }, "模拟器"),
          h("div", { style: { width: 36, height: 2, background: P.red, margin: "10px auto" } }),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.sub, lineHeight: 1.75 } }, "挑几个人、写一个世界，日子一段一段往前过。", h("br"), "他们各有想要的东西，你不在的时候也照样动。")),
        h("button", { "data-wk": "simnew", onClick: () => { setPreset(null); setView("new"); }, className: "w-full active:opacity-80", style: { display: "flex", alignItems: "center", gap: 14, marginTop: 18, padding: "16px 16px", borderRadius: 18, border: "1.5px dashed " + P.gold, background: "rgba(251,247,238,.6)", textAlign: "left" } },
          h("span", { style: { width: 44, height: 44, borderRadius: "50%", background: P.ink, color: "#f5eddc", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontSize: fs(24), flexShrink: 0 } }, "＋"),
          h("span", null, h("div", { style: { fontFamily: SERIF, fontSize: fs(16), color: P.ink } }, "新开一局"), h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 3 } }, "修仙、宫斗、末世、开店……你来定"))),
        achList().length ? h("div", { "data-wk": "simachieve", style: { marginTop: 22 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, letterSpacing: ".3em", marginBottom: 8 } }, "结局图鉴 · " + achList().length),
          h("div", { style: { display: "flex", gap: 10, overflowX: "auto", paddingBottom: 4 } }, achList().map((a, i) => h("div", { key: i, "data-wk": "simachcard", style: { flexShrink: 0, width: 128, padding: "12px 12px 10px", borderRadius: 14, background: "linear-gradient(160deg,#2f2923,#463829)", color: "#f6ecd8", border: "1px solid " + P.gold } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(9.5), color: P.gold, letterSpacing: ".2em" } }, a.full ? "结 局" : "结局 · 差一点"),
            h("div", { style: { fontFamily: SERIF, fontSize: fs(15), margin: "6px 0 4px", lineHeight: 1.35 } }, a.name),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: "rgba(246,236,216,.7)", lineHeight: 1.45, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" } }, a.desc),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(10), color: P.gold, marginTop: 6, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, "《" + a.title + "》"))))) : null,
        list.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, letterSpacing: ".3em", margin: "24px 0 4px" } }, "卷 宗") : null,
        list.map(x => { const ppl = x.people || [], pct = x.end ? 100 : clamp(100 * (x.turn || 0) / (x.maxTurns || 1), 0, 100);
          return h("div", { key: x.id, style: { position: "relative" } }, h("button", { "data-wk": "simcard", onClick: () => { if (manage) return; setOpenId(x.id); setView("game"); }, className: "w-full text-left active:opacity-80",
            style: { position: "relative", display: "flex", marginTop: 12, borderRadius: 16, overflow: "hidden", background: P.paper, border: "1px solid " + P.line, boxShadow: "0 8px 20px -16px rgba(60,45,25,.6)" } },
            h("span", { style: { width: 52, flexShrink: 0, background: "linear-gradient(180deg,#3a322a,#231e19)", color: "#e9dcc2", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: SERIF, fontSize: fs(24) } }, S(x.title).slice(0, 1) || "局"),
            h("span", { style: { flex: 1, minWidth: 0, padding: "12px 14px" } },
              h("div", { style: { fontFamily: SERIF, fontSize: fs(16), color: P.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", paddingRight: x.end ? 46 : 0 } }, x.title || "模拟器"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, x.world),
              h("div", { style: { display: "flex", alignItems: "center", marginTop: 9 } },
                h("span", { style: { display: "flex" } }, ppl.slice(0, 5).map((p, i) => h("span", { key: p.name, style: { marginLeft: i ? -7 : 0 } }, h(Face, { src: avatarOf(props, p.name), name: p.name, size: 22 })))),
                h("span", { style: { flex: 1, height: 3, borderRadius: 2, background: "rgba(43,38,32,.08)", margin: "0 10px", overflow: "hidden" } }, h("span", { style: { display: "block", width: pct + "%", height: "100%", background: x.end ? P.gold : P.red } })),
                h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.sub, whiteSpace: "nowrap" } }, x.end ? "已收尾" : (x.turn || 0) + " / " + x.maxTurns + " " + unitZh(x)))),
            x.end ? h("span", { style: { position: "absolute", right: 12, top: 10, transform: "rotate(-12deg)", border: "1.5px solid " + P.red, color: P.red, borderRadius: 6, padding: "1px 6px", fontFamily: SERIF, fontSize: fs(12), letterSpacing: ".1em" } }, "终") : null),
            manage ? h("button", { "data-wk": "simcarddel", onClick: () => delGame(x), style: { position: "absolute", right: 10, top: 18, zIndex: 2, padding: "6px 14px", borderRadius: 999, background: P.red, color: "#fff", fontFamily: F_BODY, fontSize: fs(12.5), boxShadow: "0 4px 10px -6px rgba(0,0,0,.5)" } }, "删掉") : null); })));
  }
  window.SimApp = Sim;
  window.SimKit = { fillReward, qKey, affV, storyText, schemaTurn, addXp, normQuests, sysOn, regionsOf, placesOf, parseItem, hasItem, applyItems, applyChoice, secretOpen, snapOf, withSnap, restoreSnap, routeProgress, bestRoute, uiInstruction, pickHtml, withBridge, load, save, patchOne, applyRels, applyStats, drawEvent, deadBy, openInstruction, turnInstruction, endInstruction, SCHEMA_OPEN, SCHEMA_TURN, SCHEMA_END };
})();
