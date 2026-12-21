// 限时动态（她 2026-11-14：「聊天里搞个限时动态……头像有红框点进去看，24 小时结束后收进过往记录」「想做特别一点，用情侣空间做壁纸那一套」）
//   每一条就是一张竖版卡：用拼壁纸那支 Collage.draw 画（背景、字、贴纸、照片），画好存成一张图进图库（img_ 键）。
//   ⚠️不另写一份排版：TA 摆的版面、她在拼壁纸编辑器里摆的版面，都交给同一个 draw。
//   存档 x_stories：[{ id, by:"me"|角色id, ts, imgKey, text, desc, seen:{谁:几点}, replies:[] }]，24 小时内算「挂着」，过了收进过往。
(function () {
  const KEY = "x_stories", DAY = 86400000, CAP = 400;
  const all = () => { const a = typeof loadJSON === "function" ? loadJSON(KEY, []) : []; return Array.isArray(a) ? a.filter(x => x && x.id && x.by) : []; };
  // 通知各处重画放到下一拍：sweep 可能在别的组件渲染途中被调到，当场派事件会在渲染里 setState
  const save = list => { saveJSON(KEY, list.slice(-CAP)); setTimeout(() => { try { window.dispatchEvent(new Event("lisa-stories")); } catch (e) {} }, 0); };
  const live = (s, now) => (now || Date.now()) - Number(s.ts || 0) < DAY;
  // 同框（第三版）：她和 TA 一起发的那条（co＝TA），两边的头像框里都有
  const owns = (s, by) => String(s.by) === String(by) || (s.co && String(s.co) === String(by));
  // 秒删（第三版）：TA 发的时候定好过几分钟删（deleteAt）。到点前她看过的，留一条灰的「已删除」（ghost），没看过的整条消失
  function sweep() {
    const now = Date.now(), list = all(); let changed = false;
    const next = list.filter(s => {
      if (!s.deleteAt || s.ghost || now < s.deleteAt) return true;
      changed = true;
      if ((s.seen || {}).me && s.seen.me < s.deleteAt) return true;
      if (s.imgKey && typeof idbImgDel === "function") idbImgDel(s.imgKey).catch(() => {});
      return false;
    }).map(s => s.deleteAt && !s.ghost && now >= s.deleteAt ? Object.assign({}, s, { ghost: true }) : s);
    if (changed) save(next);
  }
  const activeOf = by => { sweep(); return all().filter(s => owns(s, by) && live(s)).sort((a, b) => a.ts - b.ts); };
  const pastOf = by => all().filter(s => owns(s, by) && !live(s) && !s.ghost).sort((a, b) => b.ts - a.ts);
  const unseenBy = (by, viewer) => activeOf(by).some(s => !(s.seen || {})[viewer]);
  const patch = (id, fn) => save(all().map(s => s.id === id ? fn(s) : s));
  const markSeen = (id, viewer) => { const s = all().find(x => x.id === id); if (!s || (s.seen || {})[viewer]) return; patch(id, x => Object.assign({}, x, { seen: Object.assign({}, x.seen || {}, { [viewer]: Date.now() }) })); };
  const remove = id => { const s = all().find(x => x.id === id); save(all().filter(x => x.id !== id)); if (s && s.imgKey && typeof idbImgDel === "function") idbImgDel(s.imgKey).catch(() => {}); };

  // 模型交回来的版面（按 0~1 的比例写位置）→ 拼壁纸那支 draw 认的版面（1080×2340）
  const W = 1080, H = 2340;
  const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
  const hex = v => /^#[0-9a-f]{3,8}$/i.test(String(v || "")) ? String(v) : "";
  // 夜色底上压一个深色字就看不见了：太暗的换成米白
  const dark = c => { const m = /^#([0-9a-f]{3}|[0-9a-f]{6})/i.exec(c || ""); if (!m) return true; let x = m[1]; if (x.length === 3) x = x.split("").map(ch => ch + ch).join("");
    const r = parseInt(x.slice(0, 2), 16), g = parseInt(x.slice(2, 4), 16), b = parseInt(x.slice(4, 6), 16); return (r * 299 + g * 587 + b * 114) / 1000 < 110; };
  // 以 x 为中心、宽 w 的一行字，挪到整行都在卡里（左右各留 EDGE）；比卡还宽就放正中，交给 maxW 缩字号
  const EDGE = 60, fitX = (x, w) => w >= W - EDGE * 2 ? W / 2 : Math.max(EDGE + w / 2, Math.min(W - EDGE - w / 2, x));
  function layoutFrom(d, hasPhoto) {
    const C = window.Collage || {}, bgs = C.BGS || {}, fonts = ["hand", "brush", "serif", "sans"];
    const bg = bgs[d && d.bg] ? d.bg : "cream", font = fonts.indexOf(d && d.font) >= 0 ? d.font : "brush";
    const free = [];
    if (hasPhoto) free.push({ type: "photo", p: 0, x: W / 2, y: num(d && d.photoY, 0.15, 0.85, 0.42) * H, w: 860, h: 1080, frame: "scrap", s: 1, r: num(d && d.photoR, -8, 8, -2) });
    ((d && d.texts) || []).slice(0, 6).forEach(tx => {
      // 卡上只印原文（「原文 | 中文」的中文放到看的时候底下那条译文里）；字再长也缩到卡里，不出边（她 2026-11-14「太长了截断了，没有翻译」）
      const raw0 = String((tx && (tx.t || tx.text)) || "").trim(), sp = typeof splitBilingual === "function" ? splitBilingual(raw0) : null;
      // 长度按宽度算（群友 2026-12-21：英文一句被截在「…and st」）：中文 40 个字的宽度，英文字母只算半个，一句英文能放到 80 来个字母
      const t0 = String(sp && sp.zh ? sp.text : raw0).trim(); if (!t0) return;
      const cw = c => /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/.test(c) ? 1 : 0.55;
      let t = "", acc = 0; for (const c of Array.from(t0)) { acc += cw(c); if (acc > 40) break; t += c; }
      if (t.length < t0.length) t = t.replace(/\s+\S*$/, "") || t;   // 截也截在词与词之间
      // 光给 maxW 不够（她 2026-11-15「为啥没修好」）：字以 x 为中心画，x 靠边时两侧剩的地方很窄，原来又把 maxW 保底成 240，照样冲出卡边；
      //   而且只靠缩字号，一长句会缩成一排小米粒。现在：一行放不下就按字数折成几行往下排；每一行再把 x 往中间挪到整行放得下为止
      const size = num(tx.size, 36, 180, 80), y0 = num(tx.y, 0.2, 0.93, 0.5) * H, per = Math.max(4, Math.floor((W - EDGE * 2) / (size * 1.02)));
      // 折行按宽度、按词（英文一个词不劈开：原来按「每行几个字」硬切，per/son、s/ide 就是这么来的）；中文照旧一个字一个字排
      const units = x => Array.from(x).reduce((n, c) => n + cw(c), 0);
      const toks = t.match(/[A-Za-z0-9'’\-.,!?;:]+\s*|\s+|[\s\S]/g) || [], lines = [];
      let cur = "";
      toks.forEach(tk => { if (cur && units((cur + tk).trimEnd()) > per) { lines.push(cur.trimEnd()); cur = tk.replace(/^\s+/, ""); } else cur += tk; });
      if (cur.trim()) lines.push(cur.trimEnd());
      lines.forEach((ln, k) => {
        const fx = fitX(num(tx.x, 0.08, 0.92, 0.5) * W, units(ln) * size * 1.02);
        free.push({ type: "text", text: ln, maxW: 2 * Math.min(fx, W - fx) - EDGE, x: fx, y: Math.min(H * 0.95, y0 + (k - (lines.length - 1) / 2) * size * 1.25), size,
          color: (bg === "night" && dark(hex(tx.color))) ? "#f3eee8" : (hex(tx.color) || (bg === "night" ? "#f3eee8" : "#2b2b2b")), font: fonts.indexOf(tx.font) >= 0 ? tx.font : font, r: num(tx.r, -20, 20, 0), s: 1 });
      });
    });
    // 信息小贴纸（位置／天气／心情／正在听）：纸条样式的一小块字，放在 TA 挑的位置
    const CHIP = { location: "📍", weather: "☁️", mood: "🙂", music: "🎵", time: "🕐" };
    ((d && d.chips) || []).slice(0, 3).forEach(c => { const t = String((c && c.text) || "").trim(); if (!t || !CHIP[c.type]) return;
      const ct = CHIP[c.type] + " " + t.slice(0, 20), cx = fitX(num(c.x, 0.15, 0.85, 0.3) * W, (Array.from(ct).length * 44 + 40));
      free.push({ type: "text", text: ct, maxW: 2 * Math.min(cx, W - cx) - EDGE, x: cx, y: num(c.y, 0.2, 0.93, 0.22) * H, size: 44, color: "#2b2b2b", font: "sans", tstyle: "strip", r: 0, s: 1 }); });
    const deco = ((d && d.stickers) || []).slice(0, 8).map(st => ({ ch: String((st && (st.ch || st.emoji)) || "").slice(0, 4), x: num(st && st.x, 0.05, 0.95, 0.5) * W, y: num(st && st.y, 0.2, 0.95, 0.5) * H,
      size: num(st && st.size, 50, 220, 110), r: num(st && st.r, -30, 30, 0) })).filter(x => x.ch);
    // 小贴纸、表情不压字（她 2026-11-15「表情会挡着字」）：字先占位，贴纸和表情各自上下挪到不碰字的地方
    const box = (x, y, w, hh) => ({ x0: x - w / 2, x1: x + w / 2, y0: y - hh / 2, y1: y + hh / 2 });
    const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    const taken = free.filter(f => f.type === "text" && f.tstyle !== "strip").map(f => box(f.x, f.y, Math.min(W, Array.from(f.text).length * f.size * 1.02), f.size * 1.3));
    if (hasPhoto) free.filter(f => f.type === "photo").forEach(f => taken.push(box(f.x, f.y, f.w * 0.6, f.h * 0.6)));
    const settle = (x, y, w, hh) => { const lo = H * 0.12, hi = H * 0.95;
      for (let k = 0; k <= 40; k++) { for (const sg of k ? [1, -1] : [1]) { const yy = y + sg * k * hh * 0.5; if (yy < lo || yy > hi) continue; const b = box(x, yy, w, hh); if (!taken.some(t0 => hit(b, t0))) { taken.push(b); return yy; } } }
      return y; };
    free.forEach(f => { if (f.tstyle === "strip") f.y = settle(f.x, f.y, Math.min(W, Array.from(f.text).length * f.size + 40), f.size * 1.5); });
    deco.forEach(d0 => { d0.y = settle(d0.x, d0.y, d0.size * 1.1, d0.size * 1.1); });
    return { tpl: "blank", bg, font, free, deco, words: [], picks: [] };
  }
  const blobToImg = b => new Promise(res => { const u = URL.createObjectURL(b), im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = u; });
  async function renderCard(layout, photoBlob, bgBlob) {
    if (!window.Collage || !window.Collage.draw) throw new Error("排版部件还没载入");
    const imgs = {}; if (photoBlob) { const im = await blobToImg(photoBlob); if (im) imgs[0] = im; }
    if (bgBlob) { const im = await blobToImg(bgBlob); if (im) imgs[layout.bg] = im; }
    const cv = document.createElement("canvas"); window.Collage.draw(cv, layout, imgs, "", {});
    return await new Promise(ok => cv.toBlob(b => ok(b), "image/jpeg", 0.88));
  }
  // 存一条。blob 有了就直接存（她在拼壁纸编辑器里存的），没有就照 layout 画
  async function add({ by, layout, photoBlob, blob, text, desc, manual, sticker, audience, raw, photoDesc, photoKind, deleteAt, co, night, repostOf, music, rawPhoto }) {
    const id = "st_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const img = blob || await renderCard(layout, photoBlob);
    if (!img || !img.size) throw new Error("卡没画出来");
    const imgKey = "img_" + id;
    await idbImgPut(imgKey, img);
    // 她自己在拼壁纸里拼的那张：里面用到的照片也单独留一份（她 2026-11-30「这种没有三个点单独存图」），跟 TA 画的那种一样能「存照片」「隐藏字」
    let photoKey = "";
    //   TA 发的时候当场就配好照片的那种（photoBlob）也一样留（群友 2026-11-30：「只能存他拼完的一整个」）——原来只有先发后补图（addPhoto）那种才留
    const keepRaw = (rawPhoto && rawPhoto.size) ? rawPhoto : (photoBlob && photoBlob.size) ? photoBlob : null;
    if (keepRaw) { photoKey = "img_" + id + "_raw"; try { await idbImgPut(photoKey, keepRaw); } catch (e) { photoKey = ""; } }
    const row = { id, by: String(by), ts: Date.now(), imgKey, text: String(text || "").slice(0, 200), desc: String(desc || "").slice(0, 400), seen: {}, replies: [], ...(manual ? { manual: true } : {}),
      ...(normSticker(sticker) ? { sticker: normSticker(sticker) } : {}),
      // 这张卡还能补一张图（她 2026-11-14）：留着排版原稿和「这张图会画什么」，点生图就照它画了重排
      ...(raw ? { raw } : {}), ...(deleteAt ? { deleteAt } : {}), ...(co ? { co: String(co) } : {}), ...(night ? { night: true } : {}), ...(repostOf ? { repostOf } : {}), ...(music && music.id ? { music } : {}), ...(photoKey ? { photoKey, photo: true } : {}), ...(photoDesc ? { photoDesc: String(photoDesc).slice(0, 200), photoKind: ["self", "view", "thing"].indexOf(photoKind) >= 0 ? photoKind : "self" } : {}), ...(photoBlob ? { photo: true } : {}), ...(Array.isArray(audience) && audience.length ? { audience: audience.map(String) } : {}) };
    save(all().concat([row]));
    return row;
  }
  // ── 第二版（她 2026-11-14「还没做完的继续做」）：互动贴纸、只给谁看、精选 ─────────────
  // 贴纸不画进图里，是叠在卡上的一层，点得动：ask 提问框（q）／poll 投票（q＋两个选项）／countdown 倒计时（q＋到哪天）
  function normSticker(st) {
    if (!st || typeof st !== "object") return null;
    const type = ["ask", "poll", "countdown"].indexOf(st.type) >= 0 ? st.type : "";
    const q = String(st.q || "").trim().slice(0, 40);
    if (!type || !q) return null;
    if (type === "poll") { const opts = (Array.isArray(st.opts) ? st.opts : []).map(x => String(x || "").trim().slice(0, 16)).filter(Boolean).slice(0, 2); if (opts.length < 2) return null; return { type, q, opts, votes: st.votes || {} }; }
    if (type === "countdown") { const at = Number(st.at) || (Date.now() + Math.max(1, Math.min(365, Number(st.days) || 1)) * DAY); return { type, q, at }; }
    return { type, q, answers: Array.isArray(st.answers) ? st.answers : [] };
  }
  // 她发的那条只给哪几个人看（audience 空＝谁都看得到）；角色发的都公开
  //   TA 发的也能挑（仅她可见 / 密友），她（"me"）一直看得到
  const visibleTo = (s, viewer) => String(viewer) === "me" || !(Array.isArray(s.audience) && s.audience.length) || s.audience.indexOf(String(viewer)) >= 0;
  const audLabel = s => !(Array.isArray(s.audience) && s.audience.length) ? "" : s.by === "me" ? "部分可见" : (s.audience.length === 1 && s.audience[0] === "me") ? "仅你可见" : "密友可见";
  const activeFor = (by, viewer) => activeOf(by).filter(s => visibleTo(s, viewer));
  const vote = (id, who, k) => patch(id, s => s.sticker && s.sticker.type === "poll" ? Object.assign({}, s, { sticker: Object.assign({}, s.sticker, { votes: Object.assign({}, s.sticker.votes || {}, { [who]: k }) }) }) : s);
  const answer = (id, who, text) => patch(id, s => s.sticker && s.sticker.type === "ask" ? Object.assign({}, s, { sticker: Object.assign({}, s.sticker, { answers: (s.sticker.answers || []).concat([{ who, text: String(text || "").slice(0, 200), ts: Date.now() }]).slice(-30) }) }) : s);
  // 别人（跟 TA 有关系的角色、配角）的反应：看过、投票、回答、私下回一句——排卡那一次调用顺便写的，一次落进去
  const applyCrowd = (id, list) => patch(id, s => {
    const n = Object.assign({}, s, { seen: Object.assign({}, s.seen || {}), replies: (s.replies || []).slice() }), st = n.sticker ? Object.assign({}, n.sticker) : null;
    (list || []).slice(0, 6).forEach((x, k) => {
      const who = String(x.who), at = Date.now() + k;
      n.seen[who] = at;
      if (st && st.type === "poll" && (x.vote === 0 || x.vote === 1)) st.votes = Object.assign({}, st.votes || {}, { [who]: x.vote });
      if (st && st.type === "ask" && String(x.answer || "").trim()) st.answers = (st.answers || []).concat([{ who, text: String(x.answer).trim().slice(0, 200), ts: at }]);
      if (String(x.reply || "").trim()) n.replies.push({ who, text: String(x.reply).trim().slice(0, 300), ts: at });
    });
    if (st) n.sticker = st;
    return n;
  });
  const daysLeft = at => Math.ceil((Number(at) - Date.now()) / DAY);
  const stickerLine = st => !st ? "" : st.type === "ask" ? "贴着一个提问框「" + st.q + "」" : st.type === "poll" ? "贴着一个投票「" + st.q + "」：" + st.opts.join(" / ") : "贴着倒计时「" + st.q + "」" + (daysLeft(st.at) > 0 ? "，还有 " + daysLeft(st.at) + " 天" : "，已经到了");
  // 精选：过期的挑几条收成一组，起个名，挂在朋友圈主页顶上
  const setHl = (id, name) => patch(id, s => Object.assign({}, s, { hl: String(name || "").trim().slice(0, 12) || undefined }));
  const hlOf = by => { const m = new Map(); all().filter(s => String(s.by) === String(by) && s.hl).sort((a, b) => a.ts - b.ts).forEach(s => { if (!m.has(s.hl)) m.set(s.hl, []); m.get(s.hl).push(s); }); return [...m.entries()]; };
  // 补一张图：照原稿加一格照片重画，换一把新的图库键（查看页认键变了才重读）
  // ⚠️补图是【贴】上去，不是重排（她 2026-11-14「生图能不能 overlay 到这个图上面而不是顶上去」）：
  //   原来那张卡一个字不动，照片像拍立得一样贴在卡上最空的那一段，带白边、歪一点、带点影子
  async function overlayPhoto(cardBlob, photoBlob, raw) {
    const base = await blobToImg(cardBlob), ph = await blobToImg(photoBlob);
    if (!base || !ph) throw new Error("图读不出来");
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const ctx = cv.getContext("2d");
    ctx.drawImage(base, 0, 0, W, H);
    // 找卡上最空的一段：字和贴纸占掉的高度挖掉，挑最长的那一截空白放照片
    const ys = []; ((raw && raw.texts) || []).forEach(t => ys.push(num(t.y, 0.13, 0.93, 0.5))); ((raw && raw.stickers) || []).forEach(t => ys.push(num(t.y, 0.12, 0.95, 0.5)));
    const cuts = [0.12].concat(ys.sort((a, b) => a - b)).concat([0.96]); let best = [0.3, 0.7];
    for (let k = 1; k < cuts.length; k++) if (cuts[k] - cuts[k - 1] > best[1] - best[0]) best = [cuts[k - 1], cuts[k]];
    const cy = (best[0] + best[1]) / 2 * H, room = Math.max(0.3, best[1] - best[0]) * H;
    const ph0 = Math.min(1100, room * 0.92), pw0 = Math.min(820, ph0 * ph.width / ph.height), phh = pw0 * ph.height / ph.width, pad = 26;
    ctx.save(); ctx.translate(W / 2, cy); ctx.rotate(-2.5 * Math.PI / 180);
    ctx.shadowColor = "rgba(0,0,0,.28)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; ctx.fillStyle = "#fff";
    ctx.fillRect(-pw0 / 2 - pad, -phh / 2 - pad, pw0 + pad * 2, phh + pad * 3.2);
    ctx.shadowColor = "transparent"; ctx.drawImage(ph, -pw0 / 2, -phh / 2, pw0, phh); ctx.restore();
    return await new Promise(ok => cv.toBlob(b => ok(b), "image/jpeg", 0.88));
  }
  async function addPhoto(id, photoBlob) {
    const s0 = all().find(x => x.id === id); if (!s0 || !photoBlob) throw new Error("这一条补不了图");
    // 竖版照片铺满整张卡当底，TA 排的字、贴纸照原位压在上面（字加一层阴影才看得清）；没有原稿的（她自己拼的那种）照旧像拍立得贴上去
    //   照片本身另存一份（photoKey）：查看时能把字藏起来只看照片、也能单独存这张（她 2026-11-14）
    let img;
    if (s0.raw) {
      const L = layoutFrom(s0.raw, false); L.bg = "img_collagebg_story";
      L.free = (L.free || []).map(f => f.type === "text" && !f.tstyle ? Object.assign({}, f, { tstyle: "shadow", color: "#ffffff" }) : f);
      img = await renderCard(L, null, photoBlob);
    } else {
      const card = s0.imgKey && typeof idbImgGet === "function" ? await idbImgGet(s0.imgKey) : null;
      img = card ? await overlayPhoto(card, photoBlob, s0.raw) : await renderCard(layoutFrom({}, true), photoBlob);
    }
    // 每画一次换一把钥匙：重画时同一把钥匙，查看页还认着旧图（「存照片」会存成上一张）
    const photoKey = "img_" + id + "_raw" + Date.now().toString(36);
    await idbImgPut(photoKey, photoBlob);
    const key = "img_" + id + "_p" + Date.now().toString(36);
    await idbImgPut(key, img);
    patch(id, x => Object.assign({}, x, { imgKey: key, photo: true, photoKey }));
    if (s0.imgKey && typeof idbImgDel === "function") idbImgDel(s0.imgKey).catch(() => {});
    if (s0.photoKey && s0.photoKey !== photoKey && typeof idbImgDel === "function") idbImgDel(s0.photoKey).catch(() => {});
  }
  // 去重：跟挂着的那几条说的是一回事，就不再发（她 2026-11-14「做一下去重」）
  const norm = t => String(t || "").replace(/[\s，。！？!?,.、~…「」“”"'·\-]/g, "");
  function similar(a, b) {
    const x = norm(a), y = norm(b); if (!x || !y) return false;
    if (x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
    const A = new Set(x), B = new Set(y); let n = 0; A.forEach(ch => { if (B.has(ch)) n++; });
    return n / Math.max(A.size, B.size) >= 0.7;
  }
  const dupOf = (by, text) => activeOf(by).some(s => similar(s.text, text) || similar(s.desc, text));
  // 快捷回应、存图（第三版）：都记在这一条上，TA 下次说话看得到
  const react = (id, who, emo) => patch(id, s => Object.assign({}, s, { reacts: Object.assign({}, s.reacts || {}, { [who]: emo }) }));
  const markSaved = (id, who) => patch(id, s => Object.assign({}, s, { saved: Object.assign({}, s.saved || {}, { [who]: Date.now() }) }));
  const addReply = (id, who, text) => patch(id, s => Object.assign({}, s, { replies: (s.replies || []).concat([{ who, text: String(text || "").slice(0, 300), ts: Date.now() }]).slice(-30) }));

  // ── 全屏看：顶上一排进度条，点左右翻，底下回一句 ──────────────────────
  function useBlobUrl(key) {
    const [u, setU] = React.useState("");
    React.useEffect(() => { let on = true, made = ""; if (key && typeof idbImgGet === "function") idbImgGet(key).then(b => { if (on && b) { made = URL.createObjectURL(b); setU(made); } }).catch(() => {}); return () => { on = false; if (made) URL.revokeObjectURL(made); }; }, [key]);
    return u;
  }
  const ago = ts => { const m = Math.max(0, Math.round((Date.now() - ts) / 60000)); return m < 60 ? (m || 1) + " 分钟前" : Math.round(m / 60) + " 小时前"; };
  const MI = { textAlign: "left", padding: "9px 14px", color: "#fff", whiteSpace: "nowrap" };   // 照片「··」里每一行
  function StoryViewer({ list, start, viewer, nameOf, avatarOf, onReply, onDelete, onClose, archive, fixed }) {
    const h = React.createElement;
    // 有没看过的就从第一条没看过的翻起，全看过了才从头（她 2026-11-15）；翻过往、点了某一格指定从哪条开始的照给的来
    const [i, setI] = React.useState(() => { const L = list || [];
      if (start || archive || fixed) return Math.max(0, Math.min(L.length - 1, start || 0));
      const k = L.findIndex(x => x && String(x.by) !== String(viewer) && !((all().find(y => y.id === x.id) || x).seen || {})[viewer]);
      return k >= 0 ? k : 0; });
    const [draft, setDraft] = React.useState(""), [seenOpen, setSeenOpen] = React.useState(false);
    const [ans, setAns] = React.useState(""), [hlName, setHlName] = React.useState(null), [, bump] = React.useState(0);
    // 自己往下翻（她 2026-11-14）：每条停 6 秒；按着屏幕中间、在打字、点开了看过的人／收精选时停住
    const DUR = 10000, holdT = React.useRef(0), holdLong = React.useRef(false);   // hook 都放在下面那个提前 return 之前
    const [photoOpen, setPhotoOpen] = React.useState(false), [bare, setBare] = React.useState(false), [pMenu, setPMenu] = React.useState(false);   // bare＝把字藏起来只看照片   // 「这张图会画什么」默认收着（她 2026-11-14「生图描述可以收起」）
    const [held, setHeld] = React.useState(false), [typing, setTyping] = React.useState(false), [el, setEl] = React.useState(0), [genBusy, setGenBusy] = React.useState(false);
    const paused = held || typing || !!draft || !!ans || seenOpen || hlName != null || genBusy || pMenu;
    React.useEffect(() => { setEl(0); }, [i]);
    React.useEffect(() => {
      if (paused || !(list || [])[i]) return;
      let last = Date.now();
      const iv = setInterval(() => { const now = Date.now(), d = now - last; last = now; setEl(e => { const n = e + d; if (n >= DUR) { clearInterval(iv); setTimeout(() => go(1), 0); return DUR; } return n; }); }, 100);
      return () => clearInterval(iv);
    }, [paused, i]);
    const s = (list || [])[i];
    const url = useBlobUrl(s && ((all().find(x => x.id === s.id) || s).imgKey));   // 补了图换了键，现读一次才跟得上
    const rawUrl = useBlobUrl(s && (all().find(x => x.id === s.id) || s).photoKey);
    // 存图（群友 2026-11-30「限时快拍里的图存不了」）：原来点了才去取图、再叫分享面板，iPhone 已经不认那是她点的那一下，面板不出；
    //   而且失败了也照样说「存好了」。现在图一出来就先把文件备好，点下去当场交给分享面板，存没存成照实说
    const fileOf = React.useRef({});
    React.useEffect(() => { [[url, "限时动态"], [rawUrl, "照片"]].forEach(([u, nm]) => { if (!u || fileOf.current[u]) return;
      fetch(u).then(r => r.blob()).then(b => { const ext = /png/.test(b.type) ? "png" : /webp/.test(b.type) ? "webp" : "jpg"; fileOf.current[u] = new File([b], nm + "." + ext, { type: b.type || "image/jpeg" }); }).catch(() => {}); }); }, [url, rawUrl]);
    const saveNow = async (u, nm, after) => {
      try {
        let f = fileOf.current[u];
        if (!f) { const b = await (await fetch(u)).blob(); f = new File([b], nm + ".jpg", { type: b.type || "image/jpeg" }); }
        const via = typeof saveFile === "function" ? await saveFile(f) : "none";
        if (via === "cancel") { window.__toast && window.__toast("取消了，没存"); return; }
        if (after) after();
        window.__toast && window.__toast(via === "share" ? "在分享面板里选「存储图像」就进相册了" : typeof savedWhere === "function" ? savedWhere(via) : "存好了");
      } catch (e) { window.__toast && window.__toast("没存成：" + ((e && e.message) || e)); }
    };
    React.useEffect(() => { if (s && viewer && String(s.by) !== String(viewer)) markSeen(s.id, viewer); }, [s && s.id]);
    // 有歌的那一条：一打开就放，翻走、关掉就停（她 2026-11-14「听能不能自动播放然后放顶上做横幅」）
    React.useEffect(() => {
      const m = s && (all().find(x => x.id === s.id) || s).music;
      if (!m || !window.__storyPlay) return;
      window.__storyPlay(m, true);
      return () => { if (window.__storyStop) window.__storyStop(); };
    }, [s && s.id]);
    if (!s) return null;
    const mine = String(s.by) === String(viewer);
    const cur = all().find(x => x.id === s.id) || s, st = cur.sticker;   // 投票、回答是刚写进去的，现读一次
    const card = { position: "absolute", left: "10%", right: "10%", top: "52%", transform: "translateY(-50%)", zIndex: 6, padding: "12px 14px", borderRadius: 16, background: "rgba(255,255,255,.92)", color: "#222", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", textAlign: "center", boxShadow: "0 6px 18px rgba(0,0,0,.25)" };
    const stickerUI = !st ? null : h("div", { "data-wk": "storysticker", "data-kind": st.type, style: card },
      h("div", { style: { fontWeight: 600, marginBottom: 8 } }, (typeof transShow === "function" ? transShow(st.q) : st.q)),
      st.type === "poll" ? h("div", { className: "flex", style: { gap: 8 } }, st.opts.map((o, k) => {
        const vs = Object.values(st.votes || {}), n = vs.filter(v => v === k).length, picked = (st.votes || {})[viewer] === k, voted = (st.votes || {})[viewer] != null || mine;
        return h("button", { key: k, disabled: mine || archive, onClick: () => { vote(s.id, viewer, k); bump(x => x + 1); },
          style: { flex: 1, padding: "8px 6px", borderRadius: 10, border: "1.5px solid " + (picked ? "#e85d75" : "#ccc"), background: picked ? "#fde8ec" : "#fff" } },
          o, voted ? h("div", { style: { fontSize: "calc(11px * var(--app-fs, 1))", color: "#888", marginTop: 2 } }, n + " 票" + (n ? "：" + Object.keys(st.votes).filter(w => st.votes[w] === k).map(nameOf).join("、") : "")) : null);
      })) : null,
      st.type === "countdown" ? h("div", { style: { fontSize: "calc(22px * var(--app-fs, 1))", fontWeight: 700 } }, daysLeft(st.at) > 0 ? "还有 " + daysLeft(st.at) + " 天" : "就是今天") : null,
      st.type === "ask" ? (mine || archive
        ? h("div", { style: { fontSize: "calc(12px * var(--app-fs, 1))", color: "#555", textAlign: "left", lineHeight: 1.6 } }, (st.answers || []).length ? st.answers.map((a, k) => h("div", { key: k }, nameOf(a.who) + "：" + a.text)) : "还没人回答")
        : h("div", { className: "flex", style: { gap: 6 } },
            h("input", { "data-wk": "storyask", value: ans, onChange: e => setAns(e.target.value), onFocus: () => setTyping(true), onBlur: () => setTyping(false), placeholder: "回答…", style: { flex: 1, minWidth: 0, minHeight: 36, padding: "0 10px", borderRadius: 9, border: "1px solid #ccc", fontSize: 16 } }),
            h("button", { onClick: () => { const tx = ans.trim(); if (!tx) return; answer(s.id, viewer, tx); onReply && onReply(s, tx, "ask"); setAns(""); onClose(); }, style: { padding: "0 10px", color: "#e85d75" } }, "回答"))) : null);
    const go = d => { const n = i + d; if (n < 0) return; if (n >= list.length) { onClose(); return; } setI(n); setSeenOpen(false); };
    const seen = Object.entries(s.seen || {}).sort((a, b) => b[1] - a[1]);
    const holdStart = () => { holdLong.current = false; clearTimeout(holdT.current); holdT.current = setTimeout(() => { holdLong.current = true; setHeld(true); }, 220); };
    const holdEnd = () => { clearTimeout(holdT.current); if (held) setHeld(false); setTimeout(() => { holdLong.current = false; }, 0); };
    const send = () => { const tx = draft.trim(); if (!tx) return; onReply && onReply(s, tx); setDraft(""); onClose(); };
    // 左右划（群里 2026-11-22 许愿「限时动态可以左右划」）：划一下跳到下一个人／上一个人的第一条，点左右照旧是一条一条
    const swipe = React.useRef(null);
    const jumpPerson = d => {
      const by = String(s.by);
      if (d > 0) { let n = i; while (n < list.length && String(list[n].by) === by) n++; if (n >= list.length) { onClose(); return; } setI(n); }
      else { let n = i; while (n > 0 && String(list[n - 1].by) === by) n--; if (n === 0) { setI(0); return; } const pb = String(list[n - 1].by); let m = n - 1; while (m > 0 && String(list[m - 1].by) === pb) m--; setI(m); }
      setSeenOpen(false);
    };
    const swOn = e => { const p = e.touches ? e.touches[0] : e; swipe.current = { x: p.clientX, y: p.clientY }; };
    const swOff = e => { const st0 = swipe.current; swipe.current = null; if (!st0) return; const p = e.changedTouches ? e.changedTouches[0] : e;
      const dx = p.clientX - st0.x, dy = p.clientY - st0.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { holdLong.current = true; setTimeout(() => { holdLong.current = false; }, 400); jumpPerson(dx < 0 ? 1 : -1); } };
    const bar = { position: "absolute", left: 0, right: 0, zIndex: 2 };
    return h("div", { "data-wk": "storyview", onTouchStart: swOn, onTouchEnd: swOff, style: { position: "fixed", inset: 0, zIndex: 120, background: "#000", display: "flex", flexDirection: "column" } },
      h("div", { style: Object.assign({}, bar, { top: 0, padding: "calc(env(safe-area-inset-top, 0px) + 8px) 12px 8px", background: "linear-gradient(rgba(0,0,0,.45),transparent)", transition: "opacity .18s", opacity: held ? 0 : 1, pointerEvents: held ? "none" : undefined }) },   // 按住只看图：顶上、底下都藏起来（她 2026-11-14「跟 ins 一样」）
        h("div", { className: "flex", style: { gap: 4 } }, list.map((x, k) => h("div", { key: x.id, style: { flex: 1, height: 2.5, borderRadius: 2, overflow: "hidden", background: "rgba(255,255,255,.35)" } },
          h("div", { style: { height: "100%", background: "#fff", width: k < i ? "100%" : k > i ? "0%" : Math.min(100, el / DUR * 100) + "%" } })))),
        h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8, color: "#fff", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } },
          (avatarOf || window.__storyAvatar) ? (avatarOf || window.__storyAvatar)(s.by) : null,
          h("span", { className: "truncate", style: { fontWeight: 600, minWidth: 0, flexShrink: 1, whiteSpace: "nowrap" } }, nameOf(s.by)),   // 备注再长也只占一行（她 2026-11-14）
          h("span", { style: { opacity: .7, fontSize: "calc(11.5px * var(--app-fs, 1))" } }, archive ? (typeof vDate === "function" ? (s.by === "me" ? new Date(vclockMainMap(s.ts)) : vDate(s.ts, s.by)) : new Date(s.ts)).toLocaleDateString() : ago(s.ts)),
          audLabel(cur) ? h("span", { "data-wk": "storyaudtag", style: { padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255,.6)", fontSize: "calc(10.5px * var(--app-fs, 1))" } }, audLabel(cur)) : null,
          h("span", { style: { flex: 1 } }),
          // 谁的都能删（她 2026-11-14「动态可以删除」）：先问一句，删了这张图一起清掉
          h("button", { "data-wk": "storydel", onClick: () => { const doIt = () => { (onDelete || (x => remove(x.id)))(s); onClose(); };
            if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这条限时动态？", mine ? "删了就没了，看过、回过的记录一起清掉。" : "只从你这儿删掉，TA 那边也就当没发过。", doIt, "删掉"); else doIt(); }, style: { color: "#fff", opacity: .8, padding: "4px 8px" } }, "删掉"),
          h("button", { "data-wk": "storyclose", "aria-label": "关掉", onClick: onClose, style: { color: "#fff", fontSize: 22, padding: "0 6px" } }, "×")),
        // 歌的横幅：名字底下一条，打开就在放；点一下从头再放
        cur.music && window.__storyPlay ? h("button", { "data-wk": "storymusic", onClick: () => window.__storyPlay(cur.music), className: "flex items-center", style: { gap: 6, marginTop: 6, maxWidth: "100%", padding: "4px 10px", borderRadius: 999, background: "rgba(0,0,0,.35)", color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } },
          h("span", null, "♪"), h("span", { className: "truncate" }, (cur.music.title || "这首歌") + (cur.music.artist ? " · " + cur.music.artist : ""))) : null),
      h("div", { style: { flex: 1, position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" } },
        url ? h("img", { src: bare && rawUrl ? rawUrl : url, alt: s.text || "", style: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" } }) : h("div", { style: { color: "#aaa", fontFamily: F_BODY } }, "载入中…"),
        // 左边三成点一下回上一条、右边点一下下一条；按住不放＝停在这一条（松手接着走）
        h("button", { "aria-label": "上一条", onClick: () => { if (!holdLong.current) go(-1); }, onPointerDown: () => holdStart(), onPointerUp: holdEnd, onPointerLeave: holdEnd, onPointerCancel: holdEnd, style: { position: "absolute", left: 0, top: 0, bottom: 0, width: "35%" } }),
        h("button", { "aria-label": "下一条", onClick: () => { if (!holdLong.current) go(1); }, onPointerDown: () => holdStart(), onPointerUp: holdEnd, onPointerLeave: holdEnd, onPointerCancel: holdEnd, style: { position: "absolute", right: 0, top: 0, bottom: 0, width: "65%" } }),
        stickerUI,
        // 印在图底上的一行（像短视频的描述），不另占一条
        // 「TA 把这条删了」那层蒙板不接手指（她 2026-12-08「点开被删掉的限时快拍没办法点屏幕跳过」）：它盖在左右两块翻页按钮上面，点下去全被它吃了
        cur.ghost ? h("div", { "data-wk": "storyghost", style: { pointerEvents: "none", position: "absolute", inset: 0, zIndex: 4, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,.55)", color: "#eee", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", textAlign: "center", padding: 30, lineHeight: 1.7 } },
          (mine ? "你" : nameOf(s.by)) + " 把这条删了", h("br"), h("span", { style: { fontSize: "calc(12px * var(--app-fs, 1))", opacity: .8 } }, "删之前你已经看到了")) : null),
      // 这张图会画什么（她 2026-11-14）：TA 排卡时写好的，没配图的卡点「生图」就照这句补一张（自拍、随手拍的风景、手边的东西都行）
      // 底下这一块（描述、快捷表情、回复）也是叠在图上的，不另占一截（她 2026-11-14）
      h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 5, padding: "40px 12px calc(env(safe-area-inset-bottom, 0px) + 10px)", transition: "opacity .18s", opacity: held ? 0 : 1, pointerEvents: held ? "none" : undefined, background: "linear-gradient(transparent, rgba(0,0,0,.55) 45%)", textShadow: "0 1px 3px rgba(0,0,0,.6)" } },
        // 卡上的外语：底下挂一条译文（模型带了中文就直接摆，没带的给「译」现翻）
        (() => { const tx = ((cur.raw && cur.raw.texts) || []).map(x => String((x && (x.t || x.text)) || "").trim()).filter(Boolean);
          const rows = tx.map((t, k) => { const sp = typeof splitBilingual === "function" ? splitBilingual(t) : null;
            if (sp && sp.zh) return h("div", { key: k }, sp.zh);
            return typeof translatableLang === "function" && translatableLang(t) && typeof TransText === "function" ? h("div", { key: k }, h(TransText, { text: t })) : null; }).filter(Boolean);
          return rows.length && !bare ? h("div", { "data-wk": "storytrans", style: { marginBottom: 8, padding: "6px 10px", borderRadius: 10, background: "rgba(0,0,0,.45)", color: "#eee", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.6 } }, rows) : null; })(),
        (cur.photoDesc && !cur.photo) || cur.photoKey ? h("div", { "data-wk": "storyphotoline", className: "flex items-center", style: { gap: 8, padding: "0 0 8px", textShadow: "0 1px 3px rgba(0,0,0,.7)", color: "#ddd", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.5 } },
        h("button", { "data-wk": "storyphototoggle", onClick: () => setPhotoOpen(v => !v), className: "flex-1 min-w-0 text-left", style: { color: "#ddd", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: photoOpen ? "normal" : "nowrap" } },
          "📷 " + ({ self: "自拍", view: "随手拍的", thing: "手边的东西", her: "拍的你", duo: "你俩的合照" }[cur.photoKind] || "照片") + (!cur.photoDesc ? "" : photoOpen ? "：" + cur.photoDesc + " ︿" : " · 这张图会画什么 ﹀")),   // 她自己拼的那种没有画面描述，只摆「照片」两个字
        // 画好了：藏字只看照片、单独存这张
        // 隐藏字、存照片、重画收进「··」（她 2026-11-15「能不能收进一个三个点里面」）：点开往上弹一小列
        cur.photoKey ? h("div", { "data-wk": "storyphotomore", style: { position: "relative", flexShrink: 0 } },
          h("button", { "data-wk": "storyphotomorebtn", "aria-label": "更多", onClick: () => setPMenu(v => !v), style: { width: 34, height: 26, borderRadius: 999, border: "1px solid rgba(255,255,255,.6)", display: "flex", alignItems: "center", justifyContent: "center", gap: 3 } },
            h("span", { style: { width: 4, height: 4, borderRadius: 999, background: "#fff" } }), h("span", { style: { width: 4, height: 4, borderRadius: 999, background: "#fff" } })),
          pMenu ? h("div", { "data-wk": "storyphotomenu", style: { position: "absolute", right: 0, bottom: "calc(100% + 6px)", minWidth: 112, padding: "4px 0", borderRadius: 10, background: "rgba(30,30,30,.92)", display: "flex", flexDirection: "column", zIndex: 5 } },
        cur.photoKey ? h("button", { "data-wk": "storybare", onClick: () => { setBare(v => !v); setPMenu(false); }, style: MI }, bare ? "显示字" : "隐藏字") : null,
          cur.photoKey && rawUrl ? h("button", { "data-wk": "storyphotosave", onClick: () => saveNow(rawUrl, "照片"),
            style: MI }, "存照片") : null,
          // 重画（她 2026-11-15）：照同一句描述再拍一张，卡照原稿重排；只给 TA 排过原稿的那种（没有原稿的再画会叠在旧图上）
          cur.photoKey && cur.raw && cur.photoDesc && window.__storyGenPhoto ? h("button", { "data-wk": "storyphotoredo", disabled: genBusy, onClick: async () => { setGenBusy(true); try { await window.__storyGenPhoto(cur); bump(x => x + 1); } finally { setGenBusy(false); } },
            style: Object.assign({}, MI, { opacity: genBusy ? .5 : 1 }) }, genBusy ? "画着…" : "重画") : null,) : null) : null,
        !cur.photoKey && !cur.photo && window.__storyGenPhoto ? h("button", { "data-wk": "storyphotogen", disabled: genBusy, onClick: async () => { setGenBusy(true); try { await window.__storyGenPhoto(cur); bump(x => x + 1); } finally { setGenBusy(false); } },
          style: { flexShrink: 0, padding: "4px 10px", borderRadius: 999, border: "1px solid rgba(255,255,255,.6)", color: "#fff", opacity: genBusy ? .5 : 1 } }, genBusy ? "画着…" : "生图") : null) : null,
        archive ? h("div", { "data-wk": "storyhl", className: "flex items-center", style: { gap: 8, color: "#fff", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } },
          hlName == null
            ? h("button", { onClick: () => setHlName(cur.hl || ""), style: { color: "#fff", opacity: .9 } }, cur.hl ? "在精选「" + cur.hl + "」里 · 改" : "收进精选")
            : [h("input", { key: "i", value: hlName, maxLength: 12, onChange: e => setHlName(e.target.value), placeholder: "精选叫什么（空着＝拿出来）", style: { flex: 1, minWidth: 0, minHeight: 36, padding: "0 10px", borderRadius: 9, border: "1px solid rgba(255,255,255,.5)", background: "transparent", color: "#fff", fontSize: 16 } }),
               h("button", { key: "b", onClick: () => { setHl(s.id, hlName); setHlName(null); bump(x => x + 1); }, style: { color: "#fff" } }, "好")])
        : mine ? h("div", null,
          h("button", { "data-wk": "storyseen", onClick: () => setSeenOpen(v => !v), style: { color: "#fff", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", opacity: .85 } }, seen.length ? "看过的 " + seen.length + " 人 ›" : "还没人看过"),
          seenOpen ? h("div", { style: { marginTop: 6, color: "#ddd", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.8 } },
            seen.map(([who, ts]) => h("div", { key: who }, nameOf(who) + " · " + ago(ts) + ((s.reacts || {})[who] ? " " + s.reacts[who] : ""))),
            (s.replies || []).map((r, k) => h("div", { key: "r" + k, style: { color: "#fff" } }, nameOf(r.who) + "：", typeof transShow === "function" ? transShow(r.text) : r.text))) : null)
        : (!archive && onReply ? h("div", null,
          (() => { const others = Object.keys(cur.seen || {}).filter(w => w !== String(viewer)); return others.length ? h("div", { "data-wk": "storyothers", style: { color: "#ccc", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", marginBottom: 6 } }, others.map(nameOf).join("、") + " 也看过") : null; })(),
          // 快捷回应（第三版）：点一下就像回了一个表情，进你们的聊天
          h("div", { "data-wk": "storyreacts", className: "flex", style: { gap: 10, marginBottom: 8 } },
            ["❤️", "😂", "😮", "😢", "🔥", "👏"].map(e => h("button", { key: e, onClick: () => { react(s.id, viewer, e); onReply && onReply(s, e, "react"); onClose(); }, style: { fontSize: 24, opacity: ((cur.reacts || {})[viewer] && cur.reacts[viewer] !== e) ? .45 : 1 } }, e)),
            h("span", { style: { flex: 1 } }),
            url ? h("button", { "data-wk": "storysave", onClick: () => saveNow(url, "限时动态", () => markSaved(s.id, viewer)),
              style: { color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", opacity: .85 } }, "存图") : null),
          h("div", { className: "flex items-center", style: { gap: 8 } },
            h("input", { "data-wk": "storyreply", value: draft, onChange: e => setDraft(e.target.value), onKeyDown: e => { if (e.key === "Enter") send(); }, onFocus: () => setTyping(true), onBlur: () => setTyping(false), placeholder: "回复 " + nameOf(s.by) + "…",
              style: { flex: 1, minWidth: 0, minHeight: 40, padding: "0 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,.5)", background: "transparent", color: "#fff", fontFamily: F_BODY, fontSize: 16, outline: "none" } }),
            h("button", { onClick: send, style: { color: "#fff", fontFamily: F_BODY, padding: "0 6px" } }, "发送"))) : null)));
  }
  // 过往：三列小格，点开照样全屏看
  // 这个月回顾（她 2026-11-14）：这个月挂过的卡拼成一张大图存下来，不花调用
  async function recap(by, past) {
    const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const list = all().filter(x => String(x.by) === String(by) && x.ts >= m0 && !x.ghost).sort((a, b) => a.ts - b.ts).slice(0, 24);
    if (!list.length) { window.__toast && window.__toast("这个月还没有"); return; }
    const cols = list.length <= 4 ? 2 : 3, cw = 360, ch = 780, gap = 16, head = 140, rows = Math.ceil(list.length / cols);
    const cv = document.createElement("canvas"); cv.width = cols * cw + (cols + 1) * gap; cv.height = head + rows * (ch + gap) + gap;
    const g = cv.getContext("2d"); g.fillStyle = "#f4efe6"; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = "#2b2b2b"; g.font = "bold 56px serif"; g.textAlign = "center"; g.fillText((now.getMonth() + 1) + " 月 · " + list.length + " 条限时动态", cv.width / 2, 90);
    for (let i = 0; i < list.length; i++) {
      const b = typeof idbImgGet === "function" ? await idbImgGet(list[i].imgKey) : null; const im = b ? await blobToImg(b) : null; if (!im) continue;
      const x = gap + (i % cols) * (cw + gap), y = head + Math.floor(i / cols) * (ch + gap);
      const sc = Math.max(cw / im.width, ch / im.height); g.save(); g.beginPath(); g.rect(x, y, cw, ch); g.clip();
      g.drawImage(im, x + (cw - im.width * sc) / 2, y + (ch - im.height * sc) / 2, im.width * sc, im.height * sc); g.restore();
    }
    cv.toBlob(async b => { if (!b) return; if (typeof saveFile === "function") await saveFile(new File([b], (now.getMonth() + 1) + "月限时动态.jpg", { type: "image/jpeg" })); window.__toast && window.__toast("拼好了"); }, "image/jpeg", 0.9);
  }
  // 小格、精选圆放在组件外面（她 2026-11-15「限时动态一直在闪」）：写在里面每次重画都是一个新组件，图要重新取一遍，就一闪一闪
  const ArchCell = ({ s, k, past, onOpen, t }) => { const h = React.createElement, u = useBlobUrl(s.imgKey); return h("button", { onClick: () => onOpen(past, k), className: "active:opacity-70", style: { aspectRatio: "9 / 19.5", borderRadius: 8, overflow: "hidden", background: (t.bg2 || "#eee") + (u ? " center/cover no-repeat url(" + u + ")" : "") } }); };
  const HlDot = ({ name, list, onOpen, t }) => { const h = React.createElement, u = useBlobUrl(list[0].imgKey); return h("button", { onClick: () => onOpen(list, 0), className: "active:opacity-70", style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flexShrink: 0, width: 62 } },
      h("span", { style: { width: 56, height: 56, borderRadius: 999, border: "2px solid " + (t.line || "#ddd"), background: (t.bg2 || "#eee") + (u ? " center/cover no-repeat url(" + u + ")" : "") } }),
      h("span", { className: "truncate", style: { maxWidth: 62, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub } }, name)); };
  function StoryArchive({ by, title, onOpen }) {
    const h = React.createElement, t = typeof useTheme === "function" ? useTheme() : {};
    const [, tick] = React.useState(0);
    React.useEffect(() => { const f = () => tick(x => x + 1); window.addEventListener("lisa-stories", f); return () => window.removeEventListener("lisa-stories", f); }, []);
    const [open, setOpen] = React.useState(false);   // 平时收成一排小格横着滑，不把下面的朋友圈压到底（她 2026-11-21「越来越多很难翻」）；点「全部」才铺开三列
    const past = pastOf(by);
    if (!past.length) return null;
    return h("div", { "data-wk": "storyarchive", "data-open": open ? "1" : "0", style: { margin: "10px 0" } },
      h("div", { className: "flex items-center", style: { gap: 12, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, margin: "0 2px 6px" } }, h("span", { className: "flex-1" }, (title || "过往限时动态") + " · " + past.length),
        open ? h("button", { "data-wk": "storyrecap", onClick: () => recap(by, past), style: { color: t.sub } }, "拼这个月") : null,
        h("button", { "data-wk": "storyarchivetoggle", onClick: () => setOpen(v => !v), style: { color: t.sub } }, open ? "收起 ▴" : "全部 ▾")),
      open
        ? h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 } }, past.slice(0, 60).map((s, k) => h(ArchCell, { key: s.id, s, k, past, onOpen, t })))
        : h("div", { className: "flex", style: { gap: 6, overflowX: "auto", WebkitOverflowScrolling: "touch", paddingBottom: 2 } }, past.slice(0, 20).map((s, k) => h("div", { key: s.id, style: { flex: "0 0 64px" } }, h(ArchCell, { s, k, past, onOpen, t })))));
  }
  // 精选那一排：一组一个圆，点开照样全屏翻（朋友圈主页顶上）
  function StoryHighlights({ by, onOpen }) {
    const h = React.createElement, t = typeof useTheme === "function" ? useTheme() : {};
    const [, tick] = React.useState(0);
    React.useEffect(() => { const f = () => tick(x => x + 1); window.addEventListener("lisa-stories", f); return () => window.removeEventListener("lisa-stories", f); }, []);
    const groups = hlOf(by);
    if (!groups.length) return null;
    return h("div", { "data-wk": "storyhighlights", className: "flex", style: { gap: 10, overflowX: "auto", padding: "8px 0" } }, groups.map(([name, list]) => h(HlDot, { key: name, name, list, onOpen, t })));
  }
  window.Stories = { KEY, DAY, all, live, activeOf, activeFor, visibleTo, audLabel, pastOf, unseenBy, markSeen, remove, layoutFrom, renderCard, add, addReply, react, markSaved, sweep, applyCrowd, addPhoto, dupOf, similar, vote, answer, setHl, hlOf, normSticker, stickerLine, daysLeft, StoryViewer, StoryArchive, StoryHighlights };
})();
