// 相机（她 2026-11-26：「想要一个相机，可以带上角色或者大头拍，显示现实景色一起拍」）
//   实景用后置/前置镜头，角色当贴纸叠上去（圆头像、小卡、原图三种样式），拖、两指缩放旋转；
//   滤镜整张一起上（人和景一个色调才不像 P 上去的）；按快门把【看到的这一框】原样画进画布存下来。
//   ⚠️镜头走 CallCamera.create（视频通话那一份），不另写一套 getUserMedia：权限、旧壳拦截、释放设备都在那儿。
//   ⚠️预览和导出用同一份 FILTERS 字串：预览挂 CSS filter，导出挂 ctx.filter；不认 ctx.filter 的浏览器逐像素按同一串算。
(function () {
  const h = React.createElement, useState = React.useState, useRef = React.useRef, useEffect = React.useEffect;
  let camGenJob = null;   // 正在画的那一张（页外，离开相机再回来还认得）
  // 其余几样也挂在页外（她 2026-12-13「你全部管一下呢」）：帮写画面、配衣服、生抠图。在跑的标记和结果都存在 CAM_JOBS，
  //   离开相机再回来还显示在写／在配／在抠，结果回来了就接上（页面已经不在时先存着，下次打开相机再交给它）
  const CAM_JOBS = {};
  const camJobTick = name => { try { window.dispatchEvent(new CustomEvent("camjob", { detail: name })); } catch (e) {} };
  const camJobRun = (name, meta, fn) => { const j = { meta, done: false, used: false }; CAM_JOBS[name] = j; camJobTick(name);
    j.p = Promise.resolve().then(fn).then(v => { j.v = v; }, e => { j.err = String(e && e.message || e); }).then(() => { j.done = true; camJobTick(name); }); return j; };
  function useCamJob(name, onDone) {
    const [, bump] = useState(0), ref = useRef(onDone); ref.current = onDone;
    const take = () => { const j = CAM_JOBS[name]; if (j && j.done && !j.used) { j.used = true; delete CAM_JOBS[name]; ref.current(j); } };
    useEffect(() => { const on = e => { if (e.detail === name) { bump(n => n + 1); take(); } }; window.addEventListener("camjob", on); take(); return () => window.removeEventListener("camjob", on); }, [name]);
    const j = CAM_JOBS[name]; return j && !j.done ? j : null;
  }
  const FS = n => "calc(" + n + "px * var(--app-fs, 1))";
  const FILTERS = [
    { id: "none", zh: "原图", css: "" },
    { id: "film", zh: "胶片", css: "contrast(1.08) saturate(0.85) sepia(0.18)" },
    { id: "polaroid", zh: "拍立得", css: "brightness(1.08) contrast(0.92) saturate(1.1) sepia(0.12)" },
    { id: "warm", zh: "暖阳", css: "sepia(0.25) saturate(1.25) brightness(1.04)" },
    { id: "cool", zh: "冷调", css: "hue-rotate(-12deg) saturate(0.9) brightness(1.04)" },
    { id: "fade", zh: "褪色", css: "contrast(0.82) brightness(1.1) saturate(0.7)" },
    { id: "night", zh: "夜景", css: "brightness(0.92) contrast(1.22) saturate(1.15)" },
    { id: "mono", zh: "黑白", css: "grayscale(1) contrast(1.12)" }
  ];
  // 五根调节条：数值 -100~100，0＝不动
  const ADJ = [["light", "亮度"], ["contrast", "对比"], ["sat", "饱和"], ["warm", "色温"], ["fade", "褪色"]];
  const ADJ0 = { light: 0, contrast: 0, sat: 0, warm: 0, fade: 0 };
  function adjCss(a) {
    if (!a) return ""; const o = [], f = n => +(n).toFixed(3);
    if (a.light) o.push("brightness(" + f(1 + a.light / 250) + ")");
    if (a.contrast) o.push("contrast(" + f(1 + a.contrast / 200) + ")");
    if (a.sat) o.push("saturate(" + f(1 + a.sat / 100) + ")");
    if (a.warm > 0) o.push("sepia(" + f(a.warm / 300) + ")");
    if (a.warm < 0) o.push("hue-rotate(" + f(a.warm / 6) + "deg)");
    if (a.fade) o.push("contrast(" + f(1 - a.fade / 400) + ") brightness(" + f(1 + a.fade / 900) + ")");
    return o.join(" ");
  }
  // 一起逛那句话：圆角白泡泡＋朝下的小尖，跟着贴纸头顶；拍照时同一个形状画进去
  function wrapText(ctx, text, maxW) {
    if (typeof canvasWrap === "function") return canvasWrap(ctx, text, maxW).filter((l, i, a) => l || i < a.length - 1);
    const out = []; let line = "";
    for (const ch of String(text || "")) { if (ch === "\n") { out.push(line); line = ""; continue; } if (ctx.measureText(line + ch).width > maxW && line && !/[，。！？、；：,.!?;:」』）)…~～]/.test(ch)) { out.push(line); line = ch; } else line += ch; }
    if (line) out.push(line); return out;
  }
  function drawBubble(ctx, text, cx, bottomY, W) {
    const fs = Math.round(W * 0.036), pad = fs * 0.7, maxW = W * 0.56;
    ctx.save(); ctx.font = "500 " + fs + "px 'PingFang SC','Noto Sans SC',sans-serif";
    const lines = wrapText(ctx, text, maxW - pad * 2), lh = fs * 1.4;
    const bw = Math.min(maxW, Math.max.apply(null, lines.map(l => ctx.measureText(l).width)) + pad * 2), bh = lines.length * lh + pad * 1.4;
    const x = Math.max(W * 0.03, Math.min(W * 0.97 - bw, cx - bw / 2)), y = Math.max(W * 0.03, bottomY - bh - fs * 0.6), r = fs * 0.8;
    ctx.shadowColor = "rgba(0,0,0,.22)"; ctx.shadowBlur = fs * 0.6; ctx.shadowOffsetY = fs * 0.15; ctx.fillStyle = "rgba(255,255,255,.96)";
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + bw, y, x + bw, y + bh, r); ctx.arcTo(x + bw, y + bh, x, y + bh, r); ctx.arcTo(x, y + bh, x, y, r); ctx.arcTo(x, y, x + bw, y, r); ctx.closePath(); ctx.fill();
    const tx = Math.max(x + r, Math.min(x + bw - r, cx));
    ctx.beginPath(); ctx.moveTo(tx - fs * 0.4, y + bh - 1); ctx.lineTo(tx, y + bh + fs * 0.55); ctx.lineTo(tx + fs * 0.4, y + bh - 1); ctx.fill();
    ctx.shadowColor = "transparent"; ctx.fillStyle = "#2b2230"; ctx.textBaseline = "top";
    lines.forEach((l, i) => ctx.fillText(l, x + pad, y + pad * 0.7 + i * lh + fs * 0.12));
    ctx.restore();
  }
  // 拍立得白边：TA 写的那一行手写在底边上，存到手机／发给TA的就是这一张
  const HAND = "'Long Cang','Ma Shan Zheng','Kaiti SC','STKaiti',KaiTi,cursive";
  async function polaroid(blob, caption, loadImg) {
    const u = URL.createObjectURL(blob); try {
      const im = await loadImg(u); if (!im) return blob; const w = im.naturalWidth, hh = im.naturalHeight, m = Math.round(w * 0.045), bot = Math.round(w * 0.2);
      const cv = document.createElement("canvas"); cv.width = w + m * 2; cv.height = hh + m + bot;
      const ctx = cv.getContext("2d"); ctx.fillStyle = "#fbfaf7"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, m, m);
      try { if (document.fonts && document.fonts.load) await document.fonts.load(Math.round(w * 0.06) + "px 'Long Cang'"); } catch (e) {}
      let fs = Math.round(w * 0.06); ctx.font = fs + "px " + HAND;
      let lines = wrapText(ctx, caption, w);
      while (lines.length > 2 && fs > w * 0.035) { fs = Math.round(fs * 0.88); ctx.font = fs + "px " + HAND; lines = wrapText(ctx, caption, w); }
      lines = lines.slice(0, 2); ctx.fillStyle = "#3a3340"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const lh = fs * 1.15, top = hh + m + bot / 2 - (lines.length - 1) * lh / 2;
      lines.forEach((l, i) => ctx.fillText(l, cv.width / 2, top + i * lh));
      return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
    } finally { URL.revokeObjectURL(u); }
  }
  // ── 撕拉片（她 2026-12-06「相机是不是可以加一个撕拉片」→「就留在相机里，做吧」）──
  //   拍好的那张变成一张盖着的相纸：倒计时走着，从右边往左拖就是撕。撕早了偏白偏淡偏冷，撕晚了偏暗偏浓偏暖，大约 12 秒最好。
  //   撕开得两张：正片（白边、一头糊着显影剂的毛边、随机拉痕和漏光）＋负片（反色发暗的棕黑底、四周一圈奶黄色药水糊边）。
  //   全在本机画布上做，不花调用；每张的毛边、拉痕、漏光现掷，不重样
  const PEEL_BEST = 12;
  const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  // 一圈抖动的边：沿矩形四条边走，每一步往里外随机偏一点；heavy 那一边（药水推开的那头）抖得更狠
  function raggedPath(ctx, x, y, w, hh, amp, R, heavy) {
    const pts = [], step = Math.max(6, Math.round(Math.min(w, hh) / 60));
    const off = side => (R() - 0.5) * amp * (side === heavy ? 4 : 1);
    for (let i = 0; i <= w; i += step) pts.push([x + i, y + off("t")]);
    for (let i = 0; i <= hh; i += step) pts.push([x + w + off("r"), y + i]);
    for (let i = w; i >= 0; i -= step) pts.push([x + i, y + hh + off("b")]);
    for (let i = hh; i >= 0; i -= step) pts.push([x + off("l"), y + i]);
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
  }
  async function peelApart(blob, sec) {
    const u = URL.createObjectURL(blob); try {
      const im = await loadImg(u); if (!im) throw new Error("这张读不出来");
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.round(im.naturalWidth * k), hh = Math.round(im.naturalHeight * k);
      const R = rnd(Math.floor(Math.random() * 2147483646) + 1);
      const e = Math.max(-1, Math.min(1, (sec - PEEL_BEST) / PEEL_BEST));   // <0 撕早了，>0 撕晚了
      const look = e < 0 ? "brightness(" + (1 + 0.28 * -e) + ") contrast(" + (1 - 0.3 * -e) + ") saturate(" + (1 - 0.45 * -e) + ") hue-rotate(" + Math.round(-12 * -e) + "deg)"
        : "brightness(" + (1 - 0.3 * e) + ") contrast(" + (1 + 0.25 * e) + ") saturate(" + (1 + 0.2 * e) + ") sepia(" + (0.08 + 0.22 * e).toFixed(2) + ")";
      const m = Math.round(w * 0.05), heavy = ["t", "b", "l", "r"][Math.floor(R() * 4)], W = w + m * 2, H = hh + m * 2;
      // 底片：先把成色调好
      const base = document.createElement("canvas"); base.width = w; base.height = hh;
      const bx = base.getContext("2d"); bx.drawImage(im, 0, 0, w, hh); pixelFilter(bx, w, hh, look + " sepia(0.06)");
      // ── 正片 ──
      const pos = document.createElement("canvas"); pos.width = W; pos.height = H; const px = pos.getContext("2d");
      px.fillStyle = "#f6f3ec"; px.fillRect(0, 0, W, H);
      px.save(); raggedPath(px, m, m, w, hh, m * 0.18, R, heavy); px.clip(); px.drawImage(base, m, m);
      // 漏光：随机一角一团暖光
      const lx = m + (R() < 0.5 ? 0 : w), ly = m + R() * hh, lg = px.createRadialGradient(lx, ly, 0, lx, ly, w * (0.35 + R() * 0.3));
      lg.addColorStop(0, "rgba(255,140,60," + (0.22 + R() * 0.2).toFixed(2) + ")"); lg.addColorStop(1, "rgba(255,140,60,0)");
      px.globalCompositeOperation = "lighter"; px.fillStyle = lg; px.fillRect(m, m, w, hh);
      // 拉痕：几道顺着撕的方向的细亮线
      px.globalCompositeOperation = "source-over";
      const vert = heavy === "t" || heavy === "b";
      for (let i = 0, n = 2 + Math.floor(R() * 5); i < n; i++) { px.fillStyle = "rgba(255,255,255," + (0.08 + R() * 0.18).toFixed(2) + ")";
        if (vert) px.fillRect(m + R() * w, m, 1 + R() * 2, hh); else px.fillRect(m, m + R() * hh, w, 1 + R() * 2); }
      px.restore();
      // 药水推开的那一头：一溜深棕黑的糊边，往画面里渗一点
      px.fillStyle = "rgba(28,20,14,.92)";
      for (let i = 0, n = 26 + Math.floor(R() * 20); i < n; i++) { const t = R(), d = m * (0.2 + R() * 1.3), r = m * (0.15 + R() * 0.5);
        const cx = heavy === "l" ? m + d * 0.4 : heavy === "r" ? m + w - d * 0.4 : m + t * w, cy = heavy === "t" ? m + d * 0.4 : heavy === "b" ? m + hh - d * 0.4 : m + t * hh;
        const side = heavy === "l" || heavy === "r"; px.beginPath(); px.ellipse(cx, cy, side ? r : r * 2.2, side ? r * 2.2 : r, 0, 0, Math.PI * 2); px.fill(); }
      // ── 负片 ──
      const neg = document.createElement("canvas"); neg.width = W; neg.height = H; const nx = neg.getContext("2d");
      nx.fillStyle = "#14100c"; nx.fillRect(0, 0, W, H);
      const nb = document.createElement("canvas"); nb.width = w; nb.height = hh; const nbx = nb.getContext("2d"); nbx.drawImage(base, 0, 0);
      const id = nbx.getImageData(0, 0, w, hh), d = id.data;
      for (let i = 0; i < d.length; i += 4) { const l = 255 - (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
        d[i] = Math.min(255, l * 0.42 + 18); d[i + 1] = Math.min(255, l * 0.34 + 12); d[i + 2] = Math.min(255, l * 0.26 + 8); }
      nbx.putImageData(id, 0, 0);
      nx.save(); raggedPath(nx, m, m, w, hh, m * 0.22, R, heavy); nx.clip(); nx.drawImage(nb, m, m); nx.restore();
      // 四周一圈奶黄色的显影剂糊边，推开的那头最厚
      for (let i = 0, n = 70 + Math.floor(R() * 40); i < n; i++) { const side = R() < 0.45 ? heavy : ["t", "b", "l", "r"][Math.floor(R() * 4)], t = R(), r = m * (0.12 + R() * (side === heavy ? 0.7 : 0.3));
        const cx = side === "l" ? m * R() : side === "r" ? W - m * R() : t * W, cy = side === "t" ? m * R() : side === "b" ? H - m * R() : t * H;
        nx.fillStyle = "rgba(" + (200 + Math.floor(R() * 30)) + "," + (176 + Math.floor(R() * 30)) + "," + (120 + Math.floor(R() * 30)) + "," + (0.5 + R() * 0.45).toFixed(2) + ")";
        nx.beginPath(); nx.ellipse(cx, cy, r * (1 + R()), r, R() * Math.PI, 0, Math.PI * 2); nx.fill(); }
      const out = cv => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
      return { pos: await out(pos), neg: await out(neg), e };
    } finally { URL.revokeObjectURL(u); }
  }
  // 穿什么（她 2026-11-26「跟情侣空间一样选衣柜或者生成一套新的」）：衣柜里挑几件拼一整套（跟照相馆那排一个用法），或者「配一套新的」——配好挂进TA衣柜、顺手挑上
  function OutfitPick({ name, sets, picked, onToggle, onClear, onGen, busy, dark }) {
    const ink = dark ? "#fff" : "#2b2230", sub = dark ? "rgba(255,255,255,.55)" : "#9a8592", PINK = "#ff5f9e";
    const on = n => picked.indexOf(n) >= 0;
    return h("div", { "data-wk": "camoutfit", style: { marginTop: 10 } },
      h("div", { style: { display: "flex", alignItems: "baseline", gap: 6, fontSize: FS(12), color: ink } },
        h("span", { style: { fontWeight: 600 } }, name + " 穿"),
        h("span", { style: { fontSize: FS(10.5), color: picked.length ? PINK : sub } }, picked.length ? "挑了 " + picked.length + " 件" : sets.length ? "可多选，拼成一整套；不挑就照场景配" : "衣柜还空着，不挑就照场景配"),
        h("span", { style: { flex: 1 } }),
        picked.length ? h("button", { onClick: onClear, style: { border: "none", background: "transparent", color: sub, fontSize: FS(10.5), padding: 0 } }, "不指定") : null),
      h("div", { style: { display: "flex", gap: 6, overflowX: "auto", padding: "6px 0 2px", alignItems: "stretch" } },
        onGen ? h("button", { "data-wk": "cambtn", "data-part": "genfit", onClick: onGen, disabled: !!busy, style: { flexShrink: 0, padding: "6px 11px", borderRadius: 12, border: "1.5px dashed " + PINK, background: "transparent", color: PINK, fontSize: FS(11.5), whiteSpace: "nowrap", opacity: busy ? .6 : 1 } }, busy ? "在配…" : "＋ 配一套新的") : null,
        sets.slice(0, 40).map((x, i) => h("button", { key: i, "data-wk": "camoutfitone", "data-on": on(x.name) ? "1" : "0", onClick: () => onToggle(x.name),
          style: { flexShrink: 0, maxWidth: 170, textAlign: "left", padding: "6px 10px", borderRadius: 12, border: "1.5px solid " + (on(x.name) ? PINK : dark ? "rgba(255,255,255,.18)" : "#f1e4ea"), background: on(x.name) ? (dark ? "rgba(255,95,158,.25)" : "#fff1f6") : dark ? "rgba(255,255,255,.06)" : "#fff", color: ink } },
          h("div", { style: { fontSize: FS(11.5), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on(x.name) ? 600 : 400 } }, (x.occasion ? x.occasion + " · " : "") + x.name),
          x.note ? h("div", { style: { fontSize: FS(10), color: sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 1 } }, (typeof transShow === "function" ? transShow(x.note) : x.note)) : null))));
  }
  const FRAMES = [["", "不指定"], ["full", "全身"], ["half", "半身"], ["bust", "到胸"]];
  const STYLES = [["round", "圆头像"], ["card", "小卡"], ["plain", "原图"]];

  // 不认 ctx.filter 时的兜底：把同一串 CSS 滤镜逐像素算一遍（只用到上面那几种函数）
  function pixelFilter(ctx, w, hh, css) {
    const ops = []; String(css || "").replace(/([a-z-]+)\(([-\d.]+)(deg)?\)/g, (m, f, v) => { ops.push([f, parseFloat(v)]); return m; });
    if (!ops.length) return;
    const img = ctx.getImageData(0, 0, w, hh), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      for (const [f, v] of ops) {
        if (f === "brightness") { r *= v; g *= v; b *= v; }
        else if (f === "contrast") { r = (r - 128) * v + 128; g = (g - 128) * v + 128; b = (b - 128) * v + 128; }
        else if (f === "saturate" || f === "grayscale") {
          const s = f === "saturate" ? v : 1 - v, l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = l + (r - l) * s; g = l + (g - l) * s; b = l + (b - l) * s;
        } else if (f === "sepia") {
          const sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b;
          r += (sr - r) * v; g += (sg - g) * v; b += (sb - b) * v;
        } else if (f === "hue-rotate") {
          const a = v * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
          const nr = r * (0.213 + c * 0.787 - s * 0.213) + g * (0.715 - c * 0.715 - s * 0.715) + b * (0.072 - c * 0.072 + s * 0.928);
          const ng = r * (0.213 - c * 0.213 + s * 0.143) + g * (0.715 + c * 0.285 + s * 0.140) + b * (0.072 - c * 0.072 - s * 0.283);
          const nb = r * (0.213 - c * 0.213 - s * 0.787) + g * (0.715 - c * 0.715 + s * 0.715) + b * (0.072 + c * 0.928 + s * 0.072);
          r = nr; g = ng; b = nb;
        }
      }
      d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    ctx.putImageData(img, 0, 0);
  }
  function canCtxFilter(ctx) { try { ctx.filter = "grayscale(1)"; const ok = ctx.filter === "grayscale(1)"; ctx.filter = "none"; return ok; } catch (e) { return false; } }
  const loadImg = src => new Promise(res => {
    if (!src) return res(null);
    const im = new Image(); if (/^https?:/i.test(src)) im.crossOrigin = "anonymous";
    im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
  });
  const srcOf = c => { const v = c && c.avatarImage; return v ? (typeof resolveImg === "function" ? resolveImg(v) : v) : ""; };

  // ── 抠出来的人（她 2026-11-26「生好的图怎么扣出人像一起拍」）──────────────
  //   两条来路，抠完都是一张透明底 PNG，存进本机图库（img_cut_），记在 x_camCutouts[人]：
  //   ① 现生：生图画一张全身、纯绿底的，这里把绿色去掉（keyGreen）；
  //   ② 从照片抠：本机跑人像分割（MediaPipe，模型和运行库放在 vendor/，第一次用才下载）
  const blobImg = async b => { const u = URL.createObjectURL(b); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); } };
  const toPng = cv => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/png"));
  // 透明边裁掉，四周留一点
  function trimCanvas(cv) {
    const W = cv.width, H = cv.height, d = cv.getContext("2d").getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) throw new Error("没抠出人来");
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
    const out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext("2d").drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
    return out;
  }
  // 绿幕去底：背景色取四条边的中位数（模型画的绿不一定正好 #00FF00），从四边往里漫，像这个颜色的都去掉；
  //   夹在胳膊和身子中间那种围起来的绿也去（更严一点的门槛）；挨着背景的那一圈按颜色远近给半透明，再把反上去的绿压掉
  // 去绿边（她 2026-12-12「这种绿色太多咋办」：头发丝里一圈绿）：抠完以后挨着透明的那一带再洗一遍——
  //   发丝缝里夹着的绿底（跟外面不连着，第一遍漫水进不去）直接抠掉；带里偏绿的像素按偏绿多少降透明度、把绿压回去。
  //   带宽 6 像素：只碰边上那一圈，衣服本身是绿的也不会被洗掉。现生抠图和「去绿边」那颗按钮共用这一份
  function cleanGreen(d, W, H, gone, keyRGB) {
    const N = W * H, kr = keyRGB[0], kg = keyRGB[1], kb = keyRGB[2];
    const greenOf = o => d[o + 1] - Math.max(d[o], d[o + 2]);
    const near = o => { const r = d[o] - kr, g = d[o + 1] - kg, b = d[o + 2] - kb; return Math.sqrt(r * r + g * g + b * b); };
    for (let i = 0; i < N; i++) { const o = i * 4; if (!gone[i] && near(o) < 120 && greenOf(o) > 60) gone[i] = 1; }
    const band = new Uint8Array(N); let src = gone;
    for (let pass = 0; pass < 6; pass++) { const nx = band.slice();
      for (let i = 0; i < N; i++) { if (gone[i] || band[i]) continue; const x = i % W;
        if ((x > 0 && src[i - 1]) || (x < W - 1 && src[i + 1]) || (i >= W && src[i - W]) || (i < N - W && src[i + W])) nx[i] = 1; }
      band.set(nx); src = band.map((v, i) => v | gone[i]); }
    for (let i = 0; i < N; i++) {
      const o = i * 4;
      if (gone[i]) { d[o + 3] = 0; continue; }
      if (!band[i]) continue;
      const gr = greenOf(o);
      if (gr > 0) {
        const a = Math.max(0, Math.min(1, 1 - (gr - 25) / 90));
        d[o + 3] = Math.round(d[o + 3] * a);
        d[o + 1] = Math.max(d[o], d[o + 2]);
      }
    }
  }
  // 已经抠好存着的那张再洗一遍：透明的就是背景，底色当正绿算
  async function regreen(blob) {
    const im = await blobImg(blob); if (!im) throw new Error("这张图没读出来");
    const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"); ctx.drawImage(im, 0, 0);
    const img = ctx.getImageData(0, 0, W, H), d = img.data, gone = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] < 8) gone[i] = 1;
    cleanGreen(d, W, H, gone, [0, 255, 0]);
    ctx.putImageData(img, 0, 0);
    return toPng(trimCanvas(cv));
  }
  async function keyGreen(blob) {
    const im = await blobImg(blob); if (!im) throw new Error("这张图没读出来");
    const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d"); ctx.drawImage(im, 0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H), d = img.data, N = W * H;
    const rs = [], gs = [], bs = [], put = i => { rs.push(d[i * 4]); gs.push(d[i * 4 + 1]); bs.push(d[i * 4 + 2]); };
    for (let x = 0; x < W; x += 3) { put(x); put((H - 1) * W + x); }
    for (let y = 0; y < H; y += 3) { put(y * W); put(y * W + W - 1); }
    const med = a => a.sort((p, q) => p - q)[a.length >> 1], kr = med(rs), kg = med(gs), kb = med(bs);
    if (!(kg > kr + 40 && kg > kb + 40)) throw new Error("这张的底不是绿的，抠不干净；再生一张试试");
    const dist = i => { const r = d[i * 4] - kr, g = d[i * 4 + 1] - kg, b = d[i * 4 + 2] - kb; return Math.sqrt(r * r + g * g + b * b); };
    const T = 120, TIGHT = 70, SOFT = 190, bg = new Uint8Array(N), q = new Int32Array(N); let qh = 0, qt = 0;
    const seed = i => { if (!bg[i] && dist(i) < T) { bg[i] = 1; q[qt++] = i; } };
    for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
    while (qh < qt) { const i = q[qh++], x = i % W, y = (i / W) | 0;
      if (x > 0) seed(i - 1); if (x < W - 1) seed(i + 1); if (y > 0) seed(i - W); if (y < H - 1) seed(i + W); }
    for (let i = 0; i < N; i++) if (!bg[i] && dist(i) < TIGHT) bg[i] = 1;
    let bgN = 0; for (let i = 0; i < N; i++) bgN += bg[i];
    if (bgN < N * 0.15) throw new Error("背景太少，像是没画成绿底；再生一张试试");
    cleanGreen(d, W, H, bg, [kr, kg, kb]);
    // 挨着背景两圈以内的算边
    const edge = new Uint8Array(N);
    for (let pass = 0; pass < 2; pass++) { const src = pass ? edge.slice() : bg;
      for (let i = 0; i < N; i++) { if (bg[i] || edge[i]) continue; const x = i % W;
        if ((x > 0 && src[i - 1]) || (x < W - 1 && src[i + 1]) || (i >= W && src[i - W]) || (i < N - W && src[i + W])) edge[i] = 1; } }
    for (let i = 0; i < N; i++) {
      const o = i * 4;
      if (bg[i]) { d[o + 3] = 0; continue; }
      if (!edge[i]) continue;
      const a = Math.max(0, Math.min(1, (dist(i) - T * 0.6) / (SOFT - T * 0.6)));
      d[o + 3] = Math.round(d[o + 3] * a);
      const r = d[o], g = d[o + 1], b = d[o + 2], m = Math.max(r, b);
      if (g > m) d[o + 1] = m + (g - m) * 0.25;   // 去绿边
    }
    ctx.putImageData(img, 0, 0);
    return toPng(trimCanvas(cv));
  }
  // 本机人像分割：先用 App 自带的那份（vendor/，国内也打得开），载不下来再退到公共 CDN
  const MP_VER = "1.2.3";
  let segP = null;
  function getSegmenter() {
    if (segP) return segP;
    const here = p => new URL(p, location.href).href;
    const tries = [
      { lib: here("vendor/mediapipe-tasks-vision-" + MP_VER + "/vision_bundle.mjs"), wasm: here("vendor/mediapipe-tasks-vision-" + MP_VER + "/wasm"), model: here("vendor/mediapipe-models/selfie_multiclass_256x256.tflite") },
      { lib: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER + "/vision_bundle.mjs", wasm: "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER + "/wasm",
        model: "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite" }];
    segP = (async () => {
      let last = null;
      for (const t of tries) {
        try {
          const mod = await import(t.lib);
          const files = await mod.FilesetResolver.forVisionTasks(t.wasm);
          return await mod.ImageSegmenter.createFromOptions(files, { baseOptions: { modelAssetPath: t.model, delegate: "CPU" }, runningMode: "IMAGE", outputCategoryMask: false, outputConfidenceMasks: true });
        } catch (e) { last = e; }
      }
      segP = null; throw new Error("抠图工具没载下来（要联网）" + (last && last.message ? "：" + String(last.message).slice(0, 60) : ""));
    })();
    return segP;
  }
  // 照片里的人抠出来：第 0 张置信图是「背景」，透明度＝1－背景的把握；边上糊一像素，不发硬
  async function segmentPerson(blob) {
    const im = await blobImg(blob); if (!im) throw new Error("这张图没读出来");
    const k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), W = Math.round(im.naturalWidth * k), H = Math.round(im.naturalHeight * k);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d"); ctx.drawImage(im, 0, 0, W, H);
    const seg = await getSegmenter(), res = seg.segment(cv);
    try {
      const m = res.confidenceMasks && res.confidenceMasks[0]; if (!m) throw new Error("没认出人来");
      const mw = m.width, mh = m.height, bgc = m.getAsFloat32Array();
      const mc = document.createElement("canvas"); mc.width = mw; mc.height = mh;
      const mx = mc.getContext("2d"), md = mx.createImageData(mw, mh);
      let fg = 0;
      for (let i = 0; i < mw * mh; i++) { const a = Math.max(0, Math.min(1, (1 - bgc[i] - 0.15) / 0.7)); md.data[i * 4 + 3] = Math.round(a * 255); fg += a; }
      if (fg < mw * mh * 0.02) throw new Error("这张里没认出人来");
      mx.putImageData(md, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      try { ctx.filter = "blur(1px)"; } catch (e) {}
      ctx.drawImage(mc, 0, 0, W, H);
      ctx.globalCompositeOperation = "source-over"; try { ctx.filter = "none"; } catch (e) {}
    } finally { try { res.close && res.close(); } catch (e) {} }
    return toPng(trimCanvas(cv));
  }
  const CUT_KEY = "x_camCutouts";
  const cutList = pid => (((typeof loadJSON === "function" ? loadJSON(CUT_KEY, {}) : {}) || {})[pid] || []);
  async function cutSave(pid, png, how) {
    const k = "img_cut_" + String(pid).replace(/[^\w-]/g, "") + "_" + Date.now().toString(36);
    await idbImgPut(k, png);
    const all = loadJSON(CUT_KEY, {}) || {}; all[pid] = [{ k, ts: Date.now(), how }].concat(all[pid] || []).slice(0, 24); saveJSON(CUT_KEY, all);
    return k;
  }
  function cutDrop(pid, k) { const all = loadJSON(CUT_KEY, {}) || {}; all[pid] = (all[pid] || []).filter(x => x.k !== k); saveJSON(CUT_KEY, all); }

  // 贴纸怎么画：预览（DOM）和导出（画布）各照这一份尺寸比例来，边框＝宽的 6%
  function drawSticker(ctx, im, st, W, H, label) {
    const size = st.s * W, cx = st.x * W, cy = st.y * H;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(st.r * Math.PI / 180);
    ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = size * 0.08; ctx.shadowOffsetY = size * 0.03;
    if (st.style === "cut") {   // 抠出来的人：不加框，影子跟着人的轮廓落；可以左右翻
      // 半身（她 2026-11-26「生成全身之后只想显示半身」）：只画上面 crop 那一截，下面裁掉
      const cr = st.crop || 1, ar2 = im ? im.naturalHeight / im.naturalWidth || 1 : 1, ih2 = size * ar2 * cr;
      if (st.flip) ctx.scale(-1, 1);
      if (im) ctx.drawImage(im, 0, im.naturalHeight * (1 - cr) * (st.oy == null ? 0 : st.oy), im.naturalWidth, im.naturalHeight * cr, -size / 2, -ih2 / 2, size, ih2);
      ctx.restore(); return;
    }
    const half = size / 2, bd = st.style === "plain" ? 0 : size * 0.06;
    const ar = im ? im.naturalHeight / im.naturalWidth || 1 : 1, ih = st.style === "plain" ? size * ar : size;
    if (st.style === "round") { ctx.beginPath(); ctx.arc(0, 0, half, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
    else if (st.style === "card") { ctx.fillStyle = "#fff"; ctx.fillRect(-half, -size * 0.56, size, size * 1.12); }
    ctx.shadowColor = "transparent";
    if (im) {
      ctx.save(); ctx.beginPath();
      const inner = size - bd * 2;
      if (st.style === "round") ctx.arc(0, 0, inner / 2, 0, Math.PI * 2); else if (st.style === "card") ctx.rect(-inner / 2, -size * 0.56 + bd, inner, inner); else ctx.rect(-half, -ih / 2, size, ih);
      ctx.clip();
      if (st.style === "plain") ctx.drawImage(im, -half, -ih / 2, size, ih);
      else { const s = Math.max(inner / im.naturalWidth, inner / im.naturalHeight), w = im.naturalWidth * s, hh = im.naturalHeight * s, top = st.style === "card" ? -size * 0.56 + bd : -inner / 2;
        // 调画面（她 2026-12-12「不能调整显示的部分」）：ox/oy 是露哪一块（跟 CSS object-position 一样），z 是框里再放大多少（绕那一点放大，跟预览的 transform-origin 一样）
        const ox = st.ox == null ? 0.5 : st.ox, oy = st.oy == null ? 0.5 : st.oy, z = st.z || 1;
        const l0 = -inner / 2 - (w - inner) * ox, t0 = top - (hh - inner) * oy, px = -inner / 2 + inner * ox, py = top + inner * oy;
        ctx.drawImage(im, px + (l0 - px) * z, py + (t0 - py) * z, w * z, hh * z); }
      ctx.restore();
    } else {
      // 没头像图：跟预览一样画一个灰底首字
      const inner = size - bd * 2, top = st.style === "card" ? -size * 0.56 + bd : -inner / 2;
      ctx.save(); ctx.beginPath(); if (st.style === "round") ctx.arc(0, 0, inner / 2, 0, Math.PI * 2); else ctx.rect(-inner / 2, top, inner, inner); ctx.clip();
      ctx.fillStyle = "#ddd"; ctx.fillRect(-inner / 2, top, inner, inner);
      ctx.fillStyle = "#555"; ctx.font = Math.round(size * 0.3) + "px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(label || "?").slice(0, 1), 0, top + inner / 2); ctx.restore();
    }
    ctx.restore();
  }

  function PeelView({ peel, setPeel, onDone, url }) {
    const [, tick] = useState(0);
    useEffect(() => { const t = setInterval(() => tick(x => x + 1), 250); return () => clearInterval(t); }, []);
    const boxRef = useRef(null), startX = useRef(null);
    const sec = Math.round((Date.now() - peel.t0) / 1000), W = boxRef.current ? boxRef.current.clientWidth : 300;
    const ratio = Math.max(0, Math.min(1, peel.dx / Math.max(1, W)));
    const down = e => { if (peel.busy) return; startX.current = (e.touches ? e.touches[0] : e).clientX; };
    const move = e => { if (startX.current == null || peel.busy) return; const x = (e.touches ? e.touches[0] : e).clientX; setPeel(p => p && Object.assign({}, p, { dx: Math.max(0, startX.current - x) })); };
    const up = () => { if (startX.current == null) return; startX.current = null; if (ratio > 0.55) onDone(Math.max(1, sec)); else setPeel(p => p && Object.assign({}, p, { dx: 0 })); };
    const hint = sec < PEEL_BEST - 4 ? "还早，现在撕会偏淡" : sec <= PEEL_BEST + 4 ? "差不多了，可以撕" : "有点久了，再等会更暗";
    return h("div", { "data-wk": "campage", "data-part": "peel", className: "h-full", style: { position: "relative", background: "radial-gradient(120% 70% at 50% 0%, #3a2433 0%, #17121a 60%)", display: "flex", flexDirection: "column", userSelect: "none" } },
      h("div", { style: { paddingTop: safeTop(8), paddingLeft: 12, paddingRight: 12, display: "flex", alignItems: "center" } },
        h("button", { "data-wk": "cambtn", "data-part": "peelback", onClick: () => setPeel(null), style: { border: "none", background: "transparent", color: "rgba(255,255,255,.8)", fontSize: FS(13), padding: "8px 4px" } }, "不撕了"),
        h("div", { style: { flex: 1, textAlign: "center", color: "rgba(255,255,255,.8)", fontSize: FS(13.5), letterSpacing: ".18em" } }, "显影中"), h("div", { style: { width: 50 } })),
      h("div", { style: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "14px 26px", gap: 18 } },
        h("div", { "data-wk": "campeeltimer", style: { color: "#fff", fontSize: FS(40), fontWeight: 300, fontVariantNumeric: "tabular-nums", letterSpacing: ".05em" } }, sec + "″"),
        h("div", { style: { color: "rgba(255,255,255,.6)", fontSize: FS(12.5) } }, peel.busy ? "在撕…" : hint + " · 从右往左拖到底就撕开"),
        h("div", { ref: boxRef, "data-wk": "campeelcard", onTouchStart: down, onTouchMove: move, onTouchEnd: up, onMouseDown: down, onMouseMove: move, onMouseUp: up, onMouseLeave: up,
          style: { position: "relative", width: "100%", maxWidth: 340, aspectRatio: "4 / 5", borderRadius: 4, overflow: "hidden", boxShadow: "0 24px 50px -20px rgba(0,0,0,.8)", touchAction: "none", background: "#f6f3ec" } },
          // 底下那层：撕开时露出来的正片（还没上色，只是一个灰影）
          h("img", { src: url, alt: "", style: { position: "absolute", inset: 12, width: "calc(100% - 24px)", height: "calc(100% - 24px)", objectFit: "cover", filter: "grayscale(.6) brightness(1.2) contrast(.7)", opacity: .8 } }),
          // 盖着的那层黑纸：跟着手指往左走
          h("div", { style: { position: "absolute", inset: 0, transform: "translateX(" + (-ratio * 100) + "%)", transition: startX.current == null ? "transform .25s" : "none",
            background: "linear-gradient(90deg,#1c1714,#2a221d 70%,#3a2f27)", display: "flex", alignItems: "center", justifyContent: "flex-end" } },
            h("div", { style: { width: 22, height: "38%", marginRight: -2, borderRadius: "6px 0 0 6px", background: "#e9e1d2", boxShadow: "-2px 0 6px rgba(0,0,0,.4)" } })))));
  }
  function CameraApp(props) {
    const chars = props.characters || [];
    const people = [{ id: "me", name: props.meName || "我", avatarImage: props.meAvatar || "" }].concat(chars);
    const [cs, setCs] = useState({ phase: "off", facing: "environment", message: "" });
    const [bg, setBg] = useState(null);          // 不开镜头、从相册挑一张当背景
    const [stickers, setStickers] = useState([]);
    const [sel, setSel] = useState(null);
    // 调画面（她 2026-12-12）：开着时拖贴纸是挪框里露哪一块、两指捏是框里放大；换一张贴纸就关掉
    const [panMode, setPanMode] = useState(false);
    useEffect(() => { setPanMode(false); }, [sel]);
    const [filter, setFilter] = useState("none");
    const [adj, setAdj] = useState(ADJ0);
    const [npcOpen, setNpcOpen] = useState(false);   // 配角那一格展开没有（三处挑人共用一个）
    const [panel, setPanel] = useState("");       // "people" | "filter" | ""
    const [shot, setShot] = useState(null);       // {url, blob}
    const [peel, setPeel] = useState(null);       // 撕拉片正在显影：{ t0, dx, busy }
    const [busy, setBusy] = useState(false);
    // 全身／半身、挑的衣服（她 2026-11-26）：写真合照和抠图人各一份景别；衣服按人记，两处共用
    const [genFrame, setGenFrame] = useState("");
    const [cutFrame, setCutFrame] = useState("full");
    // 抠图人画成真人还是Q版（她 2026-12-17）：Q版是二三头身的小人，整个人都画，不分全身半身
    const [cutStyle, setCutStyle] = useState(() => (typeof loadJSON === "function" && loadJSON("x_camCutStyle", "real") === "chibi") ? "chibi" : "real");
    const [fitPick, setFitPick] = useState({});      // {人id: [挑的那几件的名字]}
    // 给TA看（她 2026-11-26 挑的前三个好玩的）：拍完挑一个人看这张——TA 说一句、在相纸白边上写一行；还能发进TA的聊天
    const [look, setLook] = useState(null);       // {pid, busy, say, caption}
    // 直接发（她 2026-12-12「相机拍的照片能不能直接发到聊天」）：开着时点头像就把这张原样发进 TA 的聊天，不先给 TA 看、不花调用
    const [direct, setDirect] = useState(false);
    const [talkBusy, setTalkBusy] = useState("");  // 一起逛：哪张贴纸正在想说什么
    // 一起逛说过的话都记着，能回看（她 2026-11-27「可以回看一下」）：x_camTalkLog，最近 200 段；回看是整页
    const [talkLog, setTalkLog] = useState(() => { try { const v = typeof loadJSON === "function" ? loadJSON("x_camTalkLog", []) : []; return Array.isArray(v) ? v : []; } catch (e) { return []; } });
    const [talkView, setTalkView] = useState(false);
    const logTalk = (pid, lines) => setTalkLog(l => { const n = l.concat([{ pid, lines, ts: Date.now() }]).slice(-200); try { if (typeof saveJSON === "function") saveJSON("x_camTalkLog", n); } catch (e) {} return n; });
    // 模式转盘（真相机快门上面那一排「照片·人像·视频」）：实景＝镜头叠人；生图＝挑人写一句画面，让生图画一张
    const PLAY_TABS = [["all", "万象"], ["out", "行旅"], ["stage", "粉墨"], ["shoot", "华章"]];   // 名字她 2026-12-04 挑的：包罗万象、行旅图、粉墨登场、华章
    const PLAY_GROUP = { trip: "out", drift: "out", worlds: "out", paint: "out", book: "out", hunt: "out", food: "out", work: "out", opera: "stage", award: "stage", shoot: "shoot", movie: "stage", tour: "stage", show: "stage", cos: "stage", ball: "stage", ad: "shoot", fashion: "shoot", cal: "shoot" };
    const [mode, setMode] = useState("hub");
    const modeNow = useRef("hub"); modeNow.current = mode;
    const [lhView, setLhView] = useState("");   // 立绘页：点开看大图的那张 img_ 键   // hub＝首页那几块入口（她 2026-11-26「像美图秀秀那样分开」）
    const [colTpl, setColTpl] = useState("booth");
    // 玩一玩分几格（她 2026-12-04「玩法越来越多 很难往下翻」→「搞个横tab」）：长得像相机快门上那排模式，选中的居中、字大、顶上一个点
    const [playTab, setPlayTab] = useState("all");
    const hubFileRef = useRef(null);
    const [genIds, setGenIds] = useState([]);
    const [genWho, setGenWho] = useState("other");
    const [genScene, setGenScene] = useState("");
    const [genBusy, setGenBusy] = useState(false);
    const [genMulti, setGenMulti] = useState(true);
    // 让TA画（群友许愿，她 2026-12-24「可以加但是只画人」）：跟写真合照同一页，多挑一个动笔的人和画法
    const [genArt, setGenArt] = useState(false);
    const [artBy, setArtBy] = useState("");
    const [artStyle, setArtStyle] = useState("");
    const [artNpcOpen, setArtNpcOpen] = useState(false);
    // 「让 AI 先写一版」：她写一句，模型扩成一份分镜填回框里；写的时候那颗按钮转圈（她 2026-11-26）
    const writeJob = useCamJob("write", j => { if (j.err) { props.toast && props.toast("没写成：" + j.err.slice(0, 80)); return; } if (j.meta.cut) setCutPose(j.v); else setGenScene(j.v); });
    const writing = writeJob ? (writeJob.meta.cut ? "cut" : "gen") : "";
    const writeShot = async (cut) => {
      if (writing || !props.onWriteShot) return;
      const ids = cut ? [cutFor] : genIds;
      if (!ids.length) { props.toast && props.toast("先挑画面里有谁"); return; }
      const a = cut ? cutPose : genScene, w = genWho;
      camJobRun("write", { cut: !!cut }, () => props.onWriteShot(ids, a, w, !!cut));
    };   // 首页点的是「单人写真」还是「多人合照」
    // 这一趟拍的、画的都排进胶卷：拼贴那边直接从这里挑（存进图库，拼贴读图走 imgKey）
    const [roll, setRoll] = useState([]);
    const [rollWho, setRollWho] = useState("");   // 拍过的：按谁筛，空＝全部
    const [rollSel, setRollSel] = useState(null);  // 多选删除（群友 2026-11-28「拍了几百张一个个删有点费」）：null＝没在选，数组＝选中的 imgKey
    // 抠图人：给谁抠（默认第一个角色）、她写的姿势、在忙什么；抠好的图按 img_ 键现读成 objectURL
    const [pTab, setPTab] = useState("avatar");   // 加人面板里两格：头像贴纸 / 抠出来的人（底栏不再多塞一颗，挤不下）
    const [cutFor, setCutFor] = useState(() => (chars[0] && chars[0].id) || "me");
    const [cutPose, setCutPose] = useState("");
    const [cutBusy0, setCutBusy] = useState("");
    const [cutRev, setCutRev] = useState(0);
    const [cutUrls, setCutUrls] = useState({});
    const cutFileRef = useRef(null);
    const cuts = cutList(cutFor);
    useEffect(() => {
      let alive = true;
      const want = new Set(stickers.filter(s => s.style === "cut").map(s => s.k).concat(cuts.map(x => x.k)));
      want.forEach(k => { if (cutUrls[k] || typeof idbImgGet !== "function") return;
        idbImgGet(k).then(b => { if (alive && b) { const u = URL.createObjectURL(b); setCutUrls(m => m[k] ? m : Object.assign({}, m, { [k]: u })); } }).catch(() => {}); });
      return () => { alive = false; };
    }, [cutFor, cutRev, stickers.length]);
    const addCut = (pid, k) => {
      const st = { id: "s" + Date.now() + Math.random().toString(36).slice(2, 5), pid, k, x: 0.5 + (stickers.length % 3 - 1) * 0.18, y: 0.6, s: 0.5, r: 0, style: "cut" };
      setStickers(l => l.concat([st])); setSel(st.id);
    };
    const closetOf = id => id && id !== "me" && props.onClosetOf ? props.onClosetOf(id) || [] : [];
    const fitText = id => { const sets = closetOf(id), names = fitPick[id] || []; return names.map(n => { const x = sets.find(y => y.name === n); return x ? x.name + (x.note ? "（" + x.note + "）" : "") : n; }).join("、"); };
    const fitsFor = ids => { const o = {}; ids.forEach(id => { const t = fitText(id); if (t) o[id] = t; }); return o; };
    const togFit = (id, n) => setFitPick(m => { const l = m[id] || []; return Object.assign({}, m, { [id]: l.indexOf(n) >= 0 ? l.filter(x => x !== n) : l.concat([n]) }); });
    const fitJob = useCamJob("fit", j => { if (j.err) { props.toast && props.toast("没配成：" + j.err.slice(0, 80)); return; } if (j.v && j.v.name) setFitPick(m => Object.assign({}, m, { [j.meta.id]: [j.v.name] })); });
    const fitBusy = fitJob ? fitJob.meta.id : "";
    const genFit = async (id, hint) => {
      if (fitBusy || !props.onGenFit) return;
      camJobRun("fit", { id }, () => props.onGenFit(id, hint));
    };
    const outfitFor = (id, hint, dark) => { const p = people.find(x => x.id === id); if (!p || id === "me") return null;
      return h(OutfitPick, { key: "fit" + id, name: p.name, sets: closetOf(id), picked: fitPick[id] || [], onToggle: n => togFit(id, n), onClear: () => setFitPick(m => Object.assign({}, m, { [id]: [] })), onGen: props.onGenFit ? () => genFit(id, hint) : null, busy: fitBusy === id, dark }); };
    // 生抠图在页外跑：抠好的那张先存进他的抠图库（cutSave 只写图库），回到相机再贴上
    const cutJob = useCamJob("cut", j => { if (j.err) { props.toast && props.toast("没抠成：" + j.err.slice(0, 80)); return; } if (j.v) { setCutRev(n => n + 1); if (modeNow.current !== "lihui") addCut(j.meta.pid, j.v); } });
    const cutBusy = cutJob ? "gen" : cutBusy0;
    const genCut = async () => {
      if (cutBusy || cutJob || !props.onGenCutout) return;
      const pid = cutFor, pose = cutPose, opt = { frame: cutFrame, fits: fitsFor([cutFor]), style: cutStyle };
      camJobRun("cut", { pid }, async () => { const raw = await props.onGenCutout(pid, pose, opt); const png = await keyGreen(raw); return await cutSave(pid, png, cutStyle === "chibi" ? "chibi" : "gen"); });
    };
    const pickCut = async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f || cutBusy) return;
      setCutBusy("seg");
      try { const png = await segmentPerson(f); const k = await cutSave(cutFor, png, "photo"); setCutRev(n => n + 1); addCut(cutFor, k); }
      catch (err) { props.toast && props.toast("没抠成：" + String(err && err.message || err).slice(0, 80)); }
      finally { setCutBusy(""); }
    };
    // 胶卷（她 2026-11-26「拍完大退重进怎么就没了」）：图本来就进了本机图库，丢的是这张清单——
    //   清单不另存，开相机时照图库里 img_camroll_ 的键排出来；拍的/画的写在键尾，时间是键里那段 36 进制
    const ROLL_DESC = { s: "拍的", g: "画的" };
    // 按角色分（她 2026-11-26）：画面里有谁也写在键尾（各自 encode、用 ~ 连），胶卷那一排按人筛
    // 画的那张当时写的画面也留着（群友 2026-11-28「希望能显示提示词，有些好看但忘了哪个提示词」）：x_camRollMeta[键] = { prompt }
    const rollMeta = () => { try { return (typeof loadJSON === "function" ? loadJSON("x_camRollMeta", {}) : {}) || {}; } catch (e) { return {}; } };
    const setRollMeta = fn => { try { if (typeof saveJSON === "function") saveJSON("x_camRollMeta", fn(rollMeta())); } catch (e) {} };
    const toRoll = async (blob, desc, pids, prompt, quiet, art) => { try { if (typeof idbImgPut !== "function") return; const ps = (pids || []).filter(x => x && x !== "me"), ts = Date.now(), k = "img_camroll_" + ts.toString(36) + "_" + (Object.keys(ROLL_DESC).find(c => ROLL_DESC[c] === desc) || "s") + (ps.length ? "_" + ps.map(encodeURIComponent).join("~") : ""); await idbImgPut(k, blob); if (art || String(prompt || "").trim()) setRollMeta(m => Object.assign({}, m, { [k]: Object.assign({ prompt: String(prompt || "").trim() }, art ? { art } : {}) })); if (!quiet) setRoll(l => [{ imgKey: k, ts, desc, pids: ps }].concat(l)); return k; } catch (e) { return ""; } };
    useEffect(() => { let live = true;
      (async () => { try { if (typeof idbAllKeys !== "function" || typeof idbImgOpen !== "function") return;
        const ks = (await idbAllKeys(idbImgOpen) || []).map(String).filter(k => k.indexOf("img_camroll_") === 0);
        const list = ks.map(k => { const r = k.slice(12), i = r.indexOf("_"), rest = i < 0 ? "" : r.slice(i + 1), j = rest.indexOf("_");
          return { imgKey: k, ts: parseInt(i < 0 ? r : r.slice(0, i), 36) || 0, desc: ROLL_DESC[rest.charAt(0)] || "拍的", pids: j < 0 ? [] : rest.slice(j + 1).split("~").map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }) }; }).sort((a, b) => b.ts - a.ts);
        if (live) setRoll(l => l.concat(list.filter(x => !l.some(y => y.imgKey === x.imgKey)))); } catch (e) {} })();
      return () => { live = false; }; }, []);
    const camRef = useRef(null), videoRef = useRef(null), stageRef = useRef(null), fileRef = useRef(null), touches = useRef({});
    useEffect(() => {
      const cam = window.CallCamera.create(setCs, window, { width: 1920, height: 1080 });
      camRef.current = cam;   // 进了「拍照」才开镜头，首页不占摄像头
      if (videoRef.current) cam.attach(videoRef.current);
      return () => cam.dispose();
    }, []);
    useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);
    // 自己调（她 2026-11-26「滤镜能不能自己调」）：选好的滤镜后面再叠一层，五根条都只拼成同一种 CSS 串，预览、导出、逐像素兜底照旧共用
    const fcss = ((FILTERS.find(f => f.id === filter) || FILTERS[0]).css + " " + adjCss(adj)).trim();
    const mirror = !bg && cs.facing === "user";
    const switchMode = m => {
      if (m === mode) return; setMode(m); setPanel(""); setSel(null);
      if (m === "hub" && bg) { URL.revokeObjectURL(bg); setBg(null); }
      if (m !== "live") { camRef.current && camRef.current.close(); }
      else if (!bg) camRef.current && camRef.current.open(cs.facing || "environment");
    };
    // 画到一半离开相机（群友 2026-12-13「相机里拍合照，中途去别的地方的话，就没东西了」）：原来这张图挂在这一页身上，
    //   人一走，图画好了也只是悄悄进了胶卷，回来的那一页既不知道还在画、也不会刷新胶卷。现在画的这一张记在页外（camGenJob），
    //   存胶卷也在页外做；回到相机看到「还在画」，画好了直接摆出来
    const showDone = (job, k) => { setShot({ url: URL.createObjectURL(job.blob), blob: job.blob, gen: true, pids: job.ids.filter(x => x !== "me"), prompt: job.scene, art: job.art || null, k: k || "" }); setLook(null);
      if (k) setRoll(l => l.some(y => y.imgKey === k) ? l : [{ imgKey: k, ts: Date.now(), desc: "画的", pids: job.ids.filter(x => x && x !== "me") }].concat(l)); };
    const watchJob = job => { setGenBusy(true);
      job.p.then(k => { if (camGenJob === job) camGenJob = null; if (job.blob) showDone(job, k); else if (job.err) props.toast && props.toast("没画成：" + String(job.err).slice(0, 80)); })
        .finally(() => setGenBusy(false)); };
    useEffect(() => { if (camGenJob) watchJob(camGenJob); }, []);
    const runGen = async () => {
      if (genBusy || camGenJob || !props.onGen) return;
      const by = genArt ? chars.find(c => c.id === artBy) : null;
      if (genArt && !by) { props.toast && props.toast("先挑谁来画"); return; }
      if (!genIds.length) { props.toast && props.toast(genArt ? "先挑画里是谁" : "先挑画面里有谁"); return; }
      const ids = genArt ? genIds.slice(0, 10) : genIds.slice(), art = by ? { by: by.id, name: by.name, style: artStyle.trim(), ids } : null;
      const job = { ids, scene: genScene, art, blob: null, err: "" };
      job.p = (async () => { try { job.blob = art ? await props.onDrawArt(art.by, ids, genScene, art.style) : await props.onGen(genIds, genScene, genWho, { frame: genFrame, fits: fitsFor(genIds) }); return await toRoll(job.blob, "画的", ids, genScene, true, art); }
        catch (e) { job.err = String(e && e.message || e); return ""; } })();
      camGenJob = job; watchJob(job);
    };
    // 画好的那张拿去实景那边：当背景，照样能贴人、上滤镜，再按快门
    const genToEdit = () => { if (!shot) return; if (bg) URL.revokeObjectURL(bg); setBg(URL.createObjectURL(shot.blob)); setShot(null); setMode("live"); };

    // 加人那一排是多选：点一下上画面，再点一下拿下来；面板不收，可以一口气挑好几个（她 2026-11-26「我和角色都可以」）
    const togglePerson = p => { const on = stickers.filter(s => s.pid === p.id); if (on.length) { setStickers(l => l.filter(s => s.pid !== p.id)); setSel(null); } else addPerson(p); };
    const addPerson = p => {
      const st = { id: "s" + Date.now() + Math.random().toString(36).slice(2, 5), pid: p.id, x: 0.5 + (stickers.length % 3 - 1) * 0.18, y: 0.55, s: 0.32, r: 0, style: "round" };
      setStickers(l => l.concat([st])); setSel(st.id);
    };
    const patch = (id, p) => setStickers(l => l.map(s => s.id === id ? Object.assign({}, s, p) : s));
    const rect = () => stageRef.current.getBoundingClientRect();
    const onDown = (e, id) => {
      e.stopPropagation(); setSel(id);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
      const st = stickers.find(s => s.id === id); if (!st) return;
      touches.current[e.pointerId] = { x: e.clientX, y: e.clientY };
      // _base 是记起点的那一格，不是手指（她 2026-12-12「上下左右移动还是不行」：第一次拖完它留在里面，之后一根手指被当成两根、拖不动）
      const ids = Object.keys(touches.current).filter(k => k !== "_base");
      touches.current._base = { st: Object.assign({}, st), pts: ids.map(k => Object.assign({}, touches.current[k])) };
    };
    const onMove = (e, id) => {
      if (!touches.current[e.pointerId]) return;
      touches.current[e.pointerId] = { x: e.clientX, y: e.clientY };
      const base = touches.current._base; if (!base) return;
      const R = rect(), ids = Object.keys(touches.current).filter(k => k !== "_base"), pts = ids.map(k => touches.current[k]);
      // 调画面：贴纸不动，拖的是框里露哪一块；两指捏是框里放大
      if (panMode) {
        const W = Math.max(1, base.st.s * R.width), cl = v => Math.max(0, Math.min(1, v));
        if (base.st.style === "cut") { if (pts.length === 1 && base.pts.length === 1) patch(id, { oy: cl((base.st.oy == null ? 0 : base.st.oy) - (pts[0].y - base.pts[0].y) / W) }); return; }
        if (pts.length >= 2 && base.pts.length >= 2) {
          const d0 = Math.hypot(base.pts[1].x - base.pts[0].x, base.pts[1].y - base.pts[0].y) || 1, d1 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          patch(id, { z: Math.max(1, Math.min(4, (base.st.z || 1) * d1 / d0)) });
        } else if (pts.length === 1 && base.pts.length === 1) {
          const z = base.st.z || 1;
          patch(id, { ox: cl((base.st.ox == null ? 0.5 : base.st.ox) - (pts[0].x - base.pts[0].x) / (W * z)), oy: cl((base.st.oy == null ? 0.5 : base.st.oy) - (pts[0].y - base.pts[0].y) / (W * z)) });
        }
        return;
      }
      if (pts.length >= 2 && base.pts.length >= 2) {
        const d0 = Math.hypot(base.pts[1].x - base.pts[0].x, base.pts[1].y - base.pts[0].y) || 1, d1 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const a0 = Math.atan2(base.pts[1].y - base.pts[0].y, base.pts[1].x - base.pts[0].x), a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        patch(id, { s: Math.max(0.08, Math.min(1.6, base.st.s * d1 / d0)), r: base.st.r + (a1 - a0) * 180 / Math.PI });
      } else if (pts.length === 1 && base.pts.length === 1) {
        patch(id, { x: Math.max(0, Math.min(1, base.st.x + (pts[0].x - base.pts[0].x) / R.width)), y: Math.max(0, Math.min(1, base.st.y + (pts[0].y - base.pts[0].y) / R.height)) });
      }
    };
    const onUp = (e) => {
      delete touches.current[e.pointerId];
      const ids = Object.keys(touches.current).filter(k => k !== "_base");
      const cur = stickers.find(s => s.id === sel);
      touches.current._base = ids.length && cur ? { st: Object.assign({}, cur), pts: ids.map(k => Object.assign({}, touches.current[k])) } : null;
    };

    const pickBg = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      const url = URL.createObjectURL(f); setBg(url); if (camRef.current) camRef.current.close(); };
    const backToCam = () => { if (bg) URL.revokeObjectURL(bg); setBg(null); camRef.current && camRef.current.open(cs.facing || "environment"); };

    // 把取景框此刻的样子画成一张图：快门存它；「TA说一句」也拿它给TA看（tiny＝缩小省流量）
    const renderFrame = async (opt) => {
        const R = rect(), W0 = R.width, H0 = R.height;
        let src = null, sw = 0, sh = 0;
        if (bg) { src = await loadImg(bg); sw = src && src.naturalWidth; sh = src && src.naturalHeight; }
        else { const v = videoRef.current; if (v && v.readyState >= 2) { src = v; sw = v.videoWidth; sh = v.videoHeight; } }
        if (!src || !sw || !sh) throw new Error(bg ? "这张图没读出来" : "镜头还没出画面，等一下再按");
        // 跟预览一样按 cover 裁：取景框里看到哪一块，存下来就是哪一块
        const sc = Math.max(W0 / sw, H0 / sh), cw = W0 / sc, ch = H0 / sc, cx = (sw - cw) / 2, cy = (sh - ch) / 2;
        const out = Math.min(opt && opt.tiny ? 768 : 1440, Math.round(cw)), W = Math.max(1, out), H = Math.max(1, Math.round(out * H0 / W0));
        const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        const ctx = cv.getContext("2d");
        if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
        ctx.drawImage(src, cx, cy, cw, ch, 0, 0, W, H);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (const st of stickers) { const p = people.find(x => x.id === st.pid);
          if (st.style === "cut") { ctx.save(); ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = st.s * W * 0.04; ctx.shadowOffsetY = st.s * W * 0.02; drawSticker(ctx, await loadImg(cutUrls[st.k]), st, W, H); ctx.restore(); }
          else drawSticker(ctx, await loadImg(srcOf(p)), st, W, H, p && p.name); }
        if (!(opt && opt.noTalk)) for (const st of stickers) if (st.say) drawBubble(ctx, st.say, st.x * W, st.y * H - talkLift(st, W, H) * H, W);
        if (fcss) {
          if (canCtxFilter(ctx)) { const c2 = document.createElement("canvas"); c2.width = W; c2.height = H; const x2 = c2.getContext("2d"); x2.filter = fcss; x2.drawImage(cv, 0, 0); ctx.clearRect(0, 0, W, H); ctx.drawImage(c2, 0, 0); }
          else pixelFilter(ctx, W, H, fcss);
        }
        if (opt && opt.tiny) return cv.toDataURL("image/jpeg", 0.8);
        return await new Promise((res, rej) => { try { cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92); } catch (x) { rej(x); } });
    };
    // 贴纸头顶在哪：泡泡的尖对着它。高度＝宽×长宽比（原图／抠的人按图本身的比例，图载好时记在 st.ar）
    const talkLift = (st, W, H) => { const ar = st.style === "round" ? 1 : st.style === "card" ? 1.12 : (st.ar || 1.4) * (st.style === "cut" ? st.crop || 1 : 1); return st.s * W * ar / 2 / H; };
    // 一起逛：TA 看着取景框里此刻的样子（自己也在里面）说一句，泡泡挂在TA头顶，按快门时一起拍进去
    const talk = async st => {
      if (talkBusy || !props.onLook) return;
      setTalkBusy(st.id);
      try { const img = await renderFrame({ tiny: true, noTalk: true });
        const prior = talkLog.filter(x => x.pid === st.pid).slice(-6).flatMap(x => x.lines);
        const d = await props.onLook(st.pid, img, "live", false, prior);
        const lines = (d && Array.isArray(d.lines) ? d.lines : [d && d.say]).map(x => String(x || "").trim()).filter(Boolean);
        if (lines.length) { patch(st.id, { say: lines.join("\n") }); logTalk(st.pid, lines); } }
      catch (e) { props.toast && props.toast("没说成：" + String(e && e.message || e).slice(0, 80)); }
      finally { setTalkBusy(""); }
    };
    // 给TA看：TA 看拍好的这一张，说一句、写一行在白边上
    const showTo = async pid => {
      if (!shot || (look && look.busy) || !props.onLook) return;
      setLook({ pid, busy: true }); const blob = shot.blob;
      try { const u = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
        const d = await props.onLook(pid, await shrink(u), shot.gen ? "gen" : "photo", (shot.pids || []).indexOf(pid) >= 0, null, shot.art || null);
        setLook({ pid, say: String((d && d.say) || "").trim(), caption: String((d && d.caption) || "").replace(/\s+/g, " ").trim() }); }
      catch (e) { setLook(null); props.toast && props.toast("没看成：" + String(e && e.message || e).slice(0, 80)); }
    };
    const shrink = async u => { const im = await loadImg(u); if (!im) return u; const k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)); if (k >= 1) return u;
      const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); return cv.toDataURL("image/jpeg", 0.82); };
    // 存／发出去的那一张：TA 写了字就是带白边那张拍立得，没写就是原片
    const finalBlob = async () => look && look.caption ? await polaroid(shot.blob, look.caption, loadImg) : shot.blob;
    const sendDirect = async pid => {
      if (!shot || !props.onShare) return;
      const p = people.find(x => x.id === pid);
      try { await props.onShare(pid, shot.blob, "", shot.art || null); setDirect(false); props.toast && props.toast("发给" + ((p && p.name) || "TA") + "了"); }
      catch (e) { props.toast && props.toast("没发出去：" + String(e && e.message || e).slice(0, 300)); }
    };
    const sendTo = async () => {
      if (!shot || !look || !props.onShare) return;
      try { await props.onShare(look.pid, await finalBlob(), look.caption || "", shot.art || null); } catch (e) { props.toast && props.toast("没发出去：" + String(e && e.message || e).slice(0, 80)); }
    };
    // 拍过的那一排：点开就是拍完那一页（存到手机、给TA看照旧），左下换成「删除」——删的是本机图库里这一张
    const rollPeople = chars.filter(c => roll.some(x => (x.pids || []).indexOf(c.id) >= 0));
    const rollShown = rollWho && rollPeople.some(c => c.id === rollWho) ? roll.filter(x => (x.pids || []).indexOf(rollWho) >= 0) : roll;
    const openRoll = async p => {
      try { const blob = typeof idbImgGet === "function" ? await idbImgGet(p.imgKey) : null; if (!blob) throw new Error("这张在本机图库里找不到了");
        setLook(null); setShot({ url: URL.createObjectURL(blob), blob, k: p.imgKey, fromRoll: true, gen: p.desc === "画的", pids: p.pids || [], prompt: (rollMeta()[p.imgKey] || {}).prompt || "", art: (rollMeta()[p.imgKey] || {}).art || null }); }
      catch (e) { props.toast && props.toast(String(e && e.message || e)); }
    };
    const delRollMany = keys => {
      if (!keys || !keys.length) return;
      const go = async () => { for (const k of keys) { try { if (typeof idbImgDel === "function") await idbImgDel(k); } catch (e) {} }
        setRoll(l => l.filter(x => keys.indexOf(x.imgKey) < 0)); setRollSel(null); setRollMeta(m => { const n = Object.assign({}, m); keys.forEach(k => delete n[k]); return n; }); };
      if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这 " + keys.length + " 张？", "删了就找不回来了（已经存到手机、发进聊天的那份不受影响）", go, "删掉");
      else go();
    };
    const delRoll = async () => {
      // ⚠️不用 window.confirm：装成 App 后那个框被系统吞掉、直接当「取消」（她 2026-11-26「删不掉按不动」）——走 App 自己那层确认
      if (!shot || !shot.k) return;
      const k = shot.k, go = async () => { try { if (typeof idbImgDel === "function") await idbImgDel(k); } catch (e) {} setRoll(l => l.filter(x => x.imgKey !== k)); setRollMeta(m => { const n = Object.assign({}, m); delete n[k]; return n; }); setShot(null); setLook(null); };
      if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这张？", "删了就找不回来了（已经存到手机、发进聊天的那份不受影响）", go, "删掉");
      else await go();
    };
    const capture = async () => {
      if (busy) return; setBusy(true);
      try {
        const blob = await renderFrame();
        setShot({ url: URL.createObjectURL(blob), blob, pids: Array.from(new Set(stickers.map(s => s.pid).filter(x => x && x !== "me"))) }); setSel(null); setLook(null);
        toRoll(blob, "拍的", stickers.map(s => s.pid)).then(k => k && setShot(s => s && s.blob === blob ? Object.assign({}, s, { k }) : s));
      } catch (e) {
        const m = e && e.name === "SecurityError" ? "有张头像是网上的图，浏览器不让画进照片；换成本地上传的头像再拍" : String(e && e.message || e);
        props.toast && props.toast(m);
      } finally { setBusy(false); }
    };
    const save = async () => { if (!shot) return; let b = shot.blob; try { b = await finalBlob(); } catch (e) {} const f = new File([b], "相机-" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + ".jpg", { type: "image/jpeg" });
      if (typeof saveFile === "function") saveFile(f); };

    // 按钮（她 2026-11-26「各个页面里面的界面好丑」）：浮在实景上的一律是磨砂深底＋细白边，选中的那颗是白底；颜色跟首页那块「拍照」同一组粉橙
    const btn = (label, onClick, on, part) => h("button", { "data-wk": "cambtn", "data-part": part || "", "data-on": on ? "1" : "0", onClick,
      style: { flexShrink: 0, height: 34, padding: "0 14px", borderRadius: 999, border: on ? "1px solid #fff" : "1px solid rgba(255,255,255,.22)", background: on ? "#fff" : "rgba(28,22,30,.42)", color: on ? "#2b2230" : "#fff",
        fontSize: FS(12.5), fontWeight: on ? 600 : 500, letterSpacing: ".02em", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" } }, label);
    const svg = (d, size, color, sw) => h("svg", { viewBox: "0 0 24 24", width: size || 22, height: size || 22, fill: "none", stroke: color || "#fff", strokeWidth: sw || 1.8, strokeLinecap: "round", strokeLinejoin: "round" }, d.map((x, i) => h("path", { key: i, d: x })));
    const IC = {
      back: ["M14.5 5.5L8 12l6.5 6.5"],
      flip: ["M4 9.5h12.5l-3-3", "M20 14.5H7.5l3 3"],
      album: ["M4 5.5h16v13H4z", "M4 15l4.5-4.5 4 4 3-3L20 16", "M15.5 9.2a1.3 1.3 0 100-.01"],
      people: ["M9 11a3 3 0 100-6 3 3 0 000 6z", "M3.5 19.5c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5", "M15.8 11a2.6 2.6 0 100-5.2", "M17.3 14.4c1.9.5 3 2.2 3.2 5.1"],
      filter: ["M9.5 9a4.5 4.5 0 109 0 4.5 4.5 0 10-9 0", "M5.5 14.5a4.5 4.5 0 109 0 4.5 4.5 0 10-9 0", "M9.5 14.5a4.5 4.5 0 109 0 4.5 4.5 0 10-9 0"],
      clear: ["M5 7h14", "M9.5 7V5h5v2", "M7 7l1 12.5h8L17 7"]
    };
    const GRAD = "linear-gradient(135deg,#ff5f9e 0%,#ff8a7a 55%,#ffb36b 100%)";
    // 快门两边那几颗：图标在上、字在下，磨砂圆底
    const ctl = (label, icon, onClick, on, part, hide) => h("button", { "data-wk": "cambtn", "data-part": part || "", "data-on": on ? "1" : "0", onClick, disabled: !!hide,
      style: { width: 56, border: "none", background: "transparent", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, opacity: hide ? 0 : 1, padding: 0 } },
      h("span", { style: { width: 42, height: 42, borderRadius: 21, display: "flex", alignItems: "center", justifyContent: "center", background: on ? "#fff" : "rgba(28,22,30,.42)", border: "1px solid " + (on ? "#fff" : "rgba(255,255,255,.22)"), backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" } },
        svg(icon, 21, on ? "#2b2230" : "#fff")),
      h("span", { style: { fontSize: FS(10.5), letterSpacing: ".04em", textShadow: "0 1px 3px rgba(0,0,0,.45)" } }, label));
    const roundBtn = (icon, onClick, part, label) => h("button", { "data-wk": "cambtn", "data-part": part, onClick, "aria-label": label,
      style: { height: 38, minWidth: 38, padding: label && part !== "back" ? "0 14px 0 10px" : 0, borderRadius: 19, border: "1px solid rgba(255,255,255,.22)", background: "rgba(28,22,30,.42)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 4, fontSize: FS(12.5), backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" } },
      svg(icon, 20), label && part !== "back" ? label : null);
    const avatarRing = (p, on, size) => h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 2.5, background: on ? GRAD : "rgba(255,255,255,.18)" } },
      h("div", { style: { borderRadius: "50%", padding: 1.5, background: "rgba(20,16,22,.9)" } }, typeof Avatar === "function" ? h(Avatar, { character: p, size }) : null));
    const selSt = stickers.find(s => s.id === sel);

    // 撕拉片：盖着的相纸＋倒计时，往左拖到底就撕开
    const peelDone = async sec => {
      if (!shot) return; setPeel(p => p && Object.assign({}, p, { busy: true }));
      try { const r = await peelApart(shot.blob, sec);
        const pk = await toRoll(r.pos, "拍的", shot.pids || [], ""), nk = await toRoll(r.neg, "拍的", shot.pids || [], "");
        setLook(null); setPeel(null);
        setShot({ url: URL.createObjectURL(r.pos), blob: r.pos, k: pk, pids: shot.pids || [], gen: false, fromRoll: false,
          peeled: { pos: r.pos, neg: r.neg, side: "pos", e: r.e, sec, nk } });
      } catch (e) { setPeel(null); props.toast && props.toast("没撕开：" + String(e && e.message || e).slice(0, 60)); }
    };
    const flipPeel = () => { if (!shot || !shot.peeled) return; const side = shot.peeled.side === "pos" ? "neg" : "pos", b = shot.peeled[side];
      setShot(Object.assign({}, shot, { url: URL.createObjectURL(b), blob: b, peeled: Object.assign({}, shot.peeled, { side }) })); };
    if (shot && peel) return h(PeelView, { peel, setPeel, onDone: peelDone, url: shot.url });
    if (shot) {
      // 成片：照片放在一张白边相纸上，底下一排；「存到手机」是那颗粉橙的
      const big = (label, onClick, part, primary) => h("button", { "data-wk": "cambtn", "data-part": part, onClick,
        style: { flex: primary ? 1.4 : 1, height: 48, borderRadius: 24, border: primary ? "none" : "1px solid rgba(255,255,255,.22)", background: primary ? GRAD : "rgba(255,255,255,.1)", color: "#fff", fontSize: FS(14), fontWeight: primary ? 600 : 500, letterSpacing: ".04em",
          boxShadow: primary ? "0 10px 24px -12px rgba(255,80,130,.8)" : "none" } }, label);
      // 给TA看：一排头像（照片里有的人排前面），点谁谁看；看完一块白泡泡，「发给TA」把这张（带字就是拍立得那张）发进TA的聊天
      const lk = look, lp = lk && people.find(x => x.id === lk.pid), cap = lk && lk.caption;
      const order = chars.slice().sort((a, b) => ((shot.pids || []).indexOf(b.id) >= 0) - ((shot.pids || []).indexOf(a.id) >= 0));
      const lookRow = props.onLook && chars.length ? h("div", { "data-wk": "camlook", style: { padding: "0 18px 6px" } },
        lk && !lk.busy && lk.say ? h("div", { "data-wk": "camlooksay", style: { background: "rgba(255,255,255,.96)", color: "#2b2230", borderRadius: 16, padding: "10px 12px", marginBottom: 10, fontSize: FS(13.5), lineHeight: 1.6, boxShadow: "0 10px 24px -14px rgba(0,0,0,.7)" } },
          h("div", { style: { fontSize: FS(11), color: "#9a8a96", marginBottom: 2 } }, (lp && lp.name) || "TA"),
          h("div", { style: { whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(lk.say) : lk.say)),
          props.onShare ? h("div", { style: { display: "flex", justifyContent: "flex-end", marginTop: 6 } },
            h("button", { "data-wk": "cambtn", "data-part": "sendto", onClick: sendTo, style: { height: 30, padding: "0 14px", borderRadius: 15, border: "none", background: GRAD, color: "#fff", fontSize: FS(12), fontWeight: 600 } }, "发给" + ((lp && lp.name) || "TA"))) : null) : null,
        h("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
          h("span", { style: { flexShrink: 0, color: direct ? "#ffb3c9" : "rgba(255,255,255,.7)", fontSize: FS(12) } }, direct ? "发给谁" : lk && lk.busy ? "在看…" : "给TA看"),
          h("div", { style: { display: "flex", gap: 8, overflowX: "auto", padding: "2px 0" } },
            order.map(p => h("button", { key: p.id, "data-wk": "camlookone", "data-on": lk && lk.pid === p.id ? "1" : "0", onClick: () => direct ? sendDirect(p.id) : showTo(p.id), "aria-label": p.name,
              style: { flexShrink: 0, border: "none", background: "transparent", padding: 0, opacity: lk && lk.busy && lk.pid !== p.id ? .4 : 1 } },
              avatarRing(p, lk && lk.pid === p.id, 36)))),
          props.onShare ? h("button", { "data-wk": "cambtn", "data-part": "senddirect", onClick: () => setDirect(v => !v),
            style: { flexShrink: 0, marginLeft: "auto", height: 30, padding: "0 12px", borderRadius: 15, border: direct ? "none" : "1px solid rgba(255,255,255,.3)", background: direct ? GRAD : "transparent", color: "#fff", fontSize: FS(12) } }, direct ? "取消" : "直接发") : null),
        direct ? h("div", { "data-wk": "camdirectnote", style: { marginTop: 6, color: "rgba(255,255,255,.6)", fontSize: FS(11) } }, "点一个人，这张原样发进你们的聊天，不花调用；TA 等你说话再回。") : null) : null;
      return h("div", { "data-wk": "campage", "data-part": "result", className: "h-full", style: { position: "relative", background: "radial-gradient(120% 70% at 50% 0%, #3a2433 0%, #17121a 60%)", display: "flex", flexDirection: "column" } },
        h("div", { style: { paddingTop: safeTop(8), paddingLeft: 12, paddingRight: 12, display: "flex", alignItems: "center" } },
          roundBtn(IC.back, () => setShot(null), "back", "返回"),
          h("div", { style: { flex: 1, textAlign: "center", color: "rgba(255,255,255,.8)", fontSize: FS(13.5), letterSpacing: ".18em" } }, shot.fromRoll ? "拍过的" : shot.gen ? "画好了" : "拍好了"), h("div", { style: { width: 38 } })),
        h("div", { style: { flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: "14px 22px" } },
          h("div", { "data-wk": "camresultframe", style: { background: "#fbfaf7", padding: 8, paddingBottom: cap ? 6 : 26, borderRadius: 6, boxShadow: "0 24px 50px -20px rgba(0,0,0,.8)", maxWidth: "100%", maxHeight: "100%", display: "flex", flexDirection: "column", alignItems: "center" } },
            h("img", { "data-wk": "camresult", src: shot.url, style: { maxWidth: "100%", maxHeight: "calc(100vh - " + (lookRow ? 400 : 260) + "px)", objectFit: "contain", display: "block", borderRadius: 2 } }),
            cap ? h("div", { "data-wk": "camcaption", style: { fontFamily: HAND, fontSize: FS(20), color: "#3a3340", textAlign: "center", padding: "8px 6px 4px", lineHeight: 1.2, maxWidth: "100%" } }, cap) : null)),
        shot.peeled ? h("div", { "data-wk": "campeelnote", style: { textAlign: "center", color: "rgba(255,255,255,.6)", fontSize: FS(12), margin: "0 18px 8px" } },
          (shot.peeled.side === "pos" ? "正片" : "负片") + " · 显影 " + shot.peeled.sec + " 秒撕的" + (shot.peeled.e < -0.35 ? "，撕早了，偏淡偏冷" : shot.peeled.e > 0.35 ? "，撕晚了，偏暗偏浓" : "，正好")) : null,
        shot.prompt || shot.art ? h("div", { "data-wk": "camprompt", style: { margin: "0 18px 8px", color: "rgba(255,255,255,.82)", fontSize: FS(12), lineHeight: 1.6, display: "flex", gap: 10, alignItems: "flex-start" } },
          h("div", { style: { flex: 1, minWidth: 0, maxHeight: 64, overflowY: "auto", whiteSpace: "pre-wrap" } }, h("span", { style: { opacity: .55, marginRight: 6 } }, shot.art ? shot.art.name + " 画的" + (shot.art.style ? " · " + shot.art.style : "") : "画面"), shot.prompt),
          h("button", { "data-wk": "cambtn", "data-part": "copyprompt", onClick: () => { try { navigator.clipboard.writeText(shot.prompt); props.toast && props.toast("复制好了"); } catch (e) {} }, style: { flexShrink: 0, border: "none", background: "transparent", color: "#fff", fontSize: FS(12), padding: 0, opacity: .85 } }, "复制"),
          shot.fromRoll && props.onGen ? h("button", { "data-wk": "cambtn", "data-part": "reuseprompt", onClick: () => { const a = shot.art; setGenScene(shot.prompt || ""); setGenArt(!!a); if (a) { setArtBy(a.by); setArtStyle(a.style || ""); setGenIds(a.ids || shot.pids || []); setGenMulti(true); } else if ((shot.pids || []).length) { setGenIds(shot.pids); setGenMulti(shot.pids.length > 1); } setShot(null); switchMode("gen"); }, style: { flexShrink: 0, border: "none", background: "transparent", color: "#ffb0c8", fontSize: FS(12), fontWeight: 600, padding: 0 } }, shot.art ? "照这样再画" : "照这句再画") : null) : null,
        lookRow,
        h("div", { style: { display: "flex", gap: 10, padding: "6px 18px 16px", paddingBottom: "calc(16px + " + COMPOSER_PAD_BOTTOM + ")" } },
          shot.fromRoll ? big("删除", delRoll, "delshot") : shot.gen ? big(genBusy ? "在画…" : "再画一张", () => { if (!genBusy) { setShot(null); runGen(); } }, "regen") : big("重拍", () => setShot(null), "retake"),
          shot.gen && !shot.fromRoll ? big("加滤镜·贴人", genToEdit, "edit") : null,
          shot.peeled ? big(shot.peeled.side === "pos" ? "看负片" : "看正片", flipPeel, "peelflip") : big("撕拉片", () => { setLook(null); setPeel({ t0: Date.now(), dx: 0 }); }, "peel"),
          big("存到手机", save, "save", true)));
    }
    // 拍过的那一块：首页是一排（前面一些＋「全部 N 张」），点进去是整页相册（群友 2026-11-28「像个小相册一样能多看一点、图大一点」）
    const rollSection = grid => h("div", { style: { marginTop: grid ? 4 : 20 } },
            h("div", { style: { display: "flex", alignItems: "center", gap: 14, marginBottom: 8 } },
              h("div", { style: { fontSize: FS(13), fontWeight: 600, flex: 1 } }, (grid ? rollShown.length + " 张" : "拍过的") + (rollSel ? " · 选了 " + rollSel.length + " 张" : "")),
              rollSel ? h("button", { "data-wk": "cambtn", "data-part": "rollall", onClick: () => { const all = rollShown.map(x => x.imgKey); setRollSel(rollSel.length === all.length ? [] : all); }, style: { border: "none", background: "transparent", color: "#4a3f47", fontSize: FS(12), padding: 0 } }, rollSel.length === rollShown.length ? "全不选" : "全选") : null,
              rollSel ? h("button", { "data-wk": "cambtn", "data-part": "rolldel", disabled: !rollSel.length, onClick: () => delRollMany(rollSel), style: { border: "none", background: "transparent", color: "#e0457b", fontSize: FS(12), fontWeight: 600, padding: 0, opacity: rollSel.length ? 1 : .4 } }, "删掉") : null,
              !grid ? h("button", { "data-wk": "cambtn", "data-part": "rollopen", onClick: () => { setRollSel(null); switchMode("roll"); }, style: { border: "none", background: "transparent", color: "#e0457b", fontSize: FS(12), fontWeight: 600, padding: 0 } }, "全部 " + roll.length + " 张 ›") : h("button", { "data-wk": "cambtn", "data-part": "rollpick", onClick: () => setRollSel(rollSel ? null : []), style: { border: "none", background: "transparent", color: "#9a8592", fontSize: FS(12), padding: 0 } }, rollSel ? "取消" : "选择")),
            rollPeople.length ? h("div", { "data-wk": "camrollwho", style: { display: "flex", gap: 6, overflowX: "auto", paddingBottom: 8 } },
              [{ id: "", name: "全部" }].concat(rollPeople).map(p => { const on = rollWho === p.id;
                return h("button", { key: p.id || "all", "data-wk": "camrollwhoone", "data-on": on ? "1" : "0", onClick: () => setRollWho(p.id),
                  style: { flexShrink: 0, height: 28, padding: "0 12px", borderRadius: 14, border: on ? "none" : "1px solid rgba(0,0,0,.1)", background: on ? GRAD : "#fff", color: on ? "#fff" : "#4a3f47", fontSize: FS(12), fontWeight: on ? 600 : 400 } },
                  p.name + (p.id ? " " + roll.filter(x => (x.pids || []).indexOf(p.id) >= 0).length : "")); })) : null,
            h("div", { "data-wk": "camhubroll", "data-part": grid ? "grid" : "row", style: grid ? { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 } : { display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 } },
              (grid ? rollShown : rollShown.slice(0, 20)).map(p => { const on = !!rollSel && rollSel.indexOf(p.imgKey) >= 0;
                return h("div", { key: p.imgKey, "data-wk": "camrollone", "data-on": on ? "1" : "0", onClick: () => rollSel ? setRollSel(on ? rollSel.filter(k => k !== p.imgKey) : rollSel.concat([p.imgKey])) : openRoll(p), style: { position: "relative", flexShrink: 0, width: grid ? "auto" : 72, height: grid ? "auto" : 96, aspectRatio: grid ? "3 / 4" : undefined, borderRadius: grid ? 8 : 12, overflow: "hidden", background: "#eee", cursor: "pointer", outline: on ? "2.5px solid #e0457b" : "none", outlineOffset: -2.5 } },
                  typeof AlbumPhoto === "function" ? h(AlbumPhoto, { photo: p }) : null,
                  rollSel ? h("div", { style: { position: "absolute", right: 5, top: 5, width: 20, height: 20, borderRadius: 10, border: "1.5px solid #fff", background: on ? "#e0457b" : "rgba(0,0,0,.25)", color: "#fff", fontSize: 12, display: "flex", alignItems: "center", justifyContent: "center" } }, on ? "✓" : "") : null); })));
    if (mode === "roll") return h("div", { "data-wk": "campage", "data-part": "roll", className: "h-full flex flex-col", style: { background: "#fdfbfc", color: "#2b2230" } },
      typeof Head === "function" ? h(Head, { zh: "拍过的", bg: "transparent", onBack: () => { setRollSel(null); switchMode("hub"); } }) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "4px 12px 28px" } }, roll.length ? rollSection(true) : h("div", { style: { textAlign: "center", color: "#9a8592", padding: "60px 0", fontSize: FS(13) } }, "还没有拍过的")));
    // ── 首页：像修图 app 的首屏，一块大的「拍照」，底下几格各进各的 ──
    if (mode === "hub") {
      const ico = (d, c) => h("svg", { viewBox: "0 0 24 24", width: 26, height: 26, fill: "none", stroke: c || "#fff", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" }, d.map((x, i) => h("path", { key: i, d: x })));
      const I = {
        cam: ["M4 8h3l1.6-2.2h6.8L17 8h3v11H4z", "M12 9.7a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2z"],
        edit: ["M4 20h4L19 9l-4-4L4 16z", "M13.5 6.5l4 4"],
        brush: ["M20 4c-4 1-9 6-11 9l2.5 2.5C14.5 13.5 19 8 20 4z", "M8.2 14.2c-2.2 0-3 1.6-3 3.2 0 1.200-.7 1.900-1.700 2.200 3.500 1 7.200-.2 7.200-3.300z"],
        gen: ["M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15l-1.8-4.4L5.5 9l4.7-1.4z", "M18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"],
        duo: ["M8.5 11a3 3 0 100-6 3 3 0 000 6z", "M15.5 11a3 3 0 100-6 3 3 0 000 6z", "M3 20c.5-3.5 2.8-5.5 5.5-5.5S13.5 16.5 14 20", "M10 20c.5-3.5 2.8-5.5 5.5-5.5S20.5 16.5 21 20"],
        grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
        booth: ["M8 3h8v18H8z", "M8 7.5h8", "M8 12h8", "M8 16.5h8"],
        trip: ["M4 6.5l5-2 6 2 5-2v13l-5 2-6-2-5 2z", "M9 4.5v13", "M15 6.5v13"],
        movie: ["M4 8h16v11H4z", "M4 8l3-4h3l-3 4", "M10 8l3-4h3l-3 4", "M16 8l3-4h1"],
        worlds: ["M12 3a9 9 0 100 18 9 9 0 100-18", "M3.5 9h17", "M3.5 15h17", "M12 3c-3 3-3 15 0 18", "M12 3c3 3 3 15 0 18"],
        drift: ["M3 8h18v11H3z", "M8 8l1.5-3h5L16 8", "M12 11a2.5 2.5 0 100 5 2.5 2.5 0 100-5", "M17.5 10.5h1"],
        tour: ["M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3z", "M6 11a6 6 0 0012 0", "M12 17v4", "M8.5 21h7"],
        show: ["M4 7h16v11H4z", "M8 3l4 4 4-4", "M8 12h3", "M8 15h6", "M16 11.5h1"],
        ad: ["M9 3h6v4H9z", "M7 7h10l1 4v9H6v-9z", "M9 14h6"],
        fashion: ["M9 3l3 3 3-3", "M9 3L4 7l2 4 2-1v11h8V10l2 1 2-4-5-4"],
        cal: ["M4 6h16v14H4z", "M4 10h16", "M8 3v5", "M16 3v5", "M8 14h2", "M14 14h2", "M8 17h2"],
        paint: ["M4 4h16v16H4z", "M7 7h10v10H7z", "M7 15l3-3 2 2 2-3 3 4"],
        book: ["M4 5c3-1 5-1 8 1v14c-3-2-5-2-8-1z", "M20 5c-3-1-5-1-8 1v14c3-2 5-2 8-1z"]
      };
      const goArt = () => { setGenArt(true); setGenMulti(true); setGenIds(l => l.slice(0, 10)); if (!artBy) setArtBy((chars.find(c => !c.npc) || chars[0] || {}).id || ""); switchMode("gen"); };
      const goGen = (who, multi) => { setGenArt(false); setGenWho(who); setGenMulti(multi); if (!multi && genIds.length > 1) setGenIds(genIds.slice(0, 1)); switchMode("gen"); };
      return h("div", { "data-wk": "campage", "data-part": "hub", className: "h-full flex flex-col", style: { background: "linear-gradient(180deg,#ffe3ee 0%,#fff6f9 38%,#fdfbfc 100%)", color: "#2b2230" } },
        typeof Head === "function" ? h(Head, { zh: "相机", bg: "transparent", onBack: props.onBack }) : null,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "6px 16px 28px" } },
          // 这一趟「我」用哪张面具（群友 2026-12-10「不同的面具想生图要切换太麻烦了」）：相机里所有玩法的「我」都照这张出图，不动主面具；关掉 app 再开回到主面具
          // 一排面具头像（她 2026-12-12「这个选面具好丑弄好看点」）：跟下面挑人那排一个样子，点哪张用哪张，粉色描边是选中的
          (props.masks || []).length && props.onCamMask ? h("div", { "data-wk": "cammask", style: { marginBottom: 14 } },
            h("div", { style: { fontSize: FS(11.5), color: "#9a8590", letterSpacing: ".08em", marginBottom: 8 } }, "这次拍照的我"),
            h("div", { style: { display: "flex", gap: 14, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" } },
              [{ id: "", name: (props.primaryMe && props.primaryMe.name) || "主面具", avatarImage: props.primaryMe && props.primaryMe.avatarImage }].concat(props.masks).map(m => { const on = (props.camMask || "") === m.id;
                return h("button", { key: m.id || "_main", "data-wk": "cammaskone", "data-on": on ? "1" : "0", onClick: () => props.onCamMask(m.id), className: "active:opacity-75",
                  style: { flexShrink: 0, width: 58, border: "none", background: "transparent", padding: 0, textAlign: "center", color: "#2b2230" } },
                  h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 2.5, background: on ? "linear-gradient(135deg,#ff5f9e,#ffb36b)" : "transparent" } },
                    h("div", { style: { borderRadius: "50%", padding: 2, background: "#fff" } }, typeof Avatar === "function" ? h(Avatar, { character: { name: m.name, avatarImage: m.avatarImage }, size: 44 }) : null)),
                  h("div", { style: { fontSize: FS(11), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400, color: on ? "#2b2230" : "#8a7480" } }, m.name)); }))) : null,
          // 主入口：拍照（实景 + 带上TA）
          h("button", { "data-wk": "camhubtile", "data-part": "shoot", onClick: () => { if (bg) { URL.revokeObjectURL(bg); setBg(null); } setMode("live"); setPanel(""); camRef.current && camRef.current.open(cs.facing || "environment"); }, className: "active:opacity-85",
            style: { width: "100%", border: "none", borderRadius: 26, padding: "20px 20px 18px", textAlign: "left", color: "#fff", background: "linear-gradient(135deg,#ff5f9e 0%,#ff8a7a 55%,#ffb36b 100%)", boxShadow: "0 14px 30px -16px rgba(255,80,130,.75)", position: "relative", overflow: "hidden" } },
            h("div", { style: { position: "absolute", right: -26, top: -26, width: 140, height: 140, borderRadius: 70, background: "rgba(255,255,255,.16)" } }),
            h("div", { style: { position: "absolute", right: 30, bottom: -40, width: 90, height: 90, borderRadius: 45, background: "rgba(255,255,255,.12)" } }),
            h("div", { style: { width: 52, height: 52, borderRadius: 18, background: "rgba(255,255,255,.25)", display: "flex", alignItems: "center", justifyContent: "center" } }, ico(I.cam)),
            h("div", { style: { fontSize: FS(22), fontWeight: 700, letterSpacing: ".06em", marginTop: 14 } }, "拍照"),
            h("div", { style: { fontSize: FS(12.5), opacity: .9, marginTop: 4 } }, "镜头里的真实景色，把TA和你贴进来一起拍")),
          // 小工具一排（她 2026-11-27「弄好看点」：八块一样大的色块挤一格一格的，看不出哪个是哪种）：图标圆片＋两个字，装在一张白卡里
          h("div", { style: { fontSize: FS(12), color: "#9a8592", letterSpacing: ".12em", margin: "18px 4px 8px" } }, "修图 · 生图"),
          h("div", { "data-wk": "camhubtools", style: { background: "#fff", borderRadius: 22, padding: "14px 6px 10px", display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 4, boxShadow: "0 10px 26px -18px rgba(160,60,110,.5)" } },
            [["edit", "修图", "linear-gradient(135deg,#8f7bff,#c08bff)", I.edit, () => hubFileRef.current && hubFileRef.current.click()],
             ["gen1", "单人写真", "linear-gradient(135deg,#ff7eb3,#ffa3c4)", I.gen, () => goGen("other", false)],
             ["genN", "多人合照", "linear-gradient(135deg,#46c6c0,#7fd9a8)", I.duo, () => goGen("other", true)],
             props.onDrawArt && chars.length && ["art", "让TA画", "linear-gradient(135deg,#f2a65a,#f7c9a0)", I.brush, goArt],
             ["collage", "拼图", "linear-gradient(135deg,#ffb259,#ffd27a)", I.grid, () => { setColTpl("grid4"); switchMode("collage"); }],
             ["booth", "大头贴", "linear-gradient(135deg,#5aa2ff,#8fc1ff)", I.booth, () => { setColTpl("booth"); switchMode("collage"); }],
             props.onGenCutout && ["lihui", "立绘", "linear-gradient(135deg,#ff8fa3,#c99bff)", I.gen, () => { setLhView(""); switchMode("lihui"); }]
            ].filter(Boolean).map(([part, zh, g, ic, go]) => h("button", { key: part, "data-wk": "camhubtile", "data-part": part, onClick: go, className: "active:opacity-70", style: { border: "none", background: "transparent", padding: "2px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, color: "#2b2230" } },
              h("span", { style: { width: 46, height: 46, borderRadius: 16, background: g, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 6px 14px -8px rgba(120,40,80,.6)" } }, ico(ic)),
              h("span", { style: { fontSize: FS(11.5), whiteSpace: "nowrap" } }, zh)))),
          // 玩一玩（她 2026-12-04「既然都取了古风名字 界面要不要重做一下」→ 宣纸签条那版「有点不搭」→「换成现代古风元素」）：
          //   新中式——跟上面小工具同一张白卡；分类横排，选中那个套一道细线月洞门；玩法两列，淡笺纸底、横排宋体名字、右上一枚描边小印、右下同一个字的大淡水印
          (() => {
            const PLAYS = [props.onTripCard && ["trip", "旅行", "排几站，每到一站收一张明信片", "旅", "#e6ecf1"],
              props.onMoviePlan && ["movie", "电影", "主演一部片：海报、剧照、台词", "影", "#ebe3e3"],
              props.onWorldsPlan && ["worlds", "平行人生", "换个世界的TA，一张写真一封信", "世", "#e8e5f1"],
              props.onDriftShot && ["drift", "漂流相机", "一台胶片机在几个人手里传，拍完一起冲洗", "漂", "#f1e6d8"],
              props.onPaintPlan && ["paint", "进画", "掉进一幅幅名画里，每幅一种画风", "画", "#e6e3ee"],
              props.onSeriesPlan && ["hunt", "寻物", "你写一张清单，他一样一样去找", "寻", "#e7ecf0"],
              props.onSeriesPlan && ["food", "觅食", "一座城、一种吃的，一家一家吃过去", "食", "#f2e8de"],
              props.onSeriesPlan && ["work", "打一天工", "每次一份不同的活儿，从上岗到下班", "工", "#e8ece2"],
              props.onPaintPlan && ["book", "入书", "掉进一本书里，一章一章走", "书", "#eee5da"],
              props.onTourPlan && ["tour", "巡演", "台上一张，后台一张写给你", "演", "#efdfde"],
              props.onShowPlan && ["show", "真人秀", "录一季综艺：剧照、花字、弹幕", "秀", "#f3e3e8"],
              props.onCosPlan && ["cos", "出 cos", "漫展或外景大片，你挑接下来发生什么", "扮", "#ece5f1"],
              props.onBallPlan && ["ball", "舞会", "你是他的舞伴，每次一场不同的舞会", "舞", "#efe4e8"],
              props.onSeriesPlan && ["opera", "戏班", "每次唱一出不同的戏，上妆到卸妆", "戏", "#f0e2e0"],
              props.onSeriesPlan && ["award", "颁奖典礼", "入围了，拿没拿到揭晓前谁都不知道", "奖", "#efe9dc"],
              props.onAdPlan && ["ad", "代言广告", "一季品牌广告大片", "言", "#e7e4e0"],
              props.onFashionPlan && ["fashion", "时装周", "走台、后台、街拍、上杂志", "裳", "#f1e2e3"],
              props.onCalPlan && ["cal", "月历写真", "十二个月的台历，一月一张", "历", "#e2e9ef"],
              props.onSeriesPlan && ["shoot", "约拍", "每次一个摄影师，带着自己的风格来约", "约", "#e6e6ea"]].filter(Boolean);
            if (!PLAYS.length) return null;
            const INK = "#3b3330", ZHU = "#b5574a", SERIF = "'Songti SC','STSong','Noto Serif SC',serif";
            const shown = PLAYS.filter(x => playTab === "all" || (PLAY_GROUP[x[0]] || "all") === playTab);
            return h("div", { key: "play", "data-wk": "camplay", style: { margin: "20px 0 0", padding: "14px 12px 14px", borderRadius: 22, background: "#fff", boxShadow: "0 10px 26px -18px rgba(160,60,110,.5)", color: INK } },
              h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 4px" } },
                h("div", { style: { fontSize: FS(15), fontWeight: 700, letterSpacing: ".2em", fontFamily: SERIF } }, "玩一玩"),
                h("div", { "data-wk": "camplaytabs", style: { display: "flex", gap: 2 } },
                  PLAY_TABS.map(([id, zh]) => { const on = playTab === id;
                    // 月洞门：上圆下方的细线门框，选中的才有
                    return h("button", { key: id, "data-wk": "camplaytab", "data-part": id, "data-on": on ? "1" : "0", onClick: () => setPlayTab(id), className: "active:opacity-70",
                      style: { minWidth: 46, minHeight: 42, padding: "8px 8px 6px", border: on ? "1px solid rgba(181,87,74,.55)" : "1px solid transparent", borderRadius: "999px 999px 4px 4px", background: on ? "rgba(181,87,74,.06)" : "transparent", color: on ? ZHU : "rgba(59,51,48,.42)", fontSize: FS(on ? 14 : 13), fontWeight: on ? 700 : 400, letterSpacing: ".1em", fontFamily: SERIF } }, zh); }))),
              h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 } },
                shown.map(([part, zh, sub, ch, bg]) => h("button", { key: part, "data-wk": "camhubtile", "data-part": part, onClick: () => switchMode(part), className: "active:opacity-80",
                  style: { position: "relative", overflow: "hidden", minHeight: 104, padding: "14px 12px 12px", border: "none", borderRadius: 14, background: bg, color: INK, textAlign: "left", display: "flex", flexDirection: "column", justifyContent: "space-between" } },
                  // 右下一个大淡水印字
                  h("span", { "aria-hidden": "true", style: { position: "absolute", right: -6, bottom: -18, fontSize: FS(72), lineHeight: 1, fontFamily: SERIF, fontWeight: 700, color: "rgba(59,51,48,.07)", pointerEvents: "none" } }, ch),
                  h("div", { style: { position: "relative", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 6 } },
                    h("div", { style: { fontSize: FS(16.5), fontWeight: 700, letterSpacing: ".08em", fontFamily: SERIF } }, zh),
                    // 描边小印
                    h("span", { style: { flexShrink: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", width: 22, height: 22, borderRadius: 3, border: "1.2px solid " + ZHU, color: ZHU, fontSize: FS(12), fontWeight: 700, fontFamily: SERIF } }, ch)),
                  h("div", { style: { position: "relative", fontSize: FS(11), lineHeight: 1.55, color: "rgba(59,51,48,.6)", marginTop: 14, paddingRight: 18 } }, sub)))));
          })(),
          roll.length ? rollSection(false) : null),
        h("input", { ref: hubFileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; setBg(URL.createObjectURL(f)); setMode("live"); setPanel(""); } }));
    }
    // 拼贴、大头贴：借拼壁纸那个编辑器（collage.js），solo 不对着哪个人；这一趟拍的画的在胶卷里，也能从手机传
    // 旅行（她 2026-11-26）：整页交给 camera-trip.js
    if (mode === "movie" && window.CameraMovie) return h(window.CameraMovie, { characters: chars, onPlanOne: props.onPlanOne, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onMoviePlan: props.onMoviePlan, onMoviePoster: props.onMoviePoster, onMovieScene: props.onMovieScene, onMoviePremiere: props.onMoviePremiere });
    if (mode === "worlds" && window.CameraWorlds) return h(window.CameraWorlds, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, onPlanOne: props.onPlanOne, toast: props.toast, onBack: () => switchMode("hub"), onWorldsPlan: props.onWorldsPlan, onWorldCard: props.onWorldCard, onWorldMore: props.onWorldMore });
    if (mode === "drift" && window.CameraDrift) return h(window.CameraDrift, { characters: chars, closetOf: props.closetOf, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onDriftShot: props.onDriftShot, onDriftReshoot: props.onDriftReshoot, onDriftDevelop: props.onDriftDevelop });
    if (mode === "tour" && window.CameraTour) return h(window.CameraTour, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, onPlanOne: props.onPlanOne, toast: props.toast, onBack: () => switchMode("hub"), onTourPlan: props.onTourPlan, onTourStop: props.onTourStop, onTourReshoot: props.onTourReshoot, onTourFinale: props.onTourFinale });
    if (window.CameraSeries && window.CameraSeriesUI && window.CameraSeriesUI[mode]) return h(window.CameraSeries, { key: mode, kind: mode, characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onSeriesPlan: props.onSeriesPlan, onSeriesShot: props.onSeriesShot, onSeriesReshoot: props.onSeriesReshoot, onSeriesWrap: props.onSeriesWrap });
    if (mode === "ball" && window.CameraBall) return h(window.CameraBall, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onBallPlan: props.onBallPlan, onBallShot: props.onBallShot, onBallReshoot: props.onBallReshoot, onBallWrap: props.onBallWrap });
    if (mode === "cos" && window.CameraCos) return h(window.CameraCos, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onCosPlan: props.onCosPlan, onCosShot: props.onCosShot, onCosReshoot: props.onCosReshoot, onCosWrap: props.onCosWrap });
    if (mode === "book" && window.CameraBook) return h(window.CameraBook, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onPaintPlan: props.onPaintPlan, onPaintRoom: props.onPaintRoom, onPaintReshoot: props.onPaintReshoot, onPaintWrap: props.onPaintWrap });
    if (mode === "paint" && window.CameraPaint) return h(window.CameraPaint, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onPaintPlan: props.onPaintPlan, onPaintRoom: props.onPaintRoom, onPaintReshoot: props.onPaintReshoot, onPaintWrap: props.onPaintWrap });
    if (mode === "cal" && window.CameraCalendar) return h(window.CameraCalendar, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onCalPlan: props.onCalPlan, onCalMonth: props.onCalMonth, onCalReshoot: props.onCalReshoot });
    if (mode === "fashion" && window.CameraFashion) return h(window.CameraFashion, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onFashionPlan: props.onFashionPlan, onFashionStage: props.onFashionStage, onFashionReshoot: props.onFashionReshoot });
    if (mode === "ad" && window.CameraAd) return h(window.CameraAd, { characters: chars, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onAdPlan: props.onAdPlan, onAdShot: props.onAdShot, onAdReshoot: props.onAdReshoot, onAdWrap: props.onAdWrap });
    if (mode === "show" && window.CameraShow) return h(window.CameraShow, { characters: chars, closetOf: props.closetOf, onPlanOne: props.onPlanOne, meName: props.meName, meAvatar: props.meAvatar, toast: props.toast, onBack: () => switchMode("hub"), onShowPlan: props.onShowPlan, onShowGenres: props.onShowGenres, onShowEp: props.onShowEp, onShowDraw: props.onShowDraw, onShowFinale: props.onShowFinale });
    if (mode === "trip" && window.CameraTrip) return h(window.CameraTrip, { camMask: props.camMask || "", characters: chars, closetOf: props.closetOf, meName: props.meName, onPlanOne: props.onPlanOne, toast: props.toast, onBack: () => switchMode("hub"), onTripPlan: props.onTripPlan, onTripCard: props.onTripCard, onTripReshoot: props.onTripReshoot, onTripMore: props.onTripMore });
    if (mode === "collage" && window.Collage) return h(window.Collage.CollageMaker, { partner: { id: "camera", name: "拼贴" }, photos: roll, solo: true, startTpl: colTpl, key: colTpl,
      onBack: () => switchMode("hub"),
      onSave: async r => { if (r && r.mine && typeof saveFile === "function") await saveFile(new File([r.mine], "拼贴-" + new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "") + ".jpg", { type: "image/jpeg" })); } });
    if (mode === "gen") {
      // 写真／合照：跟首页同一张粉色底，几块白卡片一块一块往下填，最底下那颗粉橙的「画一张」
      const people2 = people, max = genArt ? 10 : genMulti ? (props.groupMax || 10) : 1;
      const tog = id => setGenIds(l => l.indexOf(id) >= 0 ? l.filter(x => x !== id) : max === 1 ? [id] : l.length >= max ? l : l.concat([id]));
      const INK = "#2b2230", SUB = "#9a8592", PINK = "#ff5f9e";
      const card = (part, title, hint, kid) => h("div", { "data-wk": "camgencard", "data-part": part, style: { background: "#fff", borderRadius: 22, padding: "14px 14px 16px", marginBottom: 12, boxShadow: "0 10px 26px -18px rgba(160,60,110,.55)" } },
        h("div", { style: { display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 } },
          h("span", { style: { fontSize: FS(14.5), fontWeight: 600, color: INK, letterSpacing: ".04em" } }, title),
          hint ? h("span", { style: { fontSize: FS(11), color: SUB } }, hint) : null), kid);
      const seg = (k, label, sub) => h("button", { key: k, "data-wk": "cambtn", "data-part": "who", "data-on": genWho === k ? "1" : "0", onClick: () => setGenWho(k),
        style: { flex: 1, padding: "10px 8px", borderRadius: 14, border: "1.5px solid " + (genWho === k ? PINK : "#f1e4ea"), background: genWho === k ? "#fff1f6" : "#fff", color: INK, textAlign: "center" } },
        h("div", { style: { fontSize: FS(13.5), fontWeight: genWho === k ? 600 : 500 } }, label), h("div", { style: { fontSize: FS(10.5), color: SUB, marginTop: 2 } }, sub));
      return h("div", { "data-wk": "campage", "data-part": "gen", className: "h-full flex flex-col", style: { background: "linear-gradient(180deg,#ffe3ee 0%,#fff6f9 38%,#fdfbfc 100%)", color: INK } },
        typeof Head === "function" ? h(Head, { zh: genArt ? "让TA画" : genMulti ? "多人合照" : "单人写真", bg: "transparent", onBack: () => switchMode("hub") }) : null,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "4px 16px 18px" } },
          genArt ? card("artby", "谁来画", "画得好不好照TA的人设",
            h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: "12px 6px" } },
              (() => { const f = npcFold(chars, p => p.id === artBy, artNpcOpen); return f.list.map(p => { const on = p.id === artBy;
                return h("button", { key: p.id, "data-wk": "camgenone", "data-part": "by", "data-on": on ? "1" : "0", onClick: () => setArtBy(p.id), style: { border: "none", background: "transparent", color: INK, textAlign: "center", padding: 0 } },
                  h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 3, background: on ? GRAD : "transparent" } },
                    h("div", { style: { borderRadius: "50%", padding: 2, background: "#fff" } }, typeof Avatar === "function" ? h(Avatar, { character: p, size: 48 }) : null)),
                  h("div", { style: { fontSize: FS(11.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400, color: on ? INK : "#6f5d68" } }, p.name)); }).concat([npcFoldBtn(f, artNpcOpen, () => setArtNpcOpen(v => !v), { color: "#6f5d68" })]); })())) : null,
          card("people", genArt ? "画里是谁" : max === 1 ? "画谁" : "画面里有谁", max === 1 ? "挑一个" : "可以多选，最多 " + max + " 个",
            h("div", { "data-wk": "camgenpeople", style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: "12px 6px" } },
              (() => { const f = npcFold(people2, p => genIds.indexOf(p.id) >= 0, npcOpen); return f.list.map(p => { const on = genIds.indexOf(p.id) >= 0, n = genIds.indexOf(p.id) + 1;
                return h("button", { key: p.id, "data-wk": "camgenone", "data-on": on ? "1" : "0", onClick: () => tog(p.id), style: { position: "relative", border: "none", background: "transparent", color: INK, textAlign: "center", padding: 0 } },
                  h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 3, background: on ? GRAD : "transparent", transition: "all .15s" } },
                    h("div", { style: { borderRadius: "50%", padding: 2, background: "#fff" } }, typeof Avatar === "function" ? h(Avatar, { character: p, size: 48 }) : null)),
                  on && max > 1 ? h("div", { style: { position: "absolute", top: 0, right: 6, minWidth: 18, height: 18, borderRadius: 9, background: PINK, color: "#fff", fontSize: FS(10.5), lineHeight: "18px", fontWeight: 600, boxShadow: "0 0 0 2px #fff" } }, n) : null,
                  h("div", { style: { fontSize: FS(11.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: on ? 600 : 400, color: on ? INK : "#6f5d68" } }, p.name)); }).concat([npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { color: "#6f5d68" })]); })())),
          genArt ? card("artstyle", "什么画法", "",
            h("div", null,
              h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } }, ["", "简笔画", "彩铅", "铅笔素描", "水彩", "蜡笔", "油画", "马克笔", "水墨", "漫画", "电脑板绘"].map(k => h("button", { key: k || "any", "data-wk": "cambtn", "data-part": "artstyle", "data-on": artStyle === k ? "1" : "0", onClick: () => setArtStyle(k),
                style: { minHeight: 36, padding: "0 13px", borderRadius: 12, border: "1.5px solid " + (artStyle === k ? PINK : "#f1e4ea"), background: artStyle === k ? "#fff1f6" : "#fff", color: INK, fontSize: FS(13), whiteSpace: "nowrap", fontWeight: artStyle === k ? 600 : 400 } }, k || "TA 自己挑"))),
              h("input", { "data-wk": "input", value: artStyle, maxLength: 40, onChange: e => setArtStyle(e.target.value), placeholder: "也可以自己写一种画法",
                style: { width: "100%", boxSizing: "border-box", height: 40, marginTop: 10, borderRadius: 14, border: "1.5px solid #f1e4ea", background: "#fffafc", color: INK, padding: "0 12px", fontSize: FS(14), outline: "none" } }))) : null,
          genArt ? null : card("who", "谁拿的手机", "",
            h("div", { style: { display: "flex", gap: 10 } }, seg("other", "有人帮忙拍", "看得到全身和周围"), seg("self", "自己举着自拍", "近一点、带点手臂"))),
          genArt ? null : card("frame", "拍多少", "",
            h("div", { style: { display: "flex", gap: 8 } }, FRAMES.map(([k, zh]) => h("button", { key: k, "data-wk": "cambtn", "data-part": "frame", "data-on": genFrame === k ? "1" : "0", onClick: () => setGenFrame(k),
              style: { flex: 1, height: 36, borderRadius: 12, border: "1.5px solid " + (genFrame === k ? PINK : "#f1e4ea"), background: genFrame === k ? "#fff1f6" : "#fff", color: INK, fontSize: FS(13), fontWeight: genFrame === k ? 600 : 400 } }, zh)))),
          !genArt && genIds.some(id => id !== "me") ? card("outfit", "穿什么", "从衣柜挑，或者配一套新的",
            h("div", { style: { marginTop: -10 } }, genIds.map(id => outfitFor(id, genScene, false)))) : null,
          card("scene", "画面", "选填：在哪、在干嘛",
            h("div", null,
              h("textarea", { "data-wk": "camgenscene", value: genScene, onChange: e => setGenScene(e.target.value), rows: genScene.split("\n").length > 2 ? 7 : 3, placeholder: genArt ? "空着＝TA 自己决定怎么画" : "空着＝随手拍的一张；也可以只写一两个字，再让 AI 先写一版",
                style: { width: "100%", boxSizing: "border-box", borderRadius: 14, border: "1.5px solid #f1e4ea", background: "#fffafc", color: INK, padding: "10px 12px", fontSize: FS(14), lineHeight: 1.6, outline: "none", resize: "none" } }),
              props.onWriteShot && !genArt ? h("div", { style: { display: "flex", alignItems: "center", gap: 10, marginTop: 10 } },
                h("button", { "data-wk": "cambtn", "data-part": "writeshot", onClick: () => writeShot(false), disabled: !!writing,
                  style: { flexShrink: 0, whiteSpace: "nowrap", height: 36, padding: "0 14px", borderRadius: 18, border: "1.5px solid " + PINK, background: "#fff", color: PINK, fontSize: FS(12.5), fontWeight: 600, opacity: writing ? .6 : 1 } },
                  writing === "gen" ? "在写…" : "让 AI 先写一版"),
                h("span", { style: { fontSize: FS(10.5), color: SUB, lineHeight: 1.5 } }, "照你这句补成姿势、镜头、光、地点、穿着，写好了还能改")) : null)),
          h("div", { style: { fontSize: FS(11), color: SUB, lineHeight: 1.7, padding: "0 4px" } }, genArt ? "只画人。画功照动笔那个人的人设：写了会画就画得好，没写就是普通人随手画的。画一张要等半分钟左右，走的是 设置·图像API。" : "每个人用自己设的参照照锁脸；没设参照照的照设定画。画一张要等半分钟左右，走的是 设置·图像API。")),
        h("div", { style: { flexShrink: 0, padding: "10px 16px 14px", paddingBottom: "calc(14px + " + COMPOSER_PAD_BOTTOM + ")" } },
          h("button", { "data-wk": "camshutter", "data-part": "gen", onClick: runGen, disabled: genBusy,
            style: { width: "100%", height: 54, borderRadius: 27, border: "none", background: GRAD, opacity: genBusy ? .6 : 1, color: "#fff", fontSize: FS(16), fontWeight: 600, letterSpacing: ".12em", boxShadow: "0 14px 28px -14px rgba(255,80,130,.85)" } },
            genBusy ? "在画…" : "画一张" + (genIds.length ? "（" + genIds.length + " 人）" : ""))));
    }

    const stickerEl = st => {
      if (st.style === "cut") { const on = st.id === sel, u = cutUrls[st.k];
        return h("div", { "data-wk": "camsticker", "data-part": "cut", "data-on": on ? "1" : "0", key: st.id,
          onPointerDown: e => onDown(e, st.id), onPointerMove: e => onMove(e, st.id), onPointerUp: onUp, onPointerCancel: onUp,
          style: { position: "absolute", left: st.x * 100 + "%", top: st.y * 100 + "%", width: st.s * 100 + "%", transform: "translate(-50%,-50%) rotate(" + st.r + "deg)", touchAction: "none",
            outline: on ? "1.5px dashed rgba(255,255,255,.9)" : "none", outlineOffset: 4 } },
          u ? h("div", { style: { width: "100%", aspectRatio: st.ar ? "1 / " + (st.ar * (st.crop || 1)) : "auto", overflow: "hidden", filter: "drop-shadow(0 6px 10px rgba(0,0,0,.28))" } },
            h("img", { src: u, draggable: false, onLoad: e => { const t = e.currentTarget, a = t.naturalHeight / t.naturalWidth; if (a && Math.abs(a - (st.ar || 0)) > .01) patch(st.id, { ar: a }); }, style: { display: "block", width: "100%", height: "auto", pointerEvents: "none", transform: "translateY(" + (-(1 - (st.crop || 1)) * (st.oy == null ? 0 : st.oy) * 100) + "%)" + (st.flip ? " scaleX(-1)" : "") } })) : null);
      }
      const p = people.find(x => x.id === st.pid) || {}, src = srcOf(p), on = st.id === sel;
      const shape = st.style === "round" ? { borderRadius: "50%", border: "0.06em solid #fff", background: "#fff" } : st.style === "card" ? { border: "0.06em solid #fff", borderBottomWidth: "0.18em", background: "#fff" } : {};
      return h("div", { "data-wk": "camsticker", "data-on": on ? "1" : "0", key: st.id,
        onPointerDown: e => onDown(e, st.id), onPointerMove: e => onMove(e, st.id), onPointerUp: onUp, onPointerCancel: onUp,
        style: { position: "absolute", left: st.x * 100 + "%", top: st.y * 100 + "%", width: st.s * 100 + "%", transform: "translate(-50%,-50%) rotate(" + st.r + "deg)", touchAction: "none",
          outline: on ? "1.5px dashed rgba(255,255,255,.9)" : "none", outlineOffset: 4 } },
        h("div", { style: Object.assign({ fontSize: st.s * 100 + "vw", boxSizing: "border-box", overflow: "hidden", boxShadow: "0 0.03em 0.08em rgba(0,0,0,.28)", aspectRatio: st.style === "plain" ? "auto" : st.style === "card" ? "1 / 1.12" : "1 / 1" }, shape) },
          src ? h("img", { src, draggable: false, onLoad: e => { const t = e.currentTarget, a = t.naturalHeight / t.naturalWidth; if (st.style === "plain" && a && Math.abs(a - (st.ar || 0)) > .01) patch(st.id, { ar: a }); }, style: Object.assign({ display: "block", width: "100%", height: st.style === "plain" ? "auto" : "100%", objectFit: "cover", pointerEvents: "none" }, st.style === "plain" ? {} : (() => { const ox = st.ox == null ? 50 : st.ox * 100, oy = st.oy == null ? 50 : st.oy * 100; return { objectPosition: ox + "% " + oy + "%", transform: "scale(" + (st.z || 1) + ")", transformOrigin: ox + "% " + oy + "%" }; })()) })
            : h("div", { style: { width: "100%", aspectRatio: "1 / 1", display: "flex", alignItems: "center", justifyContent: "center", background: "#ddd", color: "#555", fontSize: ".3em" } }, (p.name || "?").slice(0, 1))));
    };

    // 实景那一页：画面铺满；顶上两颗磨砂圆钮；底下一块磨砂底板——面板（加人／抠图人／滤镜）和快门那一排都在板子上，压在浅色照片上也看得清
    const sheetOn = !!panel;
    const label = t => h("div", { style: { fontSize: FS(11), color: "rgba(255,255,255,.62)", letterSpacing: ".06em", margin: "2px 2px 8px" } }, t);
    // ── 立绘（她 2026-12-17「单独弄一块生成立绘抠出来的，然后相机也能从那儿拿图」）──
    //   一个人一摞：真人／Q版都在这里生、抠好存进他的抠图库；实景相机「加人 → 抠图人」读的就是同一摞，点一下贴进画面
    if (mode === "lihui") {
      const who = people.find(p => p.id === cutFor) || people[0];
      const shown = lhView ? cuts.find(x => x.k === lhView) : null;
      const checker = { backgroundColor: "#2a2330", backgroundImage: "linear-gradient(45deg,#352d3b 25%,transparent 25%,transparent 75%,#352d3b 75%),linear-gradient(45deg,#352d3b 25%,transparent 25%,transparent 75%,#352d3b 75%)", backgroundSize: "16px 16px", backgroundPosition: "0 0,8px 8px" };
      const saveOne = async k => { try { const b = typeof idbImgGet === "function" ? await idbImgGet(k) : null; if (!b) return; const f = new File([b], "立绘-" + ((who && who.name) || "") + "-" + Date.now().toString(36) + ".png", { type: "image/png" }); if (typeof saveFile === "function") saveFile(f); } catch (e) { props.toast && props.toast("没存成"); } };
      const tag = x => x.how === "chibi" ? "Q版" : x.how === "photo" ? "照片抠的" : "真人";
      return h("div", { "data-wk": "campage", "data-part": "lihui", className: "h-full flex flex-col", style: { background: "#1c161e", color: "#fff" } },
        typeof Head === "function" ? h(Head, { zh: shown ? tag(shown) : "立绘", bg: "transparent", ink: "#fff", onBack: () => shown ? setLhView("") : switchMode("hub") }) : null,
        shown ? h("div", { className: "flex-1 min-h-0 flex flex-col", style: { padding: "8px 16px 16px" } },
          h("div", { className: "flex-1 min-h-0", style: Object.assign({ borderRadius: 18, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }, checker) },
            cutUrls[shown.k] ? h("img", { src: cutUrls[shown.k], style: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" } }) : null),
          h("div", { style: { display: "flex", gap: 8, marginTop: 12, justifyContent: "center" } },
            btn("存到手机", () => saveOne(shown.k), true, "lhsave"),
            btn("拿去拍照", () => { addCut(cutFor, shown.k); setLhView(""); if (bg) { URL.revokeObjectURL(bg); setBg(null); } setMode("live"); setPanel(""); camRef.current && camRef.current.open(cs.facing || "environment"); }, false, "lhshoot"),
            btn("删掉", () => { cutDrop(cutFor, shown.k); setCutRev(n => n + 1); setLhView(""); }, false, "lhdel")))
        : h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "4px 16px 28px" } },
          label("给谁画"),
          h("div", { "data-wk": "camcutwho", style: { display: "flex", gap: 12, overflowX: "auto", paddingBottom: 10 } },
            (() => { const f = npcFold(people, p => cutFor === p.id, npcOpen); return f.list.map(p => h("button", { key: p.id, "data-wk": "camcutone", "data-on": cutFor === p.id ? "1" : "0", onClick: () => setCutFor(p.id),
              style: { flexShrink: 0, border: "none", background: "transparent", color: "#fff", textAlign: "center", width: 54, padding: 0, opacity: cutFor === p.id ? 1 : .7 } },
              avatarRing(p, cutFor === p.id, 40),
              h("div", { style: { fontSize: FS(10.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name))).concat([npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { size: 40, color: "#fff", width: 54 })]); })()),
          h("div", { "data-wk": "camcutstyle", style: { display: "flex", gap: 6, marginBottom: 8 } }, [["real", "真人"], ["chibi", "Q版"]].map(([k, zh]) => h(React.Fragment, { key: k }, btn(zh, () => { setCutStyle(k); try { saveJSON("x_camCutStyle", k); } catch (e) {} }, cutStyle === k, "cutstyle")))),
          cutStyle === "chibi" ? null : h("div", { style: { display: "flex", gap: 6, marginBottom: 2 } }, [["full", "全身"], ["half", "半身"], ["bust", "到胸"]].map(([k, zh]) => h(React.Fragment, { key: k }, btn(zh, () => setCutFrame(k), cutFrame === k, "cutframe")))),
          outfitFor(cutFor, cutPose, true),
          h("textarea", { "data-wk": "camcutpose", value: cutPose, onChange: e => setCutPose(e.target.value), placeholder: "姿势、表情（选填）", rows: 2,
            style: { width: "100%", marginTop: 10, borderRadius: 16, border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.08)", color: "#fff", padding: "9px 14px", fontSize: FS(13), lineHeight: 1.5, outline: "none", resize: "none", boxSizing: "border-box" } }),
          h("div", { style: { display: "flex", gap: 8, marginTop: 10 } },
            h("button", { "data-wk": "cambtn", "data-part": "lhgen", onClick: genCut, disabled: !!cutBusy, style: { flex: 1, height: 44, borderRadius: 22, border: "none", background: GRAD, color: "#fff", fontSize: FS(14), fontWeight: 600, opacity: cutBusy ? .6 : 1 } },
              cutBusy === "gen" ? "在画…（可以先去别处）" : cutBusy === "seg" ? "在抠…" : "画一张" + (cutStyle === "chibi" ? "Q版" : "") + "立绘"),
            h("button", { "data-wk": "cambtn", "data-part": "lhphoto", onClick: () => cutFileRef.current && cutFileRef.current.click(), disabled: !!cutBusy, style: { flexShrink: 0, height: 44, padding: "0 14px", borderRadius: 22, border: "1px solid rgba(255,255,255,.25)", background: "transparent", color: "#fff", fontSize: FS(12.5) } }, "从照片抠")),
          h("input", { ref: cutFileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: pickCut }),
          label(cuts.length ? (who ? who.name : "") + "的立绘 · " + cuts.length + " 张（实景相机「加人 → 抠图人」里也能拿）" : "还没有立绘"),
          h("div", { "data-wk": "camlihuigrid", style: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 } },
            cuts.map(x => h("button", { key: x.k, "data-wk": "camlihuione", onClick: () => setLhView(x.k), style: Object.assign({ position: "relative", aspectRatio: "3 / 4", borderRadius: 14, border: "none", padding: 6, overflow: "hidden" }, checker) },
              cutUrls[x.k] ? h("img", { src: cutUrls[x.k], style: { width: "100%", height: "100%", objectFit: "contain" } }) : null,
              h("span", { style: { position: "absolute", left: 6, bottom: 6, fontSize: FS(10), padding: "1px 7px", borderRadius: 8, background: "rgba(0,0,0,.5)", color: "#fff" } }, tag(x)))))));
    }
    // 回看：一起逛时他说过的每一段，按天排，最新的在下面；整页，不是半窗
    if (talkView) {
      const nm = pid => ((people.find(x => x.id === pid) || {}).name) || "TA";
      // 回看的日子和钟点照说话那个人的那只钟（开了虚拟时间就是那边的时间）
      const vd = (ts, pid) => typeof vDate === "function" ? vDate(ts, pid) : new Date(ts);
      const day = (ts, pid) => { const d = vd(ts, pid); return (d.getMonth() + 1) + "月" + d.getDate() + "日"; };
      const hm = (ts, pid) => { const d = vd(ts, pid); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
      let lastDay = "";
      return h("div", { "data-wk": "campage", "data-part": "talklog", className: "h-full flex flex-col", style: { background: "linear-gradient(180deg,#ffe3ee 0%,#fff6f9 38%,#fdfbfc 100%)", color: "#2b2230" } },
        typeof Head === "function" ? h(Head, { zh: "一起逛时说过的", bg: "transparent", onBack: () => setTalkView(false) }) : null,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "4px 16px 24px" } },
          talkLog.map((x, i) => { const d0 = day(x.ts, x.pid), head = d0 !== lastDay; lastDay = d0;
            return h(React.Fragment, { key: i },
              head ? h("div", { style: { textAlign: "center", fontSize: FS(11), color: "#9a8592", margin: "14px 0 8px" } }, d0) : null,
              h("div", { "data-wk": "camtalkrow", style: { display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 12 } },
                h("div", { style: { flexShrink: 0 } }, typeof Avatar === "function" ? h(Avatar, { character: people.find(p => p.id === x.pid) || { name: nm(x.pid) }, size: 34 }) : null),
                h("div", { style: { flex: 1, minWidth: 0 } },
                  h("div", { style: { fontSize: FS(11), color: "#9a8592", marginBottom: 3 } }, nm(x.pid) + " · " + hm(x.ts, x.pid)),
                  x.lines.map((l, j) => h("div", { key: j, style: { display: "table", maxWidth: "100%", background: "#fff", borderRadius: 14, padding: "7px 11px", marginBottom: 4, fontSize: FS(13.5), lineHeight: 1.5, boxShadow: "0 4px 12px -8px rgba(160,60,110,.5)" } }, l))))); })),
        h("div", { style: { flexShrink: 0, padding: "8px 16px 14px", paddingBottom: "calc(14px + " + COMPOSER_PAD_BOTTOM + ")", textAlign: "center" } },
          h("button", { "data-wk": "cambtn", "data-part": "talkclear", onClick: () => { const go = () => { setTalkLog([]); try { saveJSON("x_camTalkLog", []); } catch (e) {} setTalkView(false); };
            if (typeof requestAppConfirm === "function") requestAppConfirm("清空说过的话？", "只清这一页的记录，拍下来的照片不受影响", go, "清空"); else go(); }, style: { border: "none", background: "transparent", color: "#9a8592", fontSize: FS(12) } }, "清空记录")));
    }
    return h("div", { "data-wk": "campage", className: "h-full", style: { position: "relative", background: "#000", overflow: "hidden", display: "flex", flexDirection: "column" } },
      // 取景框：整屏都是画面，跟直播间一样是全屏例外，返回键浮在左上、走 safeTop
      h("div", { ref: stageRef, "data-wk": "camstage", onPointerDown: () => setSel(null), style: { position: "absolute", inset: 0, filter: fcss || "none" } },
        bg ? h("img", { src: bg, style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } })
          : h("video", { ref: el => { videoRef.current = el; if (el && camRef.current) camRef.current.attach(el); }, autoPlay: true, playsInline: true, muted: true,
            style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", transform: mirror ? "scaleX(-1)" : "none" } }),
        stickers.map(stickerEl)),
      !bg && cs.phase !== "on" ? h("div", { "data-wk": "camhint", style: { position: "absolute", left: 24, right: 24, top: "40%", textAlign: "center", color: "rgba(255,255,255,.85)", fontSize: FS(13.5), lineHeight: 1.7, pointerEvents: "none" } },
        cs.message || "正在打开镜头…", cs.phase === "error" ? h("div", { style: { fontSize: FS(12), opacity: .7, marginTop: 6 } }, "也可以点下面「相册」挑一张照片当背景") : null) : null,
      // 顶上：返回、换前后镜头（或回到镜头）
      h("div", { style: { position: "absolute", left: 0, right: 0, top: 0, paddingTop: safeTop(8), paddingLeft: 12, paddingRight: 12, display: "flex", alignItems: "center", gap: 8, background: "linear-gradient(rgba(0,0,0,.28), transparent)", paddingBottom: 16 } },
        roundBtn(IC.back, () => switchMode("hub"), "back", "返回"),
        h("div", { style: { flex: 1 } }),
        talkLog.length ? h("button", { "data-wk": "cambtn", "data-part": "talklog", onClick: () => setTalkView(true), style: { height: 38, padding: "0 14px", borderRadius: 19, border: "1px solid rgba(255,255,255,.22)", background: "rgba(28,22,30,.42)", color: "#fff", fontSize: FS(12.5), backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" } }, "说过的") : null,
        bg ? roundBtn(IC.flip, backToCam, "tocam", "回到镜头") : roundBtn(IC.flip, () => camRef.current && camRef.current.switch(), "flip", "翻转")),
      // 选中一张贴纸时：一条磨砂小条，换样式、删掉
      // 一起逛那句话：挂在TA头顶，点一下收掉；拍的时候一起画进去
      stickers.filter(st => st.say || talkBusy === st.id).map(st => { const R = stageRef.current && stageRef.current.getBoundingClientRect(), Wp = (R && R.width) || 390, Hp = (R && R.height) || 844;
        return h("div", { key: "say" + st.id, "data-wk": "camsay", onClick: () => talkBusy !== st.id && patch(st.id, { say: "" }),
          style: { position: "absolute", left: Math.max(4, Math.min(96, st.x * 100)) + "%", bottom: (1 - st.y + talkLift(st, Wp, Hp)) * 100 + "%", transform: "translateX(-50%)", marginBottom: 10, maxWidth: "56%", width: "max-content", whiteSpace: "pre-wrap", maxHeight: "40vh", overflowY: "auto",
            background: "rgba(255,255,255,.96)", color: "#2b2230", borderRadius: 14, padding: "7px 11px", fontSize: FS(13), lineHeight: 1.45, boxShadow: "0 6px 14px -6px rgba(0,0,0,.45)", pointerEvents: "auto", filter: fcss || "none" } },
          talkBusy === st.id ? "……" : st.say,
          h("span", { style: { position: "absolute", left: "50%", bottom: -6, marginLeft: -6, width: 0, height: 0, borderLeft: "6px solid transparent", borderRight: "6px solid transparent", borderTop: "7px solid rgba(255,255,255,.96)" } })); }),
      selSt && !sheetOn ? h("div", { "data-wk": "camtool", style: { position: "absolute", left: 0, right: 0, bottom: "calc(118px + " + COMPOSER_PAD_BOTTOM + ")", display: "flex", justifyContent: "center", padding: "0 12px" } },
        h("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center", padding: 6, borderRadius: 22, background: "rgba(20,16,22,.5)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" } },
          selSt.style === "cut" ? h(React.Fragment, null, btn("左右翻", () => patch(selSt.id, { flip: !selSt.flip }), !!selSt.flip, "flip"),
              btn(cutBusy === "regreen" ? "在洗…" : "去绿边", async () => { if (cutBusy || typeof idbImgGet !== "function") return; setCutBusy("regreen");
                try { const b0 = await idbImgGet(selSt.k); if (!b0) throw new Error("原图找不到了"); const png = await regreen(b0); const k = await cutSave(selSt.pid, png, "photo"); cutDrop(selSt.pid, selSt.k); setCutRev(n => n + 1); patch(selSt.id, { k }); }
                catch (e) { props.toast && props.toast("没洗成：" + String(e && e.message || e).slice(0, 60)); } finally { setCutBusy(""); } }, false, "regreen"),
              btn("半身", () => patch(selSt.id, { crop: selSt.crop && selSt.crop < 1 ? 1 : 0.55 }), !!(selSt.crop && selSt.crop < 1), "halfcrop"),
              selSt.crop && selSt.crop < 1 ? h("label", { "data-wk": "camcrop", style: { display: "flex", alignItems: "center", gap: 6, color: "#fff", fontSize: FS(11.5), padding: "0 6px", width: "100%" } }, "露多少",
                h("input", { type: "range", min: 25, max: 95, step: 1, value: Math.round(selSt.crop * 100), onChange: e => patch(selSt.id, { crop: (+e.target.value) / 100 }), style: { flex: 1, accentColor: "#ff8fa8" } })) : null)
            : STYLES.map(([k, zh]) => h(React.Fragment, { key: k }, btn(zh, () => patch(selSt.id, { style: k }), selSt.style === k, "style"))),
          (selSt.style === "round" || selSt.style === "card" || (selSt.style === "cut" && selSt.crop && selSt.crop < 1)) ? btn(panMode ? "调好了" : "调画面", () => setPanMode(v => !v), panMode, "pan") : null,
          selSt.pid && selSt.pid !== "me" && props.onLook ? btn(talkBusy === selSt.id ? "在想…" : selSt.say ? "换一句" : "TA说一句", () => talk(selSt), !!selSt.say, "talk") : null,
          btn("删掉", () => { setStickers(l => l.filter(s => s.id !== selSt.id)); setSel(null); }, false, "del"))) : null,
      // 底下：磨砂底板（面板开着时整块托起来），快门那一排
      h("div", { "data-wk": "camsheet", "data-on": sheetOn ? "1" : "0", style: { position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: COMPOSER_PAD_BOTTOM,
          background: sheetOn ? "rgba(18,14,20,.66)" : "linear-gradient(transparent, rgba(0,0,0,.55))", backdropFilter: sheetOn ? "blur(18px)" : "none", WebkitBackdropFilter: sheetOn ? "blur(18px)" : "none",
          borderRadius: sheetOn ? "24px 24px 0 0" : 0, borderTop: sheetOn ? "1px solid rgba(255,255,255,.1)" : "none" } },
        sheetOn ? h("div", { style: { width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,.28)", margin: "8px auto 2px" } }) : null,
        panel === "people" ? h("div", { "data-wk": "campicktab", style: { display: "flex", margin: "8px 16px 4px", padding: 3, borderRadius: 14, background: "rgba(255,255,255,.08)" } },
          [["avatar", "头像贴纸"], ["cut", "抠图人"]].map(([k, zh]) => h("button", { key: k, "data-wk": "cambtn", "data-part": "ptab", "data-on": pTab === k ? "1" : "0", onClick: () => setPTab(k),
            style: { flex: 1, height: 32, borderRadius: 11, border: "none", background: pTab === k ? "#fff" : "transparent", color: pTab === k ? "#2b2230" : "rgba(255,255,255,.75)", fontSize: FS(12.5), fontWeight: pTab === k ? 600 : 500 } }, zh))) : null,
        panel === "people" && pTab === "avatar" ? h("div", { "data-wk": "campick", style: { display: "flex", gap: 14, overflowX: "auto", padding: "10px 16px 4px" } },
          (() => { const f = npcFold(people, p => stickers.some(s => s.pid === p.id), npcOpen); return f.list.map(p => { const on = stickers.some(s => s.pid === p.id); return h("button", { key: p.id, "data-wk": "campickone", "data-on": on ? "1" : "0", onClick: () => togglePerson(p), style: { flexShrink: 0, border: "none", background: "transparent", color: "#fff", textAlign: "center", width: 58, padding: 0 } },
            avatarRing(p, on, 46),
            h("div", { style: { fontSize: FS(11), marginTop: 5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", opacity: on ? 1 : .75 } }, p.name)); }).concat([npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { size: 46, color: "#fff" })]); })()) : null,
        panel === "people" && pTab === "cut" ? h("div", { "data-wk": "camcut", style: { padding: "8px 16px 0" } },
          label("给谁抠"),
          h("div", { "data-wk": "camcutwho", style: { display: "flex", gap: 12, overflowX: "auto", paddingBottom: 8 } },
            (() => { const f = npcFold(people, p => cutFor === p.id, npcOpen); return f.list.map(p => h("button", { key: p.id, "data-wk": "camcutone", "data-on": cutFor === p.id ? "1" : "0", onClick: () => setCutFor(p.id),
              style: { flexShrink: 0, border: "none", background: "transparent", color: "#fff", textAlign: "center", width: 50, padding: 0, opacity: cutFor === p.id ? 1 : .7 } },
              avatarRing(p, cutFor === p.id, 36),
              h("div", { style: { fontSize: FS(10.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name))).concat([npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { size: 36, color: "#fff", width: 50 })]); })()),
          cuts.length ? label("抠好的 · 点一下放进画面") : null,
          h("div", { "data-wk": "camcutlist", style: { display: "flex", gap: 10, overflowX: "auto", padding: "2px 2px 10px" } },
            cuts.map(x => h("div", { key: x.k, "data-wk": "camcutthumb", style: { position: "relative", flexShrink: 0, width: 66, height: 88, borderRadius: 14,
                background: "repeating-conic-gradient(rgba(255,255,255,.1) 0 25%, rgba(255,255,255,.04) 0 50%) 0 0/12px 12px", border: "1px solid rgba(255,255,255,.14)" } },
              h("button", { onClick: () => addCut(cutFor, x.k), style: { width: "100%", height: "100%", border: "none", background: "transparent", padding: 5 } },
                cutUrls[x.k] ? h("img", { src: cutUrls[x.k], style: { width: "100%", height: "100%", objectFit: "contain" } }) : null),
              h("button", { "data-wk": "camcutdel", "aria-label": "不要这张", onClick: () => { cutDrop(cutFor, x.k); setCutRev(n => n + 1); },
                style: { position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, border: "1.5px solid rgba(20,16,22,.9)", background: "#fff", color: "#2b2230", fontSize: FS(12), lineHeight: "18px", padding: 0 } }, "×")))),
          h("div", { "data-wk": "camcutstyle", style: { display: "flex", gap: 6, marginBottom: 6 } }, [["real", "真人"], ["chibi", "Q版"]].map(([k, zh]) => h(React.Fragment, { key: k }, btn(zh, () => { setCutStyle(k); try { saveJSON("x_camCutStyle", k); } catch (e) {} }, cutStyle === k, "cutstyle")))),
          cutStyle === "chibi" ? null : h("div", { style: { display: "flex", gap: 6, marginBottom: 2 } }, [["full", "全身"], ["half", "半身"], ["bust", "到胸"]].map(([k, zh]) => h(React.Fragment, { key: k }, btn(zh, () => setCutFrame(k), cutFrame === k, "cutframe")))),
          outfitFor(cutFor, cutPose, true),
          h("div", { style: { display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 8, marginTop: 10 } },
            h("textarea", { "data-wk": "camcutpose", value: cutPose, onChange: e => setCutPose(e.target.value), placeholder: "姿势（选填，写一两个字也行）", rows: cutPose.split("\n").length > 1 ? 4 : 1,
              style: { flex: 1, minWidth: 0, minHeight: 38, borderRadius: 19, border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.08)", color: "#fff", padding: "9px 14px", fontSize: FS(13), lineHeight: 1.5, outline: "none", resize: "none", boxSizing: "border-box" } }),
            props.onWriteShot ? h("button", { "data-wk": "cambtn", "data-part": "cutwrite", onClick: () => writeShot(true), disabled: !!writing,
              style: { flexShrink: 0, height: 38, padding: "0 12px", borderRadius: 19, border: "1px solid #ff8fb8", background: "transparent", color: "#ffb3cf", fontSize: FS(12.5), opacity: writing ? .6 : 1 } }, writing === "cut" ? "在写…" : "写一版") : null),
          h("div", { style: { display: "flex", gap: 8, alignItems: "center" } },
            h("button", { "data-wk": "cambtn", "data-part": "cutgen", onClick: genCut, style: { flex: 1, height: 38, padding: "0 14px", borderRadius: 19, border: "none", background: GRAD, color: "#fff", fontSize: FS(12.5), fontWeight: 600, opacity: cutBusy ? .6 : 1 } }, cutBusy === "gen" ? "在画…" : "现生一张"),
            h("button", { "data-wk": "cambtn", "data-part": "cutphoto", onClick: () => !cutBusy && cutFileRef.current && cutFileRef.current.click(), style: { flex: 1, height: 38, padding: "0 14px", borderRadius: 19, border: "1px solid rgba(255,255,255,.3)", background: "rgba(255,255,255,.1)", color: "#fff", fontSize: FS(12.5), opacity: cutBusy ? .6 : 1 } }, cutBusy === "seg" ? "在抠…" : "从照片抠")),
          h("div", { style: { fontSize: FS(10.5), color: "rgba(255,255,255,.5)", padding: "8px 2px 0", lineHeight: 1.6 } },
            cutBusy === "seg" ? "第一次抠要先下载抠图工具（三十兆左右），稍等" : "现生：锁脸照上面选的全身／半身和衣服画一张再去底（用图像API）；从照片抠：手机上就地抠，不花额度")) : null,
        panel === "filter" ? h("div", { "data-wk": "camfilter", style: { display: "flex", gap: 8, overflowX: "auto", padding: "12px 16px 4px" } },
          FILTERS.map(f => h(React.Fragment, { key: f.id }, btn(f.zh, () => setFilter(f.id), filter === f.id, "filter")))) : null,
        panel === "filter" ? h("div", { "data-wk": "camadjust", style: { padding: "6px 18px 2px" } },
          ADJ.map(([k, zh]) => h("label", { key: k, style: { display: "flex", alignItems: "center", gap: 10, height: 30, color: "#fff", fontSize: FS(11.5) } },
            h("span", { style: { width: 30, flexShrink: 0, opacity: .8 } }, zh),
            h("input", { type: "range", min: k === "fade" ? 0 : -100, max: 100, step: 1, value: adj[k], "data-part": "adj-" + k, onChange: e => { const v = +e.target.value; setAdj(a => Object.assign({}, a, { [k]: v })); }, style: { flex: 1, accentColor: "#ff8fa8" } }),
            h("span", { style: { width: 28, textAlign: "right", opacity: .6, fontVariantNumeric: "tabular-nums" } }, adj[k] > 0 ? "+" + adj[k] : String(adj[k])))),
          h("div", { style: { display: "flex", justifyContent: "flex-start", paddingTop: 2 } }, btn("复原", () => setAdj(ADJ0), false, "adjreset"))) : null,
        h("div", { style: { display: "flex", alignItems: "flex-end", justifyContent: "space-around", padding: "12px 10px 12px" } },
          ctl("相册", IC.album, () => fileRef.current && fileRef.current.click(), !!bg, "album"),
          ctl("加人", IC.people, () => setPanel(panel === "people" ? "" : "people"), panel === "people", "people"),
          h("button", { "data-wk": "camshutter", onClick: capture, disabled: busy, "aria-label": "拍照", style: { width: 74, height: 74, borderRadius: 37, border: "none", padding: 0, background: "rgba(255,255,255,.28)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 6, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" } },
            h("span", { style: { width: 60, height: 60, borderRadius: 30, background: busy ? "rgba(255,255,255,.6)" : "#fff", boxShadow: "0 0 0 3px rgba(0,0,0,.08) inset", transition: "transform .1s", transform: busy ? "scale(.9)" : "none" } })),
          ctl("滤镜", IC.filter, () => setPanel(panel === "filter" ? "" : "filter"), panel === "filter" || fcss !== "", "filtertab"),
          ctl("清空", IC.clear, () => { setStickers([]); setSel(null); }, false, "clear", !stickers.length))),
      h("input", { ref: fileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: pickBg }),
      h("input", { ref: cutFileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: pickCut }));
  }
  window.CameraApp = CameraApp;
  // 配角收起来（群友 2026-12-10「拍照的时候可以折叠 npc，太长了每次都要滑动」）：相机里每一处挑人都走这一份。
  //   收着时只露正式角色和已经挑上的配角，最后一格「配角」点开；open 由各处自己记
  function npcFold(list, isOn, open) {
    const all = (list || []).filter(Boolean), hid = all.filter(p => p.npc && !isOn(p));
    return { list: open ? all : all.filter(p => !p.npc || isOn(p)), hidden: hid.length, any: all.some(p => p.npc) };
  }
  function npcFoldBtn(f, open, onTog, o) {
    if (!f.any || (!open && !f.hidden)) return null;
    const size = (o && o.size) || 48, color = (o && o.color) || "inherit";
    return h("button", { key: "__npcfold", "data-wk": "camnpcfold", "data-on": open ? "1" : "0", onClick: onTog,
      style: { flexShrink: 0, border: "none", background: "transparent", color: color, textAlign: "center", padding: 0, width: (o && o.width) || undefined } },
      h("div", { style: { width: size + 6, height: size + 6, margin: "0 auto", borderRadius: "50%", border: "1px dashed currentColor", display: "flex", alignItems: "center", justifyContent: "center", fontSize: FS(11), opacity: .8 } }, open ? "收起" : "+" + f.hidden),
      h("div", { style: { fontSize: FS(11), marginTop: 4, whiteSpace: "nowrap", opacity: .75 } }, open ? "收起配角" : "配角"));
  }
  window.CameraKit = { FILTERS, pixelFilter, drawSticker, keyGreen, regreen, segmentPerson, npcFold, npcFoldBtn };
})();
