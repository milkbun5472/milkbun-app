// ============================================================
// 冰箱（fridge）—— 情侣空间里的一台冰箱（她 2026-12-05 拍板）
//   · 一对一台：x_fridge = { [charId]: { cfg, items, dishes, lastRefresh, img } }，随云同步
//   · TA 隔一阵往里补东西、吃掉一些（跟情书同一套不定期算法：频率 × 按上次时间定的稳定随机，没有三天地板）；
//     也能手动「看看 TA 又放了什么」
//   · 她自己能放东西进去（记成她放的）
//   · 做饭：TA 看着冰箱里全部东西挑几样做一道菜——菜名、做法和成色（做得好不好照 TA 的手艺）、TA 自己尝一口的评价；
//     用掉的东西从冰箱里拿走。做好的能发回聊天、能画一张
//   · 冰箱里面也能画一张
// 模型那几枪都在这个文件里（runProbe / generateSelfieImage 是全局的）；线路、上下文、发回聊天由 app.js 递进来（fridgeProps）
// ============================================================
(function () {
  const KEY = "x_fridge";
  const loadAll = () => { const v = loadJSON(KEY, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  const saveAll = v => saveJSON(KEY, v);
  const DEF_CFG = { auto: false, freqDays: 3, freqRandom: false };   // 她 2026-12-05：设置里的开关默认都关
  const ITEM_MAX = 40, DISH_MAX = 30;
  const uid = p => (p || "f_") + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const S = v => String(v == null ? "" : v).trim();
  const one = (charId) => { const all = loadAll(); const r = all[charId] || {}; return { cfg: Object.assign({}, DEF_CFG, r.cfg || {}), items: Array.isArray(r.items) ? r.items : [], dishes: Array.isArray(r.dishes) ? r.dishes : [], lastRefresh: Number(r.lastRefresh) || 0, lastLine: r.lastLine || "", img: r.img || "" }; };
  // 存档不写在 setState 的 updater 里（同胶囊 2026-10-01 那条）：页面关了也要存得上
  const patch = (charId, fn) => { const all = loadAll(); const cur = one(charId); const next = Object.assign({}, cur, fn(cur) || {}); all[charId] = next; saveAll(all); try { window.dispatchEvent(new CustomEvent("fridge-changed", { detail: { charId } })); } catch (e) {} return next; };
  const tx = v => (typeof transShow === "function" ? transShow(v) : v);   // TA 写的字一律过公共翻译出口

  // 到没到该刷新的时候：跟情书同一套（freqDays；freqRandom 时按上次时间定的稳定随机 0.7～1.3 倍），没有三天地板
  function due(charId, now) {
    const f = one(charId); if (!f.cfg.auto) return false;
    const freq = Math.max(0.5, Number(f.cfg.freqDays) || 3);
    if (!f.lastRefresh) return true;
    const days = ((now || Date.now()) - f.lastRefresh) / 86400000;
    const r = (f.lastRefresh % 1000) / 1000;
    const threshold = f.cfg.freqRandom ? freq * (0.7 + r * 0.6) : freq;
    return days >= threshold;
  }

  // 数量（她 2026-12-05「根据人设合理数量的食材…已有的食材添加减少」）：n 是多少、unit 是单位（个、盒、g、根……）。
  //   老存档没有 n 的当 1；减到 0 才从冰箱里拿走
  const num = v => { const x = Number(v); return isFinite(x) && x > 0 ? Math.round(x * 10) / 10 : 0; };
  const qtyOf = x => { const n = x && x.n != null ? num(x.n) : 1; return n + (x && x.unit ? String(x.unit) : ""); };
  const listText = (items, uName, cName) => items.length
    ? items.map(x => "· " + x.name + " " + qtyOf(x) + (x.by === "me" ? "（" + uName + "放的）" : "") + (x.note ? "：" + x.note : "")).join("\n")
    : "（空的）";
  const sameName = (a, b) => S(a).replace(/\s+/g, "") === S(b).replace(/\s+/g, "");
  // 按名字改数量：delta 加减（负数是吃掉／用掉），减到 0 就拿走
  const bump = (items, name, delta) => items.map(x => sameName(x.name, name) ? Object.assign({}, x, { n: Math.round(((x.n != null ? num(x.n) : 1) + delta) * 10) / 10 }) : x).filter(x => !(x.n != null && x.n <= 0));

  // TA 往冰箱里补一回：吃掉／用掉一些、买回来一些。走后台线路
  async function refresh(char, o) {
    if (!char || !o || !o.route || typeof runProbe !== "function") return false;
    const f = one(char.id), uName = o.uName || "她", live = !!o.together;
    const d = await runProbe(o.route, o.ctx, {
      instruction: "推演「" + char.name + "」" + (live ? "和" + uName + "两个人一起用的那台冰箱" : "家里的冰箱") + "这几天的变化：TA 吃掉、用掉、扔掉了哪些，又买回来、带回来什么。\n"
        + "现在冰箱里有：\n" + listText(f.items, uName, char.name) + "\n"
        + "要求：买什么照 TA 的口味、身份、手头的钱和这几天在做的事来；有一两样能看出 TA 最近的状态或在想着" + uName + "（她爱吃的、给她留的）就更好，别样样都扣到她身上。"
        + uName + "放的东西 TA 可以吃，吃了就算减掉。"
        + "数量照 TA 这个人来：一个人随便对付的买得少，会做饭的、饭量大的、有钱的、要给她做饭的买得多；鸡蛋论个、牛奶论盒、肉论克，单位照常识。"
        + "change 是已有的东西数量变了：吃掉／用掉一部分写负数，又买了同一样写正数（name 照冰箱里写）；吃光了就把剩下的全减掉。"
        + "add 是这回新放进来的（冰箱里原来没有的），样数和多少都照 TA 这几天的日子定，别每回都一样多；总样数别超过 " + ITEM_MAX + "。"
        + "每样新东西配一句 note：TA 放进去时心里那句话，照 TA 说话的样子，十几个字以内；不写就空着。line 是这一回冰箱的变化一句话总结（给她看的，第三人称）。",
      schemaHint: "{\"change\":[{\"name\":\"已有的东西\",\"delta\":-2}],\"add\":[{\"name\":\"东西\",\"n\":6,\"unit\":\"个\",\"note\":\"放进去时心里那句\"}],\"line\":\"这回冰箱的变化\"}",
      logFrom: "冰箱·补货"
    });
    const changes = (Array.isArray(d && d.change) ? d.change : []).filter(x => x && S(x.name) && isFinite(Number(x.delta)));
    const eaten = (Array.isArray(d && d.eaten) ? d.eaten : []).map(S);   // 老格式：整样吃光
    const adds0 = (Array.isArray(d && d.add) ? d.add : []).map(x => ({ id: uid("fi_"), name: S(x && x.name).slice(0, 30), n: num(x && x.n) || 1, unit: S(x && x.unit).slice(0, 6), note: S(x && x.note).slice(0, 60), by: "char", ts: Date.now() })).filter(x => x.name).slice(0, 12);
    patch(char.id, cur => {
      let items = cur.items.filter(x => !eaten.some(e => sameName(e, x.name)));
      changes.forEach(c => { items = bump(items, c.name, Number(c.delta)); });
      // 「新放的」其实冰箱里已经有同名的：并进去加数量，不另起一行
      adds0.forEach(a => { if (items.some(x => sameName(x.name, a.name))) items = bump(items, a.name, a.n); else items = items.concat([a]); });
      return { items: items.slice(-ITEM_MAX), lastRefresh: Date.now(), lastLine: S(d && d.line).slice(0, 120) };
    });
    return true;
  }

  // 做饭：TA 看着冰箱里全部东西挑几样做一道菜。走 TA 自己那条线路，TA 本人在写
  async function cook(char, o, want) {
    const f = one(char.id), uName = o.uName || "她";
    if (!f.items.length) throw new Error("冰箱是空的，先放点东西进去");
    const d = await runProbe(o.route, o.ctx, {
      voice: true,
      instruction: "你打开" + (o.together ? "你和" + uName + "一起用的" : "家里的") + "冰箱，里面有：\n" + listText(f.items, uName, char.name) + "\n"
        + (S(want) ? uName + "说想吃：「" + S(want).slice(0, 60) + "」。照着她说的做，冰箱里缺的就用有的凑。\n" : "从里面挑几样，给" + uName + "做一道菜。\n")
        + "做得好不好照你自己的手艺来：会做饭的做得好，不太会的可能火候过了、咸了、卖相差，甚至翻车，照实写。"
        + "dish 是菜名；use 是用掉的那几样和用了多少（name 照冰箱里的写，n 是用掉的数量、单位跟冰箱里那样一致，别超过冰箱里有的）；how 是怎么做的、做出来什么样（颜色、火候、卖相、香不香），两三句，第三人称写成品；"
        + "quality 从 很成功／还不错／一般／有点糊／翻车了 里挑一个；review 是你自己尝了一口说的话，照你说话的样子，一两句，说给" + uName + "听。",
      schemaHint: "{\"dish\":\"菜名\",\"use\":[{\"name\":\"冰箱里的东西\",\"n\":2}],\"how\":\"做法和成色\",\"quality\":\"还不错\",\"review\":\"你尝了一口说的\"}",
      logFrom: "冰箱·做饭"
    });
    const name = S(d && d.dish).slice(0, 30);
    if (!name) throw new Error("没做出来，再试一次");
    // use 可以是名字（整样用掉），也可以是 { name, n }（用掉多少）
    const uses = (Array.isArray(d && d.use) ? d.use : []).map(u => typeof u === "string" ? { name: S(u), n: null } : { name: S(u && u.name), n: num(u && u.n) || null }).filter(u => u.name).slice(0, 10);
    const dish = { id: uid("fd_"), ts: Date.now(), name, by: "char", byName: char.name, use: uses.map(u => u.name + (u.n ? " " + u.n : "")), how: S(d && d.how).slice(0, 300), quality: S(d && d.quality).slice(0, 8), review: S(d && d.review).slice(0, 200), want: S(want).slice(0, 60) };
    patch(char.id, cur => { let items = cur.items;
      uses.forEach(u => { if (u.n) items = bump(items, u.name, -u.n); else items = items.filter(x => !sameName(x.name, u.name)); });
      return { items, dishes: [dish].concat(cur.dishes).slice(0, DISH_MAX) }; });
    return dish;
  }

  // 画一张：菜，或者冰箱里面。没有人入镜，不锁脸，一次生图
  async function draw(charId, what, dishId) {
    if (typeof imgApiReady !== "function" || !imgApiReady()) throw new Error("先去 设置·图像API 配一下");
    const f = one(charId); const dish = dishId ? f.dishes.find(x => x.id === dishId) : null;
    const prompt = dish
      ? "一张家里餐桌上的菜的照片：「" + dish.name + "」。" + dish.how + (dish.quality ? "做得" + dish.quality + "，照这个成色画，别美化。" : "") + "家常的盘子和桌面，自然光，45 度俯拍。画面里不要人、不要手、不要任何文字。"
      : "打开的家用冰箱，门开着，从正面平视拍进去。里面放着：" + f.items.map(x => x.name).slice(0, 25).join("、") + "。东西摆得像真有人在用，有生活气，冷光从冰箱里打出来。画面里不要人、不要任何文字。";
    const out = await generateSelfieImage(prompt, null, { size: "1024x1024" });
    const blob = typeof imgOutBlob === "function" ? await imgOutBlob(out) : null;
    if (!blob) throw new Error("没拿到图");
    const key = "img_fridge_" + charId + "_" + Date.now().toString(36);
    await idbImgPut(key, blob);
    patch(charId, cur => dish ? { dishes: cur.dishes.map(x => x.id === dish.id ? Object.assign({}, x, { img: key }) : x) } : { img: key });
    return key;
  }

  window.FridgeKit = { one, patch, due, refresh, cook, draw, bump, qtyOf, KEY, DEF_CFG };

  const QCOL = { "很成功": "#4f8a4a", "还不错": "#6a9a74", "一般": "#9a8a5a", "有点糊": "#c07a35", "翻车了": "#c0503f" };
  function Img({ k, alt }) {
    const url = useIdbImgUrl(k || null);
    return url ? h("img", { src: url, alt: alt || "", style: { width: "100%", borderRadius: 12, display: "block", marginTop: 10 } }) : null;
  }

  // 冰箱页自己一套浅色（厨房里那种白和淡蓝），不跟深色主题走：冰箱里面亮着灯，字要压得住。
  // 用 Provider 套一层，顶栏 Head 这些公共部件也一起换
  const FRIDGE_T = { bg: "#eef3f5", bg2: "#fbfdfd", ink: "#33444b", sub: "#5c6f77", fog: "#8b9ea5", line: "rgba(150,178,188,.42)" };
  function FridgeApp(props) { const t0 = useTheme(); return h(ThemeContext.Provider, { value: Object.assign({}, t0, FRIDGE_T) }, h(FridgeInner, props)); }
  function FridgeInner(props) {
    const t = useTheme();
    const chars = props.characters || [];
    const char = chars.find(c => c.id === props.characterId);
    const meP = props.profile || {}, uName = meP.name || "我";   // props.profile 是情侣空间递进来的 profileFor(这个人)，不是写死主面具
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("fridge-changed", on); return () => window.removeEventListener("fridge-changed", on); }, []);
    const [busy, setBusy] = useState("");
    const [doorsGone, setDoorsGone] = useState(false);
    useEffect(() => { const k = setTimeout(() => setDoorsGone(true), 800); return () => clearTimeout(k); }, []);
    const [add, setAdd] = useState(""), [addN, setAddN] = useState(""), [addU, setAddU] = useState(""), [want, setWant] = useState(""), [cfgOpen, setCfgOpen] = useState(false);
    const f = char ? one(char.id) : null;
    const toast = props.toast || (() => {});
    const run = async (kind, fn) => { if (busy) return; setBusy(kind); try { await fn(); } catch (e) { toast(String((e && e.message) || e).slice(0, 80)); } finally { setBusy(""); } };
    const opts = () => props.optsFor ? props.optsFor(char) : null;
    const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    const card = (kids, wkp) => h("div", Object.assign({ style: { marginTop: 12, padding: "14px 16px", borderRadius: 18, background: t.bg2, border: "1px solid " + t.line } }, wkp), kids);
    const btn = (label, onClick, wk, primary, dis) => h("button", { "data-wk": wk, onClick, disabled: !!dis || !!busy, className: "active:opacity-70 disabled:opacity-40",
      style: { minHeight: 40, padding: "0 14px", borderRadius: 10, fontFamily: F_BODY, fontSize: fs(13), background: primary ? t.ink : "transparent", color: primary ? t.bg2 : t.ink, border: "1px solid " + (primary ? t.ink : t.line) } }, label);
    if (!char || !f) return h("div", { "data-wk": "fridgepage", className: "h-full flex flex-col", style: { background: t.bg } }, h(Head, { zh: "冰箱", onBack: props.onBack }),
      h("div", { style: { padding: 40, textAlign: "center", fontFamily: F_BODY, color: t.fog } }, "没找到 TA"));
    const mine = f.items.filter(x => x.by === "me"), his = f.items.filter(x => x.by !== "me");
    // 一样食材一块小格子：名字、数量胶囊、TA 的那句，底下一排 − ＋ ✕
    const mini = (wkp, label, aria, onClick, col) => h("button", { ...wkp, onClick, className: "active:opacity-50", "aria-label": aria, style: { flex: 1, height: 28, color: col || t.ink, fontSize: fs(14) } }, label);
    const itemRow = x => h("div", { key: x.id, "data-wk": "fridgeitem", "data-by": x.by === "me" ? "me" : "char", className: "flex flex-col min-w-0",
        style: { borderRadius: 12, background: "rgba(255,255,255,.82)", border: "1px solid rgba(160,185,195,.45)", padding: "9px 10px 2px", boxShadow: "0 2px 6px -3px rgba(60,90,100,.25)" } },
      h("div", { className: "flex items-baseline", style: { gap: 6 } },
        h("span", { className: "min-w-0", style: { flex: 1, fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, x.name),
        h("span", { "data-wk": "fridgeqty", style: { flexShrink: 0, fontSize: fs(11), color: t.sub, padding: "1px 7px", borderRadius: 999, border: "1px solid " + t.line } }, qtyOf(x))),
      x.note ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 4, lineHeight: 1.5, fontStyle: "italic" } }, "「", tx(x.note), "」") : null,
      // 自己加减（她 2026-12-05「已有的食材添加减少」）：减到 0 就拿走
      h("div", { className: "flex", style: { marginTop: "auto", paddingTop: 4, borderTop: "1px dashed " + t.line } },
        mini({ "data-wk": "fridgeqtyminus" }, "−", "少一", () => patch(char.id, cur => ({ items: bump(cur.items, x.name, -1) }))),
        mini({ "data-wk": "fridgeqtyplus" }, "＋", "多一", () => patch(char.id, cur => ({ items: bump(cur.items, x.name, 1) }))),
        mini({ "data-wk": "fridgeitemdel" }, "✕", "拿掉", () => patch(char.id, cur => ({ items: cur.items.filter(y => y.id !== x.id) })), t.fog)));
    const shelf = (key, who, list, dot) => list.length ? h("div", { key, style: { marginTop: 12 } },
      h("div", { className: "flex items-center", style: { gap: 6, marginBottom: 7, fontFamily: F_BODY, fontSize: fs(11), color: t.fog, letterSpacing: ".08em" } },
        h("span", { style: { width: 6, height: 6, borderRadius: 999, background: dot } }), who + " 放的 · " + list.length),
      h("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 } }, list.map(itemRow)),
      h("div", { "aria-hidden": "true", style: { height: 5, marginTop: 8, borderRadius: 3, background: "linear-gradient(180deg, rgba(255,255,255,.9), rgba(170,195,205,.55))", boxShadow: "0 3px 5px -2px rgba(60,90,100,.25)" } })) : null;
    const field = { minHeight: 40, borderRadius: 10, border: "1px solid " + t.line, background: t.bg, color: t.ink, fontFamily: F_BODY, fontSize: fs(13) };
    const cfg = f.cfg;
    const setCfg = p => patch(char.id, cur => ({ cfg: Object.assign({}, cur.cfg, p) }));
    return h("div", { "data-wk": "fridgepage", className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: "冰箱", en: char.name, onBack: props.onBack, right: h("button", { "data-wk": "fridgecfgbtn", onClick: () => setCfgOpen(v => !v), className: "active:opacity-50", style: { minWidth: 40, height: 34, fontFamily: F_BODY, fontSize: fs(12), color: t.ink } }, cfgOpen ? "收起" : "设置") }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-10" },
        cfgOpen ? card([
          h("div", { key: "a", "data-wk": "fridgeauto", "data-on": cfg.auto ? "1" : "0", className: "w-full flex items-center justify-between", style: { minHeight: 40 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "TA 自己隔一阵往里补东西"), h(Toggle, { on: cfg.auto, onChange: v => setCfg({ auto: !!v }) })),
          cfg.auto ? h("div", { key: "f", style: { marginTop: 8 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub } }, "大约每 " + cfg.freqDays + " 天一回"),
            h("input", { type: "range", min: 0.5, max: 14, step: 0.5, value: cfg.freqDays, onChange: e => setCfg({ freqDays: Number(e.target.value) }), style: { width: "100%", accentColor: t.ink } }),
            h("div", { "data-wk": "fridgerandom", "data-on": cfg.freqRandom ? "1" : "0", className: "w-full flex items-center justify-between", style: { minHeight: 40 } },
              h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink } }, "不定期（早一点晚一点都有）"), h(Toggle, { on: cfg.freqRandom, onChange: v => setCfg({ freqRandom: !!v }) }))) : null,
          h("div", { key: "n", style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, lineHeight: 1.6, marginTop: 6 } }, "补一回花一次调用（后台线路）。关了也能手动点「看看 TA 又放了什么」。")
        ], { "data-wk": "fridgecfg" }) : null,
        f.lastLine ? h("div", { "data-wk": "fridgeline", style: { marginTop: 12, padding: "9px 13px", borderRadius: "14px 14px 14px 4px", background: t.bg2, border: "1px solid " + t.line, fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } }, char.name + "：", tx(f.lastLine)) : null,
        h("div", { "data-wk": "fridgebox", style: { position: "relative", marginTop: 12, borderRadius: 24, background: FR.glow, border: "6px solid #e7eef1", outline: "1px solid " + FR.edge, overflow: "hidden", boxShadow: "inset 0 18px 30px -18px rgba(255,236,170,.9), 0 10px 22px -12px rgba(40,60,70,.35)" } },
          // 一进来两扇门往两边转开（只开一次，开完就不挡手）
          doorsGone ? null : h(React.Fragment, null, h("style", null, FRIDGE_CSS + "@keyframes frOpenR{from{transform:perspective(900px) rotateY(0)}to{transform:perspective(900px) rotateY(105deg)}}"),
            h("div", { "aria-hidden": "true", style: { position: "absolute", top: 0, bottom: 0, left: 0, width: "50%", zIndex: 3, background: FR.body, borderRight: "1px solid " + FR.edge, transformOrigin: "left center", animation: "frOpenL .6s .1s cubic-bezier(.3,.7,.3,1) forwards", pointerEvents: "none" } }),
            h("div", { "aria-hidden": "true", style: { position: "absolute", top: 0, bottom: 0, right: 0, width: "50%", zIndex: 3, background: FR.body, borderLeft: "1px solid " + FR.edge, transformOrigin: "right center", animation: "frOpenR .6s .1s cubic-bezier(.3,.7,.3,1) forwards", pointerEvents: "none" } })),
          // 上面一小截冷冻层：标题、几样、去翻一翻
          h("div", { className: "flex items-center", style: { gap: 10, padding: "14px 16px 12px", borderBottom: "1px solid " + t.line } },
            h("div", { style: { width: 4, height: 26, borderRadius: 4, background: t.line } }),
            h("div", { className: "flex-1 min-w-0" },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: t.ink } }, "冰箱里"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 1 } }, f.items.length ? f.items.length + " 样东西" : "还空着")),
            btn(busy === "refresh" ? "在翻…" : "看看 TA 又放了什么", () => run("refresh", async () => { const ok = await refresh(char, opts()); if (ok) toast("冰箱里有新东西了"); }), "fridgerefresh")),
          h("div", { style: { padding: "2px 14px 16px" } },
          shelf("his", char.name, his, t.ink),
          shelf("mine", uName, mine, t.sub),
          !f.items.length ? h("div", { key: "e", style: { fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, padding: "26px 0 14px", textAlign: "center", lineHeight: 1.8 } }, "空空的。点「看看 TA 又放了什么」，或者自己放点东西进去") : null,
          h("div", { key: "add", className: "flex", style: { gap: 6, marginTop: 14, paddingTop: 12, borderTop: "1px solid " + t.line } },
            h("input", { "data-wk": "fridgeadd", value: add, onChange: e => setAdd(e.target.value.slice(0, 30)), placeholder: "放点什么进去（比如 草莓）", className: "flex-1 outline-none",
              style: Object.assign({}, field, { padding: "0 11px", minWidth: 0 }) }),
            h("input", { "data-wk": "fridgeaddn", value: addN, onChange: e => setAddN(e.target.value.replace(/[^0-9.]/g, "").slice(0, 5)), placeholder: "几", inputMode: "decimal", className: "outline-none",
              style: Object.assign({}, field, { width: 44, padding: "0 6px", textAlign: "center" }) }),
            h("input", { "data-wk": "fridgeaddu", value: addU, onChange: e => setAddU(e.target.value.slice(0, 4)), placeholder: "个", className: "outline-none",
              style: Object.assign({}, field, { width: 44, padding: "0 6px", textAlign: "center" }) })),
          h("div", { key: "addb", className: "flex flex-wrap", style: { marginTop: 8, gap: 8 } },
            btn("放进去", () => { const n = S(add); if (!n) return; const k = num(addN) || 1, u = S(addU);
              // 冰箱里已经有同名的就加数量，不另起一行
              patch(char.id, cur => ({ items: cur.items.some(x => sameName(x.name, n)) ? bump(cur.items, n, k) : cur.items.concat([{ id: uid("fi_"), name: n, n: k, unit: u, note: "", by: "me", ts: Date.now() }]).slice(-ITEM_MAX) }));
              setAdd(""); setAddN(""); setAddU(""); }, "fridgeaddbtn", false, !S(add)),
            props.onShareFridge && f.items.length ? h(React.Fragment, null, btn("把冰箱发给 TA 看", () => { props.onShareFridge(char, f); toast("发到聊天里了"); }, "fridgeshare")) : null),
          h("div", { key: "pic", style: { marginTop: 10 } }, btn(busy === "drawf" ? "在画…" : (f.img ? "↻ 重画冰箱里面" : "画一张冰箱里面"), () => run("drawf", () => draw(char.id, "fridge")), "fridgedraw", false, !f.items.length), h(Img, { k: f.img, alt: "冰箱里面" })))
        ),
        card([
          h("div", { key: "h", style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, "让 TA 做饭"),
          h("input", { key: "w", "data-wk": "fridgewant", value: want, onChange: e => setWant(e.target.value.slice(0, 60)), placeholder: "想吃什么（可空，空着就 TA 自己看着做）", className: "w-full outline-none",
            style: { marginTop: 8, minHeight: 40, borderRadius: 10, border: "1px solid " + t.line, background: t.bg, color: t.ink, padding: "0 11px", fontFamily: F_BODY, fontSize: fs(13) } }),
          h("div", { key: "b", style: { marginTop: 8 } }, btn(busy === "cook" ? "TA 在厨房…" : "做一道", () => run("cook", async () => { const o = Object.assign({}, opts(), { route: props.routeFor ? props.routeFor(char) : null }); await cook(char, o, want); setWant(""); }), "fridgecook", true, !f.items.length))
        ], { "data-wk": "fridgecookbox" }),
        f.dishes.map(dsh => h(React.Fragment, { key: dsh.id }, card([
          h("div", { key: "t", className: "flex items-center", style: { gap: 8 } },
            h("span", { className: "flex-1 min-w-0", style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, tx(dsh.name)),
            dsh.quality ? h("span", { "data-wk": "fridgedishq", style: { fontFamily: F_BODY, fontSize: fs(11), padding: "2px 8px", borderRadius: 999, color: "#fff", background: QCOL[dsh.quality] || t.sub } }, tx(dsh.quality)) : null),
          dsh.use && dsh.use.length ? h("div", { key: "u", style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 4 } }, "用了：" + dsh.use.join("、")) : null,
          dsh.how ? h("div", { key: "how", style: { fontFamily: F_BODY, fontSize: fs(13), color: t.ink, lineHeight: 1.7, marginTop: 6 } }, tx(dsh.how)) : null,
          dsh.review ? h("div", { key: "r", style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub, lineHeight: 1.7, marginTop: 6, borderLeft: "2px solid " + t.line, paddingLeft: 9 } }, char.name + "：「", tx(dsh.review), "」") : null,
          h(Img, { key: "img", k: dsh.img, alt: dsh.name }),
          h("div", { key: "act", className: "flex flex-wrap", style: { gap: 8, marginTop: 10 } },
            btn(busy === "d" + dsh.id ? "在画…" : (dsh.img ? "↻ 重画" : "画一张"), () => run("d" + dsh.id, () => draw(char.id, "dish", dsh.id)), "fridgedishdraw"),
            props.onSend ? btn(dsh.sent ? "发过了 · 再发" : "发回聊天", () => { props.onSend(char, dsh); patch(char.id, cur => ({ dishes: cur.dishes.map(x => x.id === dsh.id ? Object.assign({}, x, { sent: Date.now() }) : x) })); toast("发到聊天里了"); }, "fridgedishsend") : null,
            btn("删掉", () => patch(char.id, cur => ({ dishes: cur.dishes.filter(x => x.id !== dsh.id) })), "fridgedishdel"))
        ], { "data-wk": "fridgedish" })))
      ));
  }
  // 发回聊天的那张小卡：菜名、成色、图（有的话）、TA 那句。没图也是一张卡
  function DishShareCard({ m }) {
    const t = useTheme(); const d = (m && m.dish) || {};
    const lines = String((m && m.content) || "").split("\n");
    return h("div", { "data-wk": "dishsharecard", style: { width: 230, borderRadius: 14, overflow: "hidden", background: t.bg2, border: "1px solid " + t.line } },
      d.img ? h(Img, { k: d.img, alt: d.name }) : null,
      h("div", { style: { padding: "10px 12px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, letterSpacing: ".1em" } }, "冰箱 · " + (d.byName ? d.byName + " 做的菜" : "做好的菜")),
        h("div", { className: "flex items-center", style: { gap: 6, marginTop: 3 } },
          h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: t.ink } }, tx(d.name || "")),
          d.quality ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, color: "#fff", background: QCOL[d.quality] || t.sub } }, tx(d.quality)) : null),
        d.how ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.6, marginTop: 5 } }, tx(d.how)) : null,
        d.review ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.6, marginTop: 5 } }, (d.byName || "TA") + "：「", tx(d.review), "」") : null,
        !d.how && !d.review ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.6, marginTop: 5, whiteSpace: "pre-wrap" } }, tx(lines.join("\n").replace(/^〔[^〕]*〕/, ""))) : null));
  }
  // 「把冰箱发给 TA 看」那张卡：谁的冰箱、几样、前几样和数量（她 2026-12-05：没图也要能分享）
  function FridgeShareCard({ m }) {
    const t = useTheme(); const fz = (m && m.fridge) || {};
    return h("div", { "data-wk": "fridgesharecard", style: { width: 230, borderRadius: 14, overflow: "hidden", background: t.bg2, border: "1px solid " + t.line } },
      fz.img ? h(Img, { k: fz.img, alt: "冰箱里面" }) : null,
      h("div", { style: { padding: "10px 12px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, letterSpacing: ".1em" } }, "你俩的冰箱 · " + (fz.count || 0) + " 样"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.7, marginTop: 4 } }, (fz.items || []).slice(0, 8).join("、") + ((fz.count || 0) > 8 ? "……" : ""))));
  }

  // 空间门里那台关着的冰箱（她 2026-12-05「做个可以打开的冰箱」）：上面冷冻门、下面冷藏门，
  // 门上贴着几块冰箱贴写着里面有什么；点一下门往左转开，再进冰箱页
  const FR = { body: "linear-gradient(160deg,#f4f8fa 0%,#dfe8ec 100%)", edge: "#c3d0d6", handle: "linear-gradient(90deg,#b9c6cc,#eef3f5,#a9b7be)", glow: "linear-gradient(180deg,#fffef6 0%,#eef6f8 55%,#dde9ee 100%)" };
  const MAG = ["#f2b8c6", "#bfe0c9", "#f6d99a", "#bcd3f2", "#e3c4ef", "#f7c4a4"];
  const FRIDGE_CSS = "@keyframes frOpenL{from{transform:perspective(700px) rotateY(0)}to{transform:perspective(700px) rotateY(-105deg)}}@keyframes frGlow{from{opacity:0}to{opacity:1}}";
  function FridgeOutside({ f, name, onOpen }) {
    const t = useTheme(); const [opening, setOpening] = useState(false);
    const items = (f && f.items) || [];
    const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    const go = () => { if (opening) return; setOpening(true); setTimeout(() => { setOpening(false); onOpen && onOpen(); }, 420); };
    const door = (kids, st) => h("div", { style: Object.assign({ position: "absolute", left: 0, right: 0, background: FR.body, border: "1px solid " + FR.edge, transformOrigin: "left center",
      animation: opening ? "frOpenL .42s cubic-bezier(.3,.7,.3,1) forwards" : "none", boxShadow: "inset -6px 0 10px -8px rgba(60,80,90,.35)" }, st) },
      h("div", { "aria-hidden": "true", style: { position: "absolute", right: 10, top: "50%", width: 6, height: "46%", marginTop: "-23%", borderRadius: 4, background: FR.handle, boxShadow: "0 1px 2px rgba(0,0,0,.15)" } }), kids);
    const mags = items.slice(-5).reverse().map((x, i) => h("span", { key: x.id, style: { display: "inline-block", maxWidth: 92, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
      padding: "3px 8px", borderRadius: 6, background: MAG[i % MAG.length], color: "#4a3b40", fontFamily: F_BODY, fontSize: fs(11), transform: "rotate(" + ((i % 2 ? 1 : -1) * (2 + i)) + "deg)", boxShadow: "0 2px 4px rgba(0,0,0,.12)" } }, x.name));
    return h("button", { "data-wk": "fridgeoutside", onClick: go, className: "w-full", "aria-label": "打开冰箱", style: { display: "flex", gap: 14, alignItems: "stretch", marginTop: 4, padding: 0, background: "transparent", border: 0, textAlign: "left" } },
      h("style", null, FRIDGE_CSS),
      h("div", { style: { position: "relative", width: 108, height: 168, flexShrink: 0, borderRadius: 16, background: FR.glow, border: "1px solid " + FR.edge, overflow: "visible", boxShadow: "0 8px 16px -8px rgba(40,60,70,.35)" } },
        // 门后面：开门时露出来的那点亮光和两层架子
        h("div", { "aria-hidden": "true", style: { position: "absolute", inset: 6, borderRadius: 10, opacity: opening ? 1 : 0, animation: opening ? "frGlow .3s ease forwards" : "none",
          background: "radial-gradient(80% 50% at 50% 0%, #fffbe6, transparent), repeating-linear-gradient(180deg, transparent 0 34px, rgba(160,185,195,.7) 34px 36px)" } }),
        door(null, { top: 0, height: 54, borderRadius: "16px 16px 4px 4px" }),
        door(h("div", { style: { position: "absolute", left: 9, top: 12, right: 22, display: "flex", flexWrap: "wrap", gap: 5 } }, mags), { top: 57, bottom: 0, borderRadius: "4px 4px 16px 16px" }),
        h("div", { "aria-hidden": "true", style: { position: "absolute", left: 14, right: 14, bottom: -6, height: 6, borderRadius: "0 0 6px 6px", background: "#b4c2c8" } })),
      h("div", { className: "flex-1 min-w-0", style: { paddingTop: 6 } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: t.ink } }, "你俩的冰箱"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 4, lineHeight: 1.6 } }, items.length ? "里面有 " + items.length + " 样" : "还空着"),
        f && f.lastLine ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 6, lineHeight: 1.6, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } }, (name || "TA") + "：" + tx(f.lastLine)) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 8 } }, (f && f.dishes && f.dishes.length ? "做过 " + f.dishes.length + " 道菜 · " : "") + "拉开门 →")));
  }
  window.FridgeOutside = FridgeOutside;
  window.FridgeShareCard = FridgeShareCard;
  window.DishShareCard = DishShareCard;
  window.FridgeApp = FridgeApp;
})();
