// ============================================================
// 给自己（她 2026-12-11 转群友：「信息能不能做跟微信一样可以给自己发东西、生图之类的」）
//   · 「信息」聊天列表最上面一行，名字和头像照当前面具；点进来是一个只有自己的对话
//   · 发字、发照片当备忘；「画自拍」带当前面具的参考照锁脸，「画别的」不带参考照
//   · 没有人回、不花聊天调用、不进任何人的记忆；查手机、给 TA 看手机都不摆这一行
//   · 存档：x_selfChat = [{ id, ts, text?, img?(img_ 键), drawn?: "self"|"other" }]，走 loadJSON/saveJSON（进 IDB）
//   · 生图本身由 app.js 递进来（onDraw）：自拍要用面具的外貌和参考照，那些都在 App 里
// ============================================================
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_selfChat", MAX = 2000;
  const load = () => { try { const a = loadJSON(KEY, []); return Array.isArray(a) ? a.filter(x => x && x.id) : []; } catch (e) { return []; } };
  const save = a => { try { saveJSON(KEY, a.slice(-MAX)); } catch (e) {} try { window.dispatchEvent(new Event("selfchat-changed")); } catch (e) {} };
  const uid = () => "sc_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const last = () => { const a = load(); return a[a.length - 1] || null; };
  const lastLine = m => !m ? "" : m.text ? String(m.text) : m.drawn === "self" ? "[自拍]" : m.img ? "[图片]" : "";

  function Pic({ k, onLong }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k || null) : null;
    const t = useRef(null);
    return url ? h("img", { src: url, alt: "", onContextMenu: e => { e.preventDefault(); onLong(); },
      onTouchStart: () => { t.current = setTimeout(onLong, 550); }, onTouchEnd: () => clearTimeout(t.current), onTouchMove: () => clearTimeout(t.current),
      style: { maxWidth: 220, maxHeight: 320, borderRadius: 10, display: "block", WebkitTouchCallout: "none" } })
      : h("div", { style: { width: 160, height: 120, borderRadius: 10, background: "rgba(0,0,0,.06)" } });
  }

  function SelfChat(props) {
    const t = useTheme();
    const [list, setList] = useState(load);
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState("");   // "" | "self" | "other" | "pic"
    const [menu, setMenu] = useState(null); // 长按的那一条
    const endRef = useRef(null), fileRef = useRef(null);
    useEffect(() => { const on = () => setList(load()); window.addEventListener("selfchat-changed", on); return () => window.removeEventListener("selfchat-changed", on); }, []);
    useEffect(() => { try { endRef.current && endRef.current.scrollIntoView({ block: "end" }); } catch (e) {} }, [list.length, busy]);
    const toast = m => (props.toast || window.__toast || function () {})(m);
    const push = m => { const a = load().concat([Object.assign({ id: uid(), ts: Date.now() }, m)]); save(a); setList(a); };
    const send = () => { const x = draft.trim(); if (!x) return; push({ text: x }); setDraft(""); };
    const putBlob = async blob => { const key = "img_selfchat_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); await idbImgPut(key, blob); return key; };
    const pick = async e => {
      const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      setBusy("pic");
      try { const d = await resizeImageFile(f, 1600, 0.88); const b = typeof dataUrlToBlob === "function" ? dataUrlToBlob(d) : f; push({ img: await putBlob(b) }); }
      catch (er) { toast("这张图没读出来"); } finally { setBusy(""); }
    };
    // 画：输入框里写的就是画什么；自拍带参考照锁脸，别的不带
    const draw = async kind => {
      if (busy) return;
      const what = draft.trim();
      if (!what) { toast(kind === "self" ? "先在框里写一句这张自拍拍的是什么" : "先在框里写一句画什么"); return; }
      if (!props.onDraw) return;
      setBusy(kind);
      try {
        const blob = await props.onDraw(kind, what);
        if (!blob) throw new Error("没拿到图");
        push({ text: what, img: await putBlob(blob), drawn: kind }); setDraft("");
      } catch (er) { toast("没画出来：" + ((er && er.message) || er)); }
      finally { setBusy(""); }
    };
    const del = m => { const a = load().filter(x => x.id !== m.id); save(a); setList(a); setMenu(null); };
    const saveImg = async m => { setMenu(null); let ok = false; try { ok = typeof saveImgOriginal === "function" && await saveImgOriginal(m.img, "给自己-" + m.id); } catch (e) {} if (!ok) toast("没存成"); };
    const copy = m => { setMenu(null); try { navigator.clipboard.writeText(m.text || ""); toast("复制好了"); } catch (e) { toast("没复制成"); } };
    const btn = (zh, on, wk, dis) => h("button", { "data-wk": wk, onClick: on, disabled: !!dis, className: "active:opacity-60 shrink-0",
      style: { minHeight: 34, padding: "0 10px", borderRadius: 999, border: "1px solid " + t.line, background: "transparent", color: t.sub, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", opacity: dis ? .5 : 1 } }, zh);
    const day = at => typeof fmtStamp === "function" ? fmtStamp(at) : "";   // 跟聊天列表同一支（自己的东西照现实的钟）
    return h("div", { "data-wk": "selfchatpage", className: "h-full flex flex-col", style: { background: t.bg } },
      typeof Head === "function" ? h(Head, { zh: props.title || "我", onBack: props.onBack }) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "10px 14px 16px" } },
        !list.length ? h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.8, padding: "40px 10px" } },
          "发给自己的字和照片都留在这儿，没有人会回，也不进任何人的记忆。", h("br"), "框里写一句画什么，点「画自拍」会带你这张面具的参考照，点「画别的」不带。") : null,
        list.map((m, i) => h("div", { key: m.id, "data-wk": "selfchatmsg", style: { display: "flex", flexDirection: "column", alignItems: "flex-end", marginTop: 12 } },
          (i === 0 || m.ts - list[i - 1].ts > 5 * 60000) ? h("div", { style: { alignSelf: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, margin: "4px 0 8px" } }, day(m.ts)) : null,
          m.img ? h(Pic, { k: m.img, onLong: () => setMenu(m) }) : null,
          m.text ? h("div", { "data-wk": "selfchatbubble", onContextMenu: e => { e.preventDefault(); setMenu(m); }, onClick: () => setMenu(m),
            style: { marginTop: m.img ? 4 : 0, maxWidth: "78%", padding: "8px 12px", borderRadius: 12, background: m.drawn ? "transparent" : t.bg2, border: "1px solid " + t.line, color: m.drawn ? t.fog : t.ink,
              fontFamily: F_BODY, fontSize: m.drawn ? "calc(11.5px * var(--app-fs, 1))" : "calc(14.5px * var(--app-fs, 1))", lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" } },
            m.drawn ? (m.drawn === "self" ? "自拍：" : "画的：") + m.text : m.text) : null)),
        busy === "self" || busy === "other" ? h("div", { style: { textAlign: "right", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, marginTop: 12 } }, "在画…") : null,
        h("div", { ref: endRef })),
      h("div", { "data-wk": "selfchatbar", style: { borderTop: "1px solid " + t.line, background: t.bg2, padding: "8px 12px calc(env(safe-area-inset-bottom) + 8px)" } },
        h("div", { className: "flex items-center", style: { gap: 6, marginBottom: 6, overflowX: "auto" } },
          btn(busy === "pic" ? "读图中…" : "发照片", () => fileRef.current && fileRef.current.click(), "selfchatpic", !!busy),
          btn(busy === "self" ? "在画…" : "画自拍", () => draw("self"), "selfchatselfie", !!busy),
          btn(busy === "other" ? "在画…" : "画别的", () => draw("other"), "selfchatdraw", !!busy)),
        h("input", { ref: fileRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: pick }),
        h("div", { className: "flex items-end", style: { gap: 8 } },
          h("textarea", { "data-wk": "selfchatinput", value: draft, rows: 1, onChange: e => { setDraft(e.target.value); if (typeof fitTextarea === "function") fitTextarea(e.target); }, placeholder: "写点什么，或者写一句画什么",
            style: { flex: 1, minWidth: 0, resize: "none", maxHeight: 140, border: "1px solid " + t.line, borderRadius: 10, background: t.bg, color: t.ink, padding: "8px 10px", fontFamily: F_BODY, fontSize: 16, lineHeight: 1.5 } }),
          h("button", { "data-wk": "selfchatsend", onClick: send, disabled: !draft.trim(), className: "active:opacity-70 shrink-0",
            style: { minHeight: 38, padding: "0 14px", borderRadius: 10, background: t.ink, color: t.bg2, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", opacity: draft.trim() ? 1 : .4 } }, "发送"))),
      menu ? h("div", { onClick: () => setMenu(null), style: { position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.25)", display: "flex", alignItems: "flex-end" } },
        h("div", { "data-wk": "selfchatmenu", onClick: e => e.stopPropagation(), style: { width: "100%", background: t.bg2, borderRadius: "14px 14px 0 0", padding: "8px 0 calc(env(safe-area-inset-bottom) + 8px)" } },
          [menu.text ? ["复制", () => copy(menu)] : null, menu.img ? ["保存图片", () => saveImg(menu)] : null, ["删除", () => del(menu)], ["取消", () => setMenu(null)]].filter(Boolean)
            .map(([zh, fn]) => h("button", { key: zh, onClick: fn, className: "w-full active:opacity-60", style: { minHeight: 48, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", color: zh === "删除" ? "#c0503f" : t.ink } }, zh)))) : null);
  }
  window.SelfChat = SelfChat;
  window.SelfChatKit = { load, last, lastLine, KEY };
})();
