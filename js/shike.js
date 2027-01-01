// 时刻页面那半（2026-10-18 瘦身第九批）：开机那半在 js/shike-core.js（测试里要先 require 它）。
// ============================================================
// 时刻（shike）——回头看文件夹里，和周刊、月度印象并排的第三格
// 她 2026-10-03 定的三条：
//   ① 放「回头看」；
//   ② 第一版只认【纪念日和节日】（认识、在一起、生日、几个固定节日），不调模型、不花钱；
//   ③ 横着滑是【选角色】——每人一张 CG 卡摆上去，卡面默认用 TA 的头像，
//      想要就点「生成封面」画一张（这一下才走生图）。
// 每个时刻点开写着那天和谁、做了什么：从记忆库里那天的条目摘，没有就摘那天的聊天原话，
// 都没有就老实说「那天没留下记录」——不编。
// ============================================================
(function () {
  const vd = (ts, id) => typeof vDate === "function" ? vDate(ts, id) : new Date(ts);   // 时刻是故事里的日子：照那个人那只钟
  const { g, useState, useMemo, DAY, dayKey, startOf, MEET_KEY, meetStart, meetVStart, usStart, vtOf, momentsFor, MomentArt, upcoming } = (typeof window !== "undefined" ? window : globalThis).ShikeCore;
  const COVER_KEY = "x_shikeCover", COVER_PICK = "__cover__";

  // ── 界面 ───────────────────────────────────────────────────
  const loadCovers = () => { try { return (typeof loadJSON === "function" ? loadJSON(COVER_KEY, {}) : {}) || {}; } catch (e) { return {}; } };
  const KIND_ZH = { meet: "认识", us: "我们", bday: "生日", fest: "节日", first: "第一次", pin: "收着的", kept: "TA 存的", manual: "我开的", group: "群里", world: "那天的世界", letter: "年末的信" };
  // 时刻卡的底图：那天的照片（自拍在 IDB 图库里，用 useIdbImgUrl 取；她发的照片是 iv_ 门牌）
  // 时刻的图点开看大图、存到手机（她 2026-10-16）：黑底整屏、整张不裁，点空白处关
  function MomentArtBig({ img, onClose, onSave }) {
    const idbUrl = typeof useIdbImgUrl === "function" ? useIdbImgUrl(img && img.imgKey) : null;
    const src = img && img.imgKey ? idbUrl : (img && img.ref ? (typeof resolveImg === "function" ? resolveImg(img.ref) : img.ref) : null);
    // 2026-10-16 起走全库那一份 ImageViewer（九处并一处）；「保存到手机」照旧，关掉＝点黑的地方
    return src ? h(ImageViewer, { onClose, items: [{ src }], actions: () => [{ label: "保存到手机", wk: "shikebigsave", onClick: () => onSave() }] }) : null;
  }
  // 外壳铺纸：它是一本按日子贴卡的相册（last-flat-shells：不许拿 t.bg 当外壳）
  const shell = t => (typeof pageSkin === "function" ? pageSkin("paper", t) : { background: t.bg2 });
  const upLine = u => u ? (u.days === 0 ? "今天 · " + u.title : "还有 " + u.days + " 天 · " + u.title) : "";

  // 卡面底下那一行：认识几天、在一起几天（跟时刻同一份算法，不另算一套）
  function daysLine(c, ctx) {
    const now = startOf(vtOf(ctx.now || Date.now(), c.id)), first = meetVStart(c, ctx);   // 照 TA 那只钟数
    const cp = (ctx.couples || {})[c.id];
    const bits = [];
    if (first) bits.push("认识 " + (Math.round((now - startOf(first)) / DAY) + 1) + " 天");
    if (cp && cp.status === "together" && cp.since) bits.push((window.spaceLover && !window.spaceLover(cp) ? window.spaceRel(cp).space + " " : "在一起 ") + (Math.round((now - startOf(usStart(cp, c.id, ctx.now))) / DAY) + 1) + " 天");
    return bits.join(" · ");
  }

  // 两层（她 2026-10-03：「cg卡再高一点差不多整个屏幕高，里面的内容再点进去才有那些」）：
  //   外面一层只有一张张几乎整屏高的卡，横着滑；点一张才进去看这个人的时刻和封面按钮。
  function ShikeApp(props) {
    const t = useTheme();
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const uName = (props.profile && props.profile.name) || "你";
    // 从聊天里那张时刻卡点「去时刻里看」进来：直接翻到这个人、停在那一张（props.focus：{ charId, key, title, ts }）
    const [openId, setOpenId] = useState(() => (props.focus && props.focus.charId) || null);
    const focusRef = React.useRef(props.focus || null);
    const [covers, setCovers] = useState(loadCovers);
    const [busy, setBusy] = useState("");
    const [mIdx, setMIdx] = useState(0);
    const [notes, setNotes] = useState(() => { try { return (typeof loadJSON === "function" ? loadJSON("x_shikeNotes", {}) : {}) || {}; } catch (e) { return {}; } });
    const [saying, setSaying] = useState("");
    // 每张时刻卡自己的图（她 2026-10-03 点的第 3、4 条）：画一张 / 自己贴一张。{ charId: { momentKey: iv_ } }
    const [arts, setArts] = useState(() => { try { return (typeof loadJSON === "function" ? loadJSON("x_shikeArt", {}) : {}) || {}; } catch (e) { return {}; } });
    const [drawing, setDrawing] = useState("");
    const [big, setBig] = useState(null);   // 正在看大图的那张：{ img, name }
    const imgPick = useImgPick();   // 长按一张时刻进多选、存进相册（components.js 那份公共的）
    const fileRef = React.useRef(null), pickFor = React.useRef(null), mRef = React.useRef(null);
    const [exporting, setExporting] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [actsOpen, setActsOpen] = useState({});
    // 卡也是旧的在左、新的在右（她 2026-10-03：跟刻度一个方向）；一打开就停在最新那张
    React.useEffect(() => {
      if (!openId) return;
      const n = (all[openId] || []).length; if (!n) return;
      const f = focusRef.current && focusRef.current.charId === openId ? focusRef.current : null;
      focusRef.current = null;
      let at = -1;
      if (f) {
        const list = all[openId] || [];
        at = f.key ? list.findIndex(x => x && x.key === f.key) : -1;
        if (at < 0 && f.title) list.forEach((x, k) => { if (x && x.title === f.title && (at < 0 || Math.abs((x.ts || 0) - (f.ts || 0)) < Math.abs((list[at].ts || 0) - (f.ts || 0)))) at = k; });
      }
      const go = () => { const el = mRef.current; if (!el) return;
        if (at >= 0) { const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 14 : el.clientWidth; el.scrollLeft = at * w; setMIdx(at); return; }
        el.scrollLeft = el.scrollWidth; setMIdx(n - 1); };
      const t1 = setTimeout(go, 0); return () => clearTimeout(t1);
    }, [openId]);
    const setArt = (cid, key, v) => { const n = Object.assign({}, arts); n[cid] = Object.assign({}, n[cid] || {}); if (v) n[cid][key] = v; else delete n[cid][key]; setArts(n); try { saveJSON("x_shikeArt", n); } catch (e) {} };
    const draw = async m => {
      if (drawing || !props.onDrawMoment || !cur) return;
      setDrawing(m.key);
      try { const k = await props.onDrawMoment(cur, m); if (k) setArt(cur.id, m.key, k); } finally { setDrawing(""); }
    };
    const onFile = async e => {
      const f = e.target.files && e.target.files[0], m = pickFor.current; e.target.value = "";
      if (!f || !m || !cur) return;
      try {
        const data = typeof resizeImageFile === "function" ? await resizeImageFile(f, 1400, 0.9) : null;
        const k = data && typeof imgToVault === "function" ? await imgToVault(data) : data;
        // 封面也能自己贴（她 2026-12-23「时刻封面改不了」：原来只有生成和用回头像）
        if (k && m === COVER_PICK) setCover(cur.id, k); else if (k) setArt(cur.id, m.key, k);
      } catch (err) { props.toast && props.toast("没贴上：" + String((err && err.message) || err).slice(0, 80)); }
    };
    const [idx, setIdx] = useState(0);
    // 收着的那些在这儿改（总结、删、自己开一张）后要重算，pinTick 就是那一下
    const [pinTick, setPinTick] = useState(0);
    const [rawOpen, setRawOpen] = useState({});
    const [ylRead, setYlRead] = useState(null), [ylPlay, setYlPlay] = useState(null);   // ylPlay：回放那一晚（她 2027-01-01）   // 时刻里点开的那封年末的信 { year, cid }
    const [summing, setSumming] = useState("");
    const [creating, setCreating] = useState(null);
    const ctx = { chats: props.chats, lib: props.memLib, couples: props.couples, profile: props.profile, uName, offlines: props.offlines, calendar: props.calendar,
      groups: props.groups, groupChats: props.groupChats, allChars: props.characters,
      groupPins: (typeof loadJSON === "function" ? loadJSON("x_shikeGroupPins", []) : []) || [],
      pins: (typeof loadJSON === "function" ? loadJSON("x_shikePins", {}) : {}) || {} };
    // 群里收的那些存在一处（x_shikeGroupPins），在场几个人名下都显示同一张——总结、删也是改这一处
    const editGroupPins = fn => { const all = (typeof loadJSON === "function" ? loadJSON("x_shikeGroupPins", []) : []) || []; try { saveJSON("x_shikeGroupPins", fn(all)); } catch (e) {} setPinTick(x => x + 1); };
    const editPins = (cid, fn) => { const all = (typeof loadJSON === "function" ? loadJSON("x_shikePins", {}) : {}) || {}; all[cid] = fn(all[cid] || []); try { saveJSON("x_shikePins", all); } catch (e) {} setPinTick(x => x + 1); };
    const all = useMemo(() => {
      // 自己冒出来的那些（不是她收的）也能删（群友 2026-12-27「系统生成的时刻无法删除」）：它们是每次照聊天、记忆现算的，
      //   删不掉源头，就把这一张的 key 记进 x_shikeHidden，算出来以后不摆
      const hid = (typeof loadJSON === "function" ? loadJSON("x_shikeHidden", {}) : {}) || {};
      const m = {}; chars.forEach(c => { const gone = new Set(hid[c.id] || []); m[c.id] = momentsFor(c, ctx).filter(x => !(x && !x.pinId && !x.gpinId && gone.has(x.key))); }); return m;
      // eslint-disable-next-line
    }, [chars.length, props.chats, props.memLib, props.couples, props.calendar, props.groupChats, pinTick]);
    const cur = chars.find(c => c.id === openId);
    // 卡面默认用【人格档案馆那张】（她 2026-10-03：「能不能选人格档案馆的头像而不是聊天头像」）；
    //   TA在聊天里自己换的那张(chatAvatar)只在档案那张空着时兜底。
    const coverOf = c => covers[c.id] || c.avatarImage || c.chatAvatar || "";
    const srcOf = c => (typeof resolveImg === "function" ? resolveImg(coverOf(c)) : coverOf(c));
    const setCover = (id, v) => { const n = Object.assign({}, covers); if (v) n[id] = v; else delete n[id]; setCovers(n); try { saveJSON(COVER_KEY, n); } catch (e) {} };
    // 点「认识 N 天」那一行就能改认识那天（隐蔽的修改键）。清空＝回到自动推算
    const editMeet = (c, e) => {
      if (e) e.stopPropagation();
      if (typeof requestAppPrompt !== "function") return;
      const cur0 = meetStart(c, ctx);
      requestAppPrompt("你们哪天认识的？", "写成 2024-05-20 这样。清空就回到自动算（从在一起那天或者来到这里那天）。", cur0 ? dayKey(cur0) : "", v => {
        const all = (typeof loadJSON === "function" ? loadJSON(MEET_KEY, {}) : {}) || {};
        const str = String(v || "").trim();
        if (!str) delete all[c.id];
        else {
          const a = str.split(/[-/.年月日\s]+/).map(Number).filter(x => !isNaN(x));
          const ts = a.length >= 3 ? new Date(a[0], a[1] - 1, a[2], 12).getTime() : NaN;
          if (!ts || isNaN(ts) || ts > Date.now()) { props.toast && props.toast("日期没认出来，写成 2024-05-20 这样"); return; }
          all[c.id] = ts;
        }
        try { saveJSON(MEET_KEY, all); } catch (e2) {}
        setPinTick(x => x + 1);
      }, "定下来");
    };
    const gen = async c => {
      if (busy || !props.onGenCover) return;
      setBusy(c.id);
      try { const key = await props.onGenCover(c); if (key) setCover(c.id, key); }
      finally { setBusy(""); }
    };
    const recall = async m => {
      if (saying || !props.onRecall || !cur) return;
      setSaying(m.key);
      try {
        const txt = await props.onRecall(cur, m);
        if (txt) { const n = Object.assign({}, notes); n[cur.id] = Object.assign({}, n[cur.id] || {}, { [m.key]: txt }); setNotes(n); try { saveJSON("x_shikeNotes", n); } catch (e) {} }
      } finally { setSaying(""); }
    };
    const summarize = async m => {
      if (summing || !props.onSummarizePin || !cur) return;
      setSumming(m.key);
      try {
        const txt = await props.onSummarizePin(cur, m);
        if (txt && m.gpinId) editGroupPins(list => list.map(p => p.id === m.gpinId ? Object.assign({}, p, { summary: txt }) : p));
        else if (txt) editPins(cur.id, list => list.map(p => p.id === m.pinId ? Object.assign({}, p, { summary: txt }) : p));
      }
      finally { setSumming(""); }
    };
    const dropPin = m => {
      const go = () => m.gpinId ? editGroupPins(list => list.filter(p => p.id !== m.gpinId)) : m.pinId ? editPins(cur.id, list => list.filter(p => p.id !== m.pinId))
        : (() => { const hid = (typeof loadJSON === "function" ? loadJSON("x_shikeHidden", {}) : {}) || {}; hid[cur.id] = Array.from(new Set((hid[cur.id] || []).concat([m.key]))); try { saveJSON("x_shikeHidden", hid); } catch (e) {} setPinTick(x => x + 1); })();
      if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这张时刻？", "只删这张卡，聊天记录不动。", go, "删掉"); else go();
    };
    const saveCreate = () => {
      const f = creating || {}, a = String(f.date || "").split("-").map(Number);
      if (!cur || !a[0] || !String(f.title || "").trim()) { props.toast && props.toast("写个日子和名字"); return; }
      const ts = new Date(a[0], a[1] - 1, a[2], 12).getTime();
      editPins(cur.id, list => [{ id: "pin_" + Date.now(), ts, title: String(f.title).trim().slice(0, 30), manual: true, role: "manual",
        lines: String(f.text || "").trim() ? [{ role: "manual", text: String(f.text).trim().slice(0, 2000) }] : [] }].concat(list));
      setCreating(null);
    };
    // 合成一页长图（她 2026-10-03 点的第 7 条）：封面 + 一张张时刻（日期、名目、那天的几句、有图就配图），画在 canvas 上存下来。
    //   不花钱；图从图库里现取。⚠️canvas 一边不能太长（iOS 约 16384px），超了就只拼最近那些，末尾写一句。
    const loadImg = async ref => {
      try {
        let url = null;
        if (ref && ref.imgKey && typeof idbImgGet === "function") { const b = await idbImgGet(ref.imgKey); if (b) url = URL.createObjectURL(b); }
        else if (ref && ref.ref) url = typeof resolveImg === "function" ? resolveImg(ref.ref) : ref.ref;
        else if (typeof ref === "string") url = typeof resolveImg === "function" ? resolveImg(ref) : ref;
        if (!url) return null;
        return await new Promise(ok => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = url; });
      } catch (e) { return null; }
    };
    const wrap = (ctx2, text, maxW) => { if (typeof canvasWrap === "function") return canvasWrap(ctx2, text, maxW).filter((l, i, a) => l || i < a.length - 1); const out = []; let line = ""; for (const ch of String(text)) { if (ch === "\n" || ctx2.measureText(line + ch).width > maxW) { out.push(line); line = ch === "\n" ? "" : ch; } else line += ch; } if (line) out.push(line); return out; };
    const exportLong = async (c, items) => {
      if (exporting) return;
      setExporting(true);
      try {
        const W = 1080, PAD = 72, MAXH = 15000;
        const cv = document.createElement("canvas"), g2 = cv.getContext("2d");
        const font = (px, disp) => (disp ? "600 " : "") + px + "px " + (disp ? "serif" : "sans-serif");
        // 先量高度
        g2.font = font(30);
        const blocks = [];
        let H = 760, cut = 0;
        for (const m of items) {
          const lines = [].concat(...(m.what.lines || []).slice(0, 4).map(x => wrap(g2, x, W - PAD * 2 - 40)));
          const img = (arts[c.id] || {})[m.key] ? { ref: arts[c.id][m.key] } : m.img;
          const bh = 220 + lines.length * 46 + (img ? 420 : 0) + 60;
          if (H + bh > MAXH) { cut = items.length - blocks.length; break; }
          blocks.push({ m, lines, img, h: bh }); H += bh;
        }
        H += cut ? 120 : 80;
        cv.width = W; cv.height = H;
        g2.fillStyle = "#f7f2ea"; g2.fillRect(0, 0, W, H);
        const cover = await loadImg(coverOf(c));
        if (cover) { const r = Math.max(W / cover.width, 640 / cover.height); g2.drawImage(cover, (W - cover.width * r) / 2, (640 - cover.height * r) / 2, cover.width * r, cover.height * r); }
        else { g2.fillStyle = c.color || "#6b5b4b"; g2.fillRect(0, 0, W, 640); }
        const grd = g2.createLinearGradient(0, 300, 0, 640); grd.addColorStop(0, "rgba(0,0,0,0)"); grd.addColorStop(1, "rgba(0,0,0,.6)"); g2.fillStyle = grd; g2.fillRect(0, 300, W, 340);
        g2.fillStyle = "#fff"; g2.font = font(76, true); g2.fillText(c.remark || c.name, PAD, 560);
        g2.font = font(30); g2.fillText(daysLine(c, ctx) + "  ·  " + items.length + " 个时刻", PAD, 610);
        let y = 720;
        for (const b of blocks) {
          const d = vd(b.m.ts, c.id);
          g2.fillStyle = "#9a8a78"; g2.font = font(28); g2.fillText(d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate() + "  ·  " + (KIND_ZH[b.m.kind] || ""), PAD, y + 40);
          g2.fillStyle = "#2e261d"; g2.font = font(48, true); g2.fillText(b.m.title.slice(0, 20), PAD, y + 110);
          let yy = y + 170;
          if (b.img) { const im = await loadImg(b.img); if (im) { const bw = W - PAD * 2, bh2 = 400, r = Math.max(bw / im.width, bh2 / im.height);
            g2.save(); g2.beginPath(); g2.rect(PAD, yy, bw, bh2); g2.clip(); g2.drawImage(im, PAD + (bw - im.width * r) / 2, yy + (bh2 - im.height * r) / 2, im.width * r, im.height * r); g2.restore(); yy += 420; } }
          g2.fillStyle = "#5a4e42"; g2.font = font(30);
          b.lines.forEach(l => { g2.fillText(l, PAD + 20, yy + 30); yy += 46; });
          g2.strokeStyle = "#e3d8c8"; g2.beginPath(); g2.moveTo(PAD, y + b.h - 20); g2.lineTo(W - PAD, y + b.h - 20); g2.stroke();
          y += b.h;
        }
        g2.fillStyle = "#9a8a78"; g2.font = font(26);
        g2.fillText(cut ? "（太长了，只拼了最近的 " + blocks.length + " 张，还有 " + cut + " 张在 App 里）" : "—— 时刻", PAD, y + 50);
        const ok = typeof saveImgOriginal === "function" ? await saveImgOriginal(cv.toDataURL("image/jpeg", 0.9), (c.remark || c.name) + "的时刻") : false;
        if (!ok && props.toast) props.toast("没存成，再试一次");
      } catch (e) { props.toast && props.toast("没拼成：" + String((e && e.message) || e).slice(0, 80)); }
      finally { setExporting(false); }
    };
    const chip = dim => ({ fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: "#fff", background: "rgba(0,0,0,.28)", border: "1px solid rgba(255,255,255,.3)", borderRadius: 999, padding: "6px 12px", opacity: dim ? .5 : 1 });
    const art = (c, extra) => {
      const src = srcOf(c);
      return src ? h("img", { src, alt: "", style: Object.assign({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }, extra || {}) })
        : h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
            background: "linear-gradient(160deg, " + (c.color || t.tint) + ", " + t.ink + ")", fontFamily: F_DISPLAY, fontSize: "calc(96px * var(--app-fs, 1))", color: "rgba(255,255,255,.85)" } }, (c.name || "?").slice(0, 1));
    };

    if (!chars.length) return h("div", { "data-wk": "shikepage", "data-part": "shikeapp", className: "h-full flex flex-col", style: shell(t) },
      h(Head, { zh: "时刻", onBack: props.onBack, bg: "transparent" }),
      h(Empty, { text: "还没有角色", sub: "先去人格档案馆录入" }));

    // ── 里层：一个人的时刻，也做成横着滑的展览（她 2026-10-03：「里面的时刻也做成滑动的展览」）──
    //   一个时刻一张高卡：上半截是日子和名目，下半截是那天发生了什么。底图用这个人的封面压暗，一张张像展墙上的画。
    // 自己开一张（她 2026-10-03）：挑个日子、起个名、写几句。按日子排进去——插在两张中间，后面的序号就跟着变
    if (cur && creating) {
      const inSt = { width: "100%", outline: "none", padding: "10px 12px", borderRadius: 10, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: t.bg2, color: t.ink, border: "1px solid " + t.line };
      const set = k => e => { const v = e.target.value; setCreating(o => Object.assign({}, o, { [k]: v })); };
      return h("div", { className: "h-full flex flex-col", "data-wk": "shikecreate", style: shell(t) },
        h(Head, { zh: "开一张时刻", onBack: () => setCreating(null), bg: "transparent" }),
        h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 16px calc(24px + env(safe-area-inset-bottom))" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, marginBottom: 6 } }, "哪一天"),
          h("input", { type: "date", value: creating.date || "", onChange: set("date"), style: inSt }),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, margin: "14px 0 6px" } }, "叫它什么"),
          h("input", { "data-wk": "input", value: creating.title || "", onChange: set("title"), maxLength: 30, placeholder: "比如「一起看了第一场雪」", style: inSt }),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, margin: "14px 0 6px" } }, "那天发生了什么（可以不写）"),
          h("textarea", { "data-wk": "textarea", value: creating.text || "", onChange: set("text"), rows: 6, style: Object.assign({}, inSt, { resize: "vertical", lineHeight: 1.6 }) }),
          h("button", { "data-wk": "block", onClick: saveCreate, className: "w-full active:opacity-70", style: { marginTop: 18, padding: "12px 0", borderRadius: 12, background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", border: "none" } }, "放进时刻")));
    }
    if (cur) {
      const list = (all[cur.id] || []).slice().reverse();
      const imgOf = m => { const g = (arts[cur.id] || {})[m.key] ? { ref: arts[cur.id][m.key] } : m.img; return g ? (g.imgKey || g.ref || "") : ""; };
      const mcard = (m, i) => {
        const d = vd(m.ts, cur.id), pk = imgOf(m) ? imgPick.press(m.key) : {};
        // 多选时卡上的按钮一律不响：点哪儿都只是加减这一张（捕获阶段先拦下）
        return h("div", Object.assign({}, pk, { key: m.key, "data-wk": "shikeitem", "data-kind": m.kind, className: "shrink-0",
          onClickCapture: e => { const f = imgPick.click(m.key, null); if (imgPick.on) { e.stopPropagation(); if (!imgOf(m)) return; } f(e); },
          style: Object.assign({}, pk.style, { position: "relative", height: "100%", width: "min(80vw, 400px)", borderRadius: 24, overflow: "hidden", scrollSnapAlign: "center",
            background: cur.color || t.ink, boxShadow: "0 16px 36px rgba(30,22,14,.26)", transform: i === mIdx ? "none" : "scale(.95)", transition: "transform .25s" }) }),
          imgOf(m) ? h(ImgPickMark, { pick: imgPick, id: m.key }) : null,
          art(cur, { filter: "blur(2px) brightness(.55)", transform: "scale(1.06)" }),
          ((arts[cur.id] || {})[m.key] || m.img) ? h(MomentArt, { img: (arts[cur.id] || {})[m.key] ? { ref: arts[cur.id][m.key] } : m.img }) : null,
          h("div", { style: { position: "absolute", inset: 10, borderRadius: 16, border: "1px solid rgba(255,255,255,.45)", pointerEvents: "none" } }),
          h("div", { style: { position: "absolute", inset: 0, padding: "34px 28px 30px", display: "flex", flexDirection: "column", color: "#fff", textAlign: "left" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: 3, color: "rgba(255,255,255,.72)" } }, KIND_ZH[m.kind] + " · 第 " + (i + 1) + " 个时刻"),
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(44px * var(--app-fs, 1))", lineHeight: 1.05, marginTop: 14 } }, (d.getMonth() + 1) + "." + d.getDate()),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "rgba(255,255,255,.75)", marginTop: 4 } }, d.getFullYear() + " 年"),
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(24px * var(--app-fs, 1))", lineHeight: 1.3, marginTop: 18 } }, (typeof transShow === "function" ? transShow(m.title) : m.title)),
            m.with && m.with.length ? h("div", { "data-wk": "shikewith", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "rgba(255,255,255,.8)", marginTop: 6 } }, "一起的还有：" + m.with.join("、")) : null,
            // 底框压矮、沉到卡底（她 2026-10-03：「底框可以再矮一点」）：上面留给画，字只占一小截，多了就在框里滚
            h("div", { style: { flex: 1, minHeight: 12 } }),
            h("div", { "data-wk": "shikenote", className: "min-h-0", style: { maxHeight: "20%", flexShrink: 1, overflowY: "auto", background: "rgba(0,0,0,.28)", border: "1px solid rgba(255,255,255,.18)",
              borderRadius: 12, padding: "8px 12px", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: 2, color: "rgba(255,255,255,.65)", marginBottom: 5 } },
                rawOpen[m.key] ? "原话" : m.what.kind === "mem" ? "那天记下的事" : m.what.kind === "chat" ? "那天你们说的话" : m.what.kind === "summary" ? "那一段" : m.what.kind === "pin" ? "收着的原话" : m.what.kind === "letter" ? "信的开头" : "那一天"),
              ((rawOpen[m.key] && m.raw) ? m.raw : m.what.lines).length
                ? ((rawOpen[m.key] && m.raw) ? m.raw : m.what.lines).map((x, k) => h("div", { key: k, style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.6, color: "rgba(255,255,255,.95)", marginBottom: 4, whiteSpace: "pre-wrap" } }, x))
                : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: "rgba(255,255,255,.7)" } }, "那天没留下记录。"),
              m.kind === "letter" ? h("button", { "data-wk": "shikeyl", onClick: () => setYlRead({ year: m.ylYear, cid: cur.id }), className: "active:opacity-60",
                style: { marginTop: 6, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.5)", background: "transparent", color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "读这封信") : null,
              m.kind === "letter" && typeof YlReplay === "function" ? h("button", { "data-wk": "shikeylplay", onClick: () => setYlPlay({ year: m.ylYear, cid: cur.id }), className: "active:opacity-60",
                style: { marginTop: 6, marginLeft: 8, padding: "4px 12px", borderRadius: 999, border: "1px dashed rgba(255,255,255,.5)", background: "transparent", color: "#fff", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "回放那一晚") : null,
              // 「让 TA 说说」（她 2026-10-03 点的第 5 条）：TA用自己的口气回忆这一天，点了才调一次
              (notes[cur.id] || {})[m.key] ? h("div", { "data-wk": "shikesay", style: { marginTop: 12, paddingTop: 10, borderTop: "1px dashed rgba(255,255,255,.3)" } },
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: 2, color: "rgba(255,255,255,.65)", marginBottom: 6 } }, (cur.remark || cur.name) + " 说"),
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.75, color: "#fff", whiteSpace: "pre-wrap" } }, (notes[cur.id] || {})[m.key])) : null,
              null),
            // 卡底一行小字动作（不再是一排药丸——她 2026-10-03：「很占位置而且丑」）：像展签底下那行小注，点哪个字就是哪个
            // 收起来（她 2026-10-03：「卡里面的设置也收一收」）：平时只露一个「⋯」，点开才是那行小字
            !actsOpen[m.key] ? h("button", { onClick: () => setActsOpen(o => Object.assign({}, o, { [m.key]: true })), className: "active:opacity-60", "aria-label": "展开动作",
              style: { alignSelf: "flex-end", marginTop: 6, fontSize: "calc(18px * var(--app-fs, 1))", lineHeight: 1, color: "rgba(255,255,255,.8)", background: "transparent", border: "none", padding: "2px 2px" } }, "⋯") :
            h("div", { "data-wk": "shikeacts", className: "flex items-center", style: { flexWrap: "wrap", marginTop: 8, rowGap: 4 } },
              [props.onRecall ? [saying === m.key ? "TA 在想…" : ((notes[cur.id] || {})[m.key] ? "再说说" : "让 TA 说说"), () => recall(m), !!saying] : null,
               props.onSendMoment ? ["发给 TA", () => props.onSendMoment(cur, m)] : null,
               (m.pinId || m.gpinId) && m.raw && m.raw.length > 3 && !m.summary && props.onSummarizePin ? [summing === m.key ? "总结中…" : "总结", () => summarize(m), !!summing] : null,
               m.summary ? [rawOpen[m.key] ? "看总结" : "看原话", () => setRawOpen(o => Object.assign({}, o, { [m.key]: !o[m.key] }))] : null,
               props.onDrawMoment ? [drawing === m.key ? "正在画…" : "画一张", () => draw(m), !!drawing] : null,
               ((arts[cur.id] || {})[m.key] || m.img) ? ["看大图", () => setBig({ img: (arts[cur.id] || {})[m.key] ? { ref: arts[cur.id][m.key] } : m.img, name: (cur.remark || cur.name) + "·" + m.title })] : null,
               ["贴图", () => { pickFor.current = m; fileRef.current && fileRef.current.click(); }],
               (arts[cur.id] || {})[m.key] ? ["拿掉图", () => setArt(cur.id, m.key, null)] : null,
               ["删掉", () => dropPin(m)],
               ["收起", () => setActsOpen(o => Object.assign({}, o, { [m.key]: false }))]
              ].filter(Boolean).map((a, k) => h(React.Fragment, { key: k },
                k ? h("span", { style: { color: "rgba(255,255,255,.35)", margin: "0 8px", fontSize: "calc(11px * var(--app-fs, 1))" } }, "·") : null,
                h("button", { onClick: a[1], disabled: !!a[2], className: "active:opacity-60",
                  style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "rgba(255,255,255,.88)", background: "transparent", border: "none", padding: "4px 0", opacity: a[2] ? .5 : 1 } }, a[0]))))));
      };
      // 目录（她 2026-10-03 点的第 6 条）：按「几年几月」分组，点一下滑到那个月的第一张
      const months = [];
      list.forEach((m, k) => { const d = vd(m.ts, cur.id), lab = d.getFullYear() + "." + (d.getMonth() + 1); if (!months.some(x => x.lab === lab)) months.push({ lab, k }); });
      const curLab = list[mIdx] ? (vd(list[mIdx].ts, cur.id).getFullYear() + "." + (vd(list[mIdx].ts, cur.id).getMonth() + 1)) : "";
      const jump = k => { const el = mRef.current; if (!el) return; const w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 14 : el.clientWidth; try { el.scrollTo({ left: k * w, behavior: "smooth" }); } catch (e) { el.scrollLeft = k * w; } setMIdx(k); };
      const onMScroll = e => {
        const el = e.currentTarget, w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 14 : el.clientWidth;
        const k = Math.round(el.scrollLeft / Math.max(1, w));
        if (k !== mIdx) setMIdx(Math.max(0, Math.min(list.length - 1, k)));
      };
      return h("div", { className: "h-full flex flex-col", "data-wk": "shikedetail", style: Object.assign({ position: "relative" }, shell(t)) },
        h("input", { ref: fileRef, type: "file", accept: "image/*", onChange: onFile, style: { display: "none" } }),
        ylPlay && typeof YlReplay === "function" ? h(YlReplay, { year: ylPlay.year, character: cur, onRead: () => { const y = ylPlay; setYlPlay(null); setYlRead(y); }, onClose: () => setYlPlay(null) }) : null,
        ylRead && typeof YearLetterSheet === "function" && window.__yearLetter ? (() => { const it = ((window.__yearLetter.load()[ylRead.year] || {}).items || {})[ylRead.cid];
          return it ? appDialogPortal(h(YearLetterSheet, { yid: ylRead, postYear: ylRead.year + 1, title: it.title, body: it.body, who: cur.remark || cur.name, character: cur, font: it.font, paper: it.paper, sheet: it.sheet, year: it.label || ylRead.year, onClose: () => setYlRead(null) }), () => setYlRead(null), "yearletter") : null; })() : null,
        big ? h(MomentArtBig, { img: big.img, onClose: () => setBig(null), onSave: async () => {
          const ref = big.img.imgKey || big.img.ref;
          const ok = typeof saveImgOriginal === "function" ? await saveImgOriginal(ref, big.name) : false;
          props.toast && props.toast(ok ? "已经存下来了" : "这张取不到原图");
        } }) : null,
        h(Head, { zh: cur.remark || cur.name, onBack: () => { setOpenId(null); setMIdx(0); setMenuOpen(false); }, bg: "transparent",
          right: h("button", { "data-wk": "block", onClick: () => setMenuOpen(v => !v), className: "active:opacity-50", "aria-label": "更多", style: { width: 44, height: 38, fontSize: "calc(22px * var(--app-fs, 1))", color: t.ink, background: "transparent", border: "none" } }, "⋯") }),
        h("div", { className: "shrink-0", style: { textAlign: "center", padding: "2px 16px 0" } },
          h("span", { onClick: e => editMeet(cur, e), style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.fog, cursor: "pointer" } }, [daysLine(cur, ctx), upLine(upcoming(cur, ctx))].filter(Boolean).join(" · "))),
        // 右上角「⋯」收着那几样（她 2026-10-03：上面那几个药丸很占位置而且丑）
        menuOpen ? h("div", { onClick: () => setMenuOpen(false), style: { position: "absolute", inset: 0, zIndex: 30 } },
          h("div", { "data-wk": "shikemenu", onClick: e => e.stopPropagation(), style: { position: "absolute", right: 14, top: "calc(env(safe-area-inset-top) + 56px)", minWidth: 150, background: t.bg2, border: "1px solid " + t.line,
            borderRadius: 12, boxShadow: "0 10px 28px rgba(40,30,20,.18)", overflow: "hidden" } },
            [props.onGenCover ? [busy === cur.id ? "正在画封面…" : (covers[cur.id] ? "重画封面" : "生成封面"), () => gen(cur)] : null,
             // 封面存到手机（群友 2026-12-13「时刻生成的封面图也能保存」）：存的是画出来的那张原图
             covers[cur.id] ? ["存封面", async () => { let ok = false; try { ok = typeof saveImgOriginal === "function" && await saveImgOriginal(covers[cur.id], (cur.name || "时刻") + "-封面"); } catch (e) {} if (!ok && props.toast) props.toast("没存成，图可能已经不在了"); }] : null,
             ["贴一张当封面", () => { pickFor.current = COVER_PICK; fileRef.current && fileRef.current.click(); }],
             covers[cur.id] ? ["用回头像", () => setCover(cur.id, null)] : null,
             ["开一张时刻", () => setCreating({ date: dayKey(Date.now()), title: "", text: "" })],
             list.length ? [exporting ? "正在拼…" : "存成长图", () => exportLong(cur, all[cur.id] || [])] : null,
             list.some(imgOf) ? ["挑几张图存进相册", () => imgPick.set([])] : null,
             ["改认识那天", () => editMeet(cur)]
            ].filter(Boolean).map((a, k) => h("button", { key: k, onClick: () => { setMenuOpen(false); a[1](); }, className: "w-full active:opacity-60",
              style: { display: "block", textAlign: "left", padding: "12px 16px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, background: "transparent", border: "none", borderTop: k ? "1px solid " + t.line : "none" } }, a[0])))) : null,
        list.length
          ? h("div", { ref: mRef, onScroll: onMScroll, className: "flex-1 min-h-0 flex",
              style: { gap: 14, overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch",
                padding: "12px calc((100vw - min(80vw, 400px)) / 2) 10px" } }, list.map(mcard), h(ImgPickBar, { pick: imgPick, allIds: list.filter(imgOf).map(m => m.key), itemsOf: ids => list.filter(m => ids.indexOf(m.key) >= 0 && imgOf(m)).map(m => ({ id: m.key, ref: imgOf(m), name: (cur.remark || cur.name) + "·" + (m.title || "时刻") })) }))
          : h("div", { className: "flex-1", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.8, color: t.fog, textAlign: "center", padding: "60px 30px" } },
              "还没有时刻。认识满 100 天、在一起的日子、生日，还有节日那天你们说过话，都会自己出现在这里。"),
        // 底下一条展廊的时间轴（替掉原来那排月份药丸和小点）：一张时刻一道刻度，每个月第一张底下写月份，
        //   停着的那张刻度拉长上墨。点刻度直接跳过去。它就是这间展厅的墙脚线，换个 app 不成立。
        list.length > 1 ? h("div", { "data-wk": "shikemonths", className: "shrink-0", style: { position: "relative", height: 40, margin: "2px 18px calc(10px + env(safe-area-inset-bottom))", overflowX: "auto" } },
          h("div", { style: { position: "relative", height: "100%", minWidth: Math.max(list.length * 18, 100) + "px" } },
            h("div", { style: { position: "absolute", left: 0, right: 0, top: 12, height: 1, background: t.line } }),
            list.map((m, k) => {
              // 旧的在左、新的在右（她 2026-10-03）：里层 list 已经是旧→新；每个月最早那张底下写月份
              const on = k === mIdx, d = vd(m.ts, cur.id), pv = list[k - 1] ? vd(list[k - 1].ts, cur.id) : null,
                first = !pv || pv.getMonth() !== d.getMonth() || pv.getFullYear() !== d.getFullYear(),
                x = k / (list.length - 1), shift = x < .08 ? "-8px" : x > .92 ? "calc(-100% + 8px)" : "-50%";
              return h("button", { key: m.key, onClick: () => jump(k), "aria-label": d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(),
                style: { position: "absolute", left: x * 100 + "%", top: 0, width: 18, height: 40, marginLeft: -9, background: "transparent", border: "none", padding: 0 } },
                h("span", { style: { position: "absolute", left: 8, top: on ? 4 : 8, width: on ? 2 : 1, height: on ? 16 : 9, background: on ? t.ink : t.fog, borderRadius: 1 } }),
                first || on ? h("span", { style: { position: "absolute", left: 9, top: 24, transform: "translateX(" + shift + ")", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: on ? t.ink : t.fog, fontWeight: on ? 600 : 400 } },
                  (d.getMonth() + 1) + "月") : null);
            }))) : h("div", { style: { height: "calc(14px + env(safe-area-inset-bottom))" } }));
    }

    // ── 外层：几乎整屏高的 CG 卡，横着滑 ──
    const onScroll = e => {
      const el = e.currentTarget, w = el.firstChild ? el.firstChild.getBoundingClientRect().width + 14 : el.clientWidth;
      const i = Math.round(el.scrollLeft / Math.max(1, w));
      if (i !== idx) setIdx(Math.max(0, Math.min(chars.length - 1, i)));
    };
    const card = (c, i) => {
      const n = (all[c.id] || []).length, line = daysLine(c, ctx);
      return h("button", { key: c.id, "data-wk": "shikecard", "data-on": i === idx ? "1" : "0", onClick: () => setOpenId(c.id),
        className: "active:opacity-95 shrink-0",
        style: { position: "relative", height: "100%", width: "min(80vw, 400px)", borderRadius: 26, overflow: "hidden", scrollSnapAlign: "center", padding: 0,
          border: "none", background: c.color || t.ink, boxShadow: "0 18px 40px rgba(30,22,14,.28)",
          transform: i === idx ? "none" : "scale(.95)", transition: "transform .25s" } },
        art(c),
        // 一圈细白框：像 CG 收藏卡压在框里
        h("div", { style: { position: "absolute", inset: 10, borderRadius: 18, border: "1px solid rgba(255,255,255,.55)", pointerEvents: "none" } }),
        h("div", { style: { position: "absolute", top: 20, right: 22, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: 1, color: "#fff",
          background: "rgba(0,0,0,.28)", borderRadius: 999, padding: "4px 10px", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" } },
          n ? n + " 个时刻" : "还没有时刻"),
        h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "90px 26px 30px", textAlign: "left",
          background: "linear-gradient(transparent, rgba(0,0,0,.25) 30%, rgba(0,0,0,.72))" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: 3, color: "rgba(255,255,255,.7)" } }, "第 " + (i + 1) + " 张"),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(34px * var(--app-fs, 1))", lineHeight: 1.15, color: "#fff", marginTop: 4, textShadow: "0 2px 12px rgba(0,0,0,.35)" } }, c.remark || c.name),
          line ? h("div", { onClick: e => editMeet(c, e), style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "rgba(255,255,255,.88)", marginTop: 8 } }, line) : null,
          (function () { const u = upcoming(c, ctx); return u ? h("div", { "data-wk": "shikesoon", "data-today": u.days === 0 ? "1" : "0",
            style: { display: "inline-block", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: u.days === 0 ? "#3a2a1a" : "#fff", background: u.days === 0 ? "#f6d58a" : "rgba(255,255,255,.18)",
              border: "1px solid rgba(255,255,255,.35)", borderRadius: 999, padding: "4px 11px", marginTop: 10 } }, upLine(u)) : null; })(),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "rgba(255,255,255,.75)", marginTop: 14 } }, "点开看我们的时刻 ›")));
    };
    return h("div", { className: "h-full flex flex-col", "data-wk": "shikepage", style: shell(t) },
      h(Head, { zh: "时刻", onBack: props.onBack, bg: "transparent" }),
      h("div", { onScroll, className: "flex-1 min-h-0 flex",
        style: { gap: 14, overflowX: "auto", overflowY: "hidden", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch",
          padding: "12px calc((100vw - min(80vw, 400px)) / 2) 10px" } }, chars.map(card)),
      // 底下一排小点：第几张
      h("div", { className: "shrink-0 flex justify-center", style: { gap: 6, padding: "4px 0 calc(16px + env(safe-area-inset-bottom))" } },
        chars.map((c, i) => h("span", { key: c.id, style: { width: i === idx ? 16 : 6, height: 6, borderRadius: 999, background: i === idx ? t.ink : t.line, transition: "width .2s" } }))));
  }

  g.ShikeApp = ShikeApp;
})();
