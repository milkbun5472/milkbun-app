// 相机·旅行（她 2026-11-26：「选角色然后选景点或者任意地点，排出好几站，每一站收到明信片——正面是他在这一站拍的照，背面写一小段话；
//   也可以选多个角色，每一站选谁来寄」；拍板：一站一站寄、出发前选她去不去、选记不记进记忆、明信片多做几种，可以自己定也可以让TA挑）
//   存档：x_camTrips（loadJSON/saveJSON，进 IDB）；每张明信片的照片存本机图库 img_trip_ 键，删旅行时一起删。
//   写字、挑怎么拍、出图都在 app.js 的 tripPlan / tripCard，这一页只管排、寄、翻、存。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const FS = n => "calc(" + n + "px * var(--app-fs, 1))";
  // TA 写的字出屏一律过公共翻译出口（她 2026-11-29「每次都会有漏」）；画进明信片图里的用 flat
  const TX = v => typeof transShow === "function" ? transShow(v) : v;
  const flat = v => { const s = String(v == null ? "" : v), sp = typeof splitBilingual === "function" ? splitBilingual(s) : null; return sp ? sp.text + (sp.zh ? "（" + sp.zh + "）" : "") : s; };
  const KEY = "x_camTrips";
  const GRAD = "#2f4a6d";
  // 红蓝斜纹不用在旅行页上（她 2026-11-28「跟邮票册撞了」），只留着给别处取用
  const AIRMAIL = "repeating-linear-gradient(-45deg,#c0473a 0 9px,transparent 9px 16px,#2f4a6d 16px 25px,transparent 25px 32px)";
  const SERIF = "'Songti SC','Noto Serif SC','STSong',serif";
  const INK = "#26303d", SUB = "#8a8275", PINK = "#c0473a";
  const HAND = "'Long Cang','Ma Shan Zheng','Kaiti SC','STKaiti',KaiTi,cursive";
  // 明信片的样子：paper 背面纸色、ink 字色、edge 正面相片外框、deco 装饰
  const STYLES = [
    { id: "classic", zh: "白卡邮戳", paper: "#fbfaf6", ink: "#2f3a4a", line: "rgba(47,58,74,.18)", edge: "#fff", deco: "stamp" },
    { id: "kraft", zh: "牛皮纸", paper: "#d8b98d", ink: "#3b2a1a", line: "rgba(59,42,26,.25)", edge: "#efe2cc", deco: "stamp" },
    { id: "journal", zh: "胶带手账", paper: "#fff8ec", ink: "#4a3a48", line: "rgba(74,58,72,.14)", edge: "#fff", deco: "tape" },
    { id: "film", zh: "胶片", paper: "#26232a", ink: "#f3ede4", line: "rgba(243,237,228,.16)", edge: "#111", deco: "film" },
    { id: "dusk", zh: "晚霞水彩", paper: "linear-gradient(160deg,#ffe1ea 0%,#f3dcff 55%,#dfe8ff 100%)", paperC: ["#ffe1ea", "#f3dcff", "#dfe8ff"], ink: "#4b3658", line: "rgba(75,54,88,.14)", edge: "#fff", deco: "heart" }
  ];
  const styleOf = id => STYLES.find(x => x.id === id) || STYLES[0];
  const load = () => { try { return (typeof loadJSON === "function" ? loadJSON(KEY, []) : []) || []; } catch (e) { return []; } };
  const store = list => saveLive(KEY, list);
  const dateZh = ts => { const d = new Date(ts || Date.now()); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); };
  const loadImg = src => new Promise(res => { if (!src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });

  // ── 存到手机：正面在上、背面在下，画成一张 ──
  function wrap(ctx, text, maxW) {
    if (typeof canvasWrap === "function") return canvasWrap(ctx, text, maxW).filter((l, i, a) => l || i < a.length - 1);
    const out = []; let line = "";
    for (const ch of String(text || "")) { if (ch === "\n") { out.push(line); line = ""; continue; }
      if (ctx.measureText(line + ch).width > maxW && line && !/[，。！？、；：,.!?;:」』）)…~～]/.test(ch)) { out.push(line); line = ch; } else line += ch; }
    if (line) out.push(line); return out;
  }
  async function drawCard(card, stop, names) {
    const st = styleOf(card.style), W = 1200, m = 48;
    const blob = card.imgKey && typeof idbImgGet === "function" ? await idbImgGet(card.imgKey) : null;
    const u = blob ? URL.createObjectURL(blob) : null, im = await loadImg(u);
    const ph = im ? Math.round((W - m * 2) * im.naturalHeight / im.naturalWidth) : 600, frontH = ph + m * 2, backH = 820, gap = 40;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = frontH + gap + backH;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#ece6e9"; ctx.fillRect(0, 0, W, cv.height);
    ctx.fillStyle = st.edge; ctx.fillRect(0, 0, W, frontH);
    if (im) ctx.drawImage(im, m, m, W - m * 2, ph);
    if (u) URL.revokeObjectURL(u);
    const y0 = frontH + gap;
    if (st.paperC) { const g = ctx.createLinearGradient(0, y0, W, y0 + backH); st.paperC.forEach((c, i) => g.addColorStop(i / (st.paperC.length - 1), c)); ctx.fillStyle = g; } else ctx.fillStyle = st.paper;
    ctx.fillRect(0, y0, W, backH);
    // 中线、邮票框、地址线
    ctx.strokeStyle = st.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W * 0.62, y0 + 70); ctx.lineTo(W * 0.62, y0 + backH - 70); ctx.stroke();
    ctx.setLineDash([10, 8]); ctx.strokeRect(W - 230, y0 + 60, 160, 190); ctx.setLineDash([]);
    ctx.fillStyle = st.ink; ctx.textAlign = "center"; ctx.font = "600 34px 'PingFang SC','Noto Sans SC',sans-serif";
    ctx.fillText(String(stop.place || "").slice(0, 6), W - 150, y0 + 165);
    ctx.globalAlpha = .55; ctx.beginPath(); ctx.arc(W - 300, y0 + 230, 78, 0, Math.PI * 2); ctx.lineWidth = 4; ctx.strokeStyle = st.ink; ctx.stroke();
    ctx.font = "26px 'PingFang SC',sans-serif"; ctx.fillText(dateZh(card.ts), W - 300, y0 + 240); ctx.globalAlpha = 1;
    for (let i = 0; i < 4; i++) { const ly = y0 + 400 + i * 90; ctx.strokeStyle = st.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W * 0.66, ly); ctx.lineTo(W - 70, ly); ctx.stroke(); }
    // 左半写字
    ctx.textAlign = "left"; ctx.fillStyle = st.ink;
    let fs = 46, lines; const maxW = W * 0.62 - 140;
    const body = () => { const out = []; ctx.font = fs + "px " + HAND; (card.texts || []).forEach(t => { wrap(ctx, flat(t.text), maxW).forEach(l => out.push([l, 0])); if ((card.texts || []).length > 1 || names[t.pid]) out.push(["—— " + (names[t.pid] || ""), 1]); }); return out; };
    lines = body(); while (lines.length * fs * 1.35 > backH - 140 && fs > 24) { fs -= 3; lines = body(); }
    let y = y0 + 80 + fs;
    lines.forEach(([l, sign]) => { ctx.textAlign = sign ? "right" : "left"; ctx.fillText(l, sign ? W * 0.62 - 50 : 70, y); y += fs * 1.35; });
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
  }

  // ── 一张明信片：点一下翻面 ──
  function Postcard({ card, stop, names, onSave }) {
    const [back, setBack] = useState(false), [zoom, setZoom] = useState(false);
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(card.imgKey) : null;
    const st = styleOf(card.style);
    const face = { position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", borderRadius: 3, overflow: "hidden", boxShadow: "0 1px 2px rgba(60,50,30,.18), 0 14px 26px -18px rgba(60,50,30,.5)" };
    const deco = st.deco === "tape" ? [h("div", { key: "t1", style: { position: "absolute", top: -6, left: 18, width: 70, height: 20, background: "rgba(255,170,190,.75)", transform: "rotate(-8deg)" } }), h("div", { key: "t2", style: { position: "absolute", top: -6, right: 22, width: 60, height: 20, background: "rgba(150,210,200,.75)", transform: "rotate(7deg)" } })]
      : st.deco === "heart" ? [h("div", { key: "hh", style: { position: "absolute", right: 12, bottom: 8, color: "#ff8fb1", fontSize: FS(18) } }, "♡")] : [];
    return h("div", { "data-wk": "trippost", style: { marginBottom: 18 } },
      h("div", { style: { margin: "0 2px 10px", color: INK } },
        h("div", { style: { fontSize: FS(10), color: PINK, letterSpacing: ".3em" } }, dateZh(card.ts) + "　·　" + (card.texts || []).map(t => names[t.pid]).filter(Boolean).join("、") + " 寄"),
        h("div", { style: { fontSize: FS(19), fontWeight: 600, fontFamily: SERIF, letterSpacing: ".06em", marginTop: 2 } }, stop.place)),
      h("div", { "data-wk": "tripflip", onClick: () => setBack(b => !b), style: { position: "relative", width: "100%", aspectRatio: "3 / 2", perspective: 1200, cursor: "pointer" } },
        h("div", { style: { position: "absolute", inset: 0, transformStyle: "preserve-3d", transition: "transform .6s", transform: back ? "rotateY(180deg)" : "none" } },
          // 正面：照片
          h("div", { "data-wk": "tripfront", style: Object.assign({}, face, { background: st.edge, padding: st.deco === "film" ? "14px 10px" : 10 }) },
            st.deco === "film" ? h("div", { style: { position: "absolute", left: 0, right: 0, top: 3, height: 8, backgroundImage: "repeating-linear-gradient(90deg,#d9d2c6 0 8px,transparent 8px 18px)", opacity: .7 } }) : null,
            st.deco === "film" ? h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 3, height: 8, backgroundImage: "repeating-linear-gradient(90deg,#d9d2c6 0 8px,transparent 8px 18px)", opacity: .7 } }) : null,
            url ? h("img", { src: url, style: { width: "100%", height: "100%", objectFit: "cover", display: "block", borderRadius: 4 } }) : h("div", { style: { width: "100%", height: "100%", background: "#eee" } })),
          // 背面：字、邮票、邮戳
          h("div", { "data-wk": "tripback", style: Object.assign({}, face, { transform: "rotateY(180deg)", background: st.paper, color: st.ink, display: "flex", padding: "14px 12px 12px 16px" }) },
            deco,
            h("div", { style: { flex: 1.6, minWidth: 0, overflowY: "auto", fontFamily: HAND, fontSize: FS(16), lineHeight: 1.45, paddingRight: 10, borderRight: "1.5px solid " + st.line } },
              (card.texts || []).map((t, i) => h("div", { key: i, style: { marginBottom: 8 } }, h("div", { style: { whiteSpace: "pre-wrap" } }, TX(t.text)),
                (card.texts || []).length > 1 ? h("div", { style: { textAlign: "right", fontSize: FS(13), opacity: .8 } }, "—— " + (names[t.pid] || "")) : null))),
            h("div", { style: { flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-end", paddingLeft: 10 } },
              h("div", { style: { width: 54, height: 64, border: "1.5px dashed " + st.line, borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FS(10.5), fontWeight: 600, textAlign: "center", padding: 3, lineHeight: 1.2 } }, String(stop.place || "").slice(0, 6)),
              h("div", { style: { marginTop: 6, marginRight: 34, width: 52, height: 52, borderRadius: "50%", border: "1.5px solid " + st.ink, opacity: .5, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FS(9.5), transform: "rotate(-12deg)" } }, dateZh(card.ts)),
              h("div", { style: { flex: 1 } }),
              [0, 1, 2].map(i => h("div", { key: i, style: { width: "100%", borderBottom: "1.5px solid " + st.line, height: 16 } })))))),
      h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, fontSize: FS(11), color: SUB } },
        h("span", null, back ? "点一下翻回正面" : "点一下翻到背面"),
        // 正面是 3:2 横框裁过的，脸可能被裁掉（她 2026-12-02「图片看不见脸」「明明可以点个显示原图的」）：点「看原图」整张看，走公共的 ImageViewer
        h("span", { style: { display: "flex", gap: 16 } },
          url && typeof ImageViewer === "function" ? h("button", { "data-wk": "tripbtn", "data-part": "viewfull", onClick: () => setZoom(true), style: { border: "none", background: "transparent", color: SUB, fontSize: FS(12) } }, "看原图") : null,
          h("button", { "data-wk": "tripbtn", "data-part": "savecard", onClick: onSave, style: { border: "none", background: "transparent", color: GRAD, fontSize: FS(12), fontWeight: 600 } }, "存到手机"))),
      zoom && url ? h(ImageViewer, { items: [{ src: url }], zoomable: true, onClose: () => setZoom(false) }) : null);
  }

  // 相机里「旅行／电影／平行人生」几页共用的一套（粉底白卡、药丸、底下那颗粉橙大按钮、输入框）：挂点名各页自己给
  // 三个玩法各一套颜色（她 2026-11-27「相机里那几个页面弄好看点」）：旅行暖粉、电影暗场金、平行人生梦幻蓝紫
  const THEMES = {
    trip: { bg: "#f4efe5", card: "#fbf8f2", ink: INK, sub: SUB, accent: "#2f4a6d", grad: GRAD, line: "rgba(38,48,61,.13)", soft: "rgba(47,74,109,.07)", inputBg: "transparent", glow: "rgba(47,74,109,.3)", shadow: "rgba(60,50,30,.3)", flat: true, dark: false,
      hero: "#2f4a6d" },
    movie: { bg: "radial-gradient(120% 60% at 50% 0%, #5a2333 0%, #2e1019 55%, #1c0a10 100%)", card: "rgba(255,255,255,.06)", ink: "#f7ece8", sub: "rgba(247,236,232,.58)", accent: "#f2c4b8", grad: "linear-gradient(135deg,#fbe3d8 0%,#e3a3a8 100%)", line: "rgba(255,255,255,.12)", soft: "rgba(242,196,184,.14)", inputBg: "rgba(255,255,255,.05)", glow: "rgba(227,163,168,.5)", shadow: "rgba(0,0,0,.6)", dark: true,
      hero: "linear-gradient(135deg,#3d2c3e 0%,#6b4258 55%,#b4775a 100%)" },
    worlds: { bg: "linear-gradient(180deg,#e6ecff 0%,#f3eeff 45%,#fbfaff 100%)", card: "#fff", ink: "#2c2a44", sub: "#8b88a8", accent: "#7b74f0", grad: "linear-gradient(135deg,#7fb4ff 0%,#a98bff 100%)", line: "#e7e4f7", soft: "#f1efff", inputBg: "#fbfaff", glow: "rgba(120,110,255,.6)", shadow: "rgba(90,80,180,.4)", dark: false,
      hero: "linear-gradient(135deg,#7fb4ff 0%,#a98bff 60%,#e6a7f0 100%)" },
    // 漂流相机：牛皮纸和冲洗店的暖橙；巡演：后台暗场里一束紫光；真人秀：综艺花字的亮粉亮黄
    drift: { bg: "#efe6d6", card: "#f8f2e7", ink: "#3b2f25", sub: "#8c7a66", accent: "#c8642a", grad: "linear-gradient(135deg,#e8873e 0%,#f2b45c 100%)", line: "rgba(59,47,37,.14)", soft: "rgba(200,100,42,.08)", inputBg: "transparent", glow: "rgba(200,100,42,.3)", shadow: "rgba(70,45,20,.35)", flat: true, dark: false,
      hero: "linear-gradient(135deg,#b8562a 0%,#e8873e 55%,#f2c46c 100%)" },
    // 代言广告：高级品牌的黑白——象牙白底、墨黑字、一点香槟金（实色，不用渐变和荧光）
    ad: { bg: "#f4f1ec", card: "#fff", ink: "#141414", sub: "#8a857d", accent: "#9a7b4f", grad: "#141414", line: "rgba(20,20,20,.12)", soft: "rgba(154,123,79,.08)", inputBg: "transparent", glow: "rgba(0,0,0,.25)", shadow: "rgba(40,30,20,.3)", flat: true, dark: false,
      hero: "#141414" },
    // 时装周：秀场的冷灰白和一点灰粉（实色；她 2026-12-04「怎么连红色绿色都出来了」→ 换成灰调的柔色，跟相机首页的粉对得上）
    fashion: { bg: "#eeeeec", card: "#fff", ink: "#111", sub: "#7d7d7a", accent: "#b9747d", grad: "#111", line: "rgba(17,17,17,.12)", soft: "rgba(185,116,125,.1)", inputBg: "transparent", glow: "rgba(0,0,0,.25)", shadow: "rgba(0,0,0,.3)", flat: true, dark: false,
      hero: "#111" },
    // 月历写真：纸白台历、雾蓝字（实色）
    cal: { bg: "#f2efe6", card: "#fffdf8", ink: "#2a333b", sub: "#8d97a1", accent: "#6f8ea6", grad: "#6f8ea6", line: "rgba(42,51,59,.13)", soft: "rgba(111,142,166,.1)", inputBg: "transparent", glow: "rgba(50,70,90,.25)", shadow: "rgba(40,50,40,.3)", flat: true, dark: false,
      hero: "#6f8ea6" },
    // 进画：美术馆的深灰紫墙、画框的旧金（实色）
    paint: { bg: "#2e2836", card: "rgba(255,255,255,.04)", ink: "#efe9dc", sub: "rgba(239,233,220,.6)", accent: "#c7a45c", grad: "#c7a45c", line: "rgba(239,233,220,.14)", soft: "rgba(199,164,92,.12)", inputBg: "rgba(255,255,255,.03)", glow: "transparent", shadow: "rgba(0,0,0,.5)", dark: true,
      hero: "#2e2836" },
    // 入书：旧书房的深棕木色、书页的米黄（实色）
    book: { bg: "#2e221c", card: "rgba(255,255,255,.04)", ink: "#f1e7d6", sub: "rgba(241,231,214,.6)", accent: "#d9b97a", grad: "#d9b97a", line: "rgba(241,231,214,.14)", soft: "rgba(217,185,122,.12)", inputBg: "rgba(255,255,255,.03)", glow: "transparent", shadow: "rgba(0,0,0,.5)", dark: true,
      hero: "#4a3a31" },
    // 漫展：浅藕紫底、深紫灰字（实色）
    cos: { bg: "#f4f0f6", card: "#fff", ink: "#2f2a36", sub: "#8b8396", accent: "#8a6aa3", grad: "#8a6aa3", line: "rgba(47,42,54,.12)", soft: "rgba(138,106,163,.09)", inputBg: "transparent", glow: "rgba(60,40,80,.25)", shadow: "rgba(60,40,80,.3)", flat: true, dark: false,
      hero: "#6f5a83" },
    // 舞会：象牙白底、玫瑰木色（实色）
    ball: { bg: "#f5f0ec", card: "#fff", ink: "#33282d", sub: "#958890", accent: "#8c5a6b", grad: "#8c5a6b", line: "rgba(51,40,45,.12)", soft: "rgba(140,90,107,.09)", inputBg: "transparent", glow: "rgba(80,40,55,.25)", shadow: "rgba(80,40,55,.3)", flat: true, dark: false,
      hero: "#5b3a48" },
    // 一张接一张那几个玩法（寻物、觅食、打一天工、戏班、颁奖典礼、约拍）：浅底、一个灰调强调色（实色）
    ser_hunt: { bg: "#f1f3f5", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#5c7385", grad: "#5c7385", line: "rgba(45,42,40,.12)", soft: "#5c738514", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#5c7385" },
    ser_food: { bg: "#f7f1ea", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#a1734f", grad: "#a1734f", line: "rgba(45,42,40,.12)", soft: "#a1734f14", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#a1734f" },
    ser_work: { bg: "#f2f4ee", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#6b7d5c", grad: "#6b7d5c", line: "rgba(45,42,40,.12)", soft: "#6b7d5c14", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#6b7d5c" },
    ser_opera: { bg: "#f6efec", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#8a3f3f", grad: "#8a3f3f", line: "rgba(45,42,40,.12)", soft: "#8a3f3f14", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#8a3f3f" },
    ser_award: { bg: "#f5f1e8", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#8a7140", grad: "#8a7140", line: "rgba(45,42,40,.12)", soft: "#8a714014", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#8a7140" },
    ser_shoot: { bg: "#f1f1f3", card: "#fff", ink: "#2d2a28", sub: "#8f8a86", accent: "#4f4f5c", grad: "#4f4f5c", line: "rgba(45,42,40,.12)", soft: "#4f4f5c14", inputBg: "transparent", glow: "rgba(40,40,40,.22)", shadow: "rgba(40,40,40,.28)", flat: true, dark: false, hero: "#4f4f5c" },
    // 巡演：复古红丝绒——酒红丝绒幕布、老剧院的铜金色灯（她 2026-12-01「这个配色好土啊」→ 挑了复古红丝绒）
    tour: { bg: "#170a0d", card: "rgba(255,255,255,.04)", ink: "#f2e6d8", sub: "rgba(242,230,216,.58)", accent: "#c9925a", grad: "#c9925a", line: "rgba(242,230,216,.12)", soft: "rgba(201,146,90,.12)", inputBg: "rgba(255,255,255,.03)", glow: "transparent", shadow: "rgba(0,0,0,.5)", dark: true,
      hero: "#5a1622" },
    show: { bg: "linear-gradient(180deg,#fff0f6 0%,#fff8e8 60%,#fffdf8 100%)", card: "#fff", ink: "#3a2433", sub: "#9a7d8c", accent: "#ff4f8b", grad: "linear-gradient(135deg,#ff5f9e 0%,#ffc24b 100%)", line: "#f4e3ea", soft: "#fff0f5", inputBg: "#fffafc", glow: "rgba(255,79,139,.3)", shadow: "rgba(120,40,80,.3)", flat: true, dark: false,
      hero: "linear-gradient(135deg,#ff5f9e 0%,#ff8f6b 55%,#ffc24b 100%)" }
  };
  const ICONS = {
    trip: ["M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2z", "M9 4.5v13", "M15 6.5v13"],
    movie: ["M4 8h16v11H4z", "M4 8l3-4h3l-3 4", "M10 8l3-4h3l-3 4", "M16 8l3-4h1"],
    worlds: ["M12 3a9 9 0 100 18 9 9 0 100-18", "M3.5 9h17", "M3.5 15h17", "M12 3c-3 3-3 15 0 18", "M12 3c3 3 3 15 0 18"],
    drift: ["M3 8h18v11H3z", "M8 8l1.5-3h5L16 8", "M12 11a2.5 2.5 0 100 5 2.5 2.5 0 100-5", "M17.5 10.5h1"],
    tour: ["M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3z", "M6 11a6 6 0 0012 0", "M12 17v4", "M8.5 21h7"],
    show: ["M4 7h16v11H4z", "M8 3l4 4 4-4", "M8 12h3", "M8 15h6", "M16 11.5h1"]
  };
  const icon = (d, size, color) => h("svg", { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: color || "#fff", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" }, d.map((x, i) => h("path", { key: i, d: x })));
  // 能改的格子里装着「原文 | 中文」（群友 2026-12-09 寻物截图：竖线原样摆在框里，长的那几项一行看不全也看不出有没有中文）：
  //   框里只放原文，中文收成框下面一颗「译」（全库那份 TransText），点开才看；改原文时那份中文跟着留着。相机这几页的格子都走这一个
  function biWrap(v, on, render, opt) {
    const sp = typeof splitBilingual === "function" && v ? splitBilingual(String(v)) : null;
    if (!sp || !sp.zh) return render(v, on);
    const o = opt || {};
    // 中文走全库唯一那条出屏的路（TransText），只是原文已经在框里了，那边只摆「译」
    return h("div", null, render(sp.text, x => on(String(x || "").trim() ? x + " | " + sp.zh : "")),
      typeof TransText === "function" ? h("div", { "data-wk": "camzh", style: { marginTop: 3, fontSize: o.fs || 12, color: o.color || SUB } }, h(TransText, { text: sp.text, zhReady: sp.zh, ink: o.color || SUB, btnOnly: true, size: o.fs })) : null);
  }
  function makeUI(wk, themeId) {
    const th = THEMES[themeId] || THEMES.trip;
    const card = (part, title, hint, kid) => h("div", { "data-wk": wk.card, "data-part": part, style: { padding: "14px 2px 20px", borderBottom: "1px solid " + th.line } },
      h("div", { style: { display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 } },
        h("span", { style: { fontSize: FS(14.5), fontWeight: 600, color: th.ink, fontFamily: th.flat ? SERIF : undefined, letterSpacing: th.flat ? ".08em" : undefined } }, title), hint ? h("span", { style: { fontSize: FS(11), color: th.sub } }, hint) : null), kid);
    const pill = (label, on, onClick, part) => h("button", { "data-wk": wk.btn, "data-part": part || "", "data-on": on ? "1" : "0", onClick,
      style: { flexShrink: 0, padding: "4px 0", marginRight: 6, border: "none", background: "transparent", color: on ? th.ink : th.sub, fontSize: FS(12.5), fontWeight: on ? 600 : 400, textDecoration: on ? "underline" : "none", textDecorationColor: th.accent, textDecorationThickness: 2, textUnderlineOffset: 5 } }, label);
    const big = (label, onClick, part, dim) => h("button", { "data-wk": wk.btn, "data-part": part, onClick, disabled: !!dim,
      style: th.flat ? { width: "100%", height: 50, borderRadius: 4, border: "none", background: th.grad, opacity: dim ? .5 : 1, color: "#f4efe5", fontSize: FS(15), fontWeight: 600, letterSpacing: ".35em", fontFamily: SERIF, boxShadow: "0 0 0 3px " + "#f4efe5" + ", 0 0 0 4px " + th.grad }
        : { width: "100%", height: 52, borderRadius: 26, border: "none", background: th.grad, opacity: dim ? .5 : 1, color: th.dark ? "#2a1a10" : "#fff", fontSize: FS(15.5), fontWeight: 600, letterSpacing: ".1em", boxShadow: "0 14px 28px -14px " + th.glow } }, label);
    const small = (label, onClick, part, busy) => h("button", { "data-wk": wk.btn, "data-part": part, onClick, disabled: !!busy,
      style: { padding: "4px 0", border: "none", background: "transparent", color: th.accent, fontSize: FS(13), fontWeight: 600, opacity: busy ? .6 : 1, whiteSpace: "nowrap" } }, "→ " + label);
    const page = (title, onBack, body, foot) => h("div", { "data-wk": wk.page, "data-theme": themeId || "trip", className: "h-full flex flex-col", style: { background: th.bg, color: th.ink } },
      typeof Head === "function" ? h(Head, { zh: title, bg: "transparent", onBack, ...(th.dark ? { ink: th.ink, lineInk: th.line } : {}) }) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "4px 16px 18px" } }, body),
      foot ? h("div", { style: { flexShrink: 0, padding: "10px 16px 14px", paddingBottom: "calc(14px + " + (typeof COMPOSER_PAD_BOTTOM !== "undefined" ? COMPOSER_PAD_BOTTOM : "0px") + ")" } }, foot) : null);
    const inp = (v, on, ph, part, rows) => biWrap(v, on, (v2, on2) => h(rows ? "textarea" : "input", { value: v2, placeholder: ph, rows: rows ? Math.max(rows, Math.ceil(String(v2 || "").length / 18)) : undefined, "data-part": part, onChange: e => on2(e.target.value),
      style: { width: "100%", boxSizing: "border-box", border: "none", borderBottom: "1px solid " + th.line, borderRadius: 0, padding: "8px 2px", fontSize: FS(13.5), color: th.ink, background: "transparent", outline: "none", resize: "none", lineHeight: 1.6 } }), { color: th.sub, line: th.line, fs: FS(12) });
    // 列表页顶上那块：大图标＋一句这是什么＋要花几次调用
    const hero = (title, line, cost) => h("div", { key: "hero", "data-wk": wk.page.replace("page", "hero"), style: { textAlign: "center", padding: "18px 12px 22px", marginBottom: 8, color: th.ink } },
      h("div", { style: { display: "inline-block", opacity: .9 } }, icon(ICONS[themeId] || ICONS.trip, 34, th.accent)),
      h("div", { style: { fontSize: FS(22), fontWeight: 600, letterSpacing: ".12em", marginTop: 6, fontFamily: "'Songti SC','Noto Serif SC',serif" } }, title),
      h("div", { style: { fontSize: FS(12.5), lineHeight: 1.75, marginTop: 8, color: th.sub } }, line),
      cost ? h("div", { style: { marginTop: 8, fontSize: FS(10.5), color: th.accent, letterSpacing: ".08em" } }, cost) : null);
    const empty = text => h("div", { key: "empty", style: { textAlign: "center", padding: "44px 0 20px", color: th.sub } },
      h("div", { style: { display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 10, opacity: .6 } }, icon(ICONS[themeId] || ICONS.trip, 28, th.accent)),
      h("div", { style: { fontSize: FS(13) } }, text));
    const item = (key, wkName, onClick, thumb, title, sub, note) => h("button", { key, "data-wk": wkName, onClick, style: { width: "100%", display: "flex", gap: 14, alignItems: "center", textAlign: "left", border: "none", borderBottom: "1px solid " + th.line, background: "transparent", borderRadius: 0, padding: "12px 2px", color: th.ink } },
      thumb, h("div", { style: { flex: 1, minWidth: 0 } },
        h("div", { style: { fontSize: FS(14.5), fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, title),
        h("div", { style: { fontSize: FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, sub),
        h("div", { style: { fontSize: FS(11), color: th.accent, marginTop: 3, fontWeight: 600 } }, note)),
      h("span", { style: { color: th.sub, fontSize: FS(16) } }, "›"));
    return { card, pill, big, small, page, inp, hero, empty, item, th };
  }

  // 新建那一页没按出发就退出去，那一版留着（她 2026-11-30「排好地点没按出发后退了就没有了」）：旅行、电影、平行人生共用这一个。
  //   再点新建就接着这一版（loadDraft 返回它），出发／开拍了才 clearDraft。ok 说这一版有没有写过东西，空的不算
  // 退出页面也接着跑（她 2026-12-02「拍照这些不能退出页面等耶 退了就没了」）：
  //   结果原来要等页面还开着才落盘（草稿靠 useEffect 存、在跑的标记是页面自己的 useState），一退出去，排好的行程、写好的策划就丢了，
  //   回来也看不出还在跑，又点一次就是重花一遍。现在三样都挂在页面外面：草稿在结果回来那一刻就存，在跑的标记和列表存在这一份 LIVE 里，
  //   谁回到这一页都看得到「在写…」，结果落下来就自己刷出来。旅行、电影、平行人生、漂流相机、巡演、真人秀共用这一份
  const LIVE = { busy: {} };
  const liveTick = key => { try { window.dispatchEvent(new CustomEvent("camlive", { detail: key })); } catch (e) {} };
  function useLiveOn(key, fn) {
    const ref = useRef(fn); ref.current = fn;
    useEffect(() => { const on = e => { if (e.detail === key) ref.current(); }; window.addEventListener("camlive", on); return () => window.removeEventListener("camlive", on); }, [key]);
  }
  function useBusy(key) {
    const [, bump] = useState(0);
    useLiveOn(key + "#busy", () => bump(n => n + 1));
    return [LIVE.busy[key] || "", v => { LIVE.busy[key] = v || ""; liveTick(key + "#busy"); }];
  }
  function useLiveList(key, load) {
    const [list, setList] = useState(load);
    useLiveOn(key, () => setList(load()));
    return [list, setList];
  }
  const saveLive = (key, v) => { try { if (typeof saveJSON === "function") saveJSON(key, v); } catch (e) {} liveTick(key); };
  function useDraft(key, ok) {
    const [draft, setDraft0] = useState(null);
    const loadDraft = () => { try { const v = typeof loadJSON === "function" ? loadJSON(key, null) : null; return v && typeof v === "object" && ok(v) ? v : null; } catch (e) { return null; } };
    const clearDraft = () => { try { if (typeof saveJSON === "function") saveJSON(key, null); } catch (e) {} };
    // 当场算、当场存：页面已经退了，React 不会再跑 updater，所以不能靠 setState 回调或 useEffect 落盘
    const cur = useRef(null); cur.current = draft;
    const setDraft = upd => { const base = cur.current || loadDraft(); const next = typeof upd === "function" ? upd(base) : upd; cur.current = next;
      if (next) saveLive(key, next); setDraft0(next); };
    useLiveOn(key, () => { if (cur.current) { const v = loadDraft(); if (v) { cur.current = v; setDraft0(v); } } });
    return [draft, setDraft, loadDraft, clearDraft];
  }

  function CameraTrip(props) {
    const chars = props.characters || [];
    const [trips, setTrips] = useLiveList(KEY, load);
    const [openId, setOpenId] = useState(null);
    const [npcOpen, setNpcOpen] = useState(false);   // 配角那一格展开没有（camera.js 的 npcFold）
    // 新建：{ids, meGo, remember, place, stops}；没按出发就退出去的那一版留着（useDraft，三样共用）
    const [draft, setDraft, loadDraft, clearDraft] = useDraft("x_tripDraft", v => Array.isArray(v.ids) && Array.isArray(v.stops) && (v.stops.length || String(v.place || "").trim()));
    const [busy, setBusy] = useBusy(KEY);
    const [journal, setJournal] = useState(false);   // 走完以后的旅行手账（她 2026-11-28「都做吧」）
    const [replyAt, setReplyAt] = useState(-1), [replyTx, setReplyTx] = useState("");
    const toast = m => props.toast && props.toast(m);
    const put = list => { setTrips(list); store(list); };
    const names = {}; chars.forEach(c => { names[c.id] = c.name; });
    const { card, pill, big, page, inp, hero, empty, item } = makeUI({ page: "trippage", card: "tripcard", btn: "tripbtn" }, "trip");

    // ── 新的旅行 ──
    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p));
      const setStop = (i, p) => set({ stops: d.stops.map((s, j) => j === i ? Object.assign({}, s, p) : s) });
      const tog = id => set({ ids: d.ids.indexOf(id) >= 0 ? d.ids.filter(x => x !== id) : d.ids.concat([id]) });
      const defSender = () => d.ids.length > 1 ? "all" : d.ids[0] || "";
      const plan = async () => {
        if (busy) return; if (!d.ids.length) { toast("先挑谁去"); return; }
        setBusy("plan");
        try { const st = await props.onTripPlan(d.ids, d.place, d.meGo); if (!st.length) throw new Error("没排出来，再试一次");
          set({ stops: st.map((x, i) => ({ place: x.place, plan: x.plan, sender: d.ids.length > 1 ? d.ids[i % d.ids.length] : d.ids[0], style: "auto" })) }); }
        catch (e) { toast("没排成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const go = () => {
        const stops = d.stops.filter(s => String(s.place || "").trim()).map(s => Object.assign({}, s, { sender: s.sender === "all" ? (d.ids.length > 1 ? "all" : d.ids[0]) : (d.ids.indexOf(s.sender) >= 0 ? s.sender : defSender()) }));
        if (!d.ids.length || !stops.length) { toast("至少一个人、一站"); return; }
        const t = { id: "trip_" + Date.now().toString(36), ts: Date.now(), title: String(d.place || "").trim().slice(0, 20) || stops[0].place, ids: d.ids, meGo: !!d.meGo, remember: !!d.remember, meMask: d.meGo ? (props.camMask || "") : "", wearLock: lockOf(d, d.ids.concat(d.meGo ? ["me"] : [])), stops: stops.map(s => Object.assign({}, s, { card: null })) };
        put([t].concat(trips)); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      return page("新的旅行", () => setDraft(null), [
        card("who", "谁去", "可以多选", h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: "12px 6px" } },
          (() => { const f = window.CameraKit.npcFold(chars, p => d.ids.indexOf(p.id) >= 0, npcOpen); return f.list.map(p => { const on = d.ids.indexOf(p.id) >= 0;
            return h("button", { key: p.id, "data-wk": "tripone", "data-on": on ? "1" : "0", onClick: () => tog(p.id), style: { border: "none", background: "transparent", color: INK, textAlign: "center", padding: 0 } },
              h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 3, background: on ? GRAD : "transparent" } }, h("div", { style: { borderRadius: "50%", padding: 2, background: "#f4efe5" } }, typeof Avatar === "function" ? h(Avatar, { character: p, size: 48 }) : null)),
              h("div", { style: { fontSize: FS(11.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name)); }).concat([window.CameraKit.npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { color: SUB })]); })())),
        card("opts", "出发前", null, h("div", null,
          h("div", { style: { display: "flex", gap: 8, marginBottom: 8, alignItems: "center" } }, h("span", { style: { fontSize: FS(12.5), width: 56, flexShrink: 0 } }, "你去吗"),
            pill("一起去", d.meGo, () => set({ meGo: true }), "mego"), pill("在家等明信片", !d.meGo, () => set({ meGo: false }), "mestay")),
          h("div", { style: { display: "flex", gap: 8, alignItems: "center" } }, h("span", { style: { fontSize: FS(12.5), width: 56, flexShrink: 0 } }, "记忆"),
            pill("记进记忆", d.remember, () => set({ remember: true }), "remember"), pill("不记", !d.remember, () => set({ remember: false }), "noremember")),
          h("div", { style: { fontSize: FS(10.5), color: SUB, marginTop: 8, lineHeight: 1.6 } }, "一起去：合照里有你，话是写给同行的你；记进记忆：每寄一站记一条，以后聊天TA记得去过。"))),
        d.ids.length ? card("wear", "这一趟穿什么", "整趟一身；空着就照目的地和天气配", h(WearLock, { ids: d.ids.concat(d.meGo ? ["me"] : []), nameOf: id => id === "me" ? (props.meName || "我") : (names[id] || ""), value: d.wearLock, onChange: v => set({ wearLock: v }), closetOf: props.closetOf, leadId: d.ids[0] })) : null,
        card("where", "去哪儿", "景点、城市、随便一句，或者空着让 TA 们自己挑", h("div", null,
          inp(d.place, v => set({ place: v }), "写一个地方（空着＝TA 们自己挑）", "place", 2),
          h("button", { "data-wk": "tripbtn", "data-part": "plan", onClick: plan, style: { marginTop: 8, padding: "4px 0", border: "none", background: "transparent", color: GRAD, fontSize: FS(13), fontWeight: 600, opacity: busy ? .6 : 1, whiteSpace: "nowrap" } }, busy === "plan" ? "在排…" : "→ " + (d.stops.length ? "重新排一版" : "让 AI 排一版")),
          h("span", { style: { fontSize: FS(10.5), color: SUB, marginLeft: 8 } }, "排完都能改，也能自己加"),
          d.stops.length ? h("button", { "data-wk": "tripbtn", "data-part": "cleardraft", onClick: () => { clearDraft(); setDraft({ ids: d.ids, meGo: d.meGo, remember: d.remember, place: "", stops: [] }); }, style: { display: "block", marginTop: 6, padding: "4px 0", border: "none", background: "transparent", color: SUB, fontSize: FS(11.5) } }, "清空这一版，从头写") : null)),
        card("stops", "路线", d.stops.length ? d.stops.length + " 站，一站寄一张" : "还没有站", h("div", null,
          d.stops.map((s, i) => h("div", { key: i, "data-wk": "tripstop", style: { padding: "2px 0", marginBottom: 18 } },
            h("div", { style: { display: "flex", gap: 6, alignItems: "center", marginBottom: 6 } },
              h("span", { style: { width: 26, flexShrink: 0, color: PINK, fontFamily: SERIF, fontSize: FS(18) } }, String(i + 1).padStart(2, "0")),
              h("div", { style: { flex: 1 } }, inp(s.place, v => setStop(i, { place: v }), "地名", "stopplace")),
              i > 0 ? h("button", { "data-wk": "tripbtn", "data-part": "up", onClick: () => { const a = d.stops.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; set({ stops: a }); }, style: { border: "none", background: "transparent", color: SUB, fontSize: FS(14), padding: "0 4px" } }, "↑") : null,
              h("button", { "data-wk": "tripbtn", "data-part": "delstop", onClick: () => set({ stops: d.stops.filter((_, j) => j !== i) }), style: { border: "none", background: "transparent", color: SUB, fontSize: FS(16), padding: "0 4px" } }, "×")),
            inp(s.plan, v => setStop(i, { plan: v }), "在那儿做什么（可空）", "stopplan", 2),
            h("div", { style: { display: "flex", gap: 6, overflowX: "auto", marginTop: 8, alignItems: "center" } }, h("span", { style: { fontSize: FS(11), color: SUB, flexShrink: 0 } }, "谁寄"),
              (d.ids.length > 1 ? [["all", "大家一起"]] : []).concat(d.ids.map(id => [id, names[id] || "?"])).map(([k, zh]) => h(React.Fragment, { key: k }, pill(zh, s.sender === k, () => setStop(i, { sender: k }), "sender")))),
            h("div", { style: { display: "flex", gap: 6, overflowX: "auto", marginTop: 6, alignItems: "center" } }, h("span", { style: { fontSize: FS(11), color: SUB, flexShrink: 0 } }, "样子"),
              [["auto", "让TA挑"]].concat(STYLES.map(x => [x.id, x.zh])).map(([k, zh]) => h(React.Fragment, { key: k }, pill(zh, s.style === k, () => setStop(i, { style: k }), "style")))))),
          h("button", { "data-wk": "tripbtn", "data-part": "addstop", onClick: () => set({ stops: d.stops.concat([{ place: "", plan: "", sender: defSender(), style: "auto" }]) }), style: { width: "100%", padding: "8px 0", border: "none", background: "transparent", color: PINK, fontSize: FS(12.5), fontWeight: 600 } }, "＋ 加一站"), props.onPlanOne ? h("button", { "data-wk": "tripbtn", "data-part": "planone", disabled: !!busy, onClick: async () => { if (busy) return; setBusy("one"); try { const more = await props.onPlanOne("trip", d); set({ stops: (d.stops || []).concat(Array.isArray(more) ? more : [more]) }); } catch (e) { toast("没想出来：" + String(e && e.message || e).slice(0, 60)); } finally { setBusy(""); } }, style: { width: "100%", padding: "9px 0", marginTop: 6, border: "1px dashed rgba(127,127,127,.35)", borderRadius: 10, background: "transparent", color: "inherit", opacity: busy ? .6 : .85, fontSize: FS(12.5) } }, busy === "one" ? "在想…" : "✦ 让TA想几站") : null))
      ], big("出发", go, "go", !d.ids.length || !d.stops.some(s => String(s.place || "").trim())));
    }

    // ── 一趟旅行：收到的明信片一张张往下排，下一站点了才寄 ──
    const trip = trips.find(t => t.id === openId);
    if (trip) {
      const next = trip.stops.findIndex(s => !s.card), stop = next >= 0 ? trip.stops[next] : null;
      // 寄第 idx 站；寄过的就是重寄（她 2026-11-28「旅行也可以重roll吗」）：新的成了才换掉旧的；重寄不再记一条记忆，免得同一站记两遍
      const sendAt = async idx => {
        const stop = trip.stops[idx]; if (busy || !stop) return; const redo = !!stop.card; setBusy(redo ? "redo:" + idx : "send");
        try {
          const r = await props.onTripCard(redo ? Object.assign({}, trip, { remember: false }) : trip, idx, STYLES);
          const k = "img_trip_" + Date.now().toString(36);
          if (typeof idbImgPut === "function") await idbImgPut(k, r.blob);
          const style = stop.style !== "auto" ? stop.style : (r.style || STYLES[Math.floor(Math.random() * STYLES.length)].id);
          const c = { imgKey: k, wear: Array.isArray(r.wear) ? r.wear : [], castPids: r.castPids || [], kind: r.kind, kindZh: ({ self: "自拍", other: "别人帮拍", group: "合照" })[r.kind] || "", scene: r.scene, shot: r.shot || "", texts: r.texts, style, mishap: r.mishap || "", souvenir: r.souvenir || null, story: r.story || "", ts: Date.now() };
          const list = load().map(t => t.id === trip.id ? Object.assign({}, t, { stops: t.stops.map((s, i) => i === idx ? Object.assign({}, s, { card: c }) : s) }) : t);
          put(list);
          if (redo && stop.card.imgKey && typeof idbImgDel === "function") { try { await idbImgDel(stop.card.imgKey); } catch (e) {} }
        } catch (e) { toast("没寄成：" + String(e && e.message || e).slice(0, 80)); }
        finally { setBusy(""); }
      };
      const send = () => sendAt(next);
      // 只重拍照片：字和故事不动，换掉 imgKey；先问哪里不对（askFix）
      const reshoot = fixThen(async idx => {
        const stop = trip.stops[idx]; if (busy || !stop || !stop.card || !props.onTripReshoot) return; setBusy("shot:" + idx);
        try {
          const blob = await props.onTripReshoot(trip, idx), k = "img_trip_" + Date.now().toString(36);
          if (typeof idbImgPut === "function") await idbImgPut(k, blob);
          put(load().map(t => t.id === trip.id ? Object.assign({}, t, { stops: t.stops.map((s, i) => i === idx ? Object.assign({}, s, { card: Object.assign({}, s.card, { imgKey: k }) }) : s) }) : t));
          if (stop.card.imgKey && typeof idbImgDel === "function") { try { await idbImgDel(stop.card.imgKey); } catch (e) {} }
        } catch (e) { toast("没拍成：" + String(e && e.message || e).slice(0, 80)); }
        finally { setBusy(""); }
      });
      const del = () => {
        // 同上：不用 window.confirm
        const go = async () => {
          for (const s of trip.stops) if (s.card && s.card.imgKey && typeof idbImgDel === "function") { try { await idbImgDel(s.card.imgKey); } catch (e) {} }
          put(load().filter(t => t.id !== trip.id)); setOpenId(null);
        };
        if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这趟旅行？", "明信片和照片都会删掉（已经存到手机的不受影响）", go, "删掉");
        else go();
      };
      const save = async (c, s) => { try { const b = await drawCard(c, s, names); if (typeof saveFile === "function") await saveFile(new File([b], "明信片-" + s.place + ".jpg", { type: "image/jpeg" })); } catch (e) { toast("没存下来：" + String(e && e.message || e).slice(0, 60)); } };
      const who = s => s.sender === "all" ? "大家一起" : names[s.sender] || "TA";
      const got = trip.stops.filter(s => s.card);
      const patchTrip = fn => put(load().map(t => t.id === trip.id ? fn(t) : t));
      const reply = async si => {
        const tx = replyTx.trim(); if (busy || !tx) return; setBusy("reply");
        try { const r = await props.onTripMore("reply", trip, si, tx);
          patchTrip(t => Object.assign({}, t, { stops: t.stops.map((s, i) => i === si && s.card ? Object.assign({}, s, { card: Object.assign({}, s.card, { thread: (s.card.thread || []).concat([{ from: "me", text: tx, ts: Date.now() }, { from: "ta", pid: r.pid, text: r.text, ts: Date.now() }]) }) }) : s) }));
          setReplyAt(-1); setReplyTx(""); }
        catch (e) { toast("没寄到：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const makeJournal = async () => {
        if (busy) return; setBusy("journal");
        try { const r = await props.onTripMore("journal", trip); patchTrip(t => Object.assign({}, t, { journal: Object.assign({}, r, { ts: Date.now() }) })); setJournal(true); }
        catch (e) { toast("手账没做成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const nextTrip = () => { const n = trip.journal && trip.journal.next; setJournal(false); setOpenId(null); setDraft({ ids: trip.ids.slice(), meGo: trip.meGo, remember: trip.remember, wearLock: Object.assign({}, trip.wearLock || {}), place: n ? n.place : "", stops: [] }); };
      if (journal && trip.journal) {
        const j = trip.journal, souv = got.filter(s => s.card.souvenir);
        return page("旅行手账", () => setJournal(false), [
          h("div", { key: "jr", "data-wk": "tripjournal", style: { position: "relative", background: "#fbf8f2", margin: "14px -4px 0", padding: "30px 20px 34px", borderRadius: 2, boxShadow: "0 1px 2px rgba(60,50,30,.15), 0 18px 36px -24px rgba(60,50,30,.5)", color: INK, borderTop: "3px double rgba(38,48,61,.35)", borderBottom: "3px double rgba(38,48,61,.35)" } },
            h("div", { style: { display: "flex", justifyContent: "flex-end", marginTop: -14 } }, typeof PhoneShotBtn === "function" ? h(PhoneShotBtn, { color: SUB, name: "旅行手账-" + (j.title || trip.title).slice(0, 12).replace(/[\\/:*?"<>|]/g, "") }) : null),
            h("div", { style: { textAlign: "center", fontSize: FS(10.5), letterSpacing: ".35em", color: PINK } }, "旅行手账"),
            h("div", { style: { textAlign: "center", fontSize: FS(22), fontWeight: 600, letterSpacing: ".1em", margin: "6px 0 4px", fontFamily: "'Songti SC','Noto Serif SC',serif" } }, j.title || trip.title),
            h("div", { style: { textAlign: "center", fontSize: FS(11.5), color: SUB } }, trip.ids.map(id => names[id]).filter(Boolean).join("、") + (trip.meGo ? " 和你" : "")),
            // 路线：几站串成一条虚线
            h("div", { "data-wk": "tripjroute", style: { display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: "6px 0", margin: "20px 0 22px", fontSize: FS(12) } },
              got.map((s, i) => h(React.Fragment, { key: i }, i ? h("span", { style: { margin: "0 8px", color: SUB, fontSize: FS(11) } }, "✈") : null,
                h("span", null, s.place)))),
            // 明信片照片：错落贴着
            h("div", { "data-wk": "tripjphotos", style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 } }, got.map((s, i) => h("div", { key: i, style: { background: "#fff", padding: "6px 6px 8px", boxShadow: "0 6px 14px -8px rgba(0,0,0,.3)", transform: "rotate(" + (i % 2 ? 2 : -2) + "deg)" } },
              h(JImg, { k: s.card.imgKey }), h("div", { style: { fontFamily: HAND, fontSize: FS(12.5), textAlign: "center", marginTop: 4 } }, s.place)))),
            souv.length ? h("div", { "data-wk": "tripjsouvenir", style: { marginTop: 24 } },
              h("div", { style: { fontSize: FS(11), letterSpacing: ".25em", color: PINK, marginBottom: 6 } }, "带回来的"),
              souv.map((s, i) => h("div", { key: i, style: { fontSize: FS(12.5), lineHeight: 1.7 } }, "· " + s.card.souvenir.name, h("span", { style: { color: SUB, fontSize: FS(11) } }, "　" + s.place + "　" + (names[s.card.souvenir.pid] || ""))))) : null,
            j.summary ? h("div", { "data-wk": "tripjsummary", style: { marginTop: 24, fontFamily: HAND, fontSize: FS(16.5), lineHeight: 1.7, whiteSpace: "pre-wrap" } }, TX(j.summary), h("div", { style: { textAlign: "right", marginTop: 10 } }, "—— " + (names[j.pid] || ""))) : null),
          j.next ? h("div", { key: "nx", "data-wk": "tripnext", style: { textAlign: "center", margin: "30px 8px 10px" } },
            h("div", { style: { fontSize: FS(11), letterSpacing: ".25em", color: PINK } }, "下一站"),
            h("div", { style: { fontSize: FS(18), fontWeight: 600, margin: "6px 0", fontFamily: "'Songti SC','Noto Serif SC',serif" } }, j.next.place),
            j.next.why ? h("div", { style: { fontSize: FS(12.5), color: SUB, lineHeight: 1.7 } }, (names[j.next.pid] || "TA") + "：", TX(j.next.why)) : null) : null,
          h("div", { key: "redo", style: { textAlign: "center", marginTop: 14 } }, h("button", { "data-wk": "tripbtn", "data-part": "rejournal", disabled: !!busy, onClick: makeJournal, style: { border: "none", background: "transparent", color: SUB, fontSize: FS(12) } }, busy === "journal" ? "在重贴…" : "重做这页手账"))
        ], j.next ? big("就去" + j.next.place, nextTrip, "nexttrip") : null);
      }
      return page(trip.title, () => setOpenId(null), [
        h("div", { key: "meta", "data-wk": "triphead", style: { textAlign: "center", padding: "18px 4px 22px", marginBottom: 18, borderBottom: "1px dashed rgba(38,48,61,.25)" } },
          h("div", { style: { fontSize: FS(10), letterSpacing: ".4em", color: PINK } }, "旅途"),
          h("div", { style: { fontSize: FS(24), fontWeight: 600, fontFamily: SERIF, letterSpacing: ".1em", margin: "8px 0 10px", color: INK } }, (typeof transShow === "function" ? transShow(trip.title) : trip.title)),
          h("div", { style: { fontSize: FS(12), color: INK, lineHeight: 1.9 } }, trip.stops.map((s, i) => h("span", { key: i, style: { color: s.card ? INK : i === next ? PINK : "#b9b1a3", fontWeight: i === next ? 600 : 400 } }, (i ? "  ✈  " : "") + s.place))),
          h("div", { style: { fontSize: FS(11), color: SUB, marginTop: 6 } }, trip.ids.map(id => names[id]).filter(Boolean).join("、") + (trip.meGo ? " 和你" : "") + "　·　" + (trip.remember ? "记进记忆" : "不记进记忆"))),
        got.length ? null : h("div", { key: "empty", style: { textAlign: "center", color: SUB, fontSize: FS(12.5), padding: "30px 0" } }, "还没寄出第一张"),
        got.map((s, i) => { const si = trip.stops.indexOf(s), c = s.card;
          return h("div", { key: i, style: { marginBottom: 30 } }, h(Postcard, { card: c, stop: s, names, onSave: () => save(c, s) }),
            h(StoryFold, { th: {}, text: c.story, label: "这一站", wk: "tripstory", bg: "rgba(38,48,61,.05)" }),
            c.mishap ? h("div", { "data-wk": "tripmishap", style: { fontSize: FS(12), color: SUB, lineHeight: 1.7, margin: "10px 4px 0" } }, h("span", { style: { color: PINK, marginRight: 6 } }, "路上"), TX(c.mishap)) : null,
            c.souvenir ? h("div", { "data-wk": "tripsouvenir", style: { fontSize: FS(12), color: SUB, lineHeight: 1.7, margin: "4px 4px 0" } }, h("span", { style: { color: PINK, marginRight: 6 } }, "带给你"), h("span", { style: { color: INK } }, TX(c.souvenir.name)), c.souvenir.why ? h("span", null, "　", TX(c.souvenir.why)) : "") : null,
            (c.thread || []).length ? h("div", { "data-wk": "tripthread", style: { margin: "10px 4px 0" } }, c.thread.map((x, j) => h("div", { key: j, style: { textAlign: x.from === "me" ? "right" : "left", fontFamily: x.from === "me" ? "inherit" : HAND, fontSize: FS(x.from === "me" ? 12.5 : 15), color: x.from === "me" ? SUB : INK, lineHeight: 1.6, marginTop: 6, whiteSpace: "pre-wrap" } }, TX(x.text)))) : null,
            props.onTripMore ? (replyAt === si ? h("div", { style: { margin: "8px 4px 0" } },
              h("textarea", { "data-wk": "tripreply", value: replyTx, rows: 2, placeholder: "回一句给寄明信片的人", onChange: e => setReplyTx(e.target.value), style: { width: "100%", boxSizing: "border-box", border: "none", borderBottom: "1px solid rgba(38,48,61,.18)", background: "transparent", color: INK, fontSize: FS(13), padding: "6px 0", resize: "none", outline: "none", fontFamily: "inherit" } }),
              h("div", { style: { textAlign: "right" } }, h("button", { "data-wk": "tripbtn", "data-part": "sendreply", disabled: !!busy || !replyTx.trim(), onClick: () => reply(si), style: { border: "none", background: "transparent", color: GRAD, fontWeight: 600, fontSize: FS(12.5), padding: "4px 0", opacity: busy || !replyTx.trim() ? .5 : 1 } }, busy === "reply" ? "寄过去了…" : "寄回去")))
              : h("div", { style: { display: "flex", justifyContent: "flex-end", gap: 18, margin: "4px 4px 0" } },
                props.onTripReshoot ? h("button", { "data-wk": "tripbtn", "data-part": "reshoot", disabled: !!busy, onClick: () => reshoot(si), style: { border: "none", background: "transparent", color: SUB, fontSize: FS(12), padding: "4px 0" } }, busy === "shot:" + si ? "在拍…" : "只重拍照片") : null,
                h("button", { "data-wk": "tripbtn", "data-part": "resend", disabled: !!busy, onClick: () => sendAt(si), style: { border: "none", background: "transparent", color: SUB, fontSize: FS(12), padding: "4px 0", opacity: busy && busy !== "redo:" + si ? .5 : 1 } }, busy === "redo:" + si ? "在重寄…" : "重寄这一张"),
                h("button", { "data-wk": "tripbtn", "data-part": "reply", onClick: () => { setReplyAt(si); setReplyTx(""); }, style: { border: "none", background: "transparent", color: SUB, fontSize: FS(12), padding: "4px 0" } }, "回一句"))) : null); }),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 24 } }, h("button", { "data-wk": "tripbtn", "data-part": "deltrip", onClick: del, style: { border: "none", background: "transparent", color: SUB, opacity: .7, fontSize: FS(11.5) } }, "删掉这趟旅行"))
      ], stop ? h("div", null,
        h("div", { style: { fontSize: FS(11), color: SUB, textAlign: "center", marginBottom: 8 } }, busy === "send" ? "在写、在拍…要等半分钟左右" : "下一站：" + stop.place + " · " + who(stop) + "寄"),
        big(busy === "send" ? "在路上…" : "寄这一站", send, "send", !!busy))
        : props.onTripMore ? h("div", null, h("div", { style: { fontSize: FS(11), color: SUB, textAlign: "center", marginBottom: 8 } }, busy === "journal" ? "在贴手账…" : trip.journal ? "这趟走完了" : "这趟走完了：做一页旅行手账"),
            big(busy === "journal" ? "在贴…" : trip.journal ? "翻开手账" : "做旅行手账", () => trip.journal ? setJournal(true) : makeJournal(), "journal", !!busy))
        : h("div", { style: { textAlign: "center", color: SUB, fontSize: FS(12.5), padding: "8px 0" } }, "这趟走完了"));
    }

    // ── 旅行列表 ──
    return page("旅行", props.onBack, [
      hero("出门走走", "挑几个人、写一个地方，排出几站。每到一站寄回一张明信片：正面是TA在那儿拍的照，背面是TA写给你的话。", "每寄一张：一次聊天模型＋一张图"),
      trips.length ? trips.map(t => { const n = t.stops.filter(s => s.card).length, c0 = (t.stops.find(s => s.card) || {}).card;
        return item(t.id, "tripitem", () => setOpenId(t.id), h(TripThumb, { k: c0 && c0.imgKey }), t.title,
          t.ids.map(id => names[id]).filter(Boolean).join("、") + (t.meGo ? " 和你" : ""),
          n >= t.stops.length ? "走完了 · " + n + " 张明信片" : "收到 " + n + " / " + t.stops.length); })
        : empty("还没出过门，点下面开始第一趟")
    ], big(loadDraft() ? "接着排上次没出发的旅行" : "新的旅行", () => setDraft(loadDraft() || { ids: [], meGo: false, remember: true, place: "", stops: [] }), "new"));
  }
  function JImg({ k }) { const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k) : null; return url ? h("img", { src: url, style: { display: "block", width: "100%", aspectRatio: "1", objectFit: "cover" } }) : h("div", { style: { aspectRatio: "1", background: "#f1e4ea" } }); }
  function TripThumb({ k }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k) : null;
    return h("div", { style: { width: 66, height: 66, borderRadius: 3, overflow: "hidden", flexShrink: 0, background: THEMES.trip.hero, display: "flex", alignItems: "center", justifyContent: "center" } },
      url ? h("img", { src: url, style: { width: "100%", height: "100%", objectFit: "cover" } }) : icon(ICONS.trip, 26));
  }
  window.CameraTrip = CameraTrip;
  window.CameraTrip.STYLES = STYLES;
  // 第三人称短篇（她 2026-12-01「能不能支撑多写点」）：旅行一站、巡演一站、真人秀一期、漂流相机一张各一段；平时只露前三行，点开看全文，不把照片挤下去
  // 整趟一身（她 2026-12-03「做吧 整趟一身」）：上镜的每个人后面一格，空着让模型照场合配，填了这一趟每张都穿这身；
  //   能自己写，也能从这个人的衣柜里挑。旅行、漂流相机、真人秀三处开局共用这一个
  // 存的时候只留这一趟真上镜的人那几格
  const lockOf = (d, ids) => { const o = {}; Object.keys((d && d.wearLock) || {}).forEach(id => { const t = String(d.wearLock[id] || "").trim(); if (t && (ids || []).indexOf(id) >= 0) o[id] = t; }); return o; };
  function WearLock({ ids, nameOf, value, onChange, closetOf, leadId, ink, sub, line }) {
    const v = value || {}, list = (ids || []).filter(Boolean);
    if (!list.length) return null;
    const put = (id, t) => { const n = Object.assign({}, v); if (String(t || "").trim()) n[id] = String(t).slice(0, 80); else delete n[id]; onChange(n); };
    return h("div", { "data-wk": "wearlock" }, list.map(id => { const cl = typeof closetOf === "function" ? closetOf(id, leadId) : [];
      return h("div", { key: id, "data-wk": "wearlockrow", style: { display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderBottom: "1px solid " + (line || "rgba(127,127,127,.18)") } },
        h("span", { style: { flexShrink: 0, minWidth: 48, maxWidth: 88, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: FS(12.5), color: sub || SUB } }, nameOf(id)),
        h("input", { "data-wk": "wearlockinput", value: v[id] || "", placeholder: "空着就照场合配", onChange: e => put(id, e.target.value),
          style: { flex: 1, minWidth: 0, minHeight: 36, border: "none", background: "transparent", outline: "none", fontSize: FS(13), color: ink || INK } }),
        cl.length ? h("select", { "data-wk": "wearlockcloset", value: "", onChange: e => { if (e.target.value) put(id, e.target.value); },
          style: { flexShrink: 0, maxWidth: 92, minHeight: 36, border: "1px solid " + (line || "rgba(127,127,127,.3)"), borderRadius: 8, background: "transparent", fontSize: FS(12), color: sub || SUB } },
          h("option", { value: "" }, "衣柜"), cl.map((x, i) => h("option", { key: i, value: x }, x.length > 18 ? x.slice(0, 18) + "…" : x))) : null); }));
  }
  function StoryFold({ th, text, label, wk, ink, bg }) {
    const [open, setOpen] = useState(false), [zh, setZh] = useState(false);
    if (!String(text || "").trim()) return null;
    // 一段段「原文 | 中文」（群友 2026-12-19 旅行截图：竖线原样摆着、没有翻译键）：只摆原文，底下一颗「译」点了每段下面出中文
    const lines = String(text).split("\n"), bis = lines.map(x => typeof splitBilingual === "function" && /[|｜│︱┃]/.test(x) ? splitBilingual(x.trim()) : null), hasBi = bis.some(b => b && b.zh);
    return h("button", { "data-wk": wk, "data-on": open ? "1" : "0", onClick: () => setOpen(!open),
      style: { display: "block", width: "100%", textAlign: "left", border: "none", margin: "12px 0 0", padding: "13px 14px 11px", borderRadius: 12, background: bg || "rgba(255,255,255,.06)", color: ink || th.ink || INK } },
      h("div", { style: { fontSize: FS(10.5), color: (th.accent || PINK), letterSpacing: ".2em", marginBottom: 6 } }, label),
      h("div", { style: Object.assign({ fontSize: FS(13.5), lineHeight: 1.75, whiteSpace: "pre-wrap" }, open ? {} : { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }) },
        hasBi ? lines.map((x, i) => { const b = bis[i]; return b && b.zh ? h("span", { key: i }, b.text, zh ? h("span", { "data-wk": "camstoryzh", style: { display: "block", fontSize: FS(12), color: SUB, opacity: .9 } }, b.zh) : null, i < lines.length - 1 ? "\n" : "") : (x + (i < lines.length - 1 ? "\n" : "")); }) : TX(text)),
      h("div", { style: { display: "flex", justifyContent: "flex-end", gap: 16, fontSize: FS(11), color: (th.accent || PINK), marginTop: 6 } },
        hasBi ? h("span", { role: "button", "data-wk": "camstorytrans", "data-on": zh ? "1" : "0", onClick: e => { e.stopPropagation(); setZh(!zh); if (!open) setOpen(true); } }, zh ? "收起翻译" : "看翻译") : null,
        h("span", null, open ? "收起" : "展开全文")));
  }

  // 重拍先问哪里不对（群友 2026-12-07「cos 的兽耳容易漏掉，重新生图的时候可以选原因」）：相机所有玩法的「重拍这张」都从这儿过。
  //   挑一个原因、可以再补一句，交给 window.__camFix，app.js 的 castShotBlob 拍这一张时放在画面要求最前面；点「算了」就不拍
  const FIX_WHY = [["detail", "漏了细节"], ["face", "脸不像"], ["outfit", "衣服、造型不对"], ["pose", "姿势、构图"], ["any", "就是再来一张"]];
  function askFix() {
    return new Promise(res => {
      const box = document.createElement("div"); box.setAttribute("data-wk", "camfixask"); document.body.appendChild(box);
      const done = v => { try { ReactDOM.unmountComponentAtNode(box); } catch (e) {} box.remove(); res(v); };
      function Ask() {
        const [why, setWhy] = useState("detail"), [more, setMore] = useState("");
        const zh = (FIX_WHY.find(x => x[0] === why) || [])[1] || "";
        const ok = () => done(why === "any" ? "" : zh + (more.trim() ? "：" + more.trim() : ""));
        return h("div", { onClick: e => { if (e.target === e.currentTarget) done(null); }, style: { position: "fixed", inset: 0, zIndex: 90, background: "rgba(20,18,15,.45)", display: "flex", alignItems: "flex-end", justifyContent: "center" } },
          h("div", { "data-wk": "camfixcard", style: { width: "100%", maxWidth: 520, background: "#faf7f2", color: INK, borderRadius: "18px 18px 0 0", padding: "18px 16px calc(env(safe-area-inset-bottom, 0px) + 16px)", boxSizing: "border-box" } },
            h("div", { style: { fontSize: FS(15), fontWeight: 700 } }, "这张哪里不对"),
            h("div", { style: { fontSize: FS(11.5), color: SUB, marginTop: 4, lineHeight: 1.6 } }, "挑一个，重拍这张图时照着改"),
            h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 } },
              FIX_WHY.map(([k, t]) => h("button", { key: k, "data-wk": "camfixwhy", "data-on": why === k ? "1" : "0", onClick: () => setWhy(k),
                style: { padding: "7px 13px", borderRadius: 999, border: "1px solid " + (why === k ? INK : "rgba(38,48,61,.2)"), background: why === k ? INK : "transparent", color: why === k ? "#faf7f2" : INK, fontSize: FS(13) } }, t))),
            why !== "any" ? h("input", { "data-wk": "camfixmore", value: more, onChange: e => setMore(e.target.value), placeholder: why === "detail" ? "漏了什么（比如头上该有的、手里该拿的）" : "再说一句哪里不对（可以空着）",
              style: { display: "block", width: "100%", boxSizing: "border-box", marginTop: 12, height: 42, borderRadius: 11, border: "1px solid rgba(38,48,61,.2)", background: "#fff", color: INK, padding: "0 12px", fontSize: FS(13.5), outline: "none" } }) : null,
            h("div", { style: { display: "flex", gap: 10, marginTop: 14 } },
              h("button", { "data-wk": "camfixcancel", onClick: () => done(null), style: { flex: 1, height: 44, borderRadius: 12, border: "1px solid rgba(38,48,61,.2)", background: "transparent", color: INK, fontSize: FS(14) } }, "算了"),
              h("button", { "data-wk": "camfixgo", onClick: ok, style: { flex: 2, height: 44, borderRadius: 12, border: "none", background: INK, color: "#faf7f2", fontSize: FS(14), fontWeight: 700 } }, "重拍"))));
      }
      ReactDOM.render(h(Ask), box);
    });
  }
  // 包一层：先问，再拍；拍完把那句收回来，别带到下一张
  //   ask＝false（还没出过图、这是补拍）就不问
  const fixThen = (fn, ask) => async (...a) => { const why = ask === false ? "" : await askFix(); if (why === null) return; window.__camFix = why; try { return await fn(...a); } finally { window.__camFix = ""; } };
  window.CameraTrip.kit = { biWrap, askFix, fixThen, StoryFold, WearLock, lockOf, useBusy, useLiveList, saveLive,  makeUI, useDraft, THEMES, wrap, loadImg, HAND, GRAD: "linear-gradient(135deg,#ff5f9e 0%,#ff8a7a 55%,#ffb36b 100%)", INK, SUB, PINK, FS, dateZh, AIRMAIL, SERIF };
})();
