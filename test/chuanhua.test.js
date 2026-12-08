// 传画本：每人一本，词 → 画 → 猜 → 画…，一本传一圈回到主人手里前停；规则在 js/chuanhua-core.js。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const C = require("../js/chuanhua-core.js");
const R = function (f) { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); };
const g = R("js/games.js"), ui = R("js/chuanhua.js"), list = R("js/games-list.js"), idx = R("index.html"), studio = R("js/theme-studio.js"), manual = R("js/assistant-manual.js");

// 桩照写的那头：座位是 unoPlayers 写出来的样子（key / name / isUser / persona），词是 pickWords 抽的
const seats = function (n) { return [{ key: "user", name: "小满", isUser: true, persona: "用户本人" }].concat(Array.from({ length: n - 1 }, function (_, i) { return { key: "c" + i, name: "角色" + i, isUser: false, isNpc: false, persona: "人设" + i }; })); };
const WORDS = ["猫", "雨伞", "西瓜", "自行车", "月亮", "眼镜"];
const line = { t: "line", p: [10, 10, 90, 90] };
// 一轮人人交一页（画交一笔，猜交「第几轮谁猜」）
const playRound = function (st) { st.players.forEach(function (p, i) { C.submit(st, i, C.kindAt(st.round) === "draw" ? { strokes: [line] } : { text: "猜" + st.round + "-" + i }); }); C.advance(st); };

test("开局：每人一本，第一页是自己的词；少于三个人开不了", () => {
  const st = C.newGame(seats(4), WORDS);
  assert.strictEqual(st.books.length, 4);
  st.books.forEach(function (b, i) { assert.strictEqual(b.owner, i); assert.strictEqual(b.word, WORDS[i]); assert.deepStrictEqual(b.pages, []); });
  assert.throws(function () { C.newGame(seats(2), WORDS); });
  assert.match(list, /key: "chuanhua", emoji: "[^"]+", zh: "传画本"[^}]*min: 3, max: 6/);
});

test("抽词：一人一个不重复，词库不够用内置的补", () => {
  const w = C.pickWords(5, ["甲", "乙"], WORDS, function () { return 0; });
  assert.strictEqual(w.length, 5); assert.strictEqual(new Set(w).size, 5);
  assert.ok(w.indexOf("甲") >= 0 && w.indexOf("乙") >= 0);
  assert.strictEqual(new Set(C.pickWords(3, [], WORDS)).size, 3);
});

test("传本子：第 r 轮第 s 座拿第 (s-r) 本；一本每轮换一个人，一圈不重复、不回到主人手里", () => {
  [3, 4, 5, 6].forEach(function (n) {
    for (let r = 0; r < n; r++) {
      const got = Array.from({ length: n }, function (_, s) { return C.bookFor(n, s, r); });
      assert.strictEqual(new Set(got).size, n, "第 " + r + " 轮有两个人拿了同一本");
      got.forEach(function (b, s) { assert.strictEqual(C.holder(n, b, r), s); });
    }
    for (let b = 0; b < n; b++) {
      const hands = Array.from({ length: n }, function (_, r) { return C.holder(n, b, r); });
      assert.strictEqual(hands[0], b, "第一轮不是主人画自己的词");
      assert.strictEqual(new Set(hands).size, n, "一本没传满一圈就重复了");
    }
  });
  assert.strictEqual(C.bookFor(3, 0, 1), 2); assert.strictEqual(C.bookFor(3, 1, 1), 0);
});

test("一画一猜轮着来；每本词后面正好人数那么多页，传完就翻本子", () => {
  [3, 4, 5].forEach(function (n) {
    const st = C.newGame(seats(n), WORDS);
    for (let r = 0; r < n; r++) { assert.strictEqual(st.status, "play"); assert.strictEqual(st.round, r); playRound(st); }
    assert.strictEqual(st.status, "reveal");
    st.books.forEach(function (b, bi) {
      assert.strictEqual(b.pages.length, n);
      b.pages.forEach(function (pg, r) {
        assert.strictEqual(pg.kind, r % 2 === 0 ? "draw" : "guess");
        assert.strictEqual(pg.by, st.players[C.holder(n, bi, r)].key, "这一页不是那一轮拿着本子的人交的");
      });
      assert.strictEqual(C.pagesOf(st, bi).length, n + 1);
    });
  });
});

test("交过的不再收：同一轮第二份丢掉；有人没交不往下传", () => {
  const st = C.newGame(seats(3), WORDS);
  C.submit(st, 1, { strokes: [line] }); C.submit(st, 1, { strokes: [line, line] });
  assert.strictEqual(st.books[1].pages[0].strokes.length, 1);
  C.advance(st); assert.strictEqual(st.round, 0, "没等齐就传了");
  assert.deepStrictEqual(C.waiting(st), [0, 2]);
  C.submit(st, 0, { strokes: [line] }); C.submit(st, 2, { miss: true });
  C.advance(st); assert.strictEqual(st.round, 1);
  assert.strictEqual(st.books[2].pages[0].miss, true);
  C.submit(st, 0, { text: "" });
  assert.strictEqual(st.books[2].pages[1].text, "看不出来", "空猜没兜住");
});

test("暗处：AI 那一座的提示词只有它这一轮拿到的那一页", () => {
  const st = C.newGame(seats(4), WORDS);
  const fmt = "【笔画格式】", describe = function (s) { return "（" + s.length + " 笔）"; };
  // 第一轮：只看得到自己的词
  const p0 = C.seatPrompt(st, 2, { who: "我是角色1", fmt: fmt, describe: describe });
  assert.strictEqual(p0.kind, "draw"); assert.match(p0.sys, /「西瓜」/); assert.match(p0.sys, /【笔画格式】/);
  WORDS.filter(function (w, i) { return i !== 2; }).forEach(function (w) { assert.ok(p0.sys.indexOf(w) < 0, "第一轮看到了别人的词：" + w); });
  playRound(st);
  // 第二轮：猜上一页的画，看不到这本的词
  const p1 = C.seatPrompt(st, 2, { describe: describe });
  assert.strictEqual(p1.kind, "guess"); assert.ok(p1.sys.indexOf("（1 笔）") >= 0);
  WORDS.forEach(function (w) { assert.ok(p1.sys.indexOf(w) < 0, "猜画的时候看到了词：" + w); });
  // 上一页是她画的：给图，不念笔画（跟你画我猜一样）
  const herBook = C.bookFor(4, 1, 1); assert.strictEqual(st.books[herBook].pages[0].by, "user");
  const pi = C.seatPrompt(st, 1, { describe: describe, image: true });
  assert.ok(pi.image && pi.sys.indexOf("（1 笔）") < 0);
  playRound(st);
  // 第三轮：照上一页那句猜的画；只有那一句，别的猜、别的词都没有
  const p2 = C.seatPrompt(st, 3, { describe: describe }), b = C.bookFor(4, 3, 2), prev = st.books[b].pages[1].text;
  assert.strictEqual(p2.kind, "draw"); assert.ok(p2.sys.indexOf("「" + prev + "」") >= 0);
  WORDS.forEach(function (w) { assert.ok(p2.sys.indexOf(w) < 0, "画别人的猜时看到了词：" + w); });
  st.books.forEach(function (bk, bi) { bk.pages.forEach(function (pg) { if (pg.kind === "guess" && !(bi === b && pg.text === prev)) assert.ok(p2.sys.indexOf(pg.text) < 0, "看到了别的页：" + pg.text); }); });
  // 界面那边：一座一次、只递 seatPrompt 出来的那份；她画的那页附图，识图不行再念笔画
  assert.match(ui, /C\.seatPrompt\(snap, i, \{ who: X\.identity\(p\) \+ chatOf\(p\), fmt: D\.STROKE_FMT, describe: describe, image: image \}\)/);
  assert.match(ui, /Promise\.all\(todo\.map\(/);
  assert.match(ui, /if \(image\) msg\.imageDataUrls = \[D\.rawPng\(prev\.strokes \|\| \[\]\)\]/);
  assert.match(ui, /ask\(true\)\.catch\(function \(\) \{ return ask\(false\); \}\)/);
});

test("翻本子：一页页往后、翻过最后一页进下一本；翻完一本才算这一本公开", () => {
  const st = C.newGame(seats(3), WORDS); for (let r = 0; r < 3; r++) playRound(st);
  assert.ok(!C.bookShown(st, 0));
  for (let i = 0; i < 3; i++) C.step(st, 1);
  assert.deepStrictEqual(st.at, { book: 0, page: 3 }); assert.ok(C.bookShown(st, 0)); assert.ok(!C.bookShown(st, 1));
  C.step(st, 1); assert.deepStrictEqual(st.at, { book: 1, page: 0 });
  C.step(st, -1); assert.deepStrictEqual(st.at, { book: 0, page: 3 });
  for (let i = 0; i < 20; i++) C.step(st, 1);
  assert.deepStrictEqual(st.at, { book: 2, page: 3 }); assert.ok(C.allShown(st));
  assert.match(C.bookView(st, 0, { uName: "她" }), /她 出的词：「猫」/);
});

test("投票：不能投自己那页、不能投词那页；唱票取最多、平票一起亮", () => {
  const st = C.newGame(seats(3), WORDS); for (let r = 0; r < 3; r++) playRound(st);
  st.status = "vote";
  const own = C.votable(st, "user");
  assert.ok(own.every(function (id) { return C.pageAt(st, id).by !== "user"; }));
  assert.strictEqual(own.length, 6);
  assert.strictEqual(C.vote(st, "user", "0-1", ""), false, "投了自己第一轮画的那页");
  assert.strictEqual(C.vote(st, "user", "0-0", ""), false, "词那页也能投了");
  assert.ok(C.vote(st, "user", "1-2", ""));
  const voters = st.players.filter(function (p) { return !p.isUser; });
  const r = C.parseVotes(st, voters, { votes: [{ name: "角色0", page: "[1-2]", why: "这画得太离谱" }, { name: "角色1", page: "2-1", why: "自己的不算" }, { name: "谁", page: "0-2" }] });
  assert.deepStrictEqual(Object.keys(r.votes), ["c0"]);
  assert.deepStrictEqual(r.missing.map(function (p) { return p.key; }), ["c1"]);
  C.vote(st, "c0", r.votes.c0.page, r.votes.c0.why);
  assert.deepStrictEqual(C.tally(st).top, ["1-2"]); assert.strictEqual(C.tally(st).max, 2);
  assert.strictEqual(C.vote(st, "c0", "0-2", ""), false, "投了自己猜的那页"); C.vote(st, "c0", "0-3", "改主意了");   // 同一个人只算最后一票
  const t2 = C.tally(st); assert.deepStrictEqual(t2.top.sort(), ["0-3", "1-2"], "平票没一起亮"); assert.strictEqual(t2.max, 1);
  C.finish(st); assert.strictEqual(st.status, "end"); assert.ok(st.winners.length);
  assert.match(C.recap(st, "她"), /最离谱的一页/);
  const vp = C.votePrompt(st, voters, { describe: function () { return "x"; } });
  assert.match(vp, /\[0-1\]/); assert.match(vp, /不能投自己/);
  assert.ok(vp.indexOf("角色0") >= 0);
  // 界面：她点一页、AI 一次调用一起投，答不上的手机替 TA 随手投
  assert.match(ui, /S\.call\(api, C\.votePrompt\(base, voters,/);
  assert.match(ui, /r\.missing\.forEach\(/);
});

test("接线：架上一类、盒面、桌面颜色、入口、懒加载、存档、挂点、攻略", () => {
  assert.match(g, /chuanhua: "xie"/);
  const lid = g.slice(g.indexOf("  const LID = {"), g.indexOf("  function GameLid("));
  assert.match(lid, /^\s*chuanhua:\s*\{ paper:/m);
  const art = g.slice(g.indexOf("  function GameLid("), g.indexOf("  function GameLid(") + 30000);
  assert.match(art, /^\s*chuanhua: \[/m);
  const hue = g.slice(g.indexOf("const TABLE_HUE = {"), g.indexOf("function gameTable("));
  assert.match(hue, /^\s*chuanhua: \[/m);
  assert.match(g, /if \(session\.game\.key === "chuanhua" && window\.ChuanhuaCore && window\.ChuanhuaGame\) return h\(window\.ChuanhuaGame, engineProps\);/);
  assert.match(g, /game\.key === "chuanhua" \? MODES\.filter\(function \(m\) \{ return m\.key !== "spectate"; \}\)/, "传画本没有观战");
  assert.match(idx, /data-lazy="games" data-src="js\/chuanhua-core\.js\?v=/);
  assert.match(idx, /data-lazy="games" data-src="js\/chuanhua\.js\?v=/);
  assert.match(ui, /X\.save\("chuanhua", \{ config: cfg, state: state,/);
  assert.match(ui, /X\.clear\("chuanhua"\)/);
  assert.match(ui, /h\(X\.KeepMem, \{/);
  // 画纸、颜色、词库都是你画我猜那一份
  assert.match(g, /Pad: DrawPad, Segs: DrawSegs, InkBar: DrawInkBar, Tape: DrawTape, WordPool: DrawWordPool/);
  assert.match(g, /h\(DrawPad, \{ strokes: myStrokes,/, "你画我猜没用公共画纸");
  assert.match(g, /h\(DrawWordPool, \{ t: t, api: api,/, "你画我猜没用公共词库");
  assert.match(ui, /h\(D\.Pad, \{/); assert.match(ui, /h\(D\.WordPool, \{/); assert.match(ui, /h\(S\.cards\.Seats, \{/); assert.match(ui, /h\(S\.cards\.Log, \{/);
  assert.ok(!/localStorage/.test(ui + R("js/chuanhua-core.js")), "别新开小仓库");
  assert.ok(!/maxTokens/.test(ui), "上限走公共值");
  assert.ok(!/gradient/.test(ui), "桌上不铺渐变");
  [...ui.matchAll(/"data-wk": "([a-z]+)"/g)].map(function (m) { return m[1]; }).filter(function (k) { return /^ch/.test(k); })
    .forEach(function (k) { assert.ok(studio.indexOf('["' + k + '", ') >= 0, "主题工作室没登记 " + k); });
  ["chprev", "chnext", "chtovote", "chcast", "chagain", "drawpooladd"].forEach(function (k) { assert.ok(studio.indexOf(k) >= 0, "主题工作室没提 " + k); });
  assert.match(manual, /三十个能和角色一起玩的小游戏/);
  assert.match(manual, /\*\*传画本：\*\*/);
  assert.match(manual, /最离谱的一页/);
});

// 她 2026-12-05：画的时候也能说话；他们得知道谁的本子转到哪了；翻的时候说的话对得上屏幕上那一页
test("桌上公开的：传的时候说清谁拿着谁的本子，翻的时候只摆到屏幕上那一页", () => {
  const C = require("../js/chuanhua-core.js");
  const st = C.newGame([{ key: "user", name: "她", isUser: true }, { key: "a", name: "阿甲" }, { key: "b", name: "阿乙" }], { words: ["猫", "伞", "钟"] });
  const v = C.tableView(st, { uName: "她" });
  assert.match(v, /阿甲 手里是 阿甲 的本子/);
  assert.doesNotMatch(v, /猫|伞|钟/, "传的时候不许摆词");
  st.status = "reveal"; st.at = { book: 0, page: 1 };
  st.books.forEach(b => { while (b.pages.length < 3) b.pages.push({ kind: b.pages.length % 2 ? "guess" : "draw", by: "a", text: "第" + b.pages.length + "页的字", strokes: [] }); });
  const r = C.tableView(st, { uName: "她" });
  assert.match(r, /现在正翻着 她 的本子，翻到第 2 \/ 4 页/);
  assert.match(r, /屏幕上正是这一页/);
  assert.doesNotMatch(r, /第 3 页/, "没翻到的那几页不许摆");
  const ui = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "chuanhua.js"), "utf8");
  assert.match(ui, /kind === "draw" \? bar\(\[sayRow,/);
});
test("翻完一本的吐槽只带这一本翻开以后的话，并点名是谁的本子（她 2026-12-05「第二本的吐槽还是接的第一本的」）", () => {
  const ui = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "chuanhua.js"), "utf8");
  assert.match(ui, /state\.log\.slice\(state\.bookFrom \|\| 0\)/);
  assert.match(ui, /n\.bookFrom = n\.log\.length/);
  assert.match(ui, /"现在说的是 " \+ owner \+ " 的本子/);
});
