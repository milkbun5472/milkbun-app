// ============================================================
// 一起学 · 开机就要的那一小份（从 js/study.js 搬出来，她 2026-10-18 瘦身）
// ============================================================
// study.js 一整份改成点进一起学才加载；可这几样开机、后台、聊天页就要用：
//   · 「到点让 TA 催我复习」的提醒（app.js 那条后台：dueReviewItems）
//   · 小房间里那门课的横幅、挪课进房（studyCoursesOf、setCourseRoom；chat-rooms.js 数房里的课要 loadSessions）
//   · 老存档的格式迁移（开机等文字库灌完就跑一次，不能等她点进一起学）
// 这些只住这一份；study.js 从这儿取，不另写。window.Study 开机先挂这几支，study.js 加载完换成完整那份。
(function (g) {
  // ---- 存储 ----------------------------------------------------------
  const K_SESS = "x_study_sessions";
  const K_CUR = "x_curricula";
  function loadSessions() { return loadJSON(K_SESS, []); }
  function saveSessions(list) { saveJSON(K_SESS, list); }
  function loadCurricula() { return loadJSON(K_CUR, []); }
  function saveCurricula(list) { saveJSON(K_CUR, list); }
  function findCurriculum(id) { return loadCurricula().find(function (c) { return c.id === id; }) || null; }
  function findCurriculumBySubject(subject) {
    const s = String(subject || "").trim().toLowerCase();
    return loadCurricula().find(function (c) { return String(c.subject || "").trim().toLowerCase() === s; }) || null;
  }
  // 课程 upsert（课程 = 大目标容器：goal + 跨 session 记忆；不再挂 units/progress）
  function saveCurriculum(cur) {
    const all = loadCurricula();
    const i = all.findIndex(function (c) { return c.id === cur.id; });
    if (i >= 0) all[i] = cur; else all.push(cur);
    saveCurricula(all);
  }
  // 把一条 session 摘要并进课程记忆（同 sessionId 覆盖旧摘要）——curriculum 内互通，不碰全局记忆库
  function pushCurriculumSummary(curId, sessionId, text) {
    const all = loadCurricula().map(function (c) {
      if (c.id !== curId) return c;
      const mem = c.memory || { summaries: [] };
      const summaries = (mem.summaries || []).filter(function (s) { return s.sessionId !== sessionId; })
        .concat([{ sessionId: sessionId, text: text, ts: Date.now() }]);
      // 保留 memory 上除 summaries 外的一切（review_items 等）——曾整体重建导致间隔复习题库被清零
      return Object.assign({}, c, { memory: Object.assign({}, mem, { summaries: summaries }), updated_at: Date.now() });
    });
    saveCurricula(all);
  }

  function newProgress(mode) {
    if (mode === "costudy") return { running_summary: "", summary_buffer: [], loose_vocab: [] };
    return { current_unit: null, completed: [], mastery: {}, review_queue: [], notes: "", evidence: [], mistakes: [], exit_ticket: null,
      warmup_queue: [], warmup_started: false };
  }
  // 从本节 outline 起一份 session 进度（第一小节起步）
  function initSessionProgress(outline) {
    const p = newProgress("teach");
    const units = outline && outline.units;
    if (Array.isArray(units) && units.length) p.current_unit = units[0].id;
    return p;
  }

  // ---- 迁移：v28「课程挂 units+progress」→ v29「课程=目标容器 + session 自带 outline」----
  // 老 session 从其课程下放 units/progress，令 session 自足；课程补 memory/mode/cast。幂等。
  function migrate() {
    const curs = loadCurricula();
    if (!curs.length) return;
    const sess = loadSessions();
    const curById = {};
    curs.forEach(function (c) { curById[c.id] = c; });
    let cChanged = false, sChanged = false;
    sess.forEach(function (s) {
      if (!s.curriculum_id || s.outline || s.mode === "costudy") return;
      const c = curById[s.curriculum_id];
      if (c && Array.isArray(c.units) && c.units.length) {
        s.outline = { units: c.units, level: c.level || "", language: c.language || "中文" };
        s.progress = s.progress || (c.progress ? c.progress : initSessionProgress(s.outline));
        sChanged = true;
      }
    });
    curs.forEach(function (c) {
      if (!c.memory) { c.memory = { summaries: [], review_items: [] }; cChanged = true; }
      else if (!Array.isArray(c.memory.review_items)) { c.memory.review_items = []; cChanged = true; }
      if (!c.mode || !c.character_ids) {
        const refs = sess.filter(function (s) { return s.curriculum_id === c.id; });
        const recent = refs.slice().sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); })[0];
        if (!c.mode) c.mode = recent && recent.mode === "nv1" ? "nv1" : "teach";
        if (!c.character_ids) { c.character_ids = recent ? (recent.character_ids || []).slice() : []; c.teacher_id = recent ? (recent.teacher_id || null) : null; }
        cChanged = true;
      }
      if (!c.updated_at) { c.updated_at = c.created_at || Date.now(); cChanged = true; }
    });
    if (sChanged) saveSessions(sess);
    if (cChanged) saveCurricula(curs);
  }
  // 课程住在 IDB（x_curricula）：等文字库灌完再迁，否则开机这一刻读到的是空的
  if (typeof window !== "undefined") (typeof txtVaultReady === "function" ? txtVaultReady(20000) : Promise.resolve({ done: true })).then(function (st) { if (st && st.done) migrate(); });

  function dueReviewItems(cur, now) {
    const items = cur && cur.memory && cur.memory.review_items;
    const t = now || Date.now();
    return (Array.isArray(items) ? items : []).filter(function (x) { return x && Number(x.nextReviewAt) <= t; })
      .sort(function (a, b) { return Number(a.nextReviewAt) - Number(b.nextReviewAt); });
  }

  function studyCoursesOf(personId) {
    const pid = String(personId);
    const hasMe = function (x) { return String(x.teacher_id || "") === pid || (x.character_ids || []).map(String).indexOf(pid) > -1; };
    const room = function (x) { return String(x.roomId || "main"); };
    const curs = loadCurricula().filter(function (c) { return c && hasMe(c); }).map(function (c) {
      return { kind: "cur", id: c.id, title: c.subject || "未命名", mode: c.mode, roomId: room(c), updated: Number(c.updated_at || 0) };
    });
    const papers = loadSessions().filter(function (x) { return x && !x.curriculum_id && x.mode === "costudy" && hasMe(x); }).map(function (x) {
      return { kind: "paper", id: x.id, title: x.subject || x.title || "研究纸", mode: "costudy", roomId: room(x), updated: Number(x.updated_at || 0) };
    });
    return curs.concat(papers).sort(function (a, b) { return b.updated - a.updated; });
  }
  // 把一门课收进某间房／拿回主聊天。⚠️只挪【以后】：已经上过的课页留在当时那间房里——
  //   那几节是在那扇门里发生的，事后改戳，等于把「不带出门」那间房里的课翻出来给主线看。
  //   一起研究的一张纸本身就是一节，没有「以后」可分，整张挪。
  function setCourseRoom(kind, id, roomId) {
    const rid = roomId && roomId !== "main" ? String(roomId) : null;
    if (kind === "cur") {
      const cur = findCurriculum(id);
      if (!cur) return false;
      saveCurriculum(Object.assign({}, cur, { roomId: rid, updated_at: Date.now() }));
      return true;
    }
    const all = loadSessions(), i = all.findIndex(function (x) { return x && x.id === id; });
    if (i < 0) return false;
    all[i] = Object.assign({}, all[i], { roomId: rid });
    saveSessions(all);
    return true;
  }

  // ── 电台听力台 ↔ 一起学（她 2026-12-07「学习台怎么做更多和一起学的联动」「都可以做吧」）──
  //   ⚠️不另开一本：节目里的题、生词、听过什么，全写回这门课现成的 review_items（艾宾浩斯＋错题本）和 summaries（老师读的「学到哪了」）
  const RADIO_DAYS = [1, 2, 4, 7, 15, 30], R_DAY = 86400000;
  function radioCourseFor(curId, hostIds) {
    const all = loadCurricula().filter(function (c) { return c && c.subject; });
    if (curId) { const c = all.find(function (x) { return x.id === curId; }); if (c) return c; }
    const ids = (hostIds || []).map(String);
    const mine = all.filter(function (c) { return ids.indexOf(String(c.teacher_id || "")) > -1 || (c.character_ids || []).some(function (x) { return ids.indexOf(String(x)) > -1; }); });
    return (mine.length ? mine : all).slice().sort(function (a, b) { return Number(b.updated_at || 0) - Number(a.updated_at || 0); })[0] || null;
  }
  function answerText(x) {
    if (!x) return "";
    if (x.type === "choice") { const o = (x.options || []).filter(function (o) { return String(x.answer || "").split(",").indexOf(o.id) > -1; }); return o.map(function (o) { return o.label; }).join("；"); }
    if (x.type === "true_false") return x.answer === "true" || x.answer === true ? "正确" : "错误";
    return String(x.answer || "");
  }
  // 给节目的料：这门课学什么、最近的词、到期该复习的、错题本里的、最近两节学到哪
  function radioStudyBrief(curId, hostIds, lesson) {
    const cur = radioCourseFor(curId, hostIds);
    if (!cur) return { curId: "", text: "" };
    const ss = loadSessions().filter(function (s) { return s && s.curriculum_id === cur.id; }).sort(function (a, b) { return Number(a.updated_at || a.created_at || 0) - Number(b.updated_at || b.created_at || 0); });
    const words = ss.flatMap(function (s) { return ((s.outline && s.outline.units) || []).flatMap(function (u) { return u.vocab || []; }); }).slice(-40);
    const items = ((cur.memory && cur.memory.review_items) || []).filter(function (x) { return x && x.prompt; });
    const due = dueReviewItems(cur).filter(function (x) { return x.prompt; }).slice(0, 6);
    const book = items.filter(function (x) { return x.inBook === true && due.indexOf(x) < 0; }).slice(lesson === "mistakes" ? -12 : -4);
    const sums = ((cur.memory && cur.memory.summaries) || []).slice(-2).map(function (x) { return String(x.text || "").slice(0, 300); }).filter(Boolean);
    const card = function (x) { return "  - key=" + x.key + "｜" + String(x.prompt).slice(0, 120) + "｜答案：" + answerText(x).slice(0, 60); };
    const lines = ["· 课：" + cur.subject + (cur.level ? "（" + cur.level + "）" : "") + (cur.goal ? "，目标：" + String(cur.goal).slice(0, 80) : "")];
    if (words.length) lines.push("· 最近的词：" + words.join("、"));
    if (sums.length) lines.push("· 最近学到哪：\n" + sums.map(function (x) { return "  - " + x; }).join("\n"));
    const onAir = ((cur.memory && cur.memory.summaries) || []).filter(function (x) { return String(x.sessionId || "").indexOf("radio_") === 0; }).slice(-8).map(function (x) { return "  - " + String(x.text || "").slice(0, 200); });
    if (onAir.length) lines.push("· 电台里已经讲过的：\n" + onAir.join("\n"));
    if (due.length) lines.push("· 今天到了该复习的（优先拿来出题，出这几道时 quiz.key 原样抄上）：\n" + due.map(card).join("\n"));
    if (book.length) lines.push("· 错题本里还没过的（可以换个说法再考，同样带 key）：\n" + book.map(card).join("\n"));
    return { curId: cur.id, text: lines.join("\n") };
  }
  // 她在节目里答了一道：有 key 的就推那张卡；没有的新开一张（答错进错题本），跟课上同一条曲线
  function radioAnswer(curId, q, ok) {
    const all = loadCurricula(), idx = all.findIndex(function (c) { return c.id === curId; });
    if (idx < 0 || !q) return null;
    const cur = all[idx], mem = Object.assign({ summaries: [], review_items: [] }, cur.memory || {});
    const items = (mem.review_items || []).slice(), now = Date.now();
    const key = String(q.key || "") && items.some(function (x) { return x && x.key === q.key; }) ? String(q.key) : "radio_" + String(q.id || now);
    const i = items.findIndex(function (x) { return x && x.key === key; }), old = i >= 0 ? items[i] : null;
    const oldStage = old && Number.isFinite(Number(old.stage)) ? Number(old.stage) : -1;
    const stage = ok ? Math.min(RADIO_DAYS.length - 1, oldStage + 1) : -1;
    const opts = (q.opts || []).map(function (l, k) { return { id: String.fromCharCode(65 + k), label: String(l) }; });
    const item = Object.assign({}, old || { key: key, pointId: key, type: "choice", prompt: String(q.q || ""), options: opts, answer: String.fromCharCode(65 + (Number(q.ans) || 0)), explanation: String(q.explain || ""), source: "radio" }, {
      stage: stage, nextReviewAt: ok ? now + RADIO_DAYS[stage] * R_DAY : now + 4 * 3600000, lastResult: ok ? "correct" : "wrong", lastSupport: "none", updatedAt: now,
      wrongCount: ((old && Number(old.wrongCount)) || 0) + (ok ? 0 : 1), inBook: ok ? (old ? old.inBook : false) : true, bookedAt: ok ? (old && old.bookedAt) || null : (old && old.inBook === true && old.bookedAt) || now });
    if (i >= 0) items[i] = item; else items.push(item);
    mem.review_items = items.slice(-120);
    all[idx] = Object.assign({}, cur, { memory: mem, updated_at: now });
    saveCurricula(all);
    return item;
  }
  // 这一期听过什么，记进「学到哪了」（老师下节课读得到）；同一期再写就覆盖
  function radioWriteback(curId, ep) {
    if (!curId || !ep) return;
    const qs = (ep.segs || []).filter(function (x) { return x && x.quiz; }), ans = ep.answers || {};
    const done = qs.filter(function (x) { return ans[x.id] != null; }), right = done.filter(function (x) { return Number(ans[x.id]) === Number(x.quiz.ans); });
    const wrong = done.filter(function (x) { return Number(ans[x.id]) !== Number(x.quiz.ans); }).map(function (x) { return String(x.quiz.q).slice(0, 40); });
    const text = (ep.lesson === "new" ? "没上文字课、在电台学了新内容《" : "在电台听了一期听力《") + String(ep.title || "") + "》" + (ep.vocab && ep.vocab.length ? "，节目里的词：" + ep.vocab.map(function (v) { return v.w + (v.zh ? "（" + v.zh + "）" : ""); }).join("、") : "") +
      (qs.length ? "；听力题 " + qs.length + " 道，" + (done.length ? "她答了 " + done.length + " 道、对 " + right.length + " 道" + (wrong.length ? "，错在：" + wrong.join("／") : "") : "她还没答") : "") + "。";
    pushCurriculumSummary(curId, "radio_" + ep.id, text.slice(0, 600));
  }

  // ---- 一起读 × 一起学（她 2026-12-14「都做吧」）----------------------------------
  //   一本书可以开成一门课：课挂着 bookId，资料那一格放一条指向这本书的「book_」资料（正文不另存，study.js 读资料时去一起读那张表取），
  //   读书页「考考我」答的题、划线收的闪卡都记进这门课，老师上课看得到她读到哪了
  function bookCourseFor(book, teacherId, create) {
    if (!book || !book.id) return null;
    const all = loadCurricula();
    // 一门课可以挂好几本书（她 2026-12-14「一门课想要好几本书咋办」）：认资料里有没有指向这本的那一条
    const hasBook = function (x) { return x && (x.bookId === book.id || (x.materials || []).some(function (m) { return m && m.bookId === book.id; })); };
    let c = (book.courseId && all.find(function (x) { return x && x.id === book.courseId && hasBook(x); })) || all.find(hasBook) || null;
    if (c || !create) return c;
    const now = Date.now(), title = String(book.title || "这本书").slice(0, 40);
    c = { id: "cur_" + now, subject: "读《" + title + "》", level: "", mode: "teach", character_ids: teacherId ? [String(teacherId)] : [], teacher_id: teacherId ? String(teacherId) : null,
      memory: { summaries: [], review_items: [] }, bookId: book.id, roomId: null, created_at: now, updated_at: now,
      materials: [{ id: "book_" + book.id, name: "《" + title + "》", kind: "book", bookId: book.id, chars: Number(book.size) || 0, addedAt: now }] };
    saveCurriculum(c);
    return c;
  }
  // 把一本书放进已有的一门课：资料里多一条指向它的，正文照旧不另存
  function bookAttachTo(curId, book) {
    const c = findCurriculum(curId); if (!c || !book || !book.id) return null;
    if ((c.materials || []).some(function (m) { return m && m.bookId === book.id; })) return c;
    const n = Object.assign({}, c, { materials: (c.materials || []).concat([{ id: "book_" + book.id, name: "《" + String(book.title || "这本书").slice(0, 40) + "》", kind: "book", bookId: book.id, chars: Number(book.size) || 0, addedAt: Date.now() }]), updated_at: Date.now() });
    saveCurriculum(n);
    return n;
  }
  function bookFlashAdd(curId, cards) {
    const c = findCurriculum(curId); if (!c) return null;
    const have = new Set((c.flashcards || []).map(function (x) { return x.front; }));
    const fresh = (cards || []).filter(function (x) { return x && x.front && !have.has(x.front); });
    if (!fresh.length) return 0;
    saveCurriculum(Object.assign({}, c, { flashcards: (c.flashcards || []).concat(fresh).slice(-200), updated_at: Date.now() }));
    return fresh.length;
  }
  // 她在一起读里读到哪了：老师上课时说的一句
  function bookProgressLine(cur) {
    if (!cur || typeof loadJSON !== "function") return "";
    const ids = (cur.materials || []).filter(function (m) { return m && m.bookId; }).map(function (m) { return m.bookId; });
    if (cur.bookId && ids.indexOf(cur.bookId) < 0) ids.push(cur.bookId);
    const all = loadJSON("x_read_books", []) || [];
    const lines = ids.map(function (id) { const b = all.find(function (x) { return x && x.id === id; }); if (!b) return "";
      const pages = Math.max(1, Math.ceil((Number(b.size) || 0) / 1600)), at = Math.min(pages, (Number(b.page) || 0) + 1);
      return "《" + (b.title || "") + "》读到第 " + at + " 页，大约 " + Math.round(at / pages * 100) + "%"; }).filter(Boolean);
    return lines.length ? "【她在一起读里读这" + (lines.length > 1 ? "几" : "") + "本书】" + lines.join("；") + "。她还没读到的部分别提前讲出来。" : "";
  }

  // 复习提醒（她 2026-12-17「都做吧」）：每天一次，有到点的闪卡/错题就推一条通知。x_studyRemind 关掉就不推。
  function studyDueTotal(now) {
    const t = now || Date.now();
    return loadCurricula().reduce(function (n, c) { return n + dueReviewItems(c, t).length; }, 0);
  }
  function studyRemindTick(now) {
    const t = now || Date.now();
    if (typeof loadJSON !== "function" || loadJSON("x_studyRemind", false) !== true) return false;
    const d = new Date(t); if (d.getHours() < 9 || d.getHours() >= 22) return false;
    const day = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    if (loadJSON("x_studyRemindDay", "") === day) return false;
    const n = studyDueTotal(t); if (!n) return false;
    saveJSON("x_studyRemindDay", day);
    if (g.Notify && g.Notify.push) g.Notify.push({ title: "一起学", body: "有 " + n + " 张卡和题到复习时间了", tag: "study-due" });
    return n;
  }

  const API = { studyDueTotal: studyDueTotal, studyRemindTick: studyRemindTick, bookAttachTo: bookAttachTo, bookCourseFor: bookCourseFor, bookFlashAdd: bookFlashAdd, bookProgressLine: bookProgressLine, K_SESS: K_SESS, K_CUR: K_CUR, loadSessions: loadSessions, saveSessions: saveSessions, loadCurricula: loadCurricula, saveCurricula: saveCurricula,
    findCurriculum: findCurriculum, findCurriculumBySubject: findCurriculumBySubject, saveCurriculum: saveCurriculum, pushCurriculumSummary: pushCurriculumSummary,
    newProgress: newProgress, initSessionProgress: initSessionProgress, migrate: migrate, dueReviewItems: dueReviewItems, studyCoursesOf: studyCoursesOf, setCourseRoom: setCourseRoom,
    radioCourseFor: radioCourseFor, radioStudyBrief: radioStudyBrief, radioAnswer: radioAnswer, radioWriteback: radioWriteback };
  g.StudyCore = API;
  if (typeof window !== "undefined" && !window.Study) window.Study = Object.assign({}, API);
  if (typeof module === "object" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
