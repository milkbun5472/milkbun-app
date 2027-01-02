// 邮票册（2026-10-26 方案）——界面。抽、存在 js/stamps-core.js；写卡、画卡面由 app.js 递进来（onWrite / onDraw）。
//   第一批：两种池（大混池＝日常卡、角色池＝IF 卡）、万圣夜限时池、抽卡动画、图鉴、卡面、剧情（只开 1 级那一节）。
//   升级、发给他、当真、时刻、生日池在第二、三批。
(function () {
  "use strict";
  const { useState, useEffect, useRef } = React;
  const C = () => window.StampsCore;
  const RC = { R: "#3d3a36", SR: "#3f6fb0", SSR: "#c8962e" };          // 邮戳颜色：黑、蓝、金
  const RZH = { R: "R", SR: "SR", SSR: "SSR" };
  const POOL_ZH = { mix: "大混池", char: "角色池", limited: "限时" };
  const uid = () => "st_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  const leftText = ms => { const d = Math.floor(ms / 86400000), hh = Math.floor(ms % 86400000 / 3600000); return d > 0 ? d + " 天 " + hh + " 小时" : hh + " 小时 " + Math.floor(ms % 3600000 / 60000) + " 分"; };

  // 一枚邮票的外形：齿孔边＋里面一块
  function Stamp({ t, card, face, onClick, back, size }) {
    const w = size || 96, hgt = Math.round(w * 1.32), col = RC[card ? card.rarity : "R"];
    const perf = "radial-gradient(circle at 4px 4px, transparent 3.2px, " + "#fbf6ea" + " 3.4px) -4px -4px / 8px 8px";
    return h("button", { "data-wk": "stampitem", "data-rarity": card ? card.rarity : "", "data-back": back ? "1" : "0", onClick, className: "active:opacity-80",
      style: { width: w, height: hgt, padding: 5, background: perf, filter: "drop-shadow(0 2px 3px rgba(0,0,0,.18))", flexShrink: 0, border: "none" } },
      h("div", { style: { width: "100%", height: "100%", position: "relative", overflow: "hidden", borderRadius: 2,
        background: back ? "repeating-linear-gradient(45deg," + col + "22," + col + "22 5px,transparent 5px,transparent 10px), #f3ead6" : (face ? "#222 center/cover no-repeat url(" + face + ")" : "#efe6d2"),
        border: "1px solid " + col + "66" } },
        back ? h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))", color: col } }, card && card.rarity !== "R" ? "★" : "")
          : h(React.Fragment, null,
            !face ? h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 6, textAlign: "center",
              fontFamily: F_DISPLAY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: "#6a5f4e", lineHeight: 1.4 } }, card && card.text ? card.text.name : card && card.writing && !(window.StampsCore && window.StampsCore.writeStale(card)) ? "还在写…" : card && card.held ? "还没写" : "没写好 · 点开重写") : null,
            h("span", { style: { position: "absolute", left: 4, top: 3, fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: col, borderRadius: 3, padding: "0 4px" } }, RZH[card.rarity]),
            face && card.text ? h("span", { style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 5px 4px", background: "linear-gradient(transparent, rgba(0,0,0,.6))", color: "#fff",
              fontFamily: F_DISPLAY, fontSize: "calc(10.5px * var(--app-fs, 1))", textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, card.text.name) : null)));
  }
  // cover：她在卡页里挑的册子封面（满级那面、番外插图都行），没挑就是第一面
  // SSR 卡面动起来（她 2026-10-30）：拿第一面当首帧，走「设置 → 视频 API」那一套（海螺、可灵、即梦、中转）。任务编号记着，离开页面回来接着查，不重复付费
  const STAMP_MOTION = "画面构图、人物长相和画风都保持原图不变，镜头几乎不动。人物保持原图里的朝向：背对着的就一直背对，侧脸就一直是侧脸，原图里看不见的脸不要转过来露出（她 2026-10-30：背影转过来那张脸不像）。几乎静止，像一张动态照片：只有光线和空气在轻轻变，人和头发几乎不动，不做表情、不做动作（她 2026-10-30：点名哪个部位它就使劲动哪个——眨眼眨得很用力、头发被吹得炸开）。最后回到开始的姿态，适合循环播放。";
  const vidRunning = {};
  const setCardP = (id, p) => { const st = C().load(); st.cards = st.cards.map(c => c.id === id ? Object.assign({}, c, p) : c); C().save(st); };
  // slot：动哪一面（main 第一面 / solo、duo 满级 / ex:番外id）；face：那一面的图（她 2026-10-30：「我选的满级卡面他给我生了初始」）。
  //   第一面的视频照旧记在 card.video，别的面记在 card.videos[slot]，各存各的
  // 册子里那一格放哪段：封面是哪一面就放那一面自己的视频，没有就不放
  const coverVideo = card => { if (!card) return null; const cv = card.cover;
    if (!cv || cv === card.face) return card.video || null;
    const f2 = Object.assign({}, card.faceAlt ? { [card.faceAltMode || "solo"]: card.faceAlt } : {}, card.faces || {});
    const slot = cv === f2.solo ? "solo" : cv === f2.duo ? "duo" : (() => { const ex = (card.extras || []).find(x => x.img === cv); return ex ? "ex:" + ex.id : ""; })();
    return (slot && (card.videos || {})[slot]) || null; };
  const vidJid = (card, slot) => "stamp|" + card.id + (slot && slot !== "main" ? "|" + slot : "");
  async function runStampVideo(card, toast, fresh, slot, face) {
    slot = slot || "main"; face = face || card.face;
    const V = window.VideoApi, jid = vidJid(card, slot); if (!V || vidRunning[card.id] || !face) return;
    if (!V.ready()) { toast("先去「设置 → 视频 API」配好，再来让卡面动起来"); return; }
    vidRunning[card.id] = true; setCardP(card.id, { videoBusy: true, videoErr: "", videoSlot: slot });
    try {
      if (fresh && V.job(jid) && (V.job(jid).draftRef || !V.job(jid).taskId)) V.patchMap(V.keys.JOBS, jid, null);
      if (!V.job(jid)) await V.create(jid, face, STAMP_MOTION + (slot === "main" && (card.text || {}).highlight ? "\n这一刻：" + String(card.text.highlight).slice(0, 120) : ""));
      const r = await V.poll(jid, new AbortController().signal, rr => setCardP(card.id, { videoStatus: String(rr.status || "") }));
      const cur = C().load().cards.find(c => c.id === card.id) || {}, old = slot === "main" ? cur.video : (cur.videos || {})[slot];
      setCardP(card.id, Object.assign(slot === "main" ? { video: r.draftRef } : { videos: Object.assign({}, cur.videos || {}, { [slot]: r.draftRef }) }, { videoBusy: false, videoStatus: "", videoErr: "", videoSlot: "" }));
      V.patchMap(V.keys.JOBS, jid, null);
      if (old && old !== r.draftRef) V.blob(old, null, true).catch(() => {});
      toast("卡面动起来了");
    } catch (e) { setCardP(card.id, { videoBusy: false, videoErr: String(e && e.message || e).slice(0, 120) }); }
    finally { delete vidRunning[card.id]; }
  }
  function useStampVideo(ref, on) {
    const [url, setUrl] = useState(null);
    useEffect(() => { if (!ref || !on || !window.VideoApi) { setUrl(null); return; } let alive = true, u = null;
      window.VideoApi.blob(ref).then(b => { if (alive && b) { u = URL.createObjectURL(b); setUrl(u); } }).catch(() => {}); return () => { alive = false; if (u) URL.revokeObjectURL(u); }; }, [ref, on]);
    return url;
  }
  // iPhone 只放【一开始就静音】的视频自己播：React 的 muted 是挂上以后才设的，iOS 当它有声、autoPlay 被拦，卡面就一动不动
  //   （她 2026-10-29：扣了钱、视频也存好了，「完全没动」）。跟番茄钟那段 LoopVideo 一样：挂上就补静音、自己叫一次 play()
  // 地址等静音设好以后再给（她 2026-11-28「点进去音乐就卡没了」）：原来 src 跟着元素一起上，静音是挂上以后才补的，
  //   中间那一下 iOS 把它当成有声视频，把正在放的歌掐了——有时候掐、有时候不掐，看谁先。现在先静音、再给地址、再叫它放
  const kickVid = (v, url) => { if (!v) return; v.muted = true; v.defaultMuted = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
    if (url && v.__vurl !== url) { v.__vurl = url; v.src = url; } else if (v.__kicked) return;
    v.__kicked = true;
    const go = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); }; if (v.readyState >= 2) go(); else v.addEventListener("loadeddata", go, { once: true }); };
  // 拿掉的时候把视频彻底放掉（她 2026-11-28「来回点开不同的卡几次也会闪退」）：iPhone 上 <video> 从页面上拿掉以后，解码器和缓冲不会马上还，
  //   来回点几次，册子那几格动卡每回都新开一份，攒着攒着页面就被系统杀掉。拿掉时先停、清掉地址、load() 一下，当场还回去
  function LoopVid({ url, extra }) {
    const r = useRef(null);
    useEffect(() => { const v = r.current; kickVid(v, url); return () => { if (!v) return; try { v.pause(); v.removeAttribute("src"); v.__vurl = null; v.__kicked = false; v.load(); } catch (e) {} }; }, [url]);
    return h("video", { ref: r, muted: true, loop: true, playsInline: true, "webkit-playsinline": "true", preload: "auto", style: Object.assign({ position: "absolute", objectFit: "cover", pointerEvents: "none" }, extra) });
  }
  const loopVid = (url, extra) => h(LoopVid, { key: url, url, extra });
  // 册子里那一格只要小图（群里 2026-10-28：邮票多了刷着刷着全部消失）：原图 1024×1536，一屏几十张全解码，手机网页内存顶不住就把图全丢了。
  //   这里每张只解一次原图、缩成 300 宽的小图存进 IDB（th_ 开头），以后都用小图；还没滑到附近的先不加载
  const THUMB_MEM = new Map();
  // 动图卡面（她 2026-11-06「邮票册能不能不点进去也能看到动图」）：缩成一张小动图，每一帧都缩，照样会动
  const makeGifThumb = async blob => {
    try {
      if (typeof GifCodec === "undefined") return null;
      const g = GifCodec.decode(new Uint8Array(await blob.arrayBuffer())); if (!g.frames.length) return null;
      const w = Math.min(300, g.width), hh = Math.round(g.height * w / g.width);
      const src = document.createElement("canvas"); src.width = g.width; src.height = g.height; const sg = src.getContext("2d");
      const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; const c2 = cv.getContext("2d");
      // 一帧一帧缩，每帧之间让一下（她 2026-11-28「点进去音乐就卡没了」）：一口气缩完十几帧，这段时间页面和声音都卡住
      const frames = [];
      for (const f of g.frames) { sg.putImageData(new ImageData(f.rgba, g.width, g.height), 0, 0); c2.clearRect(0, 0, w, hh); c2.drawImage(src, 0, 0, w, hh); frames.push({ rgba: c2.getImageData(0, 0, w, hh).data, delay: f.delay }); await new Promise(r => setTimeout(r, 0)); }
      return new Blob([GifCodec.encode({ width: w, height: hh, frames })], { type: "image/gif" });
    } catch (e) { return null; }
  };
  // 一次只缩一张（她 2026-11-28「翻着有时候会闪退」）：动图卡要把每一帧都解开，几张一起解，手机网页内存一下就顶穿了
  let THUMB_Q = Promise.resolve();
  const makeThumb = blob => { const job = THUMB_Q.then(() => makeThumb1(blob)); THUMB_Q = job.catch(() => null); return job; };
  const makeThumb1 = async blob => {
    if (blob && blob.type === "image/gif") return await makeGifThumb(blob);
    try { if (typeof createImageBitmap === "function") { const bm = await createImageBitmap(blob); const w = 300, hh = Math.round(bm.height * w / bm.width);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; cv.getContext("2d").drawImage(bm, 0, 0, w, hh); bm.close && bm.close();
      return await new Promise(r => cv.toBlob(r, "image/jpeg", .82)); } } catch (e) {}
    return null;
  };
  const THUMB_PENDING = new Map();
  async function stampThumbUrl(ref) {
    if (!ref) return null;
    if (THUMB_MEM.has(ref)) return THUMB_MEM.get(ref);
    if (THUMB_PENDING.has(ref)) return THUMB_PENDING.get(ref);
    const job = (async () => {
      const tk = "th2_" + ref; let b = null;
      try { b = typeof idbImgGet === "function" ? await idbImgGet(tk) : null; } catch (e) {}
      if (!b || !b.size) { let src = null;
        try { src = String(ref).indexOf("iv_") === 0 ? (typeof imgVaultFetchBlob === "function" ? await imgVaultFetchBlob(ref) : null) : await idbImgGet(ref); } catch (e) {}
        if (!src) return null; b = (await makeThumb(src)) || src;
        if (b !== src && typeof idbImgPut === "function") idbImgPut(tk, b).catch(() => {});
      }
      const url = URL.createObjectURL(b); THUMB_MEM.set(ref, url); return url;
    })();
    THUMB_PENDING.set(ref, job); try { return await job; } finally { THUMB_PENDING.delete(ref); }
  }
  window.StampThumbnails = { url: stampThumbUrl, use: (...a) => useStampThumb(...a) };   // use：别处画自己卡面时也走这一份缩略图
  // 几百个格子共用三个「在不在屏幕上」的监听（她 2026-12-05 卡顿那次顺手）：原来每格各挂三个，几百张就是上千个，滑一下全在算
  const SHARED_IO = {};
  function watchVis(margin, node, cb) {
    if (typeof IntersectionObserver !== "function") { cb(true); return () => {}; }
    let w = SHARED_IO[margin];
    if (!w) { const cbs = new Map(); w = SHARED_IO[margin] = { cbs, io: new IntersectionObserver(es => es.forEach(e => { const f = cbs.get(e.target); if (f) f(e.isIntersecting); }), { rootMargin: margin }) }; }
    w.cbs.set(node, cb); w.io.observe(node);
    return () => { w.cbs.delete(node); try { w.io.unobserve(node); } catch (e) {} };
  }
  function useStampThumb(ref) {
    const [url, setUrl] = useState(() => (ref && THUMB_MEM.get(ref)) || null), [near, setNear] = useState(false), [vis, setVis] = useState(false), [keep, setKeep] = useState(false), el = useRef(null);
    useEffect(() => { const n = el.current; if (!n || typeof IntersectionObserver !== "function") { setNear(true); setVis(true); return; }
      let u1 = null; u1 = watchVis("400px", n, on => { if (on) { setNear(true); if (u1) { u1(); u1 = null; } } });
      // 这一格此刻在不在屏幕上（进出都认）：动起来的卡面只在看得见时放，滑走就收（她 2026-11-28「下滑看其他卡会闪、会闪退」——
      //   原来滑到附近就放、之后一直放着，往下滑得越多，同时转着的视频越多，内存顶穿）
      const u2 = watchVis("80px", n, on => setVis(on));
      // 离屏幕一大截的卡把图放掉（她 2026-11-28：刚打开直接点不会，往下滑多了再点开就闪、声音没了——滑过的图一张张全留在页面上，攒到顶就整页重开）。
      //   上下各留 900 像素：慢慢滑看不出空白；缩略图地址还在内存表里，滑回来立刻挂上
      const u3 = watchVis("900px 0px", n, on => setKeep(on));
      return () => { if (u1) u1(); u2(); u3(); }; }, []);
    useEffect(() => { if (!ref) { setUrl(null); return; } if (THUMB_MEM.has(ref)) { setUrl(THUMB_MEM.get(ref)); return; } if (!near) return; let alive = true;
      stampThumbUrl(ref).then(u => { if (alive && u) setUrl(u); }).catch(() => {});
      return () => { alive = false; }; }, [ref, near]);
    return [url, el, near, vis, keep];
  }
  // 限定卡的标记（她 2026-11-06：「还是想要限时 if 特别一点」）：一圈这一期颜色的内框，左下角一条「限定」，大图上带这一期的名字
  const LIM_MARK_TONE = { halloween: ["#2a1a2e", "#e8893a"] };
  function LimMark({ card, big }) {
    // 生日、她的生日、纪念日也是限定的（她 2026-11-06：「生日纪念日都没有框耶」）
    const DAY = { bday: "#b5485e", mybday: "#c9708e", anniv: "#c25a6e" };
    if (!card || !(card.limited || DAY[card.kind])) return null;
    const lim = card.limited ? ((C().LIMITED) || []).find(x => x.id === card.limited) || {} : {}, tone = card.limited ? (LIM_TONE[lim.deco] || LIM_MARK_TONE[lim.deco] || ["#3a2c22", "#d9a25a"]) : ["", DAY[card.kind]];
    // 她 2026-11-07「算了把框去掉吧好丑」：一圈细线也不要了。挂点留着（stamplimmark，透明），想自己画框的写 CSS 就能接上
    return h("span", { "data-wk": "stamplimmark", "data-tone": tone[1], style: { position: "absolute", inset: 5, zIndex: 3, pointerEvents: "none", borderRadius: 2 } });
  }
  function StampFace({ t, card, onClick, size, back }) { const ref0 = card && (card.cover || card.face), [url, el, near, vis, keep] = useStampThumb(ref0 && !(card.hiddenImgs || []).includes(ref0) ? ref0 : null);
    // 卡面动起来了的 SSR：册子里那一格也在动（滑到附近才放，没封面换过别的图时才用）
    const vurl = useStampVideo(card && !back ? coverVideo(card) : null, vis);
    return h("span", { ref: el, style: { display: "inline-block", lineHeight: 0, position: "relative" } }, h(Stamp, { t, card, face: keep ? url : null, onClick, size, back }), back ? null : h(LimMark, { card }),
      vurl ? loopVid(vurl, { left: 5, top: 5, width: "calc(100% - 10px)", height: "calc(100% - 10px)", borderRadius: 2 }) : null); }

  // 抽卡动画：信封落下 → 邮戳颜色预告 → 撕开一版
  function PullShow({ t, cards, onDone, onOpen, charOf }) {
    const nameOf = c => { const ch = charOf && charOf(c.charId); return ch ? (ch.name || "") : ""; };
    const senders = []; cards.forEach(c => { const n = nameOf(c); if (n && senders.indexOf(n) < 0) senders.push(n); });
    const fromLine = senders.length ? "来自 " + senders.slice(0, 2).join("、") + (senders.length > 2 ? " 等 " + senders.length + " 人" : "") : "";
    const best = cards.some(c => c.rarity === "SSR") ? "SSR" : cards.some(c => c.rarity === "SR") ? "SR" : "R";
    const [stage, setStage] = useState("drop");   // drop → mail → sheet
    const [torn, setTorn] = useState({});
    useEffect(() => { const a = setTimeout(() => setStage("mail"), 900); return () => clearTimeout(a); }, []);
    const all = () => { const n = {}; cards.forEach(c => { n[c.id] = 1; }); setTorn(n); };
    return h("div", { "data-wk": "stamppull", "data-best": best, className: "fixed inset-0 flex flex-col items-center justify-center", style: { zIndex: 260, background: "rgba(20,16,12,.86)", padding: "calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) * 0.4 + 16px)" } },
      h("style", null, "@keyframes stDrop{0%{transform:translateY(-120vh) rotate(-8deg)}70%{transform:translateY(10px) rotate(2deg)}100%{transform:translateY(0) rotate(0)}}"
        + "@keyframes stShake{0%,100%{transform:rotate(0)}25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}"
        + "@keyframes stGlow{0%,100%{box-shadow:0 0 18px " + RC[best] + "66}50%{box-shadow:0 0 42px " + RC[best] + "}}"
        + "@keyframes stFlip{0%{transform:rotateY(90deg)}100%{transform:rotateY(0)}}"),
      h("button", { onClick: onDone, className: "absolute active:opacity-60", style: { right: 16, top: "calc(env(safe-area-inset-top) + 12px)", color: "#fff", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", opacity: .8 } }, "跳过"),
      stage !== "sheet" ? h("button", { "data-wk": "stampenvelope", onClick: () => stage === "mail" && setStage("sheet"),
        style: { width: 230, height: 150, borderRadius: 6, background: "#f4ecda", position: "relative", border: "none",
          animation: stage === "drop" ? "stDrop .9s ease-out" : best === "SSR" ? "stShake .5s 2, stGlow 1.6s infinite" : best === "SR" ? "stGlow 1.6s infinite" : "none" } },
        h("div", { style: { position: "absolute", left: 0, right: 0, top: 0, height: 0, borderLeft: "115px solid transparent", borderRight: "115px solid transparent", borderTop: "70px solid #e6d9bd" } }),
        h("div", { style: { position: "absolute", right: 16, top: 14, width: 52, height: 52, borderRadius: 999, border: "3px double " + RC[best], color: RC[best],
          display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: "calc(11px * var(--app-fs, 1))", transform: "rotate(-14deg)" } }, best === "SSR" ? "急件" : best === "SR" ? "挂号" : "平信"),
        best === "SSR" ? h("div", { style: { position: "absolute", left: "50%", top: 60, width: 34, height: 34, marginLeft: -17, borderRadius: 999, background: "radial-gradient(circle at 40% 35%, #e9b35a, #9c6a1c)" } }) : null,
        fromLine ? h("div", { "data-wk": "stampenvfrom", style: { position: "absolute", left: 18, top: 82, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: "calc(13px * var(--app-fs, 1))", color: "#5a4a32" } }, fromLine) : null,
        h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 14, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "#7a6a52" } }, stage === "mail" ? "点开信封" : "")) : null,
      stage === "sheet" ? h(React.Fragment, null,
        h("div", { className: "flex flex-wrap justify-center", style: { gap: 8, maxWidth: 420 } },
          cards.map(c => torn[c.id]
            ? h("div", { key: c.id, className: "flex flex-col items-center", style: { gap: 3, animation: "stFlip .35s ease-out" } }, h(StampFace, { t, card: c, size: cards.length > 1 ? 64 : 150, onClick: () => onOpen(c.dupe ? Object.assign({}, c, { id: c.dupeOf }) : c) }),
                nameOf(c) ? h("div", { "data-wk": "stampwho", style: { maxWidth: cards.length > 1 ? 70 : 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: "rgba(244,236,218,.85)" } }, nameOf(c)) : null,
                c.dupe ? h("div", { "data-wk": "stampdupe", style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: "#e3b65c", whiteSpace: "nowrap" } }, "重复 · 印泥 +" + C().DUPE_INK) : null)
            : h("div", { key: c.id, className: "flex flex-col items-center", style: { gap: 3 } },
                h(Stamp, { t, card: c, back: true, size: cards.length > 1 ? 64 : 150, onClick: () => setTorn(p => ({ ...p, [c.id]: 1 })) }),
                nameOf(c) ? h("div", { "data-wk": "stampsender", style: { maxWidth: cards.length > 1 ? 70 : 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: "rgba(244,236,218,.75)" } }, nameOf(c) + " 来信") : null))),
        h("div", { className: "flex", style: { gap: 10, marginTop: 18 } },
          cards.length > 1 && Object.keys(torn).length < cards.length ? h("button", { onClick: all, className: "active:opacity-70", style: { padding: "10px 18px", borderRadius: 999, background: "#f4ecda", color: "#5a4a32", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "整版撕开") : null,
          h("button", { onClick: onDone, className: "active:opacity-70", style: { padding: "10px 18px", borderRadius: 999, border: "1px solid #f4ecda", color: "#f4ecda", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "收进邮票册"))) : null);
  }

  // 剧情：乙游对话框。背景是卡面，一句一句点着走；锁着的那节写着要盖到第几枚
  // 外语那句：写成「原文 | 中文」的，原文大字、中文一行小字；没带中文的外语，旁边一颗「译」，点了用免费翻译当场翻（不花模型）
  // 翻过的句子记在这儿（按原文），翻回来还在；换了一句不再挂着上一句的译文（群里 2026-10-27：旁白点过一次翻译，后面每句底下都是那一句的）
  // 收进公共翻译出口（她 2026-11-29「全部看一遍收成公共的」）：原来这里自己劈、自己挂「译」、自己记翻过的；现在一律交给 transShow
  function BiText({ text }) { return typeof transShow === "function" ? transShow(String(text || "")) : String(text || ""); }
  window.StampBiText = BiText;   // 集邮社那几页也用这一个（她 2026-11-09「没做翻译键」）
  // 番外那一行底下的一排小按钮：插图（画了显示一张小缩略图，点开看大图）、发给他看、设成封面、重写（点两下，不扣券）
  function ExtraActs({ x, char, onSend, onRewrite }) {
    const PT = t0 => typeof characterText === "function" ? characterText(char, t0) : t0;   // 他／她／TA 跟着角色性别走（她 2026-10-30）   // 番外那一行底下：发给他看、重写（点两下，不扣券）。卡面在上面卡面那边画
    const [arm, setArm] = useState(false);
    const b = { padding: "2px 9px", borderRadius: 999, border: "1px solid rgba(87,119,103,.3)", color: "#827C6F", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", whiteSpace: "nowrap" };
    return h("div", { "data-wk": "stampextraacts", className: "flex flex-wrap items-center", style: { gap: 6, marginTop: 6 } },
      h("button", { "data-wk": "stampextrasend", onClick: onSend, className: "active:opacity-70", style: b }, x.sentTs ? PT("再发给他") : PT("发给他看")),
      h("button", { "data-wk": "stampextrarewrite", onClick: () => { if (!arm) { setArm(true); setTimeout(() => setArm(false), 3000); return; } setArm(false); onRewrite(); }, className: "active:opacity-70",
        style: Object.assign({}, b, arm ? { borderColor: "#b23a2e", color: "#b23a2e" } : { borderStyle: "dashed" }) }, arm ? "再点一次重写" : x.writing ? "重写中…" : "重写 · 不扣券"));
  }

  function StoryReader({ t, card, char, meName, lv, start, onClose, onSeen, inner, noResume }) {
    const PT = t0 => typeof characterText === "function" ? characterText(char, t0) : t0;   // noResume：番外播放用，不记「看到哪儿」
    const secs = (card.text && card.text.sections) || [];
    // 剧情背景能挑：第一面、满级他一个人、满级你们俩，画了哪几张就能换哪几张；挑了记在卡上
    const fx = Object.assign({ main: card.face }, card.faceAlt ? { [card.faceAltMode || "solo"]: card.faceAlt } : {}, card.faces || {});
    // 番外播放时（她 2026-11-09：番外背景只能挑番外自己那张和第一面）：卡上画过的每一面都能挑，挑了记在这段番外自己身上
    const hidImgs = card.hiddenImgs || [];
    const opts = (card.bgOpts || [["main", "第一面", fx.main], ["solo", PT("他一个人"), fx.solo], ["duo", "你们俩", fx.duo]]).filter(x => x[2] && !hidImgs.includes(x[2]));
    const [bg, setBg] = useState(card.storyBg || (opts[0] && opts[0][0]) || "main");
    const curBg = opts.find(x => x[0] === bg) || opts[0];
    const url = useIdbImgUrl(curBg ? curBg[2] : null);
    const nextBg = () => { if (opts.length < 2) return; const i = opts.findIndex(x => x === curBg), nx = opts[(i + 1) % opts.length][0]; setBg(nx);
      const key = card.bgKey || "storyBg", st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { [key]: nx }) : c); C().save(st0); };
    const [sid, setSid] = useState((start && secs.some(x => x.id === start) ? start : null) || (secs[0] && secs[0].id));   // 从回廊点哪一幕就从哪一幕开始
    const [i, setI] = useState(0);
    const [stOpt, setStOpt] = useState(() => C().load().opt || {});
    const audRef = useRef(null), autoT = useRef(0);
    const stopAudio = () => { try { if (audRef.current) { audRef.current.onended = null; audRef.current.pause(); } } catch (e) {} audRef.current = null; };
    // 横图当背景（番外插图）：铺满会被放大裁掉大半。横的就整张放在上半屏，后面垫一层同一张图的虚化，不裁人（她 2026-10-27）
    const [wide, setWide] = useState(false);
    useEffect(() => { setWide(false); if (!url) return; const im = new Image(); im.onload = () => setWide(im.naturalWidth > im.naturalHeight * 1.1); im.src = url; }, [url]);
    const [logOpen, setLogOpen] = useState(false);   // 回放记录（她 2026-10-27）：只记这一节走过的
    const logEnd = useRef(null);
    useEffect(() => { if (logOpen && logEnd.current) logEnd.current.scrollIntoView({ block: "end" }); }, [logOpen]);
    const [picks, setPicks] = useState({});   // 一节中间的小选项：选了哪个（同一节里换个回应，走完又回到主线）
    // 记住看到哪儿（她 2026-10-27）：收起时把这一节、第几句、选过什么存在卡上；再进来问一句接着看还是从头看。走到结局就清掉
    const at0 = !noResume && !start && card.storyAt && secs.some(x => x.id === card.storyAt.sid) && (card.storyAt.i > 0 || card.storyAt.sid !== (secs[0] && secs[0].id)) ? card.storyAt : null;
    const [ask, setAsk] = useState(!!at0);
    const resumeRef = useRef(null), posRef = useRef(null), doneRef = useRef(false);
    useEffect(() => { const r = resumeRef.current; resumeRef.current = null; if (r) { setPicks(r.picks || {}); setI(r.i || 0); } else setPicks({}); if (onSeen && sid) onSeen(sid); }, [sid]);
    const resume = () => { setAsk(false); if (!at0) return; if (at0.sid === sid) { setPicks(at0.picks || {}); setI(at0.i || 0); } else { resumeRef.current = at0; setSid(at0.sid); } };
    useEffect(() => { posRef.current = { sid, i, picks }; }, [sid, i, picks]);
    useEffect(() => () => { if (noResume) return; try { const st0 = C().load(), p0 = posRef.current; st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { storyAt: doneRef.current || !p0 ? null : p0 }) : c); C().save(st0); } catch (e) {} }, []);
    // 长按藏起对话框和按钮，只看卡面；松手回来（长按松开那一下不算点）
    const [hideUi, setHideUi] = useState(false);
    const lpT = useRef(0), lpRef = useRef(false);
    const lpDown = () => { clearTimeout(lpT.current); lpT.current = setTimeout(() => { lpRef.current = true; setHideUi(true); }, 450); };
    const lpUp = () => { clearTimeout(lpT.current); if (lpRef.current) { setHideUi(false); setTimeout(() => { lpRef.current = false; }, 60); } };
    const eaten = () => { if (lpRef.current) { lpRef.current = false; return true; } return false; };
    // ⚠️这一句不许提前 return：下面还有两个 useEffect，先 return 就少跑两个 hook，
    //   React 下一次渲染对不上号就是 #310 白屏（施工规则：hook 全部排在 return 之前）。
    //   没有这一节时给一份空的壳子照常往下跑，真正的 return 挪到 hook 后面。
    const sec0 = secs.find(s => s.id === sid) || secs[0];
    const sec = sec0 || { id: "", title: "", beats: [], choices: [] };
    // 把这一节摊开：中间的 pick 没选时停在那儿；选了就换成「她说的那句＋他那几句」
    const flat = [];
    for (let k = 0; k < sec.beats.length; k++) {
      const b = sec.beats[k] || {};
      if (b.who === "pick" && Array.isArray(b.options) && b.options.length) {
        const c = picks[k];
        if (c == null) { flat.push(Object.assign({}, b, { _pick: k })); break; }
        const o = b.options[c] || {};
        flat.push({ who: "me", text: o.text || "", _picked: true });
        (o.beats || []).forEach(x => x && x.who !== "pick" && flat.push(x));
      } else flat.push(b);
      // 他的视角重读：在这一句后面插他心里的话
      if (inner && b.who !== "pick") (inner[sid] || []).filter(x => Number(x.at) === k && x.text).forEach(x => flat.push({ who: "inner", text: x.text }));
    }
    const beat = flat[Math.min(i, flat.length - 1)] || {};
    const atEnd = i >= flat.length - 1 && beat._pick == null;
    const locked = s => (Number(s.lv) || 1) > lv;
    // 下一幕：模型有时没写选项、或者选项的 go 对不上 id——那就按等级往下找下一节（不走隐藏的路），不让她卡在这儿
    const isFinal = () => atEnd && !(sec.choices || []).length && (sec.end || !nextOf(sec));
    const tap = () => { if (eaten() || ask) return; if (beat._pick != null) return; if (!atEnd) setI(i + 1); else if (isFinal()) { doneRef.current = true; onClose(); } };   // 走到头了，点哪儿都是退出
    const nextOf = cur => { const L = Number(cur.lv) || 1; return secs.filter(x => !x.hidden && (Number(x.lv) || 1) > L).sort((a, b) => (Number(a.lv) || 1) - (Number(b.lv) || 1))[0] || null; };
    const who = beat.who === "he" ? char.name : beat.who === "me" ? meName : beat.who === "inner" ? char.name + " 心里" : "";
    // 选项那一下，框里接着显示上一句（选项本身挪到屏幕中间）
    const shown = beat._pick != null ? (flat[i - 1] || {}) : beat;
    const shownWho = shown.who === "he" ? char.name : shown.who === "me" ? meName : shown.who === "inner" ? char.name + " 心里" : "";
    const go = () => { if (beat._pick != null) return; if (!atEnd) setI(x => x + 1); };
    // 语音和自动播放（她 2026-10-26）：两个开关记在卡池设置里。开了语音，轮到他说话就念（念过的存着，再听不花钱）；
    //   开了自动播放：有语音就念完翻页，没语音就按字数停几秒翻页；到选项、到一节结尾就停
    const voiceOn = !!stOpt.storyVoice, autoOn = !!stOpt.storyAuto;
    const vid = char.voiceId || (typeof ttsDefaultVoice === "function" && typeof loadTtsApi === "function" ? ttsDefaultVoice(loadTtsApi()) : "");
    const canVoice = typeof ttsSpeak === "function" && typeof ttsReady === "function" && typeof loadTtsApi === "function" && ttsReady(loadTtsApi()) && !!vid;
    const say = (txt, done) => {
      stopAudio();
      const sp = typeof splitBilingual === "function" ? splitBilingual(String(txt || "")) : null, line = sp ? sp.text : String(txt || "");
      if (!line.trim() || !canVoice) { done && done(false); return; }
      ttsSpeak(line, vid).then(blob => { const u = URL.createObjectURL(blob), a = new Audio(u); audRef.current = a; a.onended = () => { URL.revokeObjectURL(u); done && done(true); }; return a.play(); })
        .catch(() => { done && done(false); });
    };
    useEffect(() => {
      clearTimeout(autoT.current);
      if (beat._pick != null || logOpen || hideUi || ask) { stopAudio(); return; }
      const next = () => { if (autoOn && !atEnd) autoT.current = setTimeout(go, 350); };
      const timer = () => { if (autoOn && !atEnd) autoT.current = setTimeout(go, Math.min(6500, 1000 + String(beat.text || "").length * 75)); };
      if (voiceOn && beat.who === "he" && canVoice) say(beat.text, ok => ok ? next() : timer());
      else { stopAudio(); timer(); }
      return () => clearTimeout(autoT.current);
    }, [sid, i, beat._pick, voiceOn, autoOn, logOpen, hideUi, ask]);
    useEffect(() => () => { clearTimeout(autoT.current); stopAudio(); }, []);
    if (!sec0) return null;   // hook 都跑完了，这儿再退出
    const toggle = k => { const st0 = C().load(); st0.opt = Object.assign({}, st0.opt, { [k]: !(st0.opt || {})[k] }); C().save(st0); setStOpt(st0.opt); };
    const choiceBtn = { textAlign: "center", width: "100%", maxWidth: 340, padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(255,255,255,.45)", background: "rgba(16,14,22,.78)", color: "#fff", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", boxShadow: "0 6px 18px rgba(0,0,0,.35)", backdropFilter: "blur(4px)" };
    const hid = { opacity: hideUi ? 0 : 1, pointerEvents: hideUi ? "none" : undefined, transition: "opacity .2s" };
    return h("div", { "data-wk": "stampstory", "data-hide": hideUi ? "1" : "0", onPointerDown: lpDown, onPointerUp: lpUp, onPointerCancel: lpUp, onPointerLeave: lpUp, onContextMenu: e => e.preventDefault(), className: "fixed inset-0 flex flex-col", style: { zIndex: 255, WebkitTouchCallout: "none", userSelect: "none", WebkitUserSelect: "none", background: url && !wide ? "#111 center/cover no-repeat url(" + url + ")" : url ? "#0e0c12" : "linear-gradient(#2b2436,#14111b)" } },
      url && wide ? h("div", { "data-wk": "stampstorywide", style: { position: "absolute", inset: 0, zIndex: -1, overflow: "hidden", pointerEvents: "none" } },
        h("div", { style: { position: "absolute", inset: -40, background: "center/cover no-repeat url(" + url + ")", filter: "blur(28px) brightness(.55)" } }),
        h("img", { src: url, alt: "", style: { position: "absolute", left: 0, right: 0, top: "calc(env(safe-area-inset-top) + 72px)", width: "100%", height: "auto", boxShadow: "0 10px 40px rgba(0,0,0,.5)" } })) : null,
      h("div", { className: "flex items-center", style: Object.assign({ padding: "calc(env(safe-area-inset-top) + 10px) 14px 8px", background: "linear-gradient(rgba(0,0,0,.55), transparent)" }, hid) },
        h("button", { onClick: onClose, className: "active:opacity-60", style: { flexShrink: 0, whiteSpace: "nowrap", color: "#fff", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "‹ 收起"),
        h("div", { className: "flex-1 text-center", style: { minWidth: 0, margin: "0 6px", color: "#fff" } },
          h("div", { style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))" } }, sec.title || card.text.name),
          // 第几节：按等级那道锁数（1/10/20/30 级＝一到四节，40 级是结局，50 级是隐藏的路）
          h("div", { "data-wk": "stampstorysec", style: { whiteSpace: "nowrap", marginTop: 1, fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: ".2em", opacity: .65 } },
            sec.extra ? "番外" : sec.hidden ? "隐藏的路" : sec.end ? "结局" : "第" + (["一", "二", "三", "四"][Math.min(3, Math.floor((Number(sec.lv) || 1) / 10))]) + "节")),
        h("button", { "data-wk": "stampstoryvoice", "data-on": voiceOn ? "1" : "0", onClick: () => { if (!canVoice && !voiceOn) { alert(PT("要先在「设置」里配好语音（minimax 那些），他的音色在人格档案馆挑。")); return; } toggle("storyVoice"); }, className: "active:opacity-60",
          style: { flexShrink: 0, marginRight: 4, color: "#fff", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255," + (voiceOn ? ".9" : ".35") + ")", background: voiceOn ? "rgba(255,255,255,.18)" : "transparent" } }, "语音"),
        // 跳过（她 2026-10-26）：一下翻到这一节的下一个选项；没有选项了就到这一节结尾。结局那一节不给跳；选完要再跳就再点
        !atEnd && beat._pick == null && !sec.end ? h("button", { "data-wk": "stampstoryskip", onClick: () => { clearTimeout(autoT.current); stopAudio(); setI(flat.length - 1); }, className: "active:opacity-60",
          style: { flexShrink: 0, marginRight: 4, color: "#fff", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255,.35)" } }, "跳过") : null,
        h("button", { "data-wk": "stampstorylog", onClick: () => { clearTimeout(autoT.current); stopAudio(); setLogOpen(true); }, className: "active:opacity-60",
          style: { flexShrink: 0, marginRight: 4, color: "#fff", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255,.35)" } }, "记录"),
        h("button", { "data-wk": "stampstoryauto", "data-on": autoOn ? "1" : "0", onClick: () => toggle("storyAuto"), className: "active:opacity-60",
          style: { flexShrink: 0, marginRight: 4, color: "#fff", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255," + (autoOn ? ".9" : ".35") + ")", background: autoOn ? "rgba(255,255,255,.18)" : "transparent" } }, "自动"),
        opts.length > 1 ? h("button", { "data-wk": "stampstorybg", onClick: nextBg, className: "active:opacity-60", style: { flexShrink: 0, whiteSpace: "nowrap", color: "#fff", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "1px 7px", borderRadius: 999, border: "1px solid rgba(255,255,255,.35)" } }, "背景") : null),   // 跟另外四个一样大，只写「背景」两个字，点一下换下一张（她 2026-10-27：「背景：他一个人」太挤）
      // 选项放在屏幕中间（她 2026-10-26），不挤在对话框里
      h("div", { "data-wk": "stampstorychoices", className: "flex-1 flex flex-col items-center justify-center", onClick: tap, style: Object.assign({ padding: "0 28px", gap: 10 }, hid) },
        beat._pick != null ? (beat.options || []).map((o, k) => h("button", { key: "p" + k, "data-wk": "stampstorychoice", "data-inline": "1", onClick: e => { e.stopPropagation(); if (eaten()) return; setPicks(p => Object.assign({}, p, { [beat._pick]: k })); }, className: "active:opacity-80", style: choiceBtn }, h(BiText, { text: o.text || "" }))) : null,
        atEnd && (sec.choices || []).length ? sec.choices.map((c, k) => { const to = secs.find(s => s.id === c.go) || nextOf(sec); const lk = to && locked(to);
            return h("button", { key: "c" + k, "data-wk": "stampstorychoice", "data-locked": lk ? "1" : "0", onClick: e => { e.stopPropagation(); if (eaten() || !to || lk) return; setSid(to.id); setI(0); }, className: "active:opacity-80",
              style: Object.assign({}, choiceBtn, lk ? { background: "rgba(16,14,22,.5)", color: "rgba(255,255,255,.5)" } : {}) },
              to && to.hidden ? h("span", { "data-wk": "stampstorysecret", style: { marginRight: 6, color: "#e3b65c" } }, "✦") : null,
              h(BiText, { text: c.text || "" }), lk ? h("div", { style: { marginTop: 2, fontSize: "calc(11px * var(--app-fs, 1))" } }, "升到 " + to.lv + " 级才看得到") : null); }) : null,
        atEnd && !(sec.choices || []).length && !sec.end && nextOf(sec) ? (() => { const nx = nextOf(sec);
          return h("button", { "data-wk": "stampstorychoice", "data-locked": locked(nx) ? "1" : "0", onClick: e => { e.stopPropagation(); if (eaten() || locked(nx)) return; setSid(nx.id); setI(0); }, className: "active:opacity-80",
            style: Object.assign({}, choiceBtn, locked(nx) ? { background: "rgba(16,14,22,.5)", color: "rgba(255,255,255,.5)" } : {}) }, "下一幕：" + (nx.title || ""), locked(nx) ? h("div", { style: { marginTop: 2, fontSize: "calc(11px * var(--app-fs, 1))" } }, "升到 " + nx.lv + " 级才看得到") : null); })() : null),
      h("div", { "data-wk": "stampstorybox", onClick: tap,
        style: { ...hid, margin: "0 12px calc(env(safe-area-inset-bottom) * 0.4 + 14px)", borderRadius: 14, background: "rgba(16,14,22,.82)", border: "1px solid rgba(255,255,255,.18)", padding: "14px 16px 30px", minHeight: 150, position: "relative", color: "#f4efe6" } },
        shownWho ? h("div", { "data-wk": "stampstorywho", style: { display: "inline-block", marginBottom: 6, padding: "2px 10px", borderRadius: 999, background: shown.who === "he" ? RC.SSR : shown.who === "inner" ? "#577767" : "#6b6480", fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))" } }, shownWho) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", lineHeight: 1.75, fontStyle: shownWho && shown.who !== "inner" ? "normal" : "italic", opacity: shownWho ? 1 : .85, whiteSpace: "pre-wrap" } }, h(BiText, { text: shown.text || "" }),
          shown.who === "he" && canVoice ? h("button", { "data-wk": "stampstorysay", onClick: e => { e.stopPropagation(); say(shown.text); }, style: { marginLeft: 6, fontSize: "0.85em", opacity: .75, verticalAlign: "middle" } }, "🔊") : null),
        isFinal() ? h("div", { style: { marginTop: 12, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", opacity: .7 } }, "—— 这条路走到头了 · 点一下退出 ——") : null,
        !atEnd && beat._pick == null ? h("div", { "data-wk": "stampstorynext", style: { position: "absolute", right: 14, bottom: 10, fontSize: "calc(11px * var(--app-fs, 1))", opacity: .5 } }, "点一下继续 ▾") : null),
      ask ? h("div", { "data-wk": "stampresume", className: "fixed inset-0 flex flex-col items-center justify-center", onClick: e => e.stopPropagation(), style: { zIndex: 3, gap: 10, background: "rgba(10,9,14,.55)" } },
        h("div", { style: { marginBottom: 4, color: "#fff", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", opacity: .85 } }, "上次看到「" + ((secs.find(x => x.id === at0.sid) || {}).title || "") + "」"),
        h("button", { "data-wk": "stampresumego", onClick: resume, className: "active:opacity-80", style: choiceBtn }, "接着看"),
        h("button", { "data-wk": "stampresumetop", onClick: () => setAsk(false), className: "active:opacity-80", style: choiceBtn }, "从头看")) : null,
      // 回放记录：这一节走到现在的每一句（选过的那句标出来）；点空白处收起，从原来那句接着走
      logOpen ? h("div", { "data-wk": "stamplog", onClick: () => setLogOpen(false), className: "fixed inset-0 flex flex-col", style: { zIndex: 2, background: "rgba(10,9,14,.86)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", color: "#fff" } },
        h("div", { className: "flex items-center", style: { padding: "calc(env(safe-area-inset-top) + 10px) 14px 8px" } },
          h("button", { onClick: () => setLogOpen(false), className: "active:opacity-60", style: { flexShrink: 0, color: "#fff", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "‹ 收起"),
          h("div", { className: "flex-1 text-center", style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", marginRight: 40 } }, "记录")),
        h("div", { className: "flex-1 overflow-y-auto", style: { padding: "6px 22px calc(env(safe-area-inset-bottom) + 24px)" } },
          flat.slice(0, Math.min(i, flat.length - 1) + (beat._pick != null ? 0 : 1)).map((b, k) => { const w = b.who === "he" ? char.name : b.who === "me" ? meName : b.who === "inner" ? char.name + " 心里" : "";
            return h("div", { key: k, "data-wk": "stamplogline", "data-who": b.who || "narr", style: { padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,.08)" } },
              w ? h("div", { style: { marginBottom: 3, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: b.who === "he" ? "#e3c48a" : b.who === "inner" ? "#9fc2ae" : "#c9c0e0" } }, w, b._picked ? h("span", { "data-wk": "stamplogpick", style: { marginLeft: 6, padding: "0 6px", borderRadius: 3, border: "1px solid rgba(201,192,224,.6)", fontSize: "0.9em" } }, "你选的") : null) : null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.7, fontStyle: w && b.who !== "inner" ? "normal" : "italic", opacity: b.who === "inner" ? .7 : w ? 1 : .8, whiteSpace: "pre-wrap" } }, h(BiText, { text: b.text || "" }),
                b.who === "he" && canVoice ? h("button", { "data-wk": "stamplogsay", onClick: e => { e.stopPropagation(); say(b.text); }, style: { marginLeft: 6, color: "#fff", fontSize: "calc(10.5px * var(--app-fs, 1))", padding: "0 6px", borderRadius: 999, border: "1px solid rgba(255,255,255,.35)", verticalAlign: "middle" } }, "听") : null)); }),
          h("div", { ref: logEnd }))) : null);
  }

  // 一张卡打开：卡面、名字、内容
  // 卡页＝养成页：上面是卡（光晕、稀有度章、星、邮戳编号），中间养成面板，底下「时刻回廊」一格一格往外还原那个瞬间
  // 「写这一段」两秒内只认一下（她 2026-12-08「点一次会生成两张」）：点快了会进来两回，扣两张券、开两段番外
  let _exTapTs = 0;
  function CardPage({ t, card, char, meName, onSwipe, onBack, onDraw, onRewrite, onSend, onCanon, onPoke, onInner, onExtra, onExtraDraw, onExtraSend, onTheater, onTheaterLine, onReshot, toast }) {
    const PT = t0 => typeof characterText === "function" ? characterText(char, t0) : t0;   // 卡页上的「他」跟着这个人的性别走（她 2026-10-30）
    // 满级两面都能画：他一个人（solo）、你们俩（duo）。旧卡只有 faceAlt＋faceAltMode，照它认
    const faces2 = Object.assign({}, card.faceAlt ? { [card.faceAltMode || "solo"]: card.faceAlt } : {}, card.faces || {});
    // 不显示卡面图（群里 2026-11-09：「图反复都不满意，留着不好看，又不想删卡」）：按图的键收起，图不删；重画出新图自然就显示
    const shownImg = k => k && !(card.hiddenImgs || []).includes(k) ? k : null;
    const url1 = useIdbImgUrl(shownImg(card.face)), urlSolo = useIdbImgUrl(shownImg(faces2.solo) || null), urlDuo = useIdbImgUrl(shownImg(faces2.duo) || null);
    // 打开时停在她挑的封面那一面（她 2026-10-27：选了别的当封面，点进来还是第一面）
    const [side, setSide] = useState(() => { const cv = card.cover; if (!cv) return "main"; if (cv === faces2.solo) return "solo"; if (cv === faces2.duo) return "duo"; const ex = (card.extras || []).find(x => x.img === cv); return ex ? "ex:" + ex.id : "main"; });   // main 第一面 / solo / duo / ex:番外
    // 番外卡面（她 2026-10-27）：在卡面这边跟满级那几面一起挑、一起画；side 是 "ex:番外id"
    const headLine = String((card.text && (card.text.line || (card.rarity === "R" ? card.text.thought : ""))) || "").trim().replace(/^[「“"]+|[」”"]+$/g, "");
    const exSel = side.indexOf("ex:") === 0 ? (card.extras || []).find(x => "ex:" + x.id === side) || null : null;
    const urlEx = useIdbImgUrl(exSel && shownImg(exSel.img) || null);
    const exDrawing = !!(exSel && exSel.drawing && exSel.drawingBoot && exSel.drawingBoot === window.__stampBoot && Date.now() - (exSel.drawingTs || 0) < 8 * 60000);
    const curImg = exSel ? exSel.img : side === "solo" ? faces2.solo : side === "duo" ? faces2.duo : card.face, curHidden = !!(curImg && (card.hiddenImgs || []).includes(curImg));
    const url = curHidden ? null : exSel ? (urlEx || url1) : side === "solo" && urlSolo ? urlSolo : side === "duo" && urlDuo ? urlDuo : url1;
    const sideKey = exSel ? exSel.img : side === "solo" ? faces2.solo : side === "duo" ? faces2.duo : card.face;
    const [full, setFull] = useState(false), [fullWide, setFullWide] = useState(false), [rot, setRot] = useState(false);
    const vSlot = side === "main" ? card.video : (card.videos || {})[side];   // 这一面自己的那段
    const vMain = useStampVideo(vSlot || null, true);
    const [vidSolo, setVidSolo] = useState(false), [fullVid, setFullVid] = useState(true);   // 单独用系统播放器放这段（带进度条），分得清是没播起来还是视频本身就没动
    // 上回没等完的任务：回来接着查（哪一面在等就接哪一面）
    useEffect(() => { const V = window.VideoApi; if (!V || vidRunning[card.id]) return; const sl = card.videoSlot || "main", r = V.job(vidJid(card, sl));
      if (r && r.taskId) runStampVideo(card, toast, false, sl, r.imageRef); }, [card.id]);   // 上回没等完的任务：回来接着查
    // 看过＝正文翻到底（她 2026-12-15「很多时候只是点进去生个图就退出了」）：点开、生图、马上退出都不算；一屏放得下的停够五秒才算
    const setUnread = v => { const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { unread: v }) : c); C().save(st0); };
    const readRef = useRef(null), readDone = useRef(false);
    const readCheck = () => { const el = readRef.current; if (!el || readDone.current || !card.unread || !card.text) return; if (el.scrollTop + el.clientHeight >= el.scrollHeight - 60) { readDone.current = true; setUnread(false); } };
    useEffect(() => { readDone.current = false; const el = readRef.current; if (!el || !card.unread || !card.text) return;
      const tm = setTimeout(() => { if (el.scrollHeight <= el.clientHeight + 60) readCheck(); }, 5000); return () => clearTimeout(tm); }, [card.id, !!card.text]);
    // 「画着」超过八分钟还没回来＝那次没了（多半是画到一半关了 app）：按钮放开，能再画（她 2026-10-27：有人一直卡在重画中）
    const drawing = !!card.drawing && !!card.drawingBoot && card.drawingBoot === window.__stampBoot && Date.now() - (card.drawingTs || 0) < 8 * 60000;   // 关掉 app 再打开：上一回没画完的那次一定没了，直接放开
    const swipe = useRef(null), swiped = useRef(0);
    const setCover = key => { const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { cover: key || null }) : c); C().save(st0); toast(key ? "换好了：册子里这张就用它当封面" : "换回第一面了"); };
    const [exOpen, setExOpen] = useState(null), [exWish, setExWish] = useState(null);
    const isExCard = card.rarity === "SSR" || card.rarity === "SR";   // SR、SSR 都能用番外券写番外（她 2026-10-27）；重复抽到自动送的还是只有限定 SSR
    const [buyOpen, setBuyOpen] = useState(false), [buyN, setBuyN] = useState(1);
    const exTk = C().load().extraTickets || 0;   // exWish：点了「用番外券」以后那一格「想看什么」，null＝没展开
    const [shotDraft, setShotDraft] = useState(null), [reshotBusy, setReshotBusy] = useState(false), [moreOpen, setMoreOpen] = useState(false);
    const [reArm, setReArm] = useState(false);   // 重写整张卡要点两下：第一下变成「再点一次」，三秒内不点就回去           // 卡面全屏看，满级的在这里戳
    const [say, setSay] = useState(null), [poking, setPoking] = useState(false);
    const sayT = useRef(0);
    const [story, setStory] = useState(false);
    const [node, setNode] = useState(null);
    const [pop, setPop] = useState(0);
    const tx = C().cleanText ? C().cleanText(card.text, card.rarity) : card.text, lv = card.lv || 1;
    // 升级页：一本打开的集邮册。奶油纸底、象牙白的卡、鼠尾草绿的盖印面板、旧铜金的邮戳；稀有度只让邮票本身变特别，整页不跟着变
    const P = "#39382F", P7 = "rgba(57,56,47,.78)", P5 = "#827C6F", GOLD = "#285C4B", LINE = "rgba(87,119,103,.38)", COPPER = "#B58C55", FRAME = "#577767";
    const rcL = card.rarity === "R" ? P : RC[card.rarity];
    const stale = C().writeStale(card);
    const S = C().load(), U = C().UNLOCK, ink = S.ink, cap = C().CAP[card.rarity] || 30;
    const starsAll = Math.round(cap / 10), stars = Math.min(starsAll, Math.floor(lv / 10));
    const tierFrom = Math.floor(lv / 10) * 10 || 1, nextGate = Math.min(cap, (Math.floor(lv / 10) + 1) * 10);
    const pct = lv >= cap ? 100 : Math.round((lv - tierFrom) / Math.max(1, nextGate - tierFrom) * 100);
    let toGate = 0; for (let l = lv; l < nextGate; l++) toGate += C().levelCost(card.rarity, l);
    const cost1 = C().levelCost(card.rarity, lv);
    const blockNow = S.opt && S.opt.testInf ? "" : C().gateBlocked(card, lv);   // 测试券开着时这一坎不拦（跟 levelUp 同一条：她 2026-12-16「开着测试模式怎么还是要先发给他才能升级」）
    const canPoke = card.rarity === "SSR" && lv >= cap && !!tx && !!url && !exSel;
    const pokeAud = useRef(null);
    const speakPoke = txt => {
      if (!(typeof ttsSpeak === "function" && typeof ttsReady === "function" && typeof loadTtsApi === "function" && ttsReady(loadTtsApi()))) return false;
      const vid = (char && char.voiceId) || ttsDefaultVoice(loadTtsApi()); const sp = typeof splitBilingual === "function" ? splitBilingual(String(txt || "")) : null, line = sp ? sp.text : String(txt || "");
      try { if (pokeAud.current) pokeAud.current.pause(); } catch (er) {}
      ttsSpeak(line, vid).then(b => { const u = URL.createObjectURL(b), a2 = new Audio(u); pokeAud.current = a2; a2.onended = () => URL.revokeObjectURL(u); a2.play(); }).catch(() => {});
      return true;
    };
    const poke = async e => {
      const redo = e === "redo";
      const r = redo ? null : e.currentTarget.getBoundingClientRect(), y = redo ? 0.5 : (e.clientY - r.top) / r.height;
      const part = y < 0.34 ? "head" : y < 0.67 ? "heart" : "hand";
      // 每一面各有一套话：第一面、他一个人那面、你们俩那面（你们俩那面画里有她，他说的话也不一样）
      const pkKey = side === "duo" ? "pokesDuo" : side === "solo" ? "pokesSolo" : "pokes";
      let pk = card[pkKey];
      if (!pk || e === "redo") { if (poking) return; setPoking(true); try { pk = await onPoke(card, side); } catch (er) { pk = null; } setPoking(false); if (!pk) { toast(PT("他没回上来，再戳一下试试")); return; } }
      if (redo) { setSay(null); toast("换好了，再戳戳看"); return; }
      const list = pk[part] && pk[part].length ? pk[part] : [].concat(pk.head || [], pk.heart || [], pk.hand || []);
      if (!list.length) return;
      // 同一处连着戳不重复上一句
      const pool = list.length > 1 && say ? list.filter(x => x !== say.text) : list;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      clearTimeout(sayT.current); setSay({ text: picked, part });
      // 剧情里开了「语音」，戳出来的话也念（念过的存着，再听不花钱）；念的时候字多留一会儿
      if ((C().load().opt || {}).storyVoice) speakPoke(picked);
      sayT.current = setTimeout(() => setSay(null), (C().load().opt || {}).storyVoice ? 6000 : 3200);
    };
    const up = steps => { const r = C().levelUp(card.id, steps); if (r.n) { setPop(Date.now()); toast("盖好了，到 " + r.lv + " 级"); } else if (r.msg) toast(PT(r.msg)); };
    const no = (S.cards || []).filter(c => c.charId === card.charId && !c.dupe).findIndex(c => c.id === card.id) + 1;   // 编号按人数：这是他的第几枚
    const got = new Date(card.ts || Date.now());
    const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    // 收进时刻：SR、SSR 才收（R 是他一个人的一刻，不是你们的）。只收已经解锁的那几段；IF 卡标明是哪个「如果」
    const keep = () => {
      if (!tx || card.shikeId) return;
      const parts = card.rarity === "SR" ? [tx.line ? "「" + tx.line + "」" : "", tx.open, lv >= U.SR.rest ? tx.rest : "", lv >= U.SR.sequel ? tx.sequel : ""]
        : [tx.line ? "「" + tx.line + "」" : "", ...((tx.sections || []).filter(x => (Number(x.lv) || 1) <= lv).map(x => (x.title ? x.title + "：" : "") + (x.beats || []).map(b => b.text || "").join("").slice(0, 300)))];
      const lines = parts.filter(Boolean).map(t => ({ role: "manual", text: String(t).slice(0, 600) }));
      const id = "pin_stamp_" + card.id;
      const all = loadJSON("x_shikePins", {}) || {};
      const row = { id, ts: card.ts || Date.now(), manual: true, stamp: card.id,
        title: (card.kind === "if" ? "IF「" + (card.theme || "") + "」· " : "") + (tx.name || "一枚邮票"),
        text: (lines[0] || {}).text || "", lines,
        summary: card.canon ? "这张当真了：那段算你们真的一起经历过。" : "",
        ...(card.face ? { imgKey: card.face } : {}) };
      all[card.charId] = [row].concat((all[card.charId] || []).filter(x => x.id !== id)).slice(0, 300);
      saveJSON("x_shikePins", all);
      const st = C().load(); st.cards = st.cards.map(c => c.id === card.id ? { ...c, shikeId: id } : c); C().save(st);
      toast("收进时刻了");
    };
    const para = s => h("div", { style: { fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.85, color: P, whiteSpace: "pre-wrap" } }, h(BiText, { text: s }));
    const quote = s => h("div", { style: { marginTop: 8, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: fs(14.5), color: P7 } }, "「", h(BiText, { text: s }), "」");
    // 回廊的格子：按时间排，从前一刻到他心里那句
    // SSR：走过哪几节、哪几个结局（路线图和结局章用）
    const markSeen = sid => { const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? { ...c, seen: Object.assign({}, c.seen, { [sid]: 1 }) } : c); C().save(st0); };
    const [innerBusy, setInnerBusy] = useState(false);
    const readHis = async () => {
      if (tx.inner) { setStory("his"); return; }
      setInnerBusy(true);
      try { const r = await onInner(card); if (r) setStory("his"); else toast("没回想出来，再点一次试试"); } catch (e) { toast("没回想出来：" + String(e && e.message || e).slice(0, 40)); }
      setInnerBusy(false);
    };
    const routeMap = () => {
      const secs = tx.sections || [], seen = card.seen || {};
      const ends = secs.filter(x => x.end || x.hidden), endSeen = ends.filter(x => seen[x.id]).length;
      const lvs = Array.from(new Set(secs.map(x => Number(x.lv) || 1))).sort((a, b) => a - b);
      return h("div", { "data-wk": "stamproute", style: { marginTop: 14, padding: "12px 14px", borderRadius: 14, background: "#FFF8E9", border: "1px solid " + LINE } },
        h("div", { className: "flex items-center justify-between" },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13), color: GOLD } }, "✦ 路线"),
          h("div", { "data-wk": "stampends", style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P7 } }, "结局 " + endSeen + " / " + ends.length + "  ", ends.map((x, k) => h("span", { key: k, style: { marginLeft: 3, color: seen[x.id] ? "#b23a2e" : "rgba(130,124,111,.4)" } }, seen[x.id] ? "◉" : "○")))),
        lvs.map(L => h("div", { key: L, className: "flex items-center", style: { gap: 6, marginTop: 8 } },
          h("span", { style: { width: 34, flexShrink: 0, fontFamily: F_BODY, fontSize: fs(10), color: P5 } }, "Lv." + L),
          h("div", { className: "flex flex-wrap", style: { gap: 6 } }, secs.filter(x => (Number(x.lv) || 1) === L).map(x => { const s1 = !!seen[x.id], lk = L > lv;
            return h("button", { key: x.id, "data-wk": "stamproutenode", "data-seen": s1 ? "1" : "0", onClick: () => lk ? toast("升到 " + L + " 级才看得到") : setStory(x.id), className: "active:opacity-70",
              style: { padding: "3px 9px", borderRadius: 999, fontFamily: F_BODY, fontSize: fs(11), border: "1px " + (s1 ? "solid " + GOLD : "dashed rgba(130,124,111,.5)"), background: s1 ? GOLD : "transparent", color: s1 ? "#FFF8E9" : P5 } },
              x.hidden && !s1 ? "？" : (x.title || x.id) + (x.end && !x.hidden ? " ◇" : "")); })))),
        ends.length && endSeen >= ends.length && tx.allEndsLine ? h("div", { style: { marginTop: 10, paddingTop: 8, borderTop: "1px dashed " + LINE } }, quote(tx.allEndsLine)) : null);
    };
    const nodes = !tx ? [] : card.rarity === "R" ? [
        { k: "before", zh: "前一刻", lv: U.R.before, body: tx.before && h("div", null, para(tx.before.narration || ""), tx.before.thought ? quote(tx.before.thought) : null), peek: tx.before && tx.before.narration },
        { k: "now", zh: "那一刻", lv: 1, body: h("div", null, para(tx.narration || "")), peek: tx.narration },
        { k: "after", zh: "后一刻", lv: U.R.after, body: tx.after && h("div", null, para(tx.after.narration || ""), tx.after.thought ? quote(tx.after.thought) : null), peek: tx.after && tx.after.narration },
        { k: "real", zh: PT("他真正想说的"), lv: U.R.real, body: tx.real && quote(tx.real), peek: tx.real },
        { k: "sound", zh: "那时的声音", lv: U.R.sound, opt: 1, body: tx.sound && para(tx.sound), peek: tx.sound },
        { k: "back", zh: "邮票背面", lv: 1, opt: 1, body: tx.back && quote(tx.back), peek: tx.back }]
      : card.rarity === "SR" ? [
        { k: "open", zh: "开头", lv: 1, body: para(tx.open || ""), peek: tx.open },
        { k: "rest", zh: "接着", lv: U.SR.rest, body: tx.rest && para(tx.rest), peek: tx.rest },
        { k: "sequel", zh: "后来", lv: U.SR.sequel, body: tx.sequel && para(tx.sequel), peek: tx.sequel },
        { k: "hidden", zh: "没说出口的", lv: U.SR.hidden, body: tx.hidden && quote(tx.hidden), peek: tx.hidden },
        { k: "his", zh: PT("他记得的"), lv: U.SR.his, opt: 1, body: tx.his && para(tx.his), peek: tx.his },
        { k: "keep", zh: "留下的东西", lv: 1, opt: 1, body: tx.keepsake && tx.keepsake.name && h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: P } }, "「" + tx.keepsake.name + "」"), para(tx.keepsake.desc || "")), peek: tx.keepsake && tx.keepsake.name }]
      : ((tx.sections || []).map((s, i) => ({ k: s.id || "s" + i, zh: s.title || "第 " + (i + 1) + " 节", lv: Number(s.lv) || 1, ssr: true,
          peek: ((s.beats || [])[0] || {}).text || "" })));
    const nodesShown = nodes.filter(n => !n.opt || n.peek);   // 早先写的卡没有这几样，就不摆空格子
    const openNode = nodesShown.find(n => n.k === node) || nodesShown.find(n => n.lv <= lv && n.k === "now") || nodesShown.find(n => n.lv <= lv);
    const frame = card.rarity === "SSR" ? "0 0 0 2px " + COPPER + ", 0 0 0 5px #FFF8E9, 0 0 0 6.5px " + COPPER : card.rarity === "SR" ? "0 0 0 1.5px " + COPPER : "0 0 0 1px " + FRAME;
    const ring = frame + ", 0 10px 26px rgba(57,56,47," + (0.16 + stars * 0.05) + ")" + (stars >= starsAll && stars ? ", 0 0 30px rgba(181,140,85,.45)" : "");
    return h("div", { "data-wk": "stampcard", "data-page": "1", className: "h-full flex flex-col overflow-hidden", style: { background: "radial-gradient(rgba(130,124,111,.07) 1px, transparent 1.2px) 0 0 / 5px 5px, radial-gradient(120% 60% at 50% 0%, #F6F0E2, #F1EAD9 60%, #EAE1CD)" } },
      h("style", null, "@keyframes stHalo{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:.9;transform:scale(1.06)}}@keyframes stFloat{0%{transform:translateY(0)}35%{transform:translateY(-10px)}100%{transform:translateY(0)}}@keyframes stStampDown{0%{transform:rotate(-14deg) scale(1.9);opacity:0}100%{transform:rotate(-14deg) scale(1);opacity:1}}@keyframes stShine{0%{background-position:-200% 0}100%{background-position:200% 0}}"),
      h(Head, { right: isExCard ? h("button", { "data-wk": "stampextk", onClick: () => { setBuyN(1); setBuyOpen(true); }, className: "flex items-center active:opacity-70", style: { gap: 4, padding: "3px 8px 3px 6px", borderRadius: 6, border: "1px dashed " + COPPER, background: "#FFF8E9", color: "#8a6a3a", fontFamily: F_BODY, fontSize: fs(11.5) } },
          h("svg", { viewBox: "0 0 24 16", style: { width: 20, height: 14 } }, h("path", { d: "M2 2h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4z", fill: "#f6efe0", stroke: "#B58C55", strokeWidth: 1.4 }), h("path", { d: "M9 5l1.2 2.4 2.6.4-1.9 1.8.5 2.6L9 11l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z", fill: "#B58C55" })),
          exTk, h("span", { style: { marginLeft: 2, fontSize: fs(14), lineHeight: 1, color: COPPER } }, "+")) : null, zh: tx ? tx.name : "一枚邮票", sub: card.rarity + " · " + (char ? char.name : "") + (card.kind === "if" ? " · IF「" + (card.theme || "") + "」" + (card.limYear ? " · " + card.limYear : "") : card.kind === "bday" ? " · 生日限定" : card.kind === "mybday" ? " · 你的生日" : card.kind === "anniv" ? " · 纪念日「" + (card.annivName || "") + "」" : card.kind === "time" ? " · " + (card.timeText || TIME_ZH[card.timeAt] || "别的时间") : " · 日常"), bg: "transparent", ink: P, onBack }),
      h("div", { ref: readRef, onScroll: readCheck, className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5", style: { paddingBottom: "calc(env(safe-area-inset-bottom) * 0.4 + 28px)" } },
        // 测试券开着时才有：手动标看过／没看过（她 2026-12-15「测试模式里加个已读标记，退出就看不到」）
        (C().load().opt || {}).testInf && card.text ? h("div", { style: { display: "flex", justifyContent: "flex-end", marginTop: 6 } }, h("button", { "data-wk": "stampreadmark", "data-on": card.unread ? "0" : "1", onClick: () => { readDone.current = true; setUnread(!card.unread); toast(card.unread ? "标成看过了" : "标成没看过"); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.45)", textDecoration: "underline" } }, card.unread ? "测试 · 标成看过" : "测试 · 标成没看过")) : null,
        // 卡
        // 在卡面这一块左右滑：换册子里的上一张、下一张（群里 2026-10-27）；底下回廊那排自己能横滑，不在这儿抢
        h("div", { "data-wk": "stampshow", className: "flex flex-col items-center", style: { position: "relative", paddingTop: 14, touchAction: "pan-y" },
          onPointerDown: e => { swipe.current = { x: e.clientX, y: e.clientY }; },
          onPointerUp: e => { const s0 = swipe.current; swipe.current = null; if (!s0 || !onSwipe) return; const dx = e.clientX - s0.x, dy = e.clientY - s0.y;
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped.current = Date.now(); onSwipe(dx < 0 ? 1 : -1); } } },
          h("div", { style: { position: "absolute", top: 0, left: "50%", width: 320, height: 380, marginLeft: -160, borderRadius: 999, background: "radial-gradient(closest-side, " + (card.rarity === "R" ? "rgba(47,42,34,.16)" : RC[card.rarity] + "44") + ", transparent)", animation: "stHalo 4s ease-in-out infinite", pointerEvents: "none" } }),
          h("div", { key: pop, style: { position: "relative", boxShadow: ring, animation: pop ? "stFloat .9s ease-out" : "none" } },
            h(Stamp, { t, card, face: url, size: 236 }),
            h(LimMark, { card, big: true }),
            vMain && !curHidden ? loopVid(vMain, { left: 5, top: 5, width: "calc(100% - 10px)", height: "calc(100% - 10px)", borderRadius: 2 }) : null,
            // 满级 SSR 能戳：上面三分之一是头，中间是胸口，下面是手
            url ? h("div", { onClick: () => { if (Date.now() - swiped.current < 400) return; setFull(true); }, style: { position: "absolute", inset: 0, cursor: "zoom-in" } }) : null,
            pop ? h("div", { style: { position: "absolute", inset: 0, pointerEvents: "none", background: "linear-gradient(110deg, transparent 35%, rgba(255,240,200,.55) 50%, transparent 65%) 0 0 / 200% 100%", animation: "stShine .9s ease-out 1 forwards" } }) : null,
            h("div", { "data-wk": "stampbadge", style: { position: "absolute", left: "50%", top: -13, transform: "translateX(-50%)", whiteSpace: "nowrap", padding: "3px 12px", borderRadius: 999, background: card.rarity === "SSR" ? "linear-gradient(135deg,#d9b57c,#B58C55)" : card.rarity === "SR" ? "#B58C55" : FRAME, color: "#FFF8E9", fontFamily: F_DISPLAY, fontSize: fs(12), letterSpacing: ".08em", boxShadow: "0 2px 6px rgba(57,56,47,.25)" } }, card.rarity + " · " + (card.rarity === "SSR" ? "急件" : card.rarity === "SR" ? "挂号" : "平信")),
            !url ? h("div", { "data-wk": "stampblank", style: { position: "absolute", inset: 6, borderRadius: 2, overflow: "hidden", pointerEvents: "none",
                background: "repeating-linear-gradient(135deg, rgba(122,106,82,.05) 0 2px, transparent 2px 9px), radial-gradient(circle at 50% 42%, #fbf5e6, #ece1c8 75%)",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#5a4a32" } },
              h("div", { style: { position: "absolute", inset: 10, border: "1px solid rgba(122,106,82,.22)", borderRadius: 2 } }),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(10), letterSpacing: ".4em", opacity: .55 } }, card.kind === "if" ? "如 果" : card.kind === "bday" || card.kind === "mybday" ? "生 日" : card.kind === "anniv" ? "纪 念" : card.kind === "time" ? "时 间" : "日 常"),
              h("div", { style: { marginTop: 10, fontFamily: F_DISPLAY, fontSize: fs(26), letterSpacing: ".12em" } }, tx ? tx.name : "……"),
              h("div", { style: { width: 36, height: 1, margin: "12px 0", background: "rgba(122,106,82,.4)" } }),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), opacity: .7 } }, char ? (char.remark || char.name) : ""),
              h("div", { style: { marginTop: 18, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: fs(12), opacity: .45 } }, drawing ? "正在显影……" : "这一刻还没显影"),
              h("div", { style: { position: "absolute", left: 16, bottom: 14, fontFamily: F_BODY, fontSize: fs(9.5), opacity: .55 } }, "第 " + String(no).padStart(3, "0") + " 枚")) : null,
            h("div", { key: "pm" + pop, "data-wk": "stamppostmark", style: { position: "absolute", right: 14, bottom: 14, width: 54, height: 54, borderRadius: 999, border: "1.5px solid " + (url ? "rgba(255,248,233,.9)" : COPPER), color: url ? "rgba(255,248,233,.95)" : COPPER, transform: "rotate(-14deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: fs(8.5), lineHeight: 1.25, pointerEvents: "none", animation: pop ? "stStampDown .45s cubic-bezier(.3,1.6,.5,1)" : "none" } },
              card.bdDay ? h(React.Fragment, null, h("div", null, card.kind === "anniv" ? "「" + (card.annivName || "纪念日") + "」" : "生日纪念"), h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(8), whiteSpace: "nowrap" } }, (d => d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate())(new Date(card.bdDay))))
                : h(React.Fragment, null, h("div", null, got.getFullYear() + "." + (got.getMonth() + 1) + "." + got.getDate()), h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(11) } }, "Lv." + lv)))),
          h("div", { className: "flex items-center", style: { marginTop: 16, gap: 10, width: "100%" } },
            h("div", { style: { flex: 1, height: 1, background: "linear-gradient(90deg, transparent, " + LINE + ")" } }),
            h("div", { "data-wk": "stampstars", style: { letterSpacing: ".35em", fontSize: fs(16), color: GOLD, textShadow: stars ? "0 0 8px rgba(47,93,74,.6)" : "none" } }, Array.from({ length: starsAll }, (_, i) => i < stars ? "★" : "☆").join("")),
            h("div", { style: { flex: 1, height: 1, background: "linear-gradient(270deg, transparent, " + LINE + ")" } })),
          tx ? h("div", { className: "flex flex-wrap justify-center", style: { gap: 8, marginTop: 10 } },
            h("button", { "data-wk": "stampsend", onClick: () => onSend(Object.assign({}, card, { sendFace: (exSel ? exSel.img : side === "solo" ? faces2.solo : side === "duo" ? faces2.duo : null) || card.face || null })), className: "active:opacity-70", style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + LINE, color: P, fontFamily: F_BODY, fontSize: fs(12) } }, card.sentTs ? PT("✉ 再发给他看") : PT("✉ 发给他看")),
            card.rarity === "SSR" && card.kind === "if" && card.sentTs && !card.canon && lv >= cap ? h("button", { "data-wk": "stampcanon", onClick: () => onCanon(card), className: "active:opacity-70", style: { padding: "6px 14px", borderRadius: 999, background: RC.SSR, color: "#fff", fontFamily: F_BODY, fontSize: fs(12) } }, "当真") : null,
            card.rarity === "R" && tx ? (() => { const S0 = C().load(), d = dayOf(card.ts), cur = weekDays(S0, card.charId).find(x => x.day === d);
              if (!cur || cur.n < 2) return null;
              const on = cur.card.id === card.id;
              return h("button", { "data-wk": "stampdaypick", disabled: on, onClick: () => { const s2 = C().load(); const wp = Object.assign({}, (s2.opt || {}).weekPick); wp[card.charId] = Object.assign({}, wp[card.charId], { [d]: card.id }); s2.opt = Object.assign({}, s2.opt, { weekPick: wp }); C().save(s2); toast("换好了：这张就是那天的一刻"); },
                className: "active:opacity-70", style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + LINE, color: on ? P5 : P, fontFamily: F_BODY, fontSize: fs(12) } }, on ? "这天的一刻就是它" : "就它当那天的一刻"); })() : null,
            card.rarity !== "R" ? h("button", { "data-wk": "stampkeep", disabled: !!card.shikeId, onClick: keep, className: "active:opacity-70", style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + LINE, color: card.shikeId ? P5 : P, fontFamily: F_BODY, fontSize: fs(12) } }, card.shikeId ? "已收进时刻" : "☆ 收进时刻") : null,
            card.canon ? h("span", { style: { alignSelf: "center", fontFamily: F_BODY, fontSize: fs(11.5), color: GOLD } }, "已当真") : null,
            // 不常用的都收进「⋯」（她 2026-11-01：按钮一直加太多好丑）
            h("button", { "data-wk": "stampmore", onClick: () => { setMoreOpen(true); setReArm(false); }, className: "active:opacity-70", style: { padding: "6px 14px", borderRadius: 999, border: "1px solid " + LINE, color: P, fontFamily: F_BODY, fontSize: fs(12) } }, "⋯")) : null,
          !card.face ? h("button", { "data-wk": "stampdraw", disabled: !tx || drawing, onClick: () => onDraw(card.id), className: "active:opacity-70 disabled:opacity-40",
            style: { marginTop: 8, padding: "6px 14px", borderRadius: 999, border: "1px solid " + LINE, color: P7, fontFamily: F_BODY, fontSize: fs(12) } }, drawing ? "画着…" : "画卡面 · 花一次生图")
            : exSel && !exSel.img ? null
            : null,
          exSel && exSel.drawErr && !exDrawing ? h("div", { style: { marginTop: 6, maxWidth: 300, textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.5, color: "#b23a2e" } }, "番外卡面上次没画成：" + exSel.drawErr) : null,
          // 让卡面动起来（SSR，画了第一面才有）
          card.videoBusy && vidRunning[card.id] ? h("div", { "data-wk": "stampvideobusy", style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(11.5), color: COPPER } }, "卡面在动起来…" + (card.videoStatus ? "（" + card.videoStatus + "）" : "") + "，可以先去别处，回来接着等") : null,
          vSlot && vMain ? h("button", { "data-wk": "stampvideosolo", onClick: () => setVidSolo(true), className: "active:opacity-70",
            style: { marginTop: 6, padding: "4px 12px", minHeight: 36, fontFamily: F_BODY, fontSize: fs(11.5), color: COPPER, textDecoration: "underline", background: "transparent", border: "none" } }, "单独播放这段视频（带进度条）") : null,
          vidSolo && vMain ? h("div", { "data-wk": "stampvideosolopage", onClick: () => setVidSolo(false), style: { position: "fixed", inset: 0, zIndex: 9000, background: "rgba(0,0,0,.92)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16 } },
            h("video", { src: vMain, controls: true, playsInline: true, loop: true, onClick: e => e.stopPropagation(), style: { maxWidth: "100%", maxHeight: "80vh", borderRadius: 4, background: "#000" } }),
            h("div", { style: { marginTop: 12, color: "rgba(255,255,255,.75)", fontFamily: F_BODY, fontSize: fs(12), textAlign: "center", lineHeight: 1.6 } }, "点播放键看看：这里能动，是卡面上没播起来；这里也不动，是生成的视频本身就没动。点空白处关掉")) : null,
          card.videoErr && !(card.videoBusy && vidRunning[card.id]) ? h("div", { "data-wk": "stampvideoerr", style: { marginTop: 6, maxWidth: 300, textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.5, color: "#b23a2e" } }, "上次没动起来：" + card.videoErr) : null,
          card.drawErr && !drawing ? h("div", { "data-wk": "stampdrawerr", style: { marginTop: 6, maxWidth: 300, textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.5, color: "#b23a2e" } }, "上次没画成：" + card.drawErr) : null,
          // 只动卡面描述，不动卡上的字（群里 2026-11-01：图画不出来，但文字喜欢、不想重写）

          tx && shotDraft != null ? h("div", { "data-wk": "stampshotbox", style: { marginTop: 8, width: "100%", maxWidth: 320 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P5, marginBottom: 4 } }, "这是画卡面用的那段描述（这一刻在干嘛、镜头、光、在哪、穿什么）。被图像站拒了的话，把可能犯忌的词改含蓄一点；卡上的字不会动。"),
            h("textarea", { value: shotDraft, onChange: e => setShotDraft(e.target.value.slice(0, 800)), rows: 6, style: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid " + LINE, background: "#FFF8E9", fontFamily: F_BODY, fontSize: fs(12.5), lineHeight: 1.6, color: P, resize: "vertical" } }),
            h("div", { className: "flex justify-end", style: { gap: 8, marginTop: 6 } },
              h("button", { onClick: () => setShotDraft(null), style: { padding: "4px 12px", fontFamily: F_BODY, fontSize: fs(12), color: P5 } }, "取消"),
              h("button", { "data-wk": "stampshotsave", onClick: () => { const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { text: Object.assign({}, c.text, { shot: shotDraft.trim() }) }) : c); C().save(st0); setShotDraft(null); toast("存好了，点重画就照这段画"); },
                style: { padding: "4px 14px", borderRadius: 999, background: GOLD, color: "#FFF8E9", fontFamily: F_BODY, fontSize: fs(12) } }, "存好"))) : null,
          // 几张卡面一排页签：画好的点一下就换过去；没画的虚线，点一下就画（她 2026-11-01：切换别多点一次）
          (() => { const tabs = [], full = card.rarity === "SSR" && lv >= cap && tx;
            if (full) [["solo", PT("他一个人")], ["duo", "你们俩"]].filter(x => card.kind !== "anniv" || x[0] === "duo").forEach(x => tabs.push({ k: x[0], label: x[1], has: !!faces2[x[0]], draw: () => onDraw(card.id, true, x[0]) }));
            (card.extras || []).filter(x => x.text).forEach(x => tabs.push({ k: "ex:" + x.id, label: "番外「" + (x.title || "") + "」", has: !!x.img, draw: () => onExtraDraw && onExtraDraw(card.id, x.id) }));
            if (!tabs.length) return null;
            tabs.unshift({ k: "main", label: "第一面", has: true });
            return h("div", { "data-wk": "stampfacetabs", className: "flex flex-wrap justify-center", style: { gap: 6, marginTop: 8 } }, tabs.map(t => { const on = side === t.k;
              return h("button", { key: t.k, onClick: () => { setSide(t.k); if (!t.has && t.draw && !on) { if (card.drawing && Date.now() - (card.drawingTs || 0) < 180000) { toast && toast("还在画，画好了会自己换上"); return; } t.draw(); } },   // 还在画的时候再点一次不再另画一张，免得后画好的那张把先出来的盖掉（群友 2026-11-20） className: "active:opacity-70",
                style: { padding: "5px 11px", borderRadius: 999, fontFamily: F_BODY, fontSize: fs(12), border: (t.has ? "1px solid " : "1px dashed ") + COPPER, background: on ? COPPER : "transparent", color: on ? "#FFF8E9" : COPPER, opacity: t.has || on ? 1 : .75 } },
                (t.has ? "" : "＋ ") + t.label); })); })(),

          url ? h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(11), color: P5 } }, canPoke ? PT("点卡面全屏看，满级了能戳他（头、胸口、手）") : "点卡面全屏看") : null),
        // 养成
        tx ? h("div", { "data-wk": "stampgrow", style: { marginTop: 16, padding: "14px 16px", borderRadius: 16, border: "1px solid rgba(87,119,103,.22)", background: "#E2E7DA", boxShadow: "0 2px 10px rgba(57,56,47,.06)" } },
          h("div", { className: "flex items-center justify-between" },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: GOLD } }, "✦ 盖印"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P7 } }, "手上印泥 " + ink)),
          h("div", { style: { marginTop: 8, textAlign: "center", fontFamily: F_DISPLAY, fontSize: fs(22), color: P, letterSpacing: ".04em" } }, lv >= cap ? "Lv." + cap + " · 满了" : h(React.Fragment, null, "Lv." + lv, h("span", { style: { color: GOLD, margin: "0 12px", fontSize: fs(16) } }, "→"), h("span", { style: { color: GOLD } }, "Lv." + (lv + 1)))),
          h("div", { className: "flex justify-between", style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(10.5), color: P5 } }, h("span", null, "Lv." + tierFrom), h("span", null, lv >= cap ? "满级" : "Lv." + nextGate + (nextGate % 10 === 0 ? " 过坎" : ""))),
          h("div", { style: { position: "relative", marginTop: 4, height: 14, borderRadius: 999, background: "rgba(57,131,107,.14)", overflow: "hidden", border: "1px solid rgba(57,131,107,.25)" } },
            h("div", { style: { width: Math.max(4, pct) + "%", height: "100%", borderRadius: 999, background: "#39836B", boxShadow: "none", transition: "width .5s" } }),
            h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: fs(9.5), color: P, textShadow: "none" } }, lv + " / " + nextGate)),
          lv < cap ? h(React.Fragment, null,
            blockNow ? h("div", { style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12), color: "#9db8ef" } }, PT(blockNow)) : null,
            h("div", { "data-wk": "stamplevel", className: "flex", style: { gap: 8, marginTop: 12 } },
              h("button", { onClick: () => up(1), disabled: !!blockNow, className: "flex-1 flex flex-col items-center justify-center active:opacity-70 disabled:opacity-40", style: { minHeight: 50, borderRadius: 16, background: "#285C4B", color: "#f6efe0", boxShadow: "0 4px 16px rgba(47,93,74,.35)" } },
                h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(15) } }, "盖一枚印"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), opacity: .7 } }, "消耗印泥 " + cost1)),
              nextGate - lv > 1 ? h("button", { onClick: () => up(nextGate - lv), disabled: !!blockNow, className: "flex-1 flex flex-col items-center justify-center active:opacity-70 disabled:opacity-40", style: { minHeight: 50, borderRadius: 16, border: "1px solid " + GOLD, color: GOLD } },
                h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(14) } }, "一键盖到 " + nextGate + " 级"), h("span", { style: { fontFamily: F_BODY, fontSize: fs(10.5), opacity: .75 } }, "共消耗 " + toGate)) : null)) : null) : null,
        // 还没写好
        !tx ? h("div", { "data-wk": "stampbox", style: { marginTop: 16, padding: "12px 14px", borderRadius: 12, border: "1px solid " + LINE } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), lineHeight: 1.6, color: P5, wordBreak: "break-word", userSelect: "text", WebkitUserSelect: "text" } }, card.writing && !stale ? PT("他还在写，等一会儿。") : (card.err || "这一张没写出来。")),
            (!card.writing || stale) ? h("button", { onClick: () => onRewrite(card), className: "active:opacity-70", style: { marginTop: 8, padding: "7px 16px", borderRadius: 999, border: "1px solid " + P, color: P, fontFamily: F_BODY, fontSize: fs(12.5) } }, "重写这一张") : null) : null,
        // 时刻回廊：卡上那句台词摆在这儿；R 卡就是他心里那句（她 2026-11-03：不塞进「那一刻」里）
        tx ? h(React.Fragment, null,
          h("div", { className: "flex items-center", style: { marginTop: 22, gap: 10 } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: GOLD } }, "✦ 时刻回廊"),
            h("div", { style: { flex: 1, height: 1, background: LINE } })),
          headLine ? h("div", { style: { marginTop: 10, textAlign: "center", fontFamily: F_DISPLAY, fontSize: fs(15), color: P } }, "「", h(BiText, { text: headLine }), "」",
            // 点喇叭听他念这句（念过的存着，再听不花钱）
            typeof ttsSpeak === "function" && typeof ttsReady === "function" && typeof loadTtsApi === "function" && ttsReady(loadTtsApi()) ? h("button", { "data-wk": "stamplinesay", onClick: () => {
              const vid = (char && char.voiceId) || ttsDefaultVoice(loadTtsApi()); const sp = splitBilingual(String(headLine)), line = sp ? sp.text : String(headLine);
              ttsSpeak(line, vid).then(b => { const u = URL.createObjectURL(b), a2 = new Audio(u); a2.onended = () => URL.revokeObjectURL(u); a2.play(); }).catch(() => toast("没念出来，看看设置里的语音配好没有")); },
              style: { marginLeft: 6, fontSize: fs(13), opacity: .7 } }, "🔊") : null) : null,
          h("div", { "data-wk": "stampcorridor", className: "flex overflow-x-auto", style: { gap: 10, marginTop: 12, paddingBottom: 4, marginRight: -20, paddingRight: 20 } },
            nodesShown.map((n, i) => { const lock = n.lv > lv, on = openNode && openNode.k === n.k;
              const left = lock ? (() => { let c = 0; for (let l = lv; l < n.lv; l++) c += C().levelCost(card.rarity, l); return c; })() : 0;
              return h("button", { key: n.k, "data-wk": "stampnode", "data-locked": lock ? "1" : "0", "data-on": on ? "1" : "0", onClick: () => lock ? toast("升到 " + n.lv + " 级才看得到") : n.ssr ? setStory(n.k) : setNode(n.k), className: "shrink-0 text-left active:opacity-80",
                style: { position: "relative", width: 136, minHeight: 150, padding: "11px 12px", borderRadius: 12, overflow: "hidden",
                  border: on ? "1.5px solid " + COPPER : lock ? "1px dashed rgba(130,124,111,.55)" : "1px solid " + FRAME,
                  background: on ? "#E8D8B8" : lock ? "#E7E0CF" : "#FFF8E9",
                  boxShadow: on ? "0 4px 14px rgba(181,140,85,.25)" : "none", display: "flex", flexDirection: "column", gap: 5 } },
                h("div", { className: "flex items-center justify-between" },
                  h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: lock ? P5 : GOLD, opacity: lock ? .6 : 1 } }, String(i + 1).padStart(2, "0")),
                  h("span", { style: { fontFamily: F_BODY, fontSize: fs(9.5), padding: "1px 7px", borderRadius: 999, background: on ? GOLD : "transparent", border: on ? "none" : "1px solid " + LINE, color: on ? "#FFF8E9" : P5 } }, on ? "正在看" : lock ? "🔒 未解锁" : "已解锁")),
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: on ? GOLD : lock ? P5 : P } }, n.zh),
                h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.55, color: lock ? "rgba(47,42,34,.38)" : P7, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" } },
                  lock ? "Lv." + n.lv + " 解锁「" + n.zh + "」" : (n.peek || "")),
                lock ? h("div", { style: { marginTop: "auto", fontFamily: F_BODY, fontSize: fs(10), color: GOLD, opacity: .8 } }, n.lv > 30 && !card.sentTs ? PT("过 30 级要先发给他看") : "再盖 " + (n.lv - lv) + " 枚 · 印泥 " + left) : null); })),

          card.rarity === "SSR" ? routeMap() : null,
          card.rarity === "SSR" && lv >= cap ? h("button", { "data-wk": "stamphisview", disabled: innerBusy, onClick: () => readHis(), className: "w-full active:opacity-70 disabled:opacity-50", style: { marginTop: 10, minHeight: 40, borderRadius: 12, border: "1px solid " + FRAME, color: FRAME, fontFamily: F_BODY, fontSize: fs(13) } },
            innerBusy ? PT("他在回想那时候在想什么…") : tx.inner ? PT("换他的视角重读") : PT("换他的视角重读 · 花一次调用")) : null,
          card.rarity === "SSR" ? h("button", { "data-wk": "stampstoryopen", onClick: () => setStory(true), className: "w-full active:opacity-70", style: { marginTop: 14, minHeight: 44, borderRadius: 12, background: RC.SSR, color: "#fff", fontFamily: F_BODY, fontSize: fs(14) } }, "进入剧情")
            : openNode && openNode.body ? h("div", { "data-wk": "stampbox", style: { marginTop: 12, padding: "14px 16px", borderRadius: 14, border: "1px solid " + FRAME, background: "#FFF8E9" } },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13), color: GOLD, marginBottom: 8 } }, openNode.zh), openNode.body) : null) : null,
        // 番外放在剧情最后面（她 2026-10-27）
        // 小剧场：从这张卡接着演（SR、SSR）。演过的线一条一张横着排，封面是那条线的剧照；最后一张虚线框开新的
        tx && (card.rarity === "SSR" || card.rarity === "SR") ? (() => { const ls = (typeof loadJSON === "function" ? loadJSON("x_theater", []) : []).filter(l => l && l.fromCard === card.id);
          const img = r => r ? (typeof resolveImg === "function" ? resolveImg(r) : r) : null;
          return h(React.Fragment, null,
            h("div", { className: "flex items-center", style: { marginTop: 22, gap: 10 } },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: GOLD } }, "✦ 小剧场"),
              h("div", { style: { flex: 1, height: 1, background: LINE } })),
            h("div", { "data-wk": "stamptheater", className: "flex overflow-x-auto", style: { gap: 10, marginTop: 12, paddingBottom: 4, marginRight: -20, paddingRight: 20 } },
              ls.map(l => { const cv = img((l.endCard && l.endCard.img) || l.cover || l.bg); const n = (l.rounds || []).reduce((a, r) => a + (r.msgs || []).length, 0);
                return h("button", { key: l.id, "data-wk": "stamptheaterline", onClick: () => onTheaterLine && onTheaterLine(l.id), className: "shrink-0 text-left active:opacity-80",
                  style: { position: "relative", width: 150, minHeight: 168, borderRadius: 12, overflow: "hidden", border: "1px solid " + FRAME, background: cv ? "#222 center/cover no-repeat url(" + cv + ")" : "#FFF8E9", display: "flex", flexDirection: "column", justifyContent: "flex-end" } },
                  h("div", { style: { padding: "26px 12px 10px", background: cv ? "linear-gradient(transparent, rgba(0,0,0,.65))" : "none", color: cv ? "#FFF8E9" : P } },
                    h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13.5) } }, (typeof transShow === "function" ? transShow(l.title || "小剧场") : l.title || "小剧场")),
                    // 谢幕卡：他留的那一句印在剧照上，像一张明信片
                    l.ended && l.endCard && l.endCard.quote ? h("div", { "data-wk": "stamptheaterquote", style: { marginTop: 4, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: fs(11), lineHeight: 1.5, opacity: .95 } }, "「", (typeof transShow === "function" ? transShow(l.endCard.quote) : l.endCard.quote), "」") : null,
                    h("div", { style: { marginTop: 2, fontFamily: F_BODY, fontSize: fs(10.5), opacity: .75 } }, (l.ended ? "谢幕了" : "演到第 " + (l.rounds || []).length + " 轮") + " · " + n + " 拍"))); }),
              h("button", { "data-wk": "stamptheaternew", onClick: () => onTheater && onTheater(card), className: "shrink-0 active:opacity-70",
                style: { width: 150, minHeight: 168, borderRadius: 12, border: "1.5px dashed " + GOLD, color: GOLD, background: "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: F_BODY, fontSize: fs(12.5) } },
                h("span", { style: { fontSize: fs(22), lineHeight: 1 } }, "＋"), "接着演", h("span", { style: { fontSize: fs(10.5), color: P5 } }, "从这张卡开一条小剧场")))); })() : null,
        // 番外：跟时刻回廊一个样子（她 2026-10-27）：标题＋横线，一段一张横着往右滑，最后一张虚线框写新的
        isExCard && tx ? h(React.Fragment, null,
          h("div", { className: "flex items-center", style: { marginTop: 22, gap: 10 } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: GOLD } }, "✦ 番外"),
            h("div", { style: { flex: 1, height: 1, background: LINE } })),
          h("div", { "data-wk": "stampextras", className: "flex overflow-x-auto", style: { gap: 10, marginTop: 12, paddingBottom: 4, marginRight: -20, paddingRight: 20 } },
            (card.extras || []).map((x, i) => h("div", { key: x.id, "data-wk": "stampextra", className: "shrink-0", style: { position: "relative", width: 150, minHeight: 168, padding: "11px 12px", borderRadius: 12, border: "1px solid " + (x.text ? FRAME : "rgba(178,58,46,.4)"), background: "#FFF8E9", display: "flex", flexDirection: "column", gap: 5 } },
              h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: GOLD } }, String(i + 1).padStart(2, "0")),
              x.text ? h(React.Fragment, null,
                h("button", { "data-wk": "stampextrarow", onClick: () => setExOpen(x.id), className: "text-left active:opacity-70", style: { flex: 1 } },
                  h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13.5), color: P } }, (typeof transShow === "function" ? transShow(x.title || "番外") : x.title || "番外")),
                  h("div", { style: { marginTop: 4, fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.55, color: P7, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" } }, String(x.text).replace(/\s+/g, " ").slice(0, 80))),
                h(ExtraActs, { x, char, onSend: () => onExtraSend && onExtraSend(card, x), onRewrite: () => { onExtra && onExtra(card.id, x.id); toast("在重写这段番外，不扣券"); } }))
              : x.writing ? h("div", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(12), color: P5 } }, PT("他在写这段番外…"))
              : h("button", { onClick: () => onExtra && onExtra(card.id, x.id), className: "text-left active:opacity-70", style: { flex: 1, fontFamily: F_BODY, fontSize: fs(12), color: "#b23a2e" } }, "这段没写出来" + (x.err && x.err !== "没写出来" ? "（" + x.err + "）" : "") + "，点一下重写，不扣券"))),
            h("button", { "data-wk": "stampextranew", onClick: () => (C().load().extraTickets || 0) > 0 ? setExWish("") : setBuyOpen(true), className: "shrink-0 active:opacity-70",
              style: { width: 150, minHeight: 168, borderRadius: 12, border: "1.5px dashed " + COPPER, color: COPPER, background: "transparent", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontFamily: F_BODY, fontSize: fs(12.5) } },
              h("span", { style: { fontSize: fs(22), lineHeight: 1 } }, "＋"), "写一段新番外", h("span", { style: { fontSize: fs(10.5), color: P5 } }, "用一张番外券")))) : null),
      // 全屏看卡面：点空白处收起；满级 SSR 在这里戳——他的话固定在底下那个框里，不跟着手指跳
      full && url ? h("div", { "data-wk": "stampfull", className: "fixed inset-0 flex flex-col", onClick: () => setFull(false), style: { zIndex: 256, background: "rgba(20,18,14,.92)" } },
        h("div", { className: "flex-1 min-h-0 flex items-center justify-center", style: { padding: "calc(env(safe-area-inset-top) + 16px) 16px 8px" } },
          h("div", { style: { position: "relative", display: "inline-block", lineHeight: 0 } },
            h("img", { src: url, alt: "", onLoad: e => setFullWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.1), style: { display: "block", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100dvh - 190px)", width: "auto", height: "auto", borderRadius: 4, boxShadow: "0 0 0 3px #FFF8E9, 0 0 0 5px " + COPPER } }),
            // 放大了也放这一面的视频（她 2026-10-30）；左上角能切回看原图
            vMain && fullVid ? loopVid(vMain, { left: 0, top: 0, width: "100%", height: "100%", borderRadius: 4 }) : null,
            canPoke ? h("div", { "data-wk": "stamppoke", onClick: e => { e.stopPropagation(); poke(e); }, style: { position: "absolute", inset: 0, cursor: "pointer" } }) : null,
            vMain ? h("button", { "data-wk": "stampfullvid", onClick: e => { e.stopPropagation(); setFullVid(!fullVid); }, className: "active:opacity-60",
              style: { position: "absolute", left: 8, top: 8, padding: "3px 10px", minHeight: 30, lineHeight: 1.4, borderRadius: 999, background: "rgba(20,18,14,.55)", color: "#FFF8E9", border: "1px solid rgba(255,248,233,.5)", fontFamily: F_BODY, fontSize: fs(11) } },
              fullVid ? "看原图" : "▶ 看动起来的") : null)),
        // 横的原画（番外 CG）：「横过来看」整张转 90 度占满屏幕，手机横着拿看；点一下回来
        fullWide ? h("button", { "data-wk": "stamprotate", onClick: e => { e.stopPropagation(); setRot(true); }, className: "active:opacity-60", style: { position: "absolute", right: 14, top: "calc(env(safe-area-inset-top) + 14px)", padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(255,248,233,.6)", color: "#FFF8E9", fontFamily: F_BODY, fontSize: fs(12) } }, "⟲ 横过来看") : null,
        rot ? h("div", { "data-wk": "stamprotview", onClick: e => { e.stopPropagation(); setRot(false); }, className: "fixed inset-0", style: { zIndex: 2, background: "#000" } },
          h("img", { src: url, alt: "", style: { position: "absolute", left: "50%", top: "50%", width: "100dvh", height: "100vw", objectFit: "contain", transform: "translate(-50%, -50%) rotate(90deg)" } })) : null,
        // 画了好几面：全屏里左右箭头直接换（她 2026-10-27：不用退出全屏再换），底下小点标着是哪一面
        (() => { const sides = [["main", url1, "第一面"], ["solo", urlSolo, PT("他一个人")], ["duo", urlDuo, "你们俩"]].concat((card.extras || []).filter(x => x.img).map(x => ["ex:" + x.id, x.img, "番外「" + (x.title || "") + "」"])).filter(x => x[1]);   // 番外按 key 列进来：翻走了也翻得回来 if (sides.length < 2) return null;
          const k = Math.max(0, sides.findIndex(x => x[0] === side)), go = d => e => { e.stopPropagation(); setSay(null); setFullWide(false); setSide(sides[(k + d + sides.length) % sides.length][0]); };
          const arrow = (d, pos) => h("button", { "data-wk": "stampfullnav", onClick: go(d), className: "active:opacity-60", style: Object.assign({ position: "absolute", top: "42%", width: 36, height: 56, borderRadius: 8, background: "rgba(255,248,233,.16)", color: "#FFF8E9", fontSize: 26, lineHeight: "56px", textAlign: "center" }, pos) }, d < 0 ? "‹" : "›");
          return h(React.Fragment, null, arrow(-1, { left: 6 }), arrow(1, { right: 6 }),
            h("div", { "data-wk": "stampfullside", onClick: e => e.stopPropagation(), style: { textAlign: "center", marginBottom: 8, fontFamily: F_BODY, fontSize: fs(11), color: "rgba(255,248,233,.75)" } },
              sides.map((x, i) => h("span", { key: x[0], style: { display: "inline-block", width: 6, height: 6, margin: "0 3px", borderRadius: 9, background: i === k ? "#FFF8E9" : "rgba(255,248,233,.3)" } })), "  " + sides[k][2])); })(),
        h("div", { "data-wk": "stamppokesay", onClick: e => e.stopPropagation(), style: { margin: "0 16px calc(env(safe-area-inset-bottom) * 0.4 + 16px)", minHeight: 72, padding: "12px 16px", borderRadius: 14, background: "#FFF8E9", border: "1px solid " + COPPER, color: P, fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.7 } },
          canPoke ? (poking ? h("span", { style: { color: P5 } }, PT("他在想怎么回你…")) : say ? h(React.Fragment, null, h("div", { style: { fontSize: fs(10.5), color: COPPER, marginBottom: 2 } }, (char ? char.name : "") + (say.part === "head" ? " · 被戳了头" : say.part === "heart" ? " · 被戳了胸口" : " · 被戳了手")), typeof TransText === "function" ? h(TransText, { text: say.text, inline: true }) : say.text,
              h("button", { "data-wk": "stamppokevoice", onClick: e => { e.stopPropagation(); if (!speakPoke(say.text)) toast("要先在「设置」里配好语音"); }, style: { marginLeft: 6, fontSize: "0.9em", opacity: .7 } }, "🔊"))
            : h("span", { style: { color: P5 } }, PT("戳戳他：上面是头，中间是胸口，下面是手。点外面收起。")))
            : exSel ? h("span", { style: { color: P5 } }, "番外「" + (exSel.title || "") + "」。点外面或者「收起」。")
            : h("span", { style: { color: P5 } }, card.rarity === "SSR" ? "这张升满 " + cap + PT(" 级以后，点卡面能戳他（头、胸口、手）。点外面收起。") : "点外面收起。"),

          // 最底下一排：左边保存原图，右边（满级戳过的）换一批话
          h("div", { className: "flex items-center justify-between", style: { marginTop: 10, paddingTop: 8, borderTop: "1px dashed rgba(181,140,85,.35)" } },
            h("button", { "data-wk": "stampsaveimg", onClick: e => { e.stopPropagation(); const key = sideKey;
                (window.saveImgOriginal ? window.saveImgOriginal(key, (tx && tx.name) || "邮票卡面") : Promise.resolve(false)).then(ok => { if (!ok) toast("这张取不到原图"); }); },
              className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(11.5), color: GOLD, border: "1px solid " + GOLD, borderRadius: 999, padding: "3px 10px" } }, "保存原图"),
            (() => { const key = sideKey, on = (card.cover || card.face) === key;
              return h("button", { "data-wk": "stampsetcover", disabled: on, onClick: e => { e.stopPropagation(); setCover(key === card.face ? null : key); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(11.5), color: on ? P5 : COPPER, border: "1px solid " + (on ? "rgba(130,124,111,.4)" : COPPER), borderRadius: 999, padding: "3px 10px" } }, on ? "封面" : "改封面"); })(),
            h("button", { "data-wk": "stampfullclose", onClick: e => { e.stopPropagation(); setFull(false); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P5, border: "1px solid rgba(130,124,111,.4)", borderRadius: 999, padding: "3px 10px" } }, "收起"),
            canPoke && card[side === "duo" ? "pokesDuo" : side === "solo" ? "pokesSolo" : "pokes"] && !poking ? h("button", { "data-wk": "stamppokeredo", onClick: e => { e.stopPropagation(); poke("redo"); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(11.5), color: COPPER, border: "1px solid " + COPPER, borderRadius: 999, padding: "3px 10px" } }, "↻ 这一面换一批话") : null))) : null,
      // 换番外券：说清楚是干嘛的，一次挑换几张
      buyOpen ? (() => { const ink = C().load().ink, maxN = Math.max(0, Math.floor(ink / C().EXTRA_INK)), n = Math.min(Math.max(1, buyN), Math.max(1, maxN));
        return h("div", { "data-wk": "stampextrabuy", onClick: () => setBuyOpen(false), className: "fixed inset-0 flex items-center justify-center", style: { zIndex: 258, background: "rgba(20,18,14,.55)", padding: 24 } },
          h("div", { onClick: e => e.stopPropagation(), style: { width: "100%", maxWidth: 340, padding: "18px 18px 14px", borderRadius: 14, background: "#FFF8E9", border: "1px solid " + COPPER } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: P } }, "番外券"),
            h("div", { style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12.5), lineHeight: 1.7, color: P7 } }, PT("一张写一段番外：限定 SSR 故事外面的一段——结局之后的某一天、故事里没写到的那一晚，或者他那边没让你看到的部分。写的时候能点题，不填就由他挑。重写、写失败重来都不再扣券。")),
            h("div", { style: { marginTop: 8, fontFamily: F_BODY, fontSize: fs(12), color: P5 } }, "手上 " + exTk + " 张 · 印泥 " + ink + " · 一张 " + C().EXTRA_INK + " 印泥"),
            maxN > 0 ? h("div", { className: "flex items-center justify-center", style: { gap: 14, marginTop: 14 } },
              h("button", { onClick: () => setBuyN(Math.max(1, n - 1)), style: { width: 34, height: 34, borderRadius: 999, border: "1px solid " + COPPER, color: COPPER, fontSize: fs(18) } }, "−"),
              h("div", { style: { minWidth: 70, textAlign: "center", fontFamily: F_DISPLAY, fontSize: fs(20), color: P } }, n + " 张"),
              h("button", { onClick: () => setBuyN(Math.min(maxN, n + 1)), style: { width: 34, height: 34, borderRadius: 999, border: "1px solid " + COPPER, color: COPPER, fontSize: fs(18) } }, "+")) : h("div", { style: { marginTop: 14, textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: "#b23a2e" } }, "印泥还差 " + (C().EXTRA_INK - ink) + "，多聊聊就攒起来了"),
            h("div", { className: "flex justify-end", style: { gap: 10, marginTop: 16 } },
              h("button", { onClick: () => setBuyOpen(false), style: { padding: "6px 14px", fontFamily: F_BODY, fontSize: fs(12.5), color: P5 } }, "算了"),
              maxN > 0 ? h("button", { "data-wk": "stampextrabuygo", onClick: () => { let k = 0; for (let i = 0; i < n; i++) if (C().buyExtra()) k++; setBuyOpen(false); toast("换好了 " + k + " 张番外券"); }, style: { padding: "6px 16px", borderRadius: 999, background: COPPER, color: "#FFF8E9", fontFamily: F_BODY, fontSize: fs(12.5) } }, "用 " + n * C().EXTRA_INK + " 印泥换") : null))); })() : null,
      // 写新番外：先问想看什么（可以不填），再扣券
      exWish != null ? h("div", { "data-wk": "stampextrawish", onClick: () => setExWish(null), className: "fixed inset-0 flex items-center justify-center", style: { zIndex: 258, background: "rgba(20,18,14,.55)", padding: 24 } },
        h("div", { onClick: e => e.stopPropagation(), style: { width: "100%", maxWidth: 340, padding: "18px 18px 14px", borderRadius: 14, background: "#FFF8E9", border: "1px solid " + COPPER } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(16), color: P } }, "写一段新番外"),
          h("textarea", { value: exWish, onChange: e => setExWish(e.target.value.slice(0, 200)), rows: 3, placeholder: PT("想看什么？比如「结局之后的某一天」「那天他那边是什么样」。不填就由他挑"),
            style: { marginTop: 10, width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(181,140,85,.45)", background: "#fffaf0", fontFamily: F_BODY, fontSize: fs(13), color: P, resize: "none" } }),
          h("div", { className: "flex justify-between items-center", style: { marginTop: 10 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P5 } }, "用一张番外券 · 还有 " + exTk + " 张"),
            h("div", { className: "flex", style: { gap: 8 } },
              h("button", { onClick: () => setExWish(null), style: { padding: "5px 12px", fontFamily: F_BODY, fontSize: fs(12), color: P5 } }, "算了"),
              h("button", { onClick: () => { if (Date.now() - _exTapTs < 2000) return; _exTapTs = Date.now(); const s0 = C().load(); if (!(s0.extraTickets > 0)) { setExWish(null); setBuyOpen(true); return; } s0.extraTickets--; C().save(s0); onExtra && onExtra(card.id, null, exWish.trim()); setExWish(null); toast(PT("用了一张番外券，他在写")); }, className: "active:opacity-70",
                style: { padding: "5px 14px", borderRadius: 999, background: COPPER, color: "#FFF8E9", fontFamily: F_BODY, fontSize: fs(12) } }, "写这一段"))))) : null,
      // 番外像剧情一样一句一句播（她 2026-10-27）：背景用番外插图，没画就用卡面；老的整段番外按段落拆成旁白
      // 「⋯」那一单：重画、改卡面描述、动起来、画别的面、重写整张
      moreOpen && tx ? (() => { const close = () => { setMoreOpen(false); setReArm(false); };
        const rows = [];
        if (card.face && !(exSel && !exSel.img)) rows.push([{ "data-wk": "stampredraw" }, (exSel ? exDrawing : drawing) ? "重画着…" : "↻ 照原来的描述重画这一面", "花一次生图", () => { close(); exSel ? onExtraDraw && onExtraDraw(card.id, exSel.id) : onDraw(card.id, side !== "main", side !== "main" ? side : undefined); }]);
        if (curImg) rows.push([{ "data-wk": "stamphideface" }, curHidden ? "显示卡面图" : "不显示卡面图", curHidden ? "收起的图还在，点了就回来" : "这一面回到文字卡，图不删", () => { close();
          const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { hiddenImgs: curHidden ? (c.hiddenImgs || []).filter(k => k !== curImg) : (c.hiddenImgs || []).concat([curImg]) }) : c); C().save(st0);
          toast(curHidden ? "卡面图回来了" : "这一面先不显示图了"); }]);
        rows.push([{ "data-wk": "stampshotedit" }, "✎ 改卡面描述", "不花调用，卡上的字不动", () => { close(); setShotDraft(String(tx.shot || "")); }]);
        rows.push([{ "data-wk": "stampreshot" }, reshotBusy ? "在重写卡面描述…" : "只重写卡面描述", "花一次调用，卡上的字不动", async () => { close(); if (!onReshot) return; setReshotBusy(true); try { const ok = await onReshot(card); toast(ok ? "卡面描述换好了，点重画就照新的画" : "没写出来，再试一次"); } catch (e) { toast("没写出来：" + String(e && e.message || e).slice(0, 40)); } setReshotBusy(false); }]);
        if (card.rarity === "SSR" && sideKey && window.VideoApi && !(card.videoBusy && vidRunning[card.id])) rows.push([{ "data-wk": "stampvideo" }, vSlot ? "↻ 重新让这一面动起来" : "▶ 让这一面动起来", "花一次视频生成", () => { close(); runStampVideo(card, toast, true, side, sideKey); }]);
        if (!card.writing || stale) rows.push([{ "data-wk": "stamprewrite" }, reArm ? "再点一次：原来的文字会被换掉" : "✎ 重写这张卡（文字和分镜）", "花一次调用", () => { if (!reArm) { setReArm(true); return; } close();
          const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { seen: {}, pokes: null, pokesSolo: null, pokesDuo: null }) : c); C().save(st0);
          onRewrite(card); toast("在重写这张：文字、分镜都换新的，写好以后点「重画」让卡面也跟上"); }, true]);
        // 带一句方向重写（她 2026-12-15：「每次出框也很烦」）：平时照上面那行直接重写；想指定才点这行，写的那句只管这一次
        if (!card.writing || stale) rows.push([{ "data-wk": "stamprewritedir" }, "✎ 带一句方向重写", "写一句想要的方向，只管这一次；花一次调用", () => { close();
          requestAppPrompt("带一句方向重写", "想让这张往哪儿写（比如换个季节、写他吃醋）。只管这一次重写，原来的文字会被换掉。", "", v => { const dir = String(v || "").trim(); if (!dir) return;
            const st0 = C().load(); st0.cards = st0.cards.map(c => c.id === card.id ? Object.assign({}, c, { seen: {}, pokes: null, pokesSolo: null, pokesDuo: null }) : c); C().save(st0);
            onRewrite(Object.assign({}, card, { reDir: dir })); toast("在照这个方向重写，写好以后点「重画」让卡面也跟上"); }, "重写"); }]);
        return h("div", { "data-wk": "stampmoresheet", onClick: close, className: "fixed inset-0 flex items-end", style: { zIndex: 250, background: "rgba(20,18,14,.4)" } },
          h("div", { onClick: e => e.stopPropagation(), style: { width: "100%", padding: "8px 0 calc(env(safe-area-inset-bottom) + 10px)", background: "#FFF8E9", borderRadius: "16px 16px 0 0" } },
            rows.map(r => h("button", { key: r[1], ...r[0], onClick: r[3], className: "w-full text-left flex items-center active:opacity-70", style: { padding: "13px 20px", borderBottom: "1px solid rgba(47,42,34,.07)", gap: 10 } },
              h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: fs(14), color: r[4] && reArm ? "#b23a2e" : P } }, r[1]), h("span", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P5 } }, r[2]))),
            h("button", { onClick: close, className: "w-full active:opacity-70", style: { padding: "13px 0 4px", fontFamily: F_BODY, fontSize: fs(13), color: P5 } }, "取消"))); })() : null,
      exOpen && (card.extras || []).find(x => x.id === exOpen && x.text) ? (() => { const x = card.extras.find(e => e.id === exOpen);
        const beats = Array.isArray(x.beats) && x.beats.length ? x.beats : String(x.text).split(/\n+/).map(t0 => t0.trim()).filter(Boolean).map(t0 => ({ who: "narr", text: t0 }));
        const f2 = Object.assign({}, card.faceAlt ? { [card.faceAltMode || "solo"]: card.faceAlt } : {}, card.faces || {});
        const bgOpts = [["ex", "这段番外", x.img], ["main", "第一面", card.face], ["solo", PT("他一个人"), f2.solo], ["duo", "你们俩", f2.duo]].concat((card.extras || []).filter(y => y.id !== x.id && y.img).map(y => ["ex:" + y.id, "番外「" + (y.title || "") + "」", y.img]));
        const pc = Object.assign({}, card, { face: x.img || card.face, faceAlt: null, faces: x.img ? { solo: card.face } : {}, bgOpts, bgKey: "exBg_" + x.id, storyBg: card["exBg_" + x.id] || (x.img ? "ex" : "main"), storyAt: null, text: Object.assign({}, card.text, { name: x.title || "番外", sections: [{ id: "ex_" + x.id, lv: 1, title: x.title || "番外", beats, choices: [], end: true, extra: true }] }) });
        return h(StoryReader, { t, card: pc, char, meName, lv: 99, start: "ex_" + x.id, noResume: true, onSeen: () => {}, onClose: () => setExOpen(null) }); })() : null,
      story && tx ? h(StoryReader, { t, card, char, meName, lv, start: typeof story === "string" && story !== "his" ? story : null, inner: story === "his" ? tx.inner : null, onSeen: markSeen, onClose: () => setStory(false) }) : null);
  }

  // 他的一周：按天算。每天抽到的 R 只取一张当「那天的一刻」——默认那天第一张写好的，她可以换；攒够七个不同的日子算一周
  const dayOf = ts => { const d = new Date(ts || 0); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function weekDays(st, charId) {
    const pick = ((st.opt || {}).weekPick || {})[charId] || {}, by = {};
    (st.cards || []).filter(c => c.charId === charId && c.rarity === "R" && c.text && !c.dupe).sort((x, y) => (x.ts || 0) - (y.ts || 0))
      .forEach(c => { const k = dayOf(c.ts); (by[k] = by[k] || []).push(c); });
    return Object.keys(by).map(k => ({ day: k, ts: by[k][0].ts, card: by[k].find(c => c.id === pick[k]) || by[k][0], n: by[k].length, all: by[k] })).sort((a, b) => a.ts - b.ts);
  }
  // 「他的一周」里那枚小邮票：画了卡面就是卡面缩略图；没画就印卡名第一个字，底下一层淡淡的斜纹
  function WeekThumb({ card, size }) {
    const url = useIdbImgUrl(card && card.face);
    const w = size || 44, hh = Math.round(w * 1.3), col = card.kind === "bday" ? "#8a3a4a" : card.kind === "if" ? "#B58C55" : "#577767";
    return h("div", { style: { flexShrink: 0, width: w, height: hh, padding: 3, background: "radial-gradient(circle at 3px 3px, transparent 2.2px, #fbf6ea 2.6px) -3px -3px / 6px 6px", filter: "drop-shadow(0 1px 2px rgba(57,56,47,.2))" } },
      h("div", { style: { width: "100%", height: "100%", border: "1px solid " + col, background: url ? "#222 center/cover no-repeat url(" + url + ")" : "repeating-linear-gradient(135deg, " + col + "14 0 2px, transparent 2px 7px), #F6EEDC",
        display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: Math.round(w * 0.42), color: col } }, url ? null : String((card.text && card.text.name) || "·").slice(0, 1)));
  }
  // 每期限时主题一套颜色：[海报底色, 字和边的亮色]。新的一期加一行，海报、左边小邮票、邮戳圈都跟着变（她 2026-10-27：「为啥每次都要截图才去补」）
  // 2027 全年那 21 期（2026-12-26）各配一对底色和亮色；这一行别折（测试按一行读）
  const LIM_TONE = { autumn: ["#4a2e1c", "#d9a25a"], onsen: ["#1f3a44", "#9fd0d6"], xmas: ["#1d3a2c", "#e3b65c"], newyear: ["#1f2a44", "#d8c7f0"], spring: ["#7a1f1a", "#f3c766"],     valentine: ["#3a1420", "#e8c4a8"], circus: ["#3e1a1a", "#e2c27a"], whiteday: ["#43405e", "#f4f1ea"], heian: ["#3d2a3a", "#e9b9c9"], aprilfool: ["#2b3a52", "#f6d365"], rain: ["#2a3a46", "#a9c3d1"], travel: ["#3a3324", "#e8c98f"], "520": ["#5c1a2b", "#ff8fa8"], duanwu: ["#1f3a2a", "#c6e0a3"], grad: ["#1f2b44", "#e4c77d"], sea: ["#123a4a", "#9fe0e6"], matsuri: ["#2a1a3a", "#ffb36b"], qixi: ["#1e2250", "#e7c8f5"], racing: ["#1a1a1a", "#e8473a"], midautumn: ["#2a2240", "#f3d98a"], magic: ["#24204a", "#c9b6ff"], cyber: ["#140f2a", "#3ff0e0"], firstsnow: ["#2c3644", "#eef3f8"], youth: ["#21405a", "#bfe3f2"], halloween27: ["#2a1f4a", "#c8b8f0"], xmas27: ["#4a1420", "#e6c27a"] };
  // 时间线卡（群里 2026-10-29「除了 if 卡也可以调节时间线」）：同一个他，换一个时间点
  const TIME_ZH = { before: "认识你之前", early: "刚认识那阵子", later1: "一年后", laterN: "几年后" };
  function StampBookApp(props) {
    const t = useTheme();
    // 卡册分批画（她 2026-12-03 起分批；2026-12-05「100 吧，然后可以按钮试试」）：先画 100，底下一颗按钮再摆 100——
    //   原来滑到底自动接着摆，滑得多了照样越攒越多；换筛选就回到头 100 张
    const ALBUM_PG = 100;
    const [pgN, setPgN] = useState(ALBUM_PG);
    const { characters, onBack, onWrite, onDraw, toast, meName } = props;
    const [st, setSt] = useState(() => C().load());
    // 从聊天里点「接受，开打」「再打一把」进来：直接开对局页，带着对手和彩头
    const [entry] = useState(() => window.StampNavigation.consume());
    const duelPreset = entry.preset;
    const [tab, setTab] = useState(entry.tab);
    const [pool, setPool] = useState("mix");
    const [pick, setPick] = useState(() => (C().load().opt.mixPick) || null);   // 大混池勾的人
    const imgPick = useImgPick();   // 长按一枚进多选、存进相册（components.js 那份公共的）
    const [charId, setCharId] = useState((characters[0] || {}).id);
    const [show, setShow] = useState(null);
    const [open, setOpen] = useState(entry.cardId);   // 从小剧场退回来：直接打开那张卡
    const [albumChar, setAlbumChar] = useState("all");
    const [albumRar0, setAlbumRar] = useState("all");
    // 「没看过」只在测试券开着时有（她 2026-12-16「测试模式能不能稀有度那里也能 filter 没看过的」）：测试关了就回到全部
    const albumRar = albumRar0 === "unread" && !((C().load().opt || {}).testInf) ? "all" : albumRar0;
    const [albumTheme, setAlbumTheme] = useState("all");   // 主题：日常 / 生日 / 你的生日 / IF 各主题
    useEffect(() => { setPgN(ALBUM_PG); }, [albumChar, albumRar, albumTheme]);   // 换筛选：回到头 100 张
    const [albumPick, setAlbumPick] = useState("");        // 正弹着哪一个下拉：who / rar / theme
    const [week, setWeek] = useState(false);
    const [wkOpen, setWkOpen] = useState("");   // 「他的一周」里展开了哪一天的其他几张   // 他的一周：同一个人写好的 R 每攒够七张，按时间排成一页（第几周）   // 全部 / SSR / SR / R / bad（没写好）
    const [gotNote, setGotNote] = useState([]);
    const [cfg, setCfg] = useState(false);
    const [giftOpen, setGiftOpen] = useState(false);
    const testTap = useRef({ n: 0, t: 0 });
    const [begging, setBegging] = useState(false), [begLine, setBegLine] = useState("");
    const [paintDraft, setPaintDraft] = useState(null);
    const albumY = useRef(0), albumIds = useRef([]);
    const [meltSel, setMeltSel] = useState(null), [meltArm, setMeltArm] = useState(false);
    // 多选重写写好的卡（她 2026-11-02）：同一个人的 R、SR 每十张一次调用，SSR 一张一次
    const [reSel, setReSel] = useState(null), [reAllArm, setReAllArm] = useState(false); const [orphArm, setOrphArm] = useState(false);   // 熔 R 卡：null＝没在挑；数组＝挑中的   // 册子当前那一排（筛过的、照显示顺序），卡页左右滑照它走   // 册子翻到哪儿：点开一张看完回来，停在原来那儿（群里 2026-10-27：每次都跳回最上面）
    useEffect(() => { const f = () => setSt(C().load()); window.addEventListener("stamps-change", f); return () => window.removeEventListener("stamps-change", f); }, []);
    // 早先写的卡里带着「(R)」「(SR)」的，打开邮票册时洗一遍存回去（只动带标记或错栏的那几张）
    useEffect(() => { try { const st0 = C().load(); let n = 0;
      // 早先抽的限时卡补上 series 和年份（往年同系列靠它找）
      st0.cards = st0.cards.map(c => { if (!c.limited || c.series) return c; const L = (C().LIMITED || []).find(x => x.id === c.limited); n++; return Object.assign({}, c, { series: (L && L.series) || c.limited, limYear: L ? new Date(Date.parse(L.from)).getFullYear() : undefined }); });
      // 早先写坏的：该是一段字的栏被写成了对象（SR「开头」「接着」全空），洗成字
      st0.cards = st0.cards.map(c => { if (!c.text || c.rarity === "SSR") return c; const bad = ["open", "rest", "sequel", "hidden", "his", "line", "narration", "thought", "real", "sound", "back"].some(k => c.text[k] && typeof c.text[k] === "object"); if (!bad) return c; n++; return Object.assign({}, c, { text: C().cleanText(c.text, c.rarity) }); });
      st0.cards = st0.cards.map(c => { if (!c.text || c.rarity === "SSR" && !/[（(]\s*S?S?R\s*[）)]/.test(JSON.stringify(c.text))) return c; const t2 = C().cleanText(c.text, c.rarity); if (JSON.stringify(t2) === JSON.stringify(c.text)) return c; n++; return Object.assign({}, c, { text: t2 }); });
      // 只有卡名、正文空着的卡（线路截断那次存下来的，她 2026-12-12）：标出原因，好让「一起重写」认得出、卡上显示原因。
      //   卡名和画面描述留着不清（她 2026-12-14「改吧」：原来整份清掉，图上压着的卡名也跟着没了）；重写时整份换掉
      if (C().hasBody) st0.cards = st0.cards.map(c => { if (!c.text || c.writing || c.err || C().hasBody(c.text, c.rarity)) return c; n++; return Object.assign({}, c, { err: "这一张只写出了卡名，正文是空的，点一下重写" }); });
      if (n) C().save(st0); } catch (e) {} }, []);
    useEffect(() => { const got = C().grantOnOpen(Date.now(), characters.map(c => { const w = c.birthday ? C().bdayWindow(c.birthday, Date.now(), c.id) : null; return w ? { id: c.id, name: c.remark || c.name, year: w.year } : null; }).filter(Boolean)
      .concat((props.myBdays || []).map(m => { const w = m.birthday ? C().bdayWindow(m.birthday, Date.now(), "me_" + m.id) : null; return w ? { id: "me_" + m.id, name: "你（" + (m.name || "你") + "）", year: w.year } : null; }).filter(Boolean)),
      (() => { const lp = ((C().load().opt || {}).limPick || []).filter(id => characters.some(c => c.id === id)); return lp.length || characters.length; })()); if (got.length) { setGotNote(got); setSt(C().load()); } }, []);
    // 测试券开着：把下一期还没开的限定池也摆出来，先试味道（不送它的券，抽的时候走测试券）
    // 测试模式里每一期都能挑来试（她 2026-11-28「开了测试再选以前哪个池子」）：往期、这一期、往后的，照日子排；平时照旧只有正开着的那几期
    // 测试模式里挑几期来试（她 2026-11-28「在设置里选，可以多选，不然全摆出来不好找」）：设置里勾的那几期＋正开着的，照日子排
    const lims = st.opt && st.opt.testInf && C().allLimited
      ? C().allLimited().filter(L => (st.opt.testLims || []).indexOf(L.id) >= 0 || C().activeLimited(Date.now()).some(x => x.id === L.id)).sort((a, b) => Date.parse(a.from) - Date.parse(b.from))
      : C().activeLimited(Date.now());
    // 生日池：他生日前 14 天出现，生日后留 7 天；保底和求情按「这个人这一年」单独记
    const bds = characters.map(c => { const w = c.birthday ? C().bdayWindow(c.birthday, Date.now(), c.id) : null; return w ? { char: c, win: w, key: c.id + "_" + w.year } : null; }).filter(Boolean)
      // 她自己的生日池：每张面具一个，抽的是认这张面具的那几个人；卡都是你们俩的
      .concat((props.myBdays || []).map(m => { const w = m.birthday ? C().bdayWindow(m.birthday, Date.now(), "me_" + m.id) : null; const ids = (m.charIds || []).filter(id => characters.some(c => c.id === id));
        return w && ids.length ? { char: { id: "me_" + m.id, name: m.name || "你", remark: m.name || "你", avatar: m.avatar }, win: w, key: "me_" + m.id + "_" + w.year, mine: true, maskId: m.id, charIds: ids } : null; }).filter(Boolean))
      // 纪念日池（她 2026-10-26）：情侣空间里跟他的纪念日，前 14 天出现、后留 7 天；只抽他一个人，每一张都是你们俩
      .concat((props.annivs || []).map(a => { const c = characters.find(x => x.id === a.charId), w = c && a.md ? C().bdayWindow(a.md, Date.now(), "an_" + a.id) : null;
        return w ? { char: c, win: w, key: "an_" + a.id + "_" + w.year, pid: "an_" + a.id, anniv: { id: a.id, name: a.name || "纪念日", since: a.since || 0, days: a.days || 0, n: a.since ? w.year - new Date(a.since).getFullYear() : 0 } } : null; }).filter(Boolean));
    const bd = pool.indexOf("bd:") === 0 ? bds.find(b => "bd:" + (b.pid || b.char.id) === pool) : null;
    const lim = pool.indexOf("lim:") === 0 ? lims.find(L => "lim:" + L.id === pool) : null;
    // 记着的池没了（限时那一期结束、生日窗口过了）：退回大混池，别让抽卡从一个不存在的池里抽（她 2026-11-30 崩在 cur.lim.hook）
    if (pool !== "mix" && pool !== "char" && !bd && !lim) setPool("mix");
    const opt = st.opt || {};
    const setOpt = p => { const s = C().load(); s.opt = Object.assign({}, s.opt, p); C().save(s); };
    const mixIds = (pick && pick.length ? pick : characters.map(c => c.id)).filter(id => characters.some(c => c.id === id));
    // 主题两格打字时只改本地，离开输入框再存（施工规则/typing-hot-path.md：每个字不同步写大仓库）
    const [thDraft, setThDraft] = useState(null), [thLineDraft, setThLineDraft] = useState(null);
    useEffect(() => { setThDraft(null); setThLineDraft(null); }, [charId]);
    const charTheme = thDraft != null ? thDraft : ((opt.charTheme || {})[charId] || "");
    const charThemeLine = thLineDraft != null ? thLineDraft : ((opt.charThemeLine || {})[charId] || "");
    const ifMode = opt.ifMode || "random";
    const [libEdit, setLibEdit] = useState(null);   // 主题库里正在改的那一个
    const charTime = (opt.charTime || {})[charId] || "now", charTimeText = ((opt.charTimeText || {})[charId] || "").trim();   // 自己写的时间（她 2026-10-30）
    const timeZh = k => k === "custom" ? (charTimeText || "自己写的时间") : TIME_ZH[k];
    const [ttDraft, setTtDraft] = useState(null);
    // 限时池：跟角色池一样能单挑一个人抽；不挑就是勾了的人（不勾＝所有人）里随机
    const limIds = (opt.limPick && opt.limPick.length ? opt.limPick : characters.map(c => c.id)).filter(id => characters.some(c => c.id === id));
    const mbOne = bd && bd.mine && bd.charIds.includes((opt.limOne || {})["me:" + bd.maskId]) ? opt.limOne["me:" + bd.maskId] : "";   // 她的生日池：可以只抽一个人
    const limOne = lim && (opt.limOne || {})[lim.id] && limIds.includes(opt.limOne[lim.id]) ? opt.limOne[lim.id] : "";

    // 求情：他回一句话（花一次调用），回到了就记下，下一张一定出
    const doBeg = async () => {
      if (!bd || begging) return; setBegging(true);
      try { const line = props.onBeg ? await props.onBeg(bd.char) : ""; if (line) { C().markBeg(bd.key); setBegLine({ who: bd.char.remark || bd.char.name, line: line }); } else toast("他没回上来，再试一次"); }
      catch (e) { toast("他没回上来：" + String(e && e.message || e).slice(0, 40)); }
      setBegging(false);
    };
    // 手上两种券都有时，这个池子这次用哪种：她点过就记在 opt.tkPref[池子]；没点过＝先用生日券、纪念日券
    const bothTk = C().bdTicketCount(st) > 0 && st.tickets > 0 && !opt.testInf, useTen = bothTk && (opt.tkPref || {})[pool] === "ten";
    const bdPool = bd ? (bd.mine ? "mybday" : bd.anniv ? "anniv" : "bday") : "";
    const doPull = async (n, ticket) => {
      const s = C().load();
      if (pool === "char" && charTime === "custom" && !charTimeText) { toast("先把时间写上，比如「高三那年」「十年后」"); return; }
      if (pool === "char" && !charTheme.trim() && charTime === "now") { toast("先给 TA 写一个主题，或者在卡池设置里挑一个时间"); return; }
      if (pool === "char" && (thDraft != null || thLineDraft != null)) s.opt = Object.assign({}, s.opt, { charTheme: Object.assign({}, s.opt.charTheme, { [charId]: charTheme }), charThemeLine: Object.assign({}, s.opt.charThemeLine, { [charId]: charThemeLine }) });
      const pool0 = bd ? (bd.mine ? (mbOne ? [mbOne] : bd.charIds) : [bd.char.id]) : pool === "mix" ? mixIds : pool === "char" ? [charId] : (lim ? (limOne ? [limOne] : limIds) : []);
      if (!pool0.length) { toast("先挑几个角色"); return; }
      const how = opt.testInf ? "test" : C().pay(s, n, ticket, bd && (bd.mine || bd.anniv) ? bd.key : null, useTen);   // 测试券：她自己试味道用，藏在设置里连点七下「规则」
      if (!how) { toast("邮资不够：单抽 " + C().PRICE_ONE + "，十连 " + C().PRICE_TEN + "。多聊聊天就攒起来了"); return; }
      const now = Date.now(), cards = [];
      for (let i = 0; i < n; i++) {
        const rar = bd ? C().rollRarity(s, { bday: bd.key, isDay: bd.win.isDay }) : C().rollRarity(s, lim ? null : { ssrRate: opt.ssrRate });
        // 出了 SSR、池里又不止一个人：八成落到这池里 SSR 最少的人身上（限定池一期一人一张，免得老抽到重复；大混池先补齐、再补张数少的）
        let cid = pool0[Math.floor(Math.random() * pool0.length)];
        if (rar === "SSR" && pool0.length > 1) {
          const have = id => s.cards.concat(cards).filter(x => x.rarity === "SSR" && !x.dupe && x.charId === id && (lim ? x.limited === lim.id : bd ? (x.pool === bdPool && x.bdDay === bd.win.day) : pool === "mix" ? x.pool === "mix" : true));
          // 谁在这池里的 SSR 最少就先补谁（都有了以后也一样：先补张数少的）
          const cnt = {}; pool0.forEach(id => { cnt[id] = have(id).length; });
          const least = Math.min.apply(null, pool0.map(id => cnt[id])), fresh = pool0.filter(id => cnt[id] === least);
          if (fresh.length && Math.random() < 0.8) cid = fresh[Math.floor(Math.random() * fresh.length)];
        }
        const card = { id: uid(), ts: now + i, rarity: rar, charId: cid, lv: 1, pool: bd ? bdPool : pool === "char" ? "char" : lim ? "limited" : "mix",
          kind: bd ? bdPool : pool === "mix" ? "daily" : "if", writing: !opt.holdWrite, writingTs: now, unread: true };
        if (pool === "char") Object.assign(card, { theme: charTheme.trim().slice(0, 40), themeLine: charThemeLine.slice(0, 200), ifMode }, charTime !== "now" ? Object.assign({ timeAt: charTime }, charTime === "custom" ? { timeText: charTimeText.slice(0, 40) } : {}) : {}, !charTheme.trim() ? { kind: "time" } : {});
        if (bd) Object.assign(card, { bdDay: bd.win.day }, bd.mine ? { maskId: bd.maskId } : {}, bd.anniv ? { annivId: bd.anniv.id, annivName: bd.anniv.name, annivN: bd.anniv.n } : {});
        if (lim) Object.assign(card, { theme: lim.name, themeLine: lim.line, themeLook: lim.look || "", limited: lim.id, series: lim.series || lim.id, limYear: new Date(Date.parse(lim.from)).getFullYear(), ifMode });
        // 限定（限时池一期、生日池一年）每人只有一张 SSR：再抽到就是重复，不写新卡，折成印泥
        const same = rar === "SSR" && (lim || bd) ? s.cards.concat(cards).find(x => x.rarity === "SSR" && !x.dupe && x.charId === cid && (lim ? x.limited === lim.id : x.pool === bdPool && x.bdDay === bd.win.day && (!bd.mine || x.maskId === bd.maskId) && (!bd.anniv || x.annivId === bd.anniv.id))) : null;
        if (same) { s.ink += C().DUPE_INK; cards.push(Object.assign({}, same, { id: uid(), ts: now + i, dupe: true, dupeOf: same.id })); continue; }
        cards.push(card);
      }
      const fresh = cards.filter(c => !c.dupe);
      s.cards = s.cards.concat(fresh);
      C().save(s); setSt(s);
      setShow(cards);
      if (cards.length > fresh.length) { toast("有 " + (cards.length - fresh.length) + " 枚重复的限定 SSR，折成了 " + (cards.length - fresh.length) * C().DUPE_INK + " 印泥，原来那张多一段番外");
        cards.filter(c => c.dupe && c.dupeOf).forEach(c => props.onExtra && props.onExtra(c.dupeOf)); }
      // 动画放着的时候就开始写；挑了「抽到就画」的，写完接着画
      // 「抽完再写」开着：先空着，标一下是攒着的（卡册那颗键就说「一起写」不说「重写」）
      //   writing 也落掉（她 2026-12-04「开了抽完再写为啥还是直接就开写」）：新卡带着 writing 生下来，攒着的卡面上三分钟里都显示「在写」
      if (fresh.length && opt.holdWrite) { const ids = new Set(fresh.map(c => c.id)); const s2 = C().load(); s2.cards = s2.cards.map(c => ids.has(c.id) ? Object.assign({}, c, { held: true, writing: false }) : c); C().save(s2); setSt(s2); toast("先不写，抽完回卡册点「一起写」"); }
      else if (fresh.length) Promise.resolve(onWrite(fresh)).then(() => {
        if (!opt.autoDraw) return;
        fresh.reduce((p, c) => p.then(() => onDraw(c.id)), Promise.resolve());
      });
    };
    // 常驻池照设置里那一档的保底数（她 2027-01-02「选了20% 然后我抽了33张都没有」：原来哪个池都写着 60 抽保底，看不出那个选项管不管这一池）
    const ssrLv = C().ssrLevelOf(lim ? 0 : opt.ssrRate), ssrLeft = ssrLv.hard - (st.sinceSSR || 0);
    const chip = (on, label, onClick, key) => h("button", { key, onClick, "data-on": on ? "1" : "0", className: "active:opacity-70 shrink-0",
      style: { padding: "7px 12px", borderRadius: 6, border: "1px solid " + (on ? "#2f5d4a" : "rgba(47,42,34,.22)"), background: on ? "#2f5d4a" : "rgba(47,42,34,.06)", color: on ? "#15121f" : "rgba(47,42,34,.8)", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, label);
    const charOf = id => characters.find(c => c.id === id);
    // 挑人：头像一格一格，勾上的金框加一个小勾；一个都不勾＝所有人
    const peoplePick = (sel, onToggle) => h("div", { "data-wk": "stamppeople", className: "grid", style: { gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: "12px 8px", marginTop: 10 } },
      characters.map(c => { const on = sel.includes(c.id);
        return h("button", { key: c.id, "data-on": on ? "1" : "0", onClick: () => onToggle(c.id, on), className: "flex flex-col items-center active:opacity-70", style: { gap: 5, minWidth: 0 } },
          h("div", { style: { position: "relative", borderRadius: 14, padding: 2, border: "2px solid " + (on ? "#2f5d4a" : "transparent"), opacity: on || !sel.length ? 1 : .45 } },
            h(Avatar, { character: c, size: 46, radius: 10 }),
            on ? h("span", { style: { position: "absolute", right: -5, bottom: -5, width: 18, height: 18, borderRadius: 999, background: "#2f5d4a", color: "#15121f", fontSize: 11, lineHeight: "18px", textAlign: "center", fontWeight: 700 } }, "✓") : null),
          h("div", { style: { maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: on ? "#2f5d4a" : "rgba(47,42,34,.75)" } }, c.remark || c.name)); }));
    if (open) { const card = (st.cards || []).find(c => c.id === open) || null; if (card) return h(CardPage, { key: card.id, onSwipe: d => { const ids = albumIds.current, k = ids.indexOf(card.id); if (k < 0) return; const nx = ids[k + d]; if (nx) setOpen(nx); else toast(d > 0 ? "已经是最后一张了" : "已经是第一张了"); }, t, card, char: charOf(card.charId), meName: props.meNameFor ? props.meNameFor(card.charId) : meName, onBack: () => setOpen(null), onDraw, onRewrite: c => onWrite([c]), toast, onPoke: (c, sd) => props.onPoke ? props.onPoke(c, sd) : null, onInner: c => props.onInner ? props.onInner(c) : null, onExtra: (id, xid, wish) => props.onExtra ? props.onExtra(id, xid, wish) : null, onExtraSend: (c, x) => props.onExtraSend && props.onExtraSend(c, x), onTheater: c => props.onTheater && props.onTheater(c), onReshot: c => props.onReshot ? props.onReshot(c) : null, onTheaterLine: id => props.onTheaterLine && props.onTheaterLine(id, card.id), onExtraDraw: (id, xid) => props.onExtraDraw ? props.onExtraDraw(id, xid) : null,
      onSend: c => { props.onSend && props.onSend(c); }, onCanon: c => { props.onCanon && props.onCanon(c); } }); }

    const isBad = c => !c.text && (!c.writing || C().writeStale(c));
    const byChar = (st.cards || []).filter(c => albumChar === "all" || c.charId === albumChar);
    const themeOf = c => c.kind === "if" ? (c.theme || "IF") : c.kind === "bday" ? "生日" : c.kind === "mybday" ? "你的生日" : c.kind === "anniv" ? "纪念日" : c.kind === "time" ? (c.timeText || TIME_ZH[c.timeAt] || "别的时间") : "日常";
    const album = byChar.filter(c => (albumRar === "all" || (albumRar === "bad" ? isBad(c) : albumRar === "unread" ? !!(c.unread && c.text) : albumRar === "extra" ? (c.extras || []).some(x => x.text) : c.rarity === albumRar)) && (albumTheme === "all" || themeOf(c) === albumTheme)).slice().reverse();
    if (tab === "album") albumIds.current = album.map(c => c.id);
    // ── 卡池页像乙游那样：一整张大海报（一枚放大的邮票），左边一列小邮票换池，底下两颗大键；其余设置收进「⋯」 ──
    const NIGHT = "#15121f", PAPER = "#f4ecda", GOLD = "#e3b65c";
    const pools = [{ key: "mix", zh: "大混池", tag: "常驻 · 日常卡" }, { key: "char", zh: "角色池", tag: "常驻 · IF 卡" }]
      .concat(bds.map(b => ({ key: "bd:" + (b.pid || b.char.id), zh: (b.char.remark || b.char.name) + (b.anniv ? "「" + b.anniv.name + "」" : "的生日"), tag: b.anniv ? "纪念日 · 你们俩" : "生日 · 日常卡", bd: b })))
      .concat(lims.map(L => ({ key: "lim:" + L.id, zh: L.name, tag: "限时 · IF 卡", lim: L })));
    const cur = pools.find(p => p.key === pool) || pools[0];
    // 记着的那个池已经没了（限时那一期结束、生日窗口过了）就当作在看 cur：下面全按 poolK 判，不然开场白还按旧池去找、整页崩（她 2026-11-30 cur.lim.hook）
    const poolK = cur.key;
    const charNow = charOf(charId);
    const faces = bd ? (bd.mine ? (mbOne ? [mbOne] : bd.charIds).map(charOf).filter(Boolean) : [bd.char]) : poolK === "mix" ? mixIds.map(charOf).filter(Boolean) : poolK === "char" ? (charNow ? [charNow] : []) : (limOne ? [charOf(limOne)] : limIds.map(charOf)).filter(Boolean);
    // 生日池每人一点自己的颜色：有人设色用人设色，没有就按 id 算一个色相；只动海报里的辅助色，齿孔和版式不变
    const hx = (hh, ss, ll) => { ll /= 100; const a2 = ss * Math.min(ll, 1 - ll) / 100, f = n => { const k = (n + hh / 30) % 12; return Math.round(255 * (ll - a2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return "#" + f(0) + f(8) + f(4); };
    const hueOf = c => { const m = /^#([0-9a-f]{6})$/i.exec(c.color || ""); if (m) { const r = parseInt(m[1].slice(0, 2), 16) / 255, g2 = parseInt(m[1].slice(2, 4), 16) / 255, b2 = parseInt(m[1].slice(4), 16) / 255, mx = Math.max(r, g2, b2), mn = Math.min(r, g2, b2); if (mx === mn) return 330; const d = mx - mn; const hh = mx === r ? ((g2 - b2) / d) % 6 : mx === g2 ? (b2 - r) / d + 2 : (r - g2) / d + 4; return Math.round(hh * 60 + 360) % 360; } let x = 0; for (const ch of String(c.id)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x % 360; };
    const bdHue = bd ? hueOf(bd.char) : 0;
    const ann = !!(bd && bd.anniv);
    // 生日券和纪念日券记在同一个 bdTickets 里（纪念日的 key 以 an_ 开头），名字照手上有的那种叫
    const tkKeys = Object.keys(st.bdTickets || {}).filter(k => st.bdTickets[k] > 0), tkName = tkKeys.length && tkKeys.every(k => k.indexOf("an_") === 0) ? "纪念日券" : tkKeys.some(k => k.indexOf("an_") === 0) ? "生日券、纪念日券" : "生日券";   // 纪念日池：玫瑰色一套，跟生日池分得开（她 2026-10-27）
    const acc = ann ? "#f3bfcc" : bd ? hx(bdHue, 48, 80) : "#e6b8a2";
    const tone = ann ? ["#4a1a2c", "#f3bfcc"] : bd ? [hx((bd ? hueOf(bd.char) : 0), 28, 22), hx((bd ? hueOf(bd.char) : 0), 50, 80)] : poolK === "mix" ? ["#2f4a46", "#7fa79a"] : poolK === "char" ? [((charNow && charNow.color) || "#4a3d6b"), "#b9a7e0"] : (cur.lim && LIM_TONE[cur.lim.deco] ? LIM_TONE[cur.lim.deco] : ["#3a1f3d", "#e08a3a"]);
    const testInf = !!opt.testInf;
    const perf = c => "radial-gradient(circle at 6px 6px, transparent 4.6px, " + c + " 5px) -6px -6px / 12px 12px";
    // 限时池的节日装饰：只加在边角，不动整张模板（现在只有万圣夜：蝙蝠、南瓜、星星、蛛网）
    const deco = cur.lim && cur.lim.deco === "halloween";
    const fall = cur.lim && cur.lim.deco === "autumn";
    const steam = cur.lim && cur.lim.deco === "onsen", xmas = cur.lim && cur.lim.deco === "xmas", nyr = cur.lim && cur.lim.deco === "newyear", cny = cur.lim && cur.lim.deco === "spring";   // 圣诞：墨绿底、金边   // 温泉：几缕热气从海报下沿往上飘，顶上一点雪   // 深秋：几片银杏和枫叶从海报上沿飘下来
    const leaf = (x, y, sz, rot, col, k, maple) => h("svg", { key: k, viewBox: "0 0 24 24", style: { position: "absolute", left: x, top: y, width: sz, height: sz, transform: "rotate(" + rot + "deg)", opacity: .75, pointerEvents: "none" } },
      maple ? h("path", { d: "M12 2l1.6 4 3-1.6-.8 3.6 3.6-.4-2 3 3 1.6-3.6 1 1 3.2-3.4-1.4L12 22l-1.4-7-3.4 1.4 1-3.2-3.6-1 3-1.6-2-3 3.6.4-.8-3.6 3 1.6z", fill: col })
        : h("path", { d: "M12 21V13M12 13C7 13 3 9 4 4c3 3 5 2 8 0 3 2 5 3 8 0 1 5-3 9-8 9z", fill: col, stroke: col, strokeWidth: .6 }));
    const bat = (x, y, sc, k) => h("svg", { key: k, viewBox: "0 0 24 12", style: { position: "absolute", left: x, top: y, width: 26 * sc, opacity: .55 } }, h("path", { d: "M12 4c1-2 2-3 3-3-.5 1.5 0 2.5 1 3 1.5-1.5 4-2 8-1-2 1-3 3-3 5-1.5-1-3-1-4 1-1-1-2-1.5-3-1.5S10 7 9 8C8 6 6.5 6 5 7c0-2-1-4-3-5 4-1 6.5-.5 8 1 1-.5 1.5-1.5 1-3 1 0 2 1 1 4z", fill: "#e08a3a" }));
    const pumpkin = (x, y, sz, k) => h("svg", { key: k, viewBox: "0 0 24 24", style: { position: "absolute", left: x, top: y, width: sz, height: sz } },
      h("ellipse", { cx: 12, cy: 14, rx: 10, ry: 8, fill: "#e8892f" }), h("path", { d: "M12 6c0-2 1-3 2-3", stroke: "#4b6b2a", strokeWidth: 2, fill: "none" }),
      h("path", { d: "M7 12l2 2 2-2M13 12l2 2 2-2M8 17q4 3 8 0", stroke: "#3a1f12", strokeWidth: 1.4, fill: "none" }));
    const web = h("svg", { key: "web", viewBox: "0 0 40 40", style: { position: "absolute", right: 0, top: 0, width: 70, height: 70, opacity: .22 } },
      h("path", { d: "M40 0L0 40M40 0L14 40M40 0L0 14M40 0L28 40M40 0L0 28M30 0q2 8 10 10M20 0q3 17 20 20M10 0q4 26 30 30", stroke: "#f4ecda", strokeWidth: .6, fill: "none" }));
    const stars = [[18, 62], [70, 40], [52, 120], [230, 88], [205, 150], [32, 210]].map((q, i) => h("span", { key: "s" + i, style: { position: "absolute", left: q[0], top: q[1], width: 3, height: 3, borderRadius: 9, background: "#f6e3b5", opacity: .55, boxShadow: "0 0 6px #f6e3b5" } }));
    // 海报上那一句：说的是「抽了会得到什么」，不是玩法说明
    const regular = !cur.bd && !cur.lim;
    const titleLen = bd ? (bd.char.remark || bd.char.name).length + (bd.anniv ? bd.anniv.name.length + 2 : 2) : poolK === "char" ? (charTheme.trim() || (charTime !== "now" ? timeZh(charTime) : "还没写主题")).length + 2 : cur.zh.length;
    const annDays = (bd && bd.anniv && bd.anniv.days) || 0;
    const hook = bd && bd.anniv ? (bd.win.isDay ? (annDays ? "在一起的第 " + annDays + " 天。每一张都是你们俩。" : "就是今天。这一池的每一张，都是你们俩。") : (bd.anniv.n > 0 ? "第 " + bd.anniv.n + " 年" : "那一天") + "快到了。这一池，每一张都是你们俩。") : bd && bd.mine ? (bd.win.isDay ? "生日快乐。今天这一池，每一张都是他们陪你过的。" : "你的生日快到了。这一池里的每一张，都是他们陪你过的那几天。") : bd ? (typeof characterText === "function" ? characterText(bd.char, (bd.win.isDay ? "就是今天。一年只有这一天，今年的他会留下什么样的瞬间？" : "一年只有一次的日子快到了。今年的他，又会留下什么不一样的瞬间？")) : (bd.win.isDay ? "就是今天。一年只有这一天，今年的他会留下什么样的瞬间？" : "一年只有一次的日子快到了。今年的他，又会留下什么不一样的瞬间？")) : poolK === "mix" ? "不同的人，不同的故事。下一封会是谁寄来的？" : poolK === "char" ? (!charTheme.trim() && charTime !== "now" ? (typeof characterText === "function" ? characterText(charNow, (charTime === "custom" ? "「" + timeZh(charTime) + "」的他，会是什么样？" : charTime === "before" || charTime === "early" ? "那时候的他，还不知道后来会遇见你、会变成现在这样。" : "照你们现在走的方向，再往后推一推——那时候的他会是什么样？")) : (charTime === "custom" ? "「" + timeZh(charTime) + "」的他，会是什么样？" : charTime === "before" || charTime === "early" ? "那时候的他，还不知道后来会遇见你、会变成现在这样。" : "照你们现在走的方向，再往后推一推——那时候的他会是什么样？")) : charThemeLine.trim() || (charNow ? "如果 " + (charNow.remark || charNow.name) + " 活在「" + (charTheme.trim() || "另一个世界") + "」里——" : "")) : !cur.lim ? "" : (limOne && typeof characterText === "function" ? characterText(charOf(limOne), cur.lim.hook || String(cur.lim.line || "").split("。")[0] + "。") : (cur.lim.hook || String(cur.lim.line || "").split("。")[0] + "。"));   // 不是限定池又走到这一格时（她 2026-11-30 崩在 cur.lim.hook）空着，不让整页白掉
    // 人：一个就放大；几个错落排，中间那个大一点、高一点（不排成整齐一行）
    const faceRow = faces.length === 1
      ? h("div", { style: { borderRadius: 12, padding: bd ? 1.5 : 3, background: deco ? "linear-gradient(135deg,#e08a3a,#6b2f6e)" : bd ? acc + "aa" : "rgba(255,255,255,.18)", boxShadow: "0 0 40px " + tone[1] + "88" } }, h(Avatar, { character: faces[0], size: 168, radius: 10 }))
      : (() => {
          // 好几个人：错落但不分主次。每天换一个顺序，谁站中间轮着来；超过五个，最后一格写「还有几位」
          const seed = Math.floor(Date.now() / 86400000), order = faces.slice().sort((x, y) => ((hueOf(x) * 7 + seed * 13) % 97) - ((hueOf(y) * 7 + seed * 13) % 97));
          const show = order.slice(0, 5), more = order.length - show.length, n = show.length, mid = Math.floor(n / 2);
          const SZ = [42, 50, 58, 50, 42], DY = [12, -16, 6, -10, 18];
          const pos = i => n === 5 ? i : n === 4 ? i + (i >= 2 ? 1 : 0) : n === 3 ? i + 1 : n === 2 ? [1, 3][i] : 2;
          return h("div", { style: { display: "flex", alignItems: "center", justifyContent: "center" } }, show.map((c, i) => { const k = pos(i), sz = SZ[k];
            return h("div", { key: c.id, style: { position: "relative", flexShrink: 0, marginLeft: i ? -10 : 0, zIndex: 10 - Math.abs(i - mid), borderRadius: 999, padding: 2.5, background: deco ? "linear-gradient(135deg,#e08a3a,#6b2f6e)" : PAPER,
              transform: "translateY(" + DY[k] + "px)", boxShadow: "0 4px 14px rgba(0,0,0,.4)" } }, h(Avatar, { character: c, size: sz, radius: 999 }),
              more > 0 && i === n - 1 ? h("div", { style: { position: "absolute", right: -6, bottom: -6, minWidth: 26, height: 22, padding: "0 6px", borderRadius: 999, background: NIGHT, border: "1px solid " + PAPER, color: PAPER, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", lineHeight: "20px", textAlign: "center" } }, "+" + more) : null); })); })();
    const banner = h("div", { "data-wk": "stampbanner", "data-pool": poolK, "data-deco": deco ? "halloween" : "", style: { padding: 9, background: bd ? perf("#f1d9c6") : perf(PAPER), filter: "drop-shadow(0 10px 24px rgba(0,0,0,.45))", position: "relative" } },
      deco ? [bat(-6, 30, 1, "b1"), bat("78%", -8, .8, "b2"), pumpkin(-10, "86%", 28, "p1"), pumpkin("90%", "40%", 22, "p2")] : null,
      h("div", { style: { position: "relative", height: "min(56vh, 440px)", borderRadius: 3, overflow: "hidden", background: "linear-gradient(160deg, " + tone[0] + ", " + NIGHT + " 78%)", border: "1px solid rgba(255,255,255,.12)" } },
        // 底纹：一圈圈的邮戳线，淡到像防伪纹，不抢人
        h("div", { style: { position: "absolute", inset: 0, opacity: .05, background: "repeating-radial-gradient(circle at 85% 18%, transparent 0 14px, " + tone[1] + " 14px 15px)" } }),
        deco ? [web].concat(stars) : null,
        steam ? [0, 1, 2].map(k => h("svg", { key: "st" + k, viewBox: "0 0 20 60", style: { position: "absolute", left: (22 + k * 26) + "%", bottom: 40, width: 22, height: 70, opacity: .28, pointerEvents: "none" } },
          h("path", { d: "M10 58 C 2 46, 18 38, 10 26 S 4 8, 12 2", stroke: "#e8f4f4", strokeWidth: 2.2, fill: "none", strokeLinecap: "round" })))
          .concat([[12, 18], [60, 40], [150, 24], [210, 60], [90, 90], [240, 110]].map((q, i) => h("span", { key: "sn" + i, style: { position: "absolute", left: q[0], top: q[1], width: 4, height: 4, borderRadius: 9, background: "#fff", opacity: .5 } }))) : null,
        // 圣诞：几片小雪花从上沿慢慢飘（很淡、很慢），右上角挂一小枝冬青
        xmas ? [h("style", { key: "xs" }, "@keyframes stSnow{0%{transform:translateY(-20px);opacity:0}15%{opacity:.7}100%{transform:translateY(460px);opacity:0}}")]
          .concat([[14, 0, 9], [34, 3.5, 11], [52, 7, 8], [68, 1.8, 12], [84, 5.2, 10], [24, 9, 9], [76, 11, 11]].map((q, i) => h("span", { key: "xf" + i, style: { position: "absolute", left: q[0] + "%", top: 0, width: i % 3 ? 4 : 6, height: i % 3 ? 4 : 6, borderRadius: 9, background: "#fff", opacity: 0, animation: "stSnow " + q[2] + "s linear " + q[1] + "s infinite", pointerEvents: "none" } })))
          .concat([h("svg", { key: "holly", viewBox: "0 0 40 30", style: { position: "absolute", right: 14, top: 14, width: 46, height: 34, opacity: .9, pointerEvents: "none" } },
            h("path", { d: "M20 16 C 12 4, 4 8, 2 4 C 6 12, 4 16, 8 18 C 6 22, 12 24, 20 16 Z", fill: "#2f6a48" }),
            h("path", { d: "M20 16 C 28 4, 36 8, 38 4 C 34 12, 36 16, 32 18 C 34 22, 28 24, 20 16 Z", fill: "#3c7a56" }),
            h("circle", { cx: 17, cy: 19, r: 3, fill: "#b8323a" }), h("circle", { cx: 23, cy: 19.5, r: 3, fill: "#c9404a" }), h("circle", { cx: 20, cy: 23.5, r: 3, fill: "#a82a33" }))]) : null,
        // 新年（她 2026-12-26 一期期过到这里）：原来只有几颗淡金的小火花点；现在是零点那一刻——
        //   右上一个翻页的日历，「31」翻过去变成「1」；画面上一串数字 2026 慢慢淡出、2027 亮起来；几朵细线的金色烟火在夜空里绽开（跟夏夜祭典那种实心彩色的分开）
        nyr ? (() => {
          const G = "#e8d49a";
          const cal = h("div", { key: "cal", style: { position: "absolute", right: 16, top: 14, width: 50, height: 58, borderRadius: 5, background: "#f6f1e6", boxShadow: "0 4px 10px rgba(0,0,0,.4)", overflow: "hidden", pointerEvents: "none", perspective: 200 } },
            // 月份跟着那一页走（她 2026-12-26「31 显示是 JAN」）：31 那页还在时是 DEC，翻过去露出 1 才是 JAN
            h("div", { style: { position: "relative", height: 14, background: "#b8403a", color: "#fff", fontSize: 8, textAlign: "center", lineHeight: "14px", letterSpacing: ".1em" } },
              h("span", { style: { position: "absolute", left: 0, right: 0, animation: "stCalA 6s ease-in-out infinite" } }, "DEC"),
              h("span", { style: { position: "absolute", left: 0, right: 0, opacity: 0, animation: "stCalB 6s ease-in-out infinite" } }, "JAN")),
            h("div", { style: { position: "absolute", left: 0, right: 0, top: 14, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: 26, color: "#2a2a3a" } }, "1"),
            h("div", { style: { position: "absolute", left: 0, right: 0, top: 14, bottom: 0, background: "#f6f1e6", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: 26, color: "#8a8a98", transformOrigin: "50% 0", animation: "stFlip 6s ease-in-out infinite", backfaceVisibility: "hidden" } }, "31"));
          const years = h("div", { key: "years", style: { position: "absolute", left: 16, top: "76%", fontFamily: F_DISPLAY, fontSize: 24, letterSpacing: ".08em", pointerEvents: "none", lineHeight: 1 } },
            h("span", { style: { position: "absolute", left: 0, top: 0, color: G, opacity: .25, animation: "stOut 6s ease-in-out infinite" } }, "2026"),
            h("span", { style: { position: "absolute", left: 0, top: 0, color: G, textShadow: "0 0 12px " + G, animation: "stIn 6s ease-in-out infinite" } }, "2027"));
          const fw = (k, l, t, d, r) => h("svg", { key: k, viewBox: "-30 -30 60 60", style: { position: "absolute", left: l + "%", top: t + "%", width: r * 2, height: r * 2, marginLeft: -r, marginTop: -r, opacity: 0, pointerEvents: "none", animation: "stFw 3.6s ease-out " + d + "s infinite" } },
            Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return h("line", { key: i, x1: Math.cos(a) * 6, y1: Math.sin(a) * 6, x2: Math.cos(a) * 26, y2: Math.sin(a) * 26, stroke: G, strokeWidth: 1, strokeLinecap: "round" }); }));
          return [h("style", { key: "nys" }, "@keyframes stFlip{0%,35%{transform:rotateX(0)}55%,100%{transform:rotateX(-100deg);opacity:0}}@keyframes stCalA{0%,44%{opacity:1}52%,100%{opacity:0}}@keyframes stCalB{0%,44%{opacity:0}52%,100%{opacity:1}}@keyframes stOut{0%,40%{opacity:.5}60%,100%{opacity:0}}@keyframes stIn{0%,45%{opacity:0}65%,100%{opacity:1}}@keyframes stFw{0%{transform:scale(.2);opacity:0}15%{opacity:.9}70%{transform:scale(1);opacity:.6}100%{transform:scale(1.1);opacity:0}}"),
            cal, years, fw("f1", 84, 36, .4, 30), fw("f2", 12, 62, 1.8, 24), fw("f3", 62, 7, 2.9, 20)];
        })() : null,
        // 年前（她 2026-12-26「为啥不画装饰，一期一期画」）：右上一大一小两盏灯笼轻轻晃，左边半露一朵红窗花，左下一个很淡的斗方「福」
        cny ? (() => {
          const lantern = (k, right, top, w, delay) => h("svg", { key: k, viewBox: "0 0 30 50", style: { position: "absolute", right: right, top: top, width: w, height: w * 50 / 30, pointerEvents: "none", transformOrigin: "50% 0", animation: "stSway 3.6s ease-in-out " + delay + "s infinite" } },
            h("line", { x1: 15, y1: 0, x2: 15, y2: 10, stroke: "#f0c060", strokeWidth: 1.2 }), h("rect", { x: 10, y: 9, width: 10, height: 3, rx: 1, fill: "#f0c060" }),
            h("ellipse", { cx: 15, cy: 24, rx: 11, ry: 12, fill: "#d8352a" }), h("ellipse", { cx: 12, cy: 20, rx: 4, ry: 6, fill: "#ff6a50", opacity: .35 }),
            h("path", { d: "M15 12 V36 M9 14 Q5 24 9 34 M21 14 Q25 24 21 34", stroke: "#a8221a", strokeWidth: 1, fill: "none" }),
            h("rect", { x: 10, y: 35, width: 10, height: 3, rx: 1, fill: "#f0c060" }), h("path", { d: "M12 38 V48 M15 38 V50 M18 38 V48", stroke: "#f0c060", strokeWidth: 1 }));
          // 窗花：八瓣对称的剪纸，镂空靠底色透出来
          const petals = [0, 45, 90, 135, 180, 225, 270, 315].map(a2 => h("path", { key: a2, d: "M30 30 C 26 20, 26 12, 30 6 C 34 12, 34 20, 30 30 Z M30 14 a2 2 0 1 0 .01 0", fill: "#d8352a", fillRule: "evenodd", transform: "rotate(" + a2 + " 30 30)" }));
          const chuang = h("svg", { key: "chuang", viewBox: "0 0 60 60", style: { position: "absolute", left: -26, top: "34%", width: 84, height: 84, opacity: .5, pointerEvents: "none" } },
            h("circle", { cx: 30, cy: 30, r: 28, fill: "none", stroke: "#d8352a", strokeWidth: 2 }), h("circle", { cx: 30, cy: 30, r: 24, fill: "none", stroke: "#d8352a", strokeWidth: 1, strokeDasharray: "2 2" }),
            petals, h("circle", { cx: 30, cy: 30, r: 4, fill: "#d8352a" }));
          return [h("style", { key: "cnys" }, "@keyframes stSway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}"),
            lantern("lan1", 16, 0, 36, 0), lantern("lan2", 58, -6, 24, .8), chuang,
            h("div", { key: "fu", style: { position: "absolute", left: "10%", top: "64%", width: 54, height: 54, transform: "rotate(45deg)", border: "1.5px solid #f3c766", borderRadius: 3, opacity: .16, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" } },
              h("span", { style: { transform: "rotate(-45deg)", fontFamily: F_DISPLAY, fontSize: 30, color: "#f3c766" } }, "福"))];
        })() : null,
        // 2027 那几期的海报装饰（她 2026-12-26「一期一期画」）：一期一个，只加在边角，不动整张模板
        cur.lim && cur.lim.deco === "valentine" ? (() => {
          // 情人节：酒红底上只用一种香槟金的细线——右上一枝线描玫瑰，左下一封火漆封口的信，几颗线描小心慢慢往上飘
          //   （她 2026-12-26「好土啊这个颜色」：上一版粉红缎带结、红玫瑰、粉心，太甜）
          const G = "#e8c4a8";
          const heart = (k, left, delay, dur, sz) => h("svg", { key: k, viewBox: "0 0 24 22", style: { position: "absolute", left: left + "%", bottom: -20, width: sz, height: sz, opacity: 0, pointerEvents: "none", animation: "stRise " + dur + "s ease-in " + delay + "s infinite" } },
            h("path", { d: "M12 20 C 5 14, 1 10.5, 1 6.2 C 1 3.2, 3.4 1, 6.2 1 C 8.4 1, 10.4 2.3, 12 4.4 C 13.6 2.3, 15.6 1, 17.8 1 C 20.6 1, 23 3.2, 23 6.2 C 23 10.5, 19 14, 12 20 Z", fill: "none", stroke: G, strokeWidth: 1.3 }));
          // 玫瑰重画（她 2026-12-26 笑说上一版像别的东西）：花头开着、比杆宽一倍多，里面一圈卷瓣；杆子带弯、带刺、两片叶，整枝斜放
          const rose = h("svg", { key: "rose", viewBox: "0 0 60 90", style: { position: "absolute", right: 8, top: 6, width: 58, height: 87, opacity: .78, transform: "rotate(14deg)", pointerEvents: "none" } },
            h("path", { d: "M12 20 C 10 33, 21 41, 30 41 C 39 41, 50 33, 48 20", fill: "none", stroke: G, strokeWidth: 1.2 }),
            h("path", { d: "M12 20 C 13 11, 22 7, 30 12 C 38 7, 47 11, 48 20", fill: "none", stroke: G, strokeWidth: 1.2 }),
            h("path", { d: "M17 29 C 23 35, 37 35, 43 29", fill: "none", stroke: G, strokeWidth: 1 }),
            h("path", { d: "M23 22 C 21 15, 30 11, 35 15 C 39 19, 35 26, 29 25 C 25 24, 25 19, 29 18 C 32 18, 33 21, 31 22", fill: "none", stroke: G, strokeWidth: 1.1, strokeLinecap: "round" }),
            h("path", { d: "M30 41 C 31 54, 27 68, 31 88", fill: "none", stroke: G, strokeWidth: 1.1 }),
            h("path", { d: "M30 52 l-4 -3 M29.5 70 l4 -3", stroke: G, strokeWidth: 1, strokeLinecap: "round" }),
            h("path", { d: "M30 60 C 21 53, 13 56, 10 61 C 18 66, 25 65, 30 60 Z M30 60 L 14 60", fill: "none", stroke: G, strokeWidth: 1 }),
            h("path", { d: "M30 76 C 38 70, 46 72, 49 76 C 42 81, 35 80, 30 76 Z M30 76 L 45 76", fill: "none", stroke: G, strokeWidth: 1 }));
          const letter = h("svg", { key: "letter", viewBox: "0 0 60 40", style: { position: "absolute", left: 12, top: "66%", width: 56, height: 37, opacity: .6, transform: "rotate(-10deg)", pointerEvents: "none" } },
            h("rect", { x: 1, y: 1, width: 58, height: 38, rx: 2, fill: "none", stroke: G, strokeWidth: 1.1 }), h("path", { d: "M1 2 L30 22 L59 2", fill: "none", stroke: G, strokeWidth: 1.1 }),
            h("circle", { cx: 30, cy: 22, r: 5.5, fill: "#8f2a3c", stroke: G, strokeWidth: .8 }));
          return [h("style", { key: "vls" }, "@keyframes stRise{0%{transform:translateY(0) scale(.8);opacity:0}15%{opacity:.6}100%{transform:translateY(-420px) scale(1.05);opacity:0}}"),
            heart("h1", 14, 0, 11, 12), heart("h2", 32, 3.6, 13, 9), heart("h3", 72, 1.6, 12, 13), heart("h4", 86, 6, 14, 9), rose, letter];
        })() : null,
        cur.lim && cur.lim.deco === "circus" ? (() => {
          // 马戏团：顶上斜拉一串旧旗子（暗红、米白、旧金三色轮换，轻轻晃），右下一顶线描的条纹帐篷，几颗小星一闪一闪
          const G = "#e2c27a";
          const cols = ["#9c3b32", "#efe3c8", "#c9a24f"];
          const flags = h("svg", { key: "flags", viewBox: "0 0 300 30", preserveAspectRatio: "none", style: { position: "absolute", left: 0, top: 0, width: "100%", height: 26, pointerEvents: "none" } },
            h("path", { d: "M-4 2 Q 150 16 304 3", fill: "none", stroke: G, strokeWidth: .8 }),
            Array.from({ length: 17 }, (_, i) => { const x = 6 + i * 18, y = 2 + (Math.sin((x + 4) / 304 * Math.PI) * 7);
              return h("path", { key: i, d: "M" + (x - 5) + " " + y + " L" + (x + 5) + " " + (y + .3) + " L" + x + " " + (y + 10) + " Z", fill: cols[i % 3], opacity: .82, style: { transformOrigin: x + "px " + y + "px", animation: "stFlag 3.2s ease-in-out " + (i * .18) + "s infinite" } }); }));
          const tent = h("svg", { key: "tent", viewBox: "0 0 80 70", style: { position: "absolute", left: 10, top: "64%", width: 74, height: 65, opacity: .6, pointerEvents: "none" } },
            h("path", { d: "M40 4 L40 14 M40 4 L50 8 L40 11", fill: "none", stroke: G, strokeWidth: 1.1 }),
            h("path", { d: "M8 38 Q 24 22 40 14 Q 56 22 72 38", fill: "none", stroke: G, strokeWidth: 1.2 }),
            h("path", { d: "M40 14 L 28 38 M40 14 L 52 38 M40 14 L 18 38 M40 14 L 62 38", fill: "none", stroke: G, strokeWidth: .8 }),
            h("path", { d: "M12 38 L12 66 L68 66 L68 38 M8 38 L72 38", fill: "none", stroke: G, strokeWidth: 1.1 }),
            h("path", { d: "M33 66 L33 50 Q 40 42 47 50 L47 66", fill: "none", stroke: G, strokeWidth: 1 }));
          const stars = [[78, 22, 0], [88, 40, 1.1], [66, 58, 2], [20, 52, .6]].map((q, i) => h("svg", { key: "cs" + i, viewBox: "0 0 20 20", style: { position: "absolute", left: q[0] + "%", top: q[1] + "%", width: i % 2 ? 10 : 14, height: i % 2 ? 10 : 14, pointerEvents: "none", animation: "stTwinkle 2.6s ease-in-out " + q[2] + "s infinite" } },
            h("path", { d: "M10 1 L12 8 L19 10 L12 12 L10 19 L8 12 L1 10 L8 8 Z", fill: G })));
          return [h("style", { key: "ccs" }, "@keyframes stFlag{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}@keyframes stTwinkle{0%,100%{opacity:.2;transform:scale(.7)}50%{opacity:.8;transform:scale(1)}}"), flags, tent].concat(stars);
        })() : null,
        cur.lim && cur.lim.deco === "whiteday" ? (() => {
          // 白色情人节（她 2026-12-26「三头花重新画，整个重新设计，不要一个风格全部卡池都用」）：不用细线，用实心、柔和的渐变——
          //   右上一只浅蓝回礼盒；左下散着几颗糖纸包着的糖；几点柔光慢慢亮灭
          // 缎带像挽联（她 2026-12-26 笑说「好像哭丧用的」）→ 换成一只浅蓝回礼盒，盖子掀开一点，里面冒出几点亮光
          const gift = h("svg", { key: "gift", viewBox: "0 0 90 90", style: { position: "absolute", right: 10, top: 10, width: 92, height: 92, transform: "rotate(10deg)", pointerEvents: "none", filter: "drop-shadow(0 6px 10px rgba(0,0,0,.35))" } },
            h("defs", null, h("linearGradient", { id: "wdBox", x1: "0", y1: "0", x2: "0", y2: "1" }, h("stop", { offset: "0", stopColor: "#d6e6f7" }), h("stop", { offset: "1", stopColor: "#a9c4e2" }))),
            h("path", { d: "M45 34 L 40 18 M45 34 L 52 16 M45 34 L 46 12", stroke: "#fff6d8", strokeWidth: 1.6, strokeLinecap: "round", opacity: .85 }),
            h("circle", { cx: 40, cy: 16, r: 2, fill: "#fff6d8" }), h("circle", { cx: 53, cy: 14, r: 1.6, fill: "#fff6d8" }), h("circle", { cx: 46, cy: 10, r: 1.4, fill: "#fff6d8" }),
            h("rect", { x: 18, y: 44, width: 54, height: 38, rx: 3, fill: "url(#wdBox)" }),
            h("rect", { x: 41, y: 44, width: 8, height: 38, fill: "#fdfbf6" }),
            h("g", { transform: "rotate(-14 16 38)" }, h("rect", { x: 14, y: 30, width: 60, height: 12, rx: 3, fill: "#c3d8ef" }), h("rect", { x: 40, y: 30, width: 8, height: 12, fill: "#fdfbf6" }),
              h("path", { d: "M44 30 C 36 20, 26 22, 28 28 C 30 32, 38 31, 44 30 Z M44 30 C 52 20, 62 22, 60 28 C 58 32, 50 31, 44 30 Z", fill: "#fdfbf6" })));
          const candy = (k, x, y, rot, body, twist) => h("svg", { key: k, viewBox: "0 0 44 20", style: { position: "absolute", left: x, top: y, width: 44, height: 20, transform: "rotate(" + rot + "deg)", pointerEvents: "none", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.25))" } },
            h("path", { d: "M2 4 L 12 10 L 2 16 Z M42 4 L 32 10 L 42 16 Z", fill: twist }), h("ellipse", { cx: 22, cy: 10, rx: 11, ry: 8, fill: body }),
            h("ellipse", { cx: 18.5, cy: 7, rx: 4, ry: 2, fill: "#fff", opacity: .55 }));
          const glow = (k, l, t, d) => h("span", { key: k, style: { position: "absolute", left: l + "%", top: t + "%", width: 7, height: 7, borderRadius: 9, background: "#fff", boxShadow: "0 0 10px 3px rgba(255,255,255,.6)", opacity: .2, pointerEvents: "none", animation: "stGlow 3.4s ease-in-out " + d + "s infinite" } });
          return [h("style", { key: "wds" }, "@keyframes stGlow{0%,100%{opacity:.15}50%{opacity:.8}}"), gift,
            candy("c1", 14, "70%", -18, "#f4f1ea", "#dfe6f2"), candy("c2", 46, "78%", 12, "#cfe0f3", "#f4f1ea"), candy("c3", 20, "82%", 34, "#e9dff2", "#f4f1ea"),
            glow("g1", 18, 30, 0), glow("g2", 80, 46, 1.2), glow("g3", 64, 70, 2.1), glow("g4", 30, 56, 1.6)];
        })() : null,
        cur.lim && cur.lim.deco === "heian" ? (() => {
          // 平安（她 2026-12-26「还是右上左下画东西」）：不摆角落——右边一列竖着垂下三条和歌短册（长短不一、三种淡色、上面几道墨痕），
          //   底边一整条很淡的青海波，樱花瓣满幅斜着飘
          const strip = (k, right, len, col, delay) => h("div", { key: k, style: { position: "absolute", right: right, top: 0, width: 22, height: len, pointerEvents: "none", transformOrigin: "50% 0", animation: "stSway 4.2s ease-in-out " + delay + "s infinite" } },
            h("div", { style: { position: "absolute", left: 10, top: 0, width: 1.5, height: 14, background: "#c9a85a" } }),
            h("div", { style: { position: "absolute", left: 0, top: 14, width: 22, bottom: 0, background: col, borderRadius: 1.5, boxShadow: "0 3px 8px rgba(0,0,0,.3)" } },
              h("svg", { viewBox: "0 0 22 100", preserveAspectRatio: "none", style: { position: "absolute", inset: "8px 0", width: "100%", height: "calc(100% - 16px)" } },
                h("path", { d: "M11 4 C 9 14, 13 22, 10 34 M12 44 C 10 54, 13 62, 11 74 M10 82 C 12 88, 10 94, 11 98", stroke: "#3b2a2f", strokeWidth: 1.4, fill: "none", opacity: .55, strokeLinecap: "round" }))));
          const wave = h("svg", { key: "wave", viewBox: "0 0 300 40", preserveAspectRatio: "xMidYMax slice", style: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 46, opacity: .14, pointerEvents: "none" } },
            Array.from({ length: 2 }, (_, row) => Array.from({ length: 11 }, (_, i) => { const cx = i * 30 + (row ? 15 : 0), cy = 40 - row * 12;
              return h("g", { key: row + "_" + i }, [20, 14, 8].map(r => h("path", { key: r, d: "M" + (cx - r) + " " + cy + " A " + r + " " + r + " 0 0 1 " + (cx + r) + " " + cy, fill: "none", stroke: "#f1b6c6", strokeWidth: 1.4 }))); })));
          const petal = (k, left, delay, dur, sz) => h("svg", { key: k, viewBox: "0 0 12 12", style: { position: "absolute", left: left + "%", top: -14, width: sz, height: sz, opacity: 0, pointerEvents: "none", animation: "stSakura " + dur + "s linear " + delay + "s infinite" } },
            h("path", { d: "M6 11 C 1 8, 0 4, 2 1.5 C 3.5 0, 5 1, 6 3 C 7 1, 8.5 0, 10 1.5 C 12 4, 11 8, 6 11 Z", fill: "#f1b6c6" }));
          return [h("style", { key: "hes" }, "@keyframes stSakura{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.85}100%{transform:translate(-70px,460px) rotate(320deg);opacity:0}}@keyframes stSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}"),
            wave, strip("t1", 46, 132, "#f6efe2", 0), strip("t2", 16, 96, "#f3c9d4", .7), strip("t3", 76, 72, "#ddd3ec", 1.4),
            petal("s1", 12, 0, 11, 11), petal("s2", 36, 2.5, 12.5, 9), petal("s3", 58, 5, 10.5, 12), petal("s4", 24, 7.2, 13, 8), petal("s5", 74, 9.5, 11.5, 10), petal("s6", 48, 4, 12, 9)];
        })() : null,
        cur.lim && cur.lim.deco === "aprilfool" ? (() => {
          // 愚人节：不摆角落——几张扑克牌像被人随手抛起来，散在画面上缓缓转着往下落；中间偏上一个大大的手写问号淡淡地晃
          const card = (k, left, delay, dur, face, red) => h("div", { key: k, style: { position: "absolute", left: left + "%", top: -60, width: 34, height: 48, borderRadius: 4, background: "#fbf7ee", boxShadow: "0 4px 10px rgba(0,0,0,.35)", pointerEvents: "none",
            display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: 18, color: red ? "#c8453c" : "#2b3a52", opacity: 0, animation: "stToss " + dur + "s ease-in-out " + delay + "s infinite" } },
            h("span", { style: { position: "absolute", left: 4, top: 2, fontSize: 9 } }, face), face);
          const q = h("div", { key: "q", style: { position: "absolute", right: "14%", top: "8%", fontFamily: F_DISPLAY, fontSize: 92, lineHeight: 1, color: "#f6d365", opacity: .16, transform: "rotate(14deg)", pointerEvents: "none", animation: "stWobble 3s ease-in-out infinite" } }, "?");
          return [h("style", { key: "afs" }, "@keyframes stToss{0%{transform:translateY(0) rotate(-30deg);opacity:0}10%{opacity:.85}100%{transform:translateY(520px) rotate(250deg);opacity:0}}@keyframes stWobble{0%,100%{transform:rotate(10deg)}50%{transform:rotate(18deg)}}"),
            q, card("c1", 10, 0, 9, "♠", false), card("c2", 38, 2.8, 10.5, "♥", true), card("c3", 70, 1.4, 9.5, "J", false), card("c4", 84, 5.2, 11, "♦", true), card("c5", 54, 7, 10, "?", false), card("c6", 24, 4.4, 10.8, "A", true)];
        })() : null,
        cur.lim && cur.lim.deco === "rain" ? (() => {
          // 雨季：整张斜斜的细雨丝一直往下落；底边一片积水，雨点落下去漾开一圈圈涟漪；窗玻璃那样，几颗水珠顺着往下淌
          const drops = Array.from({ length: 26 }, (_, i) => { const l = (i * 37) % 100, d = ((i * 53) % 100) / 100 * 1.6, dur = .9 + ((i * 29) % 7) / 10;
            return h("span", { key: "r" + i, style: { position: "absolute", left: l + "%", top: -40, width: 1.2, height: 22 + (i % 4) * 6, background: "linear-gradient(180deg, rgba(200,225,240,0), rgba(200,225,240,.55))", transform: "rotate(12deg)", pointerEvents: "none", animation: "stRain " + dur + "s linear " + d + "s infinite" } }); });
          const ripple = (k, l, b, d) => h("span", { key: k, style: { position: "absolute", left: l + "%", bottom: b, width: 40, height: 10, marginLeft: -20, borderRadius: "50%", border: "1px solid rgba(200,225,240,.6)", opacity: 0, pointerEvents: "none", animation: "stRipple 2.4s ease-out " + d + "s infinite" } });
          const puddle = h("div", { key: "puddle", style: { position: "absolute", left: 0, right: 0, bottom: 0, height: 60, background: "linear-gradient(180deg, rgba(169,195,209,0), rgba(169,195,209,.16))", pointerEvents: "none" } });
          const bead = (k, l, d, dur) => h("span", { key: k, style: { position: "absolute", left: l + "%", top: "12%", width: 7, height: 9, borderRadius: "50% 50% 50% 50% / 60% 60% 40% 40%", background: "radial-gradient(circle at 35% 30%, rgba(255,255,255,.9), rgba(200,225,240,.35) 60%, rgba(200,225,240,.1))", pointerEvents: "none", animation: "stBead " + dur + "s ease-in " + d + "s infinite" } });
          return [h("style", { key: "rns" }, "@keyframes stRain{0%{transform:translate(0,0) rotate(12deg)}100%{transform:translate(-90px,500px) rotate(12deg)}}@keyframes stRipple{0%{transform:scale(.2);opacity:.8}100%{transform:scale(1.6);opacity:0}}@keyframes stBead{0%{transform:translateY(0);opacity:0}10%{opacity:.9}70%{transform:translateY(120px)}100%{transform:translateY(300px);opacity:0}}"),
            puddle].concat(drops, [ripple("p1", 22, 18, 0), ripple("p2", 64, 30, .9), ripple("p3", 44, 10, 1.7), bead("b1", 86, 0, 6), bead("b2", 12, 2.5, 7.5), bead("b3", 72, 4.4, 6.8)]);
        })() : null,
        cur.lim && cur.lim.deco === "travel" ? (() => {
          // 远行：海报底下压着一张旧地图——淡淡的经纬线、一条虚线航线从左下弯到右上，一架小飞机沿线慢慢飞；航线两头各盖一枚圆的出入境章
          const C = "#e8c98f";
          const map = h("svg", { key: "map", viewBox: "0 0 300 400", preserveAspectRatio: "none", style: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: .14, pointerEvents: "none" } },
            [60, 120, 180, 240].map(x => h("path", { key: "v" + x, d: "M" + x + " 0 C " + (x - 20) + " 130, " + (x + 20) + " 270, " + x + " 400", stroke: C, strokeWidth: .8, fill: "none" })),
            [80, 160, 240, 320].map(y => h("path", { key: "h" + y, d: "M0 " + y + " C 100 " + (y - 14) + ", 200 " + (y + 14) + ", 300 " + y, stroke: C, strokeWidth: .8, fill: "none" })));
          const ROUTE = "M30 340 C 80 300, 60 200, 150 190 S 240 120, 270 50";
          const route = h("svg", { key: "route", viewBox: "0 0 300 400", preserveAspectRatio: "none", style: { position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" } },
            h("path", { id: "trRoute", d: ROUTE, stroke: C, strokeWidth: 1.4, strokeDasharray: "4 6", fill: "none", opacity: .55, vectorEffect: "non-scaling-stroke" }),
            h("g", null, h("path", { d: "M-7 0 L7 0 M0 -1 L-3 -6 M0 1 L-3 6 M-6 0 L-8 -3 M-6 0 L-8 3", stroke: "#fff4dc", strokeWidth: 2, strokeLinecap: "round" }),
              h("animateMotion", { dur: "14s", repeatCount: "indefinite", rotate: "auto", path: ROUTE })));
          const seal = (k, style, txt, rot) => h("div", { key: k, style: Object.assign({ position: "absolute", width: 58, height: 58, borderRadius: 999, border: "2px solid " + C, opacity: .45, transform: "rotate(" + rot + "deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none", fontFamily: F_DISPLAY, color: C }, style) },
            h("span", { style: { fontSize: 8, letterSpacing: ".2em" } }, "DEPART"), h("span", { style: { fontSize: 13, borderTop: "1px solid " + C, borderBottom: "1px solid " + C, padding: "1px 4px", margin: "2px 0" } }, txt), h("span", { style: { fontSize: 7 } }, "2027"));
          return [map, route, seal("s1", { left: 6, top: "70%" }, "05·01", -16), seal("s2", { right: 56, top: 26 }, "ARRIVE", 12)];
        })() : null,
        cur.lim && cur.lim.deco === "520" ? (() => {
          // 520：像一条刚发出去的消息——中下偏左浮着一个对话气泡「5 2 0」，旁边一行「正在输入…」三个点一跳一跳；
          //   一根细细的心电线从左到右横穿海报，跳到右边画成一颗心（中间会被头像挡住）
          const P = "#ff8fa8";
          const pulse = h("svg", { key: "pulse", viewBox: "0 0 300 60", preserveAspectRatio: "none", style: { position: "absolute", left: 0, right: 0, top: "40%", width: "100%", height: 54, opacity: .55, pointerEvents: "none" } },
            h("path", { d: "M0 30 L 222 30 L 230 16 L 238 44 L 244 30 L 250 30 C 250 20, 264 18, 264 28 C 264 18, 278 20, 278 30 C 278 38, 264 46, 264 48 C 264 46, 250 38, 250 30 M278 30 L 300 30", fill: "none", stroke: P, strokeWidth: 1.6, strokeLinejoin: "round", vectorEffect: "non-scaling-stroke", strokeDasharray: "600", style: { animation: "stPulse 4s linear infinite" } }));
          const bubble = h("div", { key: "bubble", style: { position: "absolute", left: 14, top: "70%", padding: "7px 14px", borderRadius: "16px 16px 16px 4px", background: P, color: "#4a1222", fontFamily: F_DISPLAY, fontSize: 20, letterSpacing: ".3em", boxShadow: "0 4px 12px rgba(0,0,0,.3)", pointerEvents: "none", transform: "rotate(-4deg)" } }, "520");
          const typing = h("div", { key: "typing", style: { position: "absolute", left: 18, top: "calc(70% + 46px)", display: "flex", gap: 4, padding: "6px 10px", borderRadius: 12, background: "rgba(255,255,255,.12)", pointerEvents: "none" } },
            [0, .2, .4].map(d => h("span", { key: d, style: { width: 6, height: 6, borderRadius: 9, background: "#ffd0db", animation: "stTyping 1.2s ease-in-out " + d + "s infinite" } })));
          return [h("style", { key: "s520" }, "@keyframes stPulse{0%{stroke-dashoffset:600}100%{stroke-dashoffset:-600}}@keyframes stTyping{0%,100%{transform:translateY(0);opacity:.4}50%{transform:translateY(-4px);opacity:1}}"), pulse, bubble, typing];
        })() : null,
        cur.lim && cur.lim.deco === "duanwu" ? (() => {
          // 端午：底边一条水墨的江水波纹；一条龙舟从左往右慢慢划过江面；顶上垂下一个五彩丝线编的香囊，穗子轻轻晃
          const J = "#c6e0a3";
          const river = h("svg", { key: "river", viewBox: "0 0 300 60", preserveAspectRatio: "none", style: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 70, pointerEvents: "none" } },
            h("path", { d: "M0 22 C 30 14, 60 30, 90 22 S 150 14, 180 22 S 240 30, 270 22 S 300 18, 300 18 L300 60 L0 60 Z", fill: "#2f5a46", opacity: .35 }),
            h("path", { d: "M0 34 C 40 26, 70 42, 110 34 S 180 26, 220 34 S 280 40, 300 32", fill: "none", stroke: J, strokeWidth: 1, opacity: .4 }),
            h("path", { d: "M0 46 C 50 40, 90 52, 140 46 S 230 40, 300 46", fill: "none", stroke: J, strokeWidth: .8, opacity: .3 }));
          const boat = h("svg", { key: "boat", viewBox: "0 0 120 40", style: { position: "absolute", left: -130, bottom: 30, width: 120, height: 40, pointerEvents: "none", animation: "stRow 22s linear infinite" } },
            h("path", { d: "M8 26 L 104 26 C 112 26, 116 20, 118 14 L 114 14 C 112 18, 108 20, 104 20 L 14 20 C 10 20, 6 22, 4 18 L 2 22 C 3 25, 5 26, 8 26 Z", fill: "#b5452f" }),
            h("path", { d: "M104 20 C 108 10, 116 6, 118 10 C 120 14, 114 16, 112 14", fill: "none", stroke: "#e2b04a", strokeWidth: 1.6 }), h("circle", { cx: 115, cy: 9, r: 1.2, fill: "#1a1a1a" }),
            [22, 36, 50, 64, 78, 92].map(x => h("g", { key: x }, h("circle", { cx: x, cy: 15, r: 2.4, fill: "#2b2b2b" }), h("path", { d: "M" + x + " 17 L " + (x - 6) + " 30", stroke: "#c8a06a", strokeWidth: 1.2 }))),
            h("path", { d: "M10 26 L 104 26", stroke: "#e2b04a", strokeWidth: 1 }));
          const sachet = h("svg", { key: "sachet", viewBox: "0 0 40 110", style: { position: "absolute", right: 22, top: 0, width: 36, height: 99, pointerEvents: "none", transformOrigin: "50% 0", animation: "stSway 3.8s ease-in-out infinite", filter: "drop-shadow(0 3px 5px rgba(0,0,0,.3))" } },
            h("path", { d: "M20 0 L20 30", stroke: "#e2b04a", strokeWidth: 1.2 }),
            h("path", { d: "M20 30 L 34 46 L 20 64 L 6 46 Z", fill: "#c7463a" }), h("path", { d: "M20 34 L 30 46 L 20 58 L 10 46 Z", fill: "none", stroke: "#e2b04a", strokeWidth: 1 }),
            h("path", { d: "M13 46 L27 46 M20 39 L20 53", stroke: "#e2b04a", strokeWidth: .8 }),
            [["#e2b04a", 14], ["#3f8f5a", 18], ["#2f5fa0", 22], ["#c7463a", 26]].map(([c, x], i) => h("path", { key: i, d: "M" + x + " 64 C " + (x - 1) + " 80, " + (x + 1) + " 92, " + x + " 108", stroke: c, strokeWidth: 1.4, fill: "none" })));
          return [h("style", { key: "dws" }, "@keyframes stRow{0%{transform:translateX(0)}100%{transform:translateX(560px)}}@keyframes stSway{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}"), river, boat, sachet];
        })() : null,
        cur.lim && cur.lim.deco === "grad" ? (() => {
          // 毕业季：几顶学士帽被抛起来，转着往上飞、再落下；一张卷起来系着丝带的证书斜斜地压在下沿；几片纸屑从上面飘
          const C = "#e4c77d";
          const cap = (k, left, delay, dur, sz) => h("svg", { key: k, viewBox: "0 0 40 30", style: { position: "absolute", left: left + "%", bottom: -40, width: sz, height: sz * .75, opacity: 0, pointerEvents: "none", animation: "stToss2 " + dur + "s ease-out " + delay + "s infinite" } },
            h("path", { d: "M20 2 L 38 10 L 20 18 L 2 10 Z", fill: "#1d2333", stroke: C, strokeWidth: .8 }), h("path", { d: "M9 14 L 9 21 C 14 25, 26 25, 31 21 L 31 14 L 20 18 Z", fill: "#262d40" }),
            h("path", { d: "M20 10 L 33 12 L 33 22", stroke: C, strokeWidth: 1, fill: "none" }), h("circle", { cx: 33, cy: 23, r: 1.6, fill: C }));
          const diploma = h("svg", { key: "diploma", viewBox: "0 0 120 36", style: { position: "absolute", left: 10, bottom: 58, width: 120, height: 36, transform: "rotate(-12deg)", pointerEvents: "none", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.35))" } },
            h("rect", { x: 6, y: 8, width: 108, height: 20, rx: 10, fill: "#f4ecd8" }), h("ellipse", { cx: 112, cy: 18, rx: 4, ry: 10, fill: "#e2d6b8" }),
            h("rect", { x: 54, y: 6, width: 10, height: 24, fill: "#a8323a" }), h("path", { d: "M59 30 L 52 36 M59 30 L 66 36", stroke: "#a8323a", strokeWidth: 3, strokeLinecap: "round" }));
          const confetti = Array.from({ length: 10 }, (_, i) => h("span", { key: "cf" + i, style: { position: "absolute", left: ((i * 41) % 96) + "%", top: -10, width: 5, height: 8, background: [C, "#f4ecd8", "#a8c4e0"][i % 3], opacity: 0, pointerEvents: "none", animation: "stConf " + (7 + i % 4) + "s linear " + (i * .9) + "s infinite" } }));
          return [h("style", { key: "grs" }, "@keyframes stToss2{0%{transform:translateY(0) rotate(0);opacity:0}10%{opacity:.9}55%{transform:translateY(-380px) rotate(200deg);opacity:.9}100%{transform:translateY(-120px) rotate(380deg);opacity:0}}@keyframes stConf{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.8}100%{transform:translate(30px,470px) rotate(540deg);opacity:0}}"),
            diploma, cap("c1", 18, 0, 7, 40), cap("c2", 64, 2.4, 8, 34), cap("c3", 82, 4.6, 7.5, 30)].concat(confetti);
        })() : null,
        cur.lim && cur.lim.deco === "sea" ? (() => {
          // 海边：下面三层浪一层压一层、慢慢左右推；水面上一道道碎光闪；沙滩那条边上散着一只贝壳和一颗小海星
          const wave = (k, bottom, col, op, dur, amp) => h("svg", { key: k, viewBox: "0 0 600 40", preserveAspectRatio: "none", style: { position: "absolute", left: "-50%", bottom: bottom, width: "200%", height: 40, opacity: op, pointerEvents: "none", animation: "stWave " + dur + "s ease-in-out infinite alternate" } },
            h("path", { d: "M0 20 C 50 " + (20 - amp) + ", 100 " + (20 + amp) + ", 150 20 S 250 " + (20 - amp) + ", 300 20 S 400 " + (20 + amp) + ", 450 20 S 550 " + (20 - amp) + ", 600 20 L600 40 L0 40 Z", fill: col }));
          const glint = (k, l, b, d) => h("span", { key: k, style: { position: "absolute", left: l + "%", bottom: b, width: 18, height: 2, borderRadius: 2, background: "#e8fbff", opacity: 0, pointerEvents: "none", animation: "stGlint 2.8s ease-in-out " + d + "s infinite" } });
          const shell = h("svg", { key: "shell", viewBox: "0 0 30 26", style: { position: "absolute", left: 18, bottom: 70, width: 34, height: 29, transform: "rotate(-14deg)", pointerEvents: "none", filter: "drop-shadow(0 2px 3px rgba(0,0,0,.3))" } },
            h("path", { d: "M15 24 C 4 22, 1 12, 4 6 C 8 1, 22 1, 26 6 C 29 12, 26 22, 15 24 Z", fill: "#f6e6d6" }),
            [6, 10, 15, 20, 24].map(x => h("path", { key: x, d: "M15 24 L " + x + " 4", stroke: "#d8b89a", strokeWidth: .8 })));
          const star = h("svg", { key: "star", viewBox: "0 0 24 24", style: { position: "absolute", left: 58, bottom: 62, width: 22, height: 22, transform: "rotate(18deg)", pointerEvents: "none" } },
            h("path", { d: "M12 1 L14.5 8.5 L22.5 9 L16.2 14 L18.5 22 L12 17.5 L5.5 22 L7.8 14 L1.5 9 L9.5 8.5 Z", fill: "#f2a07a", stroke: "#e07a52", strokeWidth: .6, strokeLinejoin: "round" }));
          return [h("style", { key: "ses" }, "@keyframes stWave{0%{transform:translateX(0)}100%{transform:translateX(12%)}}@keyframes stGlint{0%,100%{opacity:0;transform:scaleX(.4)}50%{opacity:.8;transform:scaleX(1)}}"),
            wave("w1", 26, "#3d8ea0", .28, 6, 8), wave("w2", 12, "#5fb4c4", .3, 5, 6), wave("w3", 0, "#9fe0e6", .32, 4, 5),
            glint("g1", 20, 40, 0), glint("g2", 60, 30, 1), glint("g3", 40, 50, 1.8), glint("g4", 78, 44, .6), shell, star];
        })() : null,
        cur.lim && cur.lim.deco === "matsuri" ? (() => {
          // 夏夜祭典：上沿一排暖黄的灯笼串，灯一明一暗地呼吸；夜空里烟花一朵接一朵炸开（实心的彩色火花，跟新年那种细线不一样）；几只萤火虫在下半张慢慢飘
          const lamp = (k, x, d) => h("div", { key: k, style: { position: "absolute", left: x + "%", top: 4, width: 12, height: 15, marginLeft: -6, borderRadius: "45%", background: "radial-gradient(circle at 50% 40%, #ffe2a8, #ffb36b 60%, #d9783a)", boxShadow: "0 0 14px 4px rgba(255,179,107,.45)", pointerEvents: "none", animation: "stLamp 2.6s ease-in-out " + d + "s infinite" } },
            h("div", { style: { position: "absolute", left: 5, right: 5, top: -3, height: 3, background: "#5a3a2a" } }), h("div", { style: { position: "absolute", left: 5, right: 5, bottom: -3, height: 3, background: "#5a3a2a" } }));
          const string = h("svg", { key: "string", viewBox: "0 0 300 30", preserveAspectRatio: "none", style: { position: "absolute", left: 0, top: 0, width: "100%", height: 26, pointerEvents: "none" } },
            h("path", { d: "M-4 2 Q 150 10 304 2", stroke: "#5a3a2a", strokeWidth: 1.2, fill: "none" }));
          const burst = (k, l, t, col, d, r) => h("div", { key: k, style: { position: "absolute", left: l + "%", top: t + "%", width: r * 2, height: r * 2, marginLeft: -r, marginTop: -r, pointerEvents: "none", opacity: 0, animation: "stBurst 3.4s ease-out " + d + "s infinite" } },
            Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 360; return h("span", { key: i, style: { position: "absolute", left: "50%", top: "50%", width: 4, height: 4, marginLeft: -2, marginTop: -2, borderRadius: 9, background: col, boxShadow: "0 0 6px " + col, transform: "rotate(" + a + "deg) translateY(-" + r + "px)" } }); }));
          const fly = (k, l, t, d) => h("span", { key: k, style: { position: "absolute", left: l + "%", top: t + "%", width: 4, height: 4, borderRadius: 9, background: "#f6ff9a", boxShadow: "0 0 8px 2px rgba(246,255,154,.7)", opacity: 0, pointerEvents: "none", animation: "stFly 6s ease-in-out " + d + "s infinite" } });
          return [h("style", { key: "mts" }, "@keyframes stLamp{0%,100%{opacity:.75}50%{opacity:1}}@keyframes stBurst{0%{transform:scale(.2);opacity:0}12%{opacity:1}60%{transform:scale(1);opacity:.9}100%{transform:scale(1.15);opacity:0}}@keyframes stFly{0%,100%{transform:translate(0,0);opacity:0}25%{opacity:.9}50%{transform:translate(14px,-18px);opacity:.4}75%{opacity:.9}}"),
            string, lamp("l1", 8, 0), lamp("l2", 22, .5), lamp("l3", 36, 1), lamp("l4", 50, 1.5), lamp("l5", 64, .8), lamp("l6", 78, .3), lamp("l7", 92, 1.2),
            burst("b1", 80, 22, "#ffb36b", 0, 30), burst("b2", 18, 34, "#ff7aa8", 1.3, 24), burst("b3", 64, 12, "#9fd8ff", 2.4, 22),
            fly("f1", 14, 72, 0), fly("f2", 40, 82, 2), fly("f3", 74, 66, 3.6), fly("f4", 28, 60, 1.2)];
        })() : null,
        cur.lim && cur.lim.deco === "qixi" ? (() => {
          // 七夕：一道银河从左下斜着铺到右上（一大片很淡的光雾＋密密的小星点）；银河两岸各一颗亮星（牛郎、织女）一闪一闪；几只喜鹊剪影从银河上飞过去
          const band = h("div", { key: "band", style: { position: "absolute", left: "-30%", top: "38%", width: "160%", height: 120, transform: "rotate(-38deg)", background: "radial-gradient(ellipse at center, rgba(231,200,245,.22), rgba(160,170,255,.1) 45%, transparent 70%)", pointerEvents: "none" } });
          const dots = Array.from({ length: 46 }, (_, i) => { const t = (i * 37 % 100) / 100, off = ((i * 53 % 100) / 100 - .5) * 70;
            const x = 4 + t * 92, y = 86 - t * 78 + off * .35;
            return h("span", { key: "d" + i, style: { position: "absolute", left: x + "%", top: y + "%", width: i % 5 ? 2 : 3, height: i % 5 ? 2 : 3, borderRadius: 9, background: "#f3e8ff", opacity: .25 + (i % 4) * .15, pointerEvents: "none" } }); });
          const star = (k, l, t, d) => h("svg", { key: k, viewBox: "0 0 30 30", style: { position: "absolute", left: l + "%", top: t + "%", width: 26, height: 26, marginLeft: -13, marginTop: -13, pointerEvents: "none", animation: "stTwinkle2 2.8s ease-in-out " + d + "s infinite", filter: "drop-shadow(0 0 6px #e7c8f5)" } },
            h("path", { d: "M15 1 L17 13 L29 15 L17 17 L15 29 L13 17 L1 15 L13 13 Z", fill: "#fff8ff" }));
          const bird = (k, d, top) => h("svg", { key: k, viewBox: "0 0 30 14", style: { position: "absolute", left: -40, top: top + "%", width: 26, height: 12, pointerEvents: "none", animation: "stMagpie 12s linear " + d + "s infinite" } },
            h("path", { d: "M1 8 C 6 2, 11 2, 15 7 C 19 2, 24 2, 29 8 C 24 5, 19 6, 15 10 C 11 6, 6 5, 1 8 Z", fill: "#0e1030", opacity: .85 }));
          return [h("style", { key: "qxs" }, "@keyframes stTwinkle2{0%,100%{opacity:.5;transform:scale(.8)}50%{opacity:1;transform:scale(1.1)}}@keyframes stMagpie{0%{transform:translate(0,0)}100%{transform:translate(460px,-200px)}}"),
            band].concat(dots, [star("s1", 12, 72, 0), star("s2", 88, 30, 1.4), bird("m1", 0, 70), bird("m2", 1.2, 74), bird("m3", 6, 66)]);
        })() : null,
        cur.lim && cur.lim.deco === "racing" ? (() => {
          // 赛车：几道速度线从右往左一闪而过；底边一条黑白格的终点线；右上一面方格旗在风里抖；左侧竖着一排起跑灯，红灯一颗颗亮起来
          const R = "#e8473a";
          const speed = Array.from({ length: 9 }, (_, i) => h("span", { key: "sp" + i, style: { position: "absolute", right: -120, top: (12 + i * 9) + "%", width: 60 + (i % 3) * 40, height: i % 3 ? 1 : 2, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.55))", pointerEvents: "none", animation: "stSpeed " + (1.1 + (i % 4) * .3) + "s linear " + (i * .37) + "s infinite" } }));
          const checker = h("div", { key: "checker", style: { position: "absolute", left: 0, right: 0, bottom: 0, height: 16, opacity: .28, backgroundImage: "linear-gradient(45deg, #fff 25%, transparent 25%, transparent 75%, #fff 75%), linear-gradient(45deg, #fff 25%, transparent 25%, transparent 75%, #fff 75%)", backgroundSize: "16px 16px", backgroundPosition: "0 0, 8px 8px", pointerEvents: "none" } });
          const flag = h("svg", { key: "flag", viewBox: "0 0 60 60", style: { position: "absolute", right: 14, top: 10, width: 58, height: 58, pointerEvents: "none", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.4))" } },
            h("line", { x1: 6, y1: 4, x2: 6, y2: 58, stroke: "#bbb", strokeWidth: 2 }),
            h("g", { style: { transformOrigin: "6px 8px", animation: "stFlutter 1.2s ease-in-out infinite" } },
              Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 }, (_, c) => h("rect", { key: r + "_" + c, x: 6 + c * 9, y: 6 + r * 7 + Math.sin(c) * 2, width: 9, height: 7, fill: (r + c) % 2 ? "#111" : "#f4f4f4" })))));
          const lights = h("div", { key: "lights", style: { position: "absolute", left: 12, top: "40%", display: "flex", flexDirection: "column", gap: 6, padding: "6px 5px", borderRadius: 6, background: "rgba(10,10,10,.7)", pointerEvents: "none" } },
            [0, 1, 2, 3, 4].map(i => h("span", { key: i, style: { width: 10, height: 10, borderRadius: 9, background: "#3a1212", animation: "stStart 5s steps(1) " + (i * .6) + "s infinite" } })));
          return [h("style", { key: "rcs" }, "@keyframes stSpeed{0%{transform:translateX(0);opacity:0}20%{opacity:1}100%{transform:translateX(-520px);opacity:0}}@keyframes stFlutter{0%,100%{transform:skewY(-4deg)}50%{transform:skewY(4deg)}}@keyframes stStart{0%{background:#3a1212;box-shadow:none}10%{background:" + R + ";box-shadow:0 0 8px " + R + "}70%{background:" + R + ";box-shadow:0 0 8px " + R + "}80%{background:#3a1212;box-shadow:none}}"),
            checker, flag, lights].concat(speed);
        })() : null,
        cur.lim && cur.lim.deco === "midautumn" ? (() => {
          // 中秋：右上一轮很大的满月（暖金、带淡淡的月面纹、外面一圈晕光），一缕薄云从月前慢慢飘过；左边几盏孔明灯从下往上慢慢升
          const moon = h("div", { key: "moon", style: { position: "absolute", right: -36, top: -34, width: 124, height: 124, borderRadius: 999, pointerEvents: "none", opacity: .9,
            background: "radial-gradient(circle at 40% 38%, #fff6d8, #f3d98a 55%, #e0b85a)", boxShadow: "0 0 50px 16px rgba(243,217,138,.35)" } },
            h("div", { style: { position: "absolute", left: 40, top: 54, width: 28, height: 18, borderRadius: "50%", background: "rgba(200,160,80,.25)" } }),
            h("div", { style: { position: "absolute", left: 80, top: 82, width: 20, height: 14, borderRadius: "50%", background: "rgba(200,160,80,.2)" } }),
            h("div", { style: { position: "absolute", left: 62, top: 30, width: 14, height: 10, borderRadius: "50%", background: "rgba(200,160,80,.18)" } }));
          const cloud = h("svg", { key: "cloud", viewBox: "0 0 160 40", style: { position: "absolute", right: -40, top: 46, width: 150, height: 38, opacity: .7, pointerEvents: "none", filter: "blur(2px)", animation: "stCloud 18s ease-in-out infinite alternate" } },
            h("ellipse", { cx: 50, cy: 24, rx: 46, ry: 11, fill: "#3a3460" }), h("ellipse", { cx: 96, cy: 20, rx: 40, ry: 13, fill: "#3a3460" }), h("ellipse", { cx: 130, cy: 26, rx: 26, ry: 9, fill: "#3a3460" }));
          const lantern = (k, left, delay, dur, sz) => h("div", { key: k, style: { position: "absolute", left: left + "%", bottom: -40, width: sz, height: sz * 1.25, borderRadius: "40% 40% 30% 30%", pointerEvents: "none", opacity: 0,
            background: "linear-gradient(180deg, #ffd88a, #ff9c4a)", boxShadow: "0 0 14px 4px rgba(255,170,80,.45)", animation: "stLift " + dur + "s ease-in " + delay + "s infinite" } });
          return [h("style", { key: "mas" }, "@keyframes stCloud{0%{transform:translateX(0)}100%{transform:translateX(-90px)}}@keyframes stLift{0%{transform:translate(0,0);opacity:0}10%{opacity:.9}100%{transform:translate(24px,-480px);opacity:0}}"),
            moon, cloud, lantern("l1", 10, 0, 14, 14), lantern("l2", 24, 4, 16, 11), lantern("l3", 6, 8.5, 15, 9), lantern("l4", 34, 11, 17, 10)];
        })() : null,
        cur.lim && cur.lim.deco === "magic" ? (() => {
          // 魔法大陆：右上一个慢慢旋转的魔法阵（两圈细环、中间六芒星、外圈一圈符文点）；几颗发光的小光团从下往上螺旋着飘；左下一本翻开的书，书页上浮着一点光
          const M = "#c9b6ff";
          const circle = h("svg", { key: "circle", viewBox: "0 0 120 120", style: { position: "absolute", right: -26, top: -22, width: 150, height: 150, opacity: .45, pointerEvents: "none", animation: "stSpin 40s linear infinite", filter: "drop-shadow(0 0 6px " + M + ")" } },
            h("circle", { cx: 60, cy: 60, r: 56, fill: "none", stroke: M, strokeWidth: .8 }), h("circle", { cx: 60, cy: 60, r: 48, fill: "none", stroke: M, strokeWidth: .6, strokeDasharray: "2 4" }),
            h("path", { d: "M60 16 L98 82 L22 82 Z M60 104 L22 38 L98 38 Z", fill: "none", stroke: M, strokeWidth: .8 }), h("circle", { cx: 60, cy: 60, r: 12, fill: "none", stroke: M, strokeWidth: .8 }),
            Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return h("circle", { key: i, cx: 60 + 52 * Math.cos(a), cy: 60 + 52 * Math.sin(a), r: i % 2 ? 1 : 1.8, fill: M }); }));
          const orb = (k, left, delay, dur, sz) => h("span", { key: k, style: { position: "absolute", left: left + "%", bottom: -20, width: sz, height: sz, borderRadius: 999, background: "radial-gradient(circle, #fff 0, " + M + " 45%, transparent 70%)", opacity: 0, pointerEvents: "none", animation: "stOrb " + dur + "s ease-in-out " + delay + "s infinite" } });
          const book = h("svg", { key: "book", viewBox: "0 0 80 50", style: { position: "absolute", left: 10, top: "68%", width: 80, height: 50, transform: "rotate(-8deg)", pointerEvents: "none", filter: "drop-shadow(0 4px 6px rgba(0,0,0,.4))" } },
            h("path", { d: "M40 12 C 30 6, 14 6, 4 10 L 4 44 C 14 40, 30 40, 40 46 Z", fill: "#efe6d2" }), h("path", { d: "M40 12 C 50 6, 66 6, 76 10 L 76 44 C 66 40, 50 40, 40 46 Z", fill: "#f6efde" }),
            h("path", { d: "M40 12 L40 46", stroke: "#b8a888", strokeWidth: 1 }), [18, 24, 30].map(y => h("path", { key: y, d: "M10 " + y + " C 20 " + (y - 2) + ", 30 " + (y - 2) + ", 36 " + y + " M44 " + y + " C 52 " + (y - 2) + ", 62 " + (y - 2) + ", 70 " + y, stroke: "#c8b898", strokeWidth: .6, fill: "none" })),
            h("circle", { cx: 40, cy: 4, r: 3, fill: "#fff", style: { filter: "drop-shadow(0 0 4px " + M + ")" } }));
          return [h("style", { key: "mgs" }, "@keyframes stSpin{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}@keyframes stOrb{0%{transform:translate(0,0);opacity:0}15%{opacity:.9}50%{transform:translate(18px,-230px)}100%{transform:translate(-14px,-460px);opacity:0}}"),
            circle, book, orb("o1", 16, 0, 9, 12), orb("o2", 44, 2.6, 10, 9), orb("o3", 72, 1.2, 11, 14), orb("o4", 86, 5, 9.5, 8), orb("o5", 30, 6.4, 10.5, 10)];
        })() : null,
        cur.lim && cur.lim.deco === "cyber" ? (() => {
          // 赛博朋克：整张压一层很淡的扫描线；右上一块竖排的霓虹招牌（青、品红两色，偶尔闪一下像接触不良）；画面偶尔横着错一下位，像信号故障；下沿一排细细的城市楼影
          const C1 = "#3ff0e0", C2 = "#ff3fa4";
          const scan = h("div", { key: "scan", style: { position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(0deg, rgba(63,240,224,.05) 0 1px, transparent 1px 3px)", pointerEvents: "none" } });
          const sign = h("div", { key: "sign", style: { position: "absolute", right: 16, top: 14, padding: "6px 4px", border: "1.5px solid " + C2, borderRadius: 4, display: "flex", flexDirection: "column", alignItems: "center", gap: 1, pointerEvents: "none",
            boxShadow: "0 0 10px " + C2 + ", inset 0 0 8px " + C2 + "66", animation: "stNeon 6s steps(1) infinite" } },
            ["夜", "城", "2", "0", "7", "7"].map((ch, i) => h("span", { key: i, style: { fontFamily: F_DISPLAY, fontSize: 13, lineHeight: 1.05, color: i < 2 ? C1 : C2, textShadow: "0 0 6px " + (i < 2 ? C1 : C2) } }, ch)));
          const glitch = h("div", { key: "glitch", style: { position: "absolute", left: 0, right: 0, top: "30%", height: 10, background: "linear-gradient(90deg, transparent, " + C1 + "55, " + C2 + "55, transparent)", mixBlendMode: "screen", opacity: 0, pointerEvents: "none", animation: "stGlitch 4.5s steps(1) infinite" } });
          const skyline = h("svg", { key: "sky", viewBox: "0 0 300 50", preserveAspectRatio: "none", style: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 54, opacity: .55, pointerEvents: "none" } },
            h("path", { d: "M0 50 L0 30 L14 30 L14 18 L24 18 L24 34 L38 34 L38 10 L46 10 L46 6 L50 6 L50 10 L58 10 L58 28 L74 28 L74 22 L90 22 L90 36 L104 36 L104 14 L118 14 L118 30 L134 30 L134 4 L142 4 L142 30 L160 30 L160 20 L176 20 L176 38 L192 38 L192 12 L206 12 L206 26 L222 26 L222 16 L236 16 L236 34 L252 34 L252 8 L262 8 L262 30 L280 30 L280 22 L300 22 L300 50 Z", fill: "#0a0818", stroke: C1, strokeWidth: .6, vectorEffect: "non-scaling-stroke" }),
            [[42, 14], [108, 20], [138, 10], [196, 18], [256, 14], [20, 24], [164, 26]].map((q, i) => h("rect", { key: i, x: q[0], y: q[1], width: 2, height: 2, fill: i % 2 ? C2 : C1 })));
          return [h("style", { key: "cys" }, "@keyframes stNeon{0%,100%{opacity:1}46%{opacity:1}47%{opacity:.25}48%{opacity:1}49%{opacity:.4}50%{opacity:1}}@keyframes stGlitch{0%,100%{opacity:0;transform:translate(0,0)}61%{opacity:.9;transform:translate(-8px,40px)}62%{opacity:0}83%{opacity:.7;transform:translate(10px,160px)}84%{opacity:0}}"),
            scan, skyline, sign, glitch];
        })() : null,
        cur.lim && cur.lim.deco === "halloween27" ? (() => {
          // 万圣夜 2027（她 2026-12-26「做跟今年不一样的」）：今年是南瓜、蝙蝠、蛛网的橘紫；这期换成一座古堡的夜——
          //   紫月挂在上方，底下一排尖顶古堡剪影；几只半透明的小幽灵从下往上慢慢浮、左右摆；下沿一排蜡烛，火苗一跳一跳
          const moon = h("div", { key: "moon", style: { position: "absolute", right: 18, top: 14, width: 56, height: 56, borderRadius: 999, background: "radial-gradient(circle at 42% 40%, #f2ecff, #c8b8f0 60%, #9a86d8)", boxShadow: "0 0 40px 10px rgba(200,184,240,.3)", opacity: .75, pointerEvents: "none" } });
          const castle = h("svg", { key: "castle", viewBox: "0 0 300 80", preserveAspectRatio: "none", style: { position: "absolute", left: 0, right: 0, bottom: 34, width: "100%", height: 80, pointerEvents: "none" } },
            h("path", { d: "M0 80 L0 56 L20 56 L20 40 L26 30 L32 40 L32 56 L60 56 L60 34 L66 34 L66 20 L72 8 L78 20 L78 34 L84 34 L84 56 L120 56 L120 46 L140 46 L140 28 L148 14 L156 28 L156 46 L176 46 L176 56 L208 56 L208 30 L214 18 L220 30 L220 56 L250 56 L250 42 L262 42 L262 26 L268 16 L274 26 L274 56 L300 56 L300 80 Z", fill: "#0c0a1c" }),
            [[69, 26], [145, 34], [212, 38], [265, 34], [26, 46]].map((q, i) => h("rect", { key: i, x: q[0], y: q[1], width: 3, height: 5, fill: "#f0c060", opacity: .8 })));
          const ghost = (k, left, delay, dur) => h("svg", { key: k, viewBox: "0 0 30 36", style: { position: "absolute", left: left + "%", bottom: 60, width: 26, height: 31, opacity: 0, pointerEvents: "none", animation: "stGhost " + dur + "s ease-in-out " + delay + "s infinite" } },
            h("path", { d: "M15 2 C 6 2, 3 10, 3 18 L 3 34 L 8 30 L 12 34 L 15 30 L 18 34 L 22 30 L 27 34 L 27 18 C 27 10, 24 2, 15 2 Z", fill: "#f4f0ff", opacity: .7 }),
            h("circle", { cx: 11, cy: 15, r: 1.8, fill: "#2a2440" }), h("circle", { cx: 19, cy: 15, r: 1.8, fill: "#2a2440" }));
          const candle = (k, left, h1, d) => h("div", { key: k, style: { position: "absolute", left: left + "%", bottom: 116, width: 8, height: h1, background: "linear-gradient(180deg, #f6efe0, #d8ccb4)", borderRadius: 2, pointerEvents: "none" } },
            h("span", { style: { position: "absolute", left: 1, top: -11, width: 6, height: 10, borderRadius: "50% 50% 40% 40%", background: "radial-gradient(circle at 50% 70%, #fff6c8, #ffb23a 60%, transparent 70%)", boxShadow: "0 0 10px 3px rgba(255,178,58,.5)", animation: "stFlame .6s ease-in-out " + d + "s infinite alternate" } }));
          return [h("style", { key: "h27s" }, "@keyframes stGhost{0%{transform:translate(0,0);opacity:0}15%{opacity:.85}50%{transform:translate(14px,-170px)}85%{opacity:.6}100%{transform:translate(-10px,-330px);opacity:0}}@keyframes stFlame{0%{transform:scale(1,1)}100%{transform:scale(.85,1.15)}}"),
            moon, castle, ghost("g1", 14, 0, 10), ghost("g2", 46, 3.4, 11), ghost("g3", 78, 6.8, 10.5),
            candle("c1", 5, 18, 0), candle("c2", 10, 26, .3), candle("c3", 15, 14, .15)];
        })() : null,
        cur.lim && cur.lim.deco === "firstsnow" ? (() => {
          // 初雪：跟圣诞那种小雪点不一样——几片大的六角雪花，带细节、慢慢转着飘；底边一层刚积起来的薄雪，软软的鼓包；角落玻璃上起了一层雾，雾里被人用手指画了一颗小心
          const flake = (k, left, delay, dur, sz) => h("svg", { key: k, viewBox: "-12 -12 24 24", style: { position: "absolute", left: left + "%", top: -30, width: sz, height: sz, opacity: 0, pointerEvents: "none", animation: "stFlake " + dur + "s linear " + delay + "s infinite" } },
            [0, 60, 120].map(a => h("g", { key: a, transform: "rotate(" + a + ")" },
              h("line", { x1: 0, y1: -11, x2: 0, y2: 11, stroke: "#fff", strokeWidth: 1.2, strokeLinecap: "round" }),
              h("path", { d: "M0 -7 L-3 -10 M0 -7 L3 -10 M0 7 L-3 10 M0 7 L3 10 M0 -3 L-2 -5 M0 -3 L2 -5 M0 3 L-2 5 M0 3 L2 5", stroke: "#fff", strokeWidth: 1, strokeLinecap: "round" }))));
          const drift = h("svg", { key: "drift", viewBox: "0 0 300 30", preserveAspectRatio: "none", style: { position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 30, pointerEvents: "none" } },
            h("path", { d: "M0 30 L0 18 C 20 10, 40 14, 60 12 C 84 8, 100 16, 124 12 C 150 6, 170 14, 196 10 C 222 6, 240 16, 266 12 C 282 10, 292 14, 300 12 L300 30 Z", fill: "#eef3f8", opacity: .85 }));
          const fog = h("div", { key: "fog", style: { position: "absolute", right: 8, top: "24%", width: 86, height: 70, borderRadius: 10, background: "radial-gradient(ellipse at center, rgba(238,243,248,.32), rgba(238,243,248,.08) 70%, transparent)", pointerEvents: "none" } },
            h("svg", { viewBox: "0 0 30 26", style: { position: "absolute", left: 28, top: 20, width: 30, height: 26 } }, h("path", { d: "M15 24 C 6 17, 2 12, 2 7.5 C 2 4, 4.5 2, 7.5 2 C 10 2, 12.5 3.5, 15 6.5 C 17.5 3.5, 20 2, 22.5 2 C 25.5 2, 28 4, 28 7.5 C 28 12, 24 17, 15 24 Z", fill: "none", stroke: "rgba(255,255,255,.65)", strokeWidth: 1.6, strokeLinecap: "round" })));
          return [h("style", { key: "fss" }, "@keyframes stFlake{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.85}100%{transform:translate(-30px,480px) rotate(220deg);opacity:0}}"),
            fog, drift, flake("f1", 18, 0, 13, 20), flake("f2", 52, 3.5, 15, 14), flake("f3", 80, 1.6, 14, 24), flake("f4", 34, 7, 16, 12), flake("f5", 66, 9.5, 13.5, 16), flake("f6", 90, 5.4, 15.5, 11)];
        })() : null,
        cur.lim && cur.lim.deco === "youth" ? (() => {
          // 少年时：像一页课本——整张淡淡的横格线，左边一道红色页边线；右上用铅笔画的相合伞（伞下一边一颗小心、一边两道写名字的横线，不写具体字母），
          //   一只纸飞机慢慢从左往右滑过；左下一张折起来的小纸条
          const lines = h("div", { key: "lines", style: { position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(0deg, transparent 0 21px, rgba(191,227,242,.12) 21px 22px)", pointerEvents: "none" } });
          const margin = h("div", { key: "margin", style: { position: "absolute", left: 30, top: 0, bottom: 0, width: 1, background: "rgba(232,120,120,.3)", pointerEvents: "none" } });
          const umbrella = h("svg", { key: "umb", viewBox: "0 0 60 60", style: { position: "absolute", right: 14, top: 12, width: 62, height: 62, opacity: .6, pointerEvents: "none", transform: "rotate(6deg)" } },
            h("path", { d: "M30 6 L30 56 M8 22 L30 6 L52 22", fill: "none", stroke: "#e8eef2", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" }),
            h("path", { d: "M30 2 l2 3 -2 1 -2 -1 Z", fill: "#f0a0a8" }),
            h("path", { d: "M20 36 C 16 32, 16 28, 19 28 C 21 28, 22 30, 22 30 C 22 30, 23 28, 25 28 C 28 28, 28 32, 24 36 L22 38 Z", fill: "none", stroke: "#f0a0a8", strokeWidth: 1.1 }), h("path", { d: "M34 32 L44 32 M34 38 L42 38", stroke: "#e8eef2", strokeWidth: 1.2, strokeLinecap: "round" }));
          const plane = h("svg", { key: "plane", viewBox: "0 0 40 24", style: { position: "absolute", left: -50, top: "28%", width: 40, height: 24, pointerEvents: "none", animation: "stGlide 13s ease-in-out infinite" } },
            h("path", { d: "M2 12 L38 2 L18 22 L16 14 Z", fill: "#f6f8fa" }), h("path", { d: "M16 14 L38 2 L20 16 Z", fill: "#d8e2ea" }));
          const note = h("svg", { key: "note", viewBox: "0 0 40 30", style: { position: "absolute", left: 14, top: "70%", width: 46, height: 34, transform: "rotate(-14deg)", pointerEvents: "none", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.3))" } },
            h("path", { d: "M2 4 L30 2 L38 10 L36 28 L4 26 Z", fill: "#fdfbf4" }), h("path", { d: "M30 2 L30 10 L38 10", fill: "#e8e2d2" }),
            [10, 15, 20].map(y => h("path", { key: y, d: "M8 " + y + " L28 " + (y - .5), stroke: "#b8c8d8", strokeWidth: .8 })));
          return [h("style", { key: "yts" }, "@keyframes stGlide{0%{transform:translate(0,0) rotate(-6deg)}50%{transform:translate(240px,-30px) rotate(4deg)}100%{transform:translate(480px,10px) rotate(-4deg)}}"),
            lines, margin, umbrella, plane, note];
        })() : null,
        cur.lim && cur.lim.deco === "xmas27" ? (() => {
          // 圣诞 2027（跟今年墨绿冬青、小雪点那期分开）：酒红底，从上沿垂下几颗长短不一的玻璃球挂饰（金、白、深绿，带高光，轻轻晃）；
          //   挂饰之间一串小暖灯一明一暗；下沿一圈金色的细碎亮片慢慢闪
          const bauble = (k, x, len, col, sz, d) => h("div", { key: k, style: { position: "absolute", left: x + "%", top: 0, width: sz, height: len + sz, marginLeft: -sz / 2, pointerEvents: "none", transformOrigin: "50% 0", animation: "stSway 4s ease-in-out " + d + "s infinite" } },
            h("div", { style: { position: "absolute", left: sz / 2 - .5, top: 0, width: 1, height: len, background: "#e6c27a" } }),
            h("div", { style: { position: "absolute", left: sz / 2 - 3, top: len - 3, width: 6, height: 5, borderRadius: 1, background: "#e6c27a" } }),
            h("div", { style: { position: "absolute", left: 0, top: len, width: sz, height: sz, borderRadius: 999, background: "radial-gradient(circle at 35% 30%, #fff 0, " + col + " 35%, " + col + " 70%, rgba(0,0,0,.35))", boxShadow: "0 4px 10px rgba(0,0,0,.35)" } }));
          const bulbs = Array.from({ length: 9 }, (_, i) => h("span", { key: "lb" + i, style: { position: "absolute", left: (6 + i * 11) + "%", top: 8 + (i % 2) * 6, width: 5, height: 5, borderRadius: 9, background: "#ffd98a", boxShadow: "0 0 8px 2px rgba(255,217,138,.7)", pointerEvents: "none", animation: "stLamp 1.8s ease-in-out " + (i * .23) + "s infinite" } }));
          const spark = Array.from({ length: 12 }, (_, i) => h("span", { key: "sk" + i, style: { position: "absolute", left: ((i * 29) % 94 + 3) + "%", bottom: 8 + (i % 3) * 7, width: 3, height: 3, borderRadius: 9, background: "#f3d98a", pointerEvents: "none", animation: "stTwinkle 2.4s ease-in-out " + (i * .3) + "s infinite" } }));
          return [h("style", { key: "x27s" }, "@keyframes stSway{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}@keyframes stLamp{0%,100%{opacity:.55}50%{opacity:1}}@keyframes stTwinkle{0%,100%{opacity:.2;transform:scale(.7)}50%{opacity:.9;transform:scale(1)}}"),
            bauble("o1", 62, 34, "#d9b25a", 20, 0), bauble("o2", 74, 62, "#f2efe6", 16, .6), bauble("o3", 86, 22, "#2f6a48", 22, 1.2), bauble("o4", 94, 48, "#d9b25a", 13, .3)].concat(bulbs, spark);
        })() : null,
        fall ? [leaf("72%", 10, 26, -20, "#d9a25a", "l1"), leaf("86%", 52, 18, 30, "#c06a3a", "l2", 1), leaf("60%", 86, 14, 60, "#e3c06a", "l3"), leaf(8, "70%", 22, -40, "#c06a3a", "l4", 1), leaf("80%", "78%", 20, 15, "#d9a25a", "l5")] : null,
        // 生日：边上一层淡金光，底下藏两道很淡的丝带
        bd ? h("svg", { key: "rib", viewBox: "0 0 100 160", preserveAspectRatio: "none", style: { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: .16, pointerEvents: "none" } },
          h("path", { d: "M-5 120 C 25 95, 45 140, 70 112 S 105 90, 110 100", stroke: acc, strokeWidth: 1.2, fill: "none" }),
          h("path", { d: "M-5 132 C 30 110, 50 152, 75 124 S 105 104, 110 114", stroke: acc, strokeWidth: .7, fill: "none" })) : null,
        bd ? h("div", { style: { position: "absolute", inset: 0, pointerEvents: "none", boxShadow: "inset 0 0 0 1px rgba(230,184,162,.35), inset 0 0 40px rgba(230,184,162,.18)" } }) : null,
        h("div", { style: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", padding: "14px 16px 12px" } },
        h("div", { style: { paddingRight: poolK === "char" ? 64 : 0, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: ".2em", color: tone[1] } }, bd ? "特别投递 · " + bd.win.year : cur.tag),
          h("div", { "data-wk": "stampbannertitle", style: { marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontFamily: F_DISPLAY, fontSize: "calc(" + (titleLen > 6 ? 18 : titleLen > 4 ? 21 : 24) + "px * var(--app-fs, 1))", lineHeight: 1.15, color: PAPER, textShadow: "0 2px 12px rgba(0,0,0,.5)" } },
            bd ? h(React.Fragment, null, bd.char.remark || bd.char.name, h("span", { style: { fontSize: "0.62em", marginLeft: 4, opacity: .85 } }, bd.anniv ? "「" + bd.anniv.name + "」" : "的生日")) : poolK === "char" ? (charTheme.trim() ? "「" + charTheme.trim() + "」" : charTime !== "now" ? timeZh(charTime) : "还没写主题") : cur.zh,
            bd ? h("span", { style: { marginLeft: 6, fontSize: "calc(16px * var(--app-fs, 1))", color: acc, verticalAlign: "super", textShadow: "0 0 10px " + acc + "" } }, "✦") : null),
          bd ? h("div", { style: { marginTop: 3, fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: ".3em", color: acc, opacity: .6 } }, ann ? "你们俩 · 一年一次" : "生日限定 · 一年一次") : null,
          h("div", { "data-wk": "stampbannerhook", style: { marginTop: 12, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.5, color: "rgba(244,236,218,.88)", whiteSpace: "pre-line" } }, hook),
          h("div", { style: { flex: 1, minHeight: 0, display: "flex", justifyContent: "center", alignItems: "center", paddingBottom: 0 } }, faceRow),
          h("div", { className: "flex items-end justify-between", style: { gap: 8 } },
          // 邮戳：常驻写「常驻」；限时写截止日和还剩多久，万圣夜那枚是南瓜色的限定戳
          h("div", { "data-wk": "stampcountdown", style: { order: 2, flexShrink: 0, marginLeft: "auto", width: bd ? 62 : regular ? 88 : 72, height: bd ? 62 : regular ? 48 : 72, marginBottom: bd ? 18 : 0, borderRadius: regular ? 4 : 999,
            backgroundImage: regular ? "repeating-linear-gradient(0deg, transparent 0 5px, rgba(227,182,92,.13) 5px 6px)" : "none", border: (deco ? "2px dashed #e08a3a" : fall ? "2px dashed #d9a25a" : cur.lim && LIM_TONE[cur.lim.deco] ? "2px dashed " + LIM_TONE[cur.lim.deco][1] : regular ? "1.5px double " + GOLD : bd ? "2px double " + acc + "" : "2px solid " + GOLD), outline: deco ? "1px solid #e08a3a66" : bd ? "1px dashed " + acc + "88" : "none", outlineOffset: 3, color: deco ? "#f0a24f" : bd ? acc : GOLD, transform: regular ? "rotate(-5deg)" : "rotate(-12deg)",
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, textAlign: "center", lineHeight: 1.25 } },
            cur.bd ? h(React.Fragment, null, h("div", { style: { fontSize: "calc(9.5px * var(--app-fs, 1))" } }, cur.bd.anniv ? "纪念邮戳" : "生日邮戳"), h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))" } }, (d => (d.getMonth() + 1) + "." + d.getDate())(new Date(cur.bd.win.day))), h("div", { style: { fontSize: "calc(9px * var(--app-fs, 1))" } }, String(cur.bd.win.year)))
            : cur.lim ? h(React.Fragment, null, h("div", { style: { fontSize: "calc(9.5px * var(--app-fs, 1))" } }, deco ? "万圣夜限定" : fall ? "深秋限定" : steam ? "温泉限定" : xmas ? "圣诞限定" : cur.lim.deco === "newyear" ? "新年限定" : cur.lim.deco === "spring" ? "年前限定" : (cur.lim.name || "") + "限定"), h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))" } }, new Date(Date.parse(cur.lim.to) - 1).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }) + " 止"), h("div", { style: { fontSize: "calc(9px * var(--app-fs, 1))" } }, (Date.now() >= Date.parse(cur.lim.to) ? "已结束 · 测试" : Date.now() < Date.parse(cur.lim.from) ? "还没开 · 测试" : "还剩 " + leftText(Date.parse(cur.lim.to) - Date.now()))))
              : h(React.Fragment, null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))", letterSpacing: ".15em" } }, "常驻发行"), h("div", { style: { fontSize: "calc(9px * var(--app-fs, 1))", opacity: .85 } }, "已收录 " + (st.cards || []).length + " 枚"))),
          h("div", { style: { order: 1, minWidth: 0, paddingBottom: 4, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", lineHeight: 1.6, color: "rgba(244,236,218,.6)" } },
            bd ? h("span", { style: { whiteSpace: "nowrap", color: acc } }, (bd.anniv ? "纪念日限定" : "生日限定") + " · 距结束 " + leftText(bd.win.close - Date.now())) : poolK === "mix" ? "" : poolK === "char" ? "IF 卡 · 衣服照主题来" : "IF 卡 · 每人只有一张限定 SSR"))),
        poolK === "char" ? h("button", { onClick: () => setCfg(true), className: "active:opacity-70", style: { position: "absolute", right: 14, top: 12, padding: "4px 10px", borderRadius: 999, border: "1px solid " + tone[1], color: tone[1], fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))" } }, "改主题") : null));
    // 左边一列小邮票：换池。选中的那枚像从邮册里抽出来一截：放大、往右探出去
    const rail = h("div", { "data-wk": "stamprail", className: "flex flex-col shrink-0 overflow-y-auto", style: { gap: 8, width: 72, padding: "6px 12px 10px 0", maxHeight: "calc(min(56vh, 440px) + 18px)", scrollbarWidth: "none" } },
      pools.map(p => { const on = p.key === pool, hal = p.lim && p.lim.deco === "halloween", xm = p.lim && LIM_TONE[p.lim.deco];   // 每期左边那枚小邮票跟海报一套颜色
        return h("button", { key: p.key, "data-wk": "stamprailitem", "data-on": on ? "1" : "0", onClick: () => setPool(p.key), className: "active:opacity-80",
          style: { width: 60, height: 72, flexShrink: 0, padding: 4, background: perf(on ? (p.bd && p.bd.anniv ? "#f3bfcc" : p.bd ? "#e6b8a2" : hal ? "#e08a3a" : xm ? xm[1] : GOLD) : p.bd && p.bd.anniv ? "rgba(243,191,204,.75)" : p.bd ? "rgba(230,184,162,.75)" : hal ? "rgba(224,138,58,.7)" : xm ? xm[1] + "99" : "rgba(244,236,218,.8)"), transform: on ? "translateX(10px) scale(1.08) rotate(-2deg)" : "none", transition: "transform .25s", zIndex: on ? 2 : 1,
            filter: on ? "drop-shadow(0 6px 12px rgba(0,0,0,.5))" : "none" } },
          h("div", { style: { width: "100%", height: "100%", borderRadius: 2, background: p.bd && p.bd.anniv ? (on ? "#5a1f34" : "#4a2433") : p.bd ? (on ? "#4a2a3a" : "#3d2c38") : hal ? (on ? "#3a1f3d" : "#3a2830") : xm ? (on ? xm[0] : xm[0] + "cc") : on ? NIGHT : "#3a3448", color: on ? (p.bd && p.bd.anniv ? "#f3bfcc" : p.bd ? "#e6b8a2" : hal ? "#f0a24f" : xm ? xm[1] : GOLD) : PAPER, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center",
            fontFamily: F_DISPLAY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.25, padding: 3, gap: 3 } },
            p.bd ? (p.bd.char.remark || p.bd.char.name).slice(0, 4) : p.zh, h("span", { style: { fontFamily: F_BODY, fontSize: "calc(9px * var(--app-fs, 1))", opacity: .7 } }, p.lim ? "限时" : p.bd ? (p.bd.anniv ? "纪念" : "生日") : "常驻"))); }));
    // 钱包：不用药丸（她 2026-10-26），做成一张张小票根——方角、左右两个半圆缺口、虚线分隔，名字小字在上、数在下
    const capsule = (k, v, tone) => h("span", { key: k, "data-wk": "stampwallet", style: { position: "relative", display: "inline-flex", flexDirection: "column", alignItems: "center", minWidth: 50, padding: "3px 10px 4px", borderRadius: 3,
        background: tone ? tone.bg : "#FFF8E9", border: "1px solid " + (tone ? tone.line : "rgba(87,119,103,.4)"), boxShadow: "0 1px 0 rgba(57,56,47,.08)", color: tone ? tone.ink : "#2f2a22", lineHeight: 1.15,
        WebkitMaskImage: "radial-gradient(circle at 0 50%, transparent 4px, #000 4.5px), radial-gradient(circle at 100% 50%, transparent 4px, #000 4.5px)", WebkitMaskComposite: "source-in", maskComposite: "intersect" } },
      h("span", { style: { fontFamily: F_BODY, fontSize: "calc(9px * var(--app-fs, 1))", letterSpacing: ".1em", opacity: .65, borderBottom: "1px dashed " + (tone ? tone.line : "rgba(87,119,103,.35)"), paddingBottom: 1, marginBottom: 1 } }, k),
      h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))" } }, v));
    // ⋯ 设置页（整页，不做半窗）：谁会出、角色池主题、IF 写法、抽到就画、规则；连点七下「规则」开测试用的无限券
    if (cfg) return h("div", { "data-wk": "stampcfg", "data-page": "1", className: "h-full flex flex-col", style: { background: "repeating-linear-gradient(180deg, transparent 0 116px, rgba(47,42,34,.07) 116px 117px, transparent 117px 120px), linear-gradient(#f1e9d8, #e9dfca)" } },
      h(Head, { zh: "卡池设置", bg: "transparent", ink: "#2f2a22", onBack: () => setCfg(false) }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5", style: { paddingBottom: "calc(env(safe-area-inset-bottom) * 0.4 + 28px)" } },
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 14 } }, "大混池出哪些人（不勾就是所有人）"),
        peoplePick((pick || []).filter(id => characters.some(c => c.id === id)), (id, on) => { const cu = pick || []; const nx = on ? cu.filter(x => x !== id) : cu.concat(id); setPick(nx); setOpt({ mixPick: nx }); }),
        lims.length ? h(React.Fragment, null, h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "限时池出哪些人（不勾就是所有人）"),
          peoplePick((opt.limPick || []).filter(id => characters.some(c => c.id === id)), (id, on) => { const cu = opt.limPick || []; setOpt({ limPick: on ? cu.filter(x => x !== id) : cu.concat(id) }); })) : null,
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "角色池 · 给每个人写一个主题"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 8, margin: "8px 0" } }, characters.map(c => h("button", { key: c.id, onClick: () => setCharId(c.id), className: "shrink-0", style: { borderRadius: 10, padding: 2, border: "2px solid " + (charId === c.id ? PAPER : "transparent") } }, h(Avatar, { character: c, size: 40, radius: 8 })))),
        h("input", { "data-wk": "input", value: charTheme, maxLength: 40, placeholder: "主题名（校园、古风、末日、偶像……）", onChange: e => setThDraft(e.target.value), onBlur: () => { if (thDraft != null) setOpt({ charTheme: Object.assign({}, opt.charTheme, { [charId]: thDraft }) }); },
          style: { width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid " + "rgba(47,42,34,.22)", background: "rgba(47,42,34,.07)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))" } }),
        h("textarea", { "data-wk": "input", value: charThemeLine, maxLength: 200, rows: 2, placeholder: "一句说明（可空）：这个世界里他是什么样", onChange: e => setThLineDraft(e.target.value), onBlur: () => { if (thLineDraft != null) setOpt({ charThemeLine: Object.assign({}, opt.charThemeLine, { [charId]: thLineDraft }) }); },
          style: { width: "100%", marginTop: 6, padding: "9px 12px", borderRadius: 10, border: "1px solid " + "rgba(47,42,34,.22)", background: "rgba(47,42,34,.07)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", resize: "none" } }),
        // 主题库（群里 2026-10-30：自己写的主题能存，谁都能用）：存下这一个；点一个就给上面选中的这个人用上；× 删掉
        (() => { const lib = Array.isArray(opt.themeLib) ? opt.themeLib : [], cur = charTheme.trim();
          const useIt = x => { setThDraft(null); setThLineDraft(null); setOpt({ charTheme: Object.assign({}, opt.charTheme, { [charId]: x.name }), charThemeLine: Object.assign({}, opt.charThemeLine, { [charId]: x.line || "" }) }); toast("给 " + ((charOf(charId) || {}).remark || (charOf(charId) || {}).name || "TA") + " 用上了「" + x.name + "」"); };
          return h("div", { "data-wk": "stampthemelib", style: { marginTop: 8 } },
            h("div", { className: "flex items-center flex-wrap", style: { gap: 6 } },
              lib.map(x => h("span", { key: x.id, className: "inline-flex items-center", style: { borderRadius: 999, border: "1px solid " + (x.name === cur ? "#285C4B" : "rgba(47,42,34,.22)"), background: x.name === cur ? "rgba(40,92,75,.1)" : "transparent" } },
                // 再点一次正在用的那个＝不用了（她 2026-10-30：不想一格格去删）
                h("button", { onClick: () => { if (x.name === cur) { setThDraft(null); setThLineDraft(null); setOpt({ charTheme: Object.assign({}, opt.charTheme, { [charId]: "" }), charThemeLine: Object.assign({}, opt.charThemeLine, { [charId]: "" }) }); toast("不用「" + x.name + "」了"); } else useIt(x); }, style: { padding: "3px 4px 3px 10px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "#2f2a22" } }, x.name),
                h("button", { "data-wk": "stampthemeedit", onClick: () => setLibEdit({ id: x.id, name: x.name, line: x.line || "" }), style: { padding: "3px 2px", fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.45)" } }, "✎"),
                h("button", { onClick: () => setOpt({ themeLib: lib.filter(y => y.id !== x.id) }), style: { padding: "3px 8px 3px 4px", fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.4)" } }, "×"))),
              cur && !lib.some(x => x.name === cur) ? h("button", { "data-wk": "stampthemesave", onClick: () => { setOpt({ themeLib: lib.concat([{ id: "tl_" + Date.now().toString(36), name: cur.slice(0, 40), line: charThemeLine.slice(0, 200) }]).slice(-30) }); toast("存进主题库了，别的人也能点它用"); },
                style: { padding: "3px 10px", borderRadius: 999, border: "1px dashed #285C4B", color: "#285C4B", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "＋ 存下「" + cur.slice(0, 8) + "」") : null),
            // ✎ 改主题库里的那一个（名字、说明）：已经用着它的人不跟着变，要用新的再点一下
            libEdit ? h("div", { "data-wk": "stampthemeeditbox", style: { marginTop: 8, padding: 10, borderRadius: 10, border: "1px solid rgba(40,92,75,.35)", background: "rgba(40,92,75,.05)" } },
              h("input", { value: libEdit.name, maxLength: 40, onChange: e => setLibEdit(Object.assign({}, libEdit, { name: e.target.value })), placeholder: "主题名", style: { width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid rgba(47,42,34,.22)", background: "#FFF8E9", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }),
              h("textarea", { value: libEdit.line, maxLength: 200, rows: 2, onChange: e => setLibEdit(Object.assign({}, libEdit, { line: e.target.value })), placeholder: "一句说明（可空）", style: { width: "100%", marginTop: 6, padding: "7px 10px", borderRadius: 8, border: "1px solid rgba(47,42,34,.22)", background: "#FFF8E9", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", resize: "none" } }),
              h("div", { className: "flex justify-end", style: { gap: 8, marginTop: 6 } },
                h("button", { onClick: () => setLibEdit(null), style: { padding: "4px 10px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "rgba(47,42,34,.55)" } }, "取消"),
                h("button", { onClick: () => { const nm = libEdit.name.trim(); if (!nm) { toast("主题名不能空着"); return; } setOpt({ themeLib: lib.map(y => y.id === libEdit.id ? Object.assign({}, y, { name: nm.slice(0, 40), line: libEdit.line.slice(0, 200) }) : y) }); setLibEdit(null); toast("改好了"); },
                  style: { padding: "4px 14px", borderRadius: 999, background: "#285C4B", color: "#FFF8E9", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "保存"))) : null,
            lib.length ? h("div", { style: { marginTop: 4, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.45)" } }, "主题库：点一个就给上面选中的这个人用上（连那句说明），再点一次就不用了；换个人再点就是给他用；✎ 改，× 删") : null); })(),
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 14 } }, "时间（只挑时间、不写主题＝同一个他在别的时间；写了主题就是那个时间的 IF）"),
        h("div", { "data-wk": "stampchartime", className: "flex flex-wrap", style: { gap: 6, marginTop: 6 } }, [["now", "现在"]].concat(Object.keys(TIME_ZH).map(k => [k, TIME_ZH[k]])).concat([["custom", "自己写"]]).map(x => chip(charTime === x[0], x[1], () => setOpt({ charTime: Object.assign({}, opt.charTime, { [charId]: x[0] }) }), "t" + x[0]))),
        charTime === "custom" ? h("input", { "data-wk": "stampchartimetext", value: ttDraft != null ? ttDraft : charTimeText, maxLength: 40, placeholder: "写一个时间点：高三那年、你们分开的那三年、十年后、他退休以后……", onChange: e => setTtDraft(e.target.value),
          onBlur: () => { if (ttDraft != null) { setOpt({ charTimeText: Object.assign({}, opt.charTimeText, { [charId]: ttDraft.trim() }) }); setTtDraft(null); } },
          style: { width: "100%", marginTop: 6, padding: "9px 12px", borderRadius: 10, border: "1px solid rgba(47,42,34,.22)", background: "rgba(47,42,34,.07)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }) : null,
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "IF 卡里，他是别的世界、别的年代的人时"),
        h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 6 } }, [["adapt", "照他的世界改写"], ["into", "把他丢进主题里"], ["random", "两种随机"]].map(x => chip(ifMode === x[0], x[1], () => setOpt({ ifMode: x[0] }), x[0]))),
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "卡面画风"),
        h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 6 } }, [["", "跟着他的设定"], ["real", "写实照片"], ["乙游卡面厚涂", "乙游厚涂"], ["精致二次元赛璐璐", "二次元"], ["水彩插画", "水彩"], ["韩漫风", "韩漫"]]
          .map(x => chip((opt.paint || "") === x[0], x[1], () => { setPaintDraft(null); setOpt({ paint: x[0] }); }, x[0] || "auto"))),
        h("input", { "data-wk": "input", value: paintDraft != null ? paintDraft : (["", "real", "乙游卡面厚涂", "精致二次元赛璐璐", "水彩插画", "韩漫风"].includes(opt.paint || "") ? "" : opt.paint), maxLength: 40, placeholder: "或者自己写一个画风（比如：赛博朋克插画）",
          onChange: e => setPaintDraft(e.target.value), onBlur: () => { if (paintDraft != null) { const v = paintDraft.trim(); setOpt({ paint: v }); setPaintDraft(null); } },
          style: { width: "100%", marginTop: 8, padding: "9px 12px", borderRadius: 10, border: "1px solid rgba(47,42,34,.22)", background: "rgba(47,42,34,.07)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }),
        h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, "只管以后画的和重画的卡面，画好的不会变。"),
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "常驻池出 SSR 的概率"),
        h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 6 } }, C().SSR_LEVELS.map(x => chip(C().ssrLevelOf(opt.ssrRate).rate === x.rate, Math.round(x.rate * 100) + "%（" + x.hard + " 抽保底）", () => setOpt({ ssrRate: x.rate }), "ssr" + x.rate))),
        h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, "只管混池和单人池；限定池、生日池、纪念日池照旧。SSR 的剧情最长，出得越多，抽卡花的调用越多。"),
        h(Eyebrow, { style: { color: "rgba(47,42,34,.55)", marginTop: 18 } }, "今天的信由谁来寄（不勾就是所有人里随机）"),
        peoplePick((opt.letterPick || []).filter(id => characters.some(c => c.id === id)), (id, on) => { const cu = opt.letterPick || []; setOpt({ letterPick: on ? cu.filter(x => x !== id) : cu.concat(id) }); }),
        h("div", { className: "flex items-center justify-between", style: { marginTop: 18 } },
          h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "今天的信带他一句话"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, opt.letterLine ? "开着：每天寄信的那个人顺手写一两句附言，一天多一次调用" : "关着：只寄券，不花调用")),
          h(Toggle, { on: !!opt.letterLine, onChange: () => setOpt({ letterLine: !opt.letterLine }) })),
        h("div", { className: "flex items-center justify-between", style: { marginTop: 18 } },
          h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "抽到就画卡面"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, opt.autoDraw ? "开着：每张都画，十连就是十次生图" : "关着：点开哪张、想看再画哪张，省钱")),
          h(Toggle, { on: !!opt.autoDraw, onChange: () => setOpt({ autoDraw: !opt.autoDraw }) })),
        // 小点全部放回来（她 2026-12-15「1100 多张卡其实也就看了十几张」）：写好了的卡都标成没看过，看过的那几张再进去翻到底就消了
        h("button", { "data-wk": "stampunreadall", onClick: () => { const go = () => { const st0 = C().load(); let n = 0; st0.cards = st0.cards.map(c => { if (!c.text || c.unread) return c; n++; return Object.assign({}, c, { unread: true }); }); C().save(st0); setSt(st0); toast(n ? "放回了 " + n + " 张的小点" : "都已经有小点了"); };
            if (typeof requestAppConfirm === "function") requestAppConfirm("全部标成没看过？", "写好的卡右上角都会冒出小点，看过的那几张进去把正文翻到底就会消掉。", go, "全部标上"); else go(); },
          className: "w-full active:opacity-70", style: { marginTop: 18, minHeight: 40, borderRadius: 10, border: "1px dashed rgba(47,42,34,.3)", color: "rgba(47,42,34,.7)", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, "把所有卡的小点放回来（全部标成没看过）"),
        h("div", { className: "flex items-center justify-between", style: { marginTop: 18 } },
          h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "信寄进聊天"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, opt.noLetters ? "关着：今天的信、生日信、纪念日信、里程碑信都不在聊天里发，券直接到账" : "开着：他把信寄进你们的私聊，点「领取」才到账")),
          h(Toggle, { on: !opt.noLetters, onChange: () => setOpt({ noLetters: !opt.noLetters }) })),
        // SSR 剧情里你少开口（群里 2026-10-27）：开着＝正文里你基本不说话，你的部分都在选项里，往前推的是他
        h("div", { className: "flex items-center justify-between", style: { marginTop: 18 } },
          h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "剧情里你少开口"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, opt.meQuiet ? "开着：SSR 正文里你基本不说话，你的部分都在选项里，剧情由他往前推" : "关着：正文里你也会说几句")),
          h(Toggle, { on: !!opt.meQuiet, onChange: () => setOpt({ meQuiet: !opt.meQuiet }) })),
        // 抽完再写（她 2026-11-30：混池十连一次要六七个人各写一次，想抽完了让他们一次写十张）：
        //   开着时抽到的卡先空着，回卡册点「一起写」；同一个人攒下来的卡每十张并成一次调用，抽几次十连都一样
        h("div", { className: "flex items-center justify-between", style: { marginTop: 18 } },
          h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "抽完再写"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, opt.holdWrite ? "开着：抽到的卡先空着，抽完回卡册点「一起写」。同一个人攒下来的卡每十张写一次，连抽几次比抽一次写一次省；SSR 照旧一张一次" : "关着：抽到就写，每抽一次，抽到的每个人各写一次")),
          h(Toggle, { on: !!opt.holdWrite, onChange: () => setOpt({ holdWrite: !opt.holdWrite }) })),
        h("button", { onClick: () => { const r = testTap.current, now = Date.now(); r.n = now - r.t < 900 ? r.n + 1 : 1; r.t = now; if (r.n >= 7) { r.n = 0; setOpt({ testInf: !testInf }); toast(testInf ? "测试券关了" : "测试券开了：抽卡不花邮资和券，盖印不花印泥"); } },
          style: { display: "block", marginTop: 22, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: "#2f2a22", background: "transparent", border: "none", padding: 0 } }, "规则"),
        // 规则（她 2026-10-27：写好看点）：分几块，一块一个小标题；数字从 StampsCore 里取，改了常量这儿跟着变
        (() => { const G = C().GAIN, F = C().FULL_COST, B = C().BDAY;
          const blk = (title, rows) => h("div", { "data-wk": "stamprules", style: { marginTop: 12, padding: "10px 12px", borderRadius: 8, background: "rgba(255,248,233,.65)", border: "1px solid rgba(47,42,34,.1)" } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "#285C4B", letterSpacing: ".15em", marginBottom: 4 } }, title),
            rows.map((r, k) => h("div", { key: k, className: "flex", style: { gap: 10, padding: "3px 0", borderTop: k ? "1px dashed rgba(47,42,34,.1)" : "none", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.6, color: "rgba(47,42,34,.78)" } },
              h("span", { style: { flex: 1, minWidth: 0 } }, r[0]), r[1] != null ? h("span", { style: { flexShrink: 0, textAlign: "right", color: "#2f2a22", fontVariantNumeric: "tabular-nums" } }, r[1]) : null)));
          const pi = k => G[k][0] + " / " + G[k][1];
          return h("div", null,
            blk("三档卡", [["R　你不在时，他一个人的一刻"], ["SR　你俩的一小段，卡上印着他一句台词"], ["SSR　分节、带选项的剧情，等级越高路越多"]]),
            blk("概率与保底", [["R / SR / SSR", "70% / 25% / 5%"], ["SSR 保底（所有常驻和限时池通用）", "60 抽必出"], ["50 抽起 SSR 概率往上加"], ["每十抽至少一张", "SR"],
              ["生日池、纪念日池 SSR", Math.round(B.rate * 100) + "%，当天 " + Math.round(B.dayRate * 100) + "%"], ["生日池、纪念日池保底（单独算）", B.hard + " 抽必出"],
              ["限定 SSR 每人一期（一年）一张，重复的折成", C().DUPE_INK + " 印泥"]]),
            blk("寄一封 · 寄一版", [["单抽", C().PRICE_ONE + " 邮资"], ["十连", C().PRICE_TEN + " 邮资"], ["单抽先用单抽券"],
              ["十连先用生日券、纪念日券，再用十连券；没有券时单抽券一张顶 " + C().PRICE_ONE + "，不够的拿邮资补"], ["两种券都有时，寄一版上面能挑这次用哪种"]]),
            blk("从哪来 · 右边是 邮资 / 印泥", [["聊天、群聊、通话一轮", pi("round")], ["线下一拍", pi("beat")], ["论坛、片刻、广场、朋友圈发一条或评论", pi("public")], ["匿名信箱、情书、交换日记这些两个人的小事", pi("duo")],
              ["一起听、一起看、一起读、查手机、看他玩手机", pi("stay")], ["同人、梦境、擂台、跑团、塔罗这些别的玩法", pi("play")], ["他主动发来一条", G.nudge[0] + " 邮资"], ["情侣空间甜蜜打卡（每人每天一次）", pi("sweet")], ["把邮票发给他看，他回了你", G.share[1] + " 印泥"], ["按次算：你按一下、他回了一次就记一次；后台自己跑的不算"], ["都没有上限；重 roll 的不算"]]),
            blk("他寄来的信（在私聊里点「领取」）", [["今天的信：每天一个人寄一张", "单抽券"], ["限时池上新：每两个人一张，最多五张", "十连券＋同样多番外券"], ["他的生日池出现", "1 张十连券"], ["你的生日", "10 张生日券"], ["在一起的纪念日", "5 张纪念日券"],
              ["在一起了、满 100 / 520 / 1000 天，甜蜜值 10 / 30 / 50 / 100", "十连券，一辈子一次"], ["每张十连都配", C().INK_PER_TEN + " 印泥"]]),
            blk("盖印升满一张", [["R", F.R + " 印泥"], ["SR", F.SR + " 印泥"], ["SSR", F.SSR + " 印泥"]])); })(),
        testInf ? h("div", { style: { marginTop: 10, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: RC.SSR } }, "测试券开着：抽卡不花邮资和券、盖印不花印泥（连点七下「规则」关掉）") : null,
        testInf && C().allLimited ? h("div", { "data-wk": "stamptestlims", style: { marginTop: 10 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: "#827C6F", marginBottom: 6 } }, "测试哪几期（可多选，勾上的会摆进卡池那一排；正开着的一直在）"),
          h("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 } }, C().allLimited().slice().sort((a, b) => Date.parse(a.from) - Date.parse(b.from)).map(L => {
            const sel = (opt.testLims || []).indexOf(L.id) >= 0, now = Date.now(), live = now >= Date.parse(L.from) && now < Date.parse(L.to);
            return h("button", { key: L.id, "data-on": sel || live ? "1" : "0", disabled: live, onClick: () => setOpt({ testLims: sel ? (opt.testLims || []).filter(x => x !== L.id) : (opt.testLims || []).concat([L.id]) }),
              style: { padding: "6px 10px", borderRadius: 999, border: "1px solid " + (sel || live ? "#3c7a60" : "rgba(0,0,0,.15)"), background: sel || live ? "#3c7a60" : "transparent", color: sel || live ? "#fff" : "#4a4438", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", opacity: live ? .7 : 1 } },
              L.name + (live ? " · 正开着" : now >= Date.parse(L.to) ? " · 往期" : " · 还没开"));
          }))) : null));
    const meltBar = meltSel != null ? (() => { const S0 = C().load(), picked = (S0.cards || []).filter(c => meltSel.includes(c.id)), ink = picked.reduce((a, c) => a + C().meltValue(c), 0);
      return h("div", { "data-wk": "stampmeltbar", style: { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, padding: "10px 16px calc(env(safe-area-inset-bottom) + 12px)", background: "#FFF8E9", borderTop: "1px solid rgba(47,42,34,.15)", boxShadow: "0 -4px 14px rgba(40,30,20,.1)" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "挑了 " + picked.length + " 张 · 熔掉得 " + ink + " 印泥"),
        h("div", { style: { marginTop: 2, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, "R 一张 " + C().MELT_R + "、SR 一张 " + C().MELT_SR + " 印泥，盖过的印退一半；写过番外、画过满级面、动起来过的 SR 不能熔。熔掉的卡和卡面就没了，回不来。"),
        h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
          h("button", { onClick: () => { const rs = album.filter(c => c.rarity === "R" && C().meltable(c)).map(c => c.id); setMeltArm(false); setMeltSel(meltSel.length === rs.length ? [] : rs); }, style: { padding: "6px 12px", borderRadius: 999, border: "1px solid rgba(87,119,103,.4)", color: "#577767", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "这一页的 R 全选"),
          h("button", { onClick: () => { setMeltSel(null); setMeltArm(false); }, style: { padding: "6px 12px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "rgba(47,42,34,.55)" } }, "取消"),
          h("button", { "data-wk": "stampmeltgo", disabled: !picked.length, onClick: () => { if (!meltArm) { setMeltArm(true); return; } const r = C().melt(meltSel); (r.keys || []).forEach(k => { try { idbImgDel(k); idbImgDel("th_" + k); idbImgDel("th2_" + k); } catch (e) {} }); setMeltSel(null); setMeltArm(false); toast("熔了 " + r.n + " 张，得 " + r.ink + " 印泥"); },
            className: "active:opacity-70 disabled:opacity-40", style: { marginLeft: "auto", padding: "6px 16px", borderRadius: 999, background: meltArm ? "#b23a2e" : "#285C4B", color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, meltArm ? "再点一次：熔掉" : "熔掉"))); })() : null;
    // 能挑来重写的（她 2026-12-09「为啥不给我重写」截图：挑了 0 张）：原来认死 writing 这个标记——写到一半断掉、标记没收的那几张就永远点不动；
    //   没写出字的那几张也挑不了，可它们才最该重写。现在只躲开【真的正在写】的那几张（跟熔卡同一个判断：超时就不算在写）
    const reOk = c => !(C().busyNow ? C().busyNow(c) : c.writing);
    const reCalls = cs => { const by = {}; let n = 0; cs.forEach(c => { if (c.rarity === "SSR") n++; else by[c.charId] = (by[c.charId] || 0) + 1; }); Object.keys(by).forEach(k => { n += Math.ceil(by[k] / 10); }); return n; };
    const reBar = reSel != null ? (() => { const picked = (st.cards || []).filter(c => reSel.includes(c.id));
      return h("div", { "data-wk": "stamprebar", style: { position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, padding: "10px 16px calc(env(safe-area-inset-bottom) + 12px)", background: "#FFF8E9", borderTop: "1px solid rgba(47,42,34,.15)", boxShadow: "0 -4px 14px rgba(40,30,20,.1)" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "#2f2a22" } }, "挑了 " + picked.length + " 张 · 要 " + reCalls(picked) + " 次调用"),
        h("div", { style: { marginTop: 2, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, "同一个人的 R、SR 每十张一次，SSR 一张一次。字和分镜整张重写，等级、卡面留着；SSR 走过的路、戳一戳的话清掉重来。"),
        h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
          h("button", { onClick: () => { const ok = album.filter(reOk).map(c => c.id); setReAllArm(false); setReSel(reSel.length === ok.length ? [] : ok); }, style: { padding: "6px 12px", borderRadius: 999, border: "1px solid rgba(87,119,103,.4)", color: "#577767", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "这一页全选"),
          h("button", { onClick: () => { setReSel(null); setReAllArm(false); }, style: { padding: "6px 12px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "rgba(47,42,34,.55)" } }, "取消"),
          h("button", { "data-wk": "stamprego", disabled: !picked.length, onClick: () => { if (!reAllArm) { setReAllArm(true); return; } onWrite(picked); setReSel(null); setReAllArm(false); toast("在重写 " + picked.length + " 张"); },
            className: "active:opacity-70 disabled:opacity-40", style: { marginLeft: "auto", padding: "6px 16px", borderRadius: 999, background: reAllArm ? "#b23a2e" : "#285C4B", color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, reAllArm ? "再点一次：重写" : "重写"),
          h("button", { "data-wk": "stampregodir", disabled: !picked.length, onClick: () => requestAppPrompt("带一句方向重写", "这 " + picked.length + " 张都照这一句的方向重写，只管这一次。", "", v => { const dir = String(v || "").trim(); if (!dir) return;
              onWrite(picked.map(c => Object.assign({}, c, { reDir: dir }))); setReSel(null); setReAllArm(false); toast("在照这个方向重写 " + picked.length + " 张"); }, "重写"),
            className: "active:opacity-70 disabled:opacity-40", style: { padding: "6px 12px", borderRadius: 999, border: "1px solid rgba(40,92,75,.45)", color: "#285C4B", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "带方向"))); })() : null;
    // 远信（她 2026-11-08）：对局页「远信」进来
    if (tab === "run" && window.StampRunPage) return h(window.StampRunPage, { characters, cards: (st.cards || []).filter(c => c && !c.writing), meName, meNameFor: props.meNameFor, toast,
      onBack: () => setTab("duel"), onRemember: props.onDuelRemember, closeOf: props.duelCloseOf, onChat: props.onDuelChat, onPhoto: props.onRunPhoto, useThumb: useStampThumb });
    if (tab === "duel") return !window.StampDuelPage ? h("div", { "data-wk": "stampduelwait", className: "h-full flex flex-col", style: { background: "linear-gradient(#f1e9d8, #e9dfca)" } }, h(Head, { zh: "对局", bg: "transparent", ink: "#2f2a22", onBack: () => setTab("pull") }), h("div", { className: "px-6", style: { fontFamily: F_BODY, color: "#2f2a22", lineHeight: 1.8 } }, "对局这页还没下载下来。把 App 完全关掉再打开一次就好。")) : h(window.StampDuelPage, { characters, cards: (st.cards || []).filter(c => c && !c.writing), meName, meNameFor: props.meNameFor, toast,
      onBack: () => setTab("pull"), onRemember: props.onDuelRemember, closeOf: props.duelCloseOf, onChat: props.onDuelChat, onReport: props.onDuelReport, preset: duelPreset, initialMode: entry.mode, onEntryBack: entry.back ? () => props.onReturnToWorld?.(entry.back) : null, onShop3D: props.onReturnToWorld ? () => props.onReturnToWorld("fairy-shop") : null, onRun: window.StampRunPage ? () => setTab("run") : null, useThumb: useStampThumb });
    if (tab === "album") return h("div", { "data-wk": "stampalbumpage", "data-page": "1", className: "h-full flex flex-col overflow-hidden", style: { background: "repeating-linear-gradient(180deg, transparent 0 116px, rgba(47,42,34,.07) 116px 117px, transparent 117px 120px), linear-gradient(#f1e9d8, #e9dfca)" } },
      // 融卡放右上角（她 2026-10-29）
      h(Head, { zh: "邮票册", sub: (st.cards || []).length + " 枚", bg: "transparent", ink: "#2f2a22", onBack: () => setTab("pull"),
        right: reSel != null ? h("button", { "data-wk": "stampremode", onClick: () => { setReSel(null); setReAllArm(false); }, className: "active:opacity-70", style: { padding: "3px 10px", borderRadius: 999, border: "1px solid #b23a2e", color: "#b23a2e", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "取消")
          : h("div", { className: "flex", style: { gap: 6 } },
            meltSel == null && (st.cards || []).some(c => c.text) ? h("button", { "data-wk": "stampremode", onClick: () => { setReSel([]); setReAllArm(false); }, className: "active:opacity-70", style: { padding: "3px 10px", borderRadius: 999, border: "1px dashed rgba(87,119,103,.5)", color: "#577767", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "重写") : null,
            // 一张都没写过的也能融（留言板 2027-01-01「还没写就直接融掉」）：原来要有一张写好的，这颗才出来
            (st.cards || []).some(c => c.rarity === "R" || c.rarity === "SR") ? h("button", { "data-wk": "stampmeltbtn", onClick: () => { if (meltSel == null) { setMeltSel([]); setMeltArm(false); } else { setMeltSel(null); setMeltArm(false); } }, className: "active:opacity-70",
          style: { padding: "3px 10px", borderRadius: 999, border: "1px " + (meltSel != null ? "solid #b23a2e" : "dashed rgba(87,119,103,.5)"), color: meltSel != null ? "#b23a2e" : "#577767", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, meltSel != null ? "取消" : "融卡") : null) }),
      meltBar, reBar,
      h(ImgPickBar, { pick: imgPick, toast, allIds: album.filter(c => c.face).map(c => c.id), itemsOf: ids => { const out = [];
        ids.forEach(id => { const c = (st.cards || []).find(x => x.id === id); if (!c) return; const nm = (c.text && c.text.name) || "邮票";
          Array.from(new Set([c.face].concat(Object.values(c.faces || {}), (c.extras || []).map(x => x.img)).filter(v => typeof v === "string" && v))).forEach(ref => out.push({ id, ref, name: nm })); });
        return out; } }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5", ref: el => { if (el && !el.__y) { el.__y = 1; el.scrollTop = albumY.current; } }, onScroll: e => { albumY.current = e.currentTarget.scrollTop; }, style: { paddingBottom: "calc(env(safe-area-inset-bottom) * 0.4 + 28px)" } },
        // 一行三个下拉（她 2026-10-26：分类一行行往下加太高、往右滑不方便）：点开在下面弹一小块，选项换行平铺
        (() => { const chs = characters.filter(c => (st.cards || []).some(x => x.charId === c.id));
          const thAll = Array.from(new Set((st.cards || []).filter(c => albumChar === "all" || c.charId === albumChar).map(themeOf)));
          const lab = { who: albumChar === "all" ? "全部" : ((charOf(albumChar) || {}).remark || (charOf(albumChar) || {}).name || "?"), rar: albumRar === "all" ? "全部" : albumRar === "bad" ? "没写好" : albumRar === "unread" ? "没看过" : albumRar === "extra" ? "有番外" : albumRar, theme: albumTheme === "all" ? "全部" : albumTheme };
          const pill = (k, zh) => h("button", { key: k, "data-wk": "stampfilter", "data-part": k, "data-on": albumPick === k ? "1" : "0", onClick: () => setAlbumPick(albumPick === k ? "" : k), className: "flex-1 min-w-0 active:opacity-70",
            style: { padding: "7px 8px", borderRadius: 8, border: "1px solid " + (albumPick === k || lab[k] !== "全部" ? "#2f5d4a" : "rgba(47,42,34,.22)"), background: lab[k] !== "全部" ? "rgba(47,93,74,.08)" : "transparent", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, zh + "：" + lab[k] + " ▾");
          const opts = albumPick === "who" ? [["all", "全部 " + (st.cards || []).length]].concat(chs.map(c => [c.id, (c.remark || c.name) + " " + st.cards.filter(x => x.charId === c.id).length]))
            : albumPick === "rar" ? [["all", "全部"], ["SSR", "SSR"], ["SR", "SR"], ["R", "R"]].concat(byChar.some(c => (c.extras || []).some(x => x.text)) ? [["extra", "有番外"]] : []).concat(byChar.some(isBad) ? [["bad", "没写好"]] : []).concat((st.opt || {}).testInf && byChar.some(c => c.unread && c.text) ? [["unread", "没看过"]] : []).map(x => [x[0], x[1] + " " + (x[0] === "all" ? byChar.length : x[0] === "bad" ? byChar.filter(isBad).length : x[0] === "extra" ? byChar.filter(c => (c.extras || []).some(e => e.text)).length : byChar.filter(c => c.rarity === x[0]).length)])
            : albumPick === "theme" ? [["all", "全部"]].concat(thAll.map(t2 => [t2, t2 + " " + byChar.filter(c => themeOf(c) === t2).length])) : [];
          const cur = albumPick === "who" ? albumChar : albumPick === "rar" ? albumRar : albumTheme;
          const set = v => { if (albumPick === "who") { setAlbumChar(v); setAlbumTheme("all"); } else if (albumPick === "rar") setAlbumRar(v); else setAlbumTheme(v); setAlbumPick(""); };
          return h("div", { style: { paddingTop: 10 } },
            h("div", { className: "flex", style: { gap: 6 } }, pill("who", "人"), pill("rar", "稀有度"), pill("theme", "主题")),
            albumPick ? h("div", { "data-wk": "stampfilterpanel", className: "flex flex-wrap", style: { gap: 6, marginTop: 8, padding: 10, borderRadius: 10, background: "#FFF8E9", border: "1px solid rgba(87,119,103,.3)", boxShadow: "0 4px 14px rgba(57,56,47,.08)" } },
              opts.map(o => chip(cur === o[0], o[1], () => set(o[0]), o[0]))) : null); })(),
        (() => { const ds = albumChar === "all" ? [] : weekDays(st, albumChar), wks = Math.floor(ds.length / 7);
          return albumChar !== "all" && ds.length ? h("button", { "data-wk": "stampweekbtn", "data-full": wks ? "1" : "0", onClick: () => setWeek(Math.ceil(ds.length / 7)), className: "w-full active:opacity-70", style: { marginTop: 10, minHeight: 40, borderRadius: 10, background: "#FFF8E9", border: "1px solid #577767", color: "#285C4B", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, (typeof characterText === "function" ? characterText(charOf(albumChar), "翻他的一周 · ") : "翻他的一周 · ") + (wks ? "攒满 " + wks + " 周" : "") + (ds.length % 7 ? (wks ? "，" : "") + "这一周 " + (ds.length % 7) + " / 7 天" : "")) : null; })(),
        // 角色删了，卡还留着（群里 2026-11-09「我把其他角色删除后，他们的卡牌还在」）：认不出主人的卡能一起清掉，点两下才删
        (() => { const ids = props.allCharIds || characters.map(c => c.id), lost = (st.cards || []).filter(c => c.charId && !ids.includes(c.charId));
          // 她 2026-11-09「这个提醒可以收起来小一点」：一行小字，右边 × 收起；没人认领的张数变了才再冒出来
          if (!lost.length || Number((st.opt || {}).orphanHide) === lost.length) return null;
          const hide = () => { const st0 = C().load(); st0.opt = Object.assign({}, st0.opt, { orphanHide: lost.length }); C().save(st0); };
          const go = () => { if (!orphArm) { setOrphArm(true); setTimeout(() => setOrphArm(false), 4000); return; }
            const r = C().dropCards(lost.map(c => c.id)); (r.keys || []).forEach(k => { try { idbImgDel(k); idbImgDel("th_" + k); } catch (e) {} }); setOrphArm(false); toast("清掉了 " + r.n + " 张"); };
          return h("div", { "data-wk": "stamporphan", className: "flex items-center", style: { marginTop: 10, gap: 8, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.55)" } },
            h("span", { style: { flex: 1, minWidth: 0 } }, lost.length + " 张卡的角色已经删了"),
            h("button", { "data-wk": "stamporphango", onClick: go, className: "active:opacity-60", style: { color: orphArm ? "#b23a2e" : "#577767", textDecoration: "underline", whiteSpace: "nowrap" } }, orphArm ? "再点一次删掉，回不来" : "清掉"),
            h("button", { "data-wk": "stamporphanhide", onClick: hide, "aria-label": "收起", className: "active:opacity-60", style: { padding: "0 4px", fontSize: "calc(13px * var(--app-fs, 1))", color: "rgba(47,42,34,.4)" } }, "×")); })(),
        // 写失败的（或者写了三分钟还没回来的）一起重写：同一个人的 R、SR 还是并成一次调用，SSR 各一次
        //   筛了某个人（她 2026-12-11「切到某一个角色分类下面显示他自己有几张没写的，只写他的」）：只数他的、只写他的
        (() => { const bad = (st.cards || []).filter(c => (!c.text || (C().hasBody && !C().hasBody(c.text, c.rarity))) && (!c.writing || C().writeStale(c)) && (albumChar === "all" || c.charId === albumChar));
          const held = bad.filter(c => c.held).length, who = albumChar === "all" ? "" : (((charOf(albumChar) || {}).remark || (charOf(albumChar) || {}).name || "TA") + " ");
          return bad.length ? h("button", { "data-wk": "stamprewriteall", onClick: () => { onWrite(bad); toast((held === bad.length ? "在写 " : "在重写 ") + bad.length + " 张"); }, className: "w-full active:opacity-70",
            style: { marginTop: 12, minHeight: 40, borderRadius: 10, border: "1px dashed #b23a2e", color: "#b23a2e", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, held === bad.length ? who + "攒了 " + bad.length + " 张还没写 · " + (who ? "只写这几张" : "一起写") : who + "有 " + bad.length + " 张没写好 · " + (who ? "" : "一起") + (held ? "写" : "重写")) : null; })(),
        album.length ? h("div", { "data-wk": "stampalbum", className: "grid", style: { gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 14, justifyItems: "center" } },
          album.slice(0, pgN).map(c => { const ch = albumChar === "all" ? charOf(c.charId) : null;   // 「全部」时每枚下面写是谁的
            return h("div", { key: c.id, className: "flex flex-col items-center", style: { gap: 3, minWidth: 0 } }, h("div", Object.assign({}, meltSel == null && reSel == null ? imgPick.press(c.id) : null, { style: Object.assign({}, meltSel == null && reSel == null ? imgPick.press(c.id).style : null, { position: "relative", opacity: (meltSel != null && !C().meltable(c)) || (reSel != null && !reOk(c)) ? .35 : 1 }) }), h(ImgPickMark, { pick: imgPick, id: c.id }), h(StampFace, { t, card: c, size: 88, onClick: imgPick.click(c.id, () => { if (reSel != null) { if (!reOk(c)) return; setReAllArm(false); return setReSel(s0 => s0.includes(c.id) ? s0.filter(x => x !== c.id) : s0.concat([c.id])); } if (meltSel == null) return setOpen(c.id); if (!C().meltable(c)) return; setMeltArm(false); setMeltSel(s0 => s0.includes(c.id) ? s0.filter(x => x !== c.id) : s0.concat([c.id])); }) }),
                meltSel != null && meltSel.includes(c.id) ? h("span", { "data-wk": "stampmeltpick", style: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 30, height: 30, borderRadius: 999, background: "rgba(178,58,46,.9)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, pointerEvents: "none" } }, "✓") : null,
                reSel != null && reSel.includes(c.id) ? h("span", { "data-wk": "stamprepick", style: { position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)", width: 30, height: 30, borderRadius: 999, background: "rgba(40,92,75,.9)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, pointerEvents: "none" } }, "✓") : null,
                // 写好的卡正在重写：盖一层「在重写」（她 2026-11-03：多选重写以后看不出哪几张在写）
                c.text && c.writing && !C().writeStale(c) ? h("span", { "data-wk": "stamprewriting", style: { position: "absolute", left: 6, right: 6, bottom: 8, padding: "3px 0", borderRadius: 999, background: "rgba(40,92,75,.88)", color: "#fff", textAlign: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", pointerEvents: "none" } }, c.queued ? "排队重写" : "在重写…") : null,
                // 没点开过的：右上角一个小点，淡淡的（她 2026-10-27：不要太明显）
                // 有番外的 SSR：右上角折起一个小角（她 2026-10-27：纸边太显眼）
                (c.extras || []).some(x => x.text) ? h("span", { "data-wk": "stampextratab", style: { position: "absolute", right: 5, top: 5, width: 14, height: 14, background: "linear-gradient(225deg, #ece3cf 0 50%, #d9c9a6 50% 100%)", boxShadow: "-1px 1px 2px rgba(40,30,20,.25)", borderBottomLeftRadius: 2, pointerEvents: "none" } }) : null,
                c.unread ? h("span", { "data-wk": "stampunread", style: { position: "absolute", top: 3, right: 3, width: 5, height: 5, borderRadius: 999, background: "rgba(181,140,85,.75)", pointerEvents: "none" } }) : null),
              // 每枚下面：星（养到哪儿了）、谁的、什么主题（群里许愿 2026-10-26）
              (() => { const cp = C().CAP[c.rarity] || 30, all = Math.round(cp / 10), on = Math.min(all, Math.floor((c.lv || 1) / 10));
                return h("div", { "data-wk": "stampstarsmini", style: { fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: ".1em", color: "#285C4B", lineHeight: 1 } }, Array.from({ length: all }, (_, k) => k < on ? "★" : "☆").join("")); })(),
              h("div", { "data-wk": "stampwho", style: { maxWidth: 92, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.62)" } },
                [ch ? (ch.remark || ch.name) : "", c.kind === "if" ? (c.theme || "IF") : c.kind === "bday" ? "生日" : c.kind === "mybday" ? "你的生日" : c.kind === "anniv" ? "纪念日" : c.kind === "time" ? (c.timeText || TIME_ZH[c.timeAt] || "别的时间") : "日常"].filter(Boolean).join(" · "))); }), album.length > pgN ? h("button", { key: "more", "data-wk": "stampalbummore", onClick: () => setPgN(n => n + ALBUM_PG), className: "active:opacity-60",
            style: { gridColumn: "1 / -1", justifySelf: "stretch", margin: "6px 0 4px", padding: "11px 0", borderRadius: 12, border: "1px dashed rgba(47,42,34,.25)", background: "transparent", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.6)" } },
            "再摆 " + Math.min(ALBUM_PG, album.length - pgN) + " 张（还有 " + (album.length - pgN) + " 张）") : null)
          : h("div", { style: { padding: "48px 0", textAlign: "center", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } }, "还没有邮票，去寄一封")),
      week ? (() => { const ch = charOf(albumChar); const all = byChar.filter(c => c.rarity === "R" && c.text).sort((x, y) => (x.ts || 0) - (y.ts || 0));
        const ds = weekDays(st, albumChar), weeks = Math.ceil(ds.length / 7), wk = Math.min(weeks, Math.max(1, Number(week) || 1));
        const rs = ds.slice((wk - 1) * 7, wk * 7).map(d => Object.assign({}, d.card, { _day: d.day, _all: d.all })), full = rs.length === 7;
        const WD = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"], md = ts => { const d = (typeof vDate === "function" ? vDate(ts, albumChar) : new Date(ts)); return (d.getMonth() + 1) + "." + d.getDate(); };   // 抽到TA的那几天：照TA那只钟
        const fz = n => "calc(" + n + "px * var(--app-fs, 1))", INK = "#39382F", SUB = "#827C6F", CU = "#B58C55", GR = "#285C4B";
        const tag = c => c.kind === "bday" ? "生日" : c.kind === "mybday" ? "你的生日" : c.kind === "anniv" ? "纪念日" : c.kind === "time" ? (c.timeText || TIME_ZH[c.timeAt] || "别的时间") : c.kind === "if" ? "IF「" + (c.theme || "") + "」" : "日常";
        const edge = c => c.kind === "bday" ? "#8a3a4a" : c.kind === "if" ? CU : GR;   // 有含义的颜色：日常墨绿、IF 铜金、生日酒红
        // 一页手账：顶上周数和日期范围；左边一条虚线串起日期邮戳，右边是那天那一刻；底下这一周的集邮页（没攒到的日子留空位）
        return h("div", { "data-wk": "stampweek", className: "fixed inset-0 flex flex-col", style: { zIndex: 250, background: "radial-gradient(rgba(130,124,111,.07) 1px, transparent 1.2px) 0 0 / 5px 5px, linear-gradient(#F6F0E2, #EFE7D5)" } },
          h(Head, { zh: (ch ? (ch.remark || ch.name) : "TA") + "的一周", bg: "transparent", ink: INK, onBack: () => setWeek(false) }),
          h("div", { className: "flex-1 min-h-0 overflow-y-auto overflow-x-hidden", style: { paddingBottom: "calc(env(safe-area-inset-bottom) * 0.4 + 28px)" } },
            h("div", { style: { textAlign: "center", padding: "6px 20px 4px" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: fz(10), letterSpacing: ".4em", color: CU } }, "第 " + wk + " 周" + (full ? "" : " · 还在攒")),
              h("div", { style: { marginTop: 4, fontFamily: F_DISPLAY, fontSize: fz(24), color: INK, letterSpacing: ".06em" } }, rs.length ? md(rs[0].ts) + " — " + (full ? md(rs[rs.length - 1].ts) : "？") : ""),
              full ? null : h("div", { style: { marginTop: 4, fontFamily: F_BODY, fontSize: fz(10.5), color: SUB } }, (typeof characterText === "function" ? characterText(ch, "这一周不按日历算：攒满七个抽到他的日子，这一周才定下来") : "这一周不按日历算：攒满七个抽到他的日子，这一周才定下来")),
              h("div", { style: { width: 40, height: 1, background: CU, margin: "10px auto 0", opacity: .6 } })),
            weeks > 1 ? h("div", { "data-wk": "stampweekpick", className: "flex justify-center flex-wrap", style: { gap: 6, padding: "10px 20px 0" } }, Array.from({ length: weeks }, (_, k) => chip(wk === k + 1, "第 " + (k + 1) + " 周", () => setWeek(k + 1), "w" + k))) : null,
            h("div", { style: { position: "relative", padding: "14px 16px 0 12px" } },
              h("div", { style: { position: "absolute", left: 32, top: 30, bottom: 30, borderLeft: "1px dashed rgba(181,140,85,.35)" } }),
              rs.map((c, k) => { const d = (typeof vDate === "function" ? vDate(c.ts, albumChar) : new Date(c.ts)), col = edge(c);
                const others = (c._all || []).filter(x => x.id !== c.id), openD = wkOpen === c._day;
                const pickIt = x => { const s2 = C().load(); const wp = Object.assign({}, (s2.opt || {}).weekPick); wp[x.charId] = Object.assign({}, wp[x.charId], { [c._day]: x.id }); s2.opt = Object.assign({}, s2.opt, { weekPick: wp }); C().save(s2); toast("换好了：这张就是那天的一刻"); };
                return h(React.Fragment, { key: c.id }, h("button", { "data-wk": "stampweekday", "data-kind": c.kind || "", onClick: () => { setWeek(false); setOpen(c.id); }, className: "w-full text-left active:opacity-80", style: { position: "relative", display: "flex", alignItems: "flex-start", gap: 10, marginTop: k ? 10 : 0 } },
                  h("div", { style: { flexShrink: 0, width: 40, height: 40, marginTop: 12, borderRadius: 999, border: "1px solid rgba(181,140,85,.6)", background: "#FFF8E9", color: CU, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", transform: "rotate(" + (k % 2 ? 8 : -8) + "deg)", boxShadow: "0 0 0 3px #F3ECDD", zIndex: 1 } },
                    h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(11.5), lineHeight: 1.1 } }, md(c.ts)), h("div", { style: { fontFamily: F_BODY, fontSize: fz(8) } }, WD[d.getDay()])),
                  h("div", { style: { flex: 1, minWidth: 0, display: "flex", gap: 12, padding: "9px 12px 10px 10px", borderRadius: 4, background: "#FFF8E9", boxShadow: "0 1px 0 rgba(57,56,47,.06), 0 6px 16px rgba(57,56,47,.08)", borderTop: "2px solid " + col } },
                    h(WeekThumb, { card: c, size: 46 }),
                    h("div", { style: { minWidth: 0, flex: 1 } },
                      h("div", { style: { fontFamily: F_BODY, fontSize: fz(9.5), letterSpacing: ".15em", color: col } }, "R · " + tag(c)),
                      h("div", { style: { marginTop: 1, fontFamily: F_DISPLAY, fontSize: fz(16), fontWeight: 600, color: INK } }, c.text.name || ""),
                      h("div", { style: { marginTop: 2, fontFamily: F_BODY, fontSize: fz(12.5), lineHeight: 1.6, color: SUB, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, (typeof transShow === "function" ? transShow(c.text.narration || "") : c.text.narration || "")),
                      c.text.thought ? h("div", { style: { marginTop: 5, padding: "1px 0 1px 10px", borderLeft: "2px solid rgba(40,92,75,.35)", fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: fz(13.5), lineHeight: 1.6, color: "#2f5d4a" } }, "「", (typeof transShow === "function" ? transShow(c.text.thought) : c.text.thought), "」") : null))),
                  others.length ? h("div", { style: { marginLeft: 50, marginTop: 4 } },
                    h("button", { "data-wk": "stampweekmore", onClick: () => setWkOpen(openD ? "" : c._day), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fz(11), color: CU, padding: "2px 0" } }, (openD ? "收起" : "这天还有 " + others.length + " 张") + (openD ? " ▴" : " ▾")),
                    openD ? h("div", { className: "flex flex-col", style: { gap: 6, marginTop: 4 } }, others.map(x => h("div", { key: x.id, className: "flex items-center", style: { gap: 10, padding: "6px 10px", borderRadius: 4, background: "rgba(255,248,233,.7)", border: "1px dashed rgba(87,119,103,.35)" } },
                      h("button", { onClick: () => { setWeek(false); setOpen(x.id); }, className: "flex items-center flex-1 text-left active:opacity-70", style: { gap: 10, minWidth: 0 } }, h(WeekThumb, { card: x, size: 30 }),
                        h("div", { style: { minWidth: 0 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(13.5), color: INK } }, x.text.name || ""), h("div", { style: { fontFamily: F_BODY, fontSize: fz(11), color: SUB, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, (typeof transShow === "function" ? transShow(x.text.narration || "") : x.text.narration || "")))),
                      h("button", { "data-wk": "stampweekswap", onClick: () => pickIt(x), className: "shrink-0 active:opacity-70", style: { padding: "3px 9px", borderRadius: 999, border: "1px solid " + GR, color: GR, fontFamily: F_BODY, fontSize: fz(10.5) } }, "换它当这天的一刻")))) : null) : null); })),
            // 这一周的集邮页：七个格子，攒到的贴上邮票，没攒到的留空位
            h("div", { "data-wk": "stampweeksheet", style: { position: "relative", margin: "26px 16px 0", padding: "16px 14px 14px", borderRadius: 6, background: "#FFF8E9", border: "1px solid rgba(87,119,103,.3)", boxShadow: "0 6px 18px rgba(57,56,47,.08)" } },
              h("div", { className: "flex items-baseline justify-between" },
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(14), color: GR } }, "✦ 这一周的集邮页"),
                full ? null : h("div", { style: { fontFamily: F_BODY, fontSize: fz(11.5), color: SUB } }, "已收集 " + rs.length + " / 7 个瞬间")),
              h("div", { className: "grid", style: { gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, marginTop: 12, justifyItems: "center" } },
                Array.from({ length: 7 }, (_, k) => rs[k] ? h("div", { key: k, style: { transform: "rotate(" + ((k % 3) - 1) * 2 + "deg)" } }, h(WeekThumb, { card: rs[k], size: 38 }))
                  : h("div", { key: k, style: { width: 38, height: 49, padding: 3, background: "radial-gradient(circle at 3px 3px, transparent 2.2px, rgba(130,124,111,.18) 2.6px) -3px -3px / 6px 6px" } },
                      h("div", { style: { width: "100%", height: "100%", border: "1px dashed rgba(130,124,111,.5)", background: "#F6F0E2", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: fz(10), color: "rgba(130,124,111,.7)" } }, k + 1)))),
              full ? h("div", { "data-wk": "stampweekmark", style: { position: "absolute", right: 10, top: -18, width: 64, height: 64, borderRadius: 999, border: "1.5px double #b23a2e", color: "#b23a2e", transform: "rotate(-14deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "rgba(255,248,233,.9)", fontFamily: F_BODY, lineHeight: 1.2 } },
                h("div", { style: { fontSize: fz(9) } }, "第 " + wk + " 周"), h("div", { style: { fontFamily: F_DISPLAY, fontSize: fz(13) } }, "贴满"), h("div", { style: { fontSize: fz(8.5) } }, md(rs[6].ts))) : null,
              h("div", { style: { marginTop: 12, textAlign: "center", fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: fz(12), color: SUB } }, full ? "这一周，就是这七个瞬间。" : "还差 " + (7 - rs.length) + " 天，这一页就贴满了。"))));
      })() : null,
      show ? h(PullShow, { t, cards: show.map(c => c.dupe ? c : (st.cards || []).find(x => x.id === c.id) || c), onDone: () => setShow(null), onOpen: c => { setShow(null); setOpen(c.id); }, charOf }) : null);

    return h("div", { "data-wk": "stamppage", className: "h-full flex flex-col", style: { background: "repeating-linear-gradient(180deg, transparent 0 116px, rgba(47,42,34,.07) 116px 117px, transparent 117px 120px), linear-gradient(#f1e9d8, #e9dfca)" } },
      h(Head, { zh: "邮票册", bg: "transparent", ink: "#2f2a22", onBack,
        right: h("div", { className: "flex items-center", style: { gap: 4 } },
          // 对局（她 2026-11-07）：拿收藏里的卡跟 TA 打，规则在 js/stamp-duel.js
          // 对战入口做成一枚红邮票（她 2026-11-08「1 吧」：原来角上一行小字找不到）
          h("button", { "data-wk": "stampgoduel", onClick: () => setTab("duel"), className: "active:scale-95", "aria-label": "集邮社", style: { marginRight: 4, padding: 3, background: "radial-gradient(circle at 3px 3px, transparent 2px, #fbf6ea 2.2px) -3px -3px / 6px 6px", transform: "rotate(-4deg)", filter: "drop-shadow(0 2px 3px rgba(47,42,34,.3))" } },
            h("span", { style: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: 40, height: 34, background: "linear-gradient(160deg, #c4473a, #9c2e24)", color: "#fff", fontFamily: F_BODY, lineHeight: 1.1 } },
              h("span", { style: { fontSize: "calc(13px * var(--app-fs, 1))", letterSpacing: ".1em" } }, "集邮"), h("span", { style: { fontSize: "calc(7.5px * var(--app-fs, 1))", opacity: .8 } }, "集邮社"))),
          h("button", { "data-wk": "stampgoalbum", onClick: () => setTab("album"), className: "active:opacity-60", style: { padding: "6px 8px", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, "册子"),
          h("button", { "data-wk": "stampgocfg", onClick: () => setCfg(true), className: "active:opacity-60", style: { padding: "6px 8px", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(16px * var(--app-fs, 1))" } }, "⋯")) }),
      h("div", { className: "flex justify-end flex-wrap px-4 shrink-0", style: { gap: 6 } },
        capsule("邮资", st.postage), capsule("印泥", st.ink), (st.singles || 0) > 0 ? capsule("单抽券", st.singles) : null,
        C().bdTicketCount(st) > 0 ? capsule((tkName === "纪念日券" ? "💌 " : "🎂 ") + tkName, C().bdTicketCount(st), { bg: "linear-gradient(120deg, #fbe9e4, #f6e7c8)", line: "#c98f74", ink: "#8a3a4a" }) : null, capsule("十连券", testInf ? "∞（手上 " + st.tickets + " 张）" : st.tickets)),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-3", style: { paddingTop: 10 } },
        // 收到礼：一条薄薄的信笺，点开看是什么，✕ 收起
        gotNote.length ? h("div", { "data-wk": "stampgift", className: "flex items-start", style: { margin: "0 4px 10px", padding: "6px 10px", borderRadius: 8, borderLeft: "3px solid #b23a2e", background: "rgba(47,42,34,.08)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.6, gap: 8 } },
          h("button", { onClick: () => setGiftOpen(v => !v), className: "flex-1 text-left", style: { color: "#2f2a22" } }, "✉ 有 " + gotNote.length + " 封来信" + (giftOpen ? "：" : " ▸"), giftOpen ? gotNote.map((x, i) => h("div", { key: i, style: { opacity: .85 } }, "· " + x)) : null),
          h("button", { onClick: () => setGotNote([]), style: { color: "#2f2a22", opacity: .6 } }, "✕")) : null,
        h("div", { className: "flex", style: { gap: 10 } }, rail, h("div", { className: "flex-1 min-w-0" }, banner)),
        // 角色池：在这儿就能换人，不用进设置
        pool === "char" ? h("div", { "data-wk": "stampcharpick", className: "flex overflow-x-auto", style: { gap: 8, padding: "12px 4px 0 72px" } },
          characters.map(c => h("button", { key: c.id, onClick: () => setCharId(c.id), className: "shrink-0 active:opacity-70", style: { borderRadius: 999, padding: 2, border: "2px solid " + (charId === c.id ? "#2f5d4a" : "transparent") } }, h(Avatar, { character: c, size: 38, radius: 999 })))) : null,
        bd && bd.mine ? h("div", { "data-wk": "stampcharpick", "data-part": "mybday", className: "flex overflow-x-auto items-center", style: { gap: 8, padding: "12px 4px 0 72px" } },
          h("button", { key: "rnd", onClick: () => setOpt({ limOne: Object.assign({}, opt.limOne, { ["me:" + bd.maskId]: "" }) }), className: "shrink-0 active:opacity-70",
            style: { width: 42, height: 42, borderRadius: 999, border: "2px solid " + (!mbOne ? "#2f5d4a" : "rgba(47,42,34,.3)"), color: !mbOne ? "#2f5d4a" : "#2f2a22", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))" } }, "随机"),
          bd.charIds.map(charOf).filter(Boolean).map(c => h("button", { key: c.id, onClick: () => setOpt({ limOne: Object.assign({}, opt.limOne, { ["me:" + bd.maskId]: c.id }) }), className: "shrink-0 active:opacity-70", style: { borderRadius: 999, padding: 2, border: "2px solid " + (mbOne === c.id ? "#2f5d4a" : "transparent") } }, h(Avatar, { character: c, size: 38, radius: 999 })))) : null,
        lim ? h("div", { "data-wk": "stampcharpick", "data-part": "limited", className: "flex overflow-x-auto items-center", style: { gap: 8, padding: "12px 4px 0 72px" } },
          h("button", { key: "rnd", onClick: () => setOpt({ limOne: Object.assign({}, opt.limOne, { [lim.id]: "" }) }), className: "shrink-0 active:opacity-70",
            style: { width: 42, height: 42, borderRadius: 999, border: "2px solid " + (!limOne ? "#2f5d4a" : "rgba(47,42,34,.3)"), color: !limOne ? "#2f5d4a" : PAPER, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))" } }, "随机"),
          limIds.map(charOf).filter(Boolean).map(c => h("button", { key: c.id, onClick: () => setOpt({ limOne: Object.assign({}, opt.limOne, { [lim.id]: c.id }) }), className: "shrink-0 active:opacity-70", style: { borderRadius: 999, padding: 2, border: "2px solid " + (limOne === c.id ? "#2f5d4a" : "transparent") } }, h(Avatar, { character: c, size: 38, radius: 999 })))) : null,
        bd && (bd.mine || bd.anniv) && C().bdTicketCount(st) > 0 ? h("div", { "data-wk": "stampbdticket", style: { position: "relative", margin: "12px 20px 4px", padding: "12px 14px 12px 64px", borderRadius: 8, overflow: "hidden",
            background: "linear-gradient(120deg, #fbe9e4, #FFF8E9 55%, #f6e7c8)", border: "1.5px dashed #c98f74", boxShadow: "0 4px 14px rgba(160,97,74,.15)" } },
          h("div", { style: { position: "absolute", left: 10, top: "50%", marginTop: -22, width: 44, height: 44, borderRadius: 999, border: "1.5px double #b23a2e", color: "#b23a2e", transform: "rotate(-12deg)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: "calc(9px * var(--app-fs, 1))", lineHeight: 1.2, background: "rgba(255,248,233,.8)" } },
            h("div", null, bd.anniv ? "纪念" : "生日"), h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(11px * var(--app-fs, 1))" } }, (d => (d.getMonth() + 1) + "." + d.getDate())(new Date(bd.win.day)))),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: "#8a3a4a" } }, tkName + " × " + C().bdTicketCount(st) + "  ·  十连"),
          h("div", { style: { marginTop: 3, fontFamily: F_DISPLAY, fontStyle: "italic", fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.6, color: "#6b4a3a" } },
            bd.anniv ? "「" + bd.anniv.name + "」快乐。这一池里的每一封，都是你们俩的。" : "生日快乐，" + (bd.char.name || "你") + "。这一池里的每一封，都是他们寄给你的；愿你新的一岁，被好好地爱着。")) : null,
        h("div", { style: { margin: "12px 0 6px", textAlign: "center", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "rgba(47,42,34,.6)" } },
          bd ? (() => { const b = st.bday[bd.key] || {}, n = b.since || 0, H = C().BDAY.hard;
              if (b.got) return bd.anniv ? "今年的纪念日 SSR 已经到手了" : bd.mine ? "今年你的生日 SSR 已经到手了" : (typeof characterText === "function" ? characterText(bd.char, "今年他的生日 SSR 已经到手了") : "今年他的生日 SSR 已经到手了");
              return h("div", { "data-wk": "stamppity", style: { maxWidth: 300, margin: "0 auto" } },
                h("div", { className: "flex justify-between", style: { color: "#a0614a" } }, h("span", null, ann ? "纪念日 SSR 保底" : "生日 SSR 保底"), h("span", null, n + " / " + H)),
                h("div", { style: { marginTop: 4, height: 3, borderRadius: 9, background: "rgba(47,42,34,.12)" } }, h("div", { style: { width: Math.min(100, n / H * 100) + "%", height: "100%", borderRadius: 9, background: "linear-gradient(90deg,#c98f74,#f6dcc8)" } })),
                h("div", { style: { marginTop: 4 } }, b.force ? (typeof characterText === "function" ? characterText(bd.char, "求过情了，下一封就是他的生日 SSR") : "求过情了，下一封就是他的生日 SSR") : "再寄出 " + Math.max(1, H - n) + " 封，必得" + (bd.anniv ? "一张你们的纪念日 SSR" : bd.mine ? "一张你的生日 SSR" : (typeof characterText === "function" ? characterText(bd.char, "他的生日 SSR") : "他的生日 SSR")))); })()
            : "这一池 SSR " + Math.round(ssrLv.rate * 100) + "% · 再抽 " + Math.max(1, ssrLeft) + " 次一定出 · 每十抽至少一张 SR"),
        lim || bd ? h("div", { "data-wk": "stamplimitnote", style: { margin: "-2px 0 6px", textAlign: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "rgba(47,42,34,.5)" } },
          (lim ? "这一期" : "这个生日") + "每个人只有一张限定 SSR，再抽到他的就折成 " + C().DUPE_INK + " 印泥" + (C().ssrLevelOf(opt.ssrRate).rate > C().SSR_LEVELS[0].rate ? "。你设的 " + Math.round(C().ssrLevelOf(opt.ssrRate).rate * 100) + "% 只管混池和单人池，不管这一池" : "")) : null,
        bd && !bd.mine && !bd.anniv && C().canBeg(st, bd.key) ? h("div", { className: "flex justify-center" }, h("button", { "data-wk": "stampbeg", disabled: begging, onClick: () => doBeg(), className: "active:opacity-70 disabled:opacity-50",
          style: { marginTop: 2, padding: "6px 16px", borderRadius: 999, border: "1px solid #b0566e", color: "#b0566e", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, begging ? (typeof characterText === "function" ? characterText(bd.char, "他在想…") : "他在想…") : (typeof characterText === "function" ? characterText(bd.char, "去跟他求个情") : "去跟他求个情"))) : null,
        begLine ? h("div", { "data-wk": "stampbegline", onClick: () => setBegLine(""), style: { margin: "8px 20px 0", padding: "10px 14px", borderRadius: 12, background: "rgba(176,86,110,.12)", border: "1px solid rgba(176,86,110,.4)", color: "#2f2a22", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.7 } }, typeof begLine === "string" ? begLine : [begLine.who + "：", transShow(begLine.line)]) : null),
      // 底下两颗大键
      bothTk ? h("div", { "data-wk": "stamptkpick", className: "flex shrink-0 justify-end", style: { gap: 6, padding: "6px 16px 0" } },
        [["bd", tkName + " ×" + C().bdTicketCount(st)], ["ten", "十连券 ×" + st.tickets]].map(x => { const on = (x[0] === "ten") === useTen;
          return h("button", { key: x[0], "data-on": on ? "1" : "0", onClick: () => setOpt({ tkPref: Object.assign({}, opt.tkPref, { [pool]: x[0] }) }), className: "active:opacity-70",
            style: { padding: "3px 10px", borderRadius: 4, border: "1px " + (on ? "solid" : "dashed") + " " + (x[0] === "bd" ? "#c98f74" : "#3c7a60"), background: on ? (x[0] === "bd" ? "#fbe9e4" : "#e2ece4") : "transparent", color: x[0] === "bd" ? "#8a3a4a" : "#2a5242", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))" } }, x[1]); })) : null,
      h("div", { "data-wk": "stamppullbar", className: "flex shrink-0 px-4", style: { gap: 10, padding: "10px 16px calc(env(safe-area-inset-bottom) * 0.4 + 12px)" } },
        h("button", { "data-wk": "stamppullbtn", "data-part": "one", onClick: () => doPull(1), className: "flex-1 active:opacity-80",
          style: { minHeight: 56, borderRadius: 16, border: "1.5px solid #2f2a22", color: "#2f2a22", background: "transparent", fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))" } },
          "寄一封", h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", opacity: .75 } }, testInf ? "测试券" : (st.singles || 0) > 0 ? "用单抽券 · 持有 " + st.singles + " 张" : C().PRICE_ONE + " 邮资")),
        h("button", { "data-wk": "stamppullbtn", "data-part": "ten", onClick: () => doPull(10, st.tickets > 0), className: "flex-1 active:opacity-80",
          style: { minHeight: 56, borderRadius: 16, background: C().bdTicketCount(st) > 0 && !testInf && !useTen ? "linear-gradient(160deg, #c98f74, #8a3a4a)" : "linear-gradient(160deg, #3c7a60, #2a5242)", color: "#f6efe0", fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", boxShadow: "0 4px 18px rgba(47,93,74,.3)" } },
          "寄一版", h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", opacity: .8 } }, testInf ? "测试券" : C().bdTicketCount(st) > 0 && !useTen ? "用" + tkName + " · 还有 " + C().bdTicketCount(st) + " 张" : st.tickets > 0 ? "用十连券 · 持有 " + st.tickets + " 张" : (st.singles || 0) > 0 ? (st.singles >= 9 ? "用 9 张单抽券" : "用 " + st.singles + " 张单抽券＋" + (9 - st.singles) * C().PRICE_ONE + " 邮资") : C().PRICE_TEN + " 邮资"))),
      show ? h(PullShow, { t, cards: show.map(c => c.dupe ? c : (st.cards || []).find(x => x.id === c.id) || c), onDone: () => setShow(null), onOpen: c => { setShow(null); setOpen(c.id); }, charOf }) : null);
  }
  window.StampBookApp = StampBookApp;
})();
