(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.AmbientMaterial = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  // 网页卡片只说一句发过什么（engine.js htmlCardBriefOf）：这份素材给发朋友圈、写纸条这些，用不着整段代码
  const textOf = m => { const c = String((m && m.content) || ""); const b = typeof htmlCardBriefOf === "function" ? htmlCardBriefOf(c) : null; return (b || c).replace(/\s+/g, " ").trim(); };
  const contextAllows = m => !(typeof globalThis !== "undefined" && globalThis.ChatContextFilter && globalThis.ChatContextFilter.isExcluded(m));
  const valid = m => !!(m && contextAllows(m) && !m.recalled && m.kind !== "ooc" && m.kind !== "system" && m.role !== "system" && textOf(m));
  const who = (m, userName, charName) => {
    if (m.role === "user" || m.role === "narration") return m.role === "narration" ? "场景" : userName;
    return m.senderName || charName || "角色";
  };
  const pushMessages = (out, messages, source, userName, charName, sinceTs, fromTs, untilTs) => {
    (messages || []).forEach(m => {
      const ts = Number(m && m.ts || 0);
      if (!valid(m) || (Number.isFinite(fromTs) ? ts < fromTs : ts <= sinceTs) || (Number.isFinite(untilTs) && ts >= untilTs)) return;
      out.push({ ts, source, speaker: who(m, userName, charName), text: textOf(m) });
    });
  };
  const collect = (charId, data, opts) => {
    data = data || {}; opts = opts || {};
    const out = [], sinceTs = Number(opts.sinceTs) || 0;
    const fromTs = opts.fromTs == null ? NaN : Number(opts.fromTs), untilTs = opts.untilTs == null ? NaN : Number(opts.untilTs);
    const userName = opts.userName || "用户", charName = opts.charName || "角色";
    pushMessages(out, (data.chats || {})[charId], "私聊", userName, charName, sinceTs, fromTs, untilTs);
    ((data.offlines || {})[charId] || []).forEach(s => pushMessages(out, s && s.msgs, "单人线下", userName, charName, sinceTs, fromTs, untilTs));
    (data.groups || []).filter(g => (g.memberIds || []).includes(charId)).forEach(g => {
      const groupName = g.name ? "群聊·" + g.name : "群聊";
      pushMessages(out, (data.groupChats || {})[g.id], groupName, userName, charName, sinceTs, fromTs, untilTs);
      ((data.groupOfflines || {})[g.id] || []).forEach(s => pushMessages(out, s && s.msgs, "群线下·" + (g.name || "群聊"), userName, charName, sinceTs, fromTs, untilTs));
    });
    out.sort((a, b) => a.ts - b.ts);
    const limit = opts.limit === 0 ? 0 : Math.max(1, Number(opts.limit) || 20);
    return limit ? out.slice(-limit) : out;
  };
  // stamp：可选，把 ts 写成给模型看的时间（如「昨天 21:40」）。不带时间时，昨晚聊的跟刚聊的看起来一样新，
  //   他隔天发朋友圈还在说昨晚那件事（她 2026-10-22）
  const format = (rows, stamp) => (rows || []).map(x => (typeof stamp === "function" && x.ts ? "[" + stamp(x.ts) + "] " : "") + "【" + x.source + "】" + x.speaker + "：" + x.text).join("\n");
  return { collect, format };
});
