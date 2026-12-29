// ============================================================
// 查手机 · 应用商店（她 2026-12-15「里面单独搞一个跟模拟器一样的生成界面，弄的满意就留着」）
//   每个自定义 app 自己生成一整页界面，先预览，不满意重来（可以带一句方向），满意了「留着」就固定。
//   界面和内容分开存：界面是一页 HTML，只认 window.render(data)；内容是一份 JSON，刷新只换内容、不重画界面。
//   小窗走 gen-frame.js 那一份公共的（跟模拟器同一套，施工规则/one-public-mechanism.md）。
//   存在 x_phoneCustom：{ [角色id]: [{ id, name, desc, want, ui, data, state, ts, dataTs, hue }] }
// ============================================================
(function (g) {
  const KEY = "x_phoneCustom";
  const S = v => String(v == null ? "" : v);
  const all = () => { try { const v = loadJSON(KEY, {}); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const listFor = id => (Array.isArray(all()[id]) ? all()[id] : []).filter(Boolean);
  const saveFor = (id, list) => { const a = all(); a[id] = list; saveJSON(KEY, a); };
  const patchApp = (cid, aid, fn) => { const l = listFor(cid).map(x => x.id === aid ? Object.assign({}, x, fn(x)) : x); saveFor(cid, l); return l; };
  // 想好还没生成的点子（她 2026-12-16「想不到的话让模型想几个备选，选留哪几个摆在那儿，想要就生成，不生就先放着占位」）：
  //   单独存一份，不混进 x_phoneCustom——桌面、每周刷新、看他玩手机都只认生成好了的那几个，碰不到占位
  const IDEA_STORE = "x_phoneCustomIdeas";
  const ideasAll = () => { try { const v = loadJSON(IDEA_STORE, {}); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; } };
  const ideasFor = id => (Array.isArray(ideasAll()[id]) ? ideasAll()[id] : []).filter(x => x && x.name);
  const saveIdeas = (id, list) => { const a = ideasAll(); a[id] = list; saveJSON(IDEA_STORE, a); };
  // 想点子：只要名字、这是什么、想在里面看到什么三格，跟手填的一样；不给内容示范
  function ideaInstruction(who, dir, have) {
    return "替" + who + "的手机想几个他会装、会用的 app，交 6 个备选，彼此不重样。照他这个人（人设、身份、生活、爱好、跟她的关系）去想，是他真会天天打开的那种，不是泛泛的通用工具。"
      + (dir ? "\n【她这次想要的方向】" + S(dir).slice(0, 300) : "")
      + (have && have.length ? "\n【他手机里已经有的，别再想一样的】" + have.join("、") : "")
      + "\n每个交三样：name＝名字（最多 12 个字）；desc＝一句话说它是个什么 app；want＝点开以后里面能看到些什么。"
      + "\n只交一个 JSON 数组，每项是 {\"name\":…,\"desc\":…,\"want\":…}，不要解释。";
  }
  function parseIdeas(raw) {
    const t = S(raw), i = t.indexOf("["), j = t.lastIndexOf("]");
    if (i < 0 || j <= i) return [];
    let arr = []; try { arr = JSON.parse(t.slice(i, j + 1)); } catch (e) { return []; }
    return (Array.isArray(arr) ? arr : []).map(x => x && typeof x === "object" ? { name: S(x.name).trim().slice(0, 12), desc: S(x.desc).trim().slice(0, 200), want: S(x.want).trim().slice(0, 300) } : null).filter(x => x && x.name).slice(0, 8);
  }
  const hueOf = s => [...S(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 360;

  // 界面里交出来的那份初始内容：<script type="application/json" id="appdata">…</script>
  function splitData(html) {
    const m = /<script[^>]*id=["']appdata["'][^>]*>([\s\S]*?)<\/script>/i.exec(S(html));
    if (!m) return { html: S(html), data: null };
    let data = null; try { data = JSON.parse(m[1].trim()); } catch (e) { data = null; }
    return { html: S(html).replace(m[0], ""), data };
  }

  // 图标：<script type="image/svg+xml" id="appicon"><svg …></svg></script>。只留 svg 里的图形标签和几何属性，脚本、事件、外链一律剥掉
  const ICON_TAGS = /^(svg|g|path|circle|ellipse|rect|line|polyline|polygon)$/i, ICON_ATTRS = /^(viewBox|d|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|width|height|points|transform|fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|opacity|fill-rule)$/i;
  function cleanIcon(svg) {
    const m = /<svg[\s\S]*?<\/svg>/i.exec(S(svg)); if (!m) return "";
    let ok = true; const out = m[0].replace(/<\/?([a-zA-Z]+)([^>]*)>/g, (tag, name, attrs) => {
      if (!ICON_TAGS.test(name)) { ok = ok && /^(title|desc)$/i.test(name); return ""; }
      if (tag[1] === "/") return "</" + name.toLowerCase() + ">";
      const kept = []; attrs.replace(/([a-zA-Z:-]+)\s*=\s*("[^"]*"|'[^']*')/g, (x, k, v) => { if (ICON_ATTRS.test(k) && !/url\(|javascript:/i.test(v)) kept.push(k + "=" + v); return ""; });
      return "<" + name.toLowerCase() + (kept.length ? " " + kept.join(" ") : "") + (/\/\s*$/.test(attrs) ? "/>" : ">");
    });
    return ok && out.length < 6000 ? out : "";
  }
  function splitIcon(html) {
    const m = /<script[^>]*id=["']appicon["'][^>]*>([\s\S]*?)<\/script>/i.exec(S(html));
    return m ? { html: S(html).replace(m[0], ""), icon: cleanIcon(m[1]) } : { html: S(html), icon: "" };
  }
  function iconInstruction(app) {
    return "给手机里一个叫「" + S(app.name) + "」的 app 画一个桌面图标" + (app.desc ? "（它是：" + S(app.desc) + "）" : "") + "：一个 viewBox=\"0 0 24 24\" 的 svg，只用线条（fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" 圆头圆角），不写颜色、不写字，一眼看得出它是做什么的。只交这一个 <svg>…</svg>，不要解释。";
  }
  // 生成界面的说明：只说要什么、怎么接，不给内容示范（施工规则/prompt-no-content-samples.md）
  function uiInstruction(app, who, dir, prev) {
    return "在" + who + "的手机里，有一个叫「" + S(app.name) + "」的 app。" + (app.desc ? "它是：" + S(app.desc) + "。" : "")
      + (app.want ? "她想在里面看到：" + S(app.want) + "。" : "")
      + "\n照" + who + "这个人（他的人设、身份、生活、跟她的关系），把这个 app 做出来：交一整份能直接运行的 HTML。"
      + "\n【样子】这个 app 有自己的气质，界面照它是什么东西来设计：配色、字体、排版、装饰都可以有个性，不用像系统自带的 app；手机竖屏 390 宽左右，不写死像素宽度，不出现横向滚动。顶上要让开状态栏：最外层顶部留 padding: calc(env(safe-area-inset-top) + 12px)；左上角留出 56×44 的空位（外面会放一颗返回键浮在那里）。"
      + "\n【内容和界面分开】页面里除了标签名、按钮名、栏目标题这类固定的字，其余看得见的内容一律从数据里读出来画：简介、名字、数字、统计、列表里的每一条、详情页里的字都算内容，一个字都不直接写在 HTML 或脚本里（以后刷新只换数据，写死在页面里的永远不会变）。定义 window.render = function(data){…}，每次被调用就照 data 把整页画出来（可以反复调用）。内容另外写在一段 <script type=\"application/json\" id=\"appdata\">…</script> 里：这是" + who + "手机里这个 app 现在真有的东西，用他的口气和生活写，结构由你定，键名起得稳定，以后刷新内容会照同一套键名重写。"
      + "\n【能点进去、有好几层】这是一个真能用的 app，不是一张海报：每个标签页都有自己的内容，点得开；列表里的每一条点开都有详情页（更多信息、他的备注、相关的东西），详情页左上有返回回到原来那一层；按钮按了要有结果（切过去、展开、筛选、打勾这类在界面里就能完成的）。所以 appdata 里每一条都要写够详情页要用的那些字段，每个标签页的内容都要有。小游戏这类本地交互也可以有；需要记住的东西（玩到第几关、勾了哪几项）调用 window.APP.save(对象) 存下来，下次 render 时在 data.__state 里读回来。每个详情页里放一颗「发给他」，点了调用 window.APP.forward(这一条的标题, 这一条的正文)，把她翻到的这一条发给他看（data.__canForward 为 false 时不放这颗）。"
      + "\n" + (g.GenFrame && g.GenFrame.uiRules ? g.GenFrame.uiRules("APP") : "")
      + "\n【图标】另外画一个桌面图标，放在 <script type=\"image/svg+xml\" id=\"appicon\">…</script> 里：一个 viewBox=\"0 0 24 24\" 的 svg，只用线条（fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" 圆头圆角），不写颜色、不写字，一眼看得出这个 app 是做什么的。"
      + "\n【限制】不引用任何外部文件、字体、图片链接、CDN；图形用 CSS 或 SVG 画，不用 emoji。全部写在这一个 HTML 里。界面和内容的字用哪种语言，照最后那段语言要求。"
      + (prev ? "\n【上一版】她看过上一版界面了，这次换一套新的设计。" : "")
      + (dir ? "\n【她这次想要的方向】" + S(dir).slice(0, 300) : "")
      + "\n只交 HTML，从 <!doctype html> 开始，不要解释。";
  }
  function dataInstruction(app, who) {
    return "在" + who + "的手机里有一个叫「" + S(app.name) + "」的 app" + (app.desc ? "（" + S(app.desc) + "）" : "") + "。下面是它现在的内容。"
      + "\n照" + who + "这几天的生活，写一份新的：这几天新发生、新记下的要加进来，跟着日子会变的（最近在做的、数字、进度、近况、心情）照现在改，过时的换掉；只有一直不变的那种（名字、账号、身份这类）才照抄。刷完要看得出是新的一份。用他的口气写。"
      + "\n键名和结构跟原来一模一样，不加不减键；只交 JSON。";
  }

  // 小窗：跟模拟器同一套 bridge，命名空间叫 APP，动作只有 save
  // 内容全清空的那一份：字变空、列表变空、数字留着（不然 0 也算字）；用来量界面里写死了多少
  const blankOf = v => typeof v === "string" ? "" : Array.isArray(v) ? [] : v && typeof v === "object" ? Object.keys(v).reduce((o, k) => (o[k] = blankOf(v[k]), o), {}) : v;
  // 写死的判法：内容清空以后还剩一大半看得见的字，而且不是只剩几个标签名那么点
  const looksBaked = (blank, full) => blank > 0 && full > 0 && blank >= 60 && blank / full > 0.45;
  function Frame({ html, data, state, onSave, onFail, onOk, onBaked, onForward, title }) {
    const ref = React.useRef(null), ready = React.useRef(false), ok = React.useRef(false);
    const cur = React.useRef(null); cur.current = { data, state }; const seen = React.useRef([]);
    const saveRef = React.useRef(onSave), failRef = React.useRef(onFail), okRef = React.useRef(onOk), bakedRef = React.useRef(onBaked), probeRef = React.useRef({}); saveRef.current = onSave; failRef.current = onFail; okRef.current = onOk; bakedRef.current = onBaked; const fwdRef = React.useRef(onForward); fwdRef.current = onForward;
    const push = () => { const f = ref.current; if (!f || !f.contentWindow || !ready.current) return; const c = cur.current;
      try { f.contentWindow.postMessage({ __simData: 1, data: Object.assign({}, (c.data && typeof c.data === "object" && !Array.isArray(c.data)) ? c.data : { items: c.data }, { __state: c.state || null, __canForward: !!fwdRef.current }) }, "*"); } catch (e) {} };
    React.useEffect(() => {
      const on = e => { const f = ref.current; if (!f || e.source !== f.contentWindow) return; const d = e.data || {}; if (!d.__sim) return;
        if (d.type === "ready") { ready.current = true; push(); }
        else if (d.type === "rendered") { const first = !ok.current; ok.current = true; if (okRef.current) okRef.current();
          // 预览时量一次：先照「内容全清空」画、再照原样画，比完了把真内容推回去（她看到的还是原样）
          if (first && bakedRef.current) { const f = ref.current; try { f.contentWindow.postMessage({ __simProbe: 1, tag: "blank", data: Object.assign(blankOf(cur.current.data || {}), { __state: null }) }, "*"); f.contentWindow.postMessage({ __simProbe: 1, tag: "full", data: Object.assign({}, cur.current.data || {}, { __state: null }) }, "*"); } catch (x) {} } }
        else if (d.type === "probe") { const n = Number((d.args || [])[0]), tag = (d.args || [])[1]; probeRef.current[tag] = n;
          if (tag === "full") { push(); const b = probeRef.current.blank; if (bakedRef.current && n > 0 && b >= 0) bakedRef.current(looksBaked(b, n), b, n); } }
        // 「Script error.」是小窗里跨源脚本报的空话（她 2026-12-15 截图：页面明明画出来了，底下还挂着这句），不带任何信息，不当出错；
        //   画出来之前报的错先记着，等它真画出来了就收回去——只有十几秒都没画出来才算这一版坏了
        else if (d.type === "error") { const m = S((d.args || [])[0] || "界面出错了"); if (/^script error\.?$/i.test(m.trim())) return; if (!ok.current && failRef.current) failRef.current(m); else if (ok.current && seen.current.indexOf(m) < 0) { seen.current.push(m); g.__toast && g.__toast("这个界面这里出错了：" + m.slice(0, 60) + "（不满意可以去应用商店重做界面）"); } }
        else if (d.type === "act" && (d.args || [])[0] === "save" && saveRef.current) saveRef.current((d.args || [])[1]);
        else if (d.type === "act" && (d.args || [])[0] === "forward" && fwdRef.current) fwdRef.current(S((d.args || [])[1]), S((d.args || [])[2])); };
      g.addEventListener("message", on);
      const tm = setTimeout(() => { if (!ok.current && failRef.current) failRef.current("界面十几秒没画出来"); }, 15000);
      return () => { g.removeEventListener("message", on); clearTimeout(tm); };
    }, [html]);
    React.useEffect(() => { push(); }, [data]);
    const GF = g.GenFrame;
    return React.createElement("iframe", { ref, "data-wk": "phonecustomframe", title: title || "app", sandbox: "allow-scripts", srcDoc: GF.withSafe(GF.withBridge(S(html), "APP", ["save", "forward"])),
      style: { position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", background: "#fff" } });
  }

  const h = (...a) => React.createElement(...a);
  // 图标那一块：画过图标就照它（线条跟着 ink 的颜色），没画过是名字头一个字配一块颜色
  function IconFace({ app, ink, bg, size }) {
    const z = size || 46, iz = app && app.icon && !/currentColor/i.test(app.icon) ? 0.78 : 0.5; // 涂满颜色的画大一点，线条的留白
    if (app && app.icon) return h("div", { style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: bg || "rgba(255,255,255,.62)", color: ink || "#333" } },
      h("span", { "data-wk": "phonecustomicon", style: { width: Math.round(z * iz), height: Math.round(z * iz), display: "block" }, dangerouslySetInnerHTML: { __html: S(app.icon).replace(/<svg/i, '<svg width="100%" height="100%"') } }));
    return h("div", { style: { width: "100%", height: "100%", background: "hsl(" + ((app && app.hue) || 0) + ",42%,62%)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: typeof F_BODY !== "undefined" ? F_BODY : "inherit", fontSize: "calc(" + Math.round(z * 0.4) + "px * var(--app-fs, 1))" } }, S(app && app.name).slice(0, 1));
  }
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const btn = (extra) => Object.assign({ padding: "9px 14px", borderRadius: 999, fontFamily: typeof F_BODY !== "undefined" ? F_BODY : "inherit", fontSize: fs(13) }, extra || {});
  const floatBack = onClick => h("button", { "data-wk": "phonecustomback", onClick, className: "active:opacity-70",
    style: { position: "absolute", zIndex: 5, left: 8, top: "calc(env(safe-area-inset-top) + 6px)", width: 44, height: 40, borderRadius: 14, background: "rgba(20,18,16,.42)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" } },
    h("svg", { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" }, h("path", { d: "M15 18l-6-6 6-6" })));

  // 一个已经留下的 app：整屏是它的界面；左上返回，右上刷新内容
  // 转给他（她 2026-12-15「这里面的能不能加转发给他」）：走查手机现成那条 onPeek——跟邮件、账本里「发给他看」同一条路，
  //   落进你们的聊天、他知道你翻了他手机。小房间那部没有这条（房间里不碰主线）
  function AppPage({ char, app, onBack, host, toast, onPeek }) {
    const [a, setA] = React.useState(app), [busy, setBusy] = React.useState(false), [err, setErr] = React.useState(""), [redo, setRedo] = React.useState(false);
    const [menu, setMenu] = React.useState(false);
    // 整个 app 发给他：界面里没做「发给他」的（早先生成的那几版）也能转；摘这一份内容里的字，最多三千字
    const sendHim = () => { const bits = []; const walk = v => { if (bits.join("").length > 2800 || v == null) return; if (typeof v === "string") { const t = v.replace(/\s+/g, " ").trim(); if (t) bits.push(t); } else if (Array.isArray(v)) v.forEach(walk); else if (typeof v === "object") Object.keys(v).forEach(k => k.indexOf("__") === 0 ? null : walk(v[k])); };
          walk(a.data); if (!bits.length) return toast && toast("里面还没有内容");
          onPeek({ tier: "quiet", label: a.name, what: a.name, title: a.name, text: bits.join("｜").slice(0, 3000) }); toast && toast("发给他了"); };
    const refresh = async () => {
      if (busy || !host) return; setBusy(true); setErr("");
      try { const d = await host.data(char, dataInstruction(a, char.remark || char.name), a.data, false, null, a.id);   // 最后一个：避重时不拿它自己
        if (!d || typeof d !== "object") throw new Error("没写出来");
        const l = patchApp(char.id, a.id, () => ({ data: d, dataTs: Date.now() })); setA(l.find(x => x.id === a.id) || a); toast && toast("「" + a.name + "」的内容换新了");
      } catch (e) { setErr(S(e && e.message || e)); } finally { setBusy(false); }
    };
    // 在 app 里直接重画（她 2026-12-16）：就是应用商店那张重做表单，返回回到这儿，留着以后这儿换成新界面
    if (redo) return h(StorePage, { char, host, toast, redo: a, onBack: () => setRedo(false), onOpen: () => {}, onKept: n => { if (n) setA(n); setRedo(false); } });
    return h("div", { "data-wk": "phonecustomapp", style: { position: "fixed", inset: 0, zIndex: 40, background: "#fff" } },
      // 刷新完整页重开一遍（她 2026-12-15「刷新好了不会直接换，要退出重进」）：有的界面只在第一次 render 时把内容画上去，
      //   后来再递新数据也不重画——跟退出重进一样从头载一次最稳；玩到哪儿存在 __state 里，不会丢
      h(Frame, { key: "f" + (a.dataTs || 0), html: a.ui, data: a.data, state: a.state, title: a.name,
        onForward: onPeek ? (tt, tx) => { if (!S(tt).trim() && !S(tx).trim()) return; onPeek({ tier: "quiet", label: a.name, what: a.name, title: S(tt).slice(0, 200), text: S(tx).slice(0, 3000) }); toast && toast("发给他了"); } : null, onSave: st => { const l = patchApp(char.id, a.id, () => ({ state: st })); setA(l.find(x => x.id === a.id) || a); }, onFail: m => setErr("界面出错了：" + m), onOk: () => setErr("") }),
      floatBack(onBack),
      // 右上角三颗收进「⋯」（她 2026-12-16「上面那层能不能做成右上角的三个点，不然好挡」）：平时只占一个小圆点，点开才是那几样
      h("button", { "data-wk": "phonecustommore", "aria-label": "更多", onClick: () => setMenu(v => !v), className: "active:opacity-70",
        style: btn({ position: "absolute", zIndex: 6, right: 8, top: "calc(env(safe-area-inset-top) + 6px)", width: 40, height: 40, padding: 0, background: "rgba(20,18,16,.42)", color: "#fff", fontSize: fs(16), letterSpacing: 1 }) }, busy ? "…" : "⋯"),
      menu ? h("div", { onClick: () => setMenu(false), style: { position: "absolute", inset: 0, zIndex: 6 } },
        h("div", { "data-wk": "phonecustommenu", onClick: e => e.stopPropagation(), style: { position: "absolute", right: 8, top: "calc(env(safe-area-inset-top) + 52px)", minWidth: 140, borderRadius: 12, overflow: "hidden", background: "rgba(28,26,24,.92)", boxShadow: "0 8px 24px rgba(0,0,0,.28)" } },
          // 挂点直接写在每一项上（美化清单那份测试按源码认 "data-wk": "…"，当参数传进来的认不出）
          [[{ "data-wk": "phonecustomrefresh" }, busy ? "在写…" : "刷新内容", () => refresh(), busy],
            onPeek ? [{ "data-wk": "phonecustomfwd" }, "发给他", () => { sendHim(); }, false] : null,
            host ? [{ "data-wk": "phonecustomredo" }, "重画界面", () => setRedo(true), busy] : null].filter(Boolean).map(([hook, zh, fn, dis], k) =>
            h("button", { key: hook["data-wk"], ...hook, disabled: dis, onClick: () => { setMenu(false); fn(); }, className: "w-full text-left active:opacity-70 disabled:opacity-50",
              style: { display: "block", minHeight: 44, padding: "0 16px", borderTop: k ? "1px solid rgba(255,255,255,.12)" : "none", color: "#fff", fontFamily: typeof F_BODY !== "undefined" ? F_BODY : "inherit", fontSize: fs(13.5) } }, zh)))) : null,
      err ? h("div", { style: { position: "absolute", zIndex: 5, left: 12, right: 12, bottom: "calc(env(safe-area-inset-bottom) * 0.4 + 12px)", padding: "10px 12px", borderRadius: 12, background: "rgba(180,60,50,.92)", color: "#fff", fontSize: fs(12), lineHeight: 1.5 } }, err) : null);
  }

  // 应用商店：自己建的那几个 + 新建；新建 → 生成 → 预览 → 重来 / 带方向重来 / 留着
  // redo：从 app 里面直接点「重画界面」进来（她 2026-12-16「不用退出到应用商店才能重画」）——一进来就是那个 app 的重做表单，返回回到 app，留着以后交给 onKept
  function StorePage({ char, onBack, onOpen, host, toast, redo, onKept }) {
    const t = typeof useTheme === "function" ? useTheme() : { bg: "#f6f4ef", ink: "#222", sub: "#666", fog: "#999", line: "#ddd", bg2: "#fff" };
    const who = char.remark || char.name;
    const [apps, setApps] = React.useState(() => listFor(char.id));
    const [form, setForm] = React.useState(() => redo ? { id: redo.id, name: redo.name, desc: redo.desc, want: redo.want } : null);      // { id?, name, desc, want, fromIdea? }
    const [ideas, setIdeas] = React.useState(() => ideasFor(char.id));   // 摆着占位、还没生成的点子
    const [picks, setPicks] = React.useState(null);                       // 刚想出来、等她挑的那一批
    const [thinking, setThinking] = React.useState(false);
    const think = async dir => {
      if (thinking || !host) return; setThinking(true); setErr("");
      try { const have = listFor(char.id).map(x => x.name).concat(ideasFor(char.id).map(x => x.name));
        const list = parseIdeas(await host.ui(char, ideaInstruction(who, dir, have)));
        if (!list.length) throw new Error("这次没想出能用的，再想一次");
        setPicks(list.map(x => Object.assign({ on: false }, x)));
      } catch (e) { setErr(S(e && e.message || e)); } finally { setThinking(false); }
    };
    const keepPicks = () => {
      const chosen = (picks || []).filter(x => x.on); if (!chosen.length) { setPicks(null); return; }
      const l = ideasFor(char.id).concat(chosen.map((x, i) => ({ id: "ci_" + Date.now().toString(36) + i, name: x.name, desc: x.desc, want: x.want })));
      saveIdeas(char.id, l); setIdeas(l); setPicks(null); toast && toast("摆了 " + chosen.length + " 个，想要哪个再生成");
    };
    const dropIdeaRow = id => { const l = ideasFor(char.id).filter(x => x.id !== id); saveIdeas(char.id, l); setIdeas(l); };
    const [draft, setDraft] = React.useState(null);    // { ui, data, n }
    const [baked, setBaked] = React.useState(false);   // 预览量出来内容写死在界面里
    const [busy, setBusy] = React.useState(false), [err, setErr] = React.useState(""), [delArm, setDelArm] = React.useState(null); const [iconBusy, setIconBusy] = React.useState(null);
    // 秋秋小窝「查手机」那一格带回来的点子（她 2026-12-15）：只有三格字，界面照这个 TA 现生成
    const IDEA_KEY = (g.Nest && g.Nest.APPIDEA_KEY) || "nest_appIdea";
    const [idea, setIdea] = React.useState(() => { try { const d = JSON.parse(localStorage.getItem(IDEA_KEY) || "null"); return d && d.name ? d : null; } catch (e) { return null; } });
    const useIdea = () => { if (!idea) return; setForm({ name: S(idea.name).slice(0, 12), desc: S(idea.desc), want: S(idea.want) }); setErr(""); try { localStorage.removeItem(IDEA_KEY); } catch (e) {} setIdea(null); };
    const dropIdea = () => { try { localStorage.removeItem(IDEA_KEY); } catch (e) {} setIdea(null); };
    // 传到小窝：只带三格字（界面是照他生成的，带过去别人也用不上）
    const share = x => { g.__nestPending = { kind: "appidea", title: S(x.name), text: S(x.desc), want: S(x.want) }; if (typeof g.__goScreen === "function") g.__goScreen("nest"); else toast && toast("去主屏打开秋秋小窝，选「查手机」那一格传"); };
    const gen = async dir => {
      if (busy || !host || !form || !S(form.name).trim()) return; setBusy(true); setErr("");
      try { const raw = await host.ui(char, uiInstruction(form, who, dir, !!draft || !!form.id));
        const html0 = g.GenFrame.pickHtml(raw); if (!html0) throw new Error("没交回一页能用的界面，再生成一次");
        const si = splitIcon(html0), sp = splitData(si.html); setBaked(false); setDraft({ ui: sp.html, data: sp.data || {}, icon: si.icon, n: ((draft && draft.n) || 0) + 1 });
      } catch (e) { setErr(S(e && e.message || e)); } finally { setBusy(false); }
    };
    const keep = () => {
      if (!draft || !form) return;
      const base = { name: S(form.name).trim().slice(0, 12), desc: S(form.desc).trim().slice(0, 200), want: S(form.want).trim().slice(0, 300), ui: draft.ui, data: draft.data, ts: Date.now(), dataTs: Date.now(), ...(draft.icon ? { icon: draft.icon } : {}) };
      const l = form.id ? listFor(char.id).map(x => x.id === form.id ? Object.assign({}, x, base, { state: null }) : x)
        : listFor(char.id).concat([Object.assign({ id: "ca_" + Date.now().toString(36), hue: hueOf(form.name + Date.now()), state: null }, base)]);
      saveFor(char.id, l); setApps(l); setDraft(null);
      if (form.fromIdea) { const li = ideasFor(char.id).filter(x => x.id !== form.fromIdea); saveIdeas(char.id, li); setIdeas(li); }   // 占位那一格生成好了就收走
      const kept = form.id ? l.find(x => x.id === form.id) : l[l.length - 1];
      setForm(null); toast && toast(form.id ? "「" + base.name + "」换上新界面了" : "「" + base.name + "」放到他桌面上了");
      if (onKept) onKept(kept);
    };
    const field = (k, label, ph, rows) => h("label", { className: "block", style: { marginTop: 12 } },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginBottom: 6 } }, label),
      h(rows ? "textarea" : "input", { "data-wk": "input", value: S(form[k]), placeholder: ph, rows: rows || undefined, maxLength: k === "name" ? 12 : 300,
        onChange: e => { const v = e.target.value; setForm(f => Object.assign({}, f, { [k]: v })); if (rows && typeof fitTextarea === "function") fitTextarea(e.target); },
        style: { width: "100%", padding: "10px 12px", borderRadius: 12, border: "1px solid " + t.line, background: t.bg2, color: t.ink, fontFamily: F_BODY, fontSize: fs(14), resize: "none" } }));

    // 预览：整屏是生成出来的界面，底下一排操作
    if (draft) return h("div", { "data-wk": "phonecustompreview", style: { position: "fixed", inset: 0, zIndex: 40, background: "#fff" } },
      h(Frame, { html: draft.ui, data: draft.data, title: form.name, onFail: m => setErr("这一版出错了：" + m + "，可以重新生成"), onOk: () => setErr(""), onBaked: bad => setBaked(bad) }),
      floatBack(() => setDraft(null)),
      h("div", { "data-wk": "phonecustombar", style: { position: "absolute", zIndex: 5, left: 0, right: 0, bottom: 0, padding: "10px 12px calc(env(safe-area-inset-bottom) * 0.4 + 10px)", background: "rgba(250,248,244,.94)", borderTop: "1px solid rgba(0,0,0,.08)" } },
        err ? h("div", { style: { marginBottom: 8, fontFamily: F_BODY, fontSize: fs(12), color: "#b4463a", lineHeight: 1.5 } }, err) : null,
        baked ? h("div", { "data-wk": "phonecustombaked", style: { marginBottom: 8, fontFamily: F_BODY, fontSize: fs(12), color: "#9a6a1c", lineHeight: 1.5 } }, "这一版有不少内容直接写死在界面里，以后刷新内容这些字不会变。建议重新生成。") : null,
        h("div", { className: "flex", style: { gap: 8 } },
          h("button", { "data-wk": "phonecustomregen", onClick: () => gen(""), disabled: busy, className: "active:opacity-70", style: btn({ flex: 1, border: "1px solid rgba(0,0,0,.18)", color: "#333" }) }, busy ? "在生成…" : "重新生成"),
          h("button", { "data-wk": "phonecustomregendir", disabled: busy, className: "active:opacity-70", style: btn({ flex: 1, border: "1px solid rgba(0,0,0,.18)", color: "#333" }),
            onClick: () => requestAppPrompt("带一句方向重新生成", "想让界面往哪儿改，比如更简洁、换成深色、像一本手账。", "", v => { const d = S(v).trim(); if (d) gen(d); }, "生成") }, "带方向"),
          h("button", { "data-wk": "phonecustomkeep", onClick: keep, disabled: busy, className: "active:opacity-70", style: btn({ flex: 1, background: "#2f2a22", color: "#fff" }) }, "留着")),
        h("div", { style: { marginTop: 6, textAlign: "center", fontFamily: F_BODY, fontSize: fs(10.5), color: "#999" } }, "第 " + draft.n + " 版 · 每生成一次花一次调用")));

    const head = typeof Head === "function" ? h(Head, { zh: form ? (form.id ? "重做「" + form.name + "」" : "新建一个 app") : "应用商店", sub: who + " 的手机", onBack: form && !redo ? () => { setForm(null); setErr(""); } : onBack }) : null;
    return h("div", { "data-wk": "phonestore", className: "h-full flex flex-col", style: { position: "fixed", inset: 0, zIndex: 40, background: t.bg } },
      head,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "8px 16px 24px" } },
        form ? h("div", null,
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, lineHeight: 1.6 } }, "照" + who + "这个人生成一整页界面，先给你看；不满意就重新生成，满意了点「留着」，以后打开都是这一版。刷新内容不会重画界面。"),
          field("name", "名字", "最多 12 个字"),
          field("desc", "这是什么", "一句话说它是个什么 app", 2),
          field("want", "想在里面看到什么（可以不填）", "不填就照他这个人去想", 3),
          err ? h("div", { style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(12), color: "#b4463a" } }, err) : null,
          h("button", { "data-wk": "phonecustomgen", onClick: () => gen(""), disabled: busy || !S(form.name).trim(), className: "active:opacity-70 disabled:opacity-40", style: btn({ marginTop: 16, width: "100%", background: t.ink, color: t.bg2, padding: "12px 14px" }) }, busy ? "在生成界面…" : "生成界面"))
        : h("div", null,
          idea ? h("div", { "data-wk": "phonestoreidea", style: { margin: "4px 0 10px", padding: "12px 14px", borderRadius: 14, border: "1px dashed " + t.line, background: t.bg2 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, "从秋秋小窝带来的点子"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(14.5), color: t.ink, marginTop: 4 } }, idea.name),
            idea.desc ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 2, lineHeight: 1.5 } }, (typeof transShow === "function" ? transShow(idea.desc) : idea.desc)) : null,
            h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
              h("button", { onClick: useIdea, className: "active:opacity-70", style: btn({ flex: 1, background: t.ink, color: t.bg2 }) }, "用它新建"),
              h("button", { onClick: dropIdea, className: "active:opacity-70", style: btn({ border: "1px solid " + t.line, color: t.sub }) }, "不要了"))) : null,
          // 帮我想几个：方向可填可不填，想出来一批让她勾，勾了的摆在下面占位
          picks ? h("div", { "data-wk": "phonestorepicks", style: { margin: "4px 0 12px", padding: "12px 14px", borderRadius: 14, border: "1px solid " + t.line, background: t.bg2 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, marginBottom: 6 } }, "勾上想留的，摆在这儿占个位，想要哪个再生成"),
            picks.map((x, i) => h("button", { key: i, "data-wk": "phonestorepick", "data-on": x.on ? "1" : "0", onClick: () => setPicks(ps => ps.map((y, k) => k === i ? Object.assign({}, y, { on: !y.on }) : y)), className: "w-full text-left flex active:opacity-70",
              style: { gap: 10, padding: "9px 0", borderTop: i ? "1px solid " + t.line : "none" } },
              h("span", { style: { flexShrink: 0, width: 18, height: 18, marginTop: 2, borderRadius: 5, border: "1.5px solid " + (x.on ? t.ink : t.line), background: x.on ? t.ink : "transparent" } }),
              h("span", { className: "min-w-0" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(14), color: t.ink } }, x.name),
                x.desc ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 2, lineHeight: 1.5 } }, (typeof transShow === "function" ? transShow(x.desc) : x.desc)) : null))),
            h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
              h("button", { "data-wk": "phonestorepickkeep", onClick: keepPicks, className: "active:opacity-70", style: btn({ flex: 1, background: t.ink, color: t.bg2 }) }, picks.some(x => x.on) ? "留下勾的 " + picks.filter(x => x.on).length + " 个" : "一个都不要"),
              h("button", { onClick: () => requestAppPrompt("再想一批", "可以写个方向，也可以空着直接想。", "", v => think(S(v).trim()), "想"), disabled: thinking, className: "active:opacity-70", style: btn({ border: "1px solid " + t.line, color: t.sub }) }, thinking ? "在想…" : "换一批"))) : null,
          err && !form ? h("div", { style: { margin: "4px 0 8px", fontFamily: F_BODY, fontSize: fs(12), color: "#b4463a" } }, err) : null,
          apps.length ? apps.map(x => h("div", { key: x.id, "data-wk": "phonestorerow", style: { padding: "12px 0", borderBottom: "1px solid " + t.line } },
            // 一行拆两层（她 2026-12-15 截图「有点挤」）：上面图标和名字，下面一排按钮，窄屏放不下就折行
            h("button", { onClick: () => onOpen(x), className: "flex items-center w-full min-w-0 text-left active:opacity-70", style: { gap: 12 } },
              h("div", { style: { width: 46, height: 46, borderRadius: 14, flexShrink: 0, overflow: "hidden", border: "1px solid " + t.line } }, h(IconFace, { app: x, ink: t.ink, bg: t.bg2, size: 46 })),
              h("div", { className: "min-w-0" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(14.5), color: t.ink } }, x.name), x.desc ? h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, (typeof transShow === "function" ? transShow(x.desc) : x.desc)) : null)),
            h("div", { "data-wk": "phonestoreacts", className: "flex flex-wrap items-center", style: { gap: "2px 10px", marginTop: 8, paddingLeft: 58 } },
                // 跟不跟每周刷新（她 2026-12-15）：关着的，「刷新全部」和每周那次都跳过它，只在打开它点「刷新内容」时才换
                h("span", { "data-wk": "phonestoreauto", "data-on": x.auto === false ? "0" : "1", role: "button", onClick: e => { e.stopPropagation(); setApps(patchApp(char.id, x.id, y => ({ auto: y.auto === false }))); },
                  style: { display: "inline-block", whiteSpace: "nowrap", padding: "2px 9px", borderRadius: 999, border: "1px solid " + t.line, background: x.auto === false ? "transparent" : t.ink, color: x.auto === false ? t.fog : t.bg2, fontFamily: F_BODY, fontSize: fs(10.5) } },
                  x.auto === false ? "不跟每周刷新" : "跟着每周刷新"),
            h("button", { "data-wk": "phonestoreicon", disabled: iconBusy === x.id, onClick: async () => { if (iconBusy || !host) return; setIconBusy(x.id);
                try { const ic = cleanIcon(await host.ui(char, iconInstruction(x))); if (!ic) throw new Error("这次没画出能用的图标"); const l = patchApp(char.id, x.id, () => ({ icon: ic })); setApps(l); toast && toast("「" + x.name + "」换上新图标了"); }
                catch (e) { toast && toast(S(e && e.message || e)); } finally { setIconBusy(null); } },
              style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, padding: "6px 4px" } }, iconBusy === x.id ? "在画…" : x.icon ? "换图标" : "画图标"),
            h("button", { "data-wk": "phonestoreshare", onClick: () => share(x), style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, padding: "6px 4px" } }, "传到小窝"),
            h("button", { onClick: () => { setForm({ id: x.id, name: x.name, desc: x.desc, want: x.want }); setErr(""); }, style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, padding: "6px 4px" } }, "重做界面"),
            h("button", { onClick: () => { if (delArm !== x.id) { setDelArm(x.id); setTimeout(() => setDelArm(d => d === x.id ? null : d), 3000); return; } const l = listFor(char.id).filter(y => y.id !== x.id); saveFor(char.id, l); setApps(l); setDelArm(null); },
              style: { fontFamily: F_BODY, fontSize: fs(12), color: delArm === x.id ? "#b4463a" : t.fog, padding: "6px 4px" } }, delArm === x.id ? "再点删掉" : "删除"))))
            : h("div", { style: { padding: "28px 0 12px", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: t.fog, lineHeight: 1.7 } }, "还没有自己做的 app。\n给他的手机装一个他会用的东西。"),
          ideas.length ? h("div", { "data-wk": "phonestoreideas", style: { marginTop: 14 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, marginBottom: 2 } }, "摆着的点子 · 还没生成"),
            ideas.map(x => h("div", { key: x.id, "data-wk": "phonestoreidearow", className: "flex items-center", style: { gap: 12, padding: "10px 0", borderBottom: "1px dashed " + t.line } },
              h("div", { style: { width: 46, height: 46, borderRadius: 14, flexShrink: 0, border: "1.5px dashed " + t.line, display: "flex", alignItems: "center", justifyContent: "center", color: t.fog, fontFamily: F_BODY, fontSize: fs(16) } }, S(x.name).slice(0, 1)),
              h("div", { className: "min-w-0 flex-1" }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(14.5), color: t.sub } }, x.name), x.desc ? h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, (typeof transShow === "function" ? transShow(x.desc) : x.desc)) : null),
              h("button", { "data-wk": "phonestoreideagen", onClick: () => { setForm({ name: x.name, desc: x.desc, want: x.want, fromIdea: x.id }); setErr(""); }, style: { fontFamily: F_BODY, fontSize: fs(12), color: t.ink, padding: "6px 4px" } }, "生成"),
              h("button", { "data-wk": "phonestoreideadel", onClick: () => dropIdeaRow(x.id), style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog, padding: "6px 4px" } }, "删除")))) : null,
          h("button", { "data-wk": "phonestorethink", disabled: thinking, onClick: () => requestAppPrompt("帮我想几个", "可以写个方向，也可以空着，照他这个人去想。想一次花一次调用。", "", v => think(S(v).trim()), "想"), className: "active:opacity-70 disabled:opacity-50", style: btn({ marginTop: 16, width: "100%", border: "1px dashed " + t.line, color: t.ink, padding: "12px 14px" }) }, thinking ? "在想…" : "想不到？帮我想几个"),
          h("button", { "data-wk": "phonestorenew", onClick: () => { setForm({ name: "", desc: "", want: "" }); setErr(""); }, className: "active:opacity-70", style: btn({ marginTop: 8, width: "100%", border: "1px dashed " + t.line, color: t.ink, padding: "12px 14px" }) }, "新建一个 app"))));
  }

  g.PhoneCustom = { KEY, IDEA_STORE, ideasFor, saveIdeas, ideaInstruction, parseIdeas, listFor, saveFor, patchApp, splitData, splitIcon, cleanIcon, iconInstruction, IconFace, uiInstruction, dataInstruction, StorePage, AppPage, Frame, hueOf };
})(typeof window !== "undefined" ? window : globalThis);
