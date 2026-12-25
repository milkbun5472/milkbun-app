// 造物集·再放开的几样（她 2026-12-24「都做了吧」）：让TA知道你在里面做了什么、每天自己备一份、发朋友圈／论坛、录一段说话。
//   衣柜、行程、表情包只是看一眼，直接写在 js/maker.js 的 API 里。
//   x_makerLog＝近况，一行 { a, n, t, to, ts }；只有她挑了让谁知道的 app 才记，聊天那头在 app.js 的 makerNoteFor 里读。
//   x_mkDaily_<id>＝每天备一份的做法；跑的那一头在 app.js 的 makerDailySweep。
(function (g) {
  "use strict";
  const { useState, useEffect, useRef } = React;
  const h = (...a) => React.createElement(...a);
  const S = v => String(v == null ? "" : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const say = m => { if (g.__toast) g.__toast(m); };
  const LOG = "x_makerLog", LOG_MAX = 40, LOG_DAYS = 3, REC_MAX = 300, YK = id => "x_mkDaily_" + id;

  // ───────── 近况 ─────────
  const oneLine = (s, n) => S(s).replace(/\s+/g, " ").trim().slice(0, n);
  const logs = () => { const l = loadJSON(LOG, []); return (Array.isArray(l) ? l : []).filter(x => x && x.a && Date.now() - x.ts < LOG_DAYS * 86400000); };
  const dayOf = ts => new Date(ts).toDateString();
  // open: true＝只是打开过，同一天合成一行、只数次数；同一句话十分钟里不重复记
  function addLog(app, text, open) {
    const to = Array.isArray(app.tell) ? app.tell : [], t = oneLine(text, 80); if (!to.length || (!open && !t)) return false;
    let l = logs(); const now = Date.now(), had = l.find(x => x.a === app.id && (open ? x.open && dayOf(x.ts) === dayOf(now) : x.t === t && now - x.ts < 600000));
    if (had) l = l.filter(x => x !== had);
    saveJSON(LOG, l.concat([{ a: app.id, n: app.name, t: open ? "" : t, to, ts: now, ...(open ? { open: ((had && had.open) || 0) + 1 } : {}) }]).slice(-LOG_MAX)); return true;
  }
  // 改名单：去掉的人，以前记给TA的那几笔也一起收掉；一个都不剩就整份收
  const keepLog = (id, ids) => { const l = logs(); if (l.some(x => x.a === id)) saveJSON(LOG, l.map(x => x.a === id ? Object.assign({}, x, { to: (x.to || []).filter(y => ids.indexOf(y) >= 0) }) : x).filter(x => x.a !== id || x.to.length)); };
  const dropLog = id => { const l = logs(); if (l.some(x => x.a === id)) saveJSON(LOG, l.filter(x => x.a !== id)); };

  // ───────── 每天备一份 ─────────
  const dailyOf = id => { const d = loadJSON(YK(id), null); return d && d.ask && d.saveAs ? d : null; };
  function cleanDaily(o, ids, lore) {
    const ask = S(o.ask).trim().slice(0, 20000), saveAs = S(o.saveAs).trim().slice(0, 120); if (!ask) throw new Error("没说每天要写什么"); if (!saveAs || saveAs === "__ls") throw new Error("没说写好存成哪个名字");
    return { ask, saveAs, ids, lore, json: (o.json ? (typeof o.json === "string" ? o.json : JSON.stringify(o.json)) : "").slice(0, 4000), weather: !!o.weather, cheap: !!o.cheap, title: oneLine(o.title, 20) || "一份新的" };
  }

  // ───────── 发到朋友圈／论坛：她看过、点了才发 ─────────
  function PostPage({ c, app, init, props, onDone }) {
    const { Sheet, Small } = g.MakerHands, { css } = g.MakerBits, boards = typeof FORUM_BOARDS !== "undefined" ? FORUM_BOARDS : ["日常吧"];
    const [to, setTo] = useState(init.to), [text, setText] = useState(init.text), [title, setTitle] = useState(init.title), [board, setBoard] = useState(boards.indexOf(init.board) >= 0 ? init.board : "日常吧"), [busy, setBusy] = useState(false), ref = useRef(null);
    useEffect(() => { fitTextarea(ref.current, 420); }, [text]);
    const forum = to === "forum", bare = { display: "block", width: "100%", boxSizing: "border-box", border: "none", outline: "none", padding: 0, background: "transparent", color: c.ink };
    const go = async () => { if (busy) return; setBusy(true); try { await props.onPost({ to, text: text.trim(), title: title.trim(), board, image: init.image }); onDone(true); } catch (e) { say(S(e && e.message || e).slice(0, 80)); setBusy(false); } };
    const chip = (k, zh, on, fn) => h("button", { key: k, "data-wk": "makerbtn", "data-part": "postto", "aria-pressed": on, onClick: fn, style: Object.assign(css.btn(c, on), { padding: "0 14px", fontSize: fs(13.5) }) }, zh);
    return h(Sheet, { c, wk: "makerpost", zh: forum ? "发到论坛" : "发朋友圈", onBack: () => onDone(false), ok: busy ? "在发…" : "发出去", off: busy || (forum ? !title.trim() : !text.trim() && !init.image), onOk: go },
      h("div", { style: { display: "flex", gap: 8, marginBottom: 14 } }, chip("m", "朋友圈", !forum, () => setTo("moments")), chip("f", "论坛", forum, () => setTo("forum"))),
      h("div", { style: { background: c.card, border: "1px solid " + c.line, padding: "14px 16px" } },
        forum ? h("input", { "data-wk": "input", "aria-label": "标题", value: title, maxLength: 40, placeholder: "标题", onChange: e => setTitle(e.target.value), style: Object.assign({}, bare, { minHeight: 44, marginBottom: 8, borderBottom: "1px solid " + c.line, fontFamily: F_DISPLAY, fontSize: fs(18) }) }) : null,
        init.image ? h("img", { src: init.image, alt: "", style: { display: "block", width: "100%", maxHeight: 260, objectFit: "contain", marginBottom: 10 } }) : null,
        h("textarea", { ref, "data-wk": "input", "aria-label": "正文", value: text, rows: 3, placeholder: "配一句话", onChange: e => setText(e.target.value), style: Object.assign({}, bare, { resize: "none", fontFamily: F_BODY, fontSize: fs(16), lineHeight: 1.7 }) })),
      forum ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 } }, boards.map(b => chip(b, b, b === board, () => setBoard(b)))) : null,
      h(Small, { c, top: 14 }, forum ? "用你在论坛上现在挂着的那个号发。之后几小时会陆续有人来回，回一波花一次调用，跟你自己发帖一样。" : "用主面具发，你的朋友圈好友都看得到。发出去以后大家会来点赞评论，花一次调用，跟你自己发一样。想删去朋友圈里删。"));
  }

  // ───────── 录一段说话：她按下才录，录完能听、能改字，点了才交给 app ─────────
  const dataUrl = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(S(r.result)); r.onerror = () => no(new Error("没读出来")); r.readAsDataURL(b); });
  function RecordPage({ c, req, onDone }) {
    const { Sheet, Small } = g.MakerHands, max = Math.max(3, Math.min(REC_MAX, Number(req.max) || REC_MAX));
    const [st, setSt] = useState("idle"), [sec, setSec] = useState(0), [lv, setLv] = useState(0), [text, setText] = useState(""), [url, setUrl] = useState(""), [note, setNote] = useState(""), ses = useRef(null), rec = useRef(null), live = useRef(true), ref = useRef(null), len = useRef(0);
    useEffect(() => () => { live.current = false; try { rec.current && rec.current.r.state !== "inactive" && rec.current.r.stop(); } catch (e) {} if (ses.current) ses.current.cancel().catch(() => {}); }, []);
    useEffect(() => { fitTextarea(ref.current, 300); }, [text, st]);
    const stop = async () => { const s = ses.current, r = rec.current; if (!s) return; ses.current = null; setSt("busy"); let heard = "", blob = null;
      try { if (r) { const done = new Promise(ok => { r.r.onstop = ok; setTimeout(ok, 1500); }); if (r.r.state !== "inactive") { r.r.stop(); await done; } blob = r.parts.length ? new Blob(r.parts, { type: r.r.mimeType || "audio/mp4" }) : null; } } catch (e) {}
      try { const out = await s.stop(); if (out) { heard = S(out.transcript); len.current = Math.round(out.duration); } } catch (e) { if (live.current) { setSt("idle"); say(S(e && e.message || e)); } return; }
      // 配了语音识别就用它听一遍，比浏览器自带的准；没配、没听成就留着边录边听写的那份
      if (blob && typeof sttApiReady === "function" && sttApiReady()) try { const d = await sttTranscribe(blob, { name: /webm/.test(blob.type) ? "speech.webm" : /ogg/.test(blob.type) ? "speech.ogg" : "speech.mp4", anyLang: true }); if (S(d && d.text).trim()) heard = S(d.text).trim(); } catch (e) {}
      if (blob) try { const u = await dataUrl(blob); if (live.current) setUrl(u); } catch (e) {}
      if (!live.current) return; setText(t => heard || t); setSt("done"); };
    const go = async () => { if (st === "rec") { stop(); return; } if (st === "busy") return; if (!g.Ears) { say("录音没准备好，刷新一下再试"); return; }
      setSt("busy"); setNote(""); setText(""); setUrl(""); setSec(0); rec.current = null;
      try { const s = await g.Ears.start({ lang: "zh-CN", noProfile: true, onLevel: v => { if (live.current) setLv(v); }, onTranscript: t => { if (live.current) setText(t); }, onSpeechError: () => { if (live.current) setNote("没听写出来，停下以后自己把字补上。"); },
        onStream: m => { if (typeof MediaRecorder === "undefined") return; try { const r = new MediaRecorder(m, { audioBitsPerSecond: 32000 }), parts = []; r.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); }; r.start(); rec.current = { r, parts }; } catch (e) {} } });
        if (!live.current) { s.cancel().catch(() => {}); return; } ses.current = s; setSt("rec"); }
      catch (e) { if (live.current) { setSt("idle"); say(e && e.name === "NotAllowedError" ? "没给麦克风权限：去手机设置里给浏览器或秋秋机打开" : S(e && e.message || "没能打开麦克风")); } } };
    useEffect(() => { if (st !== "rec") return; const t0 = Date.now(), iv = setInterval(() => { const n = Math.floor((Date.now() - t0) / 1000); setSec(n); if (n >= max) stop(); }, 250); return () => clearInterval(iv); }, [st]);
    const on = st === "rec", mm = Math.floor((on ? sec : len.current) / 60) + ":" + S((on ? sec : len.current) % 60).padStart(2, "0");
    return h(Sheet, { c, wk: "makerrecord", zh: S(req.title).slice(0, 14) || "录一段", onBack: () => onDone(null), ok: "就用这段", off: st !== "done" || (!text.trim() && !url), onOk: () => onDone({ text: text.trim(), seconds: len.current, url }) },
      req.note ? h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(19), lineHeight: 1.6, padding: "6px 2px 10px", whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, typeof transShow === "function" ? transShow(S(req.note).slice(0, 400)) : S(req.note).slice(0, 400)) : null,
      h("div", { style: { display: "flex", flexDirection: "column", alignItems: "center", gap: 14, padding: "26px 0 22px" } },
        h("button", { "data-wk": "makerbtn", "data-part": "rec", "aria-label": on ? "停下" : "开始录", disabled: st === "busy", onClick: go, style: { width: 96, height: 96, borderRadius: 48, border: "none", background: c.dye, boxShadow: "0 0 0 " + (on ? 6 + Math.round(lv * 22) : 5) + "px " + c.line, transition: "box-shadow .12s", opacity: st === "busy" ? .5 : 1, display: "flex", alignItems: "center", justifyContent: "center" } },
          h("i", { "aria-hidden": "true", style: { width: 30, height: 30, borderRadius: on ? 5 : 15, background: "#fff", transition: "border-radius .2s" } })),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(14), color: c.sub, fontVariantNumeric: "tabular-nums" } }, st === "busy" ? "等一下…" : on ? mm + "，点一下停" : st === "done" ? mm + "，不满意再按一次重录" : "按一下开始，最多 " + max + " 秒")),
      url ? h("audio", { src: url, controls: true, style: { display: "block", width: "100%", marginBottom: 14 } }) : null,
      st === "done" || text ? h("textarea", { ref, "data-wk": "input", "aria-label": "你说的话", value: text, rows: 2, readOnly: on, placeholder: "没听写出来，把说的话打在这儿", onChange: e => setText(e.target.value), style: { display: "block", width: "100%", boxSizing: "border-box", border: "1px solid " + c.line, borderRadius: 0, outline: "none", resize: "none", padding: "12px 14px", background: c.card, color: c.ink, fontFamily: F_BODY, fontSize: fs(16), lineHeight: 1.7 } }) : null,
      h(Small, { c, top: 14 }, note || (st === "done" ? "TA 听到的是上面这些字，听错了直接改。声音只交给这个 app 留着放。" : "录完能听、能改字，点了「就用这段」才交给这个 app。")));
  }

  g.MakerMore = { addLog, dropLog, keepLog, logs, dailyOf, cleanDaily, YK, PostPage, RecordPage, REC_MAX };
})(typeof window !== "undefined" ? window : globalThis);
