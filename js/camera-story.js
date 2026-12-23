// 相机·电影 和 平行人生（她 2026-11-26「要生人像、好看的，像旅行、邮票册那样」，挑了这两个）
//   电影：挑几个演员（可以带上她），写一句想看什么片 → 定片名、角色、几场戏 → 出海报 → 一场一场拍剧照、配台词。
//   平行人生：挑一个人 → 想几个平行世界 → 一个世界一张写真，背面是那个世界的TA写给她的信。
//   粉底白卡那套界面跟旅行共用（CameraTrip.kit.makeUI）；写字、出图在 app.js（moviePlan/moviePoster/movieScene/worldsPlan/worldCard）。
//   存档：x_camMovies / x_camWorlds（loadJSON/saveJSON，进 IDB）；图存本机图库 img_movie_ / img_world_，删的时候一起删。
(function () {
  const h = React.createElement, useState = React.useState;
  const K = () => (window.CameraTrip && window.CameraTrip.kit) || {};
  // TA 写的字出屏一律过公共翻译出口（她 2026-11-29「每次都会有漏」）：外语带译文、中文原样；画进图里的用 flat（原文后面括号带中文）
  const TX = v => typeof transShow === "function" ? transShow(v) : v;
  const flat = v => { const s = String(v == null ? "" : v), sp = typeof splitBilingual === "function" ? splitBilingual(s) : null; return sp ? sp.text + (sp.zh ? "（" + sp.zh + "）" : "") : s; };
  const loadL = key => { try { return (typeof loadJSON === "function" ? loadJSON(key, []) : []) || []; } catch (e) { return []; } };
  const storeL = (key, list) => K().saveLive ? K().saveLive(key, list) : (() => { try { if (typeof saveJSON === "function") saveJSON(key, list); } catch (e) {} })();
  const putImg = async (prefix, blob) => { const k = prefix + Date.now().toString(36); if (typeof idbImgPut === "function") await idbImgPut(k, blob); return k; };
  const delImgs = async keys => { for (const k of keys) if (k && typeof idbImgDel === "function") { try { await idbImgDel(k); } catch (e) {} } };
  const confirmDo = (title, body, go) => { if (typeof requestAppConfirm === "function") requestAppConfirm(title, body, go, "删掉"); else go(); };
  const saveBlob = async (blob, name) => { if (blob && typeof saveFile === "function") await saveFile(new File([blob], name + ".jpg", { type: "image/jpeg" })); };
  const Img = ({ k, style, wk }) => { const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k) : null; return url ? h("img", { src: url, "data-wk": wk, style: Object.assign({ display: "block", width: "100%" }, style) }) : h("div", { style: Object.assign({ width: "100%", aspectRatio: "2 / 3", background: "#f1e4ea" }, style) }); };

  // 第三人称短篇折叠那一格：公共的在 camera-trip.js 的 kit.StoryFold（旅行也用）
  const StoryFold = p => h(K().StoryFold, p);
  // 整版扔掉（她 2026-12-04「选错人了想取消取消不了」「都补吧」）：挑的人点掉了，写好的那一版还是原来那几个人的，
  //   退出去再进来又作为「接着写」回来。五个玩法共用这一颗；show＝这一版写过东西才露出来
  const ClearDraft = ({ th, wk, show, onClear }) => show ? h("button", { "data-wk": wk, "data-part": "cleardraft", onClick: onClear,
    style: { display: "block", marginTop: 6, padding: "4px 0", border: "none", background: "transparent", color: th.sub, fontSize: K().FS(11.5) } }, "清空这一版，从头写") : null;

  // 挑人：一排头像，可以多选／单选；withMe＝带上她自己
  function PeoplePick({ chars, meName, meAvatar, ids, onToggle, withMe, wk, th }) {
    const k = K(), list0 = (withMe ? [{ id: "me", name: meName || "我", avatarImage: meAvatar || "" }] : []).concat(chars);
    const [npcOpen, setNpcOpen] = useState(false), f = window.CameraKit.npcFold(list0, p => ids.indexOf(p.id) >= 0, npcOpen), list = f.list;
    return h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gap: "12px 6px" } },
      list.map(p => { const on = ids.indexOf(p.id) >= 0;
        return h("button", { key: p.id, "data-wk": wk, "data-on": on ? "1" : "0", onClick: () => onToggle(p.id), style: { border: "none", background: "transparent", color: th.ink, textAlign: "center", padding: 0 } },
          h("div", { style: { display: "inline-block", borderRadius: "50%", padding: 3, background: on ? th.grad : "transparent" } }, h("div", { style: { borderRadius: "50%", padding: 2, background: "#fff" } }, typeof Avatar === "function" ? h(Avatar, { character: p, size: 48 }) : null)),
          h("div", { style: { fontSize: k.FS(11.5), marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, p.name)); }).concat([window.CameraKit.npcFoldBtn(f, npcOpen, () => setNpcOpen(v => !v), { color: th.sub })]));
  }

  // ── 电影：剧照存手机＝画面下面一条黑底，字幕印在上面 ──
  // 存剧照：字幕「在下面」＝画面下接一条黑底；「叠在画面上」＝压在画面底部，带一层渐暗好认字（不裁画面）
  async function stillWithSubs(imgKey, lines, overlay) {
    const k = K(), blob = typeof idbImgGet === "function" ? await idbImgGet(imgKey) : null; if (!blob) throw new Error("这张图找不到了");
    const u = URL.createObjectURL(blob), im = await k.loadImg(u); URL.revokeObjectURL(u); if (!im) return blob;
    const W = im.naturalWidth, H = im.naturalHeight, fs = Math.round(W * 0.034), pad = Math.round(W * 0.05);
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d"); ctx.font = fs + "px 'PingFang SC','Noto Sans SC',sans-serif";
    const rows = []; (lines || []).forEach(l => k.wrap(ctx, (l.who ? l.who + "：" : "") + flat(l.line), W - pad * 2).forEach(r => rows.push(r)));
    const tall = rows.length ? Math.round(rows.length * fs * 1.5 + pad * 1.2) : 0;
    cv.width = W; cv.height = H + (overlay ? 0 : tall); ctx.fillStyle = "#0d0b0e"; ctx.fillRect(0, 0, W, cv.height); ctx.drawImage(im, 0, 0);
    const top = overlay ? H - tall : H;
    if (overlay && rows.length) { const g = ctx.createLinearGradient(0, top - pad, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.6)"); ctx.fillStyle = g; ctx.fillRect(0, top - pad, W, H - top + pad); }
    ctx.font = fs + "px 'PingFang SC','Noto Sans SC',sans-serif"; ctx.fillStyle = "#f4efe6"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (overlay) { ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = fs * 0.3; }
    rows.forEach((r, i) => ctx.fillText(r, W / 2, top + pad * 0.6 + fs * 0.75 + i * fs * 1.5));
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
  }
  // 一张剧照：字幕叠在画面上时一句一句换（像片子里那样），在下面时整段列出来；画面不裁
  function StillCard({ imgKey, lines, overlay, th }) {
    const k = K(), [n, setN] = useState(0), L = lines || [];
    React.useEffect(() => { if (!overlay || L.length < 2) return; const t = setInterval(() => setN(x => (x + 1) % L.length), 2600); return () => clearInterval(t); }, [overlay, L.length]);
    const sub = l => h("span", null, l.who ? h("span", { style: { opacity: .65 } }, l.who + "：") : null, TX(l.line));
    return h("div", { style: { position: "relative", background: "#0d0b0e", borderRadius: 12, overflow: "hidden" } },
      h(Img, { k: imgKey }),
      overlay && L.length ? h("div", { "data-wk": "moviesubs", "data-part": "overlay", style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "34px 16px 14px", background: "linear-gradient(transparent, rgba(0,0,0,.62))", color: "#f4efe6", fontSize: k.FS(14), lineHeight: 1.6, textAlign: "center", textShadow: "0 1px 4px rgba(0,0,0,.8)" } },
        h("div", { key: n, style: { animation: "qqIn .4s ease both" } }, sub(L[n % L.length]))) : null,
      !overlay && L.length ? h("div", { "data-wk": "moviesubs", style: { padding: "10px 14px 12px", color: "#f4efe6", fontSize: k.FS(13), lineHeight: 1.7, textAlign: "center" } }, L.map((l, j) => h("div", { key: j }, sub(l)))) : null);
  }
  // 观影模式：整屏放——海报 → 每场先一张场次卡、再剧照配字幕一句句出 → 片尾演职员表滚动 → 彩蛋。点一下跳到下一格，右上角关掉
  function Screening({ mv, nameOf, onClose }) {
    const k = K();
    const frames = React.useMemo(() => {
      const f = [];
      if (mv.posterKey) f.push({ kind: "poster", ms: 3500 });
      else f.push({ kind: "title", ms: 3000 });
      mv.scenes.forEach((s, i) => { if (!s.shot) return;
        f.push({ kind: "slug", text: "第 " + (i + 1) + " 场" + (s.shot.slug ? " · " + s.shot.slug : " · " + s.name), ms: 2200 });
        const L = s.shot.lines || [];
        if (!L.length) f.push({ kind: "still", s, line: null, ms: 3500 });
        L.forEach(l => f.push({ kind: "still", s, line: l, ms: Math.max(2600, Math.min(6000, 1200 + String(l.line).length * 160)) })); });
      f.push({ kind: "credits", ms: 9000 });
      const eg = mv.premiere && mv.premiere.eggKey ? mv.premiere : null;
      if (eg) { f.push({ kind: "slug", text: "片尾彩蛋", ms: 1800 }); (eg.egg.lines.length ? eg.egg.lines : [null]).forEach(l => f.push({ kind: "egg", line: l, ms: 3200 })); }
      f.push({ kind: "end", ms: 2600 });
      return f;
    }, [mv]);
    const [i, setI] = useState(0);
    React.useEffect(() => { if (i >= frames.length) return; const t = setTimeout(() => setI(x => x + 1), frames[i].ms); return () => clearTimeout(t); }, [i, frames]);
    const fr = frames[Math.min(i, frames.length - 1)];
    const sub = l => l ? h("div", { key: i, style: { position: "absolute", left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom, 0px) + 40px)", padding: "0 22px", textAlign: "center", color: "#f4efe6", fontSize: k.FS(16), lineHeight: 1.6, textShadow: "0 1px 6px rgba(0,0,0,.9)", animation: "qqIn .35s ease both" } },
      l.who ? h("span", { style: { opacity: .7 } }, l.who + "：") : null, TX(l.line)) : null;
    const full = key => h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" } }, h(Img, { k: key, style: { width: "100%", height: "100%", objectFit: "contain" } }));
    let body;
    if (fr.kind === "poster") body = full(mv.posterKey);
    else if (fr.kind === "title") body = h("div", { style: { color: "#f4efe6", textAlign: "center" } }, h("div", { style: { fontSize: k.FS(28), fontWeight: 700, letterSpacing: ".2em" } }, (typeof transShow === "function" ? transShow(mv.title) : mv.title)), h("div", { style: { fontSize: k.FS(13), opacity: .7, marginTop: 10 } }, (typeof transShow === "function" ? transShow(mv.tagline) : mv.tagline)));
    else if (fr.kind === "slug") body = h("div", { style: { color: "#f4efe6", fontSize: k.FS(15), letterSpacing: ".3em", opacity: .85, animation: "qqIn .6s ease both" } }, (typeof transShow === "function" ? transShow(fr.text) : fr.text));
    else if (fr.kind === "still") body = h(React.Fragment, null, full(fr.s.shot.imgKey), sub(fr.line));
    else if (fr.kind === "egg") body = h(React.Fragment, null, full(mv.premiere.eggKey), sub(fr.line));
    else if (fr.kind === "credits") body = h("div", { style: { position: "absolute", inset: 0, overflow: "hidden" } },
      h("div", { style: { position: "absolute", left: 0, right: 0, top: "100%", textAlign: "center", color: "#f4efe6", animation: "movieCredits " + (fr.ms / 1000) + "s linear both", lineHeight: 2.2, fontSize: k.FS(14) } },
        h("div", { style: { fontSize: k.FS(22), fontWeight: 700, letterSpacing: ".2em", marginBottom: 24 } }, (typeof transShow === "function" ? transShow(mv.title) : mv.title)),
        h("div", { style: { opacity: .6, fontSize: k.FS(12) } }, "导演"), h("div", { style: { marginBottom: 18 } }, nameOf("me")),
        h("div", { style: { opacity: .6, fontSize: k.FS(12) } }, "主演"),
        mv.roles.map((r, j) => h("div", { key: j }, r.who + "　饰　" + String(r.role).split(/[，,。（(]/)[0])),
        h("div", { style: { marginTop: 24, opacity: .6, fontSize: k.FS(12) } }, "全剧终")));
    else body = h("div", { style: { color: "#f4efe6", fontSize: k.FS(18), letterSpacing: ".4em" } }, "— 完 —");
    return ReactDOM.createPortal(h("div", { "data-wk": "moviescreen", onClick: () => setI(x => Math.min(frames.length, x + 1)), style: { position: "fixed", inset: 0, zIndex: 9990, background: "#000", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" } },
      h("style", null, "@keyframes movieCredits{from{transform:translateY(0)}to{transform:translateY(-100%) translateY(-100vh)}}"),
      body,
      h("button", { "data-wk": "moviebtn", "data-part": "closescreen", onClick: e => { e.stopPropagation(); onClose(); }, "aria-label": "关掉", style: { position: "absolute", top: "calc(env(safe-area-inset-top, 0px) + 10px)", right: 12, width: 36, height: 36, borderRadius: 18, border: "1px solid rgba(255,255,255,.25)", background: "rgba(0,0,0,.4)", color: "#fff", fontSize: k.FS(16) } }, "×"),
      i >= frames.length ? h("button", { onClick: e => { e.stopPropagation(); setI(0); }, style: { position: "absolute", bottom: "calc(env(safe-area-inset-bottom, 0px) + 30px)", border: "1px solid rgba(255,255,255,.3)", background: "transparent", color: "#fff", borderRadius: 18, padding: "8px 18px", fontSize: k.FS(13) } }, "再看一遍") : null), document.body);
  }

  function CameraMovie(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camMovies";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_movieDraft", v => Array.isArray(v.ids) && (String(v.brief || v.title || "").trim() || (v.scenes || []).length));
    const [busy, setBusy] = K().useBusy(KEY);
    const [screening, setScreening] = useState(false);
    const [openScript, setOpenScript] = useState(-1);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const patchMv = (id, fn) => put(loadL(KEY).map(m => m.id === id ? fn(m) : m));
    const { card, pill, big, small, page, inp, hero, empty, item, th } = k.makeUI({ page: "moviepage", card: "moviecard", btn: "moviebtn" }, "movie");
    const nameOf = id => id === "me" ? (props.meName || "我") : ((chars.find(c => c.id === id) || {}).name || "");

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p));
      const tog = id => set({ ids: d.ids.indexOf(id) >= 0 ? d.ids.filter(x => x !== id) : d.ids.concat([id]) });
      const write = async () => {
        if (busy) return; if (!d.ids.some(i => i !== "me")) { toast("至少挑一个角色"); return; }
        setBusy("plan");
        try { const p = await props.onMoviePlan(d.ids, d.brief, d.titleLock ? d.title : ""); set(Object.assign({}, p, { planned: true })); }
        catch (e) { toast("没写成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const go = () => {
        const scenes = (d.scenes || []).filter(s => String(s.name || s.beat || "").trim());
        if (!d.title || !scenes.length) { toast("先写好片名和至少一场戏"); return; }
        const m = { id: "mv_" + Date.now().toString(36), ts: Date.now(), ids: d.ids, brief: d.brief, title: d.title, genre: d.genre || "", mood: d.mood || "", tagline: d.tagline || "", synopsis: d.synopsis || "", poster: d.poster || "", roles: d.roles || [], scenes: scenes.map(s => ({ name: s.name, beat: s.beat, shot: null })), posterKey: "" };
        put([m].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(m.id);
      };
      const setScene = (i, p) => set({ scenes: d.scenes.map((s, j) => j === i ? Object.assign({}, s, p) : s) });
      return page("新电影", () => setDraft(null), [
        card("cast", "演员", "可以多选，也可以带上你", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids: d.ids, onToggle: tog, withMe: true, wk: "movieone" })),
        card("brief", "想看什么片", "类型、一句剧情、一个梗都行", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句", "brief", 2),
          h("div", { style: { display: "flex", gap: 8, alignItems: "center", marginTop: 8 } },
            small(busy === "plan" ? "在写…" : d.planned ? "重新写一版" : "让 AI 写一版", write, "plan", busy),
            h("span", { style: { fontSize: k.FS(10.5), color: th.sub } }, "片名、角色、几场戏，写完都能改")),
          h(ClearDraft, { th, wk: "moviebtn", show: d.planned || d.ids.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft({ ids: [], brief: "", title: "", scenes: [], roles: [] }); } }))),
        d.planned ? card("plan", "这部片", null, h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
          inp(d.title, v => set({ title: v, titleLock: true }), "片名", "title"),
          inp(d.tagline, v => set({ tagline: v }), "海报上的一句", "tagline", 1),
          inp(d.synopsis, v => set({ synopsis: v }), "剧情简介", "synopsis", 4),
          (d.roles || []).map((r, i) => h("div", { key: i, style: { display: "flex", gap: 6, alignItems: "center" } }, h("span", { style: { fontSize: k.FS(12), width: 64, flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, r.who), h("div", { style: { flex: 1 } }, inp(r.role, v => set({ roles: d.roles.map((x, j) => j === i ? Object.assign({}, x, { role: v }) : x) }), "演谁", "role")))))) : null,
        d.planned ? card("scenes", "几场戏", (d.scenes || []).length + " 场，一场拍一张剧照", h("div", null,
          (d.scenes || []).map((s, i) => h("div", { key: i, "data-wk": "moviescene", style: { padding: "2px 0", marginBottom: 18 } },
            h("div", { style: { display: "flex", gap: 6, alignItems: "center", marginBottom: 6 } },
              h("span", { style: { width: 22, height: 22, borderRadius: 11, background: th.grad, color: "#fff", fontSize: k.FS(11), display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 } }, i + 1),
              h("div", { style: { flex: 1 } }, inp(s.name, v => setScene(i, { name: v }), "场名", "scenename")),
              h("button", { "data-wk": "moviebtn", "data-part": "delscene", onClick: () => set({ scenes: d.scenes.filter((_, j) => j !== i) }), style: { border: "none", background: "transparent", color: th.sub, fontSize: k.FS(16), padding: "0 4px" } }, "×")),
            inp(s.beat, v => setScene(i, { beat: v }), "这一场发生什么", "scenebeat", 3))),
          h("button", { "data-wk": "moviebtn", "data-part": "addscene", onClick: () => set({ scenes: (d.scenes || []).concat([{ name: "", beat: "" }]) }), style: { width: "100%", padding: "8px 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一场"), props.onPlanOne ? h("button", { "data-wk": "moviebtn", "data-part": "planone", disabled: !!busy, onClick: async () => { if (busy) return; setBusy("one"); try { const more = await props.onPlanOne("movie", d); set({ scenes: (d.scenes || []).concat(Array.isArray(more) ? more : [more]) }); } catch (e) { toast("没想出来：" + String(e && e.message || e).slice(0, 60)); } finally { setBusy(""); } }, style: { width: "100%", padding: "9px 0", marginTop: 6, border: "1px dashed rgba(127,127,127,.35)", borderRadius: 10, background: "transparent", color: "inherit", opacity: busy ? .6 : .85, fontSize: k.FS(12.5) } }, busy === "one" ? "在想…" : "✦ 让TA想几场") : null)) : null
      ], big("开拍", go, "go", !d.planned));
    }

    const mv = list.find(m => m.id === openId);
    if (mv) {
      const next = mv.scenes.findIndex(s => !s.shot), sc = next >= 0 ? mv.scenes[next] : null;
      const doPoster = async () => {
        if (busy) return; setBusy("poster");
        try { const b = await props.onMoviePoster(mv); const key = await putImg("img_movie_", b); const old = mv.posterKey; patchMv(mv.id, m => Object.assign({}, m, { posterKey: key })); if (old) delImgs([old]); }
        catch (e) { toast("海报没出来：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      // 拍第 idx 场；已经拍过的就是重拍（群友 2026-11-27「电影第几场可以重新生成么」）：新的拍成了才换掉旧图，没拍成旧的还在
      const shootAt = async idx => {
        const s0 = mv.scenes[idx]; if (busy || !s0) return; setBusy("scene:" + idx);
        try { const r = await props.onMovieScene(mv, idx, s0.note || ""); const key = await putImg("img_movie_", r.blob); const old = s0.shot && s0.shot.imgKey;
          patchMv(mv.id, m => Object.assign({}, m, { scenes: m.scenes.map((s, i) => i === idx ? Object.assign({}, s, { shot: { imgKey: key, still: r.still, shotTx: r.shotTx || "", lines: r.lines, slug: r.slug || "", script: r.script || "", bts: r.bts || [], ts: Date.now() } }) : s) }));
          if (old) delImgs([old]); }
        catch (e) { toast("没拍成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const shoot = () => shootAt(next);
      const setNote = (idx, v) => patchMv(mv.id, m => Object.assign({}, m, { scenes: m.scenes.map((s, i) => i === idx ? Object.assign({}, s, { note: v }) : s) }));
      const overlay = mv.subOverlay !== false;   // 字幕默认叠在画面上（她 2026-11-27「可以选择让字幕 overlay 在上面滚动」）
      const premiere = async () => {
        if (busy || !props.onMoviePremiere) return; setBusy("premiere");
        try { const r = await props.onMoviePremiere(mv); const key = await putImg("img_movie_", r.blob); const old = mv.premiere && mv.premiere.eggKey;
          patchMv(mv.id, m => Object.assign({}, m, { premiere: { eggKey: key, egg: r.egg, rating: r.rating, shorts: r.shorts, review: r.review, interviews: r.interviews, ts: Date.now() } }));
          if (old) delImgs([old]); }
        catch (e) { toast("首映没办成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const pm = mv.premiere;
      const del = () => confirmDo("删掉这部电影？", "海报和剧照都会删掉（已经存到手机的不受影响）", async () => { await delImgs([mv.posterKey, mv.premiere && mv.premiere.eggKey].concat(mv.scenes.map(s => s.shot && s.shot.imgKey))); put(loadL(KEY).filter(m => m.id !== mv.id)); setOpenId(null); });
      const got = mv.scenes.filter(s => s.shot);
      // 页面上的小部件：分段标题、描边小按钮（她 2026-11-27「页面弄好看点」）
      const sec = (zh, key) => h("div", { key, "data-wk": "moviesec", style: { display: "flex", alignItems: "center", gap: 10, margin: "22px 2px 12px" } },
        h("span", { style: { fontSize: k.FS(13.5), fontWeight: 700, color: th.ink, letterSpacing: ".08em" } }, zh),
        h("span", { style: { flex: 1, height: 1, background: "linear-gradient(90deg, " + th.line + ", transparent)" } }));
      const ghost = (label, on, part, accent, dis) => h("button", { "data-wk": "moviebtn", "data-part": part, disabled: !!dis, onClick: on, style: { padding: "4px 0", border: "none", background: "transparent", color: accent ? th.accent : th.sub, fontSize: k.FS(12), fontWeight: accent ? 600 : 400, letterSpacing: ".04em", opacity: dis ? .5 : 1 } }, label);
      return h(React.Fragment, null, screening ? h(Screening, { mv, nameOf, onClose: () => setScreening(false) }) : null, page(mv.title, () => setOpenId(null), [
        h("div", { key: "poster", "data-wk": "movieposter", style: { borderRadius: 14, overflow: "hidden", boxShadow: "0 18px 36px -18px rgba(40,10,30,.7)", marginBottom: 10, background: "#1a1418" } },
          mv.posterKey ? h(Img, { k: mv.posterKey, wk: "movieposterimg" })
            : h("div", { style: { aspectRatio: "2 / 3", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#f4efe6", gap: 10, padding: 20, textAlign: "center" } },
              h("div", { style: { fontSize: k.FS(22), fontWeight: 700, letterSpacing: ".1em" } }, (typeof transShow === "function" ? transShow(mv.title) : mv.title)),
              h("div", { style: { fontSize: k.FS(12), opacity: .7 } }, (typeof transShow === "function" ? transShow(mv.tagline) : mv.tagline)),
              h("button", { "data-wk": "moviebtn", "data-part": "poster", onClick: doPoster, style: { marginTop: 8, height: 36, padding: "0 18px", borderRadius: 18, border: "none", background: th.grad, color: "#fff", fontSize: k.FS(13), fontWeight: 600, opacity: busy ? .6 : 1 } }, busy === "poster" ? "在拍海报…" : "出海报"))),
        mv.posterKey ? h("div", { key: "pact", style: { display: "flex", justifyContent: "space-between", fontSize: k.FS(11.5), marginBottom: 14 } },
          h("button", { "data-wk": "moviebtn", "data-part": "reposter", onClick: doPoster, style: { border: "none", background: "transparent", color: th.sub } }, busy === "poster" ? "在拍…" : "重拍海报"),
          h("button", { "data-wk": "moviebtn", "data-part": "saveposter", onClick: async () => { try { await saveBlob(await idbImgGet(mv.posterKey), mv.title + "-海报"); } catch (e) {} }, style: { border: "none", background: "transparent", color: th.accent, fontWeight: 600 } }, "存到手机")) : null,
        h("div", { key: "meta", "data-wk": "moviemeta", style: { fontSize: k.FS(12.5), color: th.ink, lineHeight: 1.8, padding: "4px 2px 0", textAlign: "center" } },
          mv.genre ? h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".25em", marginBottom: 6 } }, mv.genre) : null,
          mv.tagline ? h("div", { style: { fontSize: k.FS(14), fontWeight: 600, marginBottom: 8, fontFamily: "'Songti SC','Noto Serif SC',serif" } }, "「", transShow(mv.tagline), "」") : null,
          h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginBottom: mv.synopsis ? 10 : 0 } },
            (mv.roles.length ? mv.roles : mv.ids.map(i => ({ who: nameOf(i), role: "" }))).map((r, j) => h("span", { key: j }, j ? "　·　" : "", h("span", { style: { color: th.ink } }, r.who), r.role ? " 饰 " + r.role.split(/[，,。（(]/)[0] : " 主演"))),
          mv.synopsis ? h("div", { style: { color: th.sub, textAlign: "left" } }, (typeof transShow === "function" ? transShow(mv.synopsis) : mv.synopsis)) : null),
        got.length ? sec("片场", "secstill") : null,
        got.length ? h("div", { key: "tools", style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 16 } },
          ghost("▶ 开始放映", () => setScreening(true), "screen", true),
          h("span", { style: { flex: 1 } }),
          h("span", { style: { fontSize: k.FS(11), color: th.sub } }, "字幕"),
          h("button", { "data-wk": "moviebtn", "data-part": "subover", "data-on": overlay ? "1" : "0", onClick: () => patchMv(mv.id, m => Object.assign({}, m, { subOverlay: true })), style: { border: "none", background: "transparent", padding: "4px 0", fontSize: k.FS(12), color: overlay ? th.ink : th.sub, fontWeight: overlay ? 600 : 400, textDecoration: overlay ? "underline" : "none", textUnderlineOffset: 4 } }, "叠在画面上"),
          h("span", { style: { color: th.line } }, "/"),
          h("button", { "data-wk": "moviebtn", "data-part": "subbelow", "data-on": overlay ? "0" : "1", onClick: () => patchMv(mv.id, m => Object.assign({}, m, { subOverlay: false })), style: { border: "none", background: "transparent", padding: "4px 0", fontSize: k.FS(12), color: !overlay ? th.ink : th.sub, fontWeight: !overlay ? 600 : 400, textDecoration: !overlay ? "underline" : "none", textUnderlineOffset: 4 } }, "放在下面")) : null,
        got.map((s, i) => { const si = mv.scenes.indexOf(s), sh = s.shot;
          return h("div", { key: i, "data-wk": "moviestill", style: { marginBottom: 22 } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10, margin: "0 2px 8px" } },
            h("span", { style: { fontSize: k.FS(26), fontWeight: 300, color: th.accent, fontFamily: "'Didot','Bodoni 72','Times New Roman',serif", lineHeight: 1, flexShrink: 0 } }, String(si + 1).padStart(2, "0")),
            h("div", { style: { minWidth: 0 } },
              h("div", { style: { fontSize: k.FS(13.5), fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.name),
              sh.slug ? h("div", { "data-wk": "movieslug", style: { fontSize: k.FS(10), color: th.sub, letterSpacing: ".15em" } }, sh.slug) : null)),
          h(StillCard, { imgKey: sh.imgKey, lines: sh.lines, overlay, th }),
          h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" } },
            ghost(busy === "scene:" + si ? "在重拍…" : "重拍这一场", () => shootAt(si), "reshoot", false, busy),
            sh.script ? ghost(openScript === si ? "收起剧本" : "看剧本", () => setOpenScript(openScript === si ? -1 : si), "script") : null,
            h("span", { style: { flex: 1 } }),
            ghost("存到手机", async () => { try { await saveBlob(await stillWithSubs(sh.imgKey, sh.lines, overlay), mv.title + "-" + s.name); } catch (e) { toast(String(e && e.message || e)); } }, "savestill", true)),
          openScript === si && sh.script ? h("div", { "data-wk": "moviescript", style: { marginTop: 8, padding: "2px 6px", fontFamily: "'Courier New','Songti SC',serif", fontSize: k.FS(12.5), lineHeight: 1.85, whiteSpace: "pre-wrap", color: th.ink } }, TX((sh.slug ? sh.slug + "\n\n" : "") + sh.script)) : null,
          (sh.bts || []).length ? h("div", { "data-wk": "moviebts", style: { marginTop: 8, padding: "0 6px", fontStyle: "italic", fontSize: k.FS(11.5), lineHeight: 1.7, color: th.sub } },
            h("div", { style: { fontSize: k.FS(10.5), letterSpacing: ".15em", marginBottom: 2, color: th.accent } }, "幕后花絮"),
            sh.bts.map((b, j) => h("div", { key: j }, b.who ? h("span", { style: { color: th.ink } }, b.who + "　") : null, (typeof transShow === "function" ? transShow(b.text) : b.text)))) : null); }),
        // 下一场开拍之前：导演说戏
        sc ? h("div", { key: "note", "data-wk": "movienote", style: { marginTop: 8, marginBottom: 14 } },
          h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginBottom: 6 } }, "导演说戏 · 第 " + (next + 1) + " 场「" + sc.name + "」（选填，拍的时候照这句来）"),
          inp(sc.note || "", v => setNote(next, v), "比如：这场要更凶一点／让他哭", "scenenote")) : null,
        // 杀青以后：首映——彩蛋、评分、短评、长评、映后采访
        !sc && got.length && pm ? sec("首映礼", "secpm") : null,
        !sc && got.length ? (pm ? h("div", { key: "pm", "data-wk": "moviepremiere", style: { marginBottom: 14 } },
          h("div", { style: { fontSize: k.FS(11.5), color: th.sub, letterSpacing: ".15em", margin: "0 2px 8px" } }, "片尾彩蛋"),
          h(StillCard, { imgKey: pm.eggKey, lines: (pm.egg && pm.egg.lines) || [], overlay, th }),
          h("div", { "data-wk": "movierating", style: { display: "flex", alignItems: "center", gap: 14, margin: "22px 2px 8px" } },
            h("div", { style: { fontSize: k.FS(34), fontWeight: 700, color: th.accent, lineHeight: 1 } }, Number(pm.rating).toFixed(1)),
            h("div", null, h("div", { style: { color: th.accent, letterSpacing: 2 } }, "★★★★★".slice(0, Math.round(pm.rating / 2)) + "☆☆☆☆☆".slice(0, 5 - Math.round(pm.rating / 2))),
              h("div", { style: { fontSize: k.FS(11), color: th.sub } }, (pm.shorts || []).length + " 条短评 · 首映"))),
          (pm.shorts || []).map((x, j) => h("div", { key: j, style: { padding: "8px 2px", borderBottom: "1px solid " + th.line, fontSize: k.FS(12.5), lineHeight: 1.65 } },
            h("div", { style: { fontSize: k.FS(11), color: th.sub } }, x.who + "　" + "★".repeat(x.stars)), (typeof transShow === "function" ? transShow(x.text) : x.text))),
          pm.review && pm.review.text ? h("div", { style: { marginTop: 18, padding: "0 2px" } },
            h("div", { style: { fontSize: k.FS(14), fontWeight: 600, marginBottom: 6 } }, TX(pm.review.title || "长评")),
            h("div", { style: { fontSize: k.FS(12.5), lineHeight: 1.8, whiteSpace: "pre-wrap", color: th.ink } }, (typeof transShow === "function" ? transShow(pm.review.text) : pm.review.text))) : null,
          (pm.interviews || []).length ? h("div", { style: { marginTop: 16 } },
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, letterSpacing: ".15em", margin: "0 2px 8px" } }, "映后采访"),
            pm.interviews.map((x, j) => h("div", { key: j, style: { marginBottom: 12, padding: "0 2px", fontSize: k.FS(12.5), lineHeight: 1.7 } },
              x.q ? h("div", { style: { color: th.sub } }, "问：", TX(x.q)) : null,
              h("div", null, h("span", { style: { color: th.accent, fontWeight: 600 } }, (x.who || "演员") + "："), TX(x.a))))) : null,
          h("div", { style: { marginTop: 6 } }, ghost(busy === "premiere" ? "在重办…" : "重办一场首映", premiere, "repremiere", false, busy)))
          : null) : null,
        sec("场记", "secslate"),
        h("div", { key: "left", "data-wk": "movieslate", style: { lineHeight: 2, padding: "0 2px" } }, mv.scenes.map((s, i) => h("span", { key: i, style: { fontSize: k.FS(11.5), color: s.shot ? th.sub : i === next ? th.accent : th.line } }, (i ? "　" : "") + (s.shot ? "✓ " : "") + (i + 1) + " " + s.name))),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 26 } }, h("button", { "data-wk": "moviebtn", "data-part": "delmovie", onClick: del, style: { border: "none", background: "transparent", color: th.sub, opacity: .7, fontSize: k.FS(11.5) } }, "删掉这部电影"))
      ], sc ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "scene:" + next ? "在写台词、在拍…要等半分钟左右" : "下一场：" + sc.name),
        big(busy === "scene:" + next ? "在拍…" : "拍这一场", shoot, "shoot", !!busy))
        : !pm && props.onMoviePremiere ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "premiere" ? "在办首映：彩蛋、影评、映后采访…" : "杀青了：办一场首映，片尾彩蛋、评分影评、映后采访一起出"),
            big(busy === "premiere" ? "在办…" : "杀青 · 办首映", premiere, "premiere", !!busy))
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "杀青了")));
    }

    return page("电影", props.onBack, [
      hero("开机", "挑几个演员（可以带上你），写一句想看什么片。定好片名、角色和几场戏，先出海报，再一场一场拍剧照、配台词。", "写一版、出海报、每拍一场各一次"),
      list.length ? list.map(m => { const n = m.scenes.filter(s => s.shot).length;
        return item(m.id, "movieitem", () => setOpenId(m.id), h("div", { style: { width: 54, height: 80, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: "#1a1418", boxShadow: "0 6px 14px -6px rgba(0,0,0,.6)" } }, m.posterKey ? h(Img, { k: m.posterKey, style: { height: "100%", objectFit: "cover" } }) : null),
          "《" + m.title + "》", m.ids.map(nameOf).filter(Boolean).join("、") + " 主演", n >= m.scenes.length ? "杀青 · " + n + " 场" : "拍了 " + n + " / " + m.scenes.length + " 场"); })
        : empty("还没拍过，点下面开一部")
    ], big(loadDraft() ? "接着写上次没开拍的电影" : "新电影", () => setDraft(loadDraft() || { ids: [], brief: "", title: "", scenes: [], roles: [] }), "new"));
  }

  // ── 平行人生：一个世界一张，正面写真、背面那个世界的TA写给她的信 ──
  async function worldWithLetter(c, w, name) {
    const k = K(), blob = typeof idbImgGet === "function" ? await idbImgGet(c.imgKey) : null; if (!blob) throw new Error("这张图找不到了");
    const u = URL.createObjectURL(blob), im = await k.loadImg(u); URL.revokeObjectURL(u); if (!im) return blob;
    const W = 1200, ph = Math.round(W * im.naturalHeight / im.naturalWidth), m = 60, fs = 44;
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d"); ctx.font = fs + "px " + k.HAND;
    const rows = k.wrap(ctx, flat(c.letter), W - m * 2), backH = Math.max(500, rows.length * fs * 1.5 + m * 3 + 60);
    cv.width = W; cv.height = ph + backH; ctx.drawImage(im, 0, 0, W, ph);
    ctx.fillStyle = "#fbf7f1"; ctx.fillRect(0, ph, W, backH);
    ctx.fillStyle = "#9a8592"; ctx.font = "30px 'PingFang SC',sans-serif"; ctx.fillText("「" + w.world + "」里的 " + name, m, ph + m + 20);
    ctx.fillStyle = "#3a3340"; ctx.font = fs + "px " + k.HAND; rows.forEach((r, i) => ctx.fillText(r, m, ph + m + 100 + i * fs * 1.5));
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
  }
  // 一张图（按 key 显示），点开不需要；只是给「一天」「见面」用
  const cardKeys = c => c ? [c.imgKey, c.meet && c.meet.imgKey].concat((c.day || []).map(x => x.imgKey)) : [];
  const lnk = (th, k, label, on, part, accent, dis) => h("button", { "data-wk": "worldbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: accent ? th.accent : th.sub, fontSize: k.FS(12), fontWeight: accent ? 600 : 400, opacity: dis ? .5 : 1 } }, label);
  // 一个世界那张卡下面的东西：档案、通信、那个世界的一天、跟另一个世界的TA见面（她 2026-11-27「平行人生丰富点好玩点」）
  function WorldMore({ w, idx, name, others, busy, onAct, th }) {
    const k = K(), c = w.card, [tab, setTab] = useState(""), [msg, setMsg] = useState(""), [pick, setPick] = useState(-1);
    const b = busy && busy.indexOf(":" + idx) > 0 ? busy.split(":")[0] : "", pf = c.profile || {};
    const tabs = [["file", "档案"], ["mail", "通信" + ((c.thread || []).length ? " " + c.thread.length : "")], ["day", "那个世界的一天"]].concat(others.length ? [["meet", "见另一个TA"]] : []);
    const row = (label, v) => v ? h("div", { style: { display: "flex", gap: 10, padding: "3px 0" } }, h("span", { style: { width: 64, flexShrink: 0, color: th.sub } }, label), h("span", null, TX(v))) : null;
    return h("div", { "data-wk": "worldmore", style: { marginTop: 4 } },
      h("div", { style: { display: "flex", gap: 16, flexWrap: "wrap", borderBottom: "1px solid " + th.line } }, tabs.map(([key, label]) => h("button", { key, "data-wk": "worldbtn", "data-part": "tab" + key, "data-on": tab === key ? "1" : "0", onClick: () => setTab(tab === key ? "" : key), style: { border: "none", background: "transparent", padding: "8px 0", marginBottom: -1, fontSize: k.FS(12), color: tab === key ? th.ink : th.sub, fontWeight: tab === key ? 600 : 400, borderBottom: "2px solid " + (tab === key ? th.accent : "transparent") } }, label))),
      tab === "file" ? h("div", { "data-wk": "worldfile", style: { padding: "12px 2px 4px", fontSize: k.FS(12.5), lineHeight: 1.7, color: th.ink } },
        row("名字", pf.name), row("年纪", pf.age), row("做什么", pf.job), row("身边的人", pf.people), row("小习惯", pf.habit), row("那儿的你", c.her),
        c.secret ? h("div", { "data-wk": "worldsecret", style: { marginTop: 10, fontFamily: k.HAND, fontSize: k.FS(15), color: th.accent } }, "TA 说不清从哪来、却一直记着：", TX(c.secret)) : null,
        !pf.name && !c.her ? h("div", { style: { color: th.sub } }, "这一张是之前去的，没有档案；点「重来这一张」会一起写上") : null) : null,
      tab === "mail" ? h("div", { "data-wk": "worldmail", style: { padding: "12px 2px 4px" } },
        (c.thread || []).map((x, j) => h("div", { key: j, style: { marginBottom: 12, fontFamily: x.from === "me" ? "inherit" : k.HAND, fontSize: k.FS(x.from === "me" ? 12.5 : 15.5), lineHeight: 1.7, whiteSpace: "pre-wrap", color: x.from === "me" ? th.sub : th.ink, textAlign: x.from === "me" ? "right" : "left" } }, TX(x.text))),
        h("textarea", { "data-wk": "worldreply", value: msg, onChange: e => setMsg(e.target.value), placeholder: "给「" + w.world + "」里的 " + name + " 回一封", rows: 3, style: { width: "100%", boxSizing: "border-box", border: "none", borderBottom: "1px solid " + th.line, background: "transparent", color: th.ink, fontSize: k.FS(13), padding: "6px 0", resize: "none", outline: "none", fontFamily: "inherit" } }),
        h("div", { style: { textAlign: "right" } }, lnk(th, k, b === "reply" ? "信在路上…" : "寄出去", async () => { const t = msg.trim(); if (!t) return; if (await onAct("reply", t)) setMsg(""); }, "sendreply", true, !!busy || !msg.trim()))) : null,
      tab === "day" ? h("div", { "data-wk": "worldday", style: { padding: "12px 0 4px" } },
        (c.day || []).length ? h("div", { style: { display: "flex", gap: 10, overflowX: "auto", paddingBottom: 6, scrollSnapType: "x mandatory" } }, c.day.map((x, j) => h("div", { key: j, style: { flex: "0 0 72%", scrollSnapAlign: "start" } },
          h(Img, { k: x.imgKey, style: { borderRadius: 10 } }),
          h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".15em", marginTop: 6 } }, x.time),
          h("div", { style: { fontFamily: k.HAND, fontSize: k.FS(14.5), color: th.ink, lineHeight: 1.5 } }, TX(x.caption))))) : h("div", { style: { fontSize: k.FS(12), color: th.sub, lineHeight: 1.7 } }, "拍「" + w.world + "」里的 " + name + " 从早到晚怎么过：几张照片，每张一调用画图"),
        h("div", null, lnk(th, k, b === "day" ? "在跟拍一整天…" : (c.day || []).length ? "重拍这一天" : "跟拍一天", () => onAct("day"), "day", true, !!busy))) : null,
      tab === "meet" ? h("div", { "data-wk": "worldmeet", style: { padding: "12px 2px 4px" } },
        c.meet ? h("div", { style: { marginBottom: 12 } },
          h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 6 } }, "跟「" + c.meet.with + "」里的 TA"),
          h(Img, { k: c.meet.imgKey, style: { borderRadius: 10 } }),
          (c.meet.talk || []).map((x, j) => h("div", { key: j, style: { fontSize: k.FS(12.5), lineHeight: 1.7, marginTop: 6 } }, h("span", { style: { color: th.accent } }, x.who + "　"), TX(x.line)))) : null,
        h("div", { style: { fontSize: k.FS(12), color: th.sub, marginBottom: 4 } }, "让这个 TA 去见："),
        h("div", { style: { display: "flex", gap: 14, flexWrap: "wrap" } }, others.map(o => h("button", { key: o.i, "data-wk": "worldbtn", "data-part": "meetwho", "data-on": pick === o.i ? "1" : "0", onClick: () => setPick(o.i), style: { border: "none", background: "transparent", padding: "4px 0", fontSize: k.FS(12.5), color: pick === o.i ? th.ink : th.sub, fontWeight: pick === o.i ? 600 : 400, textDecoration: pick === o.i ? "underline" : "none", textUnderlineOffset: 4 } }, (typeof transShow === "function" ? transShow(o.world) : o.world)))),
        h("div", { style: { textAlign: "right" } }, lnk(th, k, b === "meet" ? "两个TA撞上了…" : "让他们见面", () => onAct("meet", pick), "meet", true, !!busy || pick < 0))) : null);
  }
  function WorldCard({ w, n, name, onSave, onRedo, redoing, th }) {
    const k = K(), [back, setBack] = useState(false);
    return h("div", { "data-wk": "worldpost", style: { marginBottom: 8 } },
      h("div", { style: { margin: "0 2px 12px", color: th.ink, textAlign: "center" } },
        n ? h("div", { style: { fontSize: k.FS(10), color: th.accent, letterSpacing: ".4em", marginBottom: 4 } }, "第 " + n + " 个世界") : null,
        h("div", { style: { fontSize: k.FS(19), fontWeight: 600, letterSpacing: ".08em", fontFamily: "'Songti SC','Noto Serif SC',serif" } }, (typeof transShow === "function" ? transShow(w.world) : w.world)),
        w.who ? h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 6, lineHeight: 1.6, padding: "0 12px" } }, TX(w.who)) : null),
      h("div", { "data-wk": "worldflip", onClick: () => setBack(b => !b), style: { position: "relative", borderRadius: 14, overflow: "hidden", boxShadow: "0 16px 34px -18px rgba(80,30,60,.6)", cursor: "pointer", background: "#fbf7f1" } },
        h("div", { style: { visibility: back ? "hidden" : "visible" } }, h(Img, { k: w.card.imgKey, wk: "worldphoto" })),
        back ? h("div", { "data-wk": "worldletter", style: { position: "absolute", inset: 0, overflowY: "auto", padding: "22px 20px", fontFamily: k.HAND, fontSize: k.FS(17), lineHeight: 1.6, color: "#3a3340", whiteSpace: "pre-wrap", background: "#fbf7f1" } },
          TX(w.card.letter), h("div", { style: { textAlign: "right", marginTop: 12 } }, "—— 「" + w.world + "」里的 " + name)) : null),
      h("div", { style: { display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: k.FS(11), color: th.sub } },
        h("span", null, back ? "点一下看照片" : "点一下看TA写的信"),
        onRedo ? h("button", { "data-wk": "worldbtn", "data-part": "redoworld", disabled: !!redoing, onClick: onRedo, style: { border: "none", background: "transparent", color: th.sub, fontSize: k.FS(12), marginLeft: "auto", marginRight: 14 } }, redoing === true ? "在重来…" : "重来这一张") : null,
        h("button", { "data-wk": "worldbtn", "data-part": "saveworld", onClick: onSave, style: { border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12), fontWeight: 600 } }, "存到手机")));
  }
  function CameraWorlds(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camWorlds";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = K().useDraft("x_worldsDraft", v => String(v.brief || "").trim() || (v.worlds || []).length);
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, hero, empty, item, th } = k.makeUI({ page: "worldpage", card: "worldcard", btn: "worldbtn" }, "worlds");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p));
      const think = async () => {
        if (busy) return; if (!d.charId) { toast("先挑一个人"); return; }
        setBusy("plan");
        try { const ws = await props.onWorldsPlan(d.charId, d.brief, !!d.meIn); if (!ws.length) throw new Error("没想出来，再试一次"); set({ worlds: ws }); }
        catch (e) { toast("没想成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const go = () => {
        const ws = d.worlds.filter(w => String(w.world || "").trim()); if (!d.charId || !ws.length) { toast("至少一个世界"); return; }
        const t = { id: "pw_" + Date.now().toString(36), ts: Date.now(), charId: d.charId, meIn: !!d.meIn, brief: d.brief, worlds: ws.map(w => ({ world: w.world, who: w.who || "", card: null })) };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const setW = (i, p) => set({ worlds: d.worlds.map((w, j) => j === i ? Object.assign({}, w, p) : w) });
      return page("平行人生", () => setDraft(null), [
        card("who", "谁", "挑一个；点上你就是你也一起去，每个世界的写真里都有那个世界的你", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, withMe: true, ids: (d.charId ? [d.charId] : []).concat(d.meIn ? ["me"] : []), onToggle: id => id === "me" ? set({ meIn: !d.meIn }) : set({ charId: id }), wk: "worldone" })),
        card("brief", "想看哪种人生", "可以空着，让TA自己想", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在想…" : d.worlds.length ? "重新想几个" : "让TA想几个世界", think, "plan", busy),
            h(ClearDraft, { th, wk: "worldbtn", show: d.charId || d.worlds.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft({ charId: "", meIn: false, brief: "", worlds: [] }); } })))),
        card("worlds", "几个世界", d.worlds.length ? d.worlds.length + " 个，一个一张写真一封信" : "还没有", h("div", null,
          d.worlds.map((w, i) => h("div", { key: i, "data-wk": "worldrow", style: { padding: "2px 0", marginBottom: 18 } },
            h("div", { style: { display: "flex", gap: 6, alignItems: "center", marginBottom: 6 } },
              h("div", { style: { flex: 1 } }, inp(w.world, v => setW(i, { world: v }), "什么世界", "world", 1)),
              h("button", { "data-wk": "worldbtn", "data-part": "delworld", onClick: () => set({ worlds: d.worlds.filter((_, j) => j !== i) }), style: { border: "none", background: "transparent", color: th.sub, fontSize: k.FS(16), padding: "0 4px" } }, "×")),
            inp(w.who, v => setW(i, { who: v }), "那个世界的TA是什么人（可空）", "whoami", 2))),
          h("button", { "data-wk": "worldbtn", "data-part": "addworld", onClick: () => set({ worlds: d.worlds.concat([{ world: "", who: "" }]) }), style: { width: "100%", padding: "8px 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一个世界"), props.onPlanOne ? h("button", { "data-wk": "worldbtn", "data-part": "planone", disabled: !!busy, onClick: async () => { if (busy) return; setBusy("one"); try { const more = await props.onPlanOne("worlds", d); set({ worlds: (d.worlds || []).concat(Array.isArray(more) ? more : [more]) }); } catch (e) { toast("没想出来：" + String(e && e.message || e).slice(0, 60)); } finally { setBusy(""); } }, style: { width: "100%", padding: "9px 0", marginTop: 6, border: "1px dashed rgba(127,127,127,.35)", borderRadius: 10, background: "transparent", color: "inherit", opacity: busy ? .6 : .85, fontSize: k.FS(12.5) } }, busy === "one" ? "在想…" : "✦ 让TA想几个世界") : null))
      ], big("出发", go, "go", !d.charId || !d.worlds.some(w => String(w.world || "").trim())));
    }

    const pw = list.find(t => t.id === openId);
    if (pw) {
      const name = nameOf(pw.charId), next = pw.worlds.findIndex(w => !w.card), w0 = next >= 0 ? pw.worlds[next] : null;
      // 去第 idx 个世界；去过的就是重来一张（写真和信一起换），新的成了才换掉旧图
      const visitAt = async idx => {
        const wi = pw.worlds[idx]; if (busy || !wi) return; setBusy("go:" + idx);
        try { const r = await props.onWorldCard(pw.charId, wi, pw.worlds.filter((w, i) => w.card && i !== idx).map(w => w.world + "：" + String(w.card.letter || "").slice(0, 80)), !!pw.meIn);
          const key = await putImg("img_world_", r.blob);
          put(loadL(KEY).map(t => t.id === pw.id ? Object.assign({}, t, { worlds: t.worlds.map((w, i) => i === idx ? Object.assign({}, w, { card: { imgKey: key, photo: r.photo, shot: r.shot || "", letter: r.letter, profile: r.profile || null, her: r.her || "", secret: r.secret || "", ts: Date.now() } }) : w) }) : t));
          if (wi.card) delImgs(cardKeys(wi.card)); }
        catch (e) { toast("没去成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const visit = () => visitAt(next);
      const patchCard = (idx, fn) => put(loadL(KEY).map(t => t.id === pw.id ? Object.assign({}, t, { worlds: t.worlds.map((w, i) => i === idx && w.card ? Object.assign({}, w, { card: fn(w.card) }) : w) }) : t));
      const act = async (idx, kind, extra) => {
        if (busy || !props.onWorldMore) return false; setBusy(kind + ":" + idx);
        try {
          const r = await props.onWorldMore(kind, pw.charId, pw, idx, extra);
          if (kind === "reply") patchCard(idx, c => Object.assign({}, c, { thread: (c.thread || []).concat([{ from: "me", text: extra, ts: Date.now() }, { from: "ta", text: r.letter, ts: Date.now() }]) }));
          if (kind === "day") { const day = []; for (const x of r.shots) day.push({ time: x.time, caption: x.caption, photo: x.photo, imgKey: await putImg("img_world_", x.blob) });
            const old = (pw.worlds[idx].card.day || []).map(x => x.imgKey); patchCard(idx, c => Object.assign({}, c, { day })); delImgs(old); }
          if (kind === "meet") { const key = await putImg("img_world_", r.blob), old = pw.worlds[idx].card.meet && pw.worlds[idx].card.meet.imgKey;
            patchCard(idx, c => Object.assign({}, c, { meet: { with: pw.worlds[extra].world, talk: r.talk, imgKey: key } })); if (old) delImgs([old]); }
          return true;
        } catch (e) { toast("没成：" + String(e && e.message || e).slice(0, 80)); return false; } finally { setBusy(""); }
      };
      const finale = async () => {
        if (busy || !props.onWorldMore) return; setBusy("finale");
        try { const r = await props.onWorldMore("finale", pw.charId, pw, -1); put(loadL(KEY).map(t => t.id === pw.id ? Object.assign({}, t, { finale: { letter: r.letter, ts: Date.now() } }) : t)); }
        catch (e) { toast("没写成：" + String(e && e.message || e).slice(0, 80)); } finally { setBusy(""); }
      };
      const del = () => confirmDo("删掉这一组平行人生？", "写真和信都会删掉（已经存到手机的不受影响）", async () => { await delImgs([].concat.apply([], pw.worlds.map(w => cardKeys(w.card)))); put(loadL(KEY).filter(t => t.id !== pw.id)); setOpenId(null); });
      return page(name + "的平行人生", () => setOpenId(null), [
        pw.worlds.filter(w => w.card).map((w, i) => { const wi = pw.worlds.indexOf(w); return h("div", { key: i, style: { marginBottom: 44 } }, h(WorldCard, { w, n: wi + 1, name, th, onRedo: () => visitAt(pw.worlds.indexOf(w)), redoing: busy === "go:" + pw.worlds.indexOf(w) ? true : !!busy, onSave: async () => { try { await saveBlob(await worldWithLetter(w.card, w, name), name + "-" + w.world); } catch (e) { toast(String(e && e.message || e)); } } }),
          props.onWorldMore ? h(WorldMore, { w, idx: wi, name, th, busy, onAct: (kind, extra) => act(wi, kind, extra), others: pw.worlds.map((x, j) => ({ i: j, world: x.world, card: x.card })).filter(x => x.card && x.i !== wi) }) : null); }),
        // 都去过以后：回到现在，现在的TA读完这些信写一封
        pw.finale ? h("div", { key: "fin", "data-wk": "worldfinale", style: { margin: "10px 0 22px", padding: "26px 22px", background: "#fbf7f1", borderRadius: 4, boxShadow: "0 16px 34px -20px rgba(80,30,60,.55)", fontFamily: k.HAND, fontSize: k.FS(17), lineHeight: 1.65, color: "#3a3340", whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#9a8592", letterSpacing: ".2em", marginBottom: 12 } }, "回到现在"),
          TX(pw.finale.letter), h("div", { style: { textAlign: "right", marginTop: 14 } }, "—— " + name),
          h("div", { style: { textAlign: "right", fontFamily: "system-ui", marginTop: 8 } }, lnk(th, k, busy === "finale" ? "在重写…" : "让TA重写", finale, "refinale", false, !!busy))) : null,
        // 没去过的原来用分隔线那个色，几乎看不见（她 2026-11-29 截图「字看不清」）：一律用次要字色，去过的打勾，下一个主色加粗
        h("div", { key: "left", "data-wk": "worldroute", style: { textAlign: "center", fontSize: k.FS(13), lineHeight: 2, padding: "0 8px" } }, pw.worlds.map((w, i) => h("span", { key: i, "data-state": w.card ? "done" : i === next ? "next" : "todo", style: { color: i === next ? th.accent : th.sub, fontWeight: i === next ? 600 : 400 } }, (i ? "  ·  " : "") + (w.card ? "✓ " : "") + w.world))),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 26 } }, h("button", { "data-wk": "worldbtn", "data-part": "delpw", onClick: del, style: { border: "none", background: "transparent", color: th.sub, fontSize: k.FS(12.5) } }, "删掉这一组"))
      ], w0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "go:" + next ? "TA在那个世界里写信、拍照…要等半分钟左右" : "下一个世界：" + w0.world),
        big(busy === "go:" + next ? "在路上…" : "去这个世界", visit, "visit", !!busy))
        : !pw.finale && props.onWorldMore ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "finale" ? "现在的 " + name + " 在读那些信…" : "几个世界都去过了：让现在的 " + name + " 读完这些信，写一封给你"),
            big(busy === "finale" ? "在写…" : "回到现在", finale, "finale", !!busy))
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这几个世界都去过了"));
    }

    return page("平行人生", props.onBack, [
      hero("换一个世界", "同一个TA，换一个世界、一种人生：一个世界一张写真，背面是那个世界的TA写给你的信。", "想世界、每去一个世界各一次"),
      list.length ? list.map(t => { const n = t.worlds.filter(w => w.card).length, c0 = (t.worlds.find(w => w.card) || {}).card;
        return item(t.id, "worlditem", () => setOpenId(t.id), h("div", { style: { width: 60, height: 80, borderRadius: 10, overflow: "hidden", flexShrink: 0, background: th.grad } }, c0 ? h(Img, { k: c0.imgKey, style: { height: "100%", objectFit: "cover" } }) : null),
          nameOf(t.charId), t.worlds.map(w => w.world).join(" · "), "去过 " + n + " / " + t.worlds.length); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着想上次没出发的那一组" : "新的一组", () => setDraft(loadDraft() || { charId: "", brief: "", worlds: [] }), "new"));
  }
  // ── 漂流相机／巡演／真人秀（她 2026-11-30「做吧宝宝 漂流相机和巡演 还有真人秀」）──
  //   跟电影、平行人生同一套壳：makeUI 那套白卡、useDraft 留草稿、图存 img_ 前缀、字一律过 TX；写字出图在 app.js（driftShot/tourStop/showEp…）
  const busyErr = (toast, what) => e => toast(what + "：" + String(e && e.message || e).slice(0, 80));
  const saveKey = async (key, name, toast) => { try { const b = typeof idbImgGet === "function" ? await idbImgGet(key) : null; await saveBlob(b, name); } catch (e) { toast("没存下来：" + String(e && e.message || e).slice(0, 60)); } };
  const quote = (th, k, text, who, wk) => h("div", { "data-wk": wk, style: { margin: "10px 0 0", padding: "12px 14px", background: th.soft, borderRadius: 10, fontSize: k.FS(13.5), lineHeight: 1.7, color: th.ink, whiteSpace: "pre-wrap" } },
    who ? h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 4 } }, who) : null, TX(text));

  // 路线图翻页（她 2026-12-01「巡演真人秀之类的比较长的能不能做个线路图可以翻页这样不用每次下滑」）：巡演、真人秀共用
  //   顶上一条可以横着滑的路线（一站／一期一颗），点哪颗看哪一页；底下上一页／下一页。没演到的那几颗灰着、点不动
  //   items：[{ key, label, done }]，key 是这一页的编号（站的序号，或者 "fin"）
  const routeBar = (th, k, items, cur, onPick, hk) => h("div", { key: "route", "data-wk": hk.wk, style: { position: "sticky", top: -4, zIndex: 3, margin: "-4px -16px 18px", padding: "10px 16px 12px", overflowX: "auto", whiteSpace: "nowrap", WebkitOverflowScrolling: "touch",
      background: th.dark ? "rgba(22,9,12,.92)" : "rgba(255,250,252,.92)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", borderBottom: "1px solid " + th.line } },
    items.map((x, j) => { const on = x.key === cur;
      return h(React.Fragment, { key: x.key },
        j ? h("span", { style: { display: "inline-block", width: 14, height: 2, margin: "0 2px", verticalAlign: "middle", background: x.done ? th.accent : th.line, opacity: x.done ? .7 : 1 } }) : null,
        h("button", { "data-wk": hk.dot_wk, "data-on": on ? "1" : "0", "data-done": x.done ? "1" : "0", disabled: !x.done, onClick: () => onPick(x.key),
          style: { display: "inline-flex", alignItems: "center", gap: 5, verticalAlign: "middle", padding: "5px 11px", borderRadius: 999, border: "1px solid " + (on ? "transparent" : x.done ? th.accent : th.line),
            background: on ? th.grad : "transparent", color: on ? "#fff" : x.done ? th.ink : th.sub, opacity: x.done ? 1 : .55, fontSize: k.FS(12), fontWeight: on ? 700 : 500 } }, x.label)); }));
  const pageNav = (th, k, keys, cur, onPick, hk) => { const i = keys.indexOf(cur); if (keys.length < 2 || i < 0) return null;
    return h("div", { key: "pagenav", "data-wk": hk.wk, style: { display: "flex", justifyContent: "space-between", margin: "4px 0 22px" } },
      lnk(th, k, i > 0 ? "← 上一页" : "", () => i > 0 && onPick(keys[i - 1]), "prevpage", true, i <= 0),
      h("span", { style: { fontSize: k.FS(11.5), color: th.sub, alignSelf: "center" } }, (i + 1) + " / " + keys.length),
      lnk(th, k, i < keys.length - 1 ? "下一页 →" : "", () => i < keys.length - 1 && onPick(keys[i + 1]), "nextpage", true, i >= keys.length - 1)); };
  // 早先几个人写在一整段里的（「某某：」开头一段一段），照名字拆回一人一段，各自过翻译；拆不出来就整段算一个人
  const splitByWho = (text, names, fallback) => {
    const t = String(text || ""), ns = (names || []).filter(Boolean).map(n => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!ns.length) return [{ who: fallback, text: t }];
    const re = new RegExp("(?:^|\\n)\\s*(" + ns.join("|") + ")\\s*[：:]\\s*", "g"), out = []; let m, last = null, idx = 0;
    while ((m = re.exec(t))) { if (last) out.push({ who: last, text: t.slice(idx, m.index).trim() }); else if (t.slice(0, m.index).trim()) out.push({ who: fallback, text: t.slice(0, m.index).trim() }); last = m[1]; idx = re.lastIndex; }
    if (last) out.push({ who: last, text: t.slice(idx).trim() });
    return out.filter(x => x.text).length ? out.filter(x => x.text) : [{ who: fallback, text: t }];
  };
  // 写好一张、一站：滚到刚写好的那一格，不跳回最上面（她 2026-12-04「杂志代言每次刷完一轮文字都会跳回最上面」）
  const scrollToItem = (wk, i) => setTimeout(() => { try { const el = document.querySelector('[data-wk="' + wk + '"][data-i="' + i + '"]'); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {} }, 60);
  const scrollTopOf = wk => { try { const el = document.querySelector('[data-wk="' + wk + '"] .overflow-y-auto'); if (el) el.scrollTop = 0; } catch (e) {} };

  // 漂流相机：一台一次性相机按挑人的顺序传，每人轮流拍；没冲洗之前只看得到背面那句，冲洗了整卷一起亮出来
  function CameraDrift(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camDrift";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_driftDraft", v => Array.isArray(v.ids) && (v.ids.length > 1 || String(v.brief || "").trim()));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, pill, big, page, inp, hero, empty, item, th } = k.makeUI({ page: "driftpage", card: "driftcard", btn: "driftbtn" }, "drift");
    const nameOf = id => id === "me" ? (props.meName || "我") : ((chars.find(c => c.id === id) || {}).name || "TA");
    // 轮到她：从手机挑一张、写背面那句（她 2026-11-30「可以」→ 她也在传相机的人里）
    const [myFile, setMyFile] = useState(null), [myCap, setMyCap] = useState(""), fileRef = React.useRef(null);
    const myUrl = React.useMemo(() => myFile ? URL.createObjectURL(myFile) : "", [myFile]);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p));
      const tog = id => set({ ids: d.ids.indexOf(id) >= 0 ? d.ids.filter(x => x !== id) : d.ids.concat([id]) });
      const total = Math.min(12, d.ids.length * (d.per || 2));
      const go = () => {
        if (d.ids.length < 2 || !d.ids.some(i => i !== "me")) { toast("至少两个人、里面至少一个角色，相机才传得起来"); return; }
        const t = { id: "dr_" + Date.now().toString(36), ts: Date.now(), ids: d.ids, brief: String(d.brief || "").trim(), wearLock: k.lockOf(d, d.ids), total, frames: [], developed: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      return page("漂流相机", () => setDraft(null), [
        card("who", "传给谁", d.ids.length ? "按点的先后传：" + d.ids.map(nameOf).join(" → ") : "至少两个人，点的先后就是传的顺序", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids: d.ids, onToggle: tog, withMe: true, wk: "driftone" })),
        card("per", "每人拍几张", "一卷最多 12 张，现在这一卷 " + total + " 张；拍到一半也能提前冲洗", h("div", { style: { display: "flex", gap: 8 } }, [1, 2, 3].map(n => pill(n + " 张", (d.per || 2) === n, () => set({ per: n }), "per" + n)))),
        card("brief", "这一卷的主题", "可以空着，让他们随便拍", h("div", null, inp(d.brief, v => set({ brief: v }), "比如：拍对方最丑的一面／这个周末", "brief", 2),
          h(ClearDraft, { th, wk: "driftbtn", show: d.ids.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft({ ids: [], per: 2, brief: "" }); } }))),
        // 整趟一身（她 2026-12-03）
        d.ids.length ? card("wear", "这一卷穿什么", "整卷一身；空着就照各人当时的样子配", h(k.WearLock, { ids: d.ids, nameOf, value: d.wearLock, onChange: v => set({ wearLock: v }), closetOf: props.closetOf, leadId: d.ids.find(i => i !== "me"), ink: th.ink, sub: th.sub, line: th.line })) : null
      ], big("开始传", go, "go", d.ids.length < 2));
    }

    const roll = list.find(t => t.id === openId);
    if (roll) {
      const n = roll.frames.length, full = n >= roll.total, holderId = roll.ids[n % roll.ids.length], holder = nameOf(holderId), myTurn = holderId === "me" && !full;
      const patch = fn => put(loadL(KEY).map(t => t.id === roll.id ? fn(t) : t));
      const shoot = async () => {
        if (busy || full) return; setBusy("shoot");
        // 先存字、再拍图（她 2026-12-01）：写好这张先落下，图拍成了再补上；图那步断了，冲洗后那张底下有「补拍」
        let step = "写";
        try { const r = await props.onDriftShot(roll, n);
          patch(t => Object.assign({}, t, { frames: t.frames.concat([{ imgKey: "", by: r.by, byName: r.byName, photo: r.photo, shot: r.shot, caption: r.caption, story: r.story || "", inFrame: r.inFrame, wear: r.wear || [], ts: Date.now() }]) }));
          step = "图"; const now = loadL(KEY).find(t => t.id === roll.id); if (!now || !props.onDriftReshoot) return;
          const p = await props.onDriftReshoot(now, n), key = await putImg("img_drift_", p.blob);
          patch(t => Object.assign({}, t, { frames: t.frames.map((f, j) => j === n ? Object.assign({}, f, { imgKey: key, inFrame: p.inFrame }) : f) })); }
        catch (e) { busyErr(toast, step === "写" ? "没拍成" : "图没拍成，这张写的已经存好了，冲洗以后点那张底下的「补拍」")(e); } finally { setBusy(""); }
      };
      const mine = async () => {
        if (busy || !myFile) return; setBusy("shoot");
        try { const key = await putImg("img_drift_", myFile), cap = myCap.trim();
          patch(t => Object.assign({}, t, { frames: t.frames.concat([{ imgKey: key, by: "me", byName: nameOf("me"), photo: cap ? "她自己拍的一张，背面写着「" + cap + "」" : "她自己拍的一张", shot: "", caption: cap, inFrame: [], ts: Date.now() }]) }));
          setMyFile(null); setMyCap(""); }
        catch (e) { busyErr(toast, "没放进去")(e); } finally { setBusy(""); }
      };
      // 这张重拍（她 2026-12-01）：画面和背面那句不变，只重新出图；新的成了才删旧图
      const reshoot = async i => {
        if (busy) return; const old = roll.frames[i]; if (!old) return; setBusy("re:" + i);
        try { const r = await props.onDriftReshoot(roll, i), key = await putImg("img_drift_", r.blob);
          patch(t => Object.assign({}, t, { frames: t.frames.map((f, j) => j === i ? Object.assign({}, f, { imgKey: key, inFrame: r.inFrame }) : f) })); if (old.imgKey) delImgs([old.imgKey]); }
        catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); }
      };
      const develop = async () => {
        if (busy) return; setBusy("dev");
        // 提前冲洗（她 2026-12-01「能不能搞可以提前结束」）：没拍满也能冲，这一卷就到已经拍的那几张为止
        try { const r = await props.onDriftDevelop(Object.assign({}, roll, { total: roll.frames.length })); patch(t => Object.assign({}, t, { total: t.frames.length, developed: { title: r.title, notes: r.notes, best: r.best || null, worst: r.worst || null, ts: Date.now() } })); }
        catch (e) { busyErr(toast, "没冲成")(e); } finally { setBusy(""); }
      };
      const del = () => confirmDo("删掉这一卷？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(roll.frames.map(f => f.imgKey)); put(loadL(KEY).filter(t => t.id !== roll.id)); setOpenId(null); });
      const dev = roll.developed;
      return page(dev && dev.title ? TX(dev.title) : "漂流相机", () => setOpenId(null), [
        // 一张一张是冲洗店洗出来的相纸：白边、左右轻轻歪着，背面那句手写在相纸下沿；没冲洗时是一截底片
        roll.frames.map((f, i) => h("div", { key: i, "data-wk": "driftframe", style: { margin: "4px 0 30px", display: "flex", flexDirection: "column", alignItems: i % 2 ? "flex-end" : "flex-start" } },
          h("div", { style: { fontSize: k.FS(11), color: th.sub, margin: "0 6px 6px", letterSpacing: ".12em" } }, "第 " + (i + 1) + " 张 · " + f.byName + " 拍的"),
          dev ? h("div", { style: { position: "relative", width: "84%", padding: "10px 10px 0", background: "#fffdf8", transform: "rotate(" + (i % 2 ? 1.6 : -1.6) + "deg)", boxShadow: "0 16px 30px -18px " + th.shadow + ", 0 2px 6px rgba(70,45,20,.12)" } },
              h(Img, { k: f.imgKey, wk: "driftimg" }),
              h("div", { "data-wk": "driftcaption", style: { fontFamily: k.HAND, fontSize: k.FS(15.5), lineHeight: 1.5, color: "#3b2f25", padding: "10px 4px 14px", minHeight: 22 } }, f.caption ? TX(f.caption) : ""),
              dev.best && dev.best.no === i + 1 ? h("div", { "data-wk": "driftbest", style: { position: "absolute", top: -12, right: -10, padding: "6px 10px", background: th.accent, color: "#fff", fontSize: k.FS(13), fontWeight: 800, borderRadius: 4, transform: "rotate(8deg)", boxShadow: "0 6px 12px -6px rgba(0,0,0,.4)" } }, "最佳") : null,
              dev.worst && dev.worst.no === i + 1 ? h("div", { "data-wk": "driftworst", style: { position: "absolute", top: -12, right: -10, padding: "6px 10px", background: "#5b4a3c", color: "#fff", fontSize: k.FS(13), fontWeight: 800, borderRadius: 4, transform: "rotate(-7deg)", boxShadow: "0 6px 12px -6px rgba(0,0,0,.4)" } }, "最丑") : null)
            : h("div", { "data-wk": "driftunseen", style: { width: "84%", padding: "14px 0", background: "#2a1d16", borderRadius: 4, boxShadow: "0 12px 24px -16px rgba(0,0,0,.6)" } },
              h("div", { style: { height: 8, margin: "0 8px 10px", background: "repeating-linear-gradient(90deg,#efe6d6 0 6px,transparent 6px 16px)", opacity: .55 } }),
              h("div", { style: { margin: "0 18px", aspectRatio: "3 / 2", background: "linear-gradient(135deg,#5a3a22,#8a5a32 60%,#3b2616)", display: "flex", alignItems: "center", justifyContent: "center", color: "#f2c9a0", fontSize: k.FS(12.5), letterSpacing: ".3em", filter: "saturate(.8)" } }, "还没冲洗"),
              h("div", { style: { height: 8, margin: "10px 8px 0", background: "repeating-linear-gradient(90deg,#efe6d6 0 6px,transparent 6px 16px)", opacity: .55 } }),
              f.caption ? h("div", { "data-wk": "driftcaption", style: { fontFamily: k.HAND, fontSize: k.FS(15), color: "#f2dcc0", padding: "12px 18px 0", lineHeight: 1.5 } }, "背面：" + flat(f.caption)) : null),
          dev ? h("div", { style: { margin: "10px 6px 0", display: "flex", gap: 16 } },
            f.by !== "me" && props.onDriftReshoot ? lnk(th, k, busy === "re:" + i ? "在拍…" : f.imgKey ? "这张重拍" : "补拍这张", () => K().fixThen(reshoot, !!f.imgKey)(i), "reshoot", false, !!busy) : null,
            lnk(th, k, "存到手机", () => saveKey(f.imgKey, "漂流相机-" + (i + 1), toast), "savedrift", true)) : null,
          f.story ? h("div", { style: { width: "84%" } }, h(StoryFold, { th, k, text: f.story, label: "这张是怎么拍下来的", wk: "driftstory" })) : null)),
        // 冲洗以后：一张一张便利贴贴在墙上
        dev ? h("div", { key: "notes", "data-wk": "driftnotes", style: { margin: "8px 0 24px" } },
          h("div", { style: { textAlign: "center", fontSize: k.FS(12), color: th.sub, letterSpacing: ".3em", marginBottom: 14 } }, "— 冲洗出来以后 —"),
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 } },
            [dev.best ? { wk: "driftbestwhy", head: "最佳 · 第 " + dev.best.no + " 张", text: dev.best.why, bg: "#ffe7c2" } : null,
             dev.worst ? { wk: "driftworstwhy", head: "最丑 · 第 " + dev.worst.no + " 张" + (dev.worst.who ? " · " + dev.worst.who : ""), text: dev.worst.text, bg: "#e9ddd0" } : null]
              .concat(dev.notes.map(x => ({ wk: "driftnote", head: x.who, text: x.text, bg: "#fff6d8" }))).filter(Boolean).map((x, j) =>
              h("div", { key: j, "data-wk": x.wk, style: { padding: "12px 12px 14px", background: x.bg, color: "#3b2f25", transform: "rotate(" + [-1.5, 1.2, 0.8, -1][j % 4] + "deg)", boxShadow: "0 10px 18px -14px rgba(70,45,20,.6)" } },
                h("div", { style: { fontSize: k.FS(10.5), color: "#8c7a66", marginBottom: 4 } }, TX(x.head)),
                h("div", { style: { fontFamily: k.HAND, fontSize: k.FS(15), lineHeight: 1.5, whiteSpace: "pre-wrap" } }, TX(x.text)))))) : null,
        // 轮到她：一张空着的相纸，挑好的照片放进去、背面那句直接写在相纸下沿
        myTurn ? h("div", { key: "mine", "data-wk": "driftmine", style: { margin: "4px 0 26px", display: "flex", flexDirection: "column", alignItems: n % 2 ? "flex-end" : "flex-start" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, fontWeight: 600, margin: "0 6px 6px", letterSpacing: ".12em" } }, "第 " + (n + 1) + " 张 · 轮到你拍了"),
          h("input", { ref: fileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) setMyFile(f); } }),
          h("div", { style: { width: "84%", padding: "10px 10px 4px", background: "#fffdf8", transform: "rotate(" + (n % 2 ? 1.6 : -1.6) + "deg)", boxShadow: "0 16px 30px -18px " + th.shadow + ", 0 2px 6px rgba(70,45,20,.12)" } },
            h("button", { "data-wk": "driftbtn", "data-part": "pickmine", onClick: () => fileRef.current && fileRef.current.click(), style: { display: "block", width: "100%", aspectRatio: "2 / 3", padding: 0, border: myUrl ? "none" : "2px dashed " + th.accent, background: myUrl ? "#000" : th.soft, color: th.accent, fontSize: k.FS(13), overflow: "hidden" } },
              myUrl ? h("img", { src: myUrl, style: { display: "block", width: "100%", height: "100%", objectFit: "cover" } }) : "＋ 从手机挑一张"),
            h("textarea", { "data-wk": "driftcaption", value: myCap, rows: 2, placeholder: "背面写一句（后面的人看得到）", onChange: e => setMyCap(e.target.value),
              style: { width: "100%", boxSizing: "border-box", border: "none", outline: "none", resize: "none", background: "transparent", fontFamily: k.HAND, fontSize: k.FS(15.5), lineHeight: 1.5, color: "#3b2f25", padding: "10px 4px 8px" } })),
          myUrl ? h("div", { style: { margin: "10px 6px 0" } }, lnk(th, k, "换一张", () => fileRef.current && fileRef.current.click(), "repickmine")) : null) : null,
        roll.frames.length || myTurn ? null : empty("相机在 " + holder + " 手里，点下面让TA拍第一张"),
        !full && !dev && n >= 2 ? h("div", { key: "early", style: { textAlign: "center", marginTop: 10 } }, lnk(th, k, busy === "dev" ? "在冲洗…" : "不拍了，现在就冲洗（" + n + " 张）", develop, "earlydev", true, !!busy)) : null,
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, lnk(th, k, "删掉这一卷", del, "deldrift"))
      ], myTurn ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, "第 " + (n + 1) + " / " + roll.total + " 张，相机在你手里"),
          big(busy === "shoot" ? "在放…" : "拍好了，传下去", mine, "passmine", !!busy || !myFile))
        : !full ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "shoot" ? holder + " 在拍…要等半分钟左右" : "第 " + (n + 1) + " / " + roll.total + " 张，相机在 " + holder + " 手里"),
          big(busy === "shoot" ? "在拍…" : "让 " + holder + " 拍", shoot, "shoot", !!busy))
        : !dev ? big(busy === "dev" ? "在冲洗…" : "拍完了，冲洗", develop, "develop", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一卷冲洗好了"));
    }

    return page("漂流相机", props.onBack, [
      hero("一台相机传着拍", "一台一次性相机在几个人手里传，每人轮到一张，后拿到的看得到前面的人贴了什么话；拍完一整卷一起冲洗，照片这时候才看得到。", "每拍一张一次，冲洗一次"),
      list.length ? list.map(t => { const f0 = t.developed && t.frames[0];
        return item(t.id, "driftitem", () => setOpenId(t.id), h("div", { style: { width: 60, height: 80, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: th.grad } }, f0 ? h(Img, { k: f0.imgKey, style: { height: "100%", objectFit: "cover" } }) : null),
          t.developed && t.developed.title ? TX(t.developed.title) : t.ids.map(nameOf).join(" → "), t.brief || "随便拍", t.developed ? "冲洗好了" : t.frames.length + " / " + t.total); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着上次没开始的那一卷" : "新的一卷", () => setDraft(loadDraft() || { ids: [], per: 2, brief: "" }), "new"));
  }

  // 巡演：TA 是台上那个人；一站一张台上一张后台，后台那几句只写给她；她每站可以递一句应援，下一站TA接得到；最后一场谢幕点她的名
  function CameraTour(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camTour";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_tourDraft", v => String(v.brief || "").trim() || (v.stops || []).length);
    const idsOf = t => Array.isArray(t.ids) && t.ids.length ? t.ids : t.charId ? [t.charId] : [];   // 早先的巡演只有 charId
    const [busy, setBusy] = K().useBusy(KEY);
    const [cheer, setCheer] = useState("");
    const [view, setView] = useState(null);   // 路线图上正在看的那一页
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, pill, big, small, page, inp, hero, empty, item, th } = k.makeUI({ page: "tourpage", card: "tourcard", btn: "tourbtn" }, "tour");
    const nameOf = id => id === "me" ? (props.meName || "我") : ((chars.find(c => c.id === id) || {}).name || "TA");

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = idsOf(d);
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]), charId: "" });
      const plan = async () => {
        if (busy) return; if (!ids.some(x => x !== "me")) { toast("先挑谁上台"); return; } setBusy("plan");
        try { const p = await props.onTourPlan(ids.filter(x => x !== "me"), d.brief, ids.indexOf("me") >= 0); if (!p.stops.length) throw new Error("没排出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const setStop = (i, p) => set({ stops: d.stops.map((s, j) => j === i ? Object.assign({}, s, p) : s) });
      const go = () => {
        const stops = d.stops.filter(s => String(s.city || "").trim()); if (!ids.some(x => x !== "me") || !stops.length) { toast("至少一个人、一站"); return; }
        const t = { id: "tr_" + Date.now().toString(36), ts: Date.now(), ids: ids.filter(x => x !== "me"), meIn: ids.indexOf("me") >= 0, meGo: !!d.meGo || ids.indexOf("me") >= 0, brief: d.brief, title: String(d.title || "").trim() || nameOf(ids.filter(x => x !== "me")[0]) + "巡演", kind: d.kind || "", stops: stops.map(s => ({ city: s.city, venue: s.venue || "", done: null, cheer: "" })), costumes: (d.costumes || []).filter(x => String(x.look || "").trim()), finale: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      return page("巡演", () => setDraft(null), [
        card("who", "谁上台", "一个人，或者挑几个组成组合；点上你就是你也上台", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "tourone" })),
        // 你去吗：两张并排的选项卡，选中的那张亮起来
        ids.indexOf("me") >= 0 ? null : card("mego", "你去吗", null, h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 } },
          [[true, "跟着巡演走", "每站都在后台，后台照里可以有你", "mego"], [false, "在家看", "TA 在后台写字给你", "mestay"]].map(([v, t1, t2, part]) => { const on = !!d.meGo === v;
            return h("button", { key: part, "data-wk": "tourbtn", "data-part": part, "data-on": on ? "1" : "0", onClick: () => set({ meGo: v }),
              style: { padding: "12px 12px 11px", borderRadius: 14, textAlign: "left", border: "1px solid " + (on ? th.accent : th.line), background: on ? "rgba(201,146,90,.16)" : "rgba(255,255,255,.03)", color: th.ink } },
              h("div", { style: { fontSize: k.FS(14), fontWeight: 700, color: on ? "#fff" : th.ink } }, t1),
              h("div", { style: { fontSize: k.FS(11), color: th.sub, marginTop: 4, lineHeight: 1.5 } }, t2)); }))),
        card("brief", "演什么", "演唱会、签售、话剧……也可以空着让TA自己想", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在排…" : d.stops.length ? "重新排一版" : "让TA排巡演", plan, "plan", busy),
            h(ClearDraft, { th, wk: "tourbtn", show: ids.length || d.stops.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft({ ids: [], charId: "", meGo: false, brief: "", title: "", kind: "", stops: [] }); } })))),
        // 排好的巡演像海报背面那张「巡演日程」：大标题、一站一行（序号、城市大字、场馆小字），最后一行是谢幕（她 2026-12-01「页面能不能弄好看点 先从巡演开始」）
        d.stops.length ? h("div", { key: "sched", "data-wk": "tourcard", "data-part": "stops", style: { margin: "18px 0 6px", padding: "20px 16px 14px", borderRadius: 18, background: "rgba(255,255,255,.035)", border: "1px solid " + th.line } },
          h("div", { style: { textAlign: "center", fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".4em" } }, (d.kind ? flat(d.kind) : "巡演") + " · 巡演日程"),
          h("input", { "data-wk": "tourtitle", value: d.title || "", placeholder: "巡演名", onChange: e => set({ title: e.target.value }),
            style: { display: "block", width: "100%", boxSizing: "border-box", margin: "6px 0 2px", padding: "4px 0", border: "none", outline: "none", background: "transparent", textAlign: "center", color: "#fff", fontSize: k.FS(24), fontWeight: 800, letterSpacing: ".06em", fontFamily: k.SERIF || "inherit" } }),
          h("div", { style: { textAlign: "center", fontSize: k.FS(11.5), color: th.sub, marginBottom: 14 } }, ids.map(nameOf).join(" · ") + (d.meGo && ids.indexOf("me") < 0 ? "　你跟着走" : "")),
          d.stops.map((s, i) => h("div", { key: i, "data-wk": "tourrow", style: { display: "flex", alignItems: "center", gap: 10, padding: "9px 0", borderTop: "1px dashed " + th.line } },
            h("div", { style: { width: 30, flexShrink: 0, textAlign: "center", fontSize: k.FS(18), fontWeight: 800, color: th.accent, fontVariantNumeric: "tabular-nums" } }, String(i + 1).padStart(2, "0")),
            h("div", { style: { flex: 1, minWidth: 0 } },
              h("input", { "data-part": "city", value: s.city || "", placeholder: "城市", onChange: e => setStop(i, { city: e.target.value }), style: { display: "block", width: "100%", border: "none", outline: "none", background: "transparent", color: th.ink, fontSize: k.FS(16.5), fontWeight: 700, padding: 0 } }),
              h("input", { "data-part": "venue", value: s.venue || "", placeholder: "场馆", onChange: e => setStop(i, { venue: e.target.value }), style: { display: "block", width: "100%", border: "none", outline: "none", background: "transparent", color: th.sub, fontSize: k.FS(12), padding: "2px 0 0" } })),
            h("button", { "data-wk": "tourbtn", "data-part": "delstop", "aria-label": "删掉这一站", onClick: () => set({ stops: d.stops.filter((_, q) => q !== i) }), style: { flexShrink: 0, width: 28, height: 28, borderRadius: 14, border: "1px solid " + th.line, background: "transparent", color: th.sub, fontSize: k.FS(14), lineHeight: 1 } }, "×"))),
          h("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "10px 0 4px", borderTop: "1px dashed " + th.line } },
            h("div", { style: { width: 30, flexShrink: 0, textAlign: "center", fontSize: k.FS(15), color: th.accent } }, "★"),
            h("div", { style: { flex: 1, fontSize: k.FS(14), fontWeight: 700, color: th.accent, letterSpacing: ".2em" } }, "谢幕"),
            h("button", { "data-wk": "tourbtn", "data-part": "addstop", onClick: () => set({ stops: d.stops.concat([{ city: "", venue: "" }]) }), style: { flexShrink: 0, padding: "5px 12px", borderRadius: 999, border: "1px solid " + th.accent, background: "transparent", color: th.accent, fontSize: k.FS(12), fontWeight: 600 } }, "＋ 加一站"), props.onPlanOne ? h("button", { "data-wk": "tourbtn", "data-part": "planone", disabled: !!busy, onClick: async () => { if (busy) return; setBusy("one"); try { const more = await props.onPlanOne("tour", d); set({ stops: (d.stops || []).concat(Array.isArray(more) ? more : [more]) }); } catch (e) { toast("没想出来：" + String(e && e.message || e).slice(0, 60)); } finally { setBusy(""); } }, style: { flexShrink: 0, padding: "0 10px", minHeight: 36, border: "1px dashed rgba(127,127,127,.35)", borderRadius: 10, background: "transparent", color: "inherit", opacity: busy ? .6 : .85, fontSize: k.FS(12) } }, busy === "one" ? "在想…" : "✦ 让TA想几站") : null)) : null,
        // 台上造型（她 2026-12-01）：排巡演时一人定一套，整轮台上都穿这套；能改。一人一张小卡
        d.stops.length ? card("costumes", "台上造型", "整轮台上都穿这套，后台是演完换了一半的样子", h("div", { style: { display: "flex", flexDirection: "column", gap: 10, marginTop: 4 } },
          ids.map(id => { const nm = nameOf(id), cs = d.costumes || [], q = cs.findIndex(x => x.who && (x.who.indexOf(nm) >= 0 || nm.indexOf(x.who) >= 0)), look = q >= 0 ? cs[q].look : "";
            return h("div", { key: id, "data-wk": "tourcostume", style: { padding: "12px 14px 6px", borderRadius: 14, background: "rgba(255,255,255,.04)", border: "1px solid " + th.line } },
              h("div", { style: { display: "flex", alignItems: "center", gap: 8 } },
                typeof Avatar === "function" ? h("div", { style: { borderRadius: "50%", padding: 2, background: th.grad, flexShrink: 0 } }, h(Avatar, { character: chars.find(c => c.id === id) || { name: nm }, size: 26 })) : null,
                h("span", { style: { padding: "2px 10px", borderRadius: 999, background: th.grad, color: "#fff", fontSize: k.FS(12), fontWeight: 700 } }, nm)),
              inp(look, v => set({ costumes: q >= 0 ? cs.map((x, z) => z === q ? Object.assign({}, x, { look: v }) : x) : cs.concat([{ who: nm, look: v }]) }), "这一轮台上穿什么（空着就照每场演出配）", "costume", 2)); }))) : null
      ], big("开演", go, "go", !ids.length || !d.stops.some(s => String(s.city || "").trim())));
    }

    const tour = list.find(t => t.id === openId);
    if (tour) {
      const name = idsOf(tour).map(nameOf).join("、"), next = tour.stops.findIndex(s => !s.done), last = next < 0 ? tour.stops.length - 1 : next - 1;
      const patch = fn => put(loadL(KEY).map(t => t.id === tour.id ? fn(t) : t));
      // 演第 at 站；演过的就是重拍（台上、后台、写的话一起换），新的成了才删旧图
      // 演第 at 站；演过的就是整站重来。分三步、每步各存一次（她 2026-12-01「一次两张太慢了……写好存一次，拍第一张存一下，然后第二张」）：
      //   ① 写字 → 先把这一站落下（两张图位空着）② 拍台上那张 → 存 ③ 拍后台那张 → 存。哪一步断了，前面的都在，空着的那张底下有「补拍」
      const shootInto = async (at, which, tourNow) => {
        const blob = await props.onTourReshoot(Object.assign({}, tourNow, { ids: idsOf(tourNow) }), at, which), key = await putImg("img_tour_", blob), keyOf = which === "stage" ? "stageKey" : "backKey";
        let old = null;
        patch(t => Object.assign({}, t, { stops: t.stops.map((s, i) => { if (i !== at || !s.done) return s; old = s.done[keyOf]; return Object.assign({}, s, { done: Object.assign({}, s.done, { [keyOf]: key }) }); }) }));
        if (old) delImgs([old]);
      };
      const fresh = () => loadL(KEY).find(t => t.id === tour.id) || tour;
      const playAt = async at => {
        const old = tour.stops[at]; if (busy || !old) return;
        let step = "写";
        try {
          setBusy("stop:" + at + ":text");
          const r = await props.onTourStop(Object.assign({}, tour, { ids: idsOf(tour) }), at);
          patch(t => Object.assign({}, t, { stops: t.stops.map((s, i) => i === at ? Object.assign({}, s, { done: { stageKey: "", backKey: "", stage: r.stage, back: r.back, mcs: r.mcs || [], stageShot: r.stageShot || "", backShot: r.backShot || "", stageIn: r.stageIn || [], backIn: r.backIn || [], mc: r.mc, encore: r.encore, fan: r.fan, story: r.story || "", notes: r.notes, note: r.note, ts: Date.now() } }) : s) }));
          if (old.done) delImgs([old.done.stageKey, old.done.backKey]);
          setView(at); scrollTopOf("tourpage");
          step = "台上那张"; setBusy("stop:" + at + ":stage"); await shootInto(at, "stage", fresh());
          step = "后台那张"; setBusy("stop:" + at + ":back"); await shootInto(at, "back", fresh());
        }
        catch (e) { busyErr(toast, step === "写" ? "这一站没演成" : step + "没拍成，字已经存好了，点那张底下的「补拍」再试")(e); } finally { setBusy(""); }
      };
      const goStop = () => playAt(next);
      // 路线图：演过的每一站一页，谢过幕再多一页；没挑过就停在最新那一页
      const pages = tour.stops.map((s, i) => s.done ? i : null).filter(x => x !== null).concat(tour.finale ? ["fin"] : []);
      const page0 = pages.indexOf(view) >= 0 ? view : pages[pages.length - 1];
      const go = key => { setView(key); scrollTopOf("tourpage"); };
      // 台上、后台分开重拍（她 2026-12-01「能不能分开台上台下重拍」）：写的话不动，只换那一张图；新的成了才删旧图
      const reshootOne = async (at, which) => {
        const dn = (tour.stops[at] || {}).done; if (busy || !dn || !props.onTourReshoot) return; setBusy(which + ":" + at);
        const keyOf = which === "stage" ? "stageKey" : "backKey";
        try { await shootInto(at, which, tour); }
        catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); }
      };
      const sendCheer = () => { const v = cheer.trim(); if (!v || last < 0) return; patch(t => Object.assign({}, t, { stops: t.stops.map((s, i) => i === last ? Object.assign({}, s, { cheer: v }) : s) })); setCheer(""); toast(next >= 0 ? "递过去了，下一站TA接得到" : "递过去了"); };
      const finale = async () => {
        if (busy) return; setBusy("fin");
        try { const r = await props.onTourFinale(tour); setView("fin"); scrollTopOf("tourpage"); patch(t => Object.assign({}, t, { finale: { speeches: r.speeches || [], speech: r.speech, letters: r.letters || [], letter: r.letter, ts: Date.now() } })); }
        catch (e) { busyErr(toast, "没谢成幕")(e); } finally { setBusy(""); }
      };
      const del = () => confirmDo("删掉这一轮巡演？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs([].concat.apply([], tour.stops.map(s => s.done ? [s.done.stageKey, s.done.backKey] : []))); put(loadL(KEY).filter(t => t.id !== tour.id)); setOpenId(null); });
      return page(TX(tour.title), () => setOpenId(null), [
        // 一站像一张票根：上面城市和场馆，台上那张照片铺满、台上那句压在照片底下；后台是一张贴歪的拍立得和几张手写字条
        pages.length > 1 || next >= 0 ? routeBar(th, k, tour.stops.map((s, i) => ({ key: i, label: (i + 1) + " " + flat(s.city), done: !!s.done })).concat([{ key: "fin", label: "谢幕", done: !!tour.finale }]), page0, go, { wk: "tourroute", dot_wk: "tourroutedot" }) : null,
        tour.stops.map((s, i) => s.done && i === page0 ? h("div", { key: i, "data-wk": "tourstop", style: { marginBottom: 40 } },
          h("div", { style: { display: "flex", alignItems: "stretch", marginBottom: 12, borderRadius: 12, overflow: "hidden", background: "rgba(255,255,255,.06)", border: "1px solid " + th.line } },
            h("div", { style: { width: 64, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: th.grad, color: "#fff" } },
              h("div", { style: { fontSize: k.FS(10), letterSpacing: ".2em", opacity: .85 } }, "第"),
              h("div", { style: { fontSize: k.FS(26), fontWeight: 800, lineHeight: 1 } }, i + 1),
              h("div", { style: { fontSize: k.FS(10), letterSpacing: ".2em", opacity: .85 } }, "站")),
            h("div", { style: { flex: 1, minWidth: 0, padding: "12px 14px", borderLeft: "2px dashed " + th.line } },
              h("div", { style: { fontSize: k.FS(19), fontWeight: 700 } }, TX(s.city)),
              h("div", { style: { fontSize: k.FS(12), color: th.sub, marginTop: 2 } }, (s.venue ? flat(s.venue) + " · " : "") + flat(tour.kind || "巡演")))),
          // 台上那张单独一格，字挪到照片下面（她 2026-12-01「写太多了看不见图，上面下面的字也看不全，单独放一格在下面」）
          h("div", { style: { borderRadius: 14, overflow: "hidden", boxShadow: "0 20px 40px -24px " + th.glow } }, h(Img, { k: s.done.stageKey, wk: "tourstage" })),
          props.onTourReshoot ? h("div", { style: { textAlign: "right", marginTop: 6 } }, lnk(th, k, busy === "stage:" + i || busy === "stop:" + i + ":stage" ? "在拍…" : s.done.stageKey ? "重拍台上这张" : "补拍台上这张", () => K().fixThen(reshootOne, !!s.done.stageKey)(i, "stage"), "reshootstage", false, !!busy)) : null,
          h("div", { "data-wk": "tourmc", style: { marginTop: 10, padding: "14px 14px 12px", borderRadius: 14, background: "rgba(255,255,255,.05)", border: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 8 } }, idsOf(tour).length > 1 ? "台上 · 对全场说" : "台上 · " + name + " 对全场说"),
            // 台上几个人轮着说（她 2026-12-01「为啥台上一直都是领头说话」）：一人一段，名字标在前面；早先只有一整段 mc 的照旧整段摆
            (s.done.mcs && s.done.mcs.length ? s.done.mcs : [{ who: "", line: s.done.mc }]).map((x, j) => h("div", { key: j, style: { marginTop: j ? 10 : 0, display: "flex", gap: 8, alignItems: "flex-start" } },
              x.who && idsOf(tour).length > 1 ? h("span", { style: { flexShrink: 0, marginTop: 2, padding: "1px 8px", borderRadius: 999, background: th.grad, color: "#fff", fontSize: k.FS(11), fontWeight: 700 } }, x.who) : null,
              h("span", { style: { flex: 1, minWidth: 0, fontSize: k.FS(14.5), fontWeight: 500, lineHeight: 1.65, color: "#fff" } }, "「" + flat(x.line) + "」")))),
          s.done.encore || s.done.fan ? h("div", { style: { display: "flex", flexDirection: "column", gap: 10, marginTop: 10 } },
            s.done.encore ? h("div", { "data-wk": "tourencore", style: { padding: "11px 12px", borderRadius: 12, background: th.soft } },
              h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 4 } }, "安可"), h("div", { style: { fontSize: k.FS(12.5), lineHeight: 1.6 } }, TX(s.done.encore))) : null,
            s.done.fan ? h("div", { "data-wk": "tourfan", style: { padding: "11px 12px", borderRadius: 12, background: th.soft } },
              h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 4 } }, "台下"), h("div", { style: { fontSize: k.FS(12.5), lineHeight: 1.6 } }, TX(s.done.fan))) : null) : null,
          h(StoryFold, { th, k, text: s.done.story, label: "这一站", wk: "tourstory" }),
          h("div", { style: { textAlign: "center", fontSize: k.FS(11), color: th.sub, letterSpacing: ".3em", margin: "26px 0 14px" } }, "— 散场以后 · 后台 —"),
          h("div", { style: { width: "70%", margin: "0 auto", padding: "8px 8px 26px", background: "#fff", transform: "rotate(-2deg)", boxShadow: "0 18px 30px -16px rgba(0,0,0,.75)" } }, h(Img, { k: s.done.backKey, wk: "tourback" })),
          props.onTourReshoot ? h("div", { style: { textAlign: "center", marginTop: 10 } }, lnk(th, k, busy === "back:" + i || busy === "stop:" + i + ":back" ? "在拍…" : s.done.backKey ? "重拍后台这张" : "补拍后台这张", () => K().fixThen(reshootOne, !!s.done.backKey)(i, "back"), "reshootback", false, !!busy)) : null,
          (s.done.notes && s.done.notes.length ? s.done.notes : [{ who: "", text: s.done.note }]).map((x, j) => h("div", { key: j, "data-wk": "tournote", style: { margin: "16px 6px 0", padding: "16px 16px 14px", background: "#f7efe4", color: "#3a2418", borderRadius: 3, transform: "rotate(" + (j % 2 ? 1 : -0.8) + "deg)", boxShadow: "0 12px 22px -16px rgba(0,0,0,.8)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.7, whiteSpace: "pre-wrap" } },
            TX(x.text), x.who && idsOf(tour).length > 1 ? h("div", { style: { textAlign: "right", fontSize: k.FS(13.5), marginTop: 4 } }, "—— " + x.who) : null)),
          s.cheer ? h("div", { style: { margin: "14px 6px 0", fontSize: k.FS(12), color: th.sub } }, "你递过去的应援：「" + s.cheer + "」") : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 10 } },
            lnk(th, k, String(busy).indexOf("stop:" + i + ":") === 0 ? "在重来…" : "这一站整站重来", () => playAt(i), "redostop", false, !!busy),
            lnk(th, k, "存台上那张", () => saveKey(s.done.stageKey, "巡演-" + s.city + "-台上", toast), "savestage", true),
            lnk(th, k, "存后台那张", () => saveKey(s.done.backKey, "巡演-" + s.city + "-后台", toast), "saveback", true))) : null),
        // 递应援：一根亮着的应援棒那种发光卡片
        last >= 0 && page0 === last && !tour.stops[last].cheer && !tour.finale ? h("div", { key: "cheer", "data-wk": "tourcheer", style: { margin: "0 0 26px", padding: "14px 14px 10px", borderRadius: 16, background: "rgba(255,255,255,.05)", border: "1px solid " + th.accent, boxShadow: "none" } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 } },
            h("span", { style: { width: 6, height: 22, borderRadius: 3, background: th.grad, boxShadow: "none" } }),
            h("span", { style: { fontSize: k.FS(13), fontWeight: 600 } }, next >= 0 ? "散场了，递一句应援" : "最后一站演完了，递一句应援")),
          h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 2 } }, next >= 0 ? "下一站TA在后台接得到" : "谢幕的时候TA看得到"),
          inp(cheer, setCheer, "写一句应援", "cheer", 2),
          h("div", { style: { textAlign: "right", marginTop: 4 } }, lnk(th, k, "递过去", sendCheer, "sendcheer", true, !cheer.trim()))) : null,
        // 谢幕：暗场里打一束追光，台上那段话在光里；散场后那封信是一张纸
        tour.finale && page0 === "fin" ? h("div", { key: "fin", "data-wk": "tourfinale", style: { margin: "10px 0 26px" } },
          h("div", { style: { position: "relative", padding: "34px 20px 26px", borderRadius: 18, overflow: "hidden", textAlign: "center", background: "#22100f", border: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".4em", marginBottom: 10 } }, "谢 幕"),
            // 谢幕也轮着说（她 2026-12-01）：一人一段；早先只有一整段的照旧整段摆
            (tour.finale.speeches && tour.finale.speeches.length ? tour.finale.speeches : [{ who: name, line: tour.finale.speech }]).map((x, j) => h("div", { key: j, "data-wk": "tourspeech", style: { marginTop: j ? 16 : 0 } },
              h("div", { style: { fontSize: k.FS(16), lineHeight: 1.8, color: "#fff", fontWeight: 500, whiteSpace: "pre-wrap" } }, "「" + flat(x.line) + "」"),
              h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 6 } }, "—— " + x.who)))),
          h("div", { style: { margin: "22px 4px 0", padding: "26px 22px 22px", background: "#fbf7f1", color: "#3a3340", borderRadius: 3, transform: "rotate(-0.6deg)", boxShadow: "0 18px 34px -18px rgba(0,0,0,.8)", fontFamily: k.HAND, fontSize: k.FS(16.5), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
            h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, "散场以后"),
            // 一人一段、各自过翻译（她 2026-12-01：合成一段时前一个人的译文把后一个人的话包了进去）；早先只有一整段的照旧
            (tour.finale.letters && tour.finale.letters.length ? tour.finale.letters : splitByWho(tour.finale.letter, idsOf(tour).map(nameOf), name)).map((x, j) => h("div", { key: j, style: { marginTop: j ? 22 : 0 } },
              TX(x.text), h("div", { style: { textAlign: "right", marginTop: 10 } }, "—— " + x.who))))) : null,
        tour.stops.some(s => s.done) ? null : empty(name + " 在后台准备，点下面开第一场"),
        pageNav(th, k, pages, page0, go, { wk: "tourpagenav" }),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, lnk(th, k, "删掉这一轮巡演", del, "deltour"))
      ], next >= 0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, String(busy).indexOf("stop:") === 0 ? ({ text: "在写这一站…（写好先存）", stage: "字存好了，在拍台上那张…", back: "台上那张存好了，在拍后台那张…" })[String(busy).split(":")[2]] : "下一站：" + flat(tour.stops[next].city)),
          big(String(busy).indexOf("stop:") === 0 ? "在演…" : "开这一场", goStop, "stop", !!busy))
        : !tour.finale ? big(busy === "fin" ? "在谢幕…" : "最后一场谢幕", finale, "finale", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一轮巡演结束了"));
    }

    return page("巡演", props.onBack, [
      // 首页：一块舞台追光的海报头，底下一张张演出票（她 2026-12-01「页面能不能弄好看点 先从巡演开始」）
      h("div", { key: "hero", "data-wk": "tourhero", style: { position: "relative", margin: "4px 0 22px", padding: "34px 20px 24px", borderRadius: 22, overflow: "hidden", textAlign: "center",
          background: "#5a1622", border: "1px solid rgba(201,146,90,.35)" } },
        h("div", { style: { fontSize: k.FS(11), color: "#f0d9bd", letterSpacing: ".5em", marginBottom: 6 } }, "巡 回 演 出"),
        h("div", { style: { fontSize: k.FS(30), fontWeight: 900, color: "#fff", letterSpacing: ".12em", fontFamily: k.SERIF || "inherit" } }, "TA 开巡演"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.82)", lineHeight: 1.75, marginTop: 12 } }, "一个人，或者几个人组个组合站上台。", h("br"), "台上的话对全场说，后台那几句只写给你。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, background: "rgba(0,0,0,.25)", color: "#f0d9bd", fontSize: k.FS(11) } }, "排巡演一次 · 每站一次（两张图） · 谢幕一次")),
      list.length ? list.map(t => { const s0 = t.stops.find(s => s.done), n = t.stops.filter(s => s.done).length, tot = t.stops.length;
        return h("button", { key: t.id, "data-wk": "touritem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "none", borderRadius: 16, overflow: "hidden", textAlign: "left", color: th.ink, background: "rgba(255,255,255,.06)", boxShadow: "0 14px 28px -20px rgba(0,0,0,.8)" } },
          h("div", { style: { width: 78, flexShrink: 0, background: th.grad, position: "relative" } }, s0 ? h(Img, { k: s0.done.stageKey, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 3 } }, t.kind ? flat(t.kind) : "巡演"),
            h("div", { style: { fontSize: k.FS(16.5), fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, idsOf(t).map(nameOf).join(" · ") + " · " + t.stops.map(s => flat(s.city)).join("→")),
            h("div", { style: { height: 4, borderRadius: 2, background: "rgba(255,255,255,.1)", marginTop: 10, overflow: "hidden" } }, h("div", { style: { width: (t.finale ? 100 : Math.round(n / Math.max(1, tot) * 100)) + "%", height: "100%", background: th.grad } }))),
          h("div", { style: { width: 64, flexShrink: 0, borderLeft: "2px dashed " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2 } },
            t.finale ? h("div", { style: { fontSize: k.FS(13), fontWeight: 800, color: th.accent } }, "谢幕")
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 900, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "/ " + tot + " 站")])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着排上次没开演的巡演" : "新的巡演", () => setDraft(loadDraft() || { ids: [], meGo: false, brief: "", title: "", kind: "", stops: [] }), "new"));
  }

  // 真人秀：几个角色（她可以上）录一季恋综；一期一张剧照＋花字＋弹幕＋内心采访，最后告白夜各自选人
  function CameraShow(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camShow";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_showDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || (v.episodes || []).length));
    const [busy, setBusy] = K().useBusy(KEY);
    const [myPick, setMyPick] = useState("");
    const [myMove, setMyMove] = useState("");
    const [conceptOpen, setConceptOpen] = useState(false);
    const [overlay, setOverlay] = useState(true);   // 剧照上的弹幕和花字：点照片收起／摊开
    const [view, setView] = useState(null);   // 路线图上正在看的那一期
    // 题材她挑（她 2026-11-30「真人秀不一定只是恋综」）：几档常见的点一下，也可以自己写；没写的老存档当恋综
    const GENRES = ["恋爱真人秀", "竞技闯关", "荒野求生", "慢综艺", "旅行综艺", "职场真人秀", "选秀"];
    const genreOf = t => String(t.genre || "").trim() || "恋爱真人秀";
    const loveOf = t => /恋|心动|告白|约会|相亲/.test(genreOf(t));
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, hero, empty, item, th } = k.makeUI({ page: "showpage", card: "showcard", btn: "showbtn" }, "show");
    const nameOf = id => id === "me" ? (props.meName || "我") : ((chars.find(c => c.id === id) || {}).name || "");

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p));
      const tog = id => set({ ids: d.ids.indexOf(id) >= 0 ? d.ids.filter(x => x !== id) : d.ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (d.ids.filter(i => i !== "me").length < 1 || d.ids.length < 2) { toast("至少两位嘉宾，里面至少一个角色"); return; } setBusy("plan");
        try { const p = await props.onShowPlan(d.ids, d.brief, genreOf(d)); if (!p.episodes.length) throw new Error("没策划出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没策划成")(e); } finally { setBusy(""); }
      };
      const setEp = (i, p) => set({ episodes: d.episodes.map((s, j) => j === i ? Object.assign({}, s, p) : s) });
      const go = () => {
        const eps = d.episodes.filter(s => String(s.name || s.task || "").trim()); if (d.ids.length < 2 || !eps.length) { toast("至少两位嘉宾、一期"); return; }
        const t = { id: "sh_" + Date.now().toString(36), ts: Date.now(), ids: d.ids, wearLock: k.lockOf(d, d.ids), genre: genreOf(d), brief: d.brief, title: String(d.title || "").trim() || genreOf(d), concept: d.concept || "", episodes: eps.map(e => ({ name: e.name, task: e.task || "", done: null })), finale: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      return page("真人秀", () => setDraft(null), [
        card("cast", "嘉宾", "可以多选，也可以带上你", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids: d.ids, onToggle: tog, withMe: true, wk: "showone" })),
        // 整趟一身（她 2026-12-03）：整季每期都穿这身；空着就照节目组的安排配
        d.ids.length ? card("wear", "这一季穿什么", "整季一身；空着就照每期的安排配", h(k.WearLock, { ids: d.ids, nameOf: id => id === "me" ? (props.meName || "我") : ((chars.find(c => c.id === id) || {}).name || "TA"), value: d.wearLock, onChange: v => set({ wearLock: v }), closetOf: props.closetOf, leadId: d.ids.find(i => i !== "me"), ink: th.ink, sub: th.sub, line: th.line })) : null,
        card("genre", "什么题材", "点一个，或者自己写", h("div", null,
          h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 6 } }, GENRES.concat((d.aiGenres || []).map(x => x.name).filter(x => GENRES.indexOf(x) < 0)).map(g => h("button", { key: g, "data-wk": "showbtn", "data-part": "genre", "data-on": genreOf(d) === g ? "1" : "0", onClick: () => set({ genre: g }),
            style: { padding: "5px 12px", borderRadius: 999, border: "1px solid " + (genreOf(d) === g ? th.accent : th.line), background: genreOf(d) === g ? th.accent : "transparent", color: genreOf(d) === g ? "#fff" : th.ink, fontSize: k.FS(12) } }, g))),
          // 他们想的那几个：理由摆在底下，点上面那排就选
          (d.aiGenres || []).length ? h("div", { "data-wk": "showgenreai", style: { margin: "4px 0 6px", fontSize: k.FS(11.5), color: th.sub, lineHeight: 1.6 } },
            d.aiGenres.map((x, j) => h("div", { key: j, style: { display: "flex", gap: 6, alignItems: "flex-start" } }, h("div", { style: { flex: 1, minWidth: 0 } }, h("span", { style: { color: th.accent, fontWeight: 600 } }, flat(x.name)), "　", TX(x.why)),
              // 想出来的题材一个个能删（她 2026-12-04「Ai写的删不掉」）；删的正是选着的那个，退回恋爱真人秀
              h("button", { "data-wk": "showbtn", "data-part": "delgenre", "aria-label": "删掉这个题材", onClick: () => set(Object.assign({ aiGenres: d.aiGenres.filter((_, q) => q !== j) }, d.genre === x.name ? { genre: "恋爱真人秀" } : {})), style: { flexShrink: 0, border: "none", background: "transparent", color: th.sub, fontSize: k.FS(15), padding: "0 4px", lineHeight: 1.3 } }, "×")))) : null,
          props.onShowGenres ? h("div", { style: { margin: "2px 0 6px" } }, small(busy === "genres" ? "在想…" : (d.aiGenres || []).length ? "再想几个" : "让他们想几个题材", async () => {
            if (busy) return; if (!d.ids.some(i => i !== "me")) { toast("先挑至少一个角色"); return; } setBusy("genres");
            try { const g = await props.onShowGenres(d.ids, d.brief); if (!g.length) throw new Error("没想出来，再试一次"); set({ aiGenres: g }); }
            catch (e) { busyErr(toast, "没想成")(e); } finally { setBusy(""); } }, "genresai", busy)) : null,
          inp(GENRES.indexOf(genreOf(d)) >= 0 || (d.aiGenres || []).some(x => x.name === genreOf(d)) ? "" : d.genre, v => set({ genre: v }), "自己写一个题材", "genremine", 1))),
        card("brief", "什么样的节目", "在哪儿录、什么调调，也可以空着", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在策划…" : d.episodes.length ? "重新策划" : "让节目组策划一季", plan, "plan", busy),
            h(ClearDraft, { th, wk: "showbtn", show: d.ids.length || d.episodes.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft({ ids: [], genre: d.genre || "恋爱真人秀", brief: "", title: "", concept: "", episodes: [] }); } })))),
        d.episodes.length ? card("eps", "这一季", d.episodes.length + " 期，最后再加一期" + (loveOf(d) ? "告白夜" : "收官"), h("div", null,
          inp(d.title, v => set({ title: v }), "节目名", "title", 1),
          inp(d.concept, v => set({ concept: v }), "怎么玩", "concept", 2),
          d.episodes.map((e, i) => h("div", { key: i, "data-wk": "showrow", style: { marginTop: 12 } },
            h("div", { style: { display: "flex", gap: 6, alignItems: "center" } }, h("div", { style: { flex: 1 } }, inp(e.name, v => setEp(i, { name: v }), "第 " + (i + 1) + " 期", "epname", 1)),
              h("button", { "data-wk": "showbtn", "data-part": "delep", onClick: () => set({ episodes: d.episodes.filter((_, j) => j !== i) }), style: { border: "none", background: "transparent", color: th.sub, fontSize: k.FS(16), padding: "0 4px" } }, "×")),
            inp(e.task, v => setEp(i, { task: v }), "节目组的安排", "eptask", 2))),
          h("button", { "data-wk": "showbtn", "data-part": "addep", onClick: () => set({ episodes: d.episodes.concat([{ name: "", task: "" }]) }), style: { width: "100%", padding: "10px 0 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一期"), props.onPlanOne ? h("button", { "data-wk": "showbtn", "data-part": "planone", disabled: !!busy, onClick: async () => { if (busy) return; setBusy("one"); try { const more = await props.onPlanOne("show", Object.assign({}, d, { genre: genreOf(d) })); set({ episodes: (d.episodes || []).concat(Array.isArray(more) ? more : [more]) }); } catch (e) { toast("没想出来：" + String(e && e.message || e).slice(0, 60)); } finally { setBusy(""); } }, style: { width: "100%", padding: "9px 0", marginTop: 6, border: "1px dashed rgba(127,127,127,.35)", borderRadius: 10, background: "transparent", color: "inherit", opacity: busy ? .6 : .85, fontSize: k.FS(12.5) } }, busy === "one" ? "在想…" : "✦ 让TA想几期") : null)) : null
      ], big("开录", go, "go", d.ids.length < 2 || !d.episodes.some(e => String(e.name || e.task || "").trim())));
    }

    const show = list.find(t => t.id === openId);
    if (show) {
      const next = show.episodes.findIndex(e => !e.done), meIn = show.ids.indexOf("me") >= 0;
      const patch = fn => put(loadL(KEY).map(t => t.id === show.id ? fn(t) : t));
      const love = loveOf(show);
      // 采访、短信发件人用档案头像（她 2026-12-01「采访头像能不能拿档案头像」）：照名字认人，她自己用她的头像；认不出才是首字圆片
      const whoFace = (who, size, tint) => { const nm = String(who || "").trim(), meNm = props.meName || "我";
        const c = nm && (show.ids.indexOf("me") >= 0 && (nm === meNm || nm.indexOf(meNm) >= 0) ? { id: "me", name: meNm, avatarImage: props.meAvatar || "" } : chars.find(x => x.name && (nm.indexOf(x.name) >= 0 || x.name.indexOf(nm) >= 0)));
        return c && typeof Avatar === "function" ? h("div", { style: { flexShrink: 0, width: size, height: size } }, h(Avatar, { character: c, size }))
          : h("div", { style: { width: size, height: size, borderRadius: "50%", flexShrink: 0, background: tint, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: k.FS(size * 0.4), fontWeight: 800 } }, (nm || "?").slice(0, 1)); };
      // 录第 at 期；录过的就是重录（她写过的行动照旧带上），新的成了才删旧图
      const playAt = async at => {
        const old = show.episodes[at]; if (busy || !old) return; setBusy("ep:" + at);
        const move = old.done ? old.done.move || "" : myMove.trim();
        // 先存字、再拍剧照（她 2026-12-01）：这一期写好先落下，剧照拍成了再补上；剧照那步断了，底下有「补拍剧照」
        let step = "写";
        try { const r = await props.onShowEp(show, at, move);
          patch(t => Object.assign({}, t, { episodes: t.episodes.map((e, i) => i === at ? Object.assign({}, e, { done: { imgKey: "", still: r.still, shot: r.shot, inFrame: r.inFrame || [], wear: r.wear || [], story: r.story || "", caps: r.caps, danmaku: r.danmaku, talks: r.talks, hot: r.hot, sms: r.sms, move: r.move, ts: Date.now() } }) : e) }));
          if (!old.done) setMyMove(""); else delImgs([old.done.imgKey]); setView(at); scrollTopOf("showpage");
          step = "剧照"; await drawStill(at); }
        catch (e) { busyErr(toast, step === "写" ? "这一期没录成" : "剧照没拍成，这一期写的已经存好了，点「补拍剧照」再试")(e); } finally { setBusy(""); }
      };
      // 只拍这一期的剧照：录完接着拍、剧照重拍／补拍共用；新的成了才删旧图
      const drawStill = async at => {
        if (!props.onShowDraw) return;
        const now = loadL(KEY).find(t => t.id === show.id) || show, blob = await props.onShowDraw(now, at), key = await putImg("img_show_", blob);
        let old = null;
        patch(t => Object.assign({}, t, { episodes: t.episodes.map((e, i) => { if (i !== at || !e.done) return e; old = e.done.imgKey; return Object.assign({}, e, { done: Object.assign({}, e.done, { imgKey: key }) }); }) }));
        if (old) delImgs([old]);
      };
      const redrawStill = async at => { if (busy) return; setBusy("still:" + at); try { await drawStill(at); } catch (e) { busyErr(toast, "剧照没拍成")(e); } finally { setBusy(""); } };
      const record = () => playAt(next);
      // 路线图：录过的每一期一页，收官再多一页
      const pages = show.episodes.map((e, i) => e.done ? i : null).filter(x => x !== null).concat(show.finale ? ["fin"] : []);
      const page0 = pages.indexOf(view) >= 0 ? view : pages[pages.length - 1], lastEp = pages.filter(x => x !== "fin").pop();
      const go = key => { setView(key); scrollTopOf("showpage"); };
      const finale = async () => {
        if (busy) return; if (love && meIn && !myPick) { toast("先选你要告白的人"); return; } setBusy("fin");
        try { const r = await props.onShowFinale(show, love && meIn ? myPick : ""); setView("fin"); scrollTopOf("showpage"); patch(t => Object.assign({}, t, { finale: { picks: r.picks, reveal: r.reveal, ending: r.ending, mine: r.mine, ts: Date.now() } })); }
        catch (e) { busyErr(toast, "告白夜没录成")(e); } finally { setBusy(""); }
      };
      const del = () => confirmDo("删掉这一季？", "剧照都会删掉（已经存到手机的不受影响）", async () => { await delImgs(show.episodes.map(e => e.done && e.done.imgKey)); put(loadL(KEY).filter(t => t.id !== show.id)); setOpenId(null); });
      const CAP = ["#ff4f8b", "#ffb21e", "#36b6ff", "#8a5cff"];
      return page(TX(show.title), () => setOpenId(null), [
        // 节目简介平时收成一行，点一下摊开（她 2026-12-01「这个简介能不能收起来，太长了」）
        show.concept ? h("button", { key: "concept", "data-wk": "showconcept", "data-on": conceptOpen ? "1" : "0", onClick: () => setConceptOpen(!conceptOpen),
          style: { display: "block", width: "100%", border: "none", background: "transparent", padding: 0, margin: "0 0 14px", textAlign: "center", color: th.sub, fontSize: k.FS(12.5), lineHeight: 1.6 } },
          h("div", { style: conceptOpen ? {} : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(show.concept)),
          h("div", { style: { fontSize: k.FS(11), color: th.accent, marginTop: 2 } }, conceptOpen ? "收起" : "展开简介")) : null,
        // 一期像一张节目片头卡：期数、期名；剧照上面飘着弹幕、底下压着花字；内心采访是对着镜头单独坐着的那种字幕卡
        pages.length > 1 || next >= 0 ? routeBar(th, k, show.episodes.map((e, i) => ({ key: i, label: "第" + (i + 1) + "期", done: !!e.done })).concat([{ key: "fin", label: love ? "告白夜" : "收官", done: !!show.finale }]), page0, go, { wk: "showroute", dot_wk: "showroutedot" }) : null,
        show.episodes.map((e, i) => e.done && i === page0 ? h("div", { key: i, "data-wk": "showep", style: { marginBottom: 40 } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12 } },
            h("div", { style: { padding: "6px 10px", borderRadius: 10, background: th.grad, color: "#fff", fontSize: k.FS(13), fontWeight: 800, letterSpacing: ".08em", boxShadow: "0 6px 14px -8px " + th.glow, transform: "rotate(-3deg)" } }, "第 " + (i + 1) + " 期"),
            h("div", { style: { fontSize: k.FS(19), fontWeight: 800, minWidth: 0 } }, TX(e.name))),
          // 弹幕从右往左飘（她 2026-12-01「弹幕有点挡着，能不能做动态弹幕可以滚动」）：只在照片上面三条道里飘，不垫底色只描边；点照片把弹幕和花字一起收起来
          h("div", { "data-wk": "showstage", onClick: () => setOverlay(!overlay), style: { position: "relative", borderRadius: 16, overflow: "hidden", boxShadow: "0 18px 34px -22px " + th.shadow, cursor: "pointer" } }, h(Img, { k: e.done.imgKey, wk: "showimg" }),
            h("span", { style: { position: "absolute", right: 10, bottom: overlay ? "auto" : 10, top: overlay ? 10 : "auto", zIndex: 2, padding: "2px 9px", borderRadius: 999, background: "rgba(0,0,0,.35)", color: "#fff", fontSize: k.FS(11) } }, overlay ? "弹幕 开" : "弹幕 关"),
            overlay && e.done.danmaku.length ? h("div", { "data-wk": "showdanmaku", style: { position: "absolute", left: 0, right: 0, top: 34, height: 4 * 22 + 4, pointerEvents: "none", overflow: "hidden" } },
              h("style", null, "@keyframes showDmFly { from { left: 100%; } to { left: -110%; } }"),
              // 不规则地飘，但不叠（群友 2026-12-02「好几个都叠一起了看不清字」；她「我喜欢不规则的飘」）：
              //   叠字是因为同一条道上的几句各走各的速度，快的追上慢的。现在：四条道各有各的速度、各自错开起步，
              //   每句上下再错几像素、字号大小不一，看着还是乱飘；但同一条道上的句子走同一段路、同样的时长，速度一模一样，永远追不上
              e.done.danmaku.slice(0, 9).map((x, j) => { const L = j % 4, n = Math.ceil((Math.min(9, e.done.danmaku.length) - L) / 4), idx = Math.floor(j / 4), D = [10, 13, 8.5, 11.5][L];
                return h("span", { key: j, style: { position: "absolute", top: L * 22 + ((j * 7) % 5) - 2, left: "100%", whiteSpace: "nowrap", color: "#fff", fontSize: k.FS([12.5, 11.5, 13.5, 12][(j * 3) % 4]), fontWeight: 600, opacity: .92,
                  textShadow: "0 0 2px rgba(0,0,0,.9), 0 1px 3px rgba(0,0,0,.7)", animation: "showDmFly " + D + "s linear " + (L * 1.3 + idx * D / Math.max(1, n)).toFixed(2) + "s infinite" } }, flat(x)); })) : null,
            overlay ? h("div", { "data-wk": "showcaps", style: { position: "absolute", left: 10, right: 10, bottom: 12, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" } },
              e.done.caps.map((c0, j) => { const c = typeof c0 === "string" ? { text: c0, color: "" } : (c0 || {}), bg = c.color || CAP[j % CAP.length];
                // 花字底色模型定（她 2026-12-01「模型决定吧，能看得清字就行」）：底色浅就用深字，深就用白字
                const rgb = [1, 3, 5].map(q => parseInt(bg.slice(q, q + 2), 16)), lum = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000, ink = lum > 160 ? "#2a1a20" : "#fff";
                return h("span", { key: j, style: { padding: "4px 11px", borderRadius: 8, background: bg, color: ink, fontSize: k.FS(15), fontWeight: 900, transform: "rotate(" + (j % 2 ? 3 : -3) + "deg)", boxShadow: "0 3px 0 rgba(0,0,0,.18)" } }, flat(c.text)); })) : null),
          props.onShowDraw ? h("div", { style: { textAlign: "right", marginTop: 6 } }, lnk(th, k, busy === "still:" + i ? "在拍…" : e.done.imgKey ? "剧照重拍" : "补拍剧照", () => K().fixThen(redrawStill, !!e.done.imgKey)(i), "reshootstill", false, !!busy)) : null,
          h(StoryFold, { th, k, text: e.done.story, label: "正片", wk: "showstory", bg: "#fff" }),
          e.done.hot ? h("div", { "data-wk": "showhot", style: { display: "flex", alignItems: "center", gap: 8, marginTop: 12, padding: "10px 12px", borderRadius: 12, background: "#fff", border: "1px solid " + th.line } },
            h("span", { style: { flexShrink: 0, padding: "1px 6px", borderRadius: 4, background: "#ff3b30", color: "#fff", fontSize: k.FS(11), fontWeight: 800 } }, "热"),
            h("span", { style: { fontSize: k.FS(13), fontWeight: 600, minWidth: 0 } }, "#" + flat(e.done.hot) + "#")) : null,
          e.done.move ? h("div", { "data-wk": "showmove", style: { marginTop: 10, padding: "10px 12px", borderRadius: 12, border: "1.5px dashed " + th.accent, fontSize: k.FS(12.5), lineHeight: 1.6 } },
            h("span", { style: { color: th.accent, fontWeight: 700, marginRight: 6 } }, "你这期"), TX(e.done.move)) : null,
          e.done.talks.map((x, j) => h("div", { key: j, "data-wk": "showtalk", style: { display: "flex", gap: 10, marginTop: 12, alignItems: "flex-start" } },
            whoFace(x.who, 34, CAP[j % CAP.length]),
            h("div", { style: { flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: "4px 14px 14px 14px", background: "#fff", boxShadow: "0 6px 16px -12px " + th.shadow } },
              h("div", { style: { fontSize: k.FS(10.5), color: th.sub, marginBottom: 3 } }, x.who + " · 内心采访"),
              h("div", { style: { fontSize: k.FS(13.5), lineHeight: 1.65 } }, TX(x.text))))),
          // 匿名短信：像手机上收到的一条，发件人那一栏没到收官是问号
          e.done.sms ? h("div", { "data-wk": "showsms", style: { marginTop: 14, padding: "12px 12px 14px", borderRadius: 18, background: "#f2f2f7" } },
            h("div", { style: { fontSize: k.FS(10.5), color: "#8e8e93", textAlign: "center", marginBottom: 8 } }, "匿名短信 · 发给 " + e.done.sms.to),
            h("div", { style: { display: "flex", gap: 8, alignItems: "flex-end" } },
              show.finale ? whoFace(e.done.sms.from, 28, th.accent) : h("div", { style: { width: 28, height: 28, borderRadius: "50%", flexShrink: 0, background: "#c7c7cc", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: k.FS(12), fontWeight: 800 } }, "?"),
              h("div", { style: { maxWidth: "78%", padding: "9px 13px", borderRadius: "18px 18px 18px 4px", background: "#e5e5ea", color: "#1c1c1e", fontSize: k.FS(14), lineHeight: 1.5 } }, TX(e.done.sms.text))),
            h("div", { style: { fontSize: k.FS(10.5), color: "#8e8e93", marginTop: 6, paddingLeft: 36 } }, show.finale ? "发件人：" + e.done.sms.from : "发件人收官那期揭晓")) : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 6 } },
            show.finale ? null : lnk(th, k, busy === "ep:" + i ? "在重录…" : "这一期重录", () => playAt(i), "redoep", false, !!busy),
            lnk(th, k, "存剧照", () => saveKey(e.done.imgKey, show.title + "-第" + (i + 1) + "期", toast), "saveshow", true))) : null),
        // 录之前她写这期的行动：一张节目组发的「任务卡」
        next >= 0 && meIn && !show.finale && (page0 === lastEp || page0 === undefined) ? h("div", { key: "move", "data-wk": "showmovebox", style: { margin: "0 0 24px", padding: "14px 14px 8px", borderRadius: 16, background: "#fff", border: "1.5px dashed " + th.accent } },
          h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 2 } },
            h("span", { style: { padding: "2px 8px", borderRadius: 6, background: th.grad, color: "#fff", fontSize: k.FS(11), fontWeight: 800 } }, "第 " + (next + 1) + " 期"),
            h("span", { style: { fontSize: k.FS(13), fontWeight: 700 } }, "你打算怎么做")),
          h("div", { style: { fontSize: k.FS(11), color: th.sub, margin: "4px 0 0" } }, "可以空着，空着就照节目组的安排演"),
          inp(myMove, setMyMove, "比如：主动约谁、躲着谁、偷偷帮谁一把", "mymove", 2)) : null,
        // 告白夜她选谁：一排嘉宾头像卡
        next < 0 && !show.finale && meIn && love && page0 === lastEp ? h("div", { key: "pick", "data-wk": "showpick", style: { margin: "0 0 24px", padding: "16px 14px", borderRadius: 18, background: "linear-gradient(180deg,#fff 0%,#fff0f5 100%)", border: "1px solid " + th.line } },
          h("div", { style: { textAlign: "center", fontSize: k.FS(15), fontWeight: 800, marginBottom: 4 } }, "告白夜 · 你选谁"),
          h("div", { style: { textAlign: "center", fontSize: k.FS(11), color: th.sub, marginBottom: 12 } }, "选好了点下面「录告白夜」，被你选的那个人会知道"),
          h("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 10 } }, show.ids.filter(i => i !== "me").concat(["none"]).map((id, j) => { const on = myPick === id;
            return h("button", { key: id, "data-wk": "showbtn", "data-part": "mypick", "data-on": on ? "1" : "0", onClick: () => setMyPick(id),
              style: { padding: "12px 6px 10px", borderRadius: 14, border: "2px solid " + (on ? th.accent : "transparent"), background: on ? "#fff" : "rgba(255,255,255,.7)", boxShadow: on ? "0 8px 18px -10px " + th.glow : "none", color: th.ink, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 } },
              id === "none" ? h("div", { style: { width: 44, height: 44, borderRadius: "50%", background: "#eee", color: th.sub, display: "flex", alignItems: "center", justifyContent: "center", fontSize: k.FS(18) } }, "—")
                : h("div", { style: { borderRadius: "50%", padding: 2, background: on ? th.grad : "transparent" } }, typeof Avatar === "function" ? h(Avatar, { character: chars.find(c => c.id === id) || { name: nameOf(id) }, size: 44 }) : null),
              h("div", { style: { fontSize: k.FS(12), fontWeight: on ? 700 : 400 } }, id === "none" ? "谁都不选" : nameOf(id)),
              on && id !== "none" ? h("div", { style: { fontSize: k.FS(14), color: th.accent, lineHeight: 1 } }, "♥") : null); }))) : null,
        // 收官：一张片尾卡——每个人的选择／结局一张卡，匿名短信揭晓，最后旁白像片尾字幕
        show.finale && page0 === "fin" ? h("div", { key: "fin", "data-wk": "showfinale", style: { margin: "10px 0 26px" } },
          h("div", { style: { textAlign: "center", marginBottom: 14 } },
            h("div", { style: { display: "inline-block", padding: "8px 18px", borderRadius: 14, background: th.grad, color: "#fff", fontSize: k.FS(18), fontWeight: 900, letterSpacing: ".15em", transform: "rotate(-2deg)", boxShadow: "0 10px 20px -10px " + th.glow } }, love ? "告白夜" : "收官"),
            show.finale.mine ? h("div", { style: { fontSize: k.FS(12.5), color: th.sub, marginTop: 10 } }, "你选了：" + show.finale.mine) : null),
          show.finale.picks.map((p, j) => h("div", { key: j, "data-wk": "showpickone", style: { margin: "0 0 12px", padding: "14px 14px 12px", borderRadius: 16, background: "#fff", boxShadow: "0 8px 20px -14px " + th.shadow } },
            h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" } },
              h("span", { style: { fontSize: k.FS(14), fontWeight: 800 } }, p.who),
              h("span", { style: { color: th.accent, fontSize: k.FS(14) } }, love && !/不选|没选/.test(p.pick) ? "♥ →" : "·"),
              h("span", { style: { padding: "2px 10px", borderRadius: 999, background: love ? th.grad : th.soft, color: love ? "#fff" : th.accent, fontSize: k.FS(12.5), fontWeight: 700 } }, TX(p.pick))),
            h("div", { style: { fontSize: k.FS(13.5), lineHeight: 1.65 } }, "「" + flat(p.why) + "」"))),
          show.finale.reveal ? h("div", { "data-wk": "showreveal", style: { margin: "16px 0 0", padding: "12px 14px", borderRadius: 18, background: "#f2f2f7" } },
            h("div", { style: { fontSize: k.FS(10.5), color: "#8e8e93", textAlign: "center", marginBottom: 6 } }, "匿名短信 · 发件人揭晓"),
            h("div", { style: { fontSize: k.FS(13.5), lineHeight: 1.6, color: "#1c1c1e" } }, TX(show.finale.reveal))) : null,
          show.finale.ending ? h("div", { style: { margin: "24px 6px 0", padding: "18px 0", borderTop: "1px solid " + th.line, borderBottom: "1px solid " + th.line, textAlign: "center", fontSize: k.FS(13.5), color: th.ink, lineHeight: 1.9, fontStyle: "italic", whiteSpace: "pre-wrap" } }, TX(show.finale.ending)) : null) : null,
        show.episodes.some(e => e.done) ? null : empty("嘉宾都到齐了，点下面录第一期"),
        pageNav(th, k, pages, page0, go, { wk: "showpagenav" }),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, lnk(th, k, "删掉这一季", del, "delshow"))
      ], next >= 0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, busy === "ep:" + next ? "在录…要等半分钟左右" : "下一期：" + flat(show.episodes[next].name || "第 " + (next + 1) + " 期")),
          big(busy === "ep:" + next ? "在录…" : "录这一期", record, "record", !!busy))
        : !show.finale ? big(busy === "fin" ? "在录…" : love ? "录告白夜" : "录收官那一期", finale, "finale", !!busy || (love && meIn && !myPick))
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一季录完了"));
    }

    return page("真人秀", props.onBack, [
      hero("录一季综艺", "几个角色（你也可以上）一起录一季真人秀，题材自己挑：恋综、竞技、荒野求生、慢综艺……一期一张剧照，压着节目组的花字，底下是弹幕、热搜、每个人的内心采访和一条匿名短信；你上了节目可以先写这期打算怎么做。最后一期收官，恋综是告白夜。", "策划一次，每期一次，收官一次"),
      list.length ? list.map(t => { const e0 = t.episodes.find(e => e.done);
        return item(t.id, "showitem", () => setOpenId(t.id), h("div", { style: { width: 60, height: 80, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: th.grad } }, e0 ? h(Img, { k: e0.done.imgKey, style: { height: "100%", objectFit: "cover" } }) : null),
          TX(t.title), genreOf(t) + " · " + t.ids.map(nameOf).join("、"), t.finale ? "录完了" : t.episodes.filter(e => e.done).length + " / " + t.episodes.length + " 期"); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着策划上次没开录的那一季" : "新的一季", () => setDraft(loadDraft() || { ids: [], genre: "恋爱真人秀", brief: "", title: "", concept: "", episodes: [] }), "new"));
  }
  window.CameraDrift = CameraDrift;
  // 代言广告大片（她 2026-12-04「做吧」）：挑谁代言、写一句想代言什么（或者让TA自己定）→ 排出品牌、产品、几张广告、代言造型 →
  //   一张一张拍：先写字存下、再出图；每张是一张广告海报（图上压品牌和广告语），能存成海报；拍完收工，一段写给她的话
  async function adPosterBlob(imgKey, brand, headline, copy) {
    const k = K(), blob = typeof idbImgGet === "function" ? await idbImgGet(imgKey) : null; if (!blob) throw new Error("这张图找不到了");
    const u = URL.createObjectURL(blob), im = await k.loadImg(u); URL.revokeObjectURL(u); if (!im) return blob;
    const W = im.naturalWidth, H = im.naturalHeight, pad = Math.round(W * 0.06), cv = document.createElement("canvas"), ctx = cv.getContext("2d");
    cv.width = W; cv.height = H; ctx.drawImage(im, 0, 0);
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
    ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = W * 0.01; ctx.textBaseline = "top";
    ctx.font = "700 " + Math.round(W * 0.05) + "px 'Didot','Bodoni 72','Songti SC',serif"; ctx.textAlign = "center"; ctx.fillText(flat(brand).toUpperCase(), W / 2, pad);
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const fs = Math.round(W * 0.055); ctx.font = "600 " + fs + "px 'Songti SC','Noto Serif SC',serif";
    const rows = k.wrap(ctx, flat(headline), W - pad * 2), cfs = Math.round(W * 0.026);
    const top = H - pad - (copy ? cfs * 1.8 : 0) - rows.length * fs * 1.3;
    rows.forEach((r, i) => ctx.fillText(r, pad, top + (i + 1) * fs * 1.3 - fs * 0.3));
    if (copy) { ctx.font = cfs + "px 'PingFang SC','Noto Sans SC',sans-serif"; ctx.globalAlpha = .85; ctx.fillText(k.wrap(ctx, flat(copy), W - pad * 2)[0] || "", pad, H - pad); ctx.globalAlpha = 1; }
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
  }
  function CameraAd(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camAd";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_adDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || (v.shots || []).length));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "adpage", card: "adcard", btn: "adbtn" }, "ad");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    const blank = () => ({ ids: [], brief: "", brand: "", product: "", cat: "", title: "", shots: [], looks: [] });
    const btn = (label, on, part, dis) => h("button", { "data-wk": "adbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [];
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!ids.some(x => x !== "me")) { toast("先挑谁来代言"); return; } setBusy("plan");
        try { const p = await props.onAdPlan(ids.filter(x => x !== "me"), d.brief, ids.indexOf("me") >= 0); if (!p.shots.length) throw new Error("没想出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const setShot = (i, p) => set({ shots: d.shots.map((x, j) => j === i ? Object.assign({}, x, p) : x) });
      const go = () => {
        const shots = (d.shots || []).filter(x => String(x.idea || "").trim()); if (!ids.some(x => x !== "me") || !shots.length || !String(d.brand || "").trim()) { toast("至少一个人、一个品牌、一张广告"); return; }
        const t = { id: "ad_" + Date.now().toString(36), ts: Date.now(), ids: ids.filter(x => x !== "me"), meIn: ids.indexOf("me") >= 0, brief: d.brief, brand: d.brand, product: d.product || "", cat: d.cat || "", title: String(d.title || "").trim() || d.brand, looks: (d.looks || []).filter(x => String(x.look || "").trim()), shots: shots.map(x => ({ idea: x.idea, done: null })), wrap: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const field = (label, v, key, ph) => h("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "6px 0", borderTop: "1px solid " + th.line } },
        h("span", { style: { width: 52, flexShrink: 0, fontSize: k.FS(12), color: th.sub } }, label),
        h("input", { "data-wk": "adfield", "data-part": key, value: v || "", placeholder: ph, onChange: e => set({ [key]: e.target.value }), style: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: th.ink, fontSize: k.FS(14.5), padding: "4px 0" } }));
      return page("代言广告", () => setDraft(null), [
        card("who", "谁来代言", "一个人，或者几个人一起；点上你就是你也在里面", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "adone" })),
        card("brief", "代言什么", "品牌、品类、一个感觉都行，也可以空着让TA自己定", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在谈…" : (d.shots || []).length ? "重新谈一个" : "让TA接一个代言", plan, "plan", busy),
            h(ClearDraft, { th, wk: "adbtn", show: ids.length || (d.shots || []).length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(Object.assign(blank(), { ids: [] })); } })))),
        (d.shots || []).length || String(d.brand || "").trim() ? card("brand", "这一季", "都能改", h("div", null,
          field("品牌", d.brand, "brand", "品牌名"), field("产品", d.product, "product", "主推的那一样"), field("品类", d.cat, "cat", "香水、腕表……"), field("主题", d.title, "title", "这一季广告叫什么"))) : null,
        (d.shots || []).length ? card("shots", "要拍的几张", (d.shots || []).length + " 张，一张一张拍", h("div", null,
          d.shots.map((x, i) => h("div", { key: i, "data-wk": "adshotrow", style: { display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", borderTop: i ? "1px solid " + th.line : "none" } },
            h("span", { style: { width: 22, flexShrink: 0, fontSize: k.FS(13), fontWeight: 700, color: th.accent, paddingTop: 6 } }, String(i + 1).padStart(2, "0")),
            h("div", { style: { flex: 1, minWidth: 0 } }, inp(x.idea, v => setShot(i, { idea: v }), "这张拍什么", "idea", 2)),
            h("button", { "data-wk": "adbtn", "data-part": "delshot", "aria-label": "删掉这一张", onClick: () => set({ shots: d.shots.filter((_, q) => q !== i) }), style: { flexShrink: 0, border: "none", background: "transparent", color: th.sub, fontSize: k.FS(16), padding: "4px" } }, "×"))),
          h("button", { "data-wk": "adbtn", "data-part": "addshot", onClick: () => set({ shots: d.shots.concat([{ idea: "" }]) }), style: { width: "100%", padding: "8px 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一张"))) : null,
        (d.shots || []).length ? card("looks", "代言造型", "整季广告都穿这套", h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
          ids.map(id => { const nm = nameOf(id), ls = d.looks || [], q = ls.findIndex(x => x.who && (x.who.indexOf(nm) >= 0 || nm.indexOf(x.who) >= 0)), look = q >= 0 ? ls[q].look : "";
            return h("div", { key: id, "data-wk": "adlook" }, h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, marginBottom: 2 } }, nm),
              inp(look, v => set({ looks: q >= 0 ? ls.map((x, z) => z === q ? Object.assign({}, x, { look: v }) : x) : ls.concat([{ who: nm, look: v }]) }), "穿什么（空着就照品牌配）", "look", 2)); }))) : null
      ], big("开拍", go, "go", !ids.length || !(d.shots || []).some(x => String(x.idea || "").trim()) || !String(d.brand || "").trim()));
    }

    const ad = list.find(t => t.id === openId);
    if (ad) {
      const ids = ad.ids || [], name = ids.map(nameOf).join("、"), next = ad.shots.findIndex(x => !x.done);
      const patch = fn => put(loadL(KEY).map(t => t.id === ad.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === ad.id) || ad;
      const shootImg = async at => {
        const blob = await props.onAdReshoot(fresh(), at), key = await putImg("img_ad_", blob); let old = null;
        patch(t => Object.assign({}, t, { shots: t.shots.map((x, i) => { if (i !== at || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      // 拍第 at 张；拍过的就是整张重来。先写字存下，再出图——图没出来，字还在，底下点「补拍」
      const shootAt = async at => {
        const old = ad.shots[at]; if (busy || !old) return; let step = "写";
        try {
          setBusy("shot:" + at + ":text");
          const r = await props.onAdShot(ad, at);
          patch(t => Object.assign({}, t, { shots: t.shots.map((x, i) => i === at ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollToItem("adshot", at);
          step = "图"; setBusy("shot:" + at + ":img"); await shootImg(at);
        } catch (e) { busyErr(toast, step === "写" ? "这一张没拍成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      const reshoot = async at => { if (busy) return; setBusy("img:" + at); try { await shootImg(at); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const wrap = async () => { if (busy) return; setBusy("wrap"); try { const r = await props.onAdWrap(ad); patch(t => Object.assign({}, t, { wrap: { interview: r.interview || null, notes: r.notes, ts: Date.now() } })); } catch (e) { busyErr(toast, "没收成工")(e); } finally { setBusy(""); } };
      const savePoster = async x => { try { const b = await adPosterBlob(x.done.key, ad.brand, x.done.headline, x.done.copy); await saveBlob(b, "代言-" + flat(ad.brand) + "-" + flat(x.done.headline).slice(0, 10)); } catch (e) { toast("没存下来：" + String(e && e.message || e).slice(0, 60)); } };
      const del = () => confirmDo("删掉这一季代言？", "广告图都会删掉（已经存到手机的不受影响）", async () => { await delImgs(ad.shots.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== ad.id)); setOpenId(null); });
      return page(TX(ad.title), () => setOpenId(null), [
        h("div", { key: "head", "data-wk": "adhead", style: { textAlign: "center", padding: "14px 0 22px" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".4em" } }, flat(ad.cat || "代言")),
          h("div", { style: { fontSize: k.FS(28), fontWeight: 700, letterSpacing: ".18em", margin: "6px 0 4px", fontFamily: k.SERIF || "inherit" } }, TX(ad.brand)),
          h("div", { style: { fontSize: k.FS(12.5), color: th.sub } }, (ad.product ? flat(ad.product) + " · " : "") + name + " 代言")),
        ad.shots.map((x, i) => x.done ? h("div", { key: i, "data-wk": "adshot", "data-i": i, style: { marginBottom: 34 } },
          // 一张广告海报：图铺满，品牌压在上面，广告语和一行小字压在下面
          h("div", { style: { position: "relative", borderRadius: 4, overflow: "hidden", background: "#111", boxShadow: "0 20px 40px -24px " + th.glow, minHeight: x.done.key ? 0 : 200 } },
            x.done.key ? h(Img, { k: x.done.key, wk: "adimg" }) : null,
            h("div", { style: { position: "absolute", left: 0, right: 0, top: 0, padding: "14px 16px", textAlign: "center", color: "#fff", fontSize: k.FS(17), fontWeight: 700, letterSpacing: ".22em", textShadow: "0 1px 6px rgba(0,0,0,.45)", fontFamily: k.SERIF || "inherit" } }, flat(ad.brand)),
            h("div", { "data-wk": "adcopy", style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 16px 14px", background: "linear-gradient(transparent, rgba(0,0,0,.55))", color: "#fff" } },
              h("div", { style: { fontSize: k.FS(18), fontWeight: 600, lineHeight: 1.4, fontFamily: k.SERIF || "inherit" } }, TX(x.done.headline)),
              x.done.copy ? h("div", { style: { fontSize: k.FS(11), opacity: .85, marginTop: 6, lineHeight: 1.5 } }, TX(x.done.copy)) : null)),
          x.done.blurb ? h("div", { "data-wk": "adblurb", style: { margin: "14px 2px 0", padding: "12px 14px", borderLeft: "2px solid " + th.accent, fontSize: k.FS(12.5), lineHeight: 1.75, color: th.ink } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".3em", marginBottom: 4 } }, flat(ad.product || ad.brand)), TX(x.done.blurb)) : null,
          x.done.bts ? h("div", { "data-wk": "adbts", style: { margin: "14px 4px 0", padding: "14px 16px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.6deg)", boxShadow: "0 12px 22px -16px rgba(0,0,0,.5)", fontFamily: k.HAND, fontSize: k.FS(15.5), lineHeight: 1.7, whiteSpace: "pre-wrap" } },
            h("div", { style: { fontFamily: "inherit", fontSize: k.FS(11), color: "#a08a76", letterSpacing: ".2em", marginBottom: 6 } }, "片场"), TX(x.done.bts)) : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 10, flexWrap: "wrap" } },
            btn(busy === "img:" + i || busy === "shot:" + i + ":img" ? "在拍…" : x.done.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!x.done.key)(i), "reshoot", !!busy),
            btn(String(busy).indexOf("shot:" + i + ":") === 0 ? "在重来…" : "这张整张重来", () => shootAt(i), "redo", !!busy),
            x.done.key ? btn("存成海报", () => savePoster(x), "saveposter") : null)) : null),
        ad.wrap && ad.wrap.interview && (ad.wrap.interview.lede || (ad.wrap.interview.qa || []).length) ? h("div", { key: "iv", "data-wk": "adinterview", style: { margin: "6px 0 24px", padding: "22px 18px 10px", background: "#fff", border: "1px solid " + th.line } },
          h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".4em", marginBottom: 6 } }, "代言人访谈"),
          h("div", { style: { fontSize: k.FS(19), fontWeight: 700, letterSpacing: ".06em", marginBottom: 10, fontFamily: k.SERIF || "inherit" } }, flat(ad.brand) + " × " + name),
          ad.wrap.interview.lede ? h("div", { style: { fontSize: k.FS(13), lineHeight: 1.85, color: th.sub, marginBottom: 14 } }, TX(ad.wrap.interview.lede)) : null,
          (ad.wrap.interview.qa || []).map((q, j) => h("div", { key: j, style: { marginBottom: 14 } },
            h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, color: th.ink, marginBottom: 4 } }, "—— " + flat(q.q)),
            h("div", { style: { fontSize: k.FS(13.5), lineHeight: 1.8 } }, TX(q.a))))) : null,
        ad.wrap ? h("div", { key: "wrap", "data-wk": "adwrap", style: { margin: "6px 4px 26px", padding: "24px 20px 20px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, boxShadow: "0 18px 34px -18px rgba(0,0,0,.45)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, "收工以后"),
          (ad.wrap.notes || []).map((n, j) => h("div", { key: j, style: { marginTop: j ? 20 : 0 } }, TX(n.text), h("div", { style: { textAlign: "right", marginTop: 8 } }, "—— " + n.who)))) : null,
        ad.shots.some(x => x.done) ? null : empty(name + " 在化妆间，点下面拍第一张"),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, btn("删掉这一季代言", del, "delad"))
      ], next >= 0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, String(busy).indexOf("shot:") === 0 ? (String(busy).split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一张…（写好先存）") : "下一张：" + flat(ad.shots[next].idea).slice(0, 24)),
          big(String(busy).indexOf("shot:") === 0 ? "在拍…" : "拍这一张", () => shootAt(next), "shoot", !!busy))
        : !ad.wrap ? big(busy === "wrap" ? "在收工…" : "收工", wrap, "wrap", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一季拍完了"));
    }

    return page("代言广告", props.onBack, [
      h("div", { key: "hero", "data-wk": "adhero", style: { margin: "4px 0 22px", padding: "34px 20px 26px", borderRadius: 4, textAlign: "center", background: "#141414", color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "#d6c3a1", letterSpacing: ".5em", marginBottom: 8 } }, "代 言 人"),
        h("div", { style: { fontSize: k.FS(28), fontWeight: 700, letterSpacing: ".16em", fontFamily: k.SERIF || "inherit" } }, "TA 接了个代言"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.8)", lineHeight: 1.75, marginTop: 12 } }, "一季品牌广告大片，一张一张拍。", h("br"), "每张印着品牌和广告语，片场的事写给你。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(214,195,161,.5)", color: "#d6c3a1", fontSize: k.FS(11) } }, "谈代言一次 · 每张一次（一张图） · 收工一次")),
      list.length ? list.map(t => { const s0 = t.shots.find(x => x.done && x.done.key), n = t.shots.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "aditem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, borderRadius: 4, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fff" } },
          h("div", { style: { width: 78, flexShrink: 0, background: "#141414", position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 3 } }, flat(t.cat || "代言")),
            h("div", { style: { fontSize: k.FS(16.5), fontWeight: 700, letterSpacing: ".08em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.brand)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.ids || []).map(nameOf).join(" · ") + " · " + flat(t.title))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            t.wrap ? h("div", { style: { fontSize: k.FS(13), fontWeight: 700, color: th.accent } }, "收工")
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "/ " + t.shots.length + " 张")])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着谈上次没开拍的代言" : "接一个代言", () => setDraft(loadDraft() || blank()), "new"));
  }

  // 时装周（她 2026-12-04「继续吧」）：挑谁走秀、写一句想走什么秀（或者让TA自己定）→ 排出哪家、哪一季、哪座城、秀名、主题、每人一套上台造型 →
  //   四站固定：走台、后台、街拍、杂志内页；每站先写字存下、再出图
  const FASHION_ZH = [["runway", "走台", "秀场 T 台"], ["backstage", "后台", "开秀之前"], ["street", "街拍", "散场以后"], ["mag", "杂志内页", "这一季的人像"]];
  function CameraFashion(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camFashion";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_fashionDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || String(v.house || "").trim()));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "fashionpage", card: "fashioncard", btn: "fashionbtn" }, "fashion");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    const blank = () => ({ ids: [], brief: "", house: "", season: "", city: "", title: "", theme: "", looks: [] });
    const btn = (label, on, part, dis) => h("button", { "data-wk": "fashionbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [];
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!ids.some(x => x !== "me")) { toast("先挑谁走秀"); return; } setBusy("plan");
        try { const p = await props.onFashionPlan(ids.filter(x => x !== "me"), d.brief, ids.indexOf("me") >= 0); if (!p.house) throw new Error("没想出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const go = () => {
        if (!ids.some(x => x !== "me") || !String(d.house || "").trim()) { toast("至少一个人、一个品牌"); return; }
        const t = { id: "fw_" + Date.now().toString(36), ts: Date.now(), ids: ids.filter(x => x !== "me"), meIn: ids.indexOf("me") >= 0, brief: d.brief, house: d.house, season: d.season || "", city: d.city || "", title: String(d.title || "").trim() || d.house, theme: d.theme || "", looks: (d.looks || []).filter(x => String(x.look || "").trim()), stages: FASHION_ZH.map(() => ({ done: null })) };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const field = (label, v, key, ph, rows) => h("div", { style: { display: "flex", alignItems: "flex-start", gap: 10, padding: "6px 0", borderTop: "1px solid " + th.line } },
        h("span", { style: { width: 52, flexShrink: 0, fontSize: k.FS(12), color: th.sub, paddingTop: 8 } }, label),
        h("div", { style: { flex: 1, minWidth: 0 } }, inp(v, x => set({ [key]: x }), ph, key, rows || 1)));
      const planned = String(d.house || "").trim();
      return page("时装周", () => setDraft(null), [
        card("who", "谁走秀", "一个人，或者几个人一起；点上你就是你也在里面", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "fashionone" })),
        card("brief", "走什么秀", "品牌、风格、一个感觉都行，也可以空着让TA自己定", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在排…" : planned ? "重新排一场" : "让TA排一场秀", plan, "plan", busy),
            h(ClearDraft, { th, wk: "fashionbtn", show: ids.length || planned || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(Object.assign(blank(), { ids: [] })); } })))),
        planned ? card("show", "这一场", "都能改", h("div", null,
          field("品牌", d.house, "house", "品牌或设计师"), field("哪一季", d.season, "season", "春夏、秋冬……"), field("城市", d.city, "city", "巴黎、米兰……"), field("秀名", d.title, "title", "这场秀叫什么"), field("主题", d.theme, "theme", "这场秀讲什么", 2))) : null,
        planned ? card("looks", "上台造型", "走台和杂志内页穿这套，后台是还没换好的样子，街拍是秀后自己的衣服", h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
          ids.map(id => { const nm = nameOf(id), ls = d.looks || [], q = ls.findIndex(x => x.who && (x.who.indexOf(nm) >= 0 || nm.indexOf(x.who) >= 0)), look = q >= 0 ? ls[q].look : "";
            return h("div", { key: id, "data-wk": "fashionlook" }, h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, marginBottom: 2 } }, nm),
              inp(look, v => set({ looks: q >= 0 ? ls.map((x, z) => z === q ? Object.assign({}, x, { look: v }) : x) : ls.concat([{ who: nm, look: v }]) }), "穿什么（空着就照这场秀配）", "look", 2)); }))) : null
      ], big("开秀", go, "go", !ids.length || !planned));
    }

    const fw = list.find(t => t.id === openId);
    if (fw) {
      const ids = fw.ids || [], name = ids.map(nameOf).join("、"), next = fw.stages.findIndex(x => !x.done);
      const patch = fn => put(loadL(KEY).map(t => t.id === fw.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === fw.id) || fw;
      const shootImg = async at => {
        const blob = await props.onFashionReshoot(fresh(), at), key = await putImg("img_fw_", blob); let old = null;
        patch(t => Object.assign({}, t, { stages: t.stages.map((x, i) => { if (i !== at || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const shootAt = async at => {
        const old = fw.stages[at]; if (busy || !old) return; let step = "写";
        try {
          setBusy("st:" + at + ":text");
          const r = await props.onFashionStage(fw, at);
          patch(t => Object.assign({}, t, { stages: t.stages.map((x, i) => i === at ? { done: Object.assign({ key: "", ts: Date.now() }, r) } : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollToItem("fashionstage", at);
          step = "图"; setBusy("st:" + at + ":img"); await shootImg(at);
        } catch (e) { busyErr(toast, step === "写" ? "这一站没走成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      const reshoot = async at => { if (busy) return; setBusy("img:" + at); try { await shootImg(at); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const del = () => confirmDo("删掉这一场秀？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(fw.stages.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== fw.id)); setOpenId(null); });
      return page(TX(fw.title), () => setOpenId(null), [
        h("div", { key: "head", "data-wk": "fashionhead", style: { textAlign: "center", padding: "14px 0 22px" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".4em" } }, [fw.season, fw.city].filter(Boolean).map(flat).join(" · ") || "时装周"),
          h("div", { style: { fontSize: k.FS(28), fontWeight: 800, letterSpacing: ".14em", margin: "6px 0 4px", fontFamily: k.SERIF || "inherit" } }, TX(fw.house)),
          h("div", { style: { fontSize: k.FS(12.5), color: th.sub } }, "「" + flat(fw.title) + "」 · " + name),
          fw.theme ? h("div", { style: { fontSize: k.FS(12), color: th.sub, marginTop: 8, lineHeight: 1.6 } }, TX(fw.theme)) : null),
        fw.stages.map((x, i) => { const Z = FASHION_ZH[i]; if (!x.done || !Z) return null; const dn = x.done, mag = Z[0] === "mag";
          return h("div", { key: i, "data-wk": "fashionstage", "data-part": Z[0], "data-i": i, style: { marginBottom: 36 } },
            h("div", { style: { display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 } },
              h("span", { style: { fontSize: k.FS(22), fontWeight: 800, color: th.accent } }, String(i + 1).padStart(2, "0")),
              h("span", { style: { fontSize: k.FS(16), fontWeight: 700, letterSpacing: ".1em" } }, Z[1]),
              h("span", { style: { fontSize: k.FS(11.5), color: th.sub } }, Z[2])),
            h("div", { style: { position: "relative", borderRadius: mag ? 0 : 4, overflow: "hidden", background: "#222", minHeight: dn.key ? 0 : 200, boxShadow: "0 20px 40px -24px " + th.glow } },
              dn.key ? h(Img, { k: dn.key, wk: "fashionimg" }) : null,
              mag && dn.text ? h("div", { "data-wk": "fashionmagtitle", style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 16px 14px", background: "linear-gradient(transparent, rgba(0,0,0,.55))", color: "#fff", fontSize: k.FS(20), fontWeight: 700, lineHeight: 1.35, fontFamily: k.SERIF || "inherit" } }, TX(dn.text)) : null),
            mag && dn.lede ? h("div", { "data-wk": "fashionlede", style: { marginTop: 14, fontSize: k.FS(13), lineHeight: 1.85, color: th.sub } }, TX(dn.lede)) : null,
            !mag && dn.text ? h("div", { "data-wk": "fashiontext", style: Z[0] === "backstage"
                ? { margin: "14px 4px 0", padding: "14px 16px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.6deg)", boxShadow: "0 12px 22px -16px rgba(0,0,0,.5)", fontFamily: k.HAND, fontSize: k.FS(15.5), lineHeight: 1.7, whiteSpace: "pre-wrap" }
                : { marginTop: 12, fontSize: k.FS(13.5), lineHeight: 1.7, color: th.ink, borderLeft: "3px solid " + th.accent, paddingLeft: 12 } },
              Z[0] === "runway" ? h("div", { style: { fontSize: k.FS(10.5), color: th.sub, letterSpacing: ".2em", marginBottom: 4 } }, "秀评") : null, TX(dn.text)) : null,
            Z[0] === "street" && dn.caption ? h("div", { "data-wk": "fashioncaption", style: { marginTop: 8, fontSize: k.FS(12.5), lineHeight: 1.75, color: th.sub } }, TX(dn.caption)) : null,
            Z[0] === "backstage" && dn.bts ? h("div", { "data-wk": "fashionbts", style: { marginTop: 14, fontSize: k.FS(12.5), lineHeight: 1.75, color: th.sub } },
              h("div", { style: { fontSize: k.FS(10.5), letterSpacing: ".2em", marginBottom: 4, color: th.accent } }, "后台花絮"), TX(dn.bts)) : null,
            mag && (dn.qa || []).length ? h("div", { "data-wk": "fashionqa", style: { marginTop: 14, padding: "16px 16px 6px", background: "#fff", border: "1px solid " + th.line } },
              dn.qa.map((q, j) => [h("div", { key: j, style: { marginBottom: 12 } },
                h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, color: th.accent, marginBottom: 3 } }, "问　" + flat(q.q)),
                h("div", { style: { fontSize: k.FS(13.5), lineHeight: 1.7 } }, TX(q.a))),
                // 拎出来的那一句：排在第二问后面，像杂志版面上的大字引语
                j === 1 && dn.pull ? h("div", { key: "pull", "data-wk": "fashionpull", style: { margin: "6px 0 18px", padding: "10px 0", borderTop: "2px solid " + th.ink, borderBottom: "1px solid " + th.line, fontSize: k.FS(19), fontWeight: 700, lineHeight: 1.45, fontFamily: k.SERIF || "inherit" } }, "「" + flat(dn.pull) + "」") : null])) : null,
            h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 10, flexWrap: "wrap" } },
              btn(busy === "img:" + i || busy === "st:" + i + ":img" ? "在拍…" : dn.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!dn.key)(i), "reshoot", !!busy),
              btn(String(busy).indexOf("st:" + i + ":") === 0 ? "在重来…" : "这一站重来", () => shootAt(i), "redo", !!busy),
              dn.key ? btn("存到手机", () => saveKey(dn.key, "时装周-" + flat(fw.house) + "-" + Z[1], toast), "save") : null)); }),
        fw.stages.some(x => x.done) ? null : empty(name + " 在候场，点下面上台"),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, btn("删掉这一场秀", del, "delfashion"))
      ], next >= 0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, String(busy).indexOf("st:") === 0 ? (String(busy).split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一站…（写好先存）") : "下一站：" + FASHION_ZH[next][1]),
          big(String(busy).indexOf("st:") === 0 ? "在拍…" : FASHION_ZH[next][1], () => shootAt(next), "shoot", !!busy))
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一场秀走完了"));
    }

    return page("时装周", props.onBack, [
      h("div", { key: "hero", "data-wk": "fashionhero", style: { margin: "4px 0 22px", padding: "34px 20px 26px", textAlign: "center", background: "#111", color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "#f0cfd2", letterSpacing: ".5em", marginBottom: 8 } }, "时 装 周"),
        h("div", { style: { fontSize: k.FS(28), fontWeight: 800, letterSpacing: ".14em", fontFamily: k.SERIF || "inherit" } }, "TA 走一场秀"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.8)", lineHeight: 1.75, marginTop: 12 } }, "走台、后台、街拍、杂志内页，", h("br"), "一场秀从上台拍到上杂志。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(240,207,210,.5)", color: "#f0cfd2", fontSize: k.FS(11) } }, "排秀一次 · 每站一次（一张图），一共四站")),
      list.length ? list.map(t => { const s0 = t.stages.find(x => x.done && x.done.key), n = t.stages.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "fashionitem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fff" } },
          h("div", { style: { width: 78, flexShrink: 0, background: "#111", position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 3 } }, [t.season, t.city].filter(Boolean).map(flat).join(" · ") || "时装周"),
            h("div", { style: { fontSize: k.FS(16.5), fontWeight: 800, letterSpacing: ".06em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.house)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.ids || []).map(nameOf).join(" · ") + " · " + flat(t.title))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            h("div", { style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { style: { fontSize: k.FS(10.5), color: th.sub } }, "/ 4 站"))); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着排上次没开的秀" : "走一场秀", () => setDraft(loadDraft() || blank()), "new"));
  }

  // 月历写真（她 2026-12-04「继续吧」）：挑谁拍、挑哪一年 → 排出十二个月各一个主题（都能改）→ 一个月一个月拍：先写字存下、再出图；
  //   一页像真的台历：上面写真，下面月份、那一句、日期格（他圈的那几天画圈带小注），能存成一页月历
  // 月历上的英文月份是月历本身的样子，她要留着（2026-12-05「喂！月历可以有英文」），不算英文标题
  const MONTH_EN = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
  const calCells = (y, m) => { const first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), out = []; for (let i = 0; i < first; i++) out.push(0); for (let d = 1; d <= n; d++) out.push(d); return out; };
  function CalGrid({ year, m, marks, th, k }) {
    const mk = {}; (marks || []).forEach(x => { mk[x.day] = x.note || ""; });
    return h("div", { "data-wk": "calgrid", style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", rowGap: 4, textAlign: "center", marginTop: 10 } },
      "日一二三四五六".split("").map((w, i) => h("div", { key: "w" + i, style: { fontSize: k.FS(10.5), color: i === 0 ? th.accent : th.sub, paddingBottom: 4 } }, w)),
      calCells(year, m).map((d, i) => h("div", { key: i, style: { position: "relative", minHeight: 30, fontSize: k.FS(13), color: i % 7 === 0 ? th.accent : th.ink, fontVariantNumeric: "tabular-nums" } },
        d ? h("span", { style: { display: "inline-block", width: 26, height: 26, lineHeight: "26px", borderRadius: 13, border: d in mk ? "1.5px solid " + th.accent : "none" } }, d) : null,
        d && mk[d] ? h("div", { style: { fontSize: k.FS(8.5), color: th.accent, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, flat(mk[d])) : null)));
  }
  async function calPageBlob(imgKey, year, m, line, marks) {
    const k = K(), blob = typeof idbImgGet === "function" ? await idbImgGet(imgKey) : null; if (!blob) throw new Error("这张图找不到了");
    const u = URL.createObjectURL(blob), im = await k.loadImg(u); URL.revokeObjectURL(u); if (!im) return blob;
    const W = im.naturalWidth, ph = im.naturalHeight, pad = Math.round(W * 0.06), cell = (W - pad * 2) / 7, rows = Math.ceil(calCells(year, m).length / 7);
    const lfs = Math.round(W * 0.032), ctx0 = document.createElement("canvas").getContext("2d"); ctx0.font = lfs + "px 'Songti SC','Noto Serif SC',serif";
    const lineRows = line ? k.wrap(ctx0, flat(line), W - pad * 2) : [];
    const H = ph + pad + W * 0.12 + lineRows.length * lfs * 1.6 + pad * 0.6 + cell * 0.6 + rows * cell * 0.85 + pad;
    const cv = document.createElement("canvas"), ctx = cv.getContext("2d"); cv.width = W; cv.height = Math.round(H);
    ctx.fillStyle = "#fffdf8"; ctx.fillRect(0, 0, W, cv.height); ctx.drawImage(im, 0, 0);
    let y = ph + pad; ctx.fillStyle = "#6f8ea6"; ctx.textBaseline = "top";
    ctx.font = "700 " + Math.round(W * 0.1) + "px 'Didot','Bodoni 72',serif"; ctx.fillText(String(m + 1).padStart(2, "0"), pad, y);
    ctx.font = Math.round(W * 0.026) + "px 'Didot','Bodoni 72',serif"; ctx.textAlign = "right"; ctx.fillText(MONTH_EN[m] + "  " + year, W - pad, y + W * 0.06); ctx.textAlign = "left";
    y += W * 0.12; ctx.fillStyle = "#2a333b"; ctx.font = lfs + "px 'Songti SC','Noto Serif SC',serif"; lineRows.forEach(r => { ctx.fillText(r, pad, y); y += lfs * 1.6; });
    y += pad * 0.6; ctx.textAlign = "center"; ctx.font = Math.round(cell * 0.28) + "px 'PingFang SC',sans-serif";
    "日一二三四五六".split("").forEach((w, i) => { ctx.fillStyle = i === 0 ? "#6f8ea6" : "#8d97a1"; ctx.fillText(w, pad + cell * (i + .5), y); });
    y += cell * 0.6; const mk = {}; (marks || []).forEach(x => { mk[x.day] = x.note || ""; });
    calCells(year, m).forEach((d, i) => { if (!d) return; const cx = pad + cell * (i % 7 + .5), cy = y + Math.floor(i / 7) * cell * 0.85;
      ctx.fillStyle = i % 7 === 0 ? "#6f8ea6" : "#2a333b"; ctx.font = Math.round(cell * 0.34) + "px 'Helvetica Neue',sans-serif"; ctx.fillText(String(d), cx, cy);
      if (d in mk) { ctx.strokeStyle = "#6f8ea6"; ctx.lineWidth = Math.max(2, W * 0.003); ctx.beginPath(); ctx.arc(cx, cy + cell * 0.17, cell * 0.3, 0, Math.PI * 2); ctx.stroke();
        if (mk[d]) { ctx.fillStyle = "#6f8ea6"; ctx.font = Math.round(cell * 0.18) + "px 'PingFang SC',sans-serif"; ctx.fillText(flat(mk[d]).slice(0, 6), cx, cy + cell * 0.5); } } });
    return await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("没存下来")), "image/jpeg", 0.92));
  }
  function CameraCalendar(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camCal";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [view, setView] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_calDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || (v.months || []).some(x => String(x.theme || "").trim())));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, pill, big, small, page, inp, empty, th } = k.makeUI({ page: "calpage", card: "calcard", btn: "calbtn" }, "cal");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    const y0 = new Date().getFullYear(), defYear = new Date().getMonth() >= 9 ? y0 + 1 : y0;
    const blank = () => ({ ids: [], brief: "", year: defYear, title: "", months: [] });
    const [, bump] = useState(0);
    const hungId = () => { try { return (typeof loadJSON === "function" ? loadJSON("x_calHang", "") : "") || ""; } catch (e) { return ""; } };
    const setHung = id => { try { if (typeof saveJSON === "function") saveJSON("x_calHang", id); } catch (e) {} bump(x => x + 1); };
    const btn = (label, on, part, dis) => h("button", { "data-wk": "calbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [], months = d.months || [];
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!ids.some(x => x !== "me")) { toast("先挑谁来拍"); return; } setBusy("plan");
        try { const p = await props.onCalPlan(ids.filter(x => x !== "me"), d.brief, d.year || defYear, ids.indexOf("me") >= 0); if (!p.months.some(x => x.theme)) throw new Error("没想出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const setM = (i, v) => { const ms = months.length ? months.slice() : Array.from({ length: 12 }, () => ({ theme: "" })); ms[i] = { theme: v }; set({ months: ms }); };
      const go = () => {
        if (!ids.some(x => x !== "me")) { toast("先挑谁来拍"); return; }
        const t = { id: "cal_" + Date.now().toString(36), ts: Date.now(), ids: ids.filter(x => x !== "me"), meIn: ids.indexOf("me") >= 0, brief: d.brief, year: d.year || defYear, title: String(d.title || "").trim() || (d.year || defYear) + " 月历", months: Array.from({ length: 12 }, (_, i) => ({ theme: (months[i] || {}).theme || "", done: null })) };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id); setView(0);
      };
      return page("月历写真", () => setDraft(null), [
        card("who", "谁来拍", "一个人，或者几个人一起；点上你就是你也在里面", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "calone" })),
        card("year", "哪一年", null, h("div", { style: { display: "flex", gap: 8 } }, [y0, y0 + 1].map(y => pill(y + " 年", (d.year || defYear) === y, () => set({ year: y }), "y" + y)))),
        card("brief", "想拍成什么样", "一个感觉、一个调子都行，也可以空着", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在排…" : months.length ? "重新排十二个月" : "让TA排十二个月", plan, "plan", busy),
            h(ClearDraft, { th, wk: "calbtn", show: ids.length || months.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(Object.assign(blank(), { ids: [] })); } })))),
        months.length ? card("months", "十二个月", "每个月拍什么，都能改；空着的那个月就照季节来", h("div", null,
          h("input", { "data-wk": "caltitle", value: d.title || "", placeholder: "这本月历叫什么", onChange: e => set({ title: e.target.value }), style: { display: "block", width: "100%", boxSizing: "border-box", margin: "2px 0 8px", padding: "6px 0", border: "none", borderBottom: "1px solid " + th.line, outline: "none", background: "transparent", color: th.ink, fontSize: k.FS(16), fontWeight: 700 } }),
          Array.from({ length: 12 }, (_, i) => h("div", { key: i, "data-wk": "calmonthrow", style: { display: "flex", gap: 8, alignItems: "flex-start", padding: "6px 0", borderTop: i ? "1px solid " + th.line : "none" } },
            h("span", { style: { width: 34, flexShrink: 0, fontSize: k.FS(13), fontWeight: 700, color: th.accent, paddingTop: 6 } }, (i + 1) + "月"),
            h("div", { style: { flex: 1, minWidth: 0 } }, inp((months[i] || {}).theme || "", v => setM(i, v), "这个月拍什么", "theme", 1)))))) : null
      ], big("开拍", go, "go", !ids.length));
    }

    const cal = list.find(t => t.id === openId);
    if (cal) {
      const ids = cal.ids || [], name = ids.map(nameOf).join("、"), at = view == null ? Math.max(0, cal.months.findIndex(x => !x.done)) : view, cur = cal.months[at] || {};
      const patch = fn => put(loadL(KEY).map(t => t.id === cal.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === cal.id) || cal;
      const shootImg = async i => {
        const blob = await props.onCalReshoot(fresh(), i), key = await putImg("img_cal_", blob); let old = null;
        patch(t => Object.assign({}, t, { months: t.months.map((x, j) => { if (j !== i || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const shootAt = async i => {
        const old = cal.months[i]; if (busy || !old) return; let step = "写";
        try {
          setBusy("m:" + i + ":text");
          const r = await props.onCalMonth(cal, i);
          patch(t => Object.assign({}, t, { months: t.months.map((x, j) => j === i ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          step = "图"; setBusy("m:" + i + ":img"); await shootImg(i);
        } catch (e) { busyErr(toast, step === "写" ? "这个月没拍成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      const reshoot = async i => { if (busy) return; setBusy("img:" + i); try { await shootImg(i); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const savePage = async i => { const x = cal.months[i]; try { const b = await calPageBlob(x.done.key, cal.year, i, x.done.line, x.done.marks); await saveBlob(b, "月历-" + cal.year + "-" + String(i + 1).padStart(2, "0")); } catch (e) { toast("没存下来：" + String(e && e.message || e).slice(0, 60)); } };
      const del = () => confirmDo("删掉这本月历？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(cal.months.map(x => x.done && x.done.key)); if (hungId() === cal.id) setHung(""); put(loadL(KEY).filter(t => t.id !== cal.id)); setOpenId(null); setView(null); });
      // 挂到 app 的日历上（她 2026-12-04）：同一时间只挂一本；日历月视图和主屏日历组件读同一个 x_calHang（components.js calHungMonth）
      const hungNow = hungId() === cal.id;
      const dn = cur.done, b0 = String(busy);
      return page(TX(cal.title), () => { setOpenId(null); setView(null); }, [
        // 十二个月一排小格：拍过的实心，点哪个看哪个
        h("div", { key: "tabs", "data-wk": "calmonths", style: { display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, margin: "4px 0 16px" } },
          cal.months.map((x, i) => h("button", { key: i, "data-wk": "calbtn", "data-part": "month", "data-on": i === at ? "1" : "0", onClick: () => setView(i),
            style: { padding: "7px 0", borderRadius: 8, border: "1px solid " + (i === at ? th.accent : th.line), background: i === at ? th.accent : x.done ? th.soft : "transparent", color: i === at ? "#fff" : x.done ? th.accent : th.sub, fontSize: k.FS(12.5), fontWeight: 700 } }, (i + 1) + "月"))),
        h("div", { key: "pg", "data-wk": "calpageview", style: { background: "#fffdf8", border: "1px solid " + th.line, boxShadow: "0 18px 34px -22px " + th.glow, padding: "0 0 16px" } },
          dn && dn.key ? h(Img, { k: dn.key, wk: "calimg" }) : h("div", { style: { aspectRatio: "3 / 4", background: th.soft, display: "flex", alignItems: "center", justifyContent: "center", color: th.sub, fontSize: k.FS(12.5), padding: 20, textAlign: "center" } }, dn ? "这张图还没出来" : (cur.theme ? flat(cur.theme) : "照这个月的季节来拍")),
          h("div", { style: { padding: "14px 16px 0" } },
            h("div", { style: { display: "flex", alignItems: "baseline", justifyContent: "space-between" } },
              h("span", { style: { fontSize: k.FS(40), fontWeight: 700, color: th.accent, lineHeight: 1, fontFamily: k.SERIF || "inherit" } }, String(at + 1).padStart(2, "0")),
              h("span", { style: { fontSize: k.FS(11), color: th.sub, letterSpacing: ".2em" } }, MONTH_EN[at] + "  " + cal.year)),
            dn && dn.line ? h("div", { "data-wk": "calline", style: { marginTop: 10, fontSize: k.FS(14), lineHeight: 1.7, fontFamily: k.SERIF || "inherit" } }, TX(dn.line)) : null,
            h(CalGrid, { year: cal.year, m: at, marks: dn && dn.marks, th, k }))),
        dn ? h("div", { key: "act", style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 10, flexWrap: "wrap" } },
          btn(busy === "img:" + at || b0 === "m:" + at + ":img" ? "在拍…" : dn.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!dn.key)(at), "reshoot", !!busy),
          btn(b0.indexOf("m:" + at + ":") === 0 ? "在重来…" : "这个月重来", () => shootAt(at), "redo", !!busy),
          dn.key ? btn("存成这一页月历", () => savePage(at), "savepage") : null) : null,
        h("div", { key: "hang", "data-wk": "calhang", style: { margin: "22px 0 0", padding: "12px 14px", border: "1px solid " + th.line, background: hungNow ? th.soft : "transparent", display: "flex", alignItems: "center", gap: 10 } },
          h("div", { style: { flex: 1, minWidth: 0, fontSize: k.FS(12), color: th.sub, lineHeight: 1.6 } }, hungNow ? "挂在日历上了：日历和主屏日历组件翻到 " + cal.year + " 年拍过的月份，就铺那个月的写真" : "挂到 app 的日历上：翻到 " + cal.year + " 年拍过的月份，日历和主屏日历组件就铺那个月的写真，TA 圈的日子也画上"),
          btn(hungNow ? "撤下来" : "挂到日历上", () => { setHung(hungNow ? "" : cal.id); toast(hungNow ? "从日历上撤下来了" : "挂上了，去日历看看"); }, "hang")),
        h("div", { key: "del", style: { textAlign: "center", marginTop: 26 } }, btn("删掉这本月历", del, "delcal"))
      ], !dn ? big(b0.indexOf("m:" + at + ":") === 0 ? (b0.split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一页…") : "拍 " + (at + 1) + " 月", () => shootAt(at), "shoot", !!busy)
        : cal.months.some(x => !x.done) ? big("去下一个没拍的月", () => setView(cal.months.findIndex(x => !x.done)), "next")
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "十二个月都拍完了"));
    }

    return page("月历写真", props.onBack, [
      h("div", { key: "hero", "data-wk": "calhero", style: { margin: "4px 0 22px", padding: "34px 20px 26px", textAlign: "center", background: "#6f8ea6", color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "#dfe8ef", letterSpacing: ".5em", marginBottom: 8 } }, "月 历"),
        h("div", { style: { fontSize: k.FS(28), fontWeight: 700, letterSpacing: ".14em", fontFamily: k.SERIF || "inherit" } }, "TA 的十二个月"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.85)", lineHeight: 1.75, marginTop: 12 } }, "一月一张写真，跟着季节走。", h("br"), "TA 在日子上圈了几天，每页都能存成真的月历。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(223,232,239,.5)", color: "#dfe8ef", fontSize: k.FS(11) } }, "排一次 · 每个月一次（一张图）")),
      list.length ? list.map(t => { const s0 = t.months.find(x => x.done && x.done.key), n = t.months.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "calitem", onClick: () => { setOpenId(t.id); setView(null); }, className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fffdf8" } },
          h("div", { style: { width: 78, flexShrink: 0, background: th.accent, position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 3 } }, t.year + " 年"),
            h("div", { style: { fontSize: k.FS(16.5), fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3 } }, (t.ids || []).map(nameOf).join(" · "))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            h("div", { style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { style: { fontSize: k.FS(10.5), color: th.sub } }, "/ 12 月"))); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着排上次没开拍的月历" : "做一本月历", () => setDraft(loadDraft() || blank()), "new"));
  }

  // 进画（她 2026-12-04「做吧」）：挑谁进去、写一句想进哪种画（或者让TA挑）→ 排出几幅名画（画名、画家、画风，都能改）→
  //   一幅一幅进：先写字存下、再出图（那幅画的画风）；一幅一页：画框里的图、一张展签、在画里碰到了什么、写给你的一句、从哪儿出去 → 走出画廊写一封信
  // 进画和入书共用这一页（她 2026-12-04「入书可以」）：说法、颜色、画框换一套
  const PAINT_CFG = { kind: "paint", zh: "进画", verb: "画", KEY: "x_camPaint", draftKey: "x_paintDraft", theme: "paint", idp: "pt_", imgp: "img_paint_", unit: "幅", what: "画", byZh: "画家", styleZh: "画风（流派、笔触、色调）", styleSub: "画风照每一幅",
    briefT: "想进哪种画", briefSub: "一位画家、一个流派、一种感觉都行，也可以空着让TA挑", defTitle: "画里走一趟", outTab: "出口", wrapT: "走出画廊以后", wrapBtn: "走出画廊", doneT: "出来了", newT: "进一趟画",
    heroBg: "#251f2c", heroK: "画 廊", heroT: "TA 掉进了画里", hero1: "一幅接一幅走过去，每一幅都是那幅画的画风。", hero2: "在画里碰到的事、写给你的一句，都挂在展签旁边。", cost: "挑画一次 · 每幅一次（一张图） · 出画廊一次", thumbBg: "#8a6d38",
    frame: { padding: 12, background: "#8a6d38", boxShadow: "inset 0 0 0 3px #c7a45c, inset 0 0 0 9px #6e5428, 0 22px 40px -22px rgba(0,0,0,.8)" } };
  // 入书：一页书——米黄纸边、一道书脊的阴影，不是画框
  //   一本书几章（她 2026-12-04「为啥是五本而不是一本选五个情节」）：rooms 是几章，painting＝这一章是书里的哪一幕；书名、作者、画法、成了谁记在整趟上
  const BOOK_CFG = { kind: "book", zh: "入书", verb: "拍", KEY: "x_camBook", draftKey: "x_bookDraft", theme: "book", idp: "bk_", imgp: "img_book_", unit: "章", what: "", byZh: "作者", styleZh: "画法", styleSub: "按书里的先后走，每章一张剧照",
    briefT: "想进哪本书", briefSub: "点名一本书，或者说一类故事，也可以空着让TA挑", defTitle: "书里走一趟", outTab: "合上", wrapT: "合上书以后", wrapBtn: "合上书", doneT: "合上了", newT: "进一趟书",
    heroBg: "#4a3a31", heroK: "书 页", heroT: "TA 掉进了书里", hero1: "掉进一本书里，一章一章走过去，结局可能被改掉。", hero2: "每章一张在书里那个世界拍的剧照，写给你的一句夹在书页里。", cost: "挑书一次 · 每章一次（一张图） · 合上书一次", thumbBg: "#e8dcc4",
    frame: { padding: 10, background: "#efe4cc", boxShadow: "inset 14px 0 18px -12px rgba(60,40,20,.45), 0 22px 40px -22px rgba(0,0,0,.7)", borderRadius: "2px 6px 6px 2px" } };
  function CameraBook(props) { return h(CameraPaint, Object.assign({}, props, { cfg: BOOK_CFG })); }
  function CameraPaint(props) {
    const C = props.cfg || PAINT_CFG, isBook = C.kind === "book";
    const k = K(), chars = props.characters || [], KEY = C.KEY;
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [view, setView] = useState(null);
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft(C.draftKey, v => Array.isArray(v.ids) && (String(v.brief || "").trim() || (v.rooms || []).length));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "paintpage", card: "paintcard", btn: "paintbtn" }, C.theme);
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    const blank = () => ({ ids: [], brief: "", title: "", rooms: [] });
    const btn = (label, on, part, dis) => h("button", { "data-wk": "paintbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);
    const cell = (v, on, ph, part, big2) => k.biWrap(v, on, (v, on) => h("textarea", { "data-wk": "paintfield", "data-part": part, value: v || "", rows: Math.max(1, Math.ceil(String(v || "").length / 22)), placeholder: ph, onChange: e => on(e.target.value), style: { display: "block", width: "100%", border: "none", outline: "none", resize: "none", lineHeight: 1.6, background: "transparent", color: big2 ? th.ink : th.sub, fontSize: k.FS(big2 ? 15.5 : 12), fontWeight: big2 ? 700 : 400, padding: "3px 0" } }));

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [], rooms = d.rooms || [];
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!ids.some(x => x !== "me")) { toast("先挑谁进去"); return; } setBusy("plan");
        try { const p = await props.onPaintPlan(ids.filter(x => x !== "me"), d.brief, C.kind, ids.indexOf("me") >= 0); if (!p.rooms.length) throw new Error("没挑出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没挑成")(e); } finally { setBusy(""); }
      };
      const setR = (i, p) => set({ rooms: rooms.map((x, j) => j === i ? Object.assign({}, x, p) : x) });
      const bookField = (label, key, ph) => h("div", { style: { display: "flex", alignItems: "center", gap: 10, padding: "4px 0", borderTop: "1px solid " + th.line } },
        h("span", { style: { width: 52, flexShrink: 0, fontSize: k.FS(12), color: th.sub } }, label), h("div", { style: { flex: 1, minWidth: 0 } }, cell(d[key], v => set({ [key]: v }), ph, key, key === "book")));
      const go = () => {
        const rs = rooms.filter(x => String(x.painting || "").trim()); if (!ids.some(x => x !== "me") || !rs.length) { toast("至少一个人、一" + C.unit + C.what); return; }
        if (isBook && !String(d.book || "").trim()) { toast("先写上是哪本书"); return; }
        const t = { id: C.idp + Date.now().toString(36), ts: Date.now(), kind: C.kind, ids: ids.filter(x => x !== "me"), meIn: ids.indexOf("me") >= 0, brief: d.brief, title: String(d.title || "").trim() || C.defTitle, rooms: rs.map(x => ({ painting: x.painting, artist: x.artist || "", style: x.style || "", done: null })), wrap: null };
        if (isBook) Object.assign(t, { book: d.book, author: d.author || "", style: d.style || "", role: d.role || "" });
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id); setView(0);
      };
      return page(C.zh, () => setDraft(null), [
        card("who", "谁进去", "点上你就是跟着一起掉进去", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "paintone" })),
        card("brief", C.briefT, C.briefSub, h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在挑…" : isBook ? (rooms.length ? "重新挑一本" : "让TA挑一本书") : rooms.length ? "重新挑几" + C.unit : "让TA挑几" + C.unit + C.what, plan, "plan", busy),
            h(ClearDraft, { th, wk: "paintbtn", show: ids.length || rooms.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(Object.assign(blank(), { ids: [] })); } })))),
        isBook && (rooms.length || String(d.book || "").trim()) ? card("book", "这本书", "都能改", h("div", null,
          bookField("书名", "book", "哪本书"), bookField("作者", "author", "作者"), bookField("成了谁", "role", "在书里是什么人"))) : null,
        rooms.length ? card("rooms", isBook ? "几段情节" : "要进的几" + C.unit + C.what, rooms.length + " " + C.unit + "，一" + C.unit + "一站；" + C.styleSub, h("div", null,
          h("input", { "data-wk": "painttitle", value: d.title || "", placeholder: "这一趟叫什么", onChange: e => set({ title: e.target.value }), style: { display: "block", width: "100%", boxSizing: "border-box", margin: "2px 0 8px", padding: "6px 0", border: "none", borderBottom: "1px solid " + th.line, outline: "none", background: "transparent", color: th.ink, fontSize: k.FS(16), fontWeight: 700 } }),
          rooms.map((x, i) => h("div", { key: i, "data-wk": "paintroomrow", style: { display: "flex", gap: 8, alignItems: "flex-start", padding: "8px 0", borderTop: i ? "1px solid " + th.line : "none" } },
            h("span", { style: { width: 22, flexShrink: 0, fontSize: k.FS(13), fontWeight: 700, color: th.accent, paddingTop: 5 } }, String(i + 1).padStart(2, "0")),
            h("div", { style: { flex: 1, minWidth: 0 } }, isBook ? cell(x.painting, v => setR(i, { painting: v }), "这一章是书里的哪一幕", "painting", true)
              : [cell(x.painting, v => setR(i, { painting: v }), C.what + "名", "painting", true), cell(x.artist, v => setR(i, { artist: v }), C.byZh, "artist"), cell(x.style, v => setR(i, { style: v }), C.styleZh, "style")]),
            h("button", { "data-wk": "paintbtn", "data-part": "delroom", "aria-label": "删掉这一" + C.unit, onClick: () => set({ rooms: rooms.filter((_, q) => q !== i) }), style: { flexShrink: 0, border: "none", background: "transparent", color: th.sub, fontSize: k.FS(16), padding: "4px" } }, "×"))),
          h("button", { "data-wk": "paintbtn", "data-part": "addroom", onClick: () => set({ rooms: rooms.concat([{ painting: "", artist: "", style: "" }]) }), style: { width: "100%", padding: "8px 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一" + C.unit))) : null
      ], big("走进去", go, "go", !ids.some(x => x !== "me") || !rooms.some(x => String(x.painting || "").trim())));
    }

    const pt = list.find(t => t.id === openId);
    if (pt) {
      const ids = pt.ids || [], name = ids.map(nameOf).join("、") + (pt.meIn ? "和你" : ""), next = pt.rooms.findIndex(x => !x.done);
      const at = view == null ? (next >= 0 ? next : pt.rooms.length - 1) : view, rm = pt.rooms[at] || {}, dn = rm.done, b0 = String(busy);
      const patch = fn => put(loadL(KEY).map(t => t.id === pt.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === pt.id) || pt;
      const shootImg = async i => {
        const blob = await props.onPaintReshoot(fresh(), i), key = await putImg(C.imgp, blob); let old = null;
        patch(t => Object.assign({}, t, { rooms: t.rooms.map((x, j) => { if (j !== i || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const enter = async i => {
        const old = pt.rooms[i]; if (busy || !old) return; let step = "写";
        try {
          setBusy("r:" + i + ":text"); setView(i);
          const r = await props.onPaintRoom(pt, i);
          patch(t => Object.assign({}, t, { rooms: t.rooms.map((x, j) => j === i ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollTopOf("paintpage");
          step = "图"; setBusy("r:" + i + ":img"); await shootImg(i);
        } catch (e) { busyErr(toast, step === "写" ? "这一" + C.unit + "没进成" : "图没" + C.verb + "成，字已经存好了，点底下「补" + C.verb + "」再试")(e); } finally { setBusy(""); }
      };
      const reshoot = async i => { if (busy) return; setBusy("img:" + i); try { await shootImg(i); } catch (e) { busyErr(toast, "没重" + C.verb + "成")(e); } finally { setBusy(""); } };
      const wrap = async () => { if (busy) return; setBusy("wrap"); try { const r = await props.onPaintWrap(pt); patch(t => Object.assign({}, t, { wrap: { letters: r.letters, ts: Date.now() } })); setView("wrap"); } catch (e) { busyErr(toast, "没走出来")(e); } finally { setBusy(""); } };
      const del = () => confirmDo("删掉这一趟？", "图都会删掉（已经存到手机的不受影响）", async () => { await delImgs(pt.rooms.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== pt.id)); setOpenId(null); setView(null); });
      return page(TX(pt.title), () => { setOpenId(null); setView(null); }, [
        // 一排展厅号：进过的实心，点哪幅看哪幅；最后一格是出口
        h("div", { key: "rooms", "data-wk": "paintrooms", style: { display: "flex", gap: 6, flexWrap: "wrap", margin: "4px 0 18px" } },
          pt.rooms.map((x, i) => h("button", { key: i, "data-wk": "paintbtn", "data-part": "room", "data-on": i === at ? "1" : "0", onClick: () => setView(i),
            style: { minWidth: 44, minHeight: 40, padding: "0 10px", border: "1px solid " + (i === at ? th.accent : th.line), background: i === at ? th.accent : x.done ? th.soft : "transparent", color: i === at ? "#2e2836" : x.done ? th.accent : th.sub, fontSize: k.FS(12.5), fontWeight: 700 } }, "第" + (i + 1) + C.unit)).concat(pt.wrap ? [h("button", { key: "w", "data-wk": "paintbtn", "data-part": "room", "data-on": at === "wrap" ? "1" : "0", onClick: () => setView("wrap"),
            style: { minHeight: 40, padding: "0 12px", border: "1px solid " + (at === "wrap" ? th.accent : th.line), background: at === "wrap" ? th.accent : "transparent", color: at === "wrap" ? "#2e2836" : th.accent, fontSize: k.FS(12.5), fontWeight: 700 } }, C.outTab)] : [])),
        at === "wrap" && pt.wrap ? h("div", { key: "wrap", "data-wk": "paintwrap", style: { margin: "6px 4px 26px", padding: "26px 22px 22px", background: "#f6f1e6", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.5deg)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, C.wrapT),
          (pt.wrap.letters || []).map((n, j) => h("div", { key: j, style: { marginTop: j ? 20 : 0 } }, TX(n.text), h("div", { style: { textAlign: "right", marginTop: 8 } }, "—— " + n.who)))) : null,
        at !== "wrap" ? h("div", { key: "room" + at, "data-wk": "paintroom" },
          // 画框：一圈旧金的宽边，里面一圈细衬边
          h("div", { "data-wk": "paintframe", style: C.frame },
            h("div", { style: { padding: 6, background: "#efe6d2" } }, dn && dn.key ? h(Img, { k: dn.key, wk: "paintimg" })
              : h("div", { style: { aspectRatio: "3 / 4", display: "flex", alignItems: "center", justifyContent: "center", color: "#7a6a52", fontSize: k.FS(12.5), padding: 20, textAlign: "center" } }, dn ? "这一" + C.unit + "还没画出来" : "还没进这一" + C.unit))),
          // 展签：白卡片，画名、画家、画风
          h("div", { "data-wk": "paintlabel", style: { margin: "16px auto 0", width: "78%", padding: "12px 14px", background: "#f6f1e6", color: "#2c2a26" } },
            isBook ? [h("div", { key: "b", style: { fontSize: k.FS(14.5), fontWeight: 700 } }, "《" + flat(pt.book || rm.painting) + "》　第" + (at + 1) + "章"),
                h("div", { key: "c", style: { fontSize: k.FS(12.5), color: "#2c2a26", marginTop: 4, lineHeight: 1.5 } }, flat(rm.painting)),
                pt.role ? h("div", { key: "r", "data-wk": "paintrole", style: { fontSize: k.FS(12), color: "#2c2a26", marginTop: 4 } }, "成了　" + flat(pt.role)) : null,
                h("div", { key: "a", style: { fontSize: k.FS(11.5), color: "#6e6558", marginTop: 3 } }, [pt.author, pt.style].filter(Boolean).map(flat).join(" · "))]
            : [h("div", { key: "b", style: { fontSize: k.FS(14.5), fontWeight: 700 } }, "《" + flat(rm.painting) + "》"),
                h("div", { key: "a", style: { fontSize: k.FS(11.5), color: "#6e6558", marginTop: 3 } }, [rm.artist, rm.style].filter(Boolean).map(flat).join(" · "))]),
          dn && dn.inside ? h("div", { "data-wk": "paintinside", style: { marginTop: 18, fontSize: k.FS(13.5), lineHeight: 1.8, color: th.ink } }, TX(dn.inside)) : null,
          dn && dn.note ? h("div", { "data-wk": "paintnote", style: { margin: "16px 6px 0", padding: "14px 16px", background: "#f6f1e6", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.8deg)", fontFamily: k.HAND, fontSize: k.FS(15.5), lineHeight: 1.7, whiteSpace: "pre-wrap" } }, TX(dn.note)) : null,
          dn && dn.exit ? h("div", { "data-wk": "paintexit", style: { marginTop: 14, fontSize: k.FS(12.5), color: th.sub, fontStyle: "italic", lineHeight: 1.7 } }, "出口　" + flat(dn.exit)) : null,
          dn ? h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 10, flexWrap: "wrap" } },
            btn(busy === "img:" + at || b0 === "r:" + at + ":img" ? "在" + C.verb + "…" : dn.key ? "重" + C.verb + "这一" + C.unit : "补" + C.verb + "这一" + C.unit, () => K().fixThen(reshoot, !!dn.key)(at), "reshoot", !!busy),
            btn(b0.indexOf("r:" + at + ":") === 0 ? "在重来…" : "这一" + C.unit + "重来", () => enter(at), "redo", !!busy),
            dn.key ? btn("存到手机", () => saveKey(dn.key, C.zh + "-" + (isBook ? flat(pt.book) + "-第" + (at + 1) + "章" : flat(rm.painting)), toast), "save") : null) : null) : null,
        h("div", { key: "del", style: { textAlign: "center", marginTop: 26 } }, btn("删掉这一趟", del, "delpaint"))
      ], next >= 0 ? h("div", null, h("div", { style: { fontSize: k.FS(11), color: th.sub, textAlign: "center", marginBottom: 8 } }, b0.indexOf("r:") === 0 ? (b0.split(":")[2] === "img" ? "字存好了，在" + C.verb + "这一" + C.unit + "…" : "在写这一" + C.unit + "…（写好先存）") : (isBook ? "下一章：" + flat(pt.rooms[next].painting).slice(0, 20) : "下一" + C.unit + "：《" + flat(pt.rooms[next].painting) + "》")),
          big(b0.indexOf("r:") === 0 ? "在里面…" : next ? "走进下一" + C.unit : "走进第一" + C.unit, () => enter(next), "enter", !!busy))
        : !pt.wrap ? big(busy === "wrap" ? "在往外走…" : C.wrapBtn, wrap, "wrap", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一趟走完了"));
    }

    return page(C.zh, props.onBack, [
      h("div", { key: "hero", "data-wk": "painthero", style: { margin: "4px 0 22px", padding: "30px 20px 24px", textAlign: "center", background: C.heroBg, border: "1px solid " + th.line } },
        h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".5em", marginBottom: 8 } }, C.heroK),
        h("div", { style: { fontSize: k.FS(28), fontWeight: 700, letterSpacing: ".14em", color: th.ink, fontFamily: k.SERIF || "inherit" } }, C.heroT),
        h("div", { style: { fontSize: k.FS(12.5), color: th.sub, lineHeight: 1.75, marginTop: 12 } }, C.hero1, h("br"), C.hero2),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid " + th.line, color: th.accent, fontSize: k.FS(11) } }, C.cost)),
      list.length ? list.map(t => { const s0 = t.rooms.find(x => x.done && x.done.key), n = t.rooms.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "paintitem", onClick: () => { setOpenId(t.id); setView(null); }, className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, overflow: "hidden", textAlign: "left", color: th.ink, background: "rgba(255,255,255,.04)" } },
          h("div", { style: { width: 78, flexShrink: 0, background: C.thumbBg, position: "relative", padding: 5 } }, s0 ? h("div", { style: { position: "absolute", inset: 5, overflow: "hidden" } }, h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover" } })) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(16.5), fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.ids || []).map(nameOf).join(" · ") + (t.meIn ? " · 和你" : "") + " · " + (t.kind === "book" && t.book ? "《" + flat(t.book) + "》" : t.rooms.map(x => "《" + flat(x.painting) + "》").join("")))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            t.wrap ? h("div", { style: { fontSize: k.FS(13), fontWeight: 700, color: th.accent } }, C.doneT)
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "/ " + t.rooms.length + " " + C.unit)])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着挑上次没进去的那几" + C.unit : C.newT, () => setDraft(loadDraft() || blank()), "new"));
  }

  // 漫展出 cos（她 2026-12-04「先做cosplay那个」）：挑谁去、写 cos 谁（或者让TA选）→ 排出漫展、各人 cos 的角色和造型（都能改）→
  //   第一张化妆换装；之后每张写完给三个「接下来」，她挑一个或者自己写一句，接着拍；点「散场」才收，带着妆写一封信
  //   每张：场照、旁白、对她说的话、心里想的、网友评论
  function CameraCos(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camCos";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [mine, setMine] = useState("");
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_cosDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || (v.cos || []).length));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "cospage", card: "coscard", btn: "cosbtn" }, "cos");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    // 你去不去（她 2026-12-04「漫展是不是不能他一个人 好像每次都带上我」→「选的时候可以选我的头像吗」）：挑人那一排里有你的头像，点上＝跟着去；默认没点，他自己去
    const blank = () => ({ ids: [], where: "con", brief: "", con: "", title: "", cos: [] });
    // 去哪拍（她 2026-12-04「明明出cos也可以拍外场大片」）
    const WHERE = [["con", "漫展", "场馆里逛、被围着拍、网友评论"], ["out", "外景约拍", "照原作找景，拍原作感的大片"], ["both", "漫展＋外景", "白天漫展，傍晚外景"]];   // 「漫展＋外景」原来叫「都去」，读着像「大家都去」（她 2026-12-05）
    const whereZh = w => (WHERE.find(x => x[0] === (w || "con")) || WHERE[0])[1];
    const btn = (label, on, part, dis) => h("button", { "data-wk": "cosbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [], cos = d.cos || [];
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      // 点了你的头像就给你也排一身（她 2026-12-07「不选我就没有我，选了我必须带上」）
      const plan = async () => {
        if (busy) return null; if (!ids.some(x => x !== "me")) { toast("先挑谁去"); return null; } setBusy("plan");
        try { const p = await props.onCosPlan(ids.filter(x => x !== "me"), d.brief, d.where || "con", ids.indexOf("me") >= 0); if (!p.cos.length) throw new Error("没想出来，再试一次"); set(p); return p; }
        catch (e) { busyErr(toast, "没排成")(e); return null; } finally { setBusy(""); }
      };
      const setC = (i, p) => set({ cos: cos.map((x, j) => j === i ? Object.assign({}, x, p) : x) });
      // 只写了「cos 谁」、还没排（群友 2026-12-07「自己写 cos 谁出发不了」）：点出发就照那句先排，排好接着出发
      const go = async () => {
        let cc = cos, dd = d;
        if (!cc.some(x => String(x.as || "").trim()) && String(d.brief || "").trim()) { const p = await plan(); if (!p) return; cc = p.cos; dd = Object.assign({}, d, p); }
        const cs = cc.filter(x => String(x.as || "").trim()); if (!ids.some(x => x !== "me") || !cs.length) { toast("至少一个人、一个角色"); return; }
        const t = { id: "cos_" + Date.now().toString(36), ts: Date.now(), ids: ids.filter(x => x !== "me"), meGo: ids.indexOf("me") >= 0, where: dd.where || "con", brief: dd.brief, con: String(dd.con || "").trim() || whereZh(dd.where), title: String(dd.title || "").trim() || cs.map(x => x.as).join("、"), cos: cs, shots: [{ pick: "", done: null }], wrap: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const cell = (v, on, ph, part, strong) => k.biWrap(v, on, (v, on) => h("textarea", { "data-wk": "cosfield", "data-part": part, value: v || "", rows: Math.max(1, Math.ceil(String(v || "").length / 22)), placeholder: ph, onChange: e => on(e.target.value), style: { display: "block", width: "100%", border: "none", outline: "none", resize: "none", lineHeight: 1.6, background: "transparent", color: strong ? th.ink : th.sub, fontSize: k.FS(strong ? 15 : 12.5), fontWeight: strong ? 700 : 400, padding: "3px 0" } }));
      return page("出 cos", () => setDraft(null), [
        card("who", "谁去", "点上你就是跟着去，不点他自己去", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "cosone" })),
        card("where", "去哪拍", null, h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 } },
          WHERE.map(([v, t1, t2]) => { const on = (d.where || "con") === v;
            return h("button", { key: v, "data-wk": "cosbtn", "data-part": "where-" + v, "data-on": on ? "1" : "0", onClick: () => set({ where: v }),
              style: { padding: "11px 8px 10px", minHeight: 64, borderRadius: 12, textAlign: "left", border: "1px solid " + (on ? th.accent : th.line), background: on ? th.soft : "transparent", color: th.ink } },
              h("div", { style: { fontSize: k.FS(13.5), fontWeight: 700, color: on ? th.accent : th.ink } }, t1),
              h("div", { style: { fontSize: k.FS(10.5), color: th.sub, marginTop: 4, lineHeight: 1.45 } }, t2)); }))),
        card("brief", "cos 谁", "点名一个角色、一部作品都行，也可以空着让TA自己选", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在想…" : cos.length ? "重新想一套" : "让TA定 cos 谁", plan, "plan", busy),
            h(ClearDraft, { th, wk: "cosbtn", show: ids.length || cos.length || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(Object.assign(blank(), { ids: [] })); } })))),
        cos.length ? card("cos", "这一趟", "都能改", h("div", null,
          inp(d.con, v => set({ con: v }), (d.where || "con") === "out" ? "去哪儿拍外景" : (d.where || "con") === "both" ? "去哪个漫展、傍晚去哪儿拍外景" : "去哪个漫展", "con", 2),
          cos.map((x, i) => h("div", { key: i, "data-wk": "cosrow", style: { padding: "10px 0 6px", borderTop: "1px solid " + th.line, marginTop: 6 } },
            h("div", { style: { fontSize: k.FS(12), color: th.accent, fontWeight: 700 } }, x.who || "TA"),
            cell(x.as, v => setC(i, { as: v }), "cos 的角色", "as", true), cell(x.from, v => setC(i, { from: v }), "出处", "from"),
            inp(x.look, v => setC(i, { look: v }), "这身 cos：服装、假发、道具、妆", "look", 2))))) : null
      ], big(busy === "plan" ? "在排…" : "出发", go, "go", !!busy || !ids.some(x => x !== "me") || !(cos.some(x => String(x.as || "").trim()) || String(d.brief || "").trim())));
    }

    const cs = list.find(t => t.id === openId);
    if (cs) {
      const ids = cs.ids || [], name = ids.map(nameOf).join("、"), b0 = String(busy);
      const patch = fn => put(loadL(KEY).map(t => t.id === cs.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === cs.id) || cs;
      const lastI = cs.shots.length - 1, last = cs.shots[lastI] || {};
      const shootImg = async i => {
        const blob = await props.onCosReshoot(fresh(), i), key = await putImg("img_cos_", blob); let old = null;
        patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => { if (j !== i || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const shootAt = async i => {
        const old = fresh().shots[i]; if (busy || !old) return; let step = "写";
        try {
          setBusy("s:" + i + ":text");
          const r = await props.onCosShot(fresh(), i);
          patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => j === i ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollToItem("cosshot", i);
          step = "图"; setBusy("s:" + i + ":img"); await shootImg(i);
        } catch (e) { busyErr(toast, step === "写" ? "这一张没拍成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      // 挑一个「接下来」（或者她写的那句）：接一张新的，马上拍
      const pickNext = async txt => {
        const v = String(txt || "").trim(); if (!v || busy) return;
        patch(t => Object.assign({}, t, { shots: t.shots.concat([{ pick: v, done: null }]) })); setMine("");
        await shootAt(fresh().shots.length - 1);
      };
      const reshoot = async i => { if (busy) return; setBusy("img:" + i); try { await shootImg(i); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const wrap = async () => { if (busy) return; setBusy("wrap"); try { const r = await props.onCosWrap(fresh()); patch(t => Object.assign({}, t, { wrap: { letters: r.letters, ts: Date.now() } })); scrollToItem("coswrap", 0); } catch (e) { busyErr(toast, "没散成场")(e); } finally { setBusy(""); } };
      const delShot = i => confirmDo("删掉这一张？", "后面的接着往下走", async () => { const x = cs.shots[i]; await delImgs([x && x.done && x.done.key]); patch(t => Object.assign({}, t, { shots: t.shots.filter((_, j) => j !== i) })); });
      const del = () => confirmDo("删掉这一趟？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(cs.shots.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== cs.id)); setOpenId(null); });
      const lines = (arr, hand) => (arr || []).map((x, j) => h("div", { key: j, style: { marginTop: j ? 6 : 0, display: "flex", gap: 8, alignItems: "flex-start" } },
        ids.length > 1 ? h("span", { style: { flexShrink: 0, padding: "0 7px", borderRadius: 999, background: th.soft, color: th.accent, fontSize: k.FS(11), fontWeight: 700, lineHeight: "20px" } }, x.who) : null,
        h("span", { style: { flex: 1, minWidth: 0, fontSize: k.FS(hand ? 14 : 13.5), lineHeight: 1.65, fontFamily: hand ? k.HAND : "inherit" } }, TX(x.line))));
      return page(TX(cs.title), () => setOpenId(null), [
        h("div", { key: "head", "data-wk": "coshead", style: { padding: "8px 2px 18px" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".2em" } }, whereZh(cs.where) + " · " + flat(cs.con)),
          (cs.cos || []).map((x, j) => h("div", { key: j, style: { marginTop: 6, fontSize: k.FS(13.5) } }, h("b", null, x.who), "　cos　", h("b", { style: { color: th.accent } }, flat(x.as)), x.from ? h("span", { style: { color: th.sub, fontSize: k.FS(11.5) } }, "（" + flat(x.from) + "）") : null))),
        cs.shots.map((x, i) => x.done ? h("div", { key: i, "data-wk": "cosshot", "data-i": i, style: { marginBottom: 30 } },
          h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 6 } }, String(i + 1).padStart(2, "0") + "　" + (x.done.at === "out" ? "外景 · " : (cs.where || "con") === "both" ? "漫展 · " : "") + (x.pick ? flat(x.pick) : "出发前 · 化妆换装")),
          h("div", { style: { borderRadius: 12, overflow: "hidden", background: th.soft, minHeight: x.done.key ? 0 : 160, boxShadow: "0 16px 32px -22px " + th.glow } }, x.done.key ? h(Img, { k: x.done.key, wk: "cosimg" }) : null),
          h(StoryFold, { th, k, text: x.done.moment, label: "这一刻", wk: "cosmoment" }),
          (x.done.say || []).length ? h("div", { "data-wk": "cossay", style: { marginTop: 10, padding: "12px 14px", borderRadius: 12, background: "#fff", border: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 6 } }, (cs.meGo !== false) ? "对你说" : "发给你的"), lines(x.done.say)) : null,
          (x.done.thought || []).length ? h("div", { "data-wk": "costhought", style: { marginTop: 8, padding: "12px 14px", borderRadius: 12, background: th.soft, color: th.ink } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.sub, letterSpacing: ".2em", marginBottom: 6 } }, "没说出口的"), lines(x.done.thought, true)) : null,
          x.done.fan ? h("div", { "data-wk": "cosfan", style: { marginTop: 8, fontSize: k.FS(12), color: th.sub, lineHeight: 1.6 } }, "场照底下有人说：", TX(x.done.fan)) : null,
          // 外景那几张：跟拍摄影的拍摄手记
          x.done.note ? h("div", { "data-wk": "cosnote", style: { marginTop: 8, padding: "10px 12px", borderLeft: "2px solid " + th.accent, fontSize: k.FS(12.5), color: th.ink, lineHeight: 1.7 } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 4 } }, "摄影手记"), TX(x.done.note)) : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 8, flexWrap: "wrap" } },
            btn(busy === "img:" + i || b0 === "s:" + i + ":img" ? "在拍…" : x.done.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!x.done.key)(i), "reshoot", !!busy),
            btn(b0.indexOf("s:" + i + ":") === 0 ? "在重来…" : "这张重来", () => shootAt(i), "redo", !!busy),
            x.done.key ? btn("存到手机", () => saveKey(x.done.key, "漫展-" + flat(cs.title) + "-" + (i + 1), toast), "save") : null,
            i > 0 && !cs.wrap ? btn("删掉这张", () => delShot(i), "delshot", !!busy) : null)) : null),
        // 接下来：最后一张拍好了、还没散场，摆三个「接下来」和一格自己写
        !cs.wrap && last.done && !busy ? h("div", { key: "next", "data-wk": "cosnext", "data-i": "n", style: { margin: "0 0 18px", padding: "14px 14px 10px", borderRadius: 14, background: "#fff", border: "1px solid " + th.line } },
          h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, marginBottom: 8 } }, "接下来"),
          (last.done.nexts || []).map((n, j) => h("button", { key: j, "data-wk": "cosbtn", "data-part": "next", onClick: () => pickNext(n), className: "active:opacity-70",
            style: { display: "block", width: "100%", textAlign: "left", margin: "0 0 8px", padding: "10px 12px", minHeight: 40, borderRadius: 10, border: "1px solid " + th.line, background: th.soft, color: th.ink, fontSize: k.FS(13), lineHeight: 1.5 } }, TX(n))),
          inp(mine, setMine, "或者自己写一句接下来发生什么", "mine", 1),
          h("div", { style: { textAlign: "right" } }, btn("就这个", () => pickNext(mine), "mynext", !mine.trim())),
          // 结束挪到这一块最底下（她 2026-12-04「你看就进场然后就散场了」：原来底下那颗大键就是结束，拍完第一张一点就没了）
          h("div", { style: { textAlign: "center", marginTop: 6, paddingTop: 8, borderTop: "1px dashed " + th.line } }, btn("不拍了，" + "收工", wrap, "wrap", !!busy))) : null,
        cs.wrap ? h("div", { key: "wrap", "data-wk": "coswrap", "data-i": 0, style: { margin: "6px 4px 26px", padding: "24px 20px 20px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.5deg)", boxShadow: "0 18px 34px -18px rgba(0,0,0,.4)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, "收工以后，妆还没卸"),
          (cs.wrap.letters || []).map((n, j) => h("div", { key: j, style: { marginTop: j ? 20 : 0 } }, TX(n.text), h("div", { style: { textAlign: "right", marginTop: 8 } }, "—— " + n.who)))) : null,
        // 结束了也能接回去（她 2026-12-04）：信收起来，从最后一张接着往下
        cs.wrap ? h("div", { key: "unwrap", style: { textAlign: "center", margin: "-12px 0 18px" } }, btn("还没结束，接着拍", () => patch(t => Object.assign({}, t, { wrap: null })), "unwrap", !!busy)) : null,
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, btn("删掉这一趟", del, "delcos"))
      ], !last.done ? big(b0.indexOf("s:") === 0 ? (b0.split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一张…") : lastI === 0 ? ((cs.where || "con") === "out" ? "出发前换装" : "去后台换装") : "拍这一张", () => shootAt(lastI), "shoot", !!busy)
        : !cs.wrap ? big(b0.indexOf("s:") === 0 ? "在拍…" : busy === "wrap" ? "在收尾…" : mine.trim() ? "就按这句接着拍" : "接着拍", () => mine.trim() ? pickNext(mine) : scrollToItem("cosnext", "n"), "more", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一趟收工了"));
    }

    return page("出 cos", props.onBack, [
      h("div", { key: "hero", "data-wk": "coshero", style: { margin: "4px 0 22px", padding: "32px 20px 24px", borderRadius: 18, textAlign: "center", background: "#6f5a83", color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "#e6dbee", letterSpacing: ".5em", marginBottom: 8 } }, "出 C O S"),
        h("div", { style: { fontSize: k.FS(27), fontWeight: 800, letterSpacing: ".12em" } }, "TA 去出 cos"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.85)", lineHeight: 1.75, marginTop: 12 } }, "每次 cos 一个角色，去漫展或者去外景拍大片。", h("br"), "拍一张，你挑接下来发生什么，想停就收工。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(230,219,238,.5)", color: "#e6dbee", fontSize: k.FS(11) } }, "定角色一次 · 每张一次（一张图） · 收工一次")),
      list.length ? list.map(t => { const s0 = t.shots.find(x => x.done && x.done.key), n = t.shots.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "cositem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, borderRadius: 14, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fff" } },
          h("div", { style: { width: 78, flexShrink: 0, background: th.soft, position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".15em", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, whereZh(t.where) + " · " + flat(t.con)),
            h("div", { style: { fontSize: k.FS(16), fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.cos || []).map(x => x.who + " → " + flat(x.as)).join(" · "))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            t.wrap ? h("div", { style: { fontSize: k.FS(13), fontWeight: 700, color: th.accent } }, "收工")
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "张")])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着上次没出发的那一趟" : "出一趟 cos", () => setDraft(loadDraft() || blank()), "new"));
  }
  // 舞会（她 2026-12-04「继续做下一个」）：照出 cos 的骨架——每张给三个「接下来」让她挑、她点散场才收；她是舞伴就拍双人照
  function CameraBall(props) {
    const k = K(), chars = props.characters || [], KEY = "x_camBall";
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [mine, setMine] = useState("");
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_ballDraft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || String(v.ball || "").trim()));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "ballpage", card: "ballcard", btn: "ballbtn" }, "ball");
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    // 她是舞伴：挑人那一排里点她的头像；不点，他的舞伴是舞会上的别人
    const blank = () => ({ ids: [], brief: "", ball: "", title: "", dance: "", looks: [], twist: "" });
    const btn = (label, on, part, dis) => h("button", { "data-wk": "ballbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [], looks = d.looks || [], meIn = ids.indexOf("me") >= 0, them = ids.filter(x => x !== "me");
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!them.length) { toast("先挑谁去"); return; } setBusy("plan");
        try { const p = await props.onBallPlan(them, d.brief, meIn); if (!p.ball) throw new Error("没想出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const go = () => {
        if (!them.length || !String(d.ball || "").trim()) { toast("至少一个人、一场舞会"); return; }
        const t = { id: "ball_" + Date.now().toString(36), ts: Date.now(), ids: them, meIn, brief: d.brief, ball: d.ball, title: String(d.title || "").trim() || "今晚", dance: d.dance || "", twist: d.twist || "", looks: looks.filter(x => String(x.look || "").trim()), shots: [{ pick: "", done: null }], wrap: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const cell = (v, on, ph, part, strong) => k.biWrap(v, on, (v, on) => h("textarea", { "data-wk": "ballfield", "data-part": part, value: v || "", rows: Math.max(1, Math.ceil(String(v || "").length / 22)), placeholder: ph, onChange: e => on(e.target.value), style: { display: "block", width: "100%", border: "none", outline: "none", resize: "none", lineHeight: 1.6, background: "transparent", color: strong ? th.ink : th.sub, fontSize: k.FS(strong ? 15 : 12.5), fontWeight: strong ? 700 : 400, padding: "3px 0" } }));
      const people = them.map(nameOf).concat(meIn ? [props.meName || "我"] : []);
      return page("舞会", () => setDraft(null), [
        card("who", "谁去", "点上你就是他的舞伴；不点，舞伴是舞会上的别人", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "ballone" })),
        card("brief", "什么样的舞会", "主题、年代、舞种都行，也能空着", h("div", null,
          inp(d.brief, v => set({ brief: v }), "写一句，或者留空", "brief", 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在想…" : d.ball ? "重新想一场" : "让TA想一场舞会", plan, "plan", busy),
            h(ClearDraft, { th, wk: "ballbtn", show: ids.length || d.ball || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(blank()); } })))),
        d.ball ? card("ball", "今晚", "都能改；今晚埋着一件意外，到时候才知道", h("div", null,
          inp(d.ball, v => set({ ball: v }), "舞会在哪、什么主题", "ball", 2),
          cell(d.dance, v => set({ dance: v }), "跳什么舞", "dance"),
          people.map(nm => { const q = looks.findIndex(x => x.who && (x.who.indexOf(nm) >= 0 || nm.indexOf(x.who) >= 0)), look = q >= 0 ? looks[q].look : "";
            return h("div", { key: nm, "data-wk": "balllook", style: { padding: "10px 0 4px", borderTop: "1px solid " + th.line, marginTop: 6 } },
              h("div", { style: { fontSize: k.FS(12), color: th.accent, fontWeight: 700 } }, nm + " 的礼服"),
              inp(look, v => set({ looks: q >= 0 ? looks.map((x, z) => z === q ? Object.assign({}, x, { look: v }) : x) : looks.concat([{ who: nm, look: v }]) }), "穿什么（空着就照舞会主题配）", "look", 2)); }))) : null
      ], big("去舞会", go, "go", !them.length || !String(d.ball || "").trim()));
    }

    const cs = list.find(t => t.id === openId);
    if (cs) {
      const ids = cs.ids || [], name = ids.map(nameOf).join("、"), b0 = String(busy);
      const patch = fn => put(loadL(KEY).map(t => t.id === cs.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === cs.id) || cs;
      const lastI = cs.shots.length - 1, last = cs.shots[lastI] || {};
      const shootImg = async i => {
        const blob = await props.onBallReshoot(fresh(), i), key = await putImg("img_ball_", blob); let old = null;
        patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => { if (j !== i || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const shootAt = async i => {
        const old = fresh().shots[i]; if (busy || !old) return; let step = "写";
        try {
          setBusy("s:" + i + ":text");
          const r = await props.onBallShot(fresh(), i);
          patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => j === i ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollToItem("ballshot", i);
          step = "图"; setBusy("s:" + i + ":img"); await shootImg(i);
        } catch (e) { busyErr(toast, step === "写" ? "这一张没拍成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      // 挑一个「接下来」（或者她写的那句）：接一张新的，马上拍
      const pickNext = async txt => {
        const v = String(txt || "").trim(); if (!v || busy) return;
        patch(t => Object.assign({}, t, { shots: t.shots.concat([{ pick: v, done: null }]) })); setMine("");
        await shootAt(fresh().shots.length - 1);
      };
      const reshoot = async i => { if (busy) return; setBusy("img:" + i); try { await shootImg(i); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const wrap = async () => { if (busy) return; setBusy("wrap"); try { const r = await props.onBallWrap(fresh()); patch(t => Object.assign({}, t, { wrap: { letters: r.letters, ts: Date.now() } })); scrollToItem("ballwrap", 0); } catch (e) { busyErr(toast, "没散成场")(e); } finally { setBusy(""); } };
      const delShot = i => confirmDo("删掉这一张？", "后面的接着往下走", async () => { const x = cs.shots[i]; await delImgs([x && x.done && x.done.key]); patch(t => Object.assign({}, t, { shots: t.shots.filter((_, j) => j !== i) })); });
      const del = () => confirmDo("删掉这一场舞会？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(cs.shots.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== cs.id)); setOpenId(null); });
      const lines = (arr, hand) => (arr || []).map((x, j) => h("div", { key: j, style: { marginTop: j ? 6 : 0, display: "flex", gap: 8, alignItems: "flex-start" } },
        ids.length > 1 ? h("span", { style: { flexShrink: 0, padding: "0 7px", borderRadius: 999, background: th.soft, color: th.accent, fontSize: k.FS(11), fontWeight: 700, lineHeight: "20px" } }, x.who) : null,
        h("span", { style: { flex: 1, minWidth: 0, fontSize: k.FS(hand ? 14 : 13.5), lineHeight: 1.65, fontFamily: hand ? k.HAND : "inherit" } }, TX(x.line))));
      return page(TX(cs.title), () => setOpenId(null), [
        h("div", { key: "head", "data-wk": "ballhead", style: { padding: "8px 2px 18px", textAlign: "center" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".3em" } }, flat(cs.dance || "舞会")),
          h("div", { style: { fontSize: k.FS(15), marginTop: 6, lineHeight: 1.6 } }, TX(cs.ball)),
          h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 4 } }, name + (cs.meIn ? " · 舞伴是你" : " · 你没来"))),
        cs.shots.map((x, i) => x.done ? h("div", { key: i, "data-wk": "ballshot", "data-i": i, style: { marginBottom: 30 } },
          h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 6 } }, String(i + 1).padStart(2, "0") + "　" + (x.pick ? flat(x.pick) : "进场")),
          x.done.twist ? h("div", { "data-wk": "balltwist", style: { display: "inline-block", marginBottom: 6, padding: "2px 10px", borderRadius: 999, background: th.accent, color: "#fff", fontSize: k.FS(11) } }, "意外：" + flat(cs.twist)) : null,
          h("div", { style: { borderRadius: 12, overflow: "hidden", background: th.soft, minHeight: x.done.key ? 0 : 160, boxShadow: "0 16px 32px -22px " + th.glow } }, x.done.key ? h(Img, { k: x.done.key, wk: "ballimg" }) : null),
          h(StoryFold, { th, k, text: x.done.moment, label: "这一刻", wk: "ballmoment" }),
          (x.done.say || []).length ? h("div", { "data-wk": "ballsay", style: { marginTop: 10, padding: "12px 14px", borderRadius: 12, background: "#fff", border: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 6 } }, cs.meIn ? "贴着你耳边说" : "发给你的"), lines(x.done.say)) : null,
          (x.done.thought || []).length ? h("div", { "data-wk": "ballthought", style: { marginTop: 8, padding: "12px 14px", borderRadius: 12, background: th.soft, color: th.ink } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.sub, letterSpacing: ".2em", marginBottom: 6 } }, "没说出口的"), lines(x.done.thought, true)) : null,
          x.done.gossip ? h("div", { "data-wk": "ballgossip", style: { marginTop: 8, fontSize: k.FS(12), color: th.sub, lineHeight: 1.6, fontStyle: "italic" } }, "旁边有人小声说：", TX(x.done.gossip)) : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 8, flexWrap: "wrap" } },
            btn(busy === "img:" + i || b0 === "s:" + i + ":img" ? "在拍…" : x.done.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!x.done.key)(i), "reshoot", !!busy),
            btn(b0.indexOf("s:" + i + ":") === 0 ? "在重来…" : "这张重来", () => shootAt(i), "redo", !!busy),
            x.done.key ? btn("存到手机", () => saveKey(x.done.key, "舞会-" + flat(cs.title) + "-" + (i + 1), toast), "save") : null,
            i > 0 && !cs.wrap ? btn("删掉这张", () => delShot(i), "delshot", !!busy) : null)) : null),
        // 接下来：最后一张拍好了、还没散场，摆三个「接下来」和一格自己写
        !cs.wrap && last.done && !busy ? h("div", { key: "next", "data-wk": "ballnext", "data-i": "n", style: { margin: "0 0 18px", padding: "14px 14px 10px", borderRadius: 14, background: "#fff", border: "1px solid " + th.line } },
          h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, marginBottom: 8 } }, "接下来"),
          (last.done.nexts || []).map((n, j) => h("button", { key: j, "data-wk": "ballbtn", "data-part": "next", onClick: () => pickNext(n), className: "active:opacity-70",
            style: { display: "block", width: "100%", textAlign: "left", margin: "0 0 8px", padding: "10px 12px", minHeight: 40, borderRadius: 10, border: "1px solid " + th.line, background: th.soft, color: th.ink, fontSize: k.FS(13), lineHeight: 1.5 } }, TX(n))),
          inp(mine, setMine, "或者自己写一句接下来发生什么", "mine", 1),
          h("div", { style: { textAlign: "right" } }, btn("就这个", () => pickNext(mine), "mynext", !mine.trim())),
          // 结束挪到这一块最底下（她 2026-12-04「你看就进场然后就散场了」：原来底下那颗大键就是结束，拍完第一张一点就没了）
          h("div", { style: { textAlign: "center", marginTop: 6, paddingTop: 8, borderTop: "1px dashed " + th.line } }, btn("不拍了，" + "散场", wrap, "wrap", !!busy))) : null,
        cs.wrap ? h("div", { key: "wrap", "data-wk": "ballwrap", "data-i": 0, style: { margin: "6px 4px 26px", padding: "24px 20px 20px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.5deg)", boxShadow: "0 18px 34px -18px rgba(0,0,0,.4)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, "散场以后"),
          (cs.wrap.letters || []).map((n, j) => h("div", { key: j, style: { marginTop: j ? 20 : 0 } }, TX(n.text), h("div", { style: { textAlign: "right", marginTop: 8 } }, "—— " + n.who)))) : null,
        // 结束了也能接回去（她 2026-12-04）：信收起来，从最后一张接着往下
        cs.wrap ? h("div", { key: "unwrap", style: { textAlign: "center", margin: "-12px 0 18px" } }, btn("还没结束，接着拍", () => patch(t => Object.assign({}, t, { wrap: null })), "unwrap", !!busy)) : null,
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, btn("删掉这一场", del, "delball"))
      ], !last.done ? big(b0.indexOf("s:") === 0 ? (b0.split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一张…") : lastI === 0 ? "进场" : "拍这一张", () => shootAt(lastI), "shoot", !!busy)
        : !cs.wrap ? big(b0.indexOf("s:") === 0 ? "在拍…" : busy === "wrap" ? "在收尾…" : mine.trim() ? "就按这句接着拍" : "接着拍", () => mine.trim() ? pickNext(mine) : scrollToItem("ballnext", "n"), "more", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "今晚散场了"));
    }

    return page("舞会", props.onBack, [
      h("div", { key: "hero", "data-wk": "ballhero", style: { margin: "4px 0 22px", padding: "32px 20px 24px", borderRadius: 18, textAlign: "center", background: "#5b3a48", color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "#ecd9e0", letterSpacing: ".5em", marginBottom: 8 } }, "舞 会"),
        h("div", { style: { fontSize: k.FS(27), fontWeight: 800, letterSpacing: ".12em" } }, "跟 TA 跳一支舞"),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.85)", lineHeight: 1.75, marginTop: 12 } }, "每次一场不同的舞会，你是他的舞伴。", h("br"), "拍一张，你挑接下来发生什么；今晚埋着一件意外。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(236,217,224,.5)", color: "#ecd9e0", fontSize: k.FS(11) } }, "想一场舞会一次 · 每张一次（一张图） · 散场一次")),
      list.length ? list.map(t => { const s0 = t.shots.find(x => x.done && x.done.key), n = t.shots.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "ballitem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, borderRadius: 14, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fff" } },
          h("div", { style: { width: 78, flexShrink: 0, background: th.soft, position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".15em", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.dance || "舞会")),
            h("div", { style: { fontSize: k.FS(16), fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.ids || []).map(nameOf).join(" · ") + (t.meIn ? " · 和你" : ""))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            t.wrap ? h("div", { style: { fontSize: k.FS(13), fontWeight: 700, color: th.accent } }, "散场")
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "张")])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着上次没去的那一场" : "去一场舞会", () => setDraft(loadDraft() || blank()), "new"));
  }
  // 一张接一张的那几个玩法（她 2026-12-04「一个个做了吧」）：同一个页面，说法和颜色按这一份换；调用在 app.js 的 SERIES
  const SERIES_UI = {
    hunt: { zh: "寻物", heroK: "寻 物", heroT: "TA 拿着清单出门", hero1: "你写一张清单，他一样一样去找，找到的划掉。", hero: "#5c7385", briefT: "清单", briefSub: "一行写一样，或者留空让TA出", briefPh: "比如：一朵蓝色的花\n一张旧车票\n一样会响的东西", listMine: true, planBtn: "让TA排这一趟", placeT: "去哪儿找", listT: "要找的", goBtn: "出门", first: "出门前看清单", firstBtn: "出门", sideZh: "清单旁边写着", endBtn: "收工", wrapT: "找完以后", newBtn: "出门找一趟" },
    food: { zh: "觅食", heroK: "觅 食", heroT: "TA 一家一家吃过去", hero1: "每次一座城、一种吃的，一张一口。", hero: "#a1734f", briefT: "去哪儿吃、吃什么", briefSub: "一座城、一种吃的都行，也能空着", briefPh: "写一句，或者留空", planBtn: "让TA想去哪儿吃", placeT: "去哪儿吃、吃什么", listT: "想去的店", goBtn: "开吃", first: "到了第一家店门口", firstBtn: "去第一家", sideZh: "味道", endBtn: "吃饱了", wrapT: "吃完以后", newBtn: "出去吃一趟" },
    work: { zh: "打一天工", heroK: "打 工", heroT: "TA 去打一天工", hero1: "每次一份不同的活儿，从上岗干到下班。", hero: "#6b7d5c", briefT: "打什么工", briefSub: "一份工作、一个地方都行，也能空着", briefPh: "写一句，或者留空", planBtn: "让TA找一份工", placeT: "什么工、在哪", subT: "老板和同事", lookT: "工作服", goBtn: "上岗", first: "早上第一天上岗，换上工作服", firstBtn: "上岗", sideZh: "旁边有人说", endBtn: "下班", wrapT: "下班以后", newBtn: "去打一天工" },
    opera: { zh: "戏班", heroK: "戏 班", heroT: "TA 登台唱一出", hero1: "每次一出不同的戏，从上妆唱到卸妆。", hero: "#8a3f3f", briefT: "唱哪一出", briefSub: "一出戏、一个剧种、一个角色都行，也能空着", briefPh: "写一句，或者留空", planBtn: "让TA挑一出戏", placeT: "在哪个戏班、剧场", subT: "唱哪一出、演谁、什么行当", lookT: "行头和戏妆", goBtn: "进后台", first: "开场前在后台上妆", firstBtn: "上妆", sideZh: "台下戏迷说", endBtn: "卸妆", wrapT: "卸了妆以后", newBtn: "唱一出戏" },
    award: { zh: "颁奖典礼", heroK: "颁 奖", heroT: "TA 入围了", hero1: "每次一个不同的奖。拿没拿到，揭晓前谁都不知道。", hero: "#6e5a3a", briefT: "什么奖", briefSub: "一个奖、一个领域都行，也能空着", briefPh: "写一句，或者留空", planBtn: "让TA想是什么奖", placeT: "什么奖、第几届、在哪", subT: "入围的是什么", lookT: "红毯礼服", meLook: true, secretHint: "都能改；结果已经定了，到宣布那一刻才知道", goBtn: "走红毯", first: "走红毯", firstBtn: "走红毯", sideZh: "媒体说", endBtn: "散场", wrapT: "典礼结束以后", newBtn: "去一场颁奖典礼" },
    shoot: { zh: "约拍", heroK: "约 拍", heroT: "TA 被约拍了", hero1: "每次一个不同的摄影师，带着自己的风格来约一组。", hero: "#4f4f5c", briefT: "想拍成什么样", briefSub: "一种风格、一个地方、一个主题都行，也能空着", briefPh: "写一句，或者留空", planBtn: "让TA找个摄影师", placeT: "摄影师是谁、什么风格、在哪拍", subT: "这一组的主题", lookT: "造型", goBtn: "开拍", first: "跟摄影师见面、试光", firstBtn: "见面试光", sideZh: "摄影手记", endBtn: "收工", wrapT: "拍完以后", newBtn: "约一组" }
  };
  // 一张接一张的那几个玩法共用的页面
  function CameraSeries(props) {
    const U = SERIES_UI[props.kind] || SERIES_UI.hunt, kind = props.kind;
    const k = K(), chars = props.characters || [], KEY = "x_cam_" + kind;
    const [list, setList] = K().useLiveList(KEY, () => loadL(KEY));
    const [openId, setOpenId] = useState(null);
    const [mine, setMine] = useState("");
    const [draft, setDraft, loadDraft, clearDraft] = k.useDraft("x_" + kind + "Draft", v => Array.isArray(v.ids) && (String(v.brief || "").trim() || String(v.place || "").trim()));
    const [busy, setBusy] = K().useBusy(KEY);
    const toast = m => props.toast && props.toast(m);
    const put = l => { setList(l); storeL(KEY, l); };
    const { card, big, small, page, inp, empty, th } = k.makeUI({ page: "serpage", card: "sercard", btn: "serbtn" }, "ser_" + kind);
    const nameOf = id => (chars.find(c => c.id === id) || {}).name || "TA";
    // 她点了自己的头像才算跟着去
    const blank = () => ({ ids: [], brief: "", place: "", sub: "", title: "", list: [], looks: [], secret: "" });
    const btn = (label, on, part, dis) => h("button", { "data-wk": "serbtn", "data-part": part, disabled: !!dis, onClick: on, style: { border: "none", background: "transparent", padding: "4px 0", color: th.accent, fontSize: k.FS(12.5), opacity: dis ? .5 : 1 } }, label);

    if (draft) {
      const d = draft, set = p => setDraft(x => Object.assign({}, x, p)), ids = d.ids || [], looks = d.looks || [], items = d.list || [], meIn = ids.indexOf("me") >= 0, them = ids.filter(x => x !== "me");
      const tog = id => set({ ids: ids.indexOf(id) >= 0 ? ids.filter(x => x !== id) : ids.concat([id]) });
      const plan = async () => {
        if (busy) return; if (!them.length) { toast("先挑谁去"); return; } setBusy("plan");
        try { const p = await props.onSeriesPlan(kind, them, d.brief, meIn); if (!p.place) throw new Error("没想出来，再试一次"); set(p); }
        catch (e) { busyErr(toast, "没排成")(e); } finally { setBusy(""); }
      };
      const go = () => {
        if (!them.length || !String(d.place || "").trim()) { toast("至少一个人，" + U.placeT + "也要写上"); return; }
        const t = { id: kind + "_" + Date.now().toString(36), ts: Date.now(), kind, ids: them, meIn, brief: d.brief, place: d.place, sub: d.sub || "", title: String(d.title || "").trim() || U.zh, list: items.map(x => String(x || "").trim()).filter(Boolean), secret: d.secret || "", looks: looks.filter(x => String(x.look || "").trim()), shots: [{ pick: "", done: null }], wrap: null };
        put([t].concat(loadL(KEY))); clearDraft(); setDraft(null); setOpenId(t.id);
      };
      const cell = (v, on, ph, part, strong) => k.biWrap(v, on, (v, on) => h("textarea", { "data-wk": "serfield", "data-part": part, value: v || "", rows: Math.max(1, Math.ceil(String(v || "").length / 22)), placeholder: ph, onChange: e => on(e.target.value), style: { display: "block", width: "100%", border: "none", outline: "none", resize: "none", lineHeight: 1.6, background: "transparent", color: strong ? th.ink : th.sub, fontSize: k.FS(strong ? 15 : 12.5), fontWeight: strong ? 700 : 400, padding: "3px 0" } }));
      const people = them.map(nameOf).concat(meIn && U.meLook ? [props.meName || "我"] : []);
      return page(U.zh, () => setDraft(null), [
        card("who", "谁去", "点上你就是跟着去，不点他自己去", h(PeoplePick, { th, chars, meName: props.meName, meAvatar: props.meAvatar, ids, onToggle: tog, withMe: true, wk: "serone" })),
        card("brief", U.briefT, U.briefSub, h("div", null,
          inp(d.brief, v => set({ brief: v }), U.briefPh, "brief", U.listMine ? 4 : 2),
          h("div", { style: { marginTop: 8 } }, small(busy === "plan" ? "在想…" : d.place ? "重新想一趟" : U.planBtn, plan, "plan", busy),
            h(ClearDraft, { th, wk: "serbtn", show: ids.length || d.place || String(d.brief || "").trim(), onClear: () => { clearDraft(); setDraft(blank()); } })))),
        d.place ? card("plan", "这一趟", U.secretHint || "都能改", h("div", null,
          inp(d.place, v => set({ place: v }), U.placeT, "place", 2),
          U.subT ? inp(d.sub, v => set({ sub: v }), U.subT, "sub", 2) : null,
          U.listT ? h("div", { "data-wk": "serlist", style: { marginTop: 8, paddingTop: 8, borderTop: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(12), color: th.accent, fontWeight: 700, marginBottom: 2 } }, U.listT),
            items.map((it, q) => h("div", { key: q, style: { display: "flex", alignItems: "center", gap: 6 } },
              h("div", { style: { flex: 1, minWidth: 0 } }, cell(it, v => set({ list: items.map((z, w) => w === q ? v : z) }), "一项", "item")),
              h("button", { "data-wk": "serbtn", "data-part": "delitem", "aria-label": "删掉这一项", onClick: () => set({ list: items.filter((_, w) => w !== q) }), style: { flexShrink: 0, border: "none", background: "transparent", color: th.sub, fontSize: k.FS(15), padding: "2px 4px" } }, "×"))),
            h("button", { "data-wk": "serbtn", "data-part": "additem", onClick: () => set({ list: items.concat([""]) }), style: { padding: "6px 0", border: "none", background: "transparent", color: th.accent, fontSize: k.FS(12.5), fontWeight: 600 } }, "＋ 加一项")) : null,
          U.lookT ? people.map(nm => { const q = looks.findIndex(x => x.who && (x.who.indexOf(nm) >= 0 || nm.indexOf(x.who) >= 0)), look = q >= 0 ? looks[q].look : "";
            return h("div", { key: nm, "data-wk": "serlook", style: { padding: "10px 0 4px", borderTop: "1px solid " + th.line, marginTop: 6 } },
              h("div", { style: { fontSize: k.FS(12), color: th.accent, fontWeight: 700 } }, nm + " 的" + U.lookT),
              inp(look, v => set({ looks: q >= 0 ? looks.map((x, z) => z === q ? Object.assign({}, x, { look: v }) : x) : looks.concat([{ who: nm, look: v }]) }), "穿什么（空着就照这一趟配）", "look", 2)); }) : null)) : null
      ], big(U.goBtn, go, "go", !them.length || !String(d.place || "").trim()));
    }

    const cs = list.find(t => t.id === openId);
    if (cs) {
      const ids = cs.ids || [], name = ids.map(nameOf).join("、"), b0 = String(busy);
      const patch = fn => put(loadL(KEY).map(t => t.id === cs.id ? fn(t) : t));
      const fresh = () => loadL(KEY).find(t => t.id === cs.id) || cs;
      const lastI = cs.shots.length - 1, last = cs.shots[lastI] || {};
      const shootImg = async i => {
        const blob = await props.onSeriesReshoot(fresh(), i), key = await putImg("img_" + kind + "_", blob); let old = null;
        patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => { if (j !== i || !x.done) return x; old = x.done.key; return Object.assign({}, x, { done: Object.assign({}, x.done, { key }) }); }) }));
        if (old) delImgs([old]);
      };
      const shootAt = async i => {
        const old = fresh().shots[i]; if (busy || !old) return; let step = "写";
        try {
          setBusy("s:" + i + ":text");
          const r = await props.onSeriesShot(fresh(), i);
          patch(t => Object.assign({}, t, { shots: t.shots.map((x, j) => j === i ? Object.assign({}, x, { done: Object.assign({ key: "", ts: Date.now() }, r) }) : x) }));
          if (old.done) delImgs([old.done.key]);
          scrollToItem("sershot", i);
          step = "图"; setBusy("s:" + i + ":img"); await shootImg(i);
        } catch (e) { busyErr(toast, step === "写" ? "这一张没拍成" : "图没拍成，字已经存好了，点底下「补拍」再试")(e); } finally { setBusy(""); }
      };
      // 挑一个「接下来」（或者她写的那句）：接一张新的，马上拍
      const pickNext = async txt => {
        const v = String(txt || "").trim(); if (!v || busy) return;
        patch(t => Object.assign({}, t, { shots: t.shots.concat([{ pick: v, done: null }]) })); setMine("");
        await shootAt(fresh().shots.length - 1);
      };
      const reshoot = async i => { if (busy) return; setBusy("img:" + i); try { await shootImg(i); } catch (e) { busyErr(toast, "没重拍成")(e); } finally { setBusy(""); } };
      const wrap = async () => { if (busy) return; setBusy("wrap"); try { const r = await props.onSeriesWrap(fresh()); patch(t => Object.assign({}, t, { wrap: { letters: r.letters, ts: Date.now() } })); scrollToItem("serwrap", 0); } catch (e) { busyErr(toast, "没散成场")(e); } finally { setBusy(""); } };
      const delShot = i => confirmDo("删掉这一张？", "后面的接着往下走", async () => { const x = cs.shots[i]; await delImgs([x && x.done && x.done.key]); patch(t => Object.assign({}, t, { shots: t.shots.filter((_, j) => j !== i) })); });
      const del = () => confirmDo("删掉这一趟？", "照片都会删掉（已经存到手机的不受影响）", async () => { await delImgs(cs.shots.map(x => x.done && x.done.key)); put(loadL(KEY).filter(t => t.id !== cs.id)); setOpenId(null); });
      const lines = (arr, hand) => (arr || []).map((x, j) => h("div", { key: j, style: { marginTop: j ? 6 : 0, display: "flex", gap: 8, alignItems: "flex-start" } },
        ids.length > 1 ? h("span", { style: { flexShrink: 0, padding: "0 7px", borderRadius: 999, background: th.soft, color: th.accent, fontSize: k.FS(11), fontWeight: 700, lineHeight: "20px" } }, x.who) : null,
        h("span", { style: { flex: 1, minWidth: 0, fontSize: k.FS(hand ? 14 : 13.5), lineHeight: 1.65, fontFamily: hand ? k.HAND : "inherit" } }, TX(x.line))));
      return page(TX(cs.title), () => setOpenId(null), [
        h("div", { key: "head", "data-wk": "serhead", style: { padding: "8px 2px 18px", textAlign: "center" } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".3em" } }, U.zh),
          h("div", { style: { fontSize: k.FS(15), marginTop: 6, lineHeight: 1.6 } }, TX(cs.place)),
          cs.sub ? h("div", { style: { fontSize: k.FS(12.5), color: th.sub, marginTop: 4, lineHeight: 1.6 } }, TX(cs.sub)) : null,
          h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 4 } }, name + (cs.meIn ? " · 和你" : " · 你没去"))),
        // 寻物的清单：找到的划掉；觅食的几家店照样列着
        (cs.list || []).length ? h("div", { key: "list", "data-wk": "serchecklist", style: { margin: "0 0 20px", padding: "12px 14px", borderRadius: 12, background: "#fff", border: "1px solid " + th.line } },
          h("div", { style: { fontSize: k.FS(11), color: th.accent, letterSpacing: ".2em", marginBottom: 6 } }, U.listT || "清单"),
          cs.list.map((it, q) => { const got = cs.shots.some(x => x.done && x.done.found === it);
            return h("div", { key: q, style: { display: "flex", gap: 8, alignItems: "center", padding: "3px 0", fontSize: k.FS(13), color: got ? th.sub : th.ink, textDecoration: got ? "line-through" : "none" } },
              h("span", { style: { width: 14, height: 14, flexShrink: 0, borderRadius: 3, border: "1.5px solid " + th.accent, background: got ? th.accent : "transparent" } }), TX(it)); })) : null,
        cs.shots.map((x, i) => x.done ? h("div", { key: i, "data-wk": "sershot", "data-i": i, style: { marginBottom: 30 } },
          h("div", { style: { fontSize: k.FS(11), color: th.sub, marginBottom: 6 } }, String(i + 1).padStart(2, "0") + "　" + (x.pick ? flat(x.pick) : U.first)),
          x.done.found ? h("div", { "data-wk": "serfound", style: { display: "inline-block", marginBottom: 6, padding: "2px 10px", borderRadius: 999, background: th.accent, color: "#fff", fontSize: k.FS(11) } }, "找到了：" + flat(x.done.found)) : null,
          h("div", { style: { borderRadius: 12, overflow: "hidden", background: th.soft, minHeight: x.done.key ? 0 : 160, boxShadow: "0 16px 32px -22px " + th.glow } }, x.done.key ? h(Img, { k: x.done.key, wk: "serimg" }) : null),
          h(StoryFold, { th, k, text: x.done.moment, label: "这一刻", wk: "sermoment" }),
          (x.done.say || []).length ? h("div", { "data-wk": "sersay", style: { marginTop: 10, padding: "12px 14px", borderRadius: 12, background: "#fff", border: "1px solid " + th.line } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 6 } }, cs.meIn ? "对你说" : "发给你的"), lines(x.done.say)) : null,
          (x.done.thought || []).length ? h("div", { "data-wk": "serthought", style: { marginTop: 8, padding: "12px 14px", borderRadius: 12, background: th.soft, color: th.ink } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.sub, letterSpacing: ".2em", marginBottom: 6 } }, "没说出口的"), lines(x.done.thought, true)) : null,
          x.done.side ? h("div", { "data-wk": "serside", style: { marginTop: 8, padding: "10px 12px", borderLeft: "2px solid " + th.accent, fontSize: k.FS(12.5), color: th.ink, lineHeight: 1.7 } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".2em", marginBottom: 4 } }, U.sideZh), TX(x.done.side)) : null,
          h("div", { style: { display: "flex", gap: 16, justifyContent: "flex-end", marginTop: 8, flexWrap: "wrap" } },
            btn(busy === "img:" + i || b0 === "s:" + i + ":img" ? "在拍…" : x.done.key ? "重拍这张图" : "补拍这张图", () => K().fixThen(reshoot, !!x.done.key)(i), "reshoot", !!busy),
            btn(b0.indexOf("s:" + i + ":") === 0 ? "在重来…" : "这张重来", () => shootAt(i), "redo", !!busy),
            x.done.key ? btn("存到手机", () => saveKey(x.done.key, U.zh + "-" + flat(cs.title) + "-" + (i + 1), toast), "save") : null,
            i > 0 && !cs.wrap ? btn("删掉这张", () => delShot(i), "delshot", !!busy) : null)) : null),
        // 接下来：最后一张拍好了、还没散场，摆三个「接下来」和一格自己写
        !cs.wrap && last.done && !busy ? h("div", { key: "next", "data-wk": "sernext", "data-i": "n", style: { margin: "0 0 18px", padding: "14px 14px 10px", borderRadius: 14, background: "#fff", border: "1px solid " + th.line } },
          h("div", { style: { fontSize: k.FS(12.5), fontWeight: 700, marginBottom: 8 } }, "接下来"),
          (last.done.nexts || []).map((n, j) => h("button", { key: j, "data-wk": "serbtn", "data-part": "next", onClick: () => pickNext(n), className: "active:opacity-70",
            style: { display: "block", width: "100%", textAlign: "left", margin: "0 0 8px", padding: "10px 12px", minHeight: 40, borderRadius: 10, border: "1px solid " + th.line, background: th.soft, color: th.ink, fontSize: k.FS(13), lineHeight: 1.5 } }, TX(n))),
          inp(mine, setMine, "或者自己写一句接下来发生什么", "mine", 1),
          h("div", { style: { textAlign: "right" } }, btn("就这个", () => pickNext(mine), "mynext", !mine.trim())),
          // 结束挪到这一块最底下（她 2026-12-04「你看就进场然后就散场了」：原来底下那颗大键就是结束，拍完第一张一点就没了）
          h("div", { style: { textAlign: "center", marginTop: 6, paddingTop: 8, borderTop: "1px dashed " + th.line } }, btn("不拍了，" + U.endBtn, wrap, "wrap", !!busy))) : null,
        cs.wrap ? h("div", { key: "wrap", "data-wk": "serwrap", "data-i": 0, style: { margin: "6px 4px 26px", padding: "24px 20px 20px", background: "#fbf8f2", color: "#3a3330", borderRadius: 3, transform: "rotate(-0.5deg)", boxShadow: "0 18px 34px -18px rgba(0,0,0,.4)", fontFamily: k.HAND, fontSize: k.FS(16), lineHeight: 1.75, whiteSpace: "pre-wrap" } },
          h("div", { style: { fontFamily: "inherit", fontSize: k.FS(12), color: "#a08a76", letterSpacing: ".2em", marginBottom: 12 } }, U.wrapT),
          (cs.wrap.letters || []).map((n, j) => h("div", { key: j, style: { marginTop: j ? 20 : 0 } }, TX(n.text), h("div", { style: { textAlign: "right", marginTop: 8 } }, "—— " + n.who)))) : null,
        // 结束了也能接回去（她 2026-12-04）：信收起来，从最后一张接着往下
        cs.wrap ? h("div", { key: "unwrap", style: { textAlign: "center", margin: "-12px 0 18px" } }, btn("还没结束，接着拍", () => patch(t => Object.assign({}, t, { wrap: null })), "unwrap", !!busy)) : null,
        h("div", { key: "del", style: { textAlign: "center", marginTop: 20 } }, btn("删掉这一趟", del, "delser"))
      ], !last.done ? big(b0.indexOf("s:") === 0 ? (b0.split(":")[2] === "img" ? "字存好了，在拍图…" : "在写这一张…") : lastI === 0 ? U.firstBtn : "拍这一张", () => shootAt(lastI), "shoot", !!busy)
        : !cs.wrap ? big(b0.indexOf("s:") === 0 ? "在拍…" : busy === "wrap" ? "在收尾…" : mine.trim() ? "就按这句接着拍" : "接着拍", () => mine.trim() ? pickNext(mine) : scrollToItem("sernext", "n"), "more", !!busy)
        : h("div", { style: { textAlign: "center", color: th.sub, fontSize: k.FS(12.5), padding: "8px 0" } }, "这一趟结束了"));
    }

    return page(U.zh, props.onBack, [
      h("div", { key: "hero", "data-wk": "serhero", style: { margin: "4px 0 22px", padding: "32px 20px 24px", borderRadius: 18, textAlign: "center", background: U.hero, color: "#fff" } },
        h("div", { style: { fontSize: k.FS(11), color: "rgba(255,255,255,.75)", letterSpacing: ".5em", marginBottom: 8 } }, U.heroK),
        h("div", { style: { fontSize: k.FS(27), fontWeight: 800, letterSpacing: ".1em" } }, U.heroT),
        h("div", { style: { fontSize: k.FS(12.5), color: "rgba(255,255,255,.85)", lineHeight: 1.75, marginTop: 12 } }, U.hero1, h("br"), "拍一张，你挑接下来发生什么，想停就" + U.endBtn + "。"),
        h("div", { style: { display: "inline-block", marginTop: 14, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.4)", color: "rgba(255,255,255,.85)", fontSize: k.FS(11) } }, "排一次 · 每张一次（一张图） · " + U.endBtn + "一次")),
      list.length ? list.map(t => { const s0 = t.shots.find(x => x.done && x.done.key), n = t.shots.filter(x => x.done).length;
        return h("button", { key: t.id, "data-wk": "seritem", onClick: () => setOpenId(t.id), className: "active:opacity-80",
          style: { display: "flex", width: "100%", margin: "0 0 14px", padding: 0, border: "1px solid " + th.line, borderRadius: 14, overflow: "hidden", textAlign: "left", color: th.ink, background: "#fff" } },
          h("div", { style: { width: 78, flexShrink: 0, background: th.soft, position: "relative" } }, s0 ? h(Img, { k: s0.done.key, style: { height: "100%", objectFit: "cover", position: "absolute", inset: 0 } }) : null),
          h("div", { style: { flex: 1, minWidth: 0, padding: "14px 12px 12px" } },
            h("div", { style: { fontSize: k.FS(10.5), color: th.accent, letterSpacing: ".1em", marginBottom: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.place)),
            h("div", { style: { fontSize: k.FS(16), fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, flat(t.title)),
            h("div", { style: { fontSize: k.FS(11.5), color: th.sub, marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (t.ids || []).map(nameOf).join(" · ") + (t.meIn ? " · 和你" : ""))),
          h("div", { style: { width: 60, flexShrink: 0, borderLeft: "1px solid " + th.line, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" } },
            t.wrap ? h("div", { style: { fontSize: k.FS(13), fontWeight: 700, color: th.accent } }, "完")
              : [h("div", { key: "n", style: { fontSize: k.FS(20), fontWeight: 800, lineHeight: 1 } }, n), h("div", { key: "t", style: { fontSize: k.FS(10.5), color: th.sub } }, "张")])); })
        : empty("还没有，点下面开始")
    ], big(loadDraft() ? "接着上次没走的那一趟" : U.newBtn, () => setDraft(loadDraft() || blank()), "new"));
  }



  window.CameraTour = CameraTour;
  window.CameraAd = CameraAd;
  window.CameraFashion = CameraFashion;
  window.CameraCalendar = CameraCalendar;
  window.CameraPaint = CameraPaint;
  window.CameraBook = CameraBook;
  window.CameraCos = CameraCos;
  window.CameraBall = CameraBall;
  window.CameraSeries = CameraSeries;
  window.CameraSeriesUI = SERIES_UI;
  window.CameraShow = CameraShow;
  window.CameraMovie = CameraMovie;
  window.CameraWorlds = CameraWorlds;
})();
