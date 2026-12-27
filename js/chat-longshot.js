// 聊天长图（她 2026-10-23「做吧宝宝」）：多选几条消息，拼成一张长图存下来。
//   网页整页截图截不了 app（外面那层固定一屏高，消息在里面那个框里滚），所以自己画。
//   画在 canvas 上，不去拍真实的 DOM：美化 CSS、外链字体图片都不会把它弄坏；画不出来的图就写成一行字。
(function (g) {
  "use strict";
  const W = 750, PAD = 32, AV = 64, GAP = 18, BUB_MAX = 470, FS = 28, LH = 42, ZFS = 23, ZLH = 34, SCALE = 1;
  const C = { bg: "#f4f0ea", head: "#3b332a", fog: "#9a8a76", me: "#3b332a", meText: "#fffaf3", ta: "#ffffff", taText: "#2e261e", sys: "#a4968a" };
  const FONT = "-apple-system, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";

  const loadImg = src => new Promise(res => {
    if (!src) return res(null);
    const im = new Image();
    if (!/^(data:|blob:)/.test(src)) im.crossOrigin = "anonymous";
    const t = setTimeout(() => res(null), 6000);
    im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); res(null); };
    im.src = src;
  });
  const resolve = v => (typeof g.resolveImg === "function" ? g.resolveImg(v) : v) || "";
  // 外链图要是不许跨域，画上去整张就存不了：先试一下能不能读，读不了就当没有
  // 表情、相册图存的是 iv_ 引用：屏幕上没刚显示过的话内存里没有，要去本机图库现取（跟 EmoteBubble 同一条路，群里 2026-12-08 长图里表情只剩「[表情]」）
  async function srcOf(src) {
    let u = resolve(src);
    if (!u && typeof src === "string" && src.indexOf("iv_") === 0 && typeof g.imgVaultFetchBlob === "function") {
      try { const b = await g.imgVaultFetchBlob(src); if (b) u = URL.createObjectURL(b); } catch (e) {}
    }
    return u;
  }
  async function safeImg(src) {
    const u = await srcOf(src);
    let im = await loadImg(u);
    // 外链图不许跨域读：再试一次整张拿下来，拿得到就能画
    if ((!im || !canRead(im)) && /^https?:/i.test(u || "")) { im = null; try { const r = await fetch(u, { mode: "cors" }); if (r.ok) im = await loadImg(URL.createObjectURL(await r.blob())); } catch (e) {} }
    return im && canRead(im) ? im : null;
  }
  function canRead(im) {
    try { const c = document.createElement("canvas"); c.width = c.height = 2; const x = c.getContext("2d"); x.drawImage(im, 0, 0, 2, 2); x.getImageData(0, 0, 1, 1); return true; } catch (e) { return false; }
  }
  function wrap(ctx, text, max) {
    if (typeof canvasWrap === "function") return canvasWrap(ctx, text, max);   // 按词折行那一份（engine.js）
    const out = [];
    String(text || "").split("\n").forEach(par => {
      let line = "";
      for (const ch of par) { if (ctx.measureText(line + ch).width > max && line) { out.push(line); line = ch; } else line += ch; }
      out.push(line);
    });
    return out;
  }
  // 一条消息画成什么：text＝气泡，sys＝居中灰字，img＝图
  const LABEL = { voice: "语音", transfer: "转账", redpacket: "红包", takeout: "外卖", callinvite: "通话", recorded: "录音", ficshare: "分享", makershare: "分享", chatforward: "聊天记录", xhsshare: "分享", shuashare: "分享", shikeshare: "时刻", tarottable: "塔罗", datememory: "约会", zyask: "照影", zyshare: "照影" };
  function shape(m) {
    if (!m || m.recalled) return m && m.recalled ? { t: "sys", text: (m.role === "user" ? "你" : "对方") + "撤回了一条消息" } : null;
    const k = m.kind || "";
    if (k === "system" || k === "narration" || k === "pat" || k === "ooc") return { t: "sys", text: String(m.content || "").replace(/\s+/g, " ").slice(0, 120) };
    const src = m.imageRef || m.url || m.img || (m.imgKey ? m.imgKey : "");
    if ((k === "emote" || k === "photo" || k === "selfie" || k === "image") && src) return { t: "img", src, alt: k === "emote" ? "[表情]" + (m.keyword ? " " + String(m.keyword).slice(0, 20) : "") : "[照片]" + (m.desc ? " " + String(m.desc).slice(0, 40) : ""), small: k === "emote" };
    let raw0 = String(m.content || m.desc || "").trim();
    // 语音存成一整串 {"voice":"…","emo":"…"} 的（她 2026-12-14 存图）：跟屏幕上的语音条一样只取里面那句话
    if (k === "voice" && typeof g.unwrapVoiceJson === "function") { const u = g.unwrapVoiceJson(raw0); if (u && typeof u === "object" && typeof u.voice === "string") raw0 = u.voice.trim(); }
    // 存长图跟屏幕上同一份字（群里 2026-12-08：日语那几条没带译文，语音那条 (chuckle)、<#0.4#> 原样印在图上）：
    //   声音标签、停顿记号走 showClean 擦掉；译文用随消息来的那份，没有就用点开翻过的那份缓存
    let text = typeof g.showClean === "function" ? String(g.showClean(raw0, m.role === "user") || "").trim() : raw0;
    if (LABEL[k]) text = "[" + LABEL[k] + "] " + text;
    let zh = "";
    try {
      const cg = x => (typeof g.transCacheGet === "function" && x && (g.transCacheGet(x) || {}).zh) || "";
      zh = String(m.zh || cg(raw0) || cg(text) || "").trim();
      if (zh && typeof g.stripPauseMarks === "function") zh = g.stripPauseMarks(zh);
      if (zh && typeof g.showClean === "function") zh = String(g.showClean(zh, m.role === "user") || "").trim();
      if (zh && typeof g.toSimplified === "function") zh = g.toSimplified(zh);
      if (zh === text) zh = "";
    } catch (e) { zh = ""; }
    return text ? { t: "text", text, zh } : null;
  }

  async function render(opt) {
    const msgs = (opt.msgs || []).map(m => ({ m, s: shape(m) })).filter(x => x.s);
    if (!msgs.length) throw new Error("选的消息里没有能画的");
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d");
    ctx.font = FS + "px " + FONT;
    const avTa = await safeImg(opt.ta && opt.ta.avatar), avMe = await safeImg(opt.me && opt.me.avatar);
    const extra = {};
    if (opt.avatarSrcOf) for (const x of msgs) { const id = x.m.senderId; if (x.m.role !== "user" && id && !(id in extra)) extra[id] = await safeImg(opt.avatarSrcOf(id)); }
    const pickAv = m => m.role === "user" ? avMe : (m.senderId && m.senderId in extra ? extra[m.senderId] : avTa);
    // 先量高度
    const rows = [];
    for (const x of msgs) {
      const s = x.s, me = x.m.role === "user";
      if (s.t === "sys") { ctx.font = "22px " + FONT; const ls = wrap(ctx, s.text, W - PAD * 4); rows.push({ s, me, ls, h: ls.length * 32 + 12 }); continue; }
      const name = !me && opt.group ? String(x.m.senderName || "") : "";
      if (s.t === "img") {
        const im = await safeImg(s.src);
        if (im) { const mw = s.small ? 200 : 380, sc = Math.min(1, mw / im.width, (s.small ? 200 : 520) / im.height); rows.push({ s, me, im, w: im.width * sc, h: im.height * sc + (name ? 30 : 0), name }); continue; }
        s.t = "text"; s.text = s.alt;
      }
      ctx.font = FS + "px " + FONT;
      const ls = wrap(ctx, s.text, BUB_MAX - 44);
      let w = Math.min(BUB_MAX, Math.max(...ls.map(l => ctx.measureText(l).width)) + 44);
      // 译文排在原文底下、隔一道细线，字小一号
      let zs = [];
      if (s.zh) { ctx.font = ZFS + "px " + FONT; zs = wrap(ctx, s.zh, BUB_MAX - 44); w = Math.min(BUB_MAX, Math.max(w, Math.max(...zs.map(l => ctx.measureText(l).width)) + 44)); }
      rows.push({ s, me, ls, zs, w, h: ls.length * LH + 26 + (zs.length ? 17 + zs.length * ZLH : 0) + (name ? 30 : 0), name });
    }
    const HEAD = 120, FOOT = 70;
    const H = HEAD + rows.reduce((a, r) => a + Math.max(r.s.t === "sys" ? 0 : AV, r.h) + GAP, 0) + FOOT;
    if (H > 30000) throw new Error("太长了，少选几条");
    cv.width = W * SCALE; cv.height = H * SCALE; ctx.scale(SCALE, SCALE);
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "top";
    ctx.fillStyle = C.head; ctx.font = "600 32px " + FONT; ctx.textAlign = "center";
    ctx.fillText(String(opt.title || "").slice(0, 20), W / 2, 40);
    if (opt.sub) { ctx.fillStyle = C.fog; ctx.font = "20px " + FONT; ctx.fillText(opt.sub, W / 2, 82); }
    ctx.textAlign = "left";
    let y = HEAD;
    const round = (x, yy, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r); ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath(); };
    for (const r of rows) {
      if (r.s.t === "sys") {
        ctx.fillStyle = C.sys; ctx.font = "22px " + FONT; ctx.textAlign = "center";
        r.ls.forEach((l, i) => ctx.fillText(l, W / 2, y + 6 + i * 32)); ctx.textAlign = "left";
        y += r.h + GAP; continue;
      }
      const ax = r.me ? W - PAD - AV : PAD;
      const av = pickAv(r.me ? { role: "user" } : msgs[rows.indexOf(r)].m);
      ctx.save(); ctx.beginPath(); ctx.arc(ax + AV / 2, y + AV / 2, AV / 2, 0, Math.PI * 2); ctx.clip();
      if (av) { const s = Math.max(AV / av.width, AV / av.height); ctx.drawImage(av, ax + (AV - av.width * s) / 2, y + (AV - av.height * s) / 2, av.width * s, av.height * s); }
      else { ctx.fillStyle = r.me ? C.me : "#d9cdbd"; ctx.fillRect(ax, y, AV, AV); }
      ctx.restore();
      let by = y;
      if (r.name) { ctx.fillStyle = C.fog; ctx.font = "20px " + FONT; ctx.fillText(r.name.slice(0, 16), PAD + AV + 16, y); by += 30; }
      const bx = r.me ? W - PAD - AV - 16 - r.w : PAD + AV + 16;
      if (r.s.t === "img") {
        ctx.save(); round(bx, by, r.w, r.h - (r.name ? 30 : 0), 14); ctx.clip(); ctx.drawImage(r.im, bx, by, r.w, r.h - (r.name ? 30 : 0)); ctx.restore();
      } else {
        ctx.fillStyle = r.me ? C.me : C.ta; round(bx, by, r.w, r.h - (r.name ? 30 : 0), 22); ctx.fill();
        ctx.fillStyle = r.me ? C.meText : C.taText; ctx.font = FS + "px " + FONT;
        r.ls.forEach((l, i) => ctx.fillText(l, bx + 22, by + 13 + i * LH + (LH - FS) / 2));
        if (r.zs && r.zs.length) {
          const zy = by + 13 + r.ls.length * LH + 8;
          ctx.fillStyle = r.me ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.1)"; ctx.fillRect(bx + 22, zy, r.w - 44, 1);
          ctx.fillStyle = r.me ? "rgba(255,255,255,.78)" : C.fog; ctx.font = ZFS + "px " + FONT;
          r.zs.forEach((l, i) => ctx.fillText(l, bx + 22, zy + 9 + i * ZLH + (ZLH - ZFS) / 2));
        }
      }
      y += Math.max(AV, r.h) + GAP;
    }
    ctx.fillStyle = C.fog; ctx.font = "18px " + FONT; ctx.textAlign = "center";
    ctx.fillText("—— " + (opt.foot || "") + " ——", W / 2, H - 48);
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没画出来")), "image/png"));
  }

  // 画好了先问一声再存（她 2026-11-30「为啥不能存图」）：画图要一两秒，画完再叫分享面板，
  //   iPhone 已经不认那是她刚点的那一下，面板不出、什么都没存。排好以后让她再点一下「存」，那一下直接开分享面板。
  //   聊天长图、书页长图（往期线下、同人文、小剧场）都走这一处
  async function shareFiles(files) {
    if (files.length > 1 && typeof navigator !== "undefined" && navigator.share && (!navigator.canShare || navigator.canShare({ files }))) {
      try { await navigator.share({ files }); return "share"; } catch (e) { if (e && e.name === "AbortError") return "cancel"; }
    }
    let via = "none";
    for (let i = 0; i < files.length; i++) via = typeof g.saveFile === "function" ? await g.saveFile(files[i], i ? { noShare: true } : undefined) : "none";
    return via;
  }
  function askThenShare(files) {
    const n = files.length;
    return new Promise(res => {
      const go = () => shareFiles(files).then(via => res({ via, n }), () => res({ via: "none", n }));
      const ok = typeof g.requestAppConfirm === "function" && g.requestAppConfirm("长图排好了", (n > 1 ? "一共 " + n + " 张。" : "") + "点「存」打开分享面板，在里面选「存储图像」。", go, "存", () => res({ via: "cancel", n }), { danger: false });
      if (!ok) go();
    });
  }
  async function save(opt) {
    const b = await render(opt);
    const r = await askThenShare([new File([b], "chat-" + Date.now() + ".png", { type: "image/png" })]);
    return r.via;
  }

  // ── 线下往期的「书页」（她 2026-11-30「就往期吧 然后纸多搞点然后也可以自定义背景」）──
  //   屏幕上那一页（components.js OfflineBookView）和这儿存出来的长图用同一张纸单：颜色、纹样、墨色只写在这里
  const PAPERS = [
    { id: "white", zh: "素白", bg: "#fbfaf7", ink: "#2b2723", sub: "#8f877d" },
    { id: "cream", zh: "米黄", bg: "#f5ecd7", ink: "#3a3024", sub: "#94846b" },
    { id: "sheep", zh: "羊皮纸", bg: "#efe0bd", ink: "#3d2f1c", sub: "#8e7a57", pat: "fiber" },
    { id: "kraft", zh: "牛皮纸", bg: "#d8c19c", ink: "#33271a", sub: "#76634a", pat: "fiber" },
    { id: "rice", zh: "宣纸", bg: "#f3efe3", ink: "#2f2b25", sub: "#8c8577", pat: "fiber" },
    { id: "old", zh: "旧书页", bg: "#eadcc0", ink: "#3a2e20", sub: "#8a7558", pat: "vignette" },
    { id: "lined", zh: "横线本", bg: "#fdfcf7", ink: "#2b2a2f", sub: "#8d8b94", pat: "lines", line: "#d6e0ee" },
    { id: "grid", zh: "方格本", bg: "#fbfbf8", ink: "#2c2c2c", sub: "#8b8b8b", pat: "grid", line: "#e3e6ea" },
    { id: "dots", zh: "点点纸", bg: "#fcfaf6", ink: "#2d2a26", sub: "#8e877e", pat: "dots", line: "#d9d2c6" },
    { id: "green", zh: "护眼绿", bg: "#d7e8d0", ink: "#263325", sub: "#6b7d68" },
    { id: "blue", zh: "雾蓝", bg: "#e2eaf3", ink: "#25303d", sub: "#6f7d8d" },
    { id: "pink", zh: "樱粉", bg: "#f8e7e8", ink: "#3b2a2c", sub: "#9a7f82" },
    { id: "lilac", zh: "淡紫", bg: "#ece6f5", ink: "#2f2a3b", sub: "#857d96" },
    { id: "night", zh: "夜间", bg: "#1f2023", ink: "#cfcbc3", sub: "#7f7b74" },
    { id: "navy", zh: "墨蓝夜", bg: "#1b2433", ink: "#c9d3e1", sub: "#76839a" },
    { id: "ink", zh: "炭黑", bg: "#2b2926", ink: "#d8d1c4", sub: "#8a8276", pat: "fiber" }
  ];
  const FONTS = [
    { id: "song", zh: "宋体", css: "'Songti SC','Noto Serif SC','STSong',serif" },
    { id: "hei", zh: "黑体", css: "-apple-system,'PingFang SC','Hiragino Sans GB','Microsoft YaHei',sans-serif" },
    { id: "kai", zh: "楷体", css: "'Kaiti SC','STKaiti','KaiTi','Songti SC','Noto Serif SC',serif" }
  ];
  const paperOf = id => PAPERS.find(x => x.id === id) || PAPERS[1];
  const fontOf = id => FONTS.find(x => x.id === id) || FONTS[0];
  // 自定义背景：墨色跟着「浅底／深底」走，上面再罩一层同色的纱，字才看得清
  const customPaper = dark => dark ? { id: "custom", bg: "#1f1f22", ink: "#ece8e0", sub: "#a39d93", veil: "rgba(20,20,22,.55)" }
    : { id: "custom", bg: "#faf8f3", ink: "#2a2622", sub: "#7d756b", veil: "rgba(252,250,246,.62)" };
  // 屏幕上那一页的底：纹样用 CSS 渐变画，跟 drawPaper 画的是同一种
  function paperCss(p, lh) {
    const L = lh || "32px", L1 = "calc(" + L + " - 1px)", st = { backgroundColor: p.bg, color: p.ink };
    if (p.pat === "lines") st.backgroundImage = "repeating-linear-gradient(to bottom, transparent 0, transparent " + L1 + ", " + p.line + " " + L1 + ", " + p.line + " " + L + ")";
    else if (p.pat === "grid") { st.backgroundImage = "linear-gradient(" + p.line + " 1px, transparent 1px), linear-gradient(90deg, " + p.line + " 1px, transparent 1px)"; st.backgroundSize = "22px 22px"; }
    else if (p.pat === "dots") { st.backgroundImage = "radial-gradient(" + p.line + " 1.2px, transparent 1.4px)"; st.backgroundSize = "18px 18px"; }
    else if (p.pat === "fiber") st.backgroundImage = "radial-gradient(ellipse at 20% 30%, rgba(255,255,255,.18), transparent 60%), radial-gradient(ellipse at 80% 70%, rgba(0,0,0,.06), transparent 55%), repeating-linear-gradient(37deg, rgba(0,0,0,.025) 0 2px, transparent 2px 7px)";
    else if (p.pat === "vignette") st.backgroundImage = "radial-gradient(ellipse at center, transparent 55%, rgba(90,60,20,.18) 100%)";
    return st;
  }
  function drawPaper(ctx, p, W, H, lh, bgImg) {
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H);
    if (bgImg) {
      // 自定义背景：按宽铺满、竖着一张接一张往下排，再罩纱
      const sc = W / bgImg.width, th = bgImg.height * sc;
      for (let y = 0; y < H; y += th) ctx.drawImage(bgImg, 0, y, W, th);
      if (p.veil) { ctx.fillStyle = p.veil; ctx.fillRect(0, 0, W, H); }
      return;
    }
    ctx.save();
    if (p.pat === "lines") { ctx.fillStyle = p.line; for (let y = lh - 2; y < H; y += lh) ctx.fillRect(0, y, W, 2); }
    else if (p.pat === "grid") { ctx.fillStyle = p.line; for (let x = 0; x < W; x += 44) ctx.fillRect(x, 0, 2, H); for (let y = 0; y < H; y += 44) ctx.fillRect(0, y, W, 2); }
    else if (p.pat === "dots") { ctx.fillStyle = p.line; for (let y = 18; y < H; y += 36) for (let x = 18; x < W; x += 36) { ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill(); } }
    else if (p.pat === "fiber") {
      let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
      ctx.globalAlpha = .05; ctx.strokeStyle = "#000"; ctx.lineWidth = 1;
      for (let i = 0; i < H / 6; i++) { const x = rnd() * W, y = rnd() * H, a = rnd() * Math.PI, l = 6 + rnd() * 22; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke(); }
    } else if (p.pat === "vignette") {
      ctx.fillStyle = "rgba(90,60,20,.14)"; ctx.fillRect(0, 0, 26, H); ctx.fillRect(W - 26, 0, 26, H);
    }
    ctx.restore();
  }
  // 一场线下 → 一段段（旁白、TA、她）。OOC 不进书；照片写一行「（照片：…）」
  function bookParas(msgs, nameOf) {
    const out = [];
    (msgs || []).forEach(m => {
      if (!m || m.recalled || m.kind === "ooc") return;
      const me = m.role === "user";
      if (m.kind === "selfie" || m.kind === "photo") { const d = String(m.desc || "").trim(); out.push({ me, photo: true, text: "（照片" + (d ? "：" + d : "") + "）" }); return; }
      const raw = typeof g.showClean === "function" ? g.showClean(String(m.content || ""), me) : String(m.content || "");   // 停顿记号、声音标签这类不上纸（屏幕上那一份再走 transShow 带译文）
      String(raw).split(/\n+/).map(x => x.trim()).filter(Boolean).forEach((x, i) => out.push({ me, text: x, who: i === 0 && nameOf ? nameOf(m) : "" }));
    });
    return out;
  }
  // 不是聊天消息的长文（同人文一章章、别处的整篇）：{ head } 是居中的小标题，{ text, me } 是正文
  function textParas(blocks) {
    const out = [];
    (blocks || []).forEach(b => {
      if (!b) return;
      if (b.head) { out.push({ head: true, text: String(b.head).trim() }); return; }
      const raw = typeof g.showClean === "function" ? g.showClean(String(b.text || ""), !!b.me) : String(b.text || "");
      raw.split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(x => out.push({ me: !!b.me, text: x }));
    });
    return out;
  }
  // 存成长图：一张画不下就分几张（手机上一张 canvas 太高会画不出来），一起交给分享面板
  async function renderBook(opt) {
    const W = 750, PADX = 64, top = 150, MAXH = 15000;
    const p = opt.paper, f = opt.font, fs = Math.round((opt.fs || 17) * 1.75), lh = Math.round(fs * (opt.lh || 1.9));
    try { if (document.fonts && document.fonts.load) await document.fonts.load(fs + "px " + f.css, "汉字"); } catch (e) {}
    const bgImg = opt.bgSrc ? await safeImg(opt.bgSrc) : null;
    const cv0 = document.createElement("canvas"), cx = cv0.getContext("2d");
    cx.font = fs + "px " + f.css;
    const lines = [];   // { text, me, gap }
    (opt.paras || []).forEach(pa => {
      if (pa.head) { cx.font = "600 " + Math.round(fs * 1.1) + "px " + f.css; lines.push({ gap: true }); wrap(cx, pa.text, W - PADX * 2).forEach(l => lines.push({ text: l, head: true })); cx.font = fs + "px " + f.css; lines.push({ gap: true }); return; }
      wrap(cx, "　　" + pa.text, W - PADX * 2).forEach((l, i) => lines.push({ text: l, me: pa.me, photo: pa.photo }));
      lines.push({ gap: true });
    });
    if (!lines.length) throw new Error("这一场没有内容");
    const gapH = Math.round(lh * .45);
    // 按 MAXH 切页
    const pages = []; let cur = [], h = top;
    lines.forEach(l => { const lh2 = l.gap ? gapH : lh; if (h + lh2 > MAXH - 90 && cur.length) { pages.push(cur); cur = []; h = 80; } cur.push(l); h += lh2; });
    if (cur.length) pages.push(cur);
    const blobs = [];
    for (let pi = 0; pi < pages.length; pi++) {
      const pg = pages[pi], head = pi === 0 ? top : 80;
      const H = head + pg.reduce((a, l) => a + (l.gap ? gapH : lh), 0) + 90;
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      drawPaper(ctx, p, W, H, lh, bgImg);
      ctx.textBaseline = "top";
      if (pi === 0) {
        ctx.fillStyle = p.ink; ctx.textAlign = "center"; ctx.font = "600 34px " + f.css; ctx.fillText(String(opt.title || "").slice(0, 22), W / 2, 50);
        if (opt.sub) { ctx.fillStyle = p.sub; ctx.font = "20px " + f.css; ctx.fillText(String(opt.sub).slice(0, 40), W / 2, 98); }
        ctx.textAlign = "left";
      }
      let y = head;
      pg.forEach(l => {
        if (l.gap) { y += gapH; return; }
        if (l.head) { ctx.fillStyle = p.ink; ctx.font = "600 " + Math.round(fs * 1.1) + "px " + f.css; ctx.textAlign = "center"; ctx.fillText(l.text, W / 2, y + (lh - fs) / 2); ctx.textAlign = "left"; y += lh; return; }
        ctx.fillStyle = l.me || l.photo ? p.sub : p.ink; ctx.font = fs + "px " + f.css;
        ctx.fillText(l.text, PADX, y + (lh - fs) / 2); y += lh;
      });
      ctx.fillStyle = p.sub; ctx.font = "18px " + f.css; ctx.textAlign = "center";
      ctx.fillText(pages.length > 1 ? "—— " + (pi + 1) + " / " + pages.length + " ——" : "—— " + (opt.foot || "") + " ——", W / 2, H - 56);
      blobs.push(await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没画出来")), "image/png")));
    }
    return blobs;
  }
  async function saveBook(opt) {
    const blobs = await renderBook(opt), ts = Date.now();
    const files = blobs.map((b, i) => new File([b], "book-" + ts + (blobs.length > 1 ? "-" + (i + 1) : "") + ".png", { type: "image/png" }));
    return askThenShare(files);
  }
  // 存完给她的那一句：几处共用
  const toastOf = r => r.via === "cancel" ? "取消了，没存" : r.via === "share" ? "存好了" : r.via === "none" ? "这台设备存不了图" : r.n > 1 ? "存了 " + r.n + " 张" : "长图存下来了";
  g.OfflineBook = { PAPERS, FONTS, paperOf, fontOf, customPaper, paperCss, drawPaper, bookParas, textParas, renderBook, saveBook, toastOf };
  g.ChatLongShot = { render, save, shape };
})(typeof window !== "undefined" ? window : globalThis);
