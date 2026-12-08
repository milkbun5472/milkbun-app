// ============================================================
// 恋爱剧本 · 纯逻辑（两个人的相处故事：你和一个角色，角色演的就是 TA 自己）
//   发牌、结算一幕、性格轴和满意度、结局判定、拼给 TA 的提示词、收尾那一段都在这里；没有 React、没有 DOM。
//   ⚠️给 TA 的提示词只拿【公开的】（两人的性格轴、满意度、往期两人各选了什么）和【TA 自己的底牌】——
//     她的性格牌、她手里的结局、她这一幕选的还没亮的那一项，一个字都不进去。只有最后翻底牌写结局那一枪才全摊开。
// ============================================================
(function () {
  "use strict";
  // 性格轴：正数往左边那个词走，负数往右边。每人一份，-6 ~ 6，从 0 起
  const AXES = Object.freeze([
    { id: "close", pos: "亲密", neg: "独立" },
    { id: "lead", pos: "主动", neg: "被动" },
    { id: "serious", pos: "认真", neg: "随性" },
    { id: "open", pos: "坦率", neg: "含蓄" },
    { id: "soft", pos: "体贴", neg: "自我" }
  ]);
  const AX_MAX = 6, SAT0 = 5, SAT_MAX = 10, NEED = 2;
  // 性格牌：每人三张，三张落在三条不同的轴上。到结尾那条轴往这张牌的方向走到 2 格以上，这张就算成了
  const TRAITS = Object.freeze([
    { id: "needed", name: "想被需要", axis: "close", dir: 1 },
    { id: "clingy", name: "黏人", axis: "close", dir: 1 },
    { id: "space", name: "要有自己的空间", axis: "close", dir: -1 },
    { id: "lone", name: "独来独往惯了", axis: "close", dir: -1 },
    { id: "boss", name: "爱拿主意", axis: "lead", dir: 1 },
    { id: "nolose", name: "不服输", axis: "lead", dir: 1 },
    { id: "slow", name: "慢热", axis: "lead", dir: -1 },
    { id: "drift", name: "随遇而安", axis: "lead", dir: -1 },
    { id: "stubborn", name: "较真", axis: "serious", dir: 1 },
    { id: "nostalgic", name: "念旧", axis: "serious", dir: 1 },
    { id: "lazy", name: "怕麻烦", axis: "serious", dir: -1 },
    { id: "now", name: "及时行乐", axis: "serious", dir: -1 },
    { id: "blurt", name: "藏不住事", axis: "open", dir: 1 },
    { id: "face", name: "爱面子", axis: "open", dir: -1 },
    { id: "denial", name: "口是心非", axis: "open", dir: -1 },
    { id: "softheart", name: "心软", axis: "soft", dir: 1 },
    { id: "carer", name: "爱操心", axis: "soft", dir: 1 },
    { id: "proud", name: "自尊心强", axis: "soft", dir: -1 }
  ]);
  // 结局：每人发三张，第二章开头悄悄定一张，之后能换一次（最后一幕之前）。判定看结尾时的满意度和性格轴
  //   me＝定这张结局的人，other＝另一个人；{ sat, ax }
  const DESTINIES = Object.freeze([
    { id: "together", name: "携手", goal: "两个人的满意度都到 7 以上", check: (me, o) => me.sat >= 7 && o.sat >= 7 },
    { id: "mine", name: "我说了算", goal: "你的满意度至少 6、比对方高，而且你在「主动」那头走到 2 以上", check: (me, o) => me.sat >= 6 && me.sat > o.sat && me.ax.lead >= 2 },
    { id: "free", name: "各自自由", goal: "两个人的满意度都至少 5，而且你在「独立」那头走到 2 以上", check: (me, o) => me.sat >= 5 && o.sat >= 5 && me.ax.close <= -2 },
    { id: "devote", name: "全心付出", goal: "对方的满意度到 8 以上，而且你在「体贴」那头走到 2 以上", check: (me, o) => o.sat >= 8 && me.ax.soft >= 2 },
    { id: "part", name: "好聚好散", goal: "两个人的满意度都在 2 到 4 之间", check: (me, o) => me.sat >= 2 && me.sat <= 4 && o.sat >= 2 && o.sat <= 4 },
    { id: "even", name: "旗鼓相当", goal: "两个人的满意度都至少 5、相差不超过 1，而且你在「坦率」那头走到 2 以上", check: (me, o) => me.sat >= 5 && o.sat >= 5 && Math.abs(me.sat - o.sat) <= 1 && me.ax.open >= 2 }
  ]);
  const CHAPTERS = Object.freeze([
    { n: 1, name: "相识", count: 3 },
    { n: 2, name: "相处", count: 3 },
    { n: 3, name: "考验", count: 2 }
  ]);
  // 场景牌：一幕一个处境、三个选项，两个人各自悄悄选。选项写的是「我」会怎么做——两个人看到的是同一张牌。
  //   ax：选它的人性格往哪儿挪；warm：这一项落在对方身上是暖（1）、平（0）还是凉（-1）
  const S = (id, ch, title, text, opts) => ({ id, ch, title, text, opts: opts.map(o => ({ t: o[0], ax: o[1], warm: o[2] })) });
  const SCENES = Object.freeze([
    S("c1a", 1, "同一把伞", "下雨了，只有一把伞，两个人要走同一段路。", [["把伞往对方那边偏", { soft: 1, close: 1 }, 1], ["各自淋着跑，谁先到算谁赢", { lead: 1, serious: -1 }, 0], ["在屋檐下等雨停，顺便聊天", { serious: 1, lead: -1 }, 0]]),
    S("c1b", 1, "叫不出名字", "第二次见面，两个人都没记住对方叫什么。", [["先坦白：我忘了", { open: 2 }, 1], ["装作记得，绕着说", { open: -1, lead: -1 }, 0], ["干脆给对方起个外号", { lead: 1, serious: -1 }, 0]]),
    S("c1c", 1, "第一顿饭", "第一次一起吃饭，账单放在桌上。", [["抢着付", { lead: 1, soft: 1 }, 1], ["说好一人一半", { close: -1, serious: 1 }, 0], ["这次让对方付，约好下次我请", { lead: -1, close: 1 }, 0]]),
    S("c1d", 1, "冷场", "聊到一半，突然谁都没话说了。", [["讲一件自己的糗事", { open: 1, close: 1 }, 1], ["安静待着也挺好", { serious: 1, close: -1 }, 0], ["找件事问问对方", { lead: 1, soft: 1 }, 1]]),
    S("c1e", 1, "被起哄", "身边的人起哄，说你们俩很配。", [["大方认了：是挺配的", { open: 2, lead: 1 }, 1], ["岔开话题", { open: -1 }, 0], ["当场否认，说只是普通朋友", { open: -1, close: -1 }, -1]]),
    S("c1f", 1, "都迟到了", "约好见面，两个人都迟到了，在门口撞个正着。", [["先道歉", { soft: 1 }, 1], ["先笑出来", { serious: -1, close: 1 }, 1], ["先问对方怎么也迟到了", { lead: 1, serious: 1 }, -1]]),
    S("c1g", 1, "第一份礼物", "第一次要送对方一样东西。", [["挑一样用心的、用得上的", { serious: 1, soft: 1 }, 1], ["随手挑个好玩的小东西", { serious: -1 }, 0], ["直接问对方想要什么", { open: 1, lead: -1 }, 0]]),
    S("c1h", 1, "下一次", "要分开了，还没约下一次。", [["主动约下一次", { lead: 2 }, 1], ["等对方开口", { lead: -1, open: -1 }, 0], ["说一句有缘再见", { close: -1, serious: -1 }, -1]]),
    S("c1i", 1, "第一印象", "有人问起你们对彼此的第一印象。", [["实话实说，不太好的那部分也说", { open: 2, serious: 1 }, 0], ["只挑好的说", { soft: 1, open: -1 }, 1], ["开个玩笑带过去", { serious: -1 }, 0]]),
    S("c2a", 2, "难得的空闲", "两个人难得都空出一整天。", [["一整天待在一起", { close: 2 }, 1], ["各忙各的，晚上再见", { close: -1, serious: 1 }, 0], ["临时起意出门走走", { serious: -1, lead: 1 }, 0]]),
    S("c2b", 2, "拌嘴", "为一件小事拌了几句嘴。", [["先低头", { soft: 1, lead: -1 }, 1], ["把到底谁对讲清楚", { serious: 1, open: 1 }, -1], ["先冷一冷，明天再说", { close: -1 }, 0]]),
    S("c2c", 2, "以前的事", "聊着聊着，聊到了各自以前的感情。", [["全说了", { open: 2 }, 0], ["只挑能说的说", { open: -1, soft: 1 }, 0], ["让对方先说", { lead: 1, open: -1 }, -1]]),
    S("c2d", 2, "换季", "换季，两个人前后脚都病倒了。", [["自己硬撑着去照顾对方", { soft: 2, lead: 1 }, 1], ["各自躺着，隔空问候", { close: -1 }, 0], ["撒个娇，要对方照顾", { close: 1, soft: -1 }, 0]]),
    S("c2e", 2, "一笔开销", "有一笔不小的开销要两个人商量。", [["我来定，我心里有数", { lead: 2 }, -1], ["坐下来一起算清楚", { serious: 2 }, 1], ["随它去，花了再说", { serious: -2 }, 0]]),
    S("c2f", 2, "见朋友", "要去见对方身边最要好的人。", [["认真准备，想留个好印象", { serious: 1, soft: 1 }, 1], ["该怎样就怎样", { open: 1, serious: -1 }, 0], ["能推就推", { close: -1, lead: -1 }, -1]]),
    S("c2g", 2, "一个日子", "忽然想起来，今天好像是个值得记的日子。", [["悄悄准备一个惊喜", { lead: 1, serious: 1 }, 1], ["当平常一天过", { serious: -1, close: -1 }, -1], ["问对方想怎么过", { open: 1, soft: 1 }, 0]]),
    S("c2h", 2, "深夜", "很晚了，两个人都还没睡。", [["说点平时不说的话", { open: 2, close: 1 }, 1], ["什么也不说，就这么待着", { close: 1, open: -1 }, 0], ["催对方快去睡", { soft: 1, lead: 1 }, 0]]),
    S("c2i", 2, "受不了的小习惯", "发现对方有个自己有点受不了的小习惯。", [["直接说", { open: 2 }, -1], ["忍着，算了", { soft: 1, open: -1 }, 0], ["不声不响地帮对方改", { lead: 1, soft: 1 }, 0]]),
    S("c3a", 3, "远方的机会", "其中一个人得到一个要离开很久的机会。", [["去吧，我们等得起", { close: -2, serious: 1 }, -1], ["不去了，留下来", { close: 2, soft: 1 }, 1], ["两个人一起商量着定", { open: 1, serious: 1 }, 1]]),
    S("c3b", 3, "不被看好", "身边的长辈不太看好你们。", [["站出来替对方说话", { lead: 2, close: 1 }, 1], ["慢慢磨，不硬碰", { serious: 1, lead: -1 }, 0], ["先听听他们说得对不对", { open: 1, close: -1 }, -1]]),
    S("c3c", 3, "瞒着的事", "一件一直瞒着对方的事露了出来。", [["全盘托出", { open: 2 }, 1], ["只认已经露出来的那部分", { open: -1 }, -1], ["反问对方是不是也有事瞒着", { lead: 1, soft: -1 }, -1]]),
    S("c3d", 3, "累了", "这阵子两个人都很累，话越来越少。", [["硬拉着对方出去散散心", { lead: 1, close: 1 }, 0], ["给彼此留点空", { close: -2 }, 0], ["坐下来把累的事说开", { open: 1, serious: 1 }, 1]]),
    S("c3e", 3, "说重了", "吵得最凶的一次，有一句话说重了。", [["先道歉，不管谁对", { soft: 2, lead: -1 }, 1], ["等对方先开口", { lead: -1, soft: -1 }, -1], ["写下来，好好讲一次", { serious: 1, open: 1 }, 1]]),
    S("c3f", 3, "住到一起", "走到了要不要住到一起的那一步。", [["要，现在就搬", { close: 2, lead: 1 }, 1], ["再等等", { serious: 1, close: -1 }, 0], ["各住各的更自在", { close: -2, serious: -1 }, -1]]),
    S("c3g", 3, "放不放手", "对方想去做一件让人不太放心的事。", [["放手让对方去", { close: -1, soft: 1 }, 1], ["劝住", { lead: 1, serious: 1 }, -1], ["陪着一起去", { close: 1, lead: 1 }, 1]]),
    S("c3h", 3, "以后", "终于聊到了以后。", [["认真说出我想要的以后", { serious: 2, open: 1 }, 1], ["以后的事以后再说", { serious: -2 }, -1], ["先问对方怎么想", { lead: -1, soft: 1 }, 0]])
  ]);

  const clone = x => JSON.parse(JSON.stringify(x));
  const trait = id => TRAITS.find(x => x.id === id) || null;
  const destiny = id => DESTINIES.find(x => x.id === id) || null;
  const scene = id => SCENES.find(x => x.id === id) || null;
  const axis = id => AXES.find(x => x.id === id) || null;
  const clampAx = v => Math.max(-AX_MAX, Math.min(AX_MAX, v));
  const clampSat = v => Math.max(0, Math.min(SAT_MAX, v));
  function shuffle(a, rng) { const r = rng || Math.random, b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  const ax0 = () => AXES.reduce((o, a) => (o[a.id] = 0, o), {});
  const seat0 = () => ({ traits: [], deal: [], destiny: null, switched: false, ax: ax0(), sat: SAT0 });
  // 三张性格牌：落在三条不同的轴上；两个人从同一副牌里抽，不重样
  function dealTraits(pool, rng) {
    const out = [], used = {};
    shuffle(pool, rng).forEach(t => { if (out.length < 3 && !used[t.axis]) { used[t.axis] = 1; out.push(t.id); } });
    return out;
  }
  function newGame(rng) {
    const r = rng || Math.random;
    const me = seat0(), ta = seat0();
    me.traits = dealTraits(TRAITS.slice(), r);
    ta.traits = dealTraits(TRAITS.filter(t => me.traits.indexOf(t.id) < 0), r);
    me.deal = shuffle(DESTINIES.map(d => d.id), r).slice(0, 3);
    ta.deal = shuffle(DESTINIES.map(d => d.id), r).slice(0, 3);
    const scenes = [];
    CHAPTERS.forEach(c => { shuffle(SCENES.filter(s => s.ch === c.n), r).slice(0, c.count).forEach(s => scenes.push(s.id)); });
    me.reads = 0; ta.reads = 0; me.destGuess = ""; ta.destGuess = "";
    // 一幕里会不会冒出个意外：开局先掷好（编那一幕时告诉编剧），中间一两幕
    const twist = scenes.map((x, k) => k > 0 && k < scenes.length - 1 && r() < 0.3);
    return { id: "romance_" + Date.now().toString(36), status: "play", scenes, i: 0, me, ta, log: [], ending: null, custom: {}, ready: [], twist };
  }
  const total = () => CHAPTERS.reduce((n, c) => n + c.count, 0);
  // 现编的场景（她 2026-12-05「ABCD 做吧」）放在 s.custom 里；没编出来的那幕用牌库那张兜底
  const sceneOf = (s, id) => (s && s.custom && s.custom[id]) || scene(id);
  const current = s => s.status === "play" ? sceneOf(s, s.scenes[s.i]) : null;
  const chapterOf = s => { const sc = current(s) || sceneOf(s, s.scenes[s.scenes.length - 1]); return CHAPTERS.find(c => c.n === (sc ? sc.ch : 3)); };
  // 这一幕编好了没（编过或者已经决定用牌库那张）；第几幕是第几章
  const ready = s => !!(s.ready && s.ready[s.i]);
  const chOfSlot = k => { let n = 0; for (const c of CHAPTERS) { n += c.count; if (k < n) return c.n; } return 3; };
  // 第二章第一幕起要先定结局；之后到最后一幕之前能换一次
  const needDestiny = (s, who) => s.status === "play" && !s[who].destiny && (current(s) || {}).ch >= 2;
  const canSwitch = (s, who) => s.status === "play" && !!s[who].destiny && !s[who].switched && s.i < s.scenes.length - 1;
  function setDestiny(s, who, id) {
    const p = s[who];
    if (p.deal.indexOf(id) < 0) throw Error("手里没有这张结局。");
    if (!p.destiny) { if ((current(s) || {}).ch < 2) throw Error("第二章开始才定结局。"); }
    else { if (!canSwitch(s, who)) throw Error("结局已经换过一次了。"); if (id === p.destiny) throw Error("换的得是另一张。"); }
    const n = clone(s), q = n[who];
    if (q.destiny) q.switched = true;
    q.destiny = id;
    return n;
  }
  // 结算一幕：两人各选一项（下标），各自性格往自己选的那项挪；选的一样两人各 +2，不一样各自吃对方那一项的冷暖
  function delta(a, b) {
    if (a === b) return { me: 2, ta: 2, same: true };
    return { me: b.warm, ta: a.warm, same: false };
  }
  function resolve(s, mine, yours, extra) {
    if (s.status !== "play") throw Error("这一局已经演完了。");
    const sc = current(s);
    const a = sc.opts[mine], b = sc.opts[yours];
    if (!a || !b) throw Error("先选一项。");
    if (needDestiny(s, "me") || needDestiny(s, "ta")) throw Error("先定结局。");
    const n = clone(s), e = extra || {}, d = delta(a, b);
    // 押对方选哪一项（她押 TA、TA 押她）：押中各记一次「读懂了」，结尾一次 1 分
    const gMe = e.guessMe == null ? -1 : Number(e.guessMe), gTa = e.guessTa == null ? -1 : Number(e.guessTa);
    const hitMe = gMe === yours, hitTa = gTa === mine;
    if (hitMe) n.me.reads = (n.me.reads || 0) + 1;
    if (hitTa) n.ta.reads = (n.ta.reads || 0) + 1;
    Object.keys(a.ax).forEach(k => { n.me.ax[k] = clampAx(n.me.ax[k] + a.ax[k]); });
    Object.keys(b.ax).forEach(k => { n.ta.ax[k] = clampAx(n.ta.ax[k] + b.ax[k]); });
    const m0 = n.me.sat, t0 = n.ta.sat;
    n.me.sat = clampSat(m0 + d.me); n.ta.sat = clampSat(t0 + d.ta);
    n.log.push({ n: s.i + 1, scene: sc.id, mine, yours, same: d.same, dMe: n.me.sat - m0, dTa: n.ta.sat - t0,
      line: String(e.line || "").trim().slice(0, 120), say: (e.say || []).slice(0, 8), thought: String(e.thought || "").trim().slice(0, 400),
      guessMe: gMe, guessTa: gTa, hitMe, hitTa });
    n.i = s.i + 1;
    if (n.i >= n.scenes.length) n.status = "reveal";
    return n;
  }
  // 结局判定：性格牌每张 1 分，结局成了 3 分
  function traitMet(p, id) { const t = trait(id); return !!t && p.ax[t.axis] * t.dir >= NEED; }
  function destinyMet(s, who) { const d = destiny(s[who].destiny); return !!d && d.check(s[who], s[who === "me" ? "ta" : "me"]); }
  // 猜对方的结局：猜中 2 分（她在翻底牌前猜，TA 在最后一幕顺手猜）
  const GUESS_DEST = 2;
  const destGuessHit = (s, who) => { const o = s[who === "me" ? "ta" : "me"]; return !!(s[who].destGuess && o.destiny && s[who].destGuess === o.destiny); };
  function setDestGuess(s, who, id) { if (!destiny(id)) throw Error("没有这个结局。"); const n = clone(s); n[who].destGuess = id; return n; }
  function score(s, who) { return s[who].traits.filter(id => traitMet(s[who], id)).length + (destinyMet(s, who) ? 3 : 0) + (s[who].reads || 0) + (destGuessHit(s, who) ? GUESS_DEST : 0); }
  function verdict(s) {
    return ["me", "ta"].reduce((o, w) => (o[w] = { traits: s[w].traits.map(id => ({ id, name: trait(id).name, met: traitMet(s[w], id) })), destiny: s[w].destiny, met: destinyMet(s, w), reads: s[w].reads || 0, destGuess: s[w].destGuess || "", guessHit: destGuessHit(s, w), score: score(s, w) }, o), {});
  }
  // 性格轴说成人话：「亲密 +3」「独立 2」「正中」
  function axText(v, a) { const x = axis(a); return v > 0 ? x.pos + " " + v : v < 0 ? x.neg + " " + (-v) : "两头之间"; }
  function axLine(p) { return AXES.map(a => a.pos + "/" + a.neg + "：" + axText(p.ax[a.id], a.id)).join("；"); }
  function traitLine(id) { const t = trait(id), a = axis(t.axis); return "「" + t.name + "」（要往「" + (t.dir > 0 ? a.pos : a.neg) + "」那头走到 " + NEED + " 以上）"; }
  function destinyLine(id) { const d = destiny(id); return "「" + d.name + "」：" + d.goal; }
  function optText(sc, k) { return String.fromCharCode(65 + k) + ". " + sc.opts[k].t; }
  function historyText(s, uName) {
    if (!s.log.length) return "（这是第一幕）";
    return s.log.map(r => {
      const sc = sceneOf(s, r.scene);
      return "第 " + r.n + " 幕「" + sc.title + "」：" + uName + " 选了「" + sc.opts[r.mine].t + "」" + (r.line ? "，她说「" + r.line + "」" : "")
        + "；你选了「" + sc.opts[r.yours].t + "」" + (r.say.length ? "，你说「" + r.say.join(" ") + "」" : "") + (r.same ? "。想到一块去了" : "。");
    }).join("\n");
  }
  const GAME_LINE = uName => "你在跟 " + uName + " 玩「恋爱剧本」：一局分相识、相处、考验三章，一幕一个场景，两个人各自悄悄选自己会怎么做，再押对方会选哪项，然后一起亮。"
    + "你在这局里演的就是你自己，对面就是真的她——场景是照你们俩的事编的，照你们俩真实的样子、照你自己的世界去理解它。"
    + "\n押中对方选哪项，一次 1 分；最后猜中对方藏的结局，2 分。"
    + "\n规则：两个人选的一样，各加 2 点满意度；不一样，各自的满意度看对方那一项落在自己身上是暖是凉（+1 / 0 / -1）。每一项也会把选它的人的性格往某个方向挪。"
    + "\n每人手里有三张不给对方看的性格牌（结尾时那条性格轴往牌的方向走到 " + NEED + " 以上算成，一张 1 分），第二章起再悄悄定一张结局（成了 3 分，最后一幕之前能换一次）。性格轴和满意度两个人都看得见，牌看不见。";
  // TA 这一幕：只给公开的和 TA 自己的牌。她这一幕选了哪项、说了什么，这时还没亮，不在这里
  function scenePrompt(o) {
    const s = o.state, sc = current(s), ta = s.ta, uName = o.uName;
    const pickNow = needDestiny(s, "ta"), sw = canSwitch(s, "ta");
    const ch = CHAPTERS.find(c => c.n === sc.ch);
    return GAME_LINE(uName) + (o.who || "")
      + "\n\n【你的底牌（她看不到）】\n性格牌：" + ta.traits.map(traitLine).join("、")
      + (ta.destiny ? "\n你定的结局：" + destinyLine(ta.destiny) + (sw ? "\n这一幕你还能换一次结局，换成手里另外两张之一：" + ta.deal.filter(x => x !== ta.destiny).map(destinyLine).join("；") : "") : "")
      + (pickNow ? "\n这一幕起要定结局，从你手里这三张挑一张：\n" + ta.deal.map(id => id + " → " + destinyLine(id)).join("\n") : "")
      + "\n\n【桌面上两个人都看得见的】\n你的性格：" + axLine(ta) + "\n" + uName + " 的性格：" + axLine(s.me)
      + "\n满意度（0~" + SAT_MAX + "）：你 " + ta.sat + "，" + uName + " " + s.me.sat
      + "\n\n【前面几幕】\n" + historyText(s, uName)
      + "\n\n【这一幕：第 " + sc.ch + " 章「" + ch.name + "」第 " + (s.i + 1) + " / " + s.scenes.length + " 幕 ·「" + sc.title + "」】\n" + sc.text
      + "\n" + sc.opts.map((x, k) => optText(sc, k)).join("\n")
      + (o.talk ? "\n\n【这一幕亮牌前你们聊的】\n" + o.talk : "")
      + "\n\n" + uName + " 已经悄悄选好了，你看不到。挑你自己会怎么做：可以照你这个人本来的样子选，也可以为了手里的牌和结局去选；想跟她选到一块儿，就照你对她的了解去猜。"
      + "\nguess 是你押她这一幕选了哪一项（字母），照你对她的了解和刚才聊的去猜。"
      + (s.i === s.scenes.length - 1 ? "\n这是最后一幕：destGuess 是你猜她藏的结局，从这六种里挑一个写英文编号：" + DESTINIES.map(d => d.id + " → " + d.name + "（" + d.goal + "）").join("；") : "")
      + "\nsay 是亮牌时你嘴上对她说的话，照你平时跟她说话的样子，" + (o.sayFree || "") + "别把你手里的牌和结局说出来。"
      + "\nthought 是你这一幕心里真实的盘算和感受，她要等最后翻底牌才看得到。"
      + "\n\n只输出 JSON：{\"pick\":\"你选的那一项的字母\",\"guess\":\"你押她选的字母\",\"say\":[\"可空\"],\"thought\":\"心里话\""
      + (s.i === s.scenes.length - 1 ? ",\"destGuess\":\"你猜她的结局的英文编号\"" : "")
      + (pickNow ? ",\"destiny\":\"你定的结局的英文编号\"" : sw ? ",\"switch\":\"要换就写另一张结局的英文编号，不换留空\"" : "") + "}";
  }
  // 收 TA 这一幕的回答：字母或数字都认；结局编号不认就当没写
  function readReply(s, raw) {
    const sc = current(s), p = raw && typeof raw === "object" ? raw : {};
    const v = String(p.pick == null ? "" : p.pick).trim().toUpperCase();
    let k = /^[A-Z]/.test(v) ? v.charCodeAt(0) - 65 : parseInt(v, 10) - 1;
    if (!(k >= 0 && k < sc.opts.length)) return null;
    const ids = s.ta.deal, d = String(p.destiny || "").trim(), w = String(p.switch || "").trim();
    const gv = String(p.guess == null ? "" : p.guess).trim().toUpperCase(), gk = /^[A-Z]/.test(gv) ? gv.charCodeAt(0) - 65 : parseInt(gv, 10) - 1;
    const dg = String(p.destGuess || "").trim();
    return { pick: k, guess: gk >= 0 && gk < sc.opts.length ? gk : -1, destGuess: destiny(dg) ? dg : "", say: (Array.isArray(p.say) ? p.say : [p.say]).map(x => String(x == null ? "" : x).trim()).filter(Boolean),
      thought: String(p.thought || "").trim(), destiny: ids.indexOf(d) >= 0 ? d : "", switch: ids.indexOf(w) >= 0 && w !== s.ta.destiny ? w : "" };
  }
  // TA 那头的结局：该定没定的，从手里挑第一张兜底，别卡住一局
  function applyTaDestiny(s, r) {
    let n = s;
    if (r.destGuess && !n.ta.destGuess) n = setDestGuess(n, "ta", r.destGuess);
    if (needDestiny(n, "ta")) n = setDestiny(n, "ta", r.destiny || n.ta.deal[0]);
    else if (r.switch && canSwitch(n, "ta")) n = setDestiny(n, "ta", r.switch);
    return n;
  }
  // 编下一幕（A＋D）：照你们俩的事、接着上一幕两个人的选择往下写。编剧不是哪一方，看不到谁的底牌
  //   o.memo：你们俩的记忆和近况；o.who：TA 是谁（人设、关系网）
  function writePrompt(o) {
    const s = o.state, k = s.i, chN = chOfSlot(k), ch = CHAPTERS.find(c => c.n === chN), last = s.log[s.log.length - 1];
    const lastSc = last ? sceneOf(s, last.scene) : null;
    return "你在给「恋爱剧本」写下一幕。这是 " + o.uName + " 和 " + o.cName + " 两个人一起演的一段相处故事：一局 " + s.scenes.length + " 幕，分三章（"
      + CHAPTERS.map(c => c.name + " " + c.count + " 幕").join("、") + "），每一幕给一个场景和三个做法，两个人各自悄悄挑一个。"
      + "\n\n【" + o.cName + " 是谁】" + (o.who || "") + (o.memo ? "\n\n【他们俩的事（记忆、近况）】\n" + o.memo : "")
      + "\n\n【前面几幕】\n" + historyText(s, o.uName)
      + "\n\n【要写的这一幕】第 " + (k + 1) + " / " + s.scenes.length + " 幕，第 " + chN + " 章「" + ch.name + "」。"
      + (lastSc ? "\n这一幕接着上一幕「" + lastSc.title + "」往下走：上一幕 " + o.uName + " 选了「" + lastSc.opts[last.mine].t + "」，" + o.cName + " 选了「" + lastSc.opts[last.yours].t + "」" + (last.same ? "，想到一块去了" : "，两个人没选到一块") + "；这一幕是那一下之后的事，让人看得出是上一幕带出来的。" : "\n这是第一幕。")
      + (s.twist && s.twist[k] ? "\n这一幕安排一个意外：一件两个人都没料到的事插进来，打乱原来的走向。" : "")
      + "\n场景从他们俩真有的东西里长出来（上面的记忆、近况、他的世界），具体到时间地点和一件小事；三个做法各往不同的方向去，没有标准答案，每个都说得通、像这两个人会做的事。"
      + "\n每个做法标两样：axis 是它把选它的人往哪条性格推（" + AXES.map(a => a.id + "＝" + a.pos + "，取负＝" + a.neg).join("；") + "），dir 是 1 或 -1、size 是 1 或 2；warm 是对方落在身上的冷暖（1 暖、0 平、-1 凉）。"
      + "\ntitle 不超过十个字；text 一两句，第三人称写他们俩；每个做法 t 不超过十五个字，写成动作。"
      + "\n\n只输出 JSON：{\"title\":\"\",\"text\":\"\",\"opts\":[{\"t\":\"\",\"axis\":\"close\",\"dir\":1,\"size\":1,\"warm\":1}, …三项]}";
  }
  // 收编好的一幕：三项都得能用；不合格回 null（那一幕就用牌库兜底）
  function readScene(s, raw) {
    const p = raw && typeof raw === "object" ? raw : {}, opts = Array.isArray(p.opts) ? p.opts : [];
    const title = String(p.title || "").trim().slice(0, 14), text = String(p.text || "").trim().slice(0, 160);
    if (!title || !text || opts.length < 3) return null;
    const out = opts.slice(0, 3).map(x => {
      const a = axis(String((x && x.axis) || "").trim()), t = String((x && x.t) || "").trim().slice(0, 24);
      if (!a || !t) return null;
      const dir = Number(x.dir) < 0 ? -1 : 1, size = Number(x.size) >= 2 ? 2 : 1, warm = Math.max(-1, Math.min(1, Math.round(Number(x.warm) || 0)));
      return { t, ax: { [a.id]: dir * size }, warm };
    });
    if (out.some(x => !x)) return null;
    return { id: "g" + s.i, ch: chOfSlot(s.i), title, text, opts: out };
  }
  // 这一幕定下来：编出来的放进 custom 换掉这一格；编不出来就认牌库那张
  function settleScene(s, sc) {
    const n = clone(s); n.ready = (n.ready || []).slice(); n.ready[n.i] = true;
    if (sc) { n.custom = Object.assign({}, n.custom || {}, { [sc.id]: sc }); n.scenes[n.i] = sc.id; }
    return n;
  }
  // 亮牌前的谈（C）：TA 知道自己的底牌，可以试探、劝、诈、暗示，但不把牌直接说出来；她的牌 TA 看不到
  function talkWhy(o) {
    const s = o.state, ta = s.ta;
    return o.uName + " 在这一幕亮牌前跟你说了一句：「" + o.said + "」。这是亮牌前的商量：你可以试探她会怎么选、劝她往你想要的那边走、诈她，也可以说真心话——照你这个人、照你手里的牌和你想要的结局来。"
      + "\n你的底牌（只有你知道，别直接说出来，想暗示可以）：性格牌 " + ta.traits.map(traitLine).join("、") + (ta.destiny ? "；结局 " + destinyLine(ta.destiny) : "")
      + "\n接她这句，一两句就好。";
  }
  // 翻底牌以后的结局：这一枪才把两边的牌全摊开
  function endingPrompt(o) {
    const s = o.state, v = verdict(s), uName = o.uName, cName = o.cName;
    const side = (w, nm) => nm + " 的性格牌：" + v[w].traits.map(x => "「" + x.name + "」" + (x.met ? "成了" : "没成")).join("、")
      + "\n" + nm + " 定的结局：" + (s[w].destiny ? destinyLine(s[w].destiny) + (v[w].met ? "——成了" : "——没成") + (s[w].switched ? "（中途换过一次）" : "") : "没定") + "\n" + nm + " 的性格：" + axLine(s[w]) + "；满意度 " + s[w].sat;
    return GAME_LINE(uName) + (o.who || "")
      + "\n\n一局演完了，底牌全翻开了。\n" + side("me", uName) + "\n" + side("ta", cName + "（你）")
      + "\n押对方选哪项：" + uName + " 押中 " + v.me.reads + " 次，你押中 " + v.ta.reads + " 次。猜结局：" + uName + (v.me.guessHit ? " 猜中了你的" : " 没猜中你的") + "，你" + (v.ta.guessHit ? "猜中了她的" : "没猜中她的") + "。"
      + "\n\n【这一局一幕一幕】\n" + historyText(s, uName)
      + "\n\n【你每一幕的心里话】\n" + s.log.map(r => "第 " + r.n + " 幕：" + (r.thought || "（没写）")).join("\n")
      + "\n\n现在由你来写这段关系最后成了什么样：第三人称的一个短篇，三百到五百字，主角是 " + cName + " 和 " + uName + "。"
      + "从这一局真实发生的那几幕、两个人的牌成没成、结局成没成里长出来；写的是这两个人，照 " + cName + " 这个人看事情、说话的样子去写，不是一篇谁都能套的爱情小说。"
      + "\ntitle 是这个短篇的题目，短。"
      + "\n\n只输出 JSON：{\"title\":\"题目\",\"story\":\"正文\"}";
  }
  function recap(s, uName, cName) {
    const v = verdict(s), dn = w => s[w].destiny ? "「" + destiny(s[w].destiny).name + "」" + (v[w].met ? "成了" : "没成") : "没定";
    return "一起玩了一局「恋爱剧本」（在手机上演的一段相处故事，不是真发生的事）：演了 " + s.log.length + " 幕，满意度 " + uName + " " + s.me.sat + "、" + cName + " " + s.ta.sat
      + "；" + uName + " 的结局 " + dn("me") + "，" + cName + " 的结局 " + dn("ta") + "；得分 " + uName + " " + v.me.score + "、" + cName + " " + v.ta.score + "。"
      + (s.ending && s.ending.title ? "结尾那篇叫「" + s.ending.title + "」。" : "");
  }
  const api = { GUESS_DEST, sceneOf, ready, chOfSlot, writePrompt, readScene, settleScene, talkWhy, setDestGuess, destGuessHit, AXES, TRAITS, DESTINIES, CHAPTERS, SCENES, AX_MAX, SAT_MAX, NEED, trait, destiny, scene, axis, newGame, total, current, chapterOf, needDestiny, canSwitch, setDestiny, delta, resolve,
    traitMet, destinyMet, score, verdict, axText, axLine, historyText, scenePrompt, readReply, applyTaDestiny, endingPrompt, recap };
  if (typeof window !== "undefined") window.RomanceCore = api;
  if (typeof module !== "undefined") module.exports = api;
})();
