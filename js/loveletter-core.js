// ============================================================
// 情书 · 纯逻辑：一副十六张的人物牌，每人手里只捏一张，轮到谁摸一张、打一张。
//   猜中别人的牌把人请出局、偷看、比大小、护身、逼人换牌、交换手牌、弃了就输——最后剩下的、或牌摸完时手里最大的拿一枚信物，先攒够的赢。
//   规则和每张牌的效果全在这里结算；模型只替 AI 那一座挑打哪张、指谁、猜什么，再顺口说一句。
//   ⚠️暗牌不出这个文件的口子：给某一座的提示词（turnPrompt）只摆【这一座自己的手牌】【桌上弃出来的】【这一座自己偷看到的】。
//   记录（log）只写大家都看得见的事；偷看、比牌看到的那一下进 seen（各座各一份）。
//   没有 React、没有 DOM，测试直接 require。
// ============================================================
(function () {
  "use strict";
  // 八种牌：数值、张数、效果（效果只认 power，名字可以按主题换）
  const ROLES = [
    { v: 1, n: 5, power: "guess", rule: "指一个人，猜 TA 手里是几号牌（不能猜 1）；猜中，TA 出局。" },
    { v: 2, n: 2, power: "peek", rule: "偷看一个人的手牌，只有你看得到。" },
    { v: 3, n: 2, power: "duel", rule: "跟一个人私下比手牌，小的出局；一样大就都没事。" },
    { v: 4, n: 2, power: "guard", rule: "到你下一回合之前，谁的牌都指不到你。" },
    { v: 5, n: 2, power: "redraw", rule: "指一个人（也可以是你自己）把手牌弃掉、重摸一张；弃掉的是 8 号就出局。" },
    { v: 6, n: 1, power: "swap", rule: "跟一个人交换手牌。" },
    { v: 7, n: 1, power: "yield", rule: "没有效果；但手里同时有 5 号或 6 号时，必须先打这一张。" },
    { v: 8, n: 1, power: "crown", rule: "不管是自己打出去还是被逼着弃掉，这张一离手你就出局。" }
  ];
  const ROLE = {}; ROLES.forEach(function (r) { ROLE[r.v] = r; });
  const TARGETED = ["guess", "peek", "duel", "redraw", "swap"];
  // 主题只换名字和一句来历；数值和效果不动
  const THEMES = {
    palace: { zh: "古代宫廷", short: "宫廷", factions: ["外朝", "内廷"], side: [0, 0, 0, 1, 1, 1, 1, 1], cards: [
      ["巡夜", "提着灯笼满宫转，谁半夜不睡他都要问一句。"], ["史官", "什么都往册子上记，你的秘密他也翻得到。"], ["将军", "不爱说话，有事拉出去比划比划。"], ["太医", "称病闭门的好理由，谁也不敢硬闯。"],
      ["太子", "一道口谕就能让人把手里的东西交出来。"], ["皇帝", "看上你的就拿走，顺手把他的塞给你。"], ["贵妃", "离皇帝和太子太近的时候，得先自己退一步。"], ["太后", "她是所有人想递信的那位；可她一露面，你就藏不住了。"]] },
    office: { zh: "现代公司", short: "公司", factions: ["基层", "高层"], side: [0, 0, 0, 0, 1, 1, 0, 1], cards: [
      ["前台", "谁来找谁、揣着什么事，她总能问出来。"], ["HR", "档案都在她电脑里，翻一眼的事。"], ["销售总监", "业绩摆桌上比一比，输的那个自己走人。"], ["年假", "请了假的人，邮件群里艾特不到。"],
      ["副总", "一句「这个你重新弄」，手头的活全得推倒重来。"], ["老板", "调岗只要一句话，你的位子跟他的换一换。"], ["老板秘书", "跟副总、老板凑在一起时，她得先把自己摘出去。"], ["董事长", "大家想见的就是她；可她一露面，你就没法再装了。"]] },
    school: { zh: "校园", short: "校园", factions: ["学生", "老师"], side: [0, 0, 0, 1, 1, 1, 1, 0], cards: [
      ["值日生", "擦黑板顺便盯着你，猜你书包里藏了啥。"], ["纪律委员", "翻抽屉是他的本职工作。"], ["体育委员", "有事操场上跑一圈，跑输的认栽。"], ["医务室", "躺进去了，谁也叫不出来。"],
      ["教导主任", "一句「交上来」，你手里的东西就得换。"], ["校长", "调个座位，你跟他换着坐。"], ["班主任", "教导主任和校长都在的时候，她得先避一避。"], ["转学生", "全班都想递纸条的那个人；被发现递给她，你就出局了。"]] }
  };
  const THEME_KEYS = ["palace", "office", "school", "world"];
  function themeRoster(key) { const th = THEMES[key] || THEMES.palace; return th.cards.map(function (c, i) { return { name: c[0], flavor: c[1], side: th.side[i] }; }); }
  function themeFactions(key) { return ((THEMES[key] || THEMES.palace).factions).slice(); }
  // 两派（她 2026-12-05：星战那版有两个阵营，每局抽一张赢法照着打）：每张牌归一派；一局开头抽一张「赢法」，牌摸完时照它定谁拿信
  //   只剩一个人还在桌上的那种照旧是他赢；赢法只管牌摸完那一下
  const AGENDAS = [
    { key: "top", zh: "大者为尊", rule: "牌摸完时，手里那张数字最大的拿信。" },
    { key: "side0", zh: "{0}得势", rule: "牌摸完时，自己打出过的牌里「{0}」最多的拿信；一样多看手里谁大。" },
    { key: "side1", zh: "{1}得势", rule: "牌摸完时，自己打出过的牌里「{1}」最多的拿信；一样多看手里谁大。" },
    { key: "low", zh: "藏拙", rule: "牌摸完时，手里那张数字最小的拿信。" }
  ];
  function fac(state, i) { return ((state && state.factions) || themeFactions("palace"))[i] || ""; }
  function agendaOf(state) { const a = AGENDAS.find(function (x) { return x.key === (state && state.agenda); }) || AGENDAS[0];
    const f = function (s) { return s.replace(/\{0\}/g, fac(state, 0)).replace(/\{1\}/g, fac(state, 1)); };
    return { key: a.key, zh: f(a.zh), rule: f(a.rule) }; }
  function sideOf(state, v) { const r = (state && state.roster) || themeRoster("palace"); return r[v - 1] && r[v - 1].side != null ? r[v - 1].side : (themeRoster("palace")[v - 1] || {}).side; }
  // 照 TA 的世界换名：一次调用，八个名字 + 各一句来历；数值和效果写死在提示里，模型只起名字
  function themePrompt(o) {
    return "这是一局「情书」桌游，要用下面这些人的世界给八种牌重新起名字。牌的数值和效果是固定的，你只给每一种起一个这个世界里的人物（或身份）名字，再写一句来历。"
      + "\n\n【坐在桌边的人和他们的世界】\n" + (o.world || "（没有设定，照常识里的宫廷来）")
      + "\n\n【八种牌（数值越大越要紧）】\n" + ROLES.map(function (r) { return r.v + " 号（" + r.n + " 张）：" + r.rule; }).join("\n")
      + "\n\n起名的判据：名字是这个世界里真有、或者说得通的人物或身份，和这张牌的效果对得上（比如能偷看的，在那个世界里就该是能翻到别人底细的人）；八个名字互不重复，每个不超过六个字。来历一句话，不超过二十五个字，说这个人为什么有这个本事。"
      + "\n这八种人分成两派（1、2、3 号是一派，4 到 8 号是另一派），给两派各起一个这个世界里的叫法，每个不超过四个字。"
      + "\n只输出 JSON：{\"factions\":[\"1 到 3 号那派\",\"4 到 8 号那派\"],\"cards\":[{\"v\":1,\"name\":\"名字\",\"flavor\":\"一句来历\"}, …八项，v 从 1 到 8]}";
  }
  function parseRoster(j, fallbackKey) {
    const base = themeRoster(fallbackKey || "palace"), list = j && Array.isArray(j.cards) ? j.cards : [];
    let got = 0;
    const out = base.map(function (b, i) {
      const c = list.find(function (x) { return x && Number(x.v) === i + 1; }) || list[i];
      const name = c ? String(c.name || "").replace(/[\r\n]/g, " ").trim().slice(0, 8) : "";
      if (!name) return b;
      got++;
      return { name: name, flavor: String(c.flavor || "").replace(/[\r\n]/g, " ").trim().slice(0, 40) || b.flavor, side: i < 3 ? 0 : 1 };
    }).map(function (x, i) { return Object.assign({}, x, { side: i < 3 ? 0 : 1 }); });
    const fs = j && Array.isArray(j.factions) ? j.factions.map(function (x) { return String(x || "").trim().slice(0, 4); }) : [];
    out.factions = fs[0] && fs[1] && fs[0] !== fs[1] ? fs : ["这边", "那边"];
    const names = out.map(function (x) { return x.name; });
    if (got < 6 || new Set(names).size < 8) return null;
    return out;
  }
  function goalFor(n, mode) { if (mode === "quick") return 3; return n <= 2 ? 6 : n === 3 ? 5 : 4; }
  function shuffle(a, rnd) { const r = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function fullDeck() { const d = []; ROLES.forEach(function (r) { for (let i = 0; i < r.n; i++) d.push(r.v); }); return d; }
  function cardName(state, v) { const r = (state && state.roster) || themeRoster("palace"); return (r[v - 1] && r[v - 1].name) || String(v); }
  function label(state, v) { return v + " 号「" + cardName(state, v) + "」"; }

  function newMatch(players, o) {
    o = o || {};
    const state = {
      id: "loveletter_" + Date.now().toString(36), status: "playing", theme: o.theme || "palace", roster: o.roster || themeRoster(o.theme === "world" ? "palace" : o.theme),
      factions: (o.roster && o.roster.factions) || o.factions || themeFactions(o.theme === "world" ? "palace" : o.theme),
      agenda: o.agenda || AGENDAS[Math.floor((o.rnd || Math.random)() * AGENDAS.length)].key,
      goal: o.goal || goalFor(players.length, o.goalMode), easy: !!o.easy, round: 0, starter: 0,
      players: players.map(function (p) { return Object.assign({}, p, { hand: [], discards: [], out: false, shield: false, tokens: 0 }); }),
      deck: [], burned: null, faceUp: [], turn: 0, log: [], seen: {}, last: null, roundWinners: [], matchWinners: []
    };
    return newRound(state, o.rnd);
  }
  function newRound(state, rnd) {
    state.round += 1; state.status = "playing"; state.last = null; state.roundWinners = []; state.seen = {}; state.reveal = null;
    state.players.forEach(function (p) { p.hand = []; p.discards = []; p.out = false; p.shield = false; });
    const deck = shuffle(fullDeck(), rnd);
    state.burned = deck.pop();
    state.faceUp = state.players.length === 2 ? [deck.pop(), deck.pop(), deck.pop()] : [];
    state.players.forEach(function (p) { p.hand.push(deck.pop()); });
    state.deck = deck;
    state.turn = state.starter % state.players.length;
    state.log.push({ kind: "sys", text: "第 " + state.round + " 轮：每人一张牌，一张扣在一边谁也不看" + (state.faceUp.length ? "，另有三张亮在桌边：" + state.faceUp.map(function (v) { return label(state, v); }).join("、") : "") + "。" });
    return startTurn(state);
  }
  function alive(state) { return state.players.filter(function (p) { return !p.out; }); }
  function startTurn(state) {
    const p = state.players[state.turn];
    p.shield = false;   // 护身只管到自己下一回合
    p.hand.push(state.deck.pop());
    return state;
  }
  // 能指谁：活着、没被护住的别人；5 号还能指自己
  function targetsFor(state, idx, v) {
    const me = state.players[idx];
    const out = state.players.filter(function (p, i) { return i !== idx && !p.out && !p.shield; }).map(function (p) { return p.key; });
    if (v === 5) out.push(me.key);
    return out;
  }
  function mustYield(hand) { return hand.indexOf(7) >= 0 && (hand.indexOf(5) >= 0 || hand.indexOf(6) >= 0); }
  // 这一手能打哪几张：{ v, targets, needTarget, needGuess }
  function legalPlays(state, idx) {
    const p = state.players[idx]; if (!p || p.out || state.status !== "playing" || idx !== state.turn) return [];
    const vs = mustYield(p.hand) ? [7] : p.hand.filter(function (v, i, a) { return a.indexOf(v) === i; });
    return vs.map(function (v) {
      const power = ROLE[v].power, tg = TARGETED.indexOf(power) >= 0 ? targetsFor(state, idx, v) : [];
      return { v: v, targets: tg, needTarget: tg.length > 0, needGuess: power === "guess" && tg.length > 0 };
    });
  }
  function byKey(state, k) { return state.players.find(function (p) { return p.key === k; }); }
  function idxOf(state, k) { return state.players.findIndex(function (p) { return p.key === k; }); }
  function note(state, who, text) { (state.seen[who] = state.seen[who] || []).push(text); }
  function know(state, who, of, v) { const s = state.seen; s._k = s._k || {}; (s._k[who] = s._k[who] || {})[of] = v; }
  function forget(state, of) { const k = (state.seen._k || {}); Object.keys(k).forEach(function (w) { delete k[w][of]; }); }
  function known(state, who) { return ((state.seen._k || {})[who]) || {}; }
  function knock(state, p, why) {
    p.out = true; p.shield = false;
    p.hand.forEach(function (v) { p.discards.push(v); }); const had = p.hand.slice(); p.hand = [];
    forget(state, p.key);
    state.log.push({ kind: "out", player: p.key, text: p.name + " 出局" + (why ? "（" + why + "）" : "") + (had.length ? "，亮出手里的 " + had.map(function (v) { return label(state, v); }).join("、") : "") + "。" });
  }
  // 打一张：move = { v, target, guess }。不合法就抛错，state 不动
  function play(state, move, say) {
    const idx = state.turn, me = state.players[idx];
    const opts = legalPlays(state, idx), v = Number(move && move.v), o = opts.find(function (x) { return x.v === v; });
    if (!o) throw new Error(mustYield(me.hand) && v !== 7 ? "手里同时有 7 号和 5／6 号，得先打 7 号" : "现在打不了这张");
    let tg = null;
    if (o.needTarget) { tg = byKey(state, move.target); if (!tg || o.targets.indexOf(tg.key) < 0) throw new Error("这张要先挑一个能指的人"); }
    const g = Number(move.guess);
    if (o.needGuess && !(g >= 2 && g <= 8)) throw new Error("猜一个 2 到 8 的数");
    me.hand.splice(me.hand.indexOf(v), 1); me.discards.push(v);
    // 别人记着「他手里是 v」，他刚好把 v 打出去了：那条不作数了
    Object.keys(state.seen._k || {}).forEach(function (w) { if (state.seen._k[w][me.key] === v) delete state.seen._k[w][me.key]; });
    const power = ROLE[v].power, sayTxt = String(say || "").trim().slice(0, 160);
    let txt = me.name + " 打出 " + label(state, v);
    state.last = { by: me.key, v: v, target: tg ? tg.key : null, guess: o.needGuess ? g : null, hit: null };
    if (!o.needTarget && TARGETED.indexOf(ROLE[v].power) >= 0) txt += "，没人能指，白打";
    if (power === "guess" && tg) {
      txt += "，猜 " + tg.name + " 手里是 " + label(state, g);
      const hit = tg.hand[0] === g; state.last.hit = hit;
      state.log.push({ kind: "move", player: me.key, text: txt + (hit ? "——猜中了！" : "——没猜中。") + (sayTxt ? "　“" + sayTxt + "”" : "") });
      if (hit) knock(state, tg, "被 " + me.name + " 猜中");
    } else if (power === "peek" && tg) {
      state.log.push({ kind: "move", player: me.key, text: txt + "，偷看了 " + tg.name + " 的手牌。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
      note(state, me.key, "你偷看到 " + tg.name + " 手里是 " + label(state, tg.hand[0]) + "。"); know(state, me.key, tg.key, tg.hand[0]);
    } else if (power === "duel" && tg) {
      const a = me.hand[0], b = tg.hand[0];
      state.log.push({ kind: "move", player: me.key, text: txt + "，跟 " + tg.name + " 私下比牌。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
      note(state, me.key, "你跟 " + tg.name + " 比牌：你是 " + label(state, a) + "，TA 是 " + label(state, b) + "。");
      note(state, tg.key, me.name + " 跟你比牌：TA 是 " + label(state, a) + "，你是 " + label(state, b) + "。");
      state.last.duel = [a, b];
      if (a > b) knock(state, tg, "比牌比输了"); else if (b > a) knock(state, me, "比牌比输了");
      else { state.log.push({ kind: "sys", text: "两个人一样大，都没事。" }); know(state, me.key, tg.key, b); know(state, tg.key, me.key, a); }
    } else if (power === "guard") {
      me.shield = true;
      state.log.push({ kind: "move", player: me.key, text: txt + "，到下一回合之前谁也指不到 TA。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
    } else if (power === "redraw" && tg) {
      const d = tg.hand.pop(); tg.discards.push(d); forget(state, tg.key);
      state.log.push({ kind: "move", player: me.key, text: txt + "，让 " + (tg.key === me.key ? "自己" : tg.name) + " 弃掉手牌：弃出 " + label(state, d) + "。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
      if (d === 8) knock(state, tg, "弃掉了 8 号");
      else if (state.deck.length) tg.hand.push(state.deck.pop());
      else { tg.hand.push(state.burned); state.burned = null; }   // 牌堆空了：摸开局扣在一边的那张
    } else if (power === "swap" && tg) {
      const a = me.hand[0], b = tg.hand[0]; me.hand = [b]; tg.hand = [a]; forget(state, me.key); forget(state, tg.key);
      know(state, me.key, tg.key, a); know(state, tg.key, me.key, b);
      note(state, me.key, "你跟 " + tg.name + " 换了牌：你给出 " + label(state, a) + "，换来 " + label(state, b) + "。");
      note(state, tg.key, me.name + " 跟你换了牌：你交出 " + label(state, b) + "，换来 " + label(state, a) + "。");
      state.log.push({ kind: "move", player: me.key, text: txt + "，跟 " + tg.name + " 换了手牌。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
    } else if (power === "crown") {
      state.log.push({ kind: "move", player: me.key, text: txt + "。" + (sayTxt ? "　“" + sayTxt + "”" : "") });
      knock(state, me, "8 号离手");
    } else {
      state.log.push({ kind: "move", player: me.key, text: txt + (o.needTarget ? "" : "。") + (sayTxt ? "　“" + sayTxt + "”" : "") });
    }
    return endTurn(state);
  }
  function discardSum(p) { return p.discards.reduce(function (s, v) { return s + v; }, 0); }
  function endTurn(state) {
    const left = alive(state);
    if (left.length <= 1) return settle(state, left, "只剩 " + (left[0] ? left[0].name : "没人") + " 还在桌上");
    if (!state.deck.length) {
      // 牌摸完了：亮牌比大小；一样大比弃牌堆的点数和；还一样就一起拿
      const ag = agendaOf(state), pickBy = function (list, score) { const m = Math.max.apply(null, list.map(score)); return list.filter(function (p) { return score(p) === m; }); };
      let w = left;
      if (ag.key === "side0" || ag.key === "side1") { const sd = ag.key === "side0" ? 0 : 1; w = pickBy(w, function (p) { return p.discards.filter(function (v) { return sideOf(state, v) === sd; }).length; }); }
      w = pickBy(w, function (p) { return ag.key === "low" ? -p.hand[0] : p.hand[0]; });
      if (w.length > 1) w = pickBy(w, discardSum);
      return settle(state, w, "牌摸完了，照「" + ag.zh + "」算，亮牌：" + left.map(function (p) { return p.name + " " + label(state, p.hand[0]) + (ag.key === "side0" || ag.key === "side1" ? "（打出过 " + p.discards.filter(function (v) { return sideOf(state, v) === (ag.key === "side0" ? 0 : 1); }).length + " 张" + fac(state, ag.key === "side0" ? 0 : 1) + "）" : ""); }).join("，"));
    }
    let i = state.turn;
    for (let k = 0; k < state.players.length; k++) { i = (i + 1) % state.players.length; if (!state.players[i].out) break; }
    state.turn = i;
    return startTurn(state);
  }
  function settle(state, winners, why) {
    state.roundWinners = winners.map(function (p) { return p.key; });
    winners.forEach(function (p) { p.tokens += 1; });
    state.reveal = state.players.map(function (p) { return { key: p.key, hand: p.hand.slice() }; });
    state.log.push({ kind: "sys", text: why + "。这一轮 " + winners.map(function (p) { return p.name; }).join("、") + " 拿到一封信。" });
    const done = state.players.filter(function (p) { return p.tokens >= state.goal; });
    if (done.length) { state.status = "matchEnd"; state.matchWinners = done.map(function (p) { return p.key; }); state.log.push({ kind: "sys", text: done.map(function (p) { return p.name; }).join("、") + " 先攒够 " + state.goal + " 封，赢下这一局。" }); }
    else { state.status = "roundEnd"; state.starter = idxOf(state, winners[0] ? winners[0].key : state.players[0].key); }
    return state;
  }
  function nextRound(state, rnd) { if (state.status !== "roundEnd") throw new Error("这一轮还没完"); return newRound(state, rnd); }

  // 桌上还没露面的牌（这一座的视角）：一副牌 − 所有弃牌 − 亮在桌边的 − 自己手里的
  function unseen(state, idx) {
    const c = {}; ROLES.forEach(function (r) { c[r.v] = r.n; });
    state.players.forEach(function (p) { p.discards.forEach(function (v) { c[v]--; }); });
    state.faceUp.forEach(function (v) { c[v]--; });
    if (idx != null && state.players[idx]) state.players[idx].hand.forEach(function (v) { c[v]--; });
    return c;
  }
  // 手机替一座挑（NPC、模型没答上、答得不合法）：不打 8；知道谁的牌就用 1 号猜；比牌只在手里够大时比
  function botMove(state, idx, rnd) {
    const r = rnd || Math.random, me = state.players[idx], opts = legalPlays(state, idx);
    if (!opts.length) return null;
    const kn = known(state, me.key), avoid = function (k) { return state.easy && (byKey(state, k) || {}).isUser; };
    const pickT = function (o) { const ts = o.targets.filter(function (k) { return k !== me.key; }); const nice = ts.filter(function (k) { return !avoid(k); }); const pool = nice.length ? nice : ts; return pool.length ? pool[Math.floor(r() * pool.length)] : (o.targets[0] || null); };
    const other = function (v) { const h2 = me.hand.slice(); h2.splice(h2.indexOf(v), 1); return h2[0]; };
    const g1 = opts.find(function (o) { return o.v === 1; });
    if (g1 && g1.needTarget) { const hit = g1.targets.find(function (k) { return kn[k] && kn[k] !== 1 && !avoid(k); }); if (hit) return { v: 1, target: hit, guess: kn[hit] }; }
    let cand = opts.filter(function (o) { return o.v !== 8; });
    if (!cand.length) cand = opts;
    const d3 = cand.find(function (o) { return o.v === 3 && o.needTarget; });
    if (d3 && other(3) >= 6) return { v: 3, target: pickT(d3) };
    cand.sort(function (a, b) { return a.v - b.v; });
    const o = cand[0];
    const mv = { v: o.v, target: o.needTarget ? pickT(o) : null };
    if (o.v === 5 && o.needTarget && mv.target === null) mv.target = me.key;
    if (o.needGuess) {
      const tk = kn[mv.target];
      if (tk && tk !== 1) mv.guess = tk;
      else { const c = unseen(state, idx); let best = 2; for (let v = 2; v <= 8; v++) if (c[v] > c[best]) best = v; mv.guess = best; }
    }
    return mv;
  }
  // 模型回的那一手 → 合法的一手；对不上就 null（交给 botMove）
  function parseMove(state, idx, j) {
    if (!j || typeof j !== "object") return null;
    const opts = legalPlays(state, idx), v = Number(j.card != null ? j.card : j.v), o = opts.find(function (x) { return x.v === v; });
    if (!o) return null;
    const mv = { v: v, target: null };
    if (o.needTarget) {
      const want = String(j.target == null ? "" : j.target).trim();
      const me = state.players[idx];
      const hit = o.targets.find(function (k) { const p = byKey(state, k); return p && (p.name === want || p.key === want || (k === me.key && /^(自己|我|me|self)$/i.test(want))); });
      if (!hit) return null;
      mv.target = hit;
    }
    if (o.needGuess) { const g = Number(j.guess); if (!(g >= 2 && g <= 8)) return null; mv.guess = g; }
    return mv;
  }
  function rulesText(state) {
    const ag = agendaOf(state);
    return ROLES.map(function (r) { return r.v + " 号「" + cardName(state, r.v) + "」·" + fac(state, sideOf(state, r.v)) + " ×" + r.n + "：" + r.rule; }).join("\n")
      + "\n这一局的赢法「" + ag.zh + "」：" + ag.rule + "只剩一个人还在桌上时，照旧是他拿信。";
  }
  function publicView(state, idx) {
    const c = unseen(state, idx);
    return state.players.map(function (p, i) {
      return "· " + (i === idx ? "你（" + p.name + "）" : p.name) + "：" + (p.out ? "这一轮已出局" : (p.shield ? "被护着，指不到" : "在桌上")) + "；打出／弃掉过：" + (p.discards.length ? p.discards.map(function (v) { return label(state, v); }).join("、") : "还没有") + "；信 " + p.tokens + " 封";
    }).join("\n")
      + "\n牌堆还剩 " + state.deck.length + " 张；另有一张一开局就扣在一边，谁也没看过。" + (state.faceUp.length ? "亮在桌边的：" + state.faceUp.map(function (v) { return label(state, v); }).join("、") + "。" : "")
      + "\n还没露面的牌（扣掉弃牌、桌边亮着的和你手里的）：" + ROLES.map(function (r) { return r.v + " 号 " + c[r.v] + " 张"; }).join("，");
  }
  // 给第 idx 座的提示词：只有这一座自己的手牌、看到过的，和桌上公开的
  function turnPrompt(o) {
    const st = o.state, idx = o.idx, me = st.players[idx], opts = legalPlays(st, idx);
    const kn = known(st, me.key), seen = (st.seen[me.key] || []).slice(-6);
    const optLine = opts.map(function (x) {
      return label(st, x.v) + (x.needTarget ? "——能指：" + x.targets.map(function (k) { return k === me.key ? "自己" : byKey(st, k).name; }).join("、") : ROLE[x.v].power === "guess" || ROLE[x.v].power === "peek" || ROLE[x.v].power === "duel" || ROLE[x.v].power === "swap" ? "——现在谁都指不到，打了白打" : "");
    }).join("\n");
    return "你在桌上玩「情书」：每人手里只有一张人物牌，轮到你时摸一张、再打出一张，牌的效果立刻生效。这一轮最后还留在桌上的人、或者牌摸完时照这一局的赢法（下面写着）胜出的人拿一封信，先攒够 " + st.goal + " 封的赢。"
      + (o.who || "")
      + "\n\n【八种牌】\n" + rulesText(st)
      + "\n\n【桌上大家都看得见的】\n" + publicView(st, idx)
      + "\n\n【只有你知道的】\n你手里现在两张：" + me.hand.map(function (v) { return label(st, v); }).join("、") + "。打出一张，留下另一张。"
      + (Object.keys(kn).length ? "\n你确定知道的：" + Object.keys(kn).map(function (k) { const p = byKey(st, k); return p && !p.out ? p.name + " 手里是 " + label(st, kn[k]) : ""; }).filter(Boolean).join("；") : "")
      + (seen.length ? "\n这一轮你看到过的：" + seen.join(" ") : "")
      + "\n\n【最近桌上的事】\n" + st.log.slice(-10).map(function (x) { return x.text; }).join("\n")
      + "\n\n【这一手你能打的】\n" + optLine
      + (st.easy ? "\n这局你让着 " + (o.uName || "她") + "：能不指她就不指她，猜她的牌时别往最可能的猜。" : "\n照你的真实水平打：算不算牌、敢不敢冒险、会不会诈，跟着你这个人来。")
      + "\n\nsay 是你打这张牌时嘴上说的（可空）：可以诈、逗、嘴硬、装可怜，照你平时跟桌上这几个人说话的样子；别人看不到你的牌，你也别把自己手里留着的那张直接说出来，除非你就是想骗人。" + (o.sayFree || "")
      + "\n\n只输出 JSON：{\"card\":打出那张的数字,\"target\":\"指谁（名字；指自己写自己；不用指就空着）\",\"guess\":只有打 1 号时填你猜的 2 到 8,\"say\":[\"可空\"]}";
  }
  function recap(state, uName) {
    const nm = function (k) { const p = byKey(state, k); return p ? (p.isUser ? uName || "她" : p.name) : ""; };
    return "一起玩了一局「情书」（" + (state.theme === "world" ? "照角色的世界换了牌名" : (THEMES[state.theme] || THEMES.palace).zh) + "，先攒 " + state.goal + " 封信）：打了 " + state.round + " 轮，"
      + state.players.map(function (p) { return nm(p.key) + " " + p.tokens + " 封"; }).join("、") + "，" + (state.matchWinners.length ? state.matchWinners.map(nm).join("、") + " 赢了。" : "没打完。");
  }
  const api = { AGENDAS, agendaOf, sideOf, themeFactions, ROLES, ROLE, THEMES, THEME_KEYS, themeRoster, themePrompt, parseRoster, goalFor, fullDeck, cardName, label, newMatch, newRound, nextRound, alive, legalPlays, targetsFor, mustYield, play, unseen, known, botMove, parseMove, publicView, turnPrompt, rulesText, recap };
  if (typeof window !== "undefined") window.LoveLetterCore = api;
  if (typeof module !== "undefined") module.exports = api;
})();
