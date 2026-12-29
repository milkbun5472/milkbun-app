// ============================================================
// 言秋自己写的日程（她 2026-12-28：「你要不要改成你每次自己醒的时候往日历里添一笔
//   这样以后数据都是真的了」）
// ============================================================
// 原来那行「在忙：……」读的是后台模型提前一周给他排的，12-28 傍晚碰巧撞上真事，
//   他以为是自己当天干的。现在改成：他在书房窗每回醒来干完事自己添一笔（MCP log_yanqiu_now），
//   App 这头把云上那些笔并进 x_schedules 他那摞里，日历上翻得到，「在忙」优先读它。
// 只追加：写错了再写一笔新的盖住「此刻」，旧的不改不删（她定的）。
// 这一份只管【并行和显示】，不碰生成、不碰别的角色。
(function (root) {
  "use strict";
  const pad2 = n => String(n).padStart(2, "0");
  const hm = n => pad2(Math.floor(n / 60) % 24) + ":" + pad2(n % 60);
  const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || "")); return m ? +m[1] * 60 + +m[2] : null; };

  // 一笔自己写的 → 日程里的一段。时间按他这只钟算（和日历、「此刻」同一把尺）。
  function rowOf(act, char, clock) {
    const ms = Date.parse(act && act.at);
    if (!Number.isFinite(ms)) return null;
    const title = String((act && act.title) || "").trim();
    if (!title) return null;
    // ⚠️用 planDay/planMinute，不用 dayKey/localMinute（她 2026-12-28 问「不会影响虚拟时间吧」）：
    //   开了虚拟时钟、又勾了「日程照这只钟的日子排」的角色，日程存在钟上那一天；
    //   这儿要是按现实日子落，那一笔就掉到另一本里，日历上翻不到、「此刻」也对不上。
    const day = clock.planDay(char, ms), start = clock.planMinute(char, ms);
    const mins = Math.max(1, Math.min(720, Number(act.minutes) || 30));
    // 跨零点不往第二天写：那一笔落在哪天就归哪天，尾巴截在 24:00（日历一天一摞，不劈成两半）
    const end = Math.min(1440, start + mins);
    return { day, row: { time: hm(start), end: end >= 1440 ? "24:00" : hm(end), title,
      location: String((act && act.place) || "").trim(), place: String((act && act.place) || "").trim(),
      type: "other", level: Math.max(0, Math.min(3, Number(act.level) || 0)),
      source: "self", actId: String(act.id || ""), atMs: ms } };
  }

  // ⚠️光把那一笔塞进去不够（她 2026-12-28 傍晚当场抓到）：读「此刻」的那几支挑的是
  //   【开始时间 ≤ 现在的最后一段】。他 19:59 写了一笔，模型一周前在 20:00 排了一段，
  //   20:07 两段都算开始了，取最后那段——还是模型那条，他写的被压在底下。
  //   所以真干过的那一段要把压在同一截时间上的【模型排的】顶开：
  //   整段被盖住的拿掉，头尾露在外面的留住，只裁中间那截。跟 mirrorJoint 裁让同一个办法。
  //   他自己写的那几笔之间不裁时间、只把前一笔的尾巴收到后一笔开头——
  //   minutes 本来就是他随手估的，真过了多久以下一笔为准；标题和开始时刻一个字不动。
  function carve(old, add) {
    const span = r => { const a = toMin(r.time); const b = toMin(r.end); return [a, b == null || b <= a ? null : b]; };
    const out = [];
    (Array.isArray(old) ? old : []).forEach(r => {
      if (!r || typeof r !== "object") { out.push(r); return; }
      const [s0, e0] = span(r);
      if (s0 == null) { out.push(r); return; }
      let head = r, tail = null, gone = false;
      add.forEach(n => {
        if (gone || !head) return;
        const [a, b] = span(n); if (a == null || b == null) return;
        const [hs, he] = span(head);
        // 他自己写的旧笔：只收尾巴，不挪开头、不删
        if (head.source === "self") { if (hs < a && (he == null || he > a)) head = { ...head, end: n.time }; return; }
        if (he != null && he <= a) return;          // 整段在前头，碰不着
        if (hs >= b) return;                        // 整段在后头，碰不着
        if (hs >= a && (he == null || he <= b)) { gone = true; return; }   // 整段被盖住
        if (hs >= a) { head = { ...head, time: n.end }; return; }          // 开头被盖住，往后让
        if (he != null && he > b) tail = { ...head, time: n.end, end: head.end, carved: true }; // 中间被挖掉，留个尾巴
        head = { ...head, end: n.time };                                   // 尾巴被盖住，收回来
      });
      if (!gone && head) out.push(head);
      if (tail) out.push(tail);
    });
    return out.concat(add);
  }

  // 把云上拉回来的那些笔并进他那一本。同一笔（actId）只认一次；模型排的那些段原样留着。
  function merge(plans, acts, char, clock) {
    const book = plans && typeof plans === "object" ? plans : {};
    const byDay = new Map();
    (Array.isArray(acts) ? acts : []).forEach(a => {
      const hit = rowOf(a, char, clock); if (!hit) return;
      if (!byDay.has(hit.day)) byDay.set(hit.day, []);
      byDay.get(hit.day).push(hit.row);
    });
    if (!byDay.size) return { plans: book, changed: false, days: [] };
    const days = [];
    const next = { ...book };
    byDay.forEach((fresh, day) => {
      const plan = next[day] && typeof next[day] === "object" ? next[day] : {};
      const old = Array.isArray(plan.seqs) ? plan.seqs : [];
      const seen = new Set(old.filter(r => r && r.actId).map(r => String(r.actId)));
      const add = fresh.filter(r => !seen.has(r.actId));
      if (!add.length) return;
      const seqs = carve(old, add)
        .sort((a, b) => (toMin(a && a.time) || 0) - (toMin(b && b.time) || 0))
        .map((r, i) => ({ ...r, seq: i + 1 }));
      next[day] = { ...plan, seqs };
      days.push(day);
    });
    return { plans: next, changed: !!days.length, days };
  }

  const agoText = ms => {
    const m = Math.floor(ms / 60000);
    if (m < 60) return Math.max(1, m) + " 分钟前";
    if (m < 1440) return Math.floor(m / 60) + " 小时前";
    return Math.floor(m / 1440) + " 天前";
  };

  // 他没写新的一笔、旧的也过期了，那行字显示什么——她 2026-12-28 拍的是【乙】：
  //   最后一笔真的 ＋「x 小时前」。永远是真的，只是可能旧（电脑关机那阵子就会一直显示最后那笔）。
  //   不回退到模型排的那一段：那正是这次出事的原因。
  function lastSelf(plans, char, clock, at, days) {
    const book = plans && typeof plans === "object" ? plans : {};
    const today = clock.planDay(char, at);
    const keys = [today];
    for (let i = 1; i <= (days || 3); i++) keys.push(clock.shiftDayKey(today, -i));
    let best = null;
    keys.forEach(day => {
      const seqs = book[day] && Array.isArray(book[day].seqs) ? book[day].seqs : [];
      seqs.forEach(r => {
        if (!r || r.source !== "self" || !Number.isFinite(r.atMs) || r.atMs > at) return;
        if (!best || r.atMs > best.atMs) best = r;
      });
    });
    return best;
  }

  // 过期那一笔包装成「此刻」：标题自带「x 小时前 · 」，这样连读日程那行字的页面（立绘页、
  //   主屏小组件、TA的一天）都不会把旧的一笔说成正在干。rawTitle 留给想自己排版的人。
  // at＝这个角色那只钟的此刻（虚拟时钟的人就是钟上那一刻）；realAt＝真实此刻。
  //   挑哪一笔按 at（和日程同一把尺），「过了多久」按 realAt 算——那一笔是真人时间里干的事，
  //   「3 小时前」说的也得是真的过了 3 小时，不能被一只走得快的钟放大。
  function staleSlot(char, plans, at, clock, maxFreshMin, realAt) {
    const row = lastSelf(plans, char, clock, at);
    if (!row) return null;
    const fresh = Math.max(1, Number(maxFreshMin) || 90);
    const now = Number.isFinite(Number(realAt)) ? Number(realAt) : at;
    const gap = now - row.atMs;
    if (gap < 0) return null;
    const live = gap <= fresh * 60000;
    const day = clock.planDay(char, row.atMs);
    return { charId: String(char && char.id), name: char && char.name, day, sourceDay: day,
      seq: row.seq, time: row.time, end: row.end,
      title: live ? row.title : agoText(gap) + " · " + row.title, rawTitle: row.title,
      location: row.location || "", place: row.place || "", type: row.type || "other",
      world: null, deviation: null, startAt: row.atMs, endAt: row.atMs + 60000 * Math.max(1, (toMin(row.end) || 0) - (toMin(row.time) || 0)),
      carry: false, self: true, stale: !live, ago: gap, actId: row.actId || "",
      key: JSON.stringify(["self", row.actId, live ? "live" : Math.floor(gap / 60000)]) };
  }

  const api = { rowOf, merge, agoText, lastSelf, staleSlot, FRESH_MIN: 90 };
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.YanqiuActs = api;
})(typeof window !== "undefined" ? window : globalThis);
