// ============================================================
// 近在指尖（自带的，她 2026-12-28「你觉得我的指尖要不要做成正式功能」「可以」）
//   画面和玩法就是造物集那一份（js/fingertip-app.js，照 造物集作品/近在指尖.html 写出来的），仍在造物集的小窗里跑；
//   不一样的只有两处：自带的（人人都有、不能改代码不能删），存法拆开——
//     x_mkFtKeys＝存了哪几格；x_mkFt_<格名>＝那一格。十几个人几十张图不再挤在一格里（她：「我十几个角色每个生成几十张图」）。
//   开机就装这一份小的：主屏图标、角色档案里的立绘要用；大的那份进去才装。
// ============================================================
(function (g) {
  "use strict";
  const ID = "ft", KEYS = "x_mkFtKeys", K = k => "x_mkFt_" + k, S = v => String(v == null ? "" : v);
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17.500 11V5.500a2.500 2.500 0 0 0-2.500-2.500H7a2.500 2.500 0 0 0-2.500 2.500v13A2.500 2.500 0 0 0 7 21h3.500"/><circle cx="11" cy="8.800" r="2.300"/><path d="M7.600 16.200c.3-2 1.600-3 3.400-3"/><path d="M16.900 21.200c-2.500-1.600-3.800-2.900-3.800-4.300 0-1.200.9-2 2-2 .8 0 1.400.4 1.800 1.100.4-.7 1-1.100 1.800-1.100 1.100 0 2 .8 2 2 0 1.400-1.300 2.700-3.800 4.300z"/></svg>';
  const card = () => ({ id: ID, builtin: 1, name: "近在指尖", desc: "给TA一张立绘，伸手去碰：头发、脸、耳朵、手，碰哪儿、怎么碰，反应都不一样", icon: ICON, hue: 340, home: true, src: "mine", ts: 1 });
  // 名片清单里没有它就补一张（不落盘，等它自己被改到才跟着存）；名字、图标、自带这几样照这份的
  const withCard = l => { l = (Array.isArray(l) ? l : []).filter(x => x && x.id); const c = card(), i = l.findIndex(x => x.id === ID); return i < 0 ? l.concat(c) : l.map(x => x.id === ID ? Object.assign({}, x, { builtin: 1, name: c.name, desc: c.desc, icon: c.icon, hue: c.hue }) : x); };
  const keys = () => { const v = loadJSON(KEYS, []); return Array.isArray(v) ? v : []; };
  const get = k => { const v = loadJSON(K(k), null); return v === undefined ? null : v; };
  function set(k, v) { const l = keys(); if (v === undefined || v === null) { if (l.includes(k)) saveJSON(KEYS, l.filter(x => x !== k)); dropStored(K(k)); return true; } if (saveJSON(K(k), v) === false) return false; return l.includes(k) || saveJSON(KEYS, l.concat(k)) !== false; }
  const all = () => { const o = {}; keys().forEach(k => { const v = get(k); if (v !== null) o[k] = v; }); return o; };
  const clear = () => { keys().forEach(k => dropStored(K(k))); dropStored(KEYS); };
  // 一个人的立绘：[{ name, now 正摆着的, img 图库里的记号, faces: [{ name, img }] }]，没画过是空的
  const ref = k => { const m = /^qiu-img:(mk_img_\w+)$/.exec(S(k && get("img:" + k))); return m ? m[1] : ""; };
  function looksOf(id) { const p = get("p:" + id); return (p && Array.isArray(p.looks) ? p.looks : []).map(l => l && { id: S(l.id), name: S(l.name), occ: [...new Set(p.looks.filter(x => x && (x.g || x.id) === (l.g || l.id)).flatMap(x => Array.isArray(x.occ) ? x.occ : []))], now: l.id === p.look, img: ref(l.img), faces: Object.keys(l.faces || {}).map(n => ({ name: n, img: ref(l.faces[n]) })).filter(x => x.img) }).filter(l => l && l.img); }
  // ───────── 别处用立绘（她 2026-12-28「都可以，但是 234 这种搞个开关」）─────────
  //   x_lookLinks：{ 角色 id: { call 通话, chat 聊天背景, meet 见面背景, mind 心情和指尖互通 } }；通话没设过算开，另外三样没设过算关
  const LINKS = "x_lookLinks", links = id => { const v = Object.assign({ call: true, chat: false, meet: false, mind: false }, (loadJSON(LINKS, {}) || {})[id]); if (v.room == null) v.room = v.chat; return v; };
  //   另外几格：<地方>L 固定用哪一身（空着就跟着指尖和行程）；y 露哪一段（0 最上面）、z 放大多少，聊天、小房间、见面共用
  const setLink = (id, k, v) => { const all = Object.assign({}, loadJSON(LINKS, {})); all[id] = Object.assign({}, all[id], { [k]: typeof v === "boolean" ? v : v || "" }); saveJSON(LINKS, all); try { g.dispatchEvent(new Event("looklinks")); } catch (e) {}
    // 「TA 知道你在指尖做了什么」用的就是造物集那份名单
    if (k === "mind") { const l = withCard(loadJSON("x_makerApps", [])); saveJSON("x_makerApps", l.map(a => a.id !== ID ? a : Object.assign({}, a, { tell: v ? [...new Set((a.tell || []).concat(id))] : (a.tell || []).filter(x => x !== id) }))); } };
  // 心情那个词 → 指尖里的哪种表情；先认她自己起名的，没画过就找近的，再没有就是平时那张
  const MOOD = [["不高兴", /不(?:太|怎么|是很)?(?:开心|高兴|爽|耐烦|悦)|生气|怒|火大|恼|烦|闷|醋|冷淡|冷漠|赌气|别扭|憋|嫉妒|较劲/], ["困", /困|倦|累|疲|乏|睡|没精神/], ["委屈", /委屈|难过|伤心|低落|失落|失望|沮丧|想哭|脆弱|酸|不安|害怕|落寞|孤单|自责|愧疚/], ["羞", /羞|脸红|脸热|不好意思|心动|悸动|慌|局促|窘|难为情/], ["坏笑", /得意|坏|逗|调侃|狡|促狭|玩味|撩|戏谑|恶作剧|嘚瑟|兴味/], ["惊讶", /惊|愣|意外|错愕|懵|诧|震/], ["看别处", /走神|心不在焉|出神|沉思|复杂|纠结|犹豫|嘴硬|敷衍|回避|心虚|迷茫/], ["委屈", /黏|撒娇|依赖|舍不得|想念|思念|想你|渴望/], ["笑", /开心|高兴|愉|快乐|甜|满足|幸福|雀跃|欣|期待|兴奋|好笑|温柔|柔软|宠|安心|轻快|欢|暖/], ["闭眼", /沉醉|放松|惬意|舒服/]];
  const NEAR = { "羞": ["看别处", "笑"], "坏笑": ["笑"], "委屈": ["不高兴"], "不高兴": ["委屈", "看别处"], "困": ["闭眼"], "闭眼": ["困"], "看别处": ["羞"], "惊讶": [] };
  const faceOf = w => { const m = S(w) && MOOD.find(x => x[1].test(S(w))); return m ? m[0] : ""; };
  // 说出口的那句露出来的神情（通话用）：只认很明显的
  const cueOf = s => { s = S(s); return /哈哈|噗|笑死|嘿嘿/.test(s) ? "笑" : /困了|好困|呵欠|哈欠|想睡/.test(s) ? "困" : /^\s*(?:哼|啧)|烦死|气死/.test(s) ? "不高兴" : /什么[?？!！]|真的假的|(?:诶|欸|啊)[?？!！]/.test(s) ? "惊讶" : ""; };
  // 这会儿在干嘛 → 哪一类场合（她给每一身标的，见指尖的打扮页）。只看行程上那一段写了什么，不花调用；说不准就空着，照平时穿的来
  const OCC = [["睡觉", /睡觉|入睡|就寝|午睡|睡前|晚安/], ["运动", /健身|跑步|晨跑|夜跑|打球|篮球|足球|羽毛球|网球|游泳|训练|瑜伽|锻炼|爬山|徒步|骑行|拳/], ["上班上学", /上班|工作|会议|开会|公司|办公|加班|上课|课堂|学校|教室|图书馆|自习|实验|值班|门诊|手术|查房|拍摄|录音|录制|排练|客户|店里|出差|局里|开庭/], ["见你", /约会|赴约/], ["出门", /路上|地铁|公交|开车|咖啡|餐厅|饭店|聚餐|聚会|酒吧|超市|商场|逛|散步|公园|电影|展|街|旅行|机场|车站|朋友|买菜/], ["在家", /家|起床|洗漱|做饭|早餐|休息|沙发|卧室|阳台|客厅|打扫|洗澡/]];
  //   她自己加的（她 2026-12-28「照行程再加点可以自定义的」）存在指尖的 set 里：occ＝[{ n 名字, w 认哪些词, h [几点, 几点] TA 那边 }]，occw＝{ 哪一类: [她教过的词] }
  //   先后：睡着 → 自己加的词 → 教过的词 → 自己加的钟点 → 自带的
  const occOf = (txt, asleep, hour) => { if (asleep === true) return "睡觉"; const t = S(txt), set = get("set") || {}, mine = (Array.isArray(set.occ) ? set.occ : []).filter(x => x && x.n), hit = l => (Array.isArray(l) ? l : []).some(w => S(w).trim() && t.includes(S(w).trim()));
    const a = t && mine.find(x => hit([x.n].concat(x.w || []))); if (a) return a.n; const T = set.occw && typeof set.occw === "object" ? set.occw : {}, b = t && Object.keys(T).find(k => hit(T[k])); if (b) return b;
    const c = Number.isFinite(hour) && mine.find(x => Array.isArray(x.h) && x.h[0] !== x.h[1] && (x.h[0] < x.h[1] ? hour >= x.h[0] && hour < x.h[1] : hour >= x.h[0] || hour < x.h[1])); if (c) return c.n; const y = t && OCC.find(z => z[1].test(t)); return y ? y[0] : ""; };
  const occNow = id => { try { const v = g.__lookNow && g.__lookNow(id); return v ? occOf(v.text, v.asleep, v.hour) : ""; } catch (e) { return ""; } };
  const wearing = (l, occ) => { const fit = occ ? l.filter(x => x.occ.includes(occ)) : []; return fit.find(x => x.now) || fit[0] || l.find(x => x.now) || l[0]; };
  // 复杂的心情（她 2026-12-28「委屈黏人之类的或者更复杂的」）：让TA回话时顺手从画过的表情里挑一个，照自己的性子；同一个词挑过一次就记着，别处写的心情没挑时照用
  const WORDS = "x_lookWords";
  const facesOf = id => [...new Set(looksOf(id).flatMap(l => l.faces.map(f => f.name)))];
  function faceSpec(id) { const v = links(id), fs = v.call || v.chat || v.room || v.meet || v.mind ? facesOf(id) : []; return fs.length ? "mood 里再写一格 face：这一刻脸上最像下面哪一个，原样抄那个词。照你自己的性子来，心里怎样和脸上露不露是两回事；都不像就写「平时」。可选：" + fs.join("、") + "、平时。" : ""; }
  function learn(id, m) { if (!m || !S(m.face).trim()) return m; const f = S(m.face).trim(); if (f !== "平时" && !facesOf(id).includes(f)) { const o = Object.assign({}, m); delete o.face; return o; } const w = S(m.label).trim(); if (w && w.length <= 20) { const all = Object.assign({}, loadJSON(WORDS, {})), mine = Object.assign({}, all[id]); delete mine[w]; mine[w] = f; const ks = Object.keys(mine); ks.slice(0, Math.max(0, ks.length - 80)).forEach(k => delete mine[k]); all[id] = mine; saveJSON(WORDS, all); } return Object.assign({}, m, { face: f }); }
  const faceNow = (id, word) => { const m = (loadJSON("x_moods", {}) || {})[id], w = S(word); return m && S(m.label || m) === w && S(m.face) || ((loadJSON(WORDS, {}) || {})[id] || {})[w] || ""; };
  function faceKey(id, word, cue, occ, fix) { const l = looksOf(id), look = fix && l.find(x => x.id === fix) || wearing(l, occ); if (!look) return ""; if (!cue) { const f = faceNow(id, word); if (f === "平时") return look.img; const x = f && look.faces.find(y => y.name === f); if (x) return x.img; if (f && !faceOf(word)) word = f; } const has = n => (look.faces.find(f => f.name === n) || {}).img, own = S(word) && look.faces.find(f => !MOOD.some(m => m[0] === f.name) && (f.name === S(word) || S(word).includes(f.name))); if (!cue && own) return own.img;
    const want = cue || faceOf(word); for (const n of want ? [want].concat(NEAR[want] || []) : []) if (has(n)) return has(n); return look.img; }
  const moodWord = id => { const m = (loadJSON("x_moods", {}) || {})[id]; return S(m && (m.label || m)); };
  g.Fingertip = { occOf, occNow, facesOf, faceSpec, learn, links, setLink, faceOf, cueOf, faceKey, moodWord, ID, card, withCard, keys, get, set, all, clear, looksOf };

  if (typeof React === "undefined" || !React.useState) return;
  // 开着、画过才有：返回这会儿该用的那张的地址。word＝心情（不给就现读），cue＝这句话露出来的神情
  g.useLook = function useLook(id, kind, word, cue) { const [, bump] = React.useState(0); React.useEffect(() => { const on = () => bump(n => n + 1); g.addEventListener("looklinks", on); return () => g.removeEventListener("looklinks", on); }, []);
    const on = !!id && links(id)[kind], w = word == null && on ? moodWord(id) : S(word), occ = !on ? "" : kind === "meet" ? "见你" : occNow(id), f = on ? faceNow(id, w) : "", fix = on ? links(id)[kind + "L"] : "", k = React.useMemo(() => on ? faceKey(id, w, cue, occ, fix) : "", [on, id, w, cue, occ, f, fix]); return useIdbImgUrl(k || null) || ""; };
  // 铺在聊天、小房间、见面底下的那张（她 2026-12-29 截图「背景会被挡住」：顶栏和 NOW 条正好盖住脸）：
  //   清楚的那张只摆在「顶上那几条底下、输入栏上面」，露哪一段、放多大她能调；两头让一张糊的垫着，半透明的条后面不露白
  g.LookBg = function LookBg({ img, id, veil }) { const ref = React.useRef(null), [box, setBox] = React.useState(null), v = links(id);
    React.useLayoutEffect(() => { const me = ref.current, root = me && me.parentElement; if (!root) return; let ro = null, dead = false;
      const go = () => { if (dead) return; const R = root.getBoundingClientRect(); if (R.height < 200) return; const ks = [...root.children].filter(e => e !== me && !/^(absolute|fixed)$/.test(getComputedStyle(e).position)), b = ks.find(e => e.getAttribute("data-wk") === "body") || ks.find(e => /(^| )flex-1( |$)/.test(e.className)), i = ks.indexOf(b); if (i < 0) return;
        const k = R.height / root.offsetHeight || 1, top = Math.round(Math.max(0, ...ks.slice(0, i).map(e => (e.getBoundingClientRect().bottom - R.top) / k))), low = ks.slice(i + 1).map(e => e.getBoundingClientRect()).filter(r => r.height > 4).map(r => (r.top - R.top) / k), h = Math.round((low.length ? Math.min(...low) : root.offsetHeight) - top);
        // 键盘弹出来那会儿变矮了不跟着缩，不然图一跳一跳的
        setBox(o => { const n = { top: Math.min(top, root.offsetHeight * .5), h: Math.max(h, 160), w: root.offsetWidth }; if (o && o.w === n.w && o.top === n.top && n.h < o.h) return o; return o && o.w === n.w && o.top === n.top && o.h === n.h ? o : n; }); };
      go(); const t = setTimeout(go, 400); try { ro = new ResizeObserver(go); ro.observe(root); [...root.children].forEach(e => e !== me && ro.observe(e)); } catch (e) {} return () => { dead = true; clearTimeout(t); if (ro) ro.disconnect(); }; }, [img]);
    const y = v.y == null || v.y === "" ? 0 : Number(v.y) || 0, z = Number(v.z) || 100, h = React.createElement, fit = { position: "absolute", left: 0, width: "100%", objectFit: "cover" }, b = box || { top: 0, h: "100%" };
    return h("div", { ref, "aria-hidden": "true", "data-wk": "lookbg", style: { position: "absolute", inset: 0, zIndex: -1, overflow: "hidden", pointerEvents: "none" } }, h("img", { src: img, alt: "", style: Object.assign({}, fit, { inset: "-40px", width: "calc(100% + 80px)", height: "calc(100% + 80px)", objectPosition: "50% 0", filter: "blur(24px)" }) }),
      h("div", { style: { position: "absolute", left: 0, right: 0, top: b.top, height: b.h, overflow: "hidden" } }, h("img", { src: img, alt: "", style: Object.assign({}, fit, { top: 0, height: "100%", objectPosition: "50% " + y + "%", transform: z > 100 ? "scale(" + z / 100 + ")" : "none", transformOrigin: "50% " + y + "%" }) })),
      veil ? h("div", { style: { position: "absolute", inset: 0, background: "rgba(255,252,247," + veil / 100 + ")" } }) : null); };
  // 开关那几行：聊天设置的背景一节、角色档案的立绘一栏，同一份
  const Pick = ({ k, on, zh, onTap, t }) => { const u = useIdbImgUrl(k || null); return React.createElement("button", { "data-wk": "castlook", "aria-pressed": String(on), "aria-label": zh, onClick: onTap, className: "active:opacity-70", style: { flexShrink: 0, width: 58, padding: 0, border: "none", background: "transparent", textAlign: "center" } },
    React.createElement("span", { style: { display: "grid", placeItems: "center", width: 58, height: 76, borderRadius: 10, background: t.line + (u ? " url(" + u + ") 50% 14% / cover" : ""), boxShadow: on ? "0 0 0 2.5px " + t.accent : "none", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.35, color: t.sub } }, k ? null : "跟着走"), k ? React.createElement("span", { style: { display: "block", marginTop: 4, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", lineHeight: 1.3, color: on ? t.ink : t.fog, overflowWrap: "anywhere" } }, zh) : null); };
  const Peek = ({ id, k, t, v }) => { const u = useIdbImgUrl(k || null), y = Number(v.y) || 0, z = Number(v.z) || 100; return React.createElement("div", { style: { flexShrink: 0, width: 104, height: 150, borderRadius: 12, overflow: "hidden", background: t.line, position: "relative" } }, u ? React.createElement("img", { src: u, alt: "", style: { width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% " + y + "%", transform: "scale(" + z / 100 + ")", transformOrigin: "50% " + y + "%" } }) : null); };
  g.LookLinks = function LookLinks({ id, only }) { const t = useTheme(), [, bump] = React.useState(0), h = React.createElement, v = links(id), l = looksOf(id); if (!l.length) return null; const put = (k, x) => { setLink(id, k, x); bump(n => n + 1); }, txt = (s, c, z) => ({ fontFamily: F_BODY, fontSize: "calc(" + s + "px * var(--app-fs, 1))", lineHeight: 1.6, color: c, marginTop: z || 0 });
    const rows = [["call", "通话时用立绘", "打电话铺满整页，跟着心情和说的话换表情，小房间里打的也算。这个人单独设过通话背景的，用那张。"], ["chat", "聊天背景用立绘", "TA 心情变了，背景上的表情跟着变。开着的时候，原来设的背景图先收着。"], ["room", "小房间背景用立绘", "这个人的每一间小房间。没动过这一颗，就跟聊天背景一样。"], ["meet", "见面时用立绘", "线下那一页的背景换成 TA，表情跟着心情。开着的时候，场景图先收着。"], ["mind", "心情和近在指尖互通", "聊天里闹着别扭，去指尖碰 TA 也是那个脸色；在指尖哄好了、牵过手，回来 TA 心里有数。"]].filter(x => !only || only.includes(x[0]));
    const slide = (k, zh, lo, hi, d, u) => h("div", { key: k, style: { marginTop: 10 } }, h("div", { className: "flex items-baseline justify-between" }, h("span", { style: txt(12.5, t.ink) }, zh), h("span", { style: txt(11, t.fog) }, (Number(v[k]) || d) + u)), h("input", { type: "range", "aria-label": zh, min: lo, max: hi, step: 1, value: Number(v[k]) || d, onChange: e => put(k, String(e.target.value)), style: { display: "block", width: "100%", margin: "12px 0 16px", accentColor: t.accent } }));
    return h("div", { "data-wk": "looklinks" }, rows.map(([k, zh, sub]) => h("div", { key: k, style: { paddingTop: 14 } }, h("div", { className: "flex items-center justify-between", style: { gap: 14 } }, h("div", { style: { minWidth: 0 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.sub } }, zh), h("div", { style: txt(11.5, t.fog, 2) }, sub)), h(Toggle, { on: !!v[k], onChange: () => put(k, !v[k]) })),
        v[k] && k !== "mind" && l.length > 1 ? h("div", { style: { display: "flex", alignItems: "flex-start", gap: 9, overflowX: "auto", padding: "10px 3px 4px", margin: "0 -3px" } }, h(Pick, { t, k: "", zh: "跟着指尖和行程走", on: !l.some(x => x.id === v[k + "L"]), onTap: () => put(k + "L", "") }), l.map(x => h(Pick, { key: x.id, t, k: x.img, zh: x.name || "这一身", on: v[k + "L"] === x.id, onTap: () => put(k + "L", x.id) }))) : null)),
      (v.chat || v.room || v.meet) && !only ? h("div", { style: { display: "flex", gap: 16, alignItems: "center", marginTop: 16 } }, h(Peek, { id, t, v, k: (l.find(x => x.id === (v.chat ? v.chatL : v.room ? v.roomL : v.meetL)) || l.find(x => x.now) || l[0]).img }), h("div", { style: { flex: 1, minWidth: 0 } }, slide("y", "露哪一段（往右往下）", 0, 100, 0, " %"), slide("z", "放大", 100, 220, 100, " %"), h("div", { style: txt(11, t.fog, 4) }, "聊天、小房间、见面都照这个摆，从顶栏底下开始，不会再盖住脸。"))) : null); };
  // ───────── 角色档案里的「立绘」 ─────────
  const h = (...a) => React.createElement(...a), fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const Thumb = ({ k, on, label, big, onTap, t }) => { const u = useIdbImgUrl(k); return h("button", { "data-wk": "castlook", "aria-label": label, onClick: () => onTap(u), className: "active:opacity-70", style: { flexShrink: 0, width: big ? 96 : 64, padding: 0, border: "none", background: "transparent", textAlign: "center" } },
    h("span", { style: { display: "block", width: "100%", aspectRatio: "3 / 4", borderRadius: 11, background: t.line + (u ? " url(" + u + ") 50% 14% / cover" : ""), boxShadow: on ? "0 0 0 2.5px " + t.accent : "none" } }), h("span", { style: { display: "block", marginTop: 6, fontFamily: F_BODY, fontSize: fs(12), lineHeight: 1.35, color: on ? t.ink : t.sub, overflowWrap: "anywhere" } }, label)); };
  g.CastLooks = function CastLooks({ id, name }) {
    const t = useTheme(), [list] = React.useState(() => looksOf(id)), [at, setAt] = React.useState(() => Math.max(0, looksOf(id).findIndex(x => x.now))), [see, setSee] = React.useState(null);
    const go = () => requestAppConfirm("去近在指尖？", "这一页改了还没存的会丢，先点右上角「存档」。", () => { g.__openSub = { screen: "maker", sub: ID }; g.__goScreen("maker"); }, "去", null, { danger: false }), cur = list[at], row = { display: "flex", gap: 10, overflowX: "auto", padding: "4px 3px 6px", margin: "0 -3px" };
    const link = zh => h("button", { "data-wk": "castlookgo", onClick: go, className: "active:opacity-60", style: { minHeight: 44, padding: 0, border: "none", background: "transparent", color: t.accent, fontFamily: F_BODY, fontSize: fs(13.5) } }, zh);
    if (!list.length) return h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 1.6 } }, "还没给" + (name || "TA") + "画过立绘。", h("br"), link("去近在指尖画"));
    return h("div", { "data-wk": "castlooks" }, h("div", { style: row }, list.map((l, i) => h(Thumb, { key: l.img, t, k: l.img, big: true, on: i === at, label: l.name || "第 " + (i + 1) + " 身", onTap: u => { if (i === at) u && setSee(u); else setAt(i); } }))),
      cur.faces.length ? [h("div", { key: "n", style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog } }, "这一身的表情"), h("div", { key: "f", style: row }, cur.faces.map(f => h(Thumb, { key: f.img, t, k: f.img, label: f.name, onTap: u => u && setSee(u) })))] : null,
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, lineHeight: 1.6 } }, "点一下选这一身，再点看大图。"), h(g.LookLinks, { id }), link("去近在指尖"), see ? h(ImageViewer, { items: [{ src: see }], at: 0, zoomable: true, onClose: () => setSee(null) }) : null); };
})(window);
