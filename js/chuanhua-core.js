// ============================================================
// 传画本 · 纯逻辑：每人一本，第一页是只有主人知道的一个词；第一轮人人画自己的词，
//   然后本子往下一座传，拿到的人只看得到上一页：上一页是画就写一个猜测，上一页是字就把它画出来。
//   一本传一圈、回到主人手里前停——每本在词后面正好有「人数」那么多页（画、猜、画、猜…轮着来）。
//   全部传完一页一页翻开看，最后大家投「最离谱的一页」。不计分。
//   ⚠️暗处的东西不出这个文件的口子：给某一座的提示词（seatPrompt）只摆【这一座这一轮拿到的那一页】和 TA 自己是谁，
//   别的本子、这本前面几页、谁出的什么词，一个字都不给。
//   没有 React、没有 DOM，测试直接 require。
// ============================================================
(function () {
  "use strict";
  const clone = function (x) { return JSON.parse(JSON.stringify(x)); };
  const mod = function (a, n) { return ((a % n) + n) % n; };
  // 第 round 轮（从 0 数）：第 book 本在谁手里；第 seat 座拿的是哪一本
  function holder(n, book, round) { return mod(book + round, n); }
  function bookFor(n, seat, round) { return mod(seat - round, n); }
  // 第 round 轮是画还是猜：第一轮画自己的词，之后一画一猜轮着来
  function kindAt(round) { return round % 2 === 0 ? "draw" : "guess"; }
  // 每人一个不重复的词：从词库里抽；词库不够就用内置的补
  function pickWords(n, pool, builtin, rnd) {
    const r = rnd || Math.random, src = Array.from(new Set((pool && pool.length ? pool : builtin).map(function (w) { return String(w || "").trim(); }).filter(Boolean)));
    const more = (builtin || []).filter(function (w) { return src.indexOf(w) < 0; });
    const bag = src.length >= n ? src.slice() : src.concat(more);
    const out = [];
    while (out.length < n && bag.length) out.push(bag.splice(Math.floor(r() * bag.length), 1)[0]);
    return out;
  }
  // 开一局：players＝[{ key, name, isUser, isNpc, persona }]，words 一人一个（按座位）
  function newGame(players, words) {
    const n = players.length;
    if (n < 3) throw new Error("传画本至少三个人");
    return { v: 1, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), status: "play", round: 0,
      players: players.map(function (p) { return { key: String(p.key), name: p.name, isUser: !!p.isUser, isNpc: !!p.isNpc, persona: p.persona || "" }; }),
      books: players.map(function (p, i) { return { owner: i, word: String(words[i] || "").trim(), pages: [] }; }),
      log: [{ kind: "sys", text: "每人一本，第一页是只有主人知道的词。第一轮先画自己的词。" }],
      at: { book: 0, page: 0 }, reacted: [], votes: {}, winners: [] };
  }
  function rounds(st) { return st.players.length; }
  // 第 seat 座这一轮拿到的那一页（只有这一页它看得见）：第一轮是自己的词，之后是这本的上一页
  function seen(st, seat, round) {
    const r = round == null ? st.round : round, b = st.books[bookFor(st.players.length, seat, r)];
    return r === 0 ? { kind: "word", text: b.word, by: st.players[b.owner].key } : b.pages[r - 1];
  }
  function doneThisRound(st, seat) { return st.books[bookFor(st.players.length, seat, st.round)].pages.length > st.round; }
  function waiting(st) { return st.players.map(function (p, i) { return i; }).filter(function (i) { return !doneThisRound(st, i); }); }
  // 交一页：画＝strokes（模型那种笔画格式），猜＝一段字；交过了就不再收（并发回来的第二份丢掉）
  function submit(st, seat, page) {
    if (st.status !== "play") return st;
    const b = st.books[bookFor(st.players.length, seat, st.round)];
    if (b.pages.length !== st.round) return st;
    const kind = kindAt(st.round), by = st.players[seat].key;
    b.pages.push(kind === "draw" ? { kind: "draw", by: by, strokes: Array.isArray(page && page.strokes) ? page.strokes.slice(0, 120) : [], miss: !!(page && page.miss) }
      : { kind: "guess", by: by, text: String((page && page.text) || "").trim().slice(0, 40) || "看不出来", miss: !!(page && page.miss) });
    return st;
  }
  // 这一轮大家都交了：往下一座传；传满一圈就开始翻本子
  function advance(st) {
    if (st.status !== "play" || waiting(st).length) return st;
    st.round += 1;
    if (st.round >= rounds(st)) { st.status = "reveal"; st.at = { book: 0, page: 0 }; st.log.push({ kind: "sys", text: "本子都传完一圈，回到主人手里了。一本一本翻开看。" }); }
    else st.log.push({ kind: "sys", text: "本子往下传了一座：第 " + (st.round + 1) + " 轮，" + (kindAt(st.round) === "draw" ? "照上一页写的画出来" : "猜上一页画的是什么") + "。" });
    return st;
  }
  // 一本从头到尾：词 → 画 → 猜 → 画…
  function pagesOf(st, b) { const bk = st.books[b]; return [{ kind: "word", text: bk.word, by: st.players[bk.owner].key }].concat(bk.pages); }
  function lastPage(st) { return rounds(st); }
  // 翻页：d＝1 下一页 / -1 上一页；翻过一本的最后一页就到下一本的第一页
  function step(st, d) {
    if (st.status !== "reveal") return st;
    const last = lastPage(st), a = st.at;
    if (d > 0) { if (a.page < last) a.page += 1; else if (a.book < st.books.length - 1) { a.book += 1; a.page = 0; } }
    else { if (a.page > 0) a.page -= 1; else if (a.book > 0) { a.book -= 1; a.page = last; } }
    return st;
  }
  // 这一本翻完了没（翻到过最后一页，或者已经翻到后面的本子）
  function bookShown(st, b) { return st.status !== "play" && (st.at.book > b || (st.at.book === b && st.at.page >= lastPage(st))) || st.status === "vote" || st.status === "end"; }
  function allShown(st) { return bookShown(st, st.books.length - 1); }
  // 一页的编号：第几本-第几页（词那页是 0，不参加投票）
  function pageId(b, p) { return b + "-" + p; }
  function pageAt(st, id) {
    const m = String(id || "").match(/^(\d+)-(\d+)$/); if (!m) return null;
    const b = +m[1], p = +m[2], bk = st.books[b]; if (!bk || p < 1 || p > bk.pages.length) return null;
    return Object.assign({ id: pageId(b, p), book: b, page: p }, bk.pages[p - 1]);
  }
  function votable(st, voterKey) {
    const out = [];
    st.books.forEach(function (bk, b) { bk.pages.forEach(function (pg, i) { if (pg.by !== voterKey) out.push(pageId(b, i + 1)); }); });
    return out;
  }
  // 投一票：不能投自己那页、不能投不存在的页；同一个人只算最后一票
  function vote(st, voterKey, id, why) {
    const pg = pageAt(st, id);
    if (!pg || pg.by === voterKey) return false;
    st.votes[voterKey] = { page: pg.id, why: String(why || "").trim().slice(0, 120) };
    return true;
  }
  // 唱票：每页几票，票最多的那几页（平票一起算）
  function tally(st) {
    const counts = {};
    Object.keys(st.votes || {}).forEach(function (k) { const id = st.votes[k].page; counts[id] = (counts[id] || 0) + 1; });
    const max = Math.max.apply(null, [0].concat(Object.keys(counts).map(function (k) { return counts[k]; })));
    const top = max ? Object.keys(counts).filter(function (k) { return counts[k] === max; }) : [];
    return { counts: counts, max: max, top: top };
  }
  function finish(st) { const r = tally(st); st.winners = r.top; st.status = "end"; return st; }
  function nameOf(st, key, uName) { const p = st.players.find(function (x) { return x.key === key; }); return p ? (p.isUser ? (uName || p.name) : p.name) : ""; }

  // ---- 写给模型的（一座一次；只给这一座拿到的那一页）----
  // o.who：这一座是谁（人设）；o.fmt：一笔的格式；o.describe(strokes)：一幅画念成话；o.image：上一页是她画的、图另外附上
  function seatPrompt(st, seat, o) {
    o = o || {};
    const kind = kindAt(st.round), prev = seen(st, seat, st.round), n = st.players.length;
    const head = "你在跟大家玩「传画本」：每人一本本子轮着往下传，拿到的人只看得到上一页——上一页是字就照着画，上一页是画就猜它画的是什么，猜的字再给下一个人画。传着传着就走样了，最后大家一起翻开看。一桌 " + n + " 个人。" + (o.who || "");
    if (kind === "draw") {
      const what = prev.kind === "word" ? "这是你自己的本子，第一页是你抽到的词：「" + prev.text + "」。别人都不知道。" : "上一个人在这一页写的是：「" + prev.text + "」。你只看得到这一句，前面的你看不到。";
      return { kind: kind, prev: prev, sys: head + "\n\n【你拿到的这一页】\n" + what
        + "\n\n把它画出来，画在 100×100 的画布上（左上角 0,0）。照你人设里的画画水平来：不会画的线条歪、比例怪都正常；会画的也可以随手或存心画得好玩一点。但得是真想让下一个人看懂的画，不是乱涂。"
        + "画里不许写字、不许写这个词的任何一个字。"
        + (o.fmt || "")
        + "\n只输出 JSON：{\"strokes\":[...]}" };
    }
    // 她画的那页照你画我猜的办法：直接给图（识图模型）；角色画的那页念笔画给 TA 听
    const look = o.image ? "上一页是一幅手画的画，图附在后面。"
      : "上一页是一幅画。画布 100×100，左上角是 0,0，画上的笔画念出来是这样：\n" + (o.describe ? o.describe(prev.strokes || []) : "");
    return { kind: kind, prev: prev, image: !!o.image, sys: head + "\n\n【你拿到的这一页】\n" + look + "\n你只看得到这一页，前面写了什么你不知道。"
      + "\n\n照你自己的眼力猜它画的是什么，写一个词或很短的一句（guess）。看不出来也得猜一个。"
      + "\n只输出 JSON：{\"guess\":\"你的猜测\"}" };
  }
  // 模型回的那一页：画要至少一笔能画出来，猜要有字；不合格回 null（界面那边换成「没画出来」那种空页）
  function parsePage(kind, j, okStroke) {
    j = j || {};
    if (kind === "draw") { const s = (Array.isArray(j.strokes) ? j.strokes : []).filter(function (x) { return x && typeof x === "object" && (!okStroke || okStroke(x)); }); return s.length ? { strokes: s.slice(0, 40) } : null; }
    const g = String(j.guess || j.answer || "").trim(); return g ? { text: g.slice(0, 40) } : null;
  }
  // 一本翻开以后大家看得见的样子（翻完这一本，桌上的人照这个说话）
  function bookView(st, b, o) {
    o = o || {};
    const bk = st.books[b];
    return nameOf(st, st.players[bk.owner].key, o.uName) + " 的本子，从头翻到尾：\n" + pagesOf(st, b).map(function (pg, i) {
      const who = nameOf(st, pg.by, o.uName);
      return "第 " + (i + 1) + " 页 · " + (pg.kind === "word" ? who + " 出的词：「" + pg.text + "」" : pg.kind === "guess" ? who + " 猜：「" + pg.text + "」" : who + " 画的" + (pg.miss || !(pg.strokes || []).length ? "（这页空着，没画出来）" : (o.describe ? "：" + o.describe(pg.strokes || []) : "")));
    }).join("\n");
  }
  // 桌上大家此刻都看得见的（她 2026-12-05「他们能不能知道现在谁的那本转到哪儿了」「对话对不上」）：
  //   传的时候：第几轮、谁手里拿着谁的本子、在画还是在猜、交了没——本子里写了什么不摆；
  //   翻的时候：翻完的那几本整本摆，正在翻的这一本只摆到屏幕上这一页，并说清此刻翻到哪
  function tableView(st, o) {
    o = o || {};
    const n = st.players.length, nm = function (k) { return nameOf(st, k, o.uName); };
    if (st.status === "play") {
      const kind = kindAt(st.round) === "draw" ? "画" : "猜";
      return "本子正在传，第 " + (st.round + 1) + " / " + rounds(st) + " 轮，这一轮大家都在" + kind + "。每个人只看得到自己拿到的那一页，本子里前面写了什么谁也不知道。\n"
        + st.players.map(function (p, i) { const b = bookFor(n, i, st.round); return "· " + nm(p.key) + " 手里是 " + nm(st.players[st.books[b].owner].key) + " 的本子，" + (doneThisRound(st, i) ? "已经" + kind + "完交了" : "还在" + kind); }).join("\n");
    }
    const out = [];
    st.books.forEach(function (bk, b) {
      if (bookShown(st, b)) { out.push(bookView(st, b, o)); return; }
      if (st.status === "reveal" && st.at && st.at.book === b) {
        const pages = pagesOf(st, b).slice(0, st.at.page + 1), owner = nm(st.players[bk.owner].key);
        out.push("现在正翻着 " + owner + " 的本子，翻到第 " + (st.at.page + 1) + " / " + pagesOf(st, b).length + " 页，后面几页还没翻开，谁也不知道：\n" + pages.map(function (pg, i) {
          const who = nm(pg.by);
          return "第 " + (i + 1) + " 页 · " + (pg.kind === "word" ? who + " 出的词：「" + pg.text + "」" : pg.kind === "guess" ? who + " 猜：「" + pg.text + "」" : who + " 画的" + (pg.miss || !(pg.strokes || []).length ? "（这页空着，没画出来）" : (o.describe ? "：" + o.describe(pg.strokes || []) : "")))
            + (i === st.at.page ? "　←屏幕上正是这一页" : "");
        }).join("\n"));
      }
    });
    return out.join("\n\n") || "还没翻开。";
  }
  // 投票：一次问全桌（AI 那几座）；每页带编号，谁都不能投自己那页
  function votePrompt(st, voters, o) {
    o = o || {};
    const roster = voters.map(function (p) { return "■ " + p.name + (p.isNpc ? "（来凑桌的）" : "") + "\n【人设】" + String(p.persona || "（没写）").slice(0, voters.length > 2 ? 700 : 1200); }).join("\n\n");
    const all = st.books.map(function (bk, b) {
      return nameOf(st, st.players[bk.owner].key, o.uName) + " 的本子（词是「" + bk.word + "」）：\n" + bk.pages.map(function (pg, i) {
        const who = nameOf(st, pg.by, o.uName);
        return "  [" + pageId(b, i + 1) + "] " + (pg.kind === "guess" ? who + " 猜：「" + pg.text + "」" : who + " 画的" + (pg.miss || !(pg.strokes || []).length ? "（空着）" : (o.describe ? "：" + o.describe(pg.strokes || []) : "")));
      }).join("\n");
    }).join("\n\n");
    return (o.rules || "") + "一桌人玩完了「传画本」，本子都翻开了，现在每个人投一票给「最离谱的一页」：画得离谱、猜得离谱、传歪得最好笑的那一页都算。"
      + "\n\n投票的这几位：\n" + roster
      + "\n\n【全部本子】（方括号里是那一页的编号）\n" + all
      + "\n\n每人投一页，不能投自己画的或自己猜的那页；理由（why）是这个人嘴上说的一句，照TA平时说话的样子。"
      + "\n只输出 JSON：{\"votes\":[{\"name\":\"投票的人\",\"page\":\"编号\",\"why\":\"一句\"}]}";
  }
  // 模型回的票：认名字、认编号、不认投自己的；认不出的那几座回 missing，界面那边替 TA 随手投
  function parseVotes(st, voters, j) {
    const out = {}, list = Array.isArray(j && j.votes) ? j.votes : [];
    list.forEach(function (v) {
      const p = voters.find(function (x) { return x.name === String((v && v.name) || "").trim(); });
      if (!p || out[p.key]) return;
      const pg = pageAt(st, String((v && v.page) || "").replace(/[\[\]\s]/g, ""));
      if (pg && pg.by !== p.key) out[p.key] = { page: pg.id, why: String((v && v.why) || "").trim().slice(0, 120) };
    });
    return { votes: out, missing: voters.filter(function (p) { return !out[p.key]; }) };
  }
  function recap(st, uName) {
    const r = tally(st);
    const books = st.books.map(function (bk, b) {
      return nameOf(st, st.players[bk.owner].key, uName) + " 的「" + bk.word + "」传成了" + (bk.pages.filter(function (p) { return p.kind === "guess"; }).map(function (p) { return "「" + p.text + "」"; }).join("→") || "一幅画");
    }).join("；");
    const win = r.top.map(function (id) { const pg = pageAt(st, id); return pg ? nameOf(st, pg.by, uName) + (pg.kind === "guess" ? "猜的「" + pg.text + "」" : "画的那页（" + nameOf(st, st.players[st.books[pg.book].owner].key, uName) + " 那本）") : ""; }).filter(Boolean);
    return "一起玩了一局「传画本」（" + st.players.length + " 个人）：" + books + "。" + (win.length ? "大家投出的最离谱的一页是 " + win.join("、") + "（" + r.max + " 票）。" : "");
  }
  const api = { clone, holder, bookFor, kindAt, pickWords, newGame, rounds, seen, doneThisRound, waiting, submit, advance, pagesOf, lastPage, step, bookShown, allShown, pageId, pageAt, votable, vote, tally, finish, nameOf, seatPrompt, parsePage, bookView, tableView, votePrompt, parseVotes, recap };
  if (typeof window !== "undefined") window.ChuanhuaCore = api;
  if (typeof module !== "undefined") module.exports = api;
})();
