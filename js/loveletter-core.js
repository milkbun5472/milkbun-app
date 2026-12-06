// ============================================================
// 情书 · 纯逻辑：两派人物牌，每派各有 1 到 8 号、本事各不相同，一副二十四张；每人手里只捏一张，轮到谁摸一张、打一张。
//   一张牌记成一个数：派×10＋号（甲派 1..8，乙派 11..18）。比大小、猜牌只认「号」，两派同号一样大。
//   规则和每张牌的效果全在这里结算；模型只替 AI 那一座挑打哪张、指谁、猜什么、押大押小，再顺口说一句。
//   ⚠️暗牌不出这个文件的口子：给某一座的提示词（turnPrompt）只摆【这一座自己的手牌】【桌上弃出来的】【这一座自己看到的】。
//   记录（log）只写大家都看得见的事；偷看、比牌、试探、听墙根看到的那一下进 seen（各座各一份）。
//   乙派 2、4 号打完还要挑一下（放哪张在上面、留哪张）：move.ask 为真时停在 state.pending 等 resolve，否则照 move.pick（大／小）当场挑完。
//   没有 React、没有 DOM，测试直接 require。
// ============================================================
(function () {
  "use strict";
  const ROLES = [
    { c: 1, n: 3, power: "guess", rule: "指一个人，猜 TA 手里是几号（2 到 8，不分派）；猜中，TA 出局。" },
    { c: 2, n: 2, power: "peek", rule: "偷看一个人的手牌，只有你看得到。" },
    { c: 3, n: 2, power: "duel", rule: "跟一个人私下比手牌的号，小的出局；一样大就都没事。" },
    { c: 4, n: 1, power: "guard", rule: "到你下一回合之前，谁的牌都指不到你。" },
    { c: 5, n: 1, power: "redraw", rule: "指一个人（也可以是你自己）把手牌弃掉、重摸一张；弃掉的牌不发动，但弃掉「烫手」的 8 号照样出局。" },
    { c: 6, n: 1, power: "swap", rule: "跟一个人交换手牌。" },
    { c: 7, n: 1, power: "yield", rule: "没有效果；但手里同时有任何一张 5 号或 6 号（哪派都算）时，必须先打这一张。" },
    { c: 8, n: 1, power: "hot", rule: "最大；不管是自己打出去还是被逼着弃掉，这张一离手你就出局。" },
    { c: 11, n: 3, power: "plant", rule: "打出去没有效果；这一轮结束时你还在桌上、而且整轮只有你打出过这种牌，就多拿一封信。" },
    { c: 12, n: 2, power: "listen", rule: "看牌堆最上面两张，按你的意思排好放回去，只有你知道。" },
    { c: 13, n: 2, power: "probe", rule: "指一个人，你俩私下互相看对方的手牌，谁也不出局。" },
    { c: 14, n: 1, power: "shut", rule: "跟 4 号一样护身到你下一回合，再多摸一张，两张里留一张、另一张压到牌堆最底下。" },
    { c: 15, n: 1, power: "bet", rule: "指一个人，喊「大」（5 到 8）或「小」（1 到 3）；TA 正好是 4 号就什么都不发生。喊对 TA 出局，喊错你出局。" },
    { c: 16, n: 1, power: "pass", rule: "还在桌上的每个人同时把手牌递给下一个还在桌上的人。" },
    { c: 17, n: 1, power: "expose", rule: "指一个人，TA 把手牌亮给全桌看。" },
    { c: 18, n: 1, power: "recipient", rule: "最大；自己打出去没事，但被别人的牌逼着弃掉（5 号重摸指到你）就出局。" }
  ];
  const ROLE = {}; ROLES.forEach(function (r) { r.v = r.c % 10; r.side = r.c > 10 ? 1 : 0; ROLE[r.c] = r; });
  const CODES = ROLES.map(function (r) { return r.c; });
  const TARGETED = ["guess", "peek", "duel", "redraw", "swap", "probe", "bet", "expose"];
  function valOf(c) { return c % 10; }
  function sideOfCode(c) { return c > 10 ? 1 : 0; }
  function slot(c) { return sideOfCode(c) * 8 + valOf(c) - 1; }
  // 主题只换名字和一句来历；数值和效果不动。cards 前八张是第一派 1..8，后八张是第二派 1..8
  const THEMES = {
    palace: { zh: "古代宫廷", short: "宫廷", factions: ["外朝", "内廷"], cards: [
      ["巡城卫", "提着灯笼满城转，谁形迹可疑他都要盘问一句。"], ["史官", "什么都往册子上记，你的秘密他也翻得到。"], ["将军", "不爱说话，有事拉出去比划比划。"], ["钦差", "身负皇命，走到哪儿都没人敢动他。"],
      ["宰相", "一道折子驳回去，手头的事全得推倒重来。"], ["吏部尚书", "调任文书一下，你的位子跟他的换一换。"], ["驸马", "宰相、尚书在场的时候，他得先退一步。"], ["皇帝", "谁揣着他的心意都烫手；一松手，满朝都知道了。"],
      ["小宫女", "不声不响记下每一件事，留到最后才说。"], ["守门太监", "宫门后头谁先来谁后到，他都听得见。"], ["绣娘", "量尺寸时摸清你的底，你也摸清了她的。"], ["太医", "称病闭门，顺手把药方换一张。"],
      ["贵妃", "笑着押上一注，押错了自己担着。"], ["尚宫", "一道宫规下来，人人手里的东西都要往下递。"], ["皇后", "当着满宫的面，让你把袖子里的东西亮出来。"], ["太后", "人人想递信的那位；自己递去无妨，被逼着交出来就完了。"]] },
    office: { zh: "现代公司", short: "公司", factions: ["基层", "高层"], cards: [
      ["前台", "谁来找谁、揣着什么事，她总能问出来。"], ["HR", "档案都在她电脑里，翻一眼的事。"], ["销售", "业绩摆桌上比一比，输的那个自己走人。"], ["休年假的", "请了假的人，群里艾特不到。"],
      ["项目经理", "一句「这版重做」，手头的活全得推倒。"], ["行政", "工位一调，你跟他换着坐。"], ["实习生", "经理和行政都在的时候，他先把自己摘出去。"], ["离职的人", "揣着的事烫手；一递出去，你就没法再装了。"],
      ["董秘", "会上一句不说，纪要里全是她埋的伏笔。"], ["总助", "老板明天先见谁后见谁，她最先知道。"], ["猎头", "喝杯咖啡，你们互相摸了底。"], ["法务", "门一关谁也进不来，顺手把合同换一页。"],
      ["投资人", "押大押小一句话，看走眼了自己赔。"], ["副总", "一封全员邮件，每个人手上的活往下传一格。"], ["审计", "账一摊开，谁兜里有什么全桌都看见。"], ["董事长", "大家的信都想递给她；被人逼着交出去就完了。"]] },
    school: { zh: "校园", short: "校园", factions: ["学生", "老师"], cards: [
      ["值日生", "擦黑板顺便盯着你，猜你书包里藏了啥。"], ["纪律委员", "翻抽屉是他的本职工作。"], ["体育委员", "有事操场上跑一圈，跑输的认栽。"], ["医务室", "躺进去了，谁也叫不出来。"],
      ["课代表", "一句「重写」，作业全得推倒再来。"], ["同桌", "趁老师转身，跟你换了本子。"], ["班长", "课代表和同桌都在的时候，她得先避一避。"], ["转学生", "全班都想递纸条的那个；被发现递给她，你就出局了。"],
      ["实习老师", "安安静静听课，最后一节才开口。"], ["门卫大爷", "谁先进校门、谁后进，他最清楚。"], ["心理老师", "聊十分钟，你们都知道了彼此的心事。"], ["校医", "门一关谁也叫不出来，药箱里顺手换一样。"],
      ["教导主任", "「是不是早恋？」押错了他自己下不来台。"], ["班主任", "「卷子往后传」，谁的都得交出去。"], ["年级组长", "当着全班把你的抽屉打开。"], ["校长", "大家都想把信递到他桌上；被逼着交上去就完了。"]] }
  };
  const THEME_KEYS = ["palace", "office", "school", "world"];
  function themeRoster(key) { const th = THEMES[key] || THEMES.palace; return th.cards.map(function (c, i) { return { c: CODES[i], name: c[0], flavor: c[1], side: i < 8 ? 0 : 1 }; }); }
  function themeFactions(key) { return ((THEMES[key] || THEMES.palace).factions).slice(); }
  // 每局开头抽一张「赢法」，牌摸完时照它定谁拿信；只剩一个人还在桌上的那种照旧是他赢
  const AGENDAS = [
    { key: "top", zh: "大者为尊", rule: "牌摸完时，手里那张号最大的拿信。" },
    { key: "side0", zh: "{0}得势", rule: "牌摸完时，自己打出过的牌里「{0}」最多的拿信；一样多看手里谁大。" },
    { key: "side1", zh: "{1}得势", rule: "牌摸完时，自己打出过的牌里「{1}」最多的拿信；一样多看手里谁大。" },
    { key: "low", zh: "藏拙", rule: "牌摸完时，手里那张号最小的拿信。" }
  ];
  function fac(state, i) { return ((state && state.factions) || themeFactions("palace"))[i] || ""; }
  function agendaOf(state) { const a = AGENDAS.find(function (x) { return x.key === (state && state.agenda); }) || AGENDAS[0];
    const f = function (s) { return s.replace(/\{0\}/g, fac(state, 0)).replace(/\{1\}/g, fac(state, 1)); };
    return { key: a.key, zh: f(a.zh), rule: f(a.rule) }; }
  function sideOf(state, c) { void state; return sideOfCode(c); }
  // 照 TA 的世界换名：一次调用，两派的叫法 + 十六个名字 + 各一句来历；数值和效果写死在提示里，模型只起名字
  function themePrompt(o) {
    const line = function (r) { return (r.side ? "第二派" : "第一派") + " " + r.v + " 号（" + r.n + " 张）：" + r.rule; };
    return "这是一局「情书」桌游，要用下面这些人的世界给牌重新起名字。牌分两派，每派各有 1 到 8 号，两派同一个号的本事不一样；数值和效果是固定的，你只给每一张起一个这个世界里的人物（或身份）名字，再写一句来历。"
      + "\n\n【坐在桌边的人和他们的世界】\n" + (o.world || "（没有设定，照常识里的宫廷来）")
      + "\n\n【十六种牌（号越大越要紧）】\n" + ROLES.map(line).join("\n")
      + "\n\n起名的判据：名字是这个世界里真有、或者说得通的人物或身份，和这张牌的效果对得上（比如能偷看的，在那个世界里就该是能翻到别人底细的人），也和它那一派对得上；十六个名字互不重复，每个不超过六个字。来历一句话，不超过二十五个字，说这个人为什么有这个本事。"
      + "\n两派各起一个这个世界里的叫法，每个不超过四个字，两派要分得开（比如一边在明处、一边在暗处，一边在下、一边在上）。"
      + "\n只输出 JSON：{\"factions\":[\"第一派叫法\",\"第二派叫法\"],\"cards\":[{\"side\":0,\"v\":1,\"name\":\"名字\",\"flavor\":\"一句来历\"}, …十六项：side 0 是第一派、1 是第二派，v 从 1 到 8]}";
  }
  function parseRoster(j, fallbackKey) {
    const base = themeRoster(fallbackKey || "palace"), list = j && Array.isArray(j.cards) ? j.cards : [];
    let got = 0;
    const out = base.map(function (b, i) {
      const side = i < 8 ? 0 : 1, v = i % 8 + 1;
      const c = list.find(function (x) { return x && Number(x.side) === side && Number(x.v) === v; }) || list.find(function (x) { return x && Number(x.v) === side * 10 + v; }) || list[i];
      const name = c ? String(c.name || "").replace(/[\r\n]/g, " ").trim().slice(0, 8) : "";
      if (!name) return b;
      got++;
      return { c: b.c, name: name, flavor: String(c.flavor || "").replace(/[\r\n]/g, " ").trim().slice(0, 40) || b.flavor, side: side };
    });
    const fs = j && Array.isArray(j.factions) ? j.factions.map(function (x) { return String(x || "").trim().slice(0, 4); }) : [];
    out.factions = fs[0] && fs[1] && fs[0] !== fs[1] ? fs : themeFactions(fallbackKey || "palace");
    const names = out.map(function (x) { return x.name; });
    if (got < 12 || new Set(names).size < 16) return null;
    return out;
  }
  function goalFor(n, mode) { if (mode === "quick") return 3; return n <= 2 ? 5 : 4; }
  function shuffle(a, rnd) { const r = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function fullDeck() { const d = []; ROLES.forEach(function (r) { for (let i = 0; i < r.n; i++) d.push(r.c); }); return d; }
  function rosterOf(state) { const r = state && state.roster; return r && r.length === 16 ? r : themeRoster("palace"); }
  function cardName(state, c) { const e = rosterOf(state)[slot(c)]; return (e && e.name) || String(c); }
  function label(state, c) { return fac(state, sideOfCode(c)) + " " + valOf(c) + " 号「" + cardName(state, c) + "」"; }

  function newMatch(players, o) {
    o = o || {};
    const th = o.theme === "world" ? "palace" : o.theme;
    const state = {
      id: "loveletter_" + Date.now().toString(36), rules: 2, status: "playing", theme: o.theme || "palace", roster: o.roster || themeRoster(th),
      factions: (o.roster && o.roster.factions) || o.factions || themeFactions(th),
      agenda: o.agenda || AGENDAS[Math.floor((o.rnd || Math.random)() * AGENDAS.length)].key,
      goal: o.goal || goalFor(players.length, o.goalMode), easy: !!o.easy, round: 0, starter: 0,
      players: players.map(function (p) { return Object.assign({}, p, { hand: [], discards: [], out: false, shield: false, tokens: 0, plants: 0 }); }),
      deck: [], burned: null, faceUp: [], turn: 0, log: [], seen: {}, last: null, pending: null, roundWinners: [], matchWinners: []
    };
    return newRound(state, o.rnd);
  }
  function newRound(state, rnd) {
    state.round += 1; state.status = "playing"; state.last = null; state.pending = null; state.roundWinners = []; state.seen = {}; state.reveal = null;
    state.players.forEach(function (p) { p.hand = []; p.discards = []; p.out = false; p.shield = false; p.plants = 0; });
    const deck = shuffle(fullDeck(), rnd);
    state.burned = deck.pop();
    state.faceUp = state.players.length === 2 ? [deck.pop(), deck.pop(), deck.pop()] : [];
    state.players.forEach(function (p) { p.hand.push(deck.pop()); });
    state.deck = deck;
    state.turn = state.starter % state.players.length;
    state.log.push({ kind: "sys", text: "第 " + state.round + " 轮：每人一张牌，一张扣在一边谁也不看" + (state.faceUp.length ? "，另有三张亮在桌边：" + state.faceUp.map(function (c) { return label(state, c); }).join("、") : "") + "。" });
    return startTurn(state);
  }
  function alive(state) { return state.players.filter(function (p) { return !p.out; }); }
  function startTurn(state) {
    const p = state.players[state.turn];
    p.shield = false;   // 护身只管到自己下一回合
    p.hand.push(state.deck.pop());
    return state;
  }
  // 能指谁：活着、没被护住的别人；甲派 5 号还能指自己
  function targetsFor(state, idx, c) {
    const me = state.players[idx];
    const out = state.players.filter(function (p, i) { return i !== idx && !p.out && !p.shield; }).map(function (p) { return p.key; });
    if (ROLE[c].power === "redraw") out.push(me.key);
    return out;
  }
  function mustYield(hand) { return hand.indexOf(7) >= 0 && hand.some(function (c) { return valOf(c) === 5 || valOf(c) === 6; }); }
  // 这一手能打哪几张：{ c, targets, needTarget, needGuess, needCall }
  function legalPlays(state, idx) {
    const p = state.players[idx]; if (!p || p.out || state.status !== "playing" || state.pending || idx !== state.turn) return [];
    const cs = mustYield(p.hand) ? [7] : p.hand.filter(function (c, i, a) { return a.indexOf(c) === i; });
    return cs.map(function (c) {
      const power = ROLE[c].power, tg = TARGETED.indexOf(power) >= 0 ? targetsFor(state, idx, c) : [];
      return { c: c, targets: tg, needTarget: tg.length > 0, needGuess: power === "guess" && tg.length > 0, needCall: power === "bet" && tg.length > 0 };
    });
  }
  function byKey(state, k) { return state.players.find(function (p) { return p.key === k; }); }
  function idxOf(state, k) { return state.players.findIndex(function (p) { return p.key === k; }); }
  function note(state, who, text) { (state.seen[who] = state.seen[who] || []).push(text); }
  function know(state, who, of, c) { if (who === of) return; const s = state.seen; s._k = s._k || {}; (s._k[who] = s._k[who] || {})[of] = c; }
  function forget(state, of) { const k = (state.seen._k || {}); Object.keys(k).forEach(function (w) { delete k[w][of]; }); }
  function known(state, who) { return ((state.seen._k || {})[who]) || {}; }
  function knock(state, p, why) {
    p.out = true; p.shield = false;
    p.hand.forEach(function (c) { p.discards.push(c); }); const had = p.hand.slice(); p.hand = [];
    forget(state, p.key);
    state.log.push({ kind: "out", player: p.key, text: p.name + " 出局" + (why ? "（" + why + "）" : "") + (had.length ? "，亮出手里的 " + had.map(function (c) { return label(state, c); }).join("、") : "") + "。" });
  }
  function nextAlive(state, i) { for (let k = 0; k < state.players.length; k++) { i = (i + 1) % state.players.length; if (!state.players[i].out) return i; } return i; }
  function wantBig(pick) { return !/^(小|small|low|下)$/i.test(String(pick == null ? "" : pick).trim()); }
  // 打一张：move = { c, target, guess, call, pick, ask }。不合法就抛错，state 不动
  function play(state, move, say) {
    const idx = state.turn, me = state.players[idx];
    const opts = legalPlays(state, idx), c = Number(move && (move.c != null ? move.c : move.v)), o = opts.find(function (x) { return x.c === c; });
    if (!o) throw new Error(state.pending ? "先把这张牌的后手挑完" : mustYield(me.hand) && c !== 7 ? "手里有 7 号避让，又有 5 号或 6 号，得先打 7 号" : "现在打不了这张");
    let tg = null;
    if (o.needTarget) { tg = byKey(state, move.target); if (!tg || o.targets.indexOf(tg.key) < 0) throw new Error("这张要先挑一个能指的人"); }
    const g = Number(move.guess);
    if (o.needGuess && !(g >= 2 && g <= 8)) throw new Error("猜一个 2 到 8 的号");
    const call = o.needCall ? (/^(大|big|high)$/i.test(String(move.call || "").trim()) ? "大" : /^(小|small|low)$/i.test(String(move.call || "").trim()) ? "小" : "") : "";
    if (o.needCall && !call) throw new Error("喊「大」还是「小」");
    me.hand.splice(me.hand.indexOf(c), 1); me.discards.push(c);
    // 别人记着「他手里是 c」，他刚好把 c 打出去了：那条不作数了
    Object.keys(state.seen._k || {}).forEach(function (w) { if (state.seen._k[w][me.key] === c) delete state.seen._k[w][me.key]; });
    const power = ROLE[c].power, sayTxt = String(say || "").trim().slice(0, 160), q = sayTxt ? "　“" + sayTxt + "”" : "";
    let txt = me.name + " 打出 " + label(state, c);
    state.last = { by: me.key, c: c, target: tg ? tg.key : null, guess: o.needGuess ? g : null, call: call || null, hit: null };
    if (!o.needTarget && TARGETED.indexOf(power) >= 0) { state.log.push({ kind: "move", player: me.key, text: txt + "，没人能指，白打。" + q }); return endTurn(state); }
    const tv = tg && tg.hand.length ? tg.hand[0] : null;
    if (power === "guess") {
      const hit = valOf(tv) === g; state.last.hit = hit;
      state.log.push({ kind: "move", player: me.key, text: txt + "，猜 " + tg.name + " 手里是 " + g + " 号" + (hit ? "——猜中了！" : "——没猜中。") + q });
      if (hit) knock(state, tg, "被 " + me.name + " 猜中");
    } else if (power === "peek") {
      state.log.push({ kind: "move", player: me.key, text: txt + "，偷看了 " + tg.name + " 的手牌。" + q });
      note(state, me.key, "你偷看到 " + tg.name + " 手里是 " + label(state, tv) + "。"); know(state, me.key, tg.key, tv);
    } else if (power === "duel") {
      const a = me.hand[0], b = tv;
      state.log.push({ kind: "move", player: me.key, text: txt + "，跟 " + tg.name + " 私下比牌。" + q });
      note(state, me.key, "你跟 " + tg.name + " 比牌：你是 " + label(state, a) + "，TA 是 " + label(state, b) + "。");
      note(state, tg.key, me.name + " 跟你比牌：TA 是 " + label(state, a) + "，你是 " + label(state, b) + "。");
      state.last.duel = [a, b];
      if (valOf(a) > valOf(b)) knock(state, tg, "比牌比输了"); else if (valOf(b) > valOf(a)) knock(state, me, "比牌比输了");
      else { state.log.push({ kind: "sys", text: "两个人一样大，都没事。" }); know(state, me.key, tg.key, b); know(state, tg.key, me.key, a); }
    } else if (power === "guard") {
      me.shield = true;
      state.log.push({ kind: "move", player: me.key, text: txt + "，到下一回合之前谁也指不到 TA。" + q });
    } else if (power === "redraw") {
      const d = tg.hand.pop(); tg.discards.push(d); forget(state, tg.key);
      state.log.push({ kind: "move", player: me.key, text: txt + "，让 " + (tg.key === me.key ? "自己" : tg.name) + " 弃掉手牌：弃出 " + label(state, d) + "。" + q });
      if (d === 8) knock(state, tg, "「烫手」的 8 号离手");
      else if (d === 18 && tg.key !== me.key) knock(state, tg, "被逼着交出了「收信人」");
      else if (state.deck.length) tg.hand.push(state.deck.pop());
      else if (state.burned != null) { tg.hand.push(state.burned); state.burned = null; }   // 牌堆空了：摸开局扣在一边的那张
    } else if (power === "swap") {
      const a = me.hand[0], b = tv; me.hand = [b]; tg.hand = [a]; forget(state, me.key); forget(state, tg.key);
      know(state, me.key, tg.key, a); know(state, tg.key, me.key, b);
      note(state, me.key, "你跟 " + tg.name + " 换了牌：你给出 " + label(state, a) + "，换来 " + label(state, b) + "。");
      note(state, tg.key, me.name + " 跟你换了牌：你交出 " + label(state, b) + "，换来 " + label(state, a) + "。");
      state.log.push({ kind: "move", player: me.key, text: txt + "，跟 " + tg.name + " 换了手牌。" + q });
    } else if (power === "hot") {
      state.log.push({ kind: "move", player: me.key, text: txt + "。" + q });
      knock(state, me, "「烫手」的 8 号离手");
    } else if (power === "plant") {
      me.plants = (me.plants || 0) + 1;
      state.log.push({ kind: "move", player: me.key, text: txt + "，先埋下一笔。" + q });
    } else if (power === "listen") {
      const top = state.deck.slice(-2).reverse();   // [最上面, 第二张]
      state.log.push({ kind: "move", player: me.key, text: txt + "，看了牌堆" + (top.length ? "最上面 " + top.length + " 张，又排好放了回去" : "——牌堆已经空了") + "。" + q });
      if (top.length === 1) note(state, me.key, "你看到牌堆最上面是 " + label(state, top[0]) + "。");
      if (top.length === 2) { state.pending = { kind: "order", by: me.key, cards: top }; if (!move.ask) return resolve(state, pickFor(state, move.pick)); return state; }
    } else if (power === "probe") {
      const a = me.hand[0], b = tv;
      state.log.push({ kind: "move", player: me.key, text: txt + "，跟 " + tg.name + " 私下互相看了手牌。" + q });
      note(state, me.key, "你跟 " + tg.name + " 互相看了牌：TA 是 " + label(state, b) + "，你是 " + label(state, a) + "。");
      note(state, tg.key, me.name + " 跟你互相看了牌：TA 是 " + label(state, a) + "，你是 " + label(state, b) + "。");
      know(state, me.key, tg.key, b); know(state, tg.key, me.key, a);
    } else if (power === "shut") {
      me.shield = true;
      if (!state.deck.length) { state.log.push({ kind: "move", player: me.key, text: txt + "，闭门谢客；牌堆空了，没得多摸。" + q }); return endTurn(state); }
      me.hand.push(state.deck.pop());
      state.log.push({ kind: "move", player: me.key, text: txt + "，闭门谢客，多摸一张，挑一张压到牌堆最底下。" + q });
      state.pending = { kind: "keep", by: me.key, cards: me.hand.slice() };
      if (!move.ask) return resolve(state, pickFor(state, move.pick));
      return state;
    } else if (power === "bet") {
      const v = valOf(tv);
      state.log.push({ kind: "move", player: me.key, text: txt + "，冲 " + tg.name + " 喊「" + call + "」。" + q });
      if (v === 4) state.log.push({ kind: "sys", text: tg.name + " 手里正好是 4 号，不大不小，什么都没发生。" });
      else if ((v > 4) === (call === "大")) knock(state, tg, "被 " + me.name + " 喊中了");
      else knock(state, me, "喊错了");
    } else if (power === "pass") {
      const ring = state.players.map(function (p, i) { return i; }).filter(function (i) { return !state.players[i].out; });
      const held = ring.map(function (i) { return state.players[i].hand.slice(); });
      state.seen._k = {};   // 谁拿着什么全乱了：只记得自己递出去的那张现在在下家手里
      ring.forEach(function (i, k) {
        const to = state.players[nextAlive(state, i)];
        if (to === state.players[i]) return;
        const give = held[k];
        to.hand = give.slice();
        if (give.length) { know(state, state.players[i].key, to.key, give[0]); note(state, state.players[i].key, "传阅：你把 " + label(state, give[0]) + " 递给了 " + to.name + "。"); }
      });
      ring.forEach(function (i, k) { const p = state.players[i], from = ring[(k - 1 + ring.length) % ring.length]; if (from !== i && held[ring.indexOf(from)].length) note(state, p.key, "传阅：" + state.players[from].name + " 递给你 " + label(state, held[ring.indexOf(from)][0]) + "。"); });
      state.log.push({ kind: "move", player: me.key, text: txt + "，还在桌上的人各把手牌递给下家。" + q });
    } else if (power === "expose") {
      state.log.push({ kind: "move", player: me.key, text: txt + "，让 " + tg.name + " 当众亮牌：是 " + label(state, tv) + "。" + q });
      state.players.forEach(function (p) { if (!p.out && p.key !== tg.key) know(state, p.key, tg.key, tv); });
    } else {
      state.log.push({ kind: "move", player: me.key, text: txt + "。" + q });
    }
    return endTurn(state);
  }
  // 乙派 2、4 号打完那一下的「大／小」→ 具体哪张
  function pickFor(state, pick) {
    const pd = state.pending; if (!pd) return null;
    const s = pd.cards.slice().sort(function (a, b) { return valOf(a) - valOf(b) || a - b; });
    return wantBig(pick) ? s[s.length - 1] : s[0];
  }
  // 挑完：order＝把 choice 放最上面；keep＝留 choice，另一张压到牌堆最底下
  function resolve(state, choice) {
    const pd = state.pending; if (!pd) throw new Error("现在没有要挑的");
    const c = Number(choice), me = byKey(state, pd.by);
    if (pd.cards.indexOf(c) < 0) throw new Error("挑一张眼前的牌");
    if (pd.kind === "order") {
      const other = pd.cards[0] === c ? pd.cards[1] : pd.cards[0];
      state.deck.splice(state.deck.length - 2, 2, other, c);
      note(state, me.key, "你看了牌堆：最上面放 " + label(state, c) + "，下面一张是 " + label(state, other) + "。");
    } else {
      const other = me.hand[0] === c ? me.hand[1] : me.hand[0];
      me.hand = [c]; state.deck.unshift(other); forget(state, me.key);
      note(state, me.key, "闭门：你留下 " + label(state, c) + "，把 " + label(state, other) + " 压到了牌堆最底下。");
    }
    state.pending = null;
    return endTurn(state);
  }
  function discardSum(p) { return p.discards.reduce(function (s, c) { return s + valOf(c); }, 0); }
  function endTurn(state) {
    const left = alive(state);
    if (left.length <= 1) return settle(state, left, "只剩 " + (left[0] ? left[0].name : "没人") + " 还在桌上");
    if (!state.deck.length) {
      // 牌摸完了：照这一局的赢法亮牌；一样比弃牌堆的点数和；还一样就一起拿
      const ag = agendaOf(state), sd = ag.key === "side0" ? 0 : ag.key === "side1" ? 1 : -1;
      const pickBy = function (list, score) { const m = Math.max.apply(null, list.map(score)); return list.filter(function (p) { return score(p) === m; }); };
      const count = function (p) { return p.discards.filter(function (c) { return sideOfCode(c) === sd; }).length; };
      let w = left;
      if (sd >= 0) w = pickBy(w, count);
      w = pickBy(w, function (p) { return ag.key === "low" ? -valOf(p.hand[0]) : valOf(p.hand[0]); });
      if (w.length > 1) w = pickBy(w, discardSum);
      return settle(state, w, "牌摸完了，照「" + ag.zh + "」算，亮牌：" + left.map(function (p) { return p.name + " " + label(state, p.hand[0]) + (sd >= 0 ? "（打出过 " + count(p) + " 张" + fac(state, sd) + "）" : ""); }).join("，"));
    }
    state.turn = nextAlive(state, state.turn);
    return startTurn(state);
  }
  function settle(state, winners, why) {
    state.pending = null;
    state.roundWinners = winners.map(function (p) { return p.key; });
    winners.forEach(function (p) { p.tokens += 1; });
    state.reveal = state.players.map(function (p) { return { key: p.key, hand: p.hand.slice() }; });
    state.log.push({ kind: "sys", text: why + "。这一轮 " + winners.map(function (p) { return p.name; }).join("、") + " 拿到一封信。" });
    // 伏笔：整轮只有一个人打出过乙派 1 号，而且 TA 还在桌上 → 多一封
    const planters = state.players.filter(function (p) { return p.plants > 0; });
    state.bonus = null;
    if (planters.length === 1 && !planters[0].out) {
      planters[0].tokens += 1; state.bonus = planters[0].key;
      state.log.push({ kind: "sys", text: "整轮只有 " + planters[0].name + " 埋过「" + cardName(state, 11) + "」的伏笔，又多拿一封信。" });
    }
    const done = state.players.filter(function (p) { return p.tokens >= state.goal; });
    if (done.length) { state.status = "matchEnd"; state.matchWinners = done.map(function (p) { return p.key; }); state.log.push({ kind: "sys", text: done.map(function (p) { return p.name; }).join("、") + " 先攒够 " + state.goal + " 封，赢下这一局。" }); }
    else { state.status = "roundEnd"; state.starter = idxOf(state, winners[0] ? winners[0].key : state.players[0].key); }
    return state;
  }
  function nextRound(state, rnd) { if (state.status !== "roundEnd") throw new Error("这一轮还没完"); return newRound(state, rnd); }

  // 桌上还没露面的牌（这一座的视角）：一副牌 − 所有弃牌 − 亮在桌边的 − 自己手里的（按牌记，key 是牌的数）
  function unseen(state, idx) {
    const c = {}; ROLES.forEach(function (r) { c[r.c] = r.n; });
    state.players.forEach(function (p) { p.discards.forEach(function (x) { c[x]--; }); });
    state.faceUp.forEach(function (x) { c[x]--; });
    if (idx != null && state.players[idx]) state.players[idx].hand.forEach(function (x) { c[x]--; });
    return c;
  }
  function unseenByVal(state, idx) { const c = unseen(state, idx), v = {}; for (let i = 1; i <= 8; i++) v[i] = c[i] + c[i + 10]; return v; }
  // 手机替一座挑（NPC、模型没答上、答得不合法）：不打甲派 8；收信人留到最后；知道谁的牌就猜／押；比牌只在手里够大时比
  function botMove(state, idx, rnd) {
    const r = rnd || Math.random, me = state.players[idx], opts = legalPlays(state, idx);
    if (!opts.length) return null;
    const kn = known(state, me.key), avoid = function (k) { return state.easy && (byKey(state, k) || {}).isUser; };
    const pickT = function (o) { const ts = o.targets.filter(function (k) { return k !== me.key; }); const nice = ts.filter(function (k) { return !avoid(k); }); const pool = nice.length ? nice : ts; return pool.length ? pool[Math.floor(r() * pool.length)] : (o.targets[0] || null); };
    const other = function (c) { const h2 = me.hand.slice(); h2.splice(h2.indexOf(c), 1); return h2[0]; };
    const g1 = opts.find(function (o) { return o.c === 1 && o.needTarget; });
    if (g1) { const hit = g1.targets.find(function (k) { return kn[k] && valOf(kn[k]) !== 1 && !avoid(k); }); if (hit) return { c: 1, target: hit, guess: valOf(kn[hit]) }; }
    const b5 = opts.find(function (o) { return o.c === 15 && o.needTarget; });
    if (b5) { const hit = b5.targets.find(function (k) { return kn[k] && valOf(kn[k]) !== 4 && !avoid(k); }); if (hit) return { c: 15, target: hit, call: valOf(kn[hit]) > 4 ? "大" : "小" }; }
    let cand = opts.filter(function (o) { return o.c !== 8 && o.c !== 18 && !(o.c === 15 && o.needTarget); });
    if (!cand.length) cand = opts.filter(function (o) { return o.c !== 8; });
    if (!cand.length) cand = opts;
    const d3 = cand.find(function (o) { return o.c === 3 && o.needTarget; });
    if (d3 && valOf(other(3)) >= 6) return { c: 3, target: pickT(d3) };
    cand.sort(function (a, b) { return valOf(a.c) - valOf(b.c) || a.c - b.c; });
    const o = cand[0];
    const mv = { c: o.c, target: o.needTarget ? pickT(o) : null, pick: state.agenda === "low" ? "小" : "大" };
    if (ROLE[o.c].power === "redraw" && o.needTarget && mv.target === null) mv.target = me.key;
    if (o.needGuess) {
      const tk = kn[mv.target];
      if (tk && valOf(tk) !== 1) mv.guess = valOf(tk);
      else { const c = unseenByVal(state, idx); let best = 2; for (let v = 2; v <= 8; v++) if (c[v] > c[best]) best = v; mv.guess = best; }
    }
    if (o.needCall) { const c = unseenByVal(state, idx); const big = c[5] + c[6] + c[7] + c[8], sm = c[1] + c[2] + c[3]; mv.call = big >= sm ? "大" : "小"; }
    return mv;
  }
  // 模型回的那一手 → 合法的一手；对不上就 null（交给 botMove）
  function parseMove(state, idx, j) {
    if (!j || typeof j !== "object") return null;
    const opts = legalPlays(state, idx), raw = j.card != null ? j.card : j.c != null ? j.c : j.v;
    let o = opts.find(function (x) { return x.c === Number(raw); });
    if (!o && typeof raw === "string") { const s = raw.trim(); o = opts.find(function (x) { return s && (cardName(state, x.c) === s || s.indexOf("「" + cardName(state, x.c) + "」") >= 0); }); }
    if (!o) return null;
    const mv = { c: o.c, target: null };
    if (o.needTarget) {
      const want = String(j.target == null ? "" : j.target).trim();
      const me = state.players[idx];
      const hit = o.targets.find(function (k) { const p = byKey(state, k); return p && (p.name === want || p.key === want || (k === me.key && /^(自己|我|me|self)$/i.test(want))); });
      if (!hit) return null;
      mv.target = hit;
    }
    if (o.needGuess) { const g = Number(j.guess); if (!(g >= 2 && g <= 8)) return null; mv.guess = g; }
    if (o.needCall) { const s = String(j.call || "").trim(); if (!/^(大|小|big|small)$/i.test(s)) return null; mv.call = /^(大|big)$/i.test(s) ? "大" : "小"; }
    if (o.c === 12 || o.c === 14) mv.pick = wantBig(j.pick) ? "大" : "小";
    return mv;
  }
  function rulesText(state) {
    const ag = agendaOf(state);
    return [0, 1].map(function (sd) {
      return "「" + fac(state, sd) + "」这一派：\n" + ROLES.filter(function (r) { return r.side === sd; }).map(function (r) { return "[" + r.c + "] " + r.v + " 号「" + cardName(state, r.c) + "」×" + r.n + "：" + r.rule; }).join("\n");
    }).join("\n")
      + "\n两派同一个号一样大；猜牌、比牌、亮牌比大小都只认号。"
      + "\n这一局的赢法「" + ag.zh + "」：" + ag.rule + "只剩一个人还在桌上时，照旧是他拿信。";
  }
  function publicView(state, idx) {
    const c = unseen(state, idx);
    return state.players.map(function (p, i) {
      return "· " + (i === idx ? "你（" + p.name + "）" : p.name) + "：" + (p.out ? "这一轮已出局" : (p.shield ? "被护着，指不到" : "在桌上")) + "；打出／弃掉过：" + (p.discards.length ? p.discards.map(function (x) { return label(state, x); }).join("、") : "还没有") + "；信 " + p.tokens + " 封";
    }).join("\n")
      + "\n牌堆还剩 " + state.deck.length + " 张；另有一张一开局就扣在一边，谁也没看过。" + (state.faceUp.length ? "亮在桌边的：" + state.faceUp.map(function (x) { return label(state, x); }).join("、") + "。" : "")
      + "\n还没露面的牌（扣掉弃牌、桌边亮着的" + (idx >= 0 ? "和你手里的" : "") + "）：" + [0, 1].map(function (sd) { return fac(state, sd) + " " + ROLES.filter(function (r) { return r.side === sd; }).map(function (r) { return r.v + " 号 " + c[r.c]; }).join("、"); }).join("；");
  }
  // 给第 idx 座的提示词：只有这一座自己的手牌、看到过的，和桌上公开的
  function turnPrompt(o) {
    const st = o.state, idx = o.idx, me = st.players[idx], opts = legalPlays(st, idx);
    const kn = known(st, me.key), seen = (st.seen[me.key] || []).slice(-6);
    const optLine = opts.map(function (x) {
      return "[" + x.c + "] " + label(st, x.c) + (x.needTarget ? "——能指：" + x.targets.map(function (k) { return k === me.key ? "自己" : byKey(st, k).name; }).join("、") : TARGETED.indexOf(ROLE[x.c].power) >= 0 ? "——现在谁都指不到，打了白打" : "");
    }).join("\n");
    return "你在桌上玩「情书」：每人手里只有一张人物牌，轮到你时摸一张、再打出一张，牌的效果立刻生效。这一轮最后还留在桌上的人、或者牌摸完时照这一局的赢法（下面写着）胜出的人拿一封信，先攒够 " + st.goal + " 封的赢。"
      + (o.who || "")
      + "\n\n【这副牌：两派，每派 1 到 8 号，方括号里是牌的编号】\n" + rulesText(st)
      + "\n\n【桌上大家都看得见的】\n" + publicView(st, idx)
      + "\n\n【只有你知道的】\n你手里现在两张：" + me.hand.map(function (x) { return label(st, x); }).join("、") + "。打出一张，留下另一张。"
      + (Object.keys(kn).length ? "\n你确定知道的：" + Object.keys(kn).map(function (k) { const p = byKey(st, k); return p && !p.out ? p.name + " 手里是 " + label(st, kn[k]) : ""; }).filter(Boolean).join("；") : "")
      + (seen.length ? "\n这一轮你看到过的：" + seen.join(" ") : "")
      + "\n\n【最近桌上的事】\n" + st.log.slice(-10).map(function (x) { return x.text; }).join("\n")
      + "\n\n【这一手你能打的】\n" + optLine
      + (st.easy ? "\n这局你让着 " + (o.uName || "她") + "：能不指她就不指她，猜她的牌时别往最可能的猜。" : "\n照你的真实水平打：算不算牌、敢不敢冒险、会不会诈，跟着你这个人来。")
      + "\n\nsay 是你打这张牌时嘴上说的（可空）：可以诈、逗、嘴硬、装可怜，照你平时跟桌上这几个人说话的样子；别人看不到你的牌，你也别把自己手里留着的那张直接说出来，除非你就是想骗人。" + (o.sayFree || "")
      + "\n\n只输出 JSON：{\"card\":打出那张的编号（方括号里的数）,\"target\":\"指谁（名字；指自己写自己；不用指就空着）\",\"guess\":只有打编号 1 时填你猜的号 2 到 8,\"call\":\"只有打编号 15 时填 大 或 小\",\"pick\":\"只有打编号 12 或 14 时填 大 或 小：12 是把两张里大的还是小的放最上面，14 是两张里留大的还是小的\",\"say\":[\"可空\"]}";
  }
  function recap(state, uName) {
    const nm = function (k) { const p = byKey(state, k); return p ? (p.isUser ? uName || "她" : p.name) : ""; };
    return "一起玩了一局「情书」（" + (state.theme === "world" ? "照角色的世界换了牌名" : (THEMES[state.theme] || THEMES.palace).zh) + "，先攒 " + state.goal + " 封信）：打了 " + state.round + " 轮，"
      + state.players.map(function (p) { return nm(p.key) + " " + p.tokens + " 封"; }).join("、") + "，" + (state.matchWinners.length ? state.matchWinners.map(nm).join("、") + " 赢了。" : "没打完。");
  }
  const api = { TARGETED, AGENDAS, agendaOf, sideOf, themeFactions, ROLES, ROLE, CODES, THEMES, THEME_KEYS, valOf, themeRoster, themePrompt, parseRoster, goalFor, fullDeck, cardName, label, newMatch, newRound, nextRound, alive, legalPlays, targetsFor, mustYield, play, resolve, pickFor, unseen, unseenByVal, known, botMove, parseMove, publicView, turnPrompt, rulesText, recap };
  if (typeof window !== "undefined") window.LoveLetterCore = api;
  if (typeof module !== "undefined") module.exports = api;
})();
