// ============================================================
// 擂台（debate）—— 一个搭起来的台子，不是聊天框
// ⚠️v59.90 从「辩论」改名为「擂台」：这里一半的局是【随便吵】（谁先把对方逗笑、
//   谁把话题带跑偏），那压根不是辩论；而且「辩论」是个通用类目词，换个 app 照样成立。
//   叫「擂台」才是这个东西本身：上台、台下起哄、最后判个胜负。存档键仍是 x_debate_saves，不动她的旧存档。
// · 自定义题目 + 选 1~3 个角色（1 人=和你 1v1，2~3 人=一台子人一起吵）
// · 讲道理（维持人设认真论辩）⇄ 随便吵（允许按人设跑题发散）
// · 立场按人设自动站队；我 1v1 可选边/随机先手，多人一定最后发言
// · 一轮 = 我先开口 + 所有角色依次接话 + 一张未决争点卡
// · 台下只有【她自己的、没上台的角色】在场边看着（至多两位出一声），不捏造路人、不刷弹幕
// · 每轮末尾摘一句「还没吵拢的」带进下一轮；不替她想下一句该问什么
// · 随时自动存档，从落地页重回；结束后系统判定胜负+判词，角色各自发表感言
// · 记忆不互通：可注入最近聊天当语气参考，但结束后什么都不写回记忆库
// 存 localStorage x_debate_saves（随云同步）；模型走全局 callAI + ANTI_CLICHE。
// ============================================================
(function () {
  const SIDE_COLORS = ["#c25a4a", "#3f6d8c", "#5a7a52", "#8a6d3b"];
  const ME_COLOR = "#6d5a78";
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const AC = () => (typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "");
  // 禁烟这一层（她 2026-09-05：「你看看还有哪儿没禁烟的」）。
  // ⚠️它是【世界事实】，不是文风：这个 app 里没人抽烟，那在哪一处都得成立。
  //   原来它只挂在 buildBundle / groupBans 上，于是【凡是自己拼 sys 的地方一律没有】。
  //   不许塞进 ANTI_CLICHE 搭便车（v55.90 那条：能独立成立的规则就让它独立成立，
  //   挂在别人身上，别人不发的那一轮它就跟着消失）。
  const CB = () => (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt ? ContentBoundaries.prompt + "\n\n" : "");

  // ── 各人只能用自己那个世界里有的东西讲道理（v63.61）────────────────────────
  // 她 2026-09-05：「你看这是一个王爷一个大小姐，是不是怪怪的」——
  // 截图里古代王爷和现代大小姐一起开口就是「基因突变」「受精卵」「遗传物质」「神经网络」。
  // 病根：擂台从头到尾没有一句话说过【这个人知不知道这个词】。
  // 人设是给了的，可人设说的是「TA是谁」，没说「TA不可能懂什么」——模型手上有一整套
  // 现代科普话术，没人拦它就全用上了，还会顺手把古人也一起现代化。
  // ⚠️只写判据和维度，不举例：举了例子，每一场的古人都会照着那句抄
  //   （施工规则/prompt-no-content-samples.md）。
  // ⚠️这一层同时给【分立场】和【每一轮】两枪——立场那一枪写出来的句子就是各人这一场的
  //   底稿，它先现代化了，后面每一轮都跟着跑偏（一层写在两处，第二处没跟上那个老形状）。
  const WORLD_WORDS =
    "【各人只能用自己那个世界里有的东西讲道理】\n" +
    "这几位未必是同一个时代、同一个行当的人。判据一句话：**这个词、这件事，TA这辈子有没有可能听说过？**\n" +
    "· 听都没听说过的名词，一个都不许从TA嘴里出来——不是「少用」，是TA根本没有这个词。\n" +
    "· TA要说理，就用TA真见过、摸过、经手过的东西打比方：TA每天干的活、TA那个身份操心的事、TA那地方有的物件。\n" +
    "· 【不许全场一起现代化】：只要有一位是古代/异世界的人，其余人也不能默认「大家都懂现代那一套」，\n" +
    "  更不许由谁给TA补一课再往下吵。谁也不给谁当翻译。\n" +
    "· 听不懂对方在说什么，【那本身就是这场吵架的一部分】：可以嗤之以鼻、可以叫TA说人话、\n" +
    "  可以硬把话题拽回自己懂的那块地。反过来也一样，现代人不必迁就古人改说文言，TA就用TA平时的说法。\n" +
    "  **两边对不上才是这一场好看的地方，别把它抹平。**";
  // ⚠️为什么一律给足（她 2026-09-01 点名放开）：思考型模型的【思考预算是从 maxTokens 里扣的】。
  // 给紧了，它想完就没配额写正文——要么直接空返回，要么写一半停在半句。
  // 而她是按【次】计费、输出不另外收钱：省这几千 token 一分钱省不到，
  // 换来的是一次空返回、再重来一次，反而多花一次调用。仓库铁律：≥8000（施工规则/max-tokens-floor.md），能写多少就给多少。
  const TOK = { stance: 8000 };
  // ⚠️人设不许再按固定字数砍（four-surfaces-same-context.md §4）。
  //   v55.87 群里的王爷变霸总，病因就是人设只剩 200 字——只剩「一个古代王爷」这一个标签，
  //   空白由训练先验补上，那就是网文霸总。擂台是【一次同时扮几个人】，最容易犯同一个病：
  //   原来分立场砍到 400 字、上台发言砍到 500 字、赛后感言砍到 120 字。
  //   照群聊那套按在场人数分预算（每人封顶 6000、总预算 30000、地板 1500），别再拍脑袋定一个数。
  const personaFor = (persona, n) => (typeof groupPersonaBudget === "function" && typeof groupPersonaText === "function")
    ? groupPersonaText(persona, groupPersonaBudget(n))
    : String(persona || "（暂无设定）").slice(0, 6000);

  function loadSaves() { return loadJSON("x_debate_saves", []); }
  function saveSaves(list) { return saveJSON("x_debate_saves", list); }

  // 把角色最近的聊天抓一小段，仅当语气/近况参考（结束后不写回）
  // ⚠️取材的过滤条件必须和别处一致（engine.js 那句「所有角色视角的取材都用它过滤」）：
  //   撤回的那句角色本来就不该记得，被上下文开关排除的那些也是。
  //   原来这里只挡了 OOC，撤回的和排除的照样喂——一层写在十几处，这一处没跟上。
  //   ⚠️还要【先过滤再取尾 12 条】：先 slice 的话，一段撤回的能把真正有用的几句挤没。
  function recentChatSnippet(charId, uName, charName) {
    const msgs = loadJSON("x_chat:" + charId, []);
    if (!msgs.length) return "";
    return msgs
      .filter(m => m && (m.content || "").trim() && (m.role === "user" || m.role === "assistant") && !isOocMsg(m)
        && !m.recalled && (typeof contextAllowsMessage !== "function" || contextAllowsMessage(m)))
      .slice(-12)
      .map(m => (m.role === "user" ? uName : charName) + "：" + String(m.content).replace(/\s+/g, " ").slice(0, 400))
      .join("\n");
  }

  // ── 台下投票（她 2026-09-23：「这个投票可以按台下观众来投票决定他们觉得谁说得好，
  //    但是不能毫无根据」）──────────────────────────────────────────────
  // 这是擂台跟群里吵架的分界线：群里没人计分。每一轮场边每一位都投一票，
  // 理由只有她点名的那四种来路——交情 / 理念对上 / 被哪句话说动 / 没偏好随手投。
  // 立场可以改，但「度要把控好：不要无厘头脑残粉，也不要墙头草每轮换」。
  // round＝这一轮说得好（v73.314）。value「理念对上」只留着给旧存档显示——新票不再有这一项：
  //   有它，模型每轮都挑它，票就跟立场焊死（她 2026-09-23：「还是不行。。。还是全部理念对上」）。
  // me＝她在观战时自己投的那一票（她 2026-10-05：「如果我观战我也能投票，把我的结果也喂给裁判和选手」）
  const VOTE_WHY = { round: "这一轮说得好", friend: "交情", moved: "被说动", random: "随手投", value: "理念对上", me: "观战的她亲手投的" };
  // 某人这一场到目前为止的投票记录（按回合先后）：只数【已经投出去】的那些
  function voteHistory(session) {
    const out = {};
    (session.rounds || []).forEach(function (r) {
      (r.votes || []).forEach(function (v) { if (v && v.name && v.for) (out[v.name] = out[v.name] || []).push(v.for); });
    });
    return out;
  }
  // 台上每个人一共拿了几票
  function voteTally(session) {
    const out = {};
    (session.rounds || []).forEach(function (r) {
      (r.votes || []).forEach(function (v) { if (v && v.for) out[v.for] = (out[v.for] || 0) + 1; });
    });
    return out;
  }
  // 台下的票是不是打平了（至少有两个人拿到票、而且最高的不止一个）
  function tallyTied(tally) {
    const ns = Object.keys(tally || {}).map(function (k) { return tally[k]; });
    if (ns.length < 2) return false;
    const top = Math.max.apply(null, ns);
    return top > 0 && ns.filter(function (n) { return n === top; }).length > 1;
  }
  // 模型交回来的票过一道：人得是场边名单里的、投的得是台上的、理由不能是空的。
  // ⚠️v73.312 起票＝「这一轮谁说得好」，不再是「站哪边」：每轮投不同的人是正常的，不是墙头草，
  //   所以原来那条「刚换过就强制投回去」撤了（它连真被说动的人也拉回去，比分因此永远不动）。
  // strangers：台下谁也不认识的那几位（路人）——TA们投「交情」那一票就是凭空认亲，不算。
  function settleVotes(raw, voters, targets, hist, strangers) {
    const stranger = {};
    (strangers || []).forEach(function (n) { stranger[String(n)] = true; });
    const clean = function (x) { return String(x == null ? "" : x).replace(/[「」『』"'“”\s]/g, "").trim(); };
    const voterOk = {}, targetOf = {};
    voters.forEach(function (n) { voterOk[clean(n)] = String(n); });
    targets.forEach(function (n) { targetOf[clean(n)] = String(n); });
    const seen = {};
    return (Array.isArray(raw) ? raw : []).map(function (v) {
      const name = voterOk[clean(v && v.name)], to = targetOf[clean(v && v.for)];
      const why = VOTE_WHY[String((v && v.why) || "").trim()] ? String(v.why).trim() : "";
      const reason = String((v && v.reason) || "").trim();
      if (!name || !to || !why || !reason || seen[name]) return null;
      if (why === "friend" && stranger[name]) return null;
      seen[name] = true;
      const h2 = hist[name] || [];
      const last = h2[h2.length - 1];
      // 「被说动」只在【换了边】时才成立：上一轮就投的这个人，这一轮还投TA，那不是被说动，是本来就这么想
      //   （她 2026-09-23：「原本就是同一边的立场就不应该第二回合显示是被说动吧」）。
      // 「被说动」只在【换了边】时才成立；上一轮就投这个人，这一轮还投，算「这一轮说得好」
      if (why === "moved" && last && last === to) return { name: name, for: to, why: "round", reason: reason };
      // 模型照旧交「理念对上」：代码上不认这一项，一律当「这一轮说得好」记（规则降概率，代码才保证）
      if (why === "value") return { name: name, for: to, why: "round", reason: reason };
      return { name: name, for: to, why: why, reason: reason };
    }).filter(Boolean);
  }
  // 一轮的票和裁判那一句，写成实录里的两行（下一轮台上的人得知道台下怎么投的、裁判说了什么）
  function roundVerdictLines(r, judgeName) {
    const lines = [];
    const vs = (r.votes || []).filter(function (v) { return v && v.for; });
    if (vs.length) lines.push("〔台下这一轮的票〕" + vs.map(function (v) {
      return v.name + "→" + v.for + (v.why === "stay" ? "（接着投）" : "（" + (VOTE_WHY[v.why] || "") + (v.reason ? "：" + v.reason : "") + "）");
    }).join("；"));
    if (r.call && judgeName) lines.push("〔裁判 " + judgeName + "〕" + r.call);
    return lines;
  }

  // 全场实录（喂判定用），带回合与立场
  function fullTranscript(session, uName) {
    const lines = [];
    (session.rounds || []).forEach((r, ri2) => {
      lines.push("〔第" + (ri2 + 1) + "轮〕");
      (r.turns || []).forEach(tn => { if (!tn.skipped) lines.push(tn.name + "（" + (tn.stance || "—") + "）：" + tn.text); });
      if (r.focus && r.focus.issue) lines.push("〔这一轮没吵拢的〕" + r.focus.issue);
      roundVerdictLines(r, session.judge && session.judge.name).forEach(l => lines.push(l));
    });
    return lines.join("\n").slice(-24000);
  }
  // 已完成的前几轮实录（喂本轮批量生成用；当前这轮我刚发的言另作 myText 传，不含在内）
  function prevTranscript(session) {
    const rs = (session.rounds || []).slice(0, -1);
    const take = rs.slice(-3);
    const lines = [];
    take.forEach((r, k) => {
      lines.push("〔第" + (rs.length - take.length + k + 1) + "轮〕");
      (r.turns || []).forEach(tn => { if (!tn.skipped) lines.push(tn.name + "：" + tn.text); });
      if (r.focus && r.focus.issue) lines.push("〔这一轮没吵拢的〕" + r.focus.issue);
      roundVerdictLines(r, session.judge && session.judge.name).forEach(l => lines.push(l));
    });
    return lines.join("\n").slice(-12000);
  }

  // ---- 模型：从这几个人跟她最近的事里现编几道题（她 2026-10-09：抽题）----
  //   读的是跟「注入最近聊天」同一份 recentChatSnippet，只在擂台这一次调用里用，什么都不写回。
  async function drawTopics(active, chars, uName) {
    const blocks = chars.map(c => "「" + c.name + "」" + personaFor(c.persona, chars.length).slice(0, 1200) + (typeof charLangLine === "function" ? charLangLine(c) : "")
      + (recentChatSnippet(c.id, uName, c.name) ? "\n（TA跟 " + uName + " 最近的聊天）\n" + recentChatSnippet(c.id, uName, c.name) : "")).join("\n\n");
    const sys = AC() + CB() + "下面是要上擂台的几个人，和他们跟 " + uName + " 最近聊过的东西。给这一场现编 3 道吵得起来的题。\n"
      + "判据：题从【这几个人和 " + uName + " 之间真发生过、真在意的事】里长出来——最近聊天里的一件事、两人之间没说开的一个分歧、某个人的习惯或选择；"
      + "得是两边都站得住、这几个人一听就有话要说的；一句话，说人话，不要辩论赛腔。三道题从不同的事里出，别是同一件事换个说法。\n\n" + blocks
      + "\n\n【输出】只输出 JSON：{\"topics\":[\"题目\",\"题目\",\"题目\"]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "出题。" }], { maxTokens: 8000, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    return (Array.isArray(p.topics) ? p.topics : []).map(x => String(x || "").trim()).filter(Boolean).slice(0, 3);
  }

  // ---- 模型：按人设给每个角色分配立场 + 给我几个可选立场 ----
  async function assignStances(active, worldbook, topic, chars, isFree, crowdN) {
    const roster = chars.map((c, i) => "角色" + (i + 1) + "「" + c.name + "」的人设：" + personaFor(c.persona, chars.length) + (typeof charLangLine === "function" ? charLangLine(c) : "")).join("\n\n");
    const sys = AC() + CB() +
      "下面有一道辩题和几个人物。请【严格根据每个人的人设】判断 Ta 在这道题上最可能真心站的立场——性格、经历、价值观决定态度，别随便分正反。\n\n" +
      "【辩题】" + topic +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim().slice(0, 6000) : "") +
      "\n\n" + roster +
      "\n\n" + WORLD_WORDS +
      "\n⚠️写立场那一句也照这条来：用【这个人自己会说的话】写，不许用TA不可能懂的名词概括TA的态度。" +
      // 路人（她 2026-09-23：「为啥不能拉几个路人上场当观众，给他们个立场」）。
      // ⚠️v60.41 撤掉的是【直播间弹幕】那个形状：网名、刷屏、没有立场。这里要的是另一样东西——
      //   几个这个世界里真会站在台下的普通人，各自带着一个看法来，会投票、会被说动。
      (crowdN ? "\n\n【台下的路人】再给这一场捏 " + crowdN + " 个站在台下看的路人（crowd）。判据：\n"
        + "· 跟台上这几位是同一个世界、同一个时代的普通人——名字就是这个世界里的人会有的名字，不许网名、不许昵称、不许外号；\n"
        + "· who 一句话说清TA是什么人、为什么会在台下（身份、营生、跟这件事沾不沾边）；\n"
        + "· lean 是TA开场偏向哪一边：写台上某个立场的原话，或者写「中立」。几个人别全站一边——TA的身份决定TA怎么看这件事。\n"
        + "TA们谁也不认识，台上台下都是陌生人。" : "") +
      "\n\n【输出】只输出 JSON：{\"stances\":[{\"name\":\"角色名\",\"stance\":\"一句话概括Ta的立场\"}],\"myOptions\":[\"我方可选立场1\",\"我方可选立场2\"]" +
      (crowdN ? ",\"crowd\":[{\"name\":\"路人的名字\",\"who\":\"一句话身份\",\"lean\":\"开场偏向\"}]" : "") + "}。" +
      "stances 每个角色一条；myOptions 给我 2~3 个可选立场（要包含和场上主要立场对立的那一个），短。" + (crowdN ? "crowd 正好 " + crowdN + " 个。" : "") + "别加解释。";
    const raw = await callAI(active, sys, [{ role: "user", content: "分配立场。" }], { maxTokens: TOK.stance, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    const out = {};
    const list = Array.isArray(p.stances) ? p.stances : [];
    list.forEach(s => { if (s && s.name) out[String(s.name).trim()] = String(s.stance || "").trim(); });
    // ⚠️名字对不上就按顺序兜底。模型给名字加书名号、多个空格、写成「角色1」都很常见，
    //   而这里一旦对不上，【所有人】的立场都会变成「自行把握」——整场辩论就没有立场了。
    //   下面 genRound 早就有这一手（hit 找不到就取 rawTurns[i]），只有这一处漏了。
    chars.forEach(function (c, i) {
      if (out[c.name]) return;
      const byIdx = list[i];
      const txt = byIdx ? String(byIdx.stance || "").trim() : "";
      if (txt) out[c.name] = txt;
    });
    const myOpts = (Array.isArray(p.myOptions) ? p.myOptions : []).map(x => String(x).trim()).filter(Boolean);
    // 路人：名字不能跟台上的人撞（撞了投票就分不清是谁投的），没名字没身份的不要
    const taken = {};
    chars.forEach(c => { taken[c.name] = true; });
    const crowd = (Array.isArray(p.crowd) ? p.crowd : []).map(x => ({
      name: String((x && x.name) || "").trim(), who: String((x && x.who) || "").trim(), lean: String((x && x.lean) || "").trim() || "中立"
    })).filter(x => x.name && x.who && !taken[x.name] && (taken[x.name] = true)).slice(0, crowdN || 0)
      .map((x, i) => Object.assign({ id: "passer_" + i }, x));
    return { byName: out, myOptions: myOpts.length ? myOpts : ["支持", "反对"], crowd: crowd };
  }

  // ---- 擂台几处共用的三块：两种局的打法、说人话、台上一位辩手的那张卡 ----
  //   genRound 一次写全场用它们；genTurn 一位辩手单独开口也用同一份，说法只有这一处。
  function modeRules(casual) {
      return casual
        // 两种局原来只差这一句，吵出来一个样（她 2026-09-23：「看看认真吵和另一种有啥区别，差别再做大点」）。
        //   现在从【段长、每段要交什么、台下怎么起哄、裁判看什么】四处一起拉开。
        ? "\n【随便吵 · 这是一场吵架，不是辩论】\n"
          + "· 短、快、冲：每人一段 1~4 句，可以只吼一句；抢话、插嘴、打断上一个人都行。\n"
          + "· 不用讲理：跑题、抬杠、翻旧账、揭短、拿台下的人开涮、玩梗、突然委屈或耍赖，都是这一局的正经玩法——只要像这个人。\n"
          + "· 比的是谁更出彩：更会损、更好笑、更有戏、更让台下想起哄。论证站不站得住，这一局没人在乎。\n"
          + "· 别彻底离题：跑出去了，最后一句也要拐回来，扎一下对面。"
        : "\n【讲道理 · 这是一场正经辩论】\n"
          // ⚠️原来是「每段 3~6 句、都交三样：论点＋自己那个世界里的例子＋先复述对面原话再拆」——一枪写全场，
          //   于是每个人都是同一个骨架：「你刚才说'……'，我上周在……」，台上像一个人分饰几角（她 2026-10-08：「擂台大家一个声音」）。
          //   要的是每段都有真论点、都碰到对面，【怎么讲】归各人自己。
          + "· 每人一段，长短各人自己定。每段都要有一个清楚的论点，并且真的碰到对面上一轮说的东西。\n"
          + "· 怎么撑、怎么拆，各人一种路数，照这个人平时怎么吵架来：有人摆例子，有人算账，有人一句反问就戳穿，有人揪住对面一个词不放，有人干脆认下一半再翻盘。先复述对面原话只是其中一种，不是每段都要。\n"
          + "· 台上几个人的开口方式、句子长短、用词、讲不讲自己的事，必须看得出是不同的人：遮掉名字也认得出谁是谁。同一轮里不许两个人用同一个骨架（比如都先引对面一句、再讲自己上周的一件事）。\n"
          + "· 不许绕开对面的问题，也不许换个说法把自己上一轮再讲一遍；被问住了就承认那一处，再从别处扳回来。\n"
          + "· 追问要问【对面答得出来的】具体问题，不问反问句式的空话。\n"
          + "· 依然是这个人在说话：用TA的口气讲理，可以急、可以刻薄，但不许人身攻击、不许空喊口号。";
  }
  const PLAIN_TALK =
      "【说人话 · 每一轮都落回地上】台上台下每一个人（发言、场边那一声、投票理由、裁判判语），连最后那句「还没吵拢的分歧」都照这条：\n" +
      "· 这是几个认识的人在吵架，不是写论文：用TA平时说话的词。一句里堆了两个以上的抽象名词，就是飘了，换成TA自己会说的大白话。\n" +
      "· 每一段至少落到一样【看得见摸得着】的东西上——一个具体的场面、身边的某个人、一件日常里的小事、一笔算得清的账——拿它来撑道理，而不是拿概念撑概念。不一定是自己的经历，别人人都讲一件「我上周……」。\n" +
      "· 别去接对面的术语：对面说得玄，就把它拽回地面，问TA「那到底是什么意思、落到过日子上是什么样」，或者直接嫌TA说得绕。\n" +
      "· 判据：把这句话念给在场一个没读过书的人听，TA听得懂、能接上话，才算数。\n";
  function debaterCard(c, i, n, uName) {
      return "【第" + (i + 1) + "位 · " + c.name + "】\n· 立场：" + (c.stance || "自行把握") + "\n· 人设：" + personaFor(String(c.persona || "").replace(/\s+/g, " "), n) + (typeof charLangLine === "function" ? charLangLine(c) : "") +
        (c.npcOf ? "\n· TA是" + (c.npcOf === "她" ? uName : "「" + c.npcOf + "」") + "身边的人" + (c.knowsUser === false ? "，本来不认识 " + uName + "，今天是头一回跟她打交道——别装熟" : "") : "") +
        (c.injection ? "\n· （Ta 和 " + uName + " 最近的聊天，仅用来拿捏关系/近况/语气，别照搬别复述）\n" + c.injection : "");
  }

  // ---- 模型：一轮一次调用 —— 同时生成【所有角色发言(按序)】+【未决争点】 ----
  //   我(用户)本轮已先发言，这里让台上角色依次接话、彼此对线；收尾只摘出争点，不再捏造观众评论。
  //   按次计费 → 一轮一发省钱；输出免费 + 思考型模型 → maxTokens 给足，避免长发言被截断。
  //   为防「一次扮太多变笨」：每个角色单独成块列清人设/立场，强命令保持各自独立口吻、别串味别雷同。
  // 裁判这一轮只拿一个角度（见 genRound 里那段）：随机挑，跟上一轮不重样
  let _lastJudgeAngle = -1;
  function judgeAngle(o, casual, bench) {
    const A = [
      "这一轮谁占了上风，凭的是台上【哪一句】——点到那句话的意思，不许空口站队" + (casual ? "（这一局比的是谁更会损、更好笑、更有戏）" : "（这一局比的是谁的道理站住了、谁把对面问住了）") + "。",
      "揪住台上某一个人刚才那一句：TA在绕、在偷换、还是根本没接住对面的问题——直接冲TA说，不用管另一边。",
      "就是一句憋不住的反应：护短、嫌弃、笑场、看不下去，冲着台上某一个人，不做分析，也不判谁赢。",
      "说说TA自己站哪边、为什么偏心——拿TA跟台上这个人的交情或旧账说事，再挑台上一句话佐证。"
    ];
    if (bench) A.push("冲台下：这一轮台下的票TA看不看得上眼，跟台下唱反调也行，说出TA凭什么。");
    let k = Math.floor(Math.random() * A.length);
    if (k === _lastJudgeAngle) k = (k + 1) % A.length;
    _lastJudgeAngle = k;
    return A[k];
  }
  async function genRound(active, meta, uName, worldbook, o) {
    const casual = meta.mode === "free";
    const chars = o.chars; // 按发言顺序
    // 她自己当裁判（她 2026-10-09）：判语她自己写，模型不替她写；台上的人照样知道裁判是她
    const J = o.judge && !o.judge.me ? o.judge : null;
    const meJudge = !!(o.judge && o.judge.me);
    const rosterBlocks = chars.map(function (c, i) { return debaterCard(c, i, chars.length, uName); }).join("\n\n");
    // 场边（v60.41）：只有【她自己的、没上台的角色】，没有路人、没有昵称、不是弹幕。
    // 台下那一层原来的病是【借来的形状】（直播间弹幕＋网感路人），不是「有人在旁边看」这件事本身；
    // v60.26 把整层换成一张客观争点卡，等于把【活的】换成了【记账的】——方向反了。
    const benchBlock = (o.bench || []).map(function (c) {
      // 配角和路人：谁认识谁得写在名字后面——TA们不像她自己的人那样都认识她
      if (c.kind === "passer") return "· " + c.name + "（路人，台上台下谁也不认识；" + c.note + "）：" + String(c.persona || "").slice(0, 120);
      if (c.kind === "npc") return "· " + c.name + "（" + c.note + "）：" + String(c.persona || "").replace(/\s+/g, " ").slice(0, 500);
      // 也给一小段TA平时跟她怎么说话（比台上那份短得多：TA是配角，不值当占那么多）。
      // 不给的话TA只知道一个名字，开口就成了「人家小姑娘」——她 2026-09-02 抓到的正是这个。
      // ⚠️原来只切前 500 字（她 2026-10-09：「台下的也都一个样」）——跟裁判那次同一个病：前 500 字是名字生日长相，
      //   TA怎么说话全在后面。整张喂，按台上台下一共几个人分额度。
      return "· " + c.name + "：" + personaFor(String(c.persona || "").replace(/\s+/g, " "), chars.length + (o.bench || []).length)
        + (c.injection ? "\n  （" + c.name + " 平时跟 " + uName + " 是这么说话的，照这个口气来）" + String(c.injection).replace(/\s+/g, " ").slice(-300) : "");
    }).join("\n");
    // 台下投票那一段（只有场边有人时才有）。⚠️只写判据和来路，不举例句（prompt-no-content-samples）。
    const targets = chars.map(function (c) { return c.name; }).concat(o.watch ? [] : [uName]);
    const hist = o.voteHist || {};
    // 比分冻住了：连着两轮台下每一票都跟上一轮一样，这一轮推一把（规则降概率——但它至少得知道自己冻住了）
    const benchNames = (o.bench || []).map(function (c) { return c.name; });
    const frozen = benchNames.length > 0 && benchNames.every(function (n) {
      const hh = hist[n] || [];
      return hh.length >= 2 && hh[hh.length - 1] === hh[hh.length - 2];
    });
    // 票＝【这一轮谁说得好】，不是「TA本来站哪边」（她 2026-09-23：「为啥刚开始票数不一样然后就永远一样平票了
    //   然后也不会立场改观」）。原来票跟理念绑死，第一轮站好队就再也不动。
    const voteBlock = benchBlock
      ? "场边【每一位】投这一轮的票：投给台上【这一轮】说得更好的那一个——这一轮谁把话说圆了、谁接住了对面、谁把对面问住了（可以投" + targets.join("、") + "里任何一位）。\n"
        + "⚠️【这一轮的票】和【TA心里站哪边】是两件事：TA可以心里站这边，但照实承认这一轮对面说得更漂亮，票就给对面。只看立场投票，比分就永远不会动。\n"
        + "这一轮谁都没说服TA，就不投（for 留空）——别硬凑一票。\n"
        + "why 是这一票的来路，照实挑一种（没有「理念对上」这一项）：\n"
        + "· round＝这一轮说得好（最常见）：reason 点出这个人这一轮【哪一句、哪一下】让TA服气——不许写成「我本来就这么想」，那不是这一轮的理由；\n"
        + "· moved＝被说动、立场改观：TA心里站的那边这一轮变了——reason 里点出是哪句话的意思，哪怕说这句的人跟TA不是一边；\n"
        + "· friend＝交情：TA跟这个人本来就近，护着TA——但这层关系得是真的（人设或平时相处里看得出来），不是临时认亲；路人谁也不认识，没有这一条；\n"
        + "· random＝随手投：TA对这场没什么偏好，随便挑一个。\n"
        + "reason 是TA自己的一句理由，用TA的口气、说人话，得站得住。判据：遮住名字，看得出是谁投的——每个人的理由都长成同一种评析腔，就是没在用TA自己的嘴。\n"
        + "【立场改观】TA心里站的那边也可以变，但要慢：得是台上有一句话真戳到了TA在意的东西。真变了，就在 reason 里用TA的口气说出来，这是整场最值得看的一刻；没到那一步，就只是这一轮给对面一票，心里还站原处。"
        // ⚠️不再把「TA之前依次投给：A → A → A」喂回去：那一行是最强的抄写信号，模型照着接（她 2026-09-23：
        //   「连着三轮继续平票也不动」）。改票判断改成先定 edge（这一轮谁更胜一筹），再照它投。
        + "\n【先定这一轮的高下，再投票】输出里先写 edge：只看【这一轮】台上的话，谁更胜一筹、凭哪一下（一句）。场边的票拿 edge 当参照："
        + "投给 edge 那位的，照常写理由；投给另一位的，reason 里得说出TA为什么不认这个 edge——交情、TA在意的某一点、或者TA就是不服。"
        + (frozen ? "\n⚠️上两轮台下一票都没动过——那多半不是台上没变化，是没在比。这一轮每个人都把台上两边【这一轮】的话放在一起比一下：照旧投原来那位的，reason 里得说出对面这一轮差在哪。" : "")
      : "";
    const sys = AC() + CB() +
      "这是一场辩论。你要在这一次里【同时扮演台上这几个角色，按给定顺序依次发言】" + (benchBlock ? "，再让场边看着的人里至多两位出一声" : "") + "，最后摘出这一轮还没吵拢的那个分歧。\n" +
      "⚠最重要：每个角色是不同的人，必须各自保持独立的立场、口吻、脾气、用词习惯——想象他们在抢麦互怼，别把他们写成一个腔调、别串味、别互相客气到失真。后发言的人要能接住前面的人和 " + uName + " 刚说的话。\n\n" +
      "【辩题】" + meta.topic +
      modeRules(casual) +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim().slice(0, 6000) : "") +
      // 【和你们吵的这个人是谁】(v60.43 她 2026-09-02 抓到)
      // 原来整场只发了她一个名字：没有人设、也没有一句话说过「这些人都认识她」。
      // 于是场边那位开口就是「人家小姑娘现在摆明了…」——TA把她当成了路过的第三方。
      // ⚠️这不是记忆互通（擂台照旧不读主线记忆）：「她是谁」是身份，不是往事。
      + "\n\n【和你们吵的这个人】" + uName + (o.mePersona ? "\n" + o.mePersona : "") +
      "\n⚠️台上的人和台下她自己那几位熟人【都认识她】，她不是路过的陌生人：绝不许把她说成第三方路人（「那姑娘」「小姑娘」「这位小朋友」「某人」这类）。提到她就用你自己平时叫她的那个称呼——**那个称呼本身就该看得出你俩什么关系**。" +
      "\n\n" + WORLD_WORDS +
      "\n\n【台上角色（就按这个顺序发言）】\n" + rosterBlocks +
      (o.watch
        ? "\n\n【旁观局】" + uName + " 这一场不上台。你们自己把这场吵起来、吵下去，别对着她说话、别问她怎么看，也别等她表态。"
        : "\n\n【" + uName + "（你们的对手，本轮已先开口）刚说】\n" + (o.myText ? o.myText : "（" + uName + " 这一轮跳过没说话，你们自己往下推进/开场）")) +
      (o.transcript ? "\n\n【前几轮实录】\n" + o.transcript : "") +
      (o.focus && o.focus.issue ? "\n\n【上一轮没吵拢的那个分歧】\n" + o.focus.issue + "\n这一轮要真正碰到它，但不必机械复述。" : "") +
      // 临时规矩（她 2026-10-09）：上一轮末尾现编的，只管这一轮
      (o.rule ? "\n\n【这一轮的临时规矩】" + o.rule + "\n台上每个人这一轮都得守着它吵；在规矩里怎么吵出自己的样子，各凭本事。谁没守住，裁判和台下可以当场抓。" : "") +
      // 纸条（她 2026-10-09）：她私下递给台上某一位，只有TA看得到
      (o.slip && o.slip.to && o.slip.text ? "\n\n【只有「" + o.slip.to + "」看得到的纸条】" + uName + " 私下递给 " + o.slip.to + " 一张纸条：「" + o.slip.text + "」\n"
        + "用不用、怎么用、要不要当场说破有人递纸条，照 " + o.slip.to + " 的性子和TA跟 " + uName + " 的关系来。别的人都不知道有这张纸条，不许替他们知道。" : "") +
      (benchBlock ? "\n\n【台下看着的人】没注明的都是认识台上这几位、也认识 " + uName + " 的熟人；配角和路人的名字后面写着TA认识谁——不认识的人就按不认识来。\n" + benchBlock : "") +
      (meJudge ? "\n\n【裁判】这一场的裁判是 " + uName + " 本人：她不上台，只判。她每一轮的判语在实录里〔裁判 " + uName + "〕那几行——台上的人都知道裁判是她，可以冲她喊冤、讨好、嫌她偏心，照各自跟她的关系来。" : "") +
      (J ? "\n\n【裁判】" + J.name + " 当这一场的裁判。TA的人设：" + personaFor(String(J.persona || "").replace(/\s+/g, " "), chars.length + 1)
        + (J.injection ? "\n（" + J.name + " 平时跟 " + uName + " 是这么说话的，照这个口气来）" + String(J.injection).replace(/\s+/g, " ").slice(-300) : "")
        + "\nTA也认识在场每一个人，有TA自己的偏心和私心，不用装公正。台上的人都知道裁判是TA；觉得TA偏心，可以直接冲TA去。" : "") +
      (voteBlock ? "\n\n【台下投票】" + voteBlock : "") +
      // 越吵越飘（她 2026-09-23：「感觉越来越抽象了」）：每一轮都去接上一轮的词，「认知框架」接「维度跃迁」，
      //   几轮下来台上台下全在堆名词。只给判据、不给例句（prompt-no-content-samples）。
      "\n\n" + PLAIN_TALK +
      "\n\n【本次任务】\n" +
      "1）让上面每个角色各发一段言（顺序同上，共 " + chars.length + " 段），" + (casual ? "照【随便吵】那几条：短、冲、有戏" : "照【讲道理】那几条：有论点、碰到对面，怎么讲各人一种路数") + "，口语带脾气，可点名回应某人。\n" +
      (benchBlock
        ? "2）场边那几位里，挑【至多两位】各出一声（也可以一位都不出声，给空数组）。这一声不是评论、不是打分，是【TA这个人看着台上那个人，忍不住的一句】。\n" +
          "⚠️判据：这一句必须【只有TA说才成立】——TA跟台上那位的旧账、偏袒、看不惯、私心，要在这一句里看得出来。换个人说照样成立的那种话（「说得好」「有道理」「太精彩了」），一句都不要。\n" +
          "⚠️【TA在看这一场，不是给 " + uName + " 一个人当嘴替】：台上有好几个人，TA这一声冲着谁，用 at 写清那个人的本名。\n" +
          "  两条不许都冲着同一个人；只要台上不止 " + uName + " 一个人在说话，就【至少有一条是冲着别人的】——\n" +
          "  刚才谁说得最离谱、谁踩到TA那根线，TA就接谁。全场只盯着 " + uName + " 挑刺，那是没在看这场吵架。\n" +
          // 她 2026-09-23：「陆衍明明和顾暮理念相同为啥在台边还要对他说话」——冲着同边的人，却写成了跟他讲道理。
          "⚠️冲着谁，要跟TA这一轮站哪边对得上：冲着【对面】的，是呛、挑刺、拆台；冲着【自己这边】的，是帮腔、递话、给TA撑腰、催TA别松口——一听就知道TA是在帮这个人，不是在跟TA讲道理。\n" +
          "⚠️TA是【一直在旁边看着的】，不是每轮新来的：可以接自己上一轮说过的话、可以越看越来气。名字用TA本名，不许起昵称、不许凭空多出别人。\n"
        : "") +
      (benchBlock ? "3）场边【每一位】都投这一轮的票（votes），照上面【台下投票】那一段来。\n" : "") +
      // 原来只要「说一句」，于是裁判永远只有一句评语（她 2026-09-23：「裁判还是有点单薄他说的话」）。
      // ⚠️原来给的是一串要点（谁赢＋凭哪句／点破谁在绕／跟不跟台下／露偏心），模型就挨个打勾，每轮同一个四段式；
      //   改成「可以只挑一两样」也压不住——清单摆在面前它就全做（她 2026-10-08：「裁判还是人机」，改完又截图「还是」）。
      //   所以【由代码挑】：每轮只交给TA一个角度，换着来、不跟上一轮重样。偏心和口气是底色，哪个角度都带着。
      (J ? (benchBlock ? "4" : "2") + "）裁判 " + J.name + " 这一轮的判语（call），2~4 句，像个真坐在裁判席上、有自己脾气的人。这一轮TA就干这一件事：\n"
        + "  · " + judgeAngle(o, casual, !!benchBlock) + "\n"
        // ⚠️别在这儿再写「别顺手补上 X、Y、Z」：点名不许做的那几样，等于把清单又念了一遍（她 2026-10-08）。
        + "  · 用TA自己的口气和偏心说：TA认识台上的人，护短、看不惯、憋笑都可以露出来，用TA平时跟这几个人说话的那张嘴，落在台上真说过的话上。\n"
        // ⚠️v75.120：她 2026-10-09 截图，三轮判语都是「A你……不过B你也别……真要……」——裁判人设原来只喂前 500 字，
        //   一张卡的前 500 字是名字生日长相，说话的样子全在后面；没了它，裁判就只剩一个端水的空壳。
        + "  · 判据：遮住名字，看得出这是 " + J.name + " 在说话（人设里TA怎么说话、爱用什么词、对谁偏心，都在上面那张卡里）；每轮都先说一个再「不过另一个也别……」，那是端水，不是TA。\n"
        // 前几轮的判语原样在实录里，TA会照着自己的旧骨架往下写（她 2026-10-09 v75.120 截图：口吻对了，「不过X你也别得意」还在）
        + (o.transcript && o.transcript.indexOf("〔裁判 ") >= 0 ? "  · 实录里有你前几轮的判语，那是说过的话：这一轮的开头、句式、收尾都别跟它们一个样。\n" : "") : "") +
      (2 + (benchBlock ? 2 : 0) + (J ? 1 : 0)) + "）最后摘一句这一轮【还没吵拢的那个分歧】，用大白话说——像台下一个人扭头跟旁边的人嘀咕「他俩到底在争啥」那样说，不许出现论文腔的名词堆：不复述题目、不判输赢、不替 " + uName + " 想下一句该问什么——她要问什么是她自己的事。\n\n" +
      // 松口／倒戈（她 2026-10-09）：台下会被说动，台上的人原来只会嘴硬到底
      "\n【被说动】台上的人也是会被说动的：对面这一轮真有一句戳中了TA在意的东西，TA可以当场认下那一点（yield，用TA的口气一句）；"
      + "极少数时候是真被说服、整个换了边（switch=true，newStance 写TA现在站的那一边）。没被戳中就照常吵，不为了有戏硬松口——嘴硬到底也是一种性子。\n" +
      (o.ruleAsk ? "【下一轮的临时规矩】这一轮收尾时，由" + (J ? "裁判 " + J.name : "主持") + "给下一轮现编一条临时规矩（nextRule）：只管下一轮，台上每个人都得守；"
        + "要扣着这一场正在吵的东西、当场做得到、一句话说清；不定输赢、不改题目。\n" : "") +
      "【输出】只输出 JSON：{\"turns\":[{\"name\":\"角色名\",\"say\":\"发言\",\"at\":\"主要回应谁(没有留空)\",\"yield\":\"（可选）认下的那一点\",\"switch\":\"（可选）true＝换边\",\"newStance\":\"（switch 时）现在的立场\"}]" +
      (o.ruleAsk ? ",\"nextRule\":\"下一轮的临时规矩，一句\"" : "") +
      (benchBlock ? ",\"side\":[{\"name\":\"场边那位的本名\",\"at\":\"这一声冲着台上谁（本名）\",\"text\":\"忍不住的那一句\"}]" : "") +
      (benchBlock ? ",\"edge\":{\"name\":\"这一轮更胜一筹的那位（本名）\",\"why\":\"凭哪一下，一句\"}" : "") +
      (benchBlock ? ",\"votes\":[{\"name\":\"场边那位的本名\",\"for\":\"投给台上谁（本名）\",\"why\":\"round|moved|friend|random\",\"reason\":\"TA自己的一句理由\"}]" : "") +
      (J ? ",\"call\":\"裁判这一轮的判语，2~4句\"" : "") +
      ",\"focus\":{\"issue\":\"还没吵拢的那个分歧，1~2句\"}}。turns 顺序同上、每个角色一条" + (benchBlock ? "；side 至多两条，名字必须是场边名单里的；votes 场边每人一条" : "") + "。名单以外的人一个都不要、不要昵称、不要弹幕；别加旁白别 markdown。";
    // 台上几个人各说一大段 + 一张争点卡，仍给足思考预算，避免发言写到一半停住。
    const budget = Math.min(32000, 12000 + chars.length * 3000);
    // 台上有人整条没拿到（她 2026-10-24 截图：齐周那一格只剩「……」）——多半是回包截断、JSON 没解开，
    //   或者那一条换了个字段名。先认几个常见字段名，还缺人就整轮再要一次；第二次也缺的，才留「……」。
    const sayOf = x => x ? String(x.say || x.text || x.content || x.speech || x["发言"] || "").trim() : "";
    const callOf = pp => String(pp.call || pp.judge || pp["判语"] || "").trim();
    // 裁判那段判语也算（她 2026-10-24：「裁判的也掉了」）
    const missing = pp => { const rt = Array.isArray(pp.turns) ? pp.turns : []; return chars.some((c, i) => !sayOf(rt.find(x => x && x.name && String(x.name).trim() === c.name) || rt[i])) || (J && !callOf(pp)); };
    // 回包在半路断掉时（几个人的长发言＋判语一起写，超过线路一次能吐的长度），整份 JSON 解不开：
    //   先从原文里把已经写完整的那几条捡回来，再只让模型补缺的那几位和判语——补的那份短，断不了。
    const salvage = (raw, pp) => {
      const out = Object.assign({}, pp), txt = String(raw || "");
      const rt = Array.isArray(out.turns) ? out.turns.slice() : [];
      chars.forEach(c => {
        if (rt.some(x => x && String(x.name || "").trim() === c.name && sayOf(x))) return;
        const esc = c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const m = txt.match(new RegExp('"name"\\s*:\\s*"' + esc + '"[^{}]*?"(?:say|text|content)"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"'));
        if (m) { let v = m[1]; try { v = JSON.parse('"' + m[1] + '"'); } catch (e) {} rt.push({ name: c.name, say: v }); }
      });
      out.turns = rt;
      if (J && !callOf(out)) { const m = txt.match(/"call"\s*:\s*"((?:[^"\\]|\\.)*)"/); if (m) { try { out.call = JSON.parse('"' + m[1] + '"'); } catch (e) { out.call = m[1]; } } }
      return out;
    };
    const raw0 = await callAI(active, sys, [{ role: "user", content: "开始：按序让各角色接话，最后只摘一张未决争点卡。" }], { biFor: chars, maxTokens: budget, logFrom: "擂台" });
    let p = salvage(raw0, extractJSON(raw0) || {});
    if (missing(p)) {
      try {
        const have = (p.turns || []).filter(x => x && sayOf(x)).map(x => String(x.name || "").trim() + "：" + sayOf(x)).join("\n");
        const lack = chars.filter(c => !(p.turns || []).some(x => x && String(x.name || "").trim() === c.name && sayOf(x))).map(c => c.name);
        const ask2 = "这一轮" + (have ? "已经写好的发言：\n" + have + "\n\n" : "") + "还缺：" + (lack.length ? lack.join("、") + " 这一轮的发言" : "") + (J && !callOf(p) ? (lack.length ? "，以及" : "") + "裁判 " + J.name + " 的判语" : "")
          + "。只补缺的这几样，已经写好的别重写。只输出 JSON：{\"turns\":[{\"name\":\"角色名\",\"say\":\"发言\",\"at\":\"主要回应谁\"}]" + (J ? ",\"call\":\"裁判判语\"" : "") + "}";
        const raw2 = await callAI(active, sys, [{ role: "user", content: ask2 }], { biFor: chars, maxTokens: budget, logFrom: "擂台" });
        const p2 = salvage(raw2, extractJSON(raw2) || {});
        const add = (p2.turns || []).filter(x => x && sayOf(x) && lack.indexOf(String(x.name || "").trim()) >= 0);
        p = Object.assign({}, p, { turns: (p.turns || []).filter(x => x && sayOf(x)).concat(add) });
        if (J && !callOf(p) && callOf(p2)) p.call = callOf(p2);
      } catch (e) {}
    }
    const rawTurns = Array.isArray(p.turns) ? p.turns : [];
    // 回填到角色（先按名字匹配，匹配不上就按顺序兜底）
    const turns = chars.map(function (c, i) {
      let hit = rawTurns.find(function (x) { return x && x.name && String(x.name).trim() === c.name; });
      if (!hit) hit = rawTurns[i];
      const text = sayOf(hit) || "……";
      const yl = hit && hit.yield ? String(hit.yield).trim() : "";
      const sw = !!(hit && (hit.switch === true || hit.switch === "true") && String(hit.newStance || "").trim());
      return { name: c.name, id: c.id, stance: c.stance, color: c.color, text: text || "……", at: hit && hit.at ? String(hit.at).trim() : "",
        yield: yl, newStance: sw ? String(hit.newStance).trim() : "" };
    });
    const f = p.focus && typeof p.focus === "object" ? p.focus : {};
    // question 删掉了：「下一轮该问什么」是她的活，模型替她想好递过去＝把玩家的位置也占了
    const focus = { issue: String(f.issue || "").trim() };
    // 场边只认【名单里的人】：模型凭空多出一个路人就丢掉——那正是当初借来的那个形状
    const names = {};
    (o.bench || []).forEach(function (c) { names[String(c.name).trim()] = true; });
    const side = (Array.isArray(p.side) ? p.side : []).map(function (c) {
      return { name: String((c && c.name) || "").trim(), at: String((c && c.at) || "").trim(), text: String((c && c.text) || "").trim() };
    }).filter(function (c) { return c.text && names[c.name]; }).slice(0, 2);
    // ⚠️规则降概率，代码才保证（她 2026-09-05：「台下为什么都在回复我，不讨论其他人的观点」）：
    //   提示词里已经写明「不许两条都冲着同一个人」，模型照样会两条都盯着她挑刺。
    //   台上不止她一个人时，第二条要是还冲着同一个人，就把它丢掉——
    //   宁可这一轮只有一声，也不要台边变成她一个人的嘴替。
    const onStage = (o.chars || []).length + (o.watch ? 0 : 1);
    if (onStage > 1 && side.length === 2 && side[0].at && side[0].at === side[1].at) side.length = 1;
    const strangers = (o.bench || []).filter(function (c) { return c.kind === "passer"; }).map(function (c) { return c.name; });
    const votes = benchBlock ? settleVotes(p.votes, (o.bench || []).map(function (c) { return c.name; }), targets, hist, strangers) : [];
    const call = J ? callOf(p) : "";
    // 这一声是冲着自己这一轮投的那个人去的＝帮腔。界面上写「帮腔」不写「→」，别让人读成在呛TA。
    side.forEach(function (x) {
      const v = votes.find(function (vv) { return vv && vv.name === x.name; });
      if (v && x.at && v.for === x.at) x.ally = true;
    });
    return { turns: turns, focus: focus, side: side, votes: votes, call: call, nextRule: o.ruleAsk ? String(p.nextRule || "").trim() : "" };
  }

  // ---- 模型：结束结算 —— 一次调用出【胜负判定 + 各角色赛后感言】（省一次 API；玩家不生成感言）----
  async function genResult(active, session, uName, myVerdict) {
    const chars = session.parts.filter(p => p.kind === "char");
    const charRoster = chars.map(c => "「" + c.name + "」（立场：" + (c.stance || "—") + "；人设：" + personaFor(String(c.persona || "").replace(/\s+/g, " "), chars.length) + "）").join("\n");
    // 裁判是个活人（她 2026-09-23 点头的那一条）：请了人就由TA来判，用TA的口气、带TA的偏心；
    // 没请人就照旧是没有脸的那一位。台下的票数两种情况都给——那是场边的看法，
    // 裁判可以跟，也可以不跟，不跟就得说出为什么（那正是偏心看得见的地方）。
    const J = session.judge && session.judge.name && !session.judge.me ? session.judge : null;
    // 她自己当裁判：输赢和判词是她定的，模型只照抄、不改判，只写其余几样（台上的人对她这个判决怎么反应）
    const MV = session.judge && session.judge.me && myVerdict && myVerdict.winner ? myVerdict : null;
    const tally = voteTally(session);
    const tallyLine = Object.keys(tally).length
      ? "\n\n【台下票数（整场累计）】" + Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; }).map(function (n) { return n + " " + tally[n] + " 票"; }).join("、")
        + "\n这是场边的看法，不是结论：判的时候可以跟着票走，也可以不跟——不跟就在判词里说出为什么。"
      : "";
    const sys = AC() + CB() +
      (MV
        ? "这一场的裁判是 " + uName + " 本人，她已经判了：胜者「" + MV.winner + "」" + (MV.reason ? "，她的判词：「" + MV.reason + "」" : "（她没写判词）") + "。winner 照抄这个名字，reason 照抄她的判词（她没写就留空），不许改判、不许替她补判词；其余几样照下面来，台上每个人的赛后感言要接得住她这个判决。\n"
        : J
        ? "这一场的裁判是「" + J.name + "」。TA的人设：" + personaFor(String(J.persona || "").replace(/\s+/g, " "), chars.length + 1)
          + "\n下面全部由TA来判：用TA自己的口气写判词，TA认识台上每一个人，有偏心就带着偏心——但判词必须说到台上真说过的话，不能空口站队。\n"
        : "你是这场辩论的裁判兼主持。") +
      "辩题：「" + session.topic + "」。参赛各方及立场：" + session.parts.map(p => p.name + "（" + (p.stance || "—") + "）").join("；") + "。\n" +
      (session.mode === "free"
        ? "本场是放飞局，胜负标准就按这一条来评：「" + (session.winCond || "谁整体最出彩谁赢") + "」，别用常规辩论对错来评。"
        : "按正规辩论评判：论点是否成立、论据是否扎实、有没有有效反驳对方、逻辑与说服力、临场应对，看谁整体更胜一筹。") +
      "\n\n【全程实录】\n" + fullTranscript(session, uName) + tallyLine +
      // 台下打平：裁判拍板，要明说（她 2026-09-23：「平票应该判其中一个人赢吗」）
      (tallyTied(tally) ? "\n⚠️台下的票打平了。平了就是裁判该出手的时候：照样只判一个胜者，判词里明着说「台下打平，我来拍板」，再说凭什么判这边。" : "") +
      // 判词还是抽象（她 2026-09-23：「最后判词裁判也还是很抽象」）
      "\n\n【判词说人话】crux、判词、why 都照这条：用" + (J ? J.name + "平时说话的那张嘴" : "大白话") + "，不是写评析——别用「抓着底层」「逼到…消亡」「具象成」「逻辑闭环」「降级类比」这类评论腔；"
      + "要夸要损，就说台上那个人具体说了什么、干了什么。一句里堆了两个以上的抽象名词，就是飘了，重写。"
      + (J ? "TA有偏心就摆出来，不许端水。" : "") +
      "\n\n【要一次做四件事】\n" +
      "1) crux：这一场他们【真正】在吵的是什么。⚠不是把辩题复述一遍——是把两边话里那个没说破的分歧点点出来（常见形状：两边其实在用两把不同的尺子；或者两边都默认了一个根本不成立的前提）。1~2 句。\n" +
      "2) best：全场最狠的那一句。从上面实录里【逐字照抄】某个人真的说过的一句（quote，不许改写、不许自己造），写清是谁说的（name）、狠在哪（why，一句）。可以是输的那一方说的。\n" +
      "3) 判出唯一胜者（" + (session.spectate ? "只在台上这几位里判——「" + uName + "」这一场没上台，不许判她赢" : "可以是台上任何一方，包括玩家「" + uName + "」") + "）+ 写判词：具体点到谁的哪些发言、对着评判标准说，别和稀泥。\n" +
      "4) 然后台上【每个角色】各发一句赛后感言，完全按各自人设反应赢/输（得意/谦逊/意犹未尽/不服/找补/摆烂…别一个腔调）。⚠只给下面这些角色写，【绝对不要】给玩家「" + uName + "」写感言。\n\n【台上角色】\n" + charRoster +
      "\n\n【输出】只输出 JSON：{\"crux\":\"他们其实在吵的那件事\",\"best\":{\"name\":\"说这句的人\",\"quote\":\"逐字照抄的原句\",\"why\":\"狠在哪，一句\"},\"winner\":\"胜者名字\",\"reason\":\"判词2~4句\",\"closings\":[{\"name\":\"角色名\",\"text\":\"感言1~3句\"}]}。closings 只含上面这些角色、每人一条。";
    // 判词 + 每个人一段感言一次出，别写一半被截断
    const raw = await callAI(active, sys, [{ role: "user", content: "先说他们真正在吵什么、挑出全场最狠那一句，再宣布结果，最后让各角色各说一句赛后感言（别写玩家的）。" }], { maxTokens: Math.min(24000, 10000 + chars.length * 1500), logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    const charNames = chars.map(c => c.name);
    const raws = (Array.isArray(p.closings) ? p.closings : [])
      .map(c => ({ name: String((c && c.name) || "").trim(), text: String((c && c.text) || "").trim() }))
      .filter(c => c.text && c.name !== uName);
    let closings = raws.filter(c => charNames.indexOf(c.name) >= 0);
    // ⚠️同上：名字对不上就整条丢掉，结果是「赛后感言」那一栏整个空着，看起来像模型没答。
    //   条数对得上就按顺序认人——这比丢光强。
    if (!closings.length && raws.length === chars.length) closings = raws.map((c, i) => ({ name: chars[i].name, text: c.text }));
    // ⚠️best.quote 必须是台上真说过的话。模型很爱「引用」一句自己顺手改写过的——
    //   那就成了裁判替选手编台词。逐字对不上就整块丢掉，宁可不显示，也不显示一句没人说过的话。
    const said = (session.rounds || []).reduce(function (acc, r) {
      (r.turns || []).forEach(function (tn) { if (!tn.skipped && tn.text) acc.push(String(tn.text)); });
      return acc;
    }, []);
    const b = p.best && typeof p.best === "object" ? p.best : null;
    const bq = b ? String(b.quote || "").trim() : "";
    const best = (bq && said.some(function (x) { return x.indexOf(bq) >= 0; }))
      ? { name: String(b.name || "").trim(), quote: bq, why: String(b.why || "").trim() } : null;
    return {
      crux: String(p.crux || "").trim(),
      best: best,
      winner: MV ? MV.winner : (String(p.winner || "").trim() || "平局"),
      reason: MV ? String(MV.reason || "") : String(p.reason || raw || "").trim(),
      closings: closings
    };
  }

  // ---- 一位辩手单独开口（台上几个人各在各的手机上、各用各的线路时用这一份）----
  //   o：{ topic, mode:"free"|"serious", who:{name,persona,stance,injection}, others:[{name,stance,human}], transcript, crowd }
  //   打法、说人话、那张卡都是上面 genRound 用的同一份；这里只是把「同时扮几个人」换成「只扮你一个」。
  async function genTurn(active, o) {
    const casual = o.mode === "free", who = o.who || {};
    const others = (o.others || []).map(function (x) { return "· " + x.name + (x.human ? "（真人）" : "") + "：" + (x.stance || "自行把握"); }).join("\n");
    const sys = AC() + CB() +
      "这是一场辩论。你是台上的「" + who.name + "」，现在轮到你发言。只写你这一段，别替别人说话。\n\n" +
      "【辩题】" + o.topic + modeRules(casual) +
      "\n\n" + WORLD_WORDS +
      "\n\n【你】\n" + debaterCard(who, 0, 1 + (o.others || []).length, o.uName || "对面") +
      (others ? "\n\n【台上其他人和各自的立场】\n" + others : "") +
      (o.transcript ? "\n\n【到现在的实录】\n" + String(o.transcript).slice(-12000) : "\n\n（你是第一个开口的，把这一场吵起来。）") +
      (o.crowd ? "\n\n【台下刚才起的哄】\n" + String(o.crowd).slice(-1500) : "") +
      "\n\n" + PLAIN_TALK +
      "\n【输出】只输出 JSON：{\"say\":\"你这一段发言\",\"at\":\"主要回应谁（没有留空）\"}。别加旁白别 markdown。";
    const raw = await callAI(active, sys, [{ role: "user", content: "轮到你了。" }], { maxTokens: 12000, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    return { say: String(p.say || p.text || "").trim(), at: String(p.at || "").trim() };
  }
  // ---- 按人设替一位辩手挑边：正方（认这句话）还是反方 ----
  async function pickSide(active, topic, who, isFree) {
    const sys = AC() + CB() +
      "下面是一道辩题和一个人。【严格根据TA的人设】判断TA真心会站哪一边：正方＝认这句话，反方＝不认。性格、经历、价值观决定态度，别随便分。\n\n" +
      "【辩题】" + topic + (isFree ? "（这一场是随便吵，不讲道理，比谁更出彩）" : "") +
      "\n\n「" + who.name + "」的人设：" + personaFor(who.persona, 1) + (typeof charLangLine === "function" ? charLangLine(who) : "") +
      "\n\n" + WORLD_WORDS + "\n⚠️写立场那一句也照这条来：用【这个人自己会说的话】写。" +
      "\n\n【输出】只输出 JSON：{\"side\":\"pro|con\",\"stance\":\"一句话，TA自己的口气\"}";
    const raw = await callAI(active, sys, [{ role: "user", content: "挑边。" }], { maxTokens: 8000, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    return { side: p.side === "con" ? "con" : "pro", stance: String(p.stance || "").trim() };
  }
  // ---- 台下的人忍不住的一句（TA没上台，在观众席看着）----
  //   o：{ topic, mode, who:{name,persona,injection}, last:{name,text}, transcript, crowd }
  async function genSideLine(active, o) {
    const who = o.who || {};
    const sys = AC() + CB() +
      "这是一场辩论，你是台下看着的「" + who.name + "」，没上台。台上刚有人说完一段。\n" +
      "你这一声不是评论、不是打分，是【你这个人看着台上那个人，忍不住的一句】：只有你说才成立——你跟台上那位的交情、旧账、偏袒、看不惯，要在这一句里看得出来。没什么想说的就留空。\n\n" +
      "【辩题】" + o.topic + (o.mode === "free" ? "（随便吵）" : "") +
      "\n\n【你】" + who.name + "：" + personaFor(String(who.persona || "").replace(/\s+/g, " "), 2) +
      (who.injection ? "\n（你平时这么说话，照这个口气来）" + String(who.injection).replace(/\s+/g, " ").slice(-300) : "") +
      (o.transcript ? "\n\n【台上到现在】\n" + String(o.transcript).slice(-6000) : "") +
      (o.last ? "\n\n【刚说完的】" + o.last.name + "：" + o.last.text : "") +
      (o.crowd ? "\n\n【台下别人刚起的哄】\n" + String(o.crowd).slice(-800) : "") +
      (o.passerby ? "\n\n台下还坐着一个来凑热闹的路人（普通人，说话直接），顺手替 TA 也写一声，写进 passerby，没话就空。" : "") +
      "\n\n" + PLAIN_TALK +
      "\n【输出】只输出 JSON：{\"at\":\"冲着台上谁（本名）\",\"text\":\"一句，没话就空\"" + (o.passerby ? ",\"passerby\":\"路人那一声，可空\"" : "") + "}";
    const raw = await callAI(active, sys, [{ role: "user", content: "台下。" }], { maxTokens: 8000, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    // passerby：同一次顺带的路人那一声（不另花调用）
    return { at: String(p.at || "").trim(), text: String(p.text || "").trim().slice(0, 120), passerby: o.passerby ? String(p.passerby || "").trim().slice(0, 120) : "" };
  }
  // ---- 一位辩手听完判决的赛后感言 ----
  async function genAfterword(active, o) {
    const who = o.who || {}, v = o.verdict || {};
    const sys = AC() + CB() +
      "一场辩论刚判完。你是台上的「" + who.name + "」（立场：" + (who.stance || "—") + "）。照你的人设对这个结果说一句赛后感言——赢了输了各人一种反应，用你自己的嘴。\n\n" +
      "【辩题】" + o.topic + "\n【判决】胜者「" + (v.winner || "") + "」" + (v.reason ? "。判词：" + v.reason : "") +
      "\n\n【你】" + personaFor(String(who.persona || "").replace(/\s+/g, " "), 1) +
      (o.transcript ? "\n\n【全场实录】\n" + String(o.transcript).slice(-8000) : "") +
      "\n\n" + PLAIN_TALK +
      "\n【输出】只输出 JSON：{\"text\":\"感言1~3句\"}";
    const raw = await callAI(active, sys, [{ role: "user", content: "说两句。" }], { maxTokens: 8000, logFrom: "擂台" });
    const p = extractJSON(raw) || {};
    return String(p.text || "").trim().slice(0, 300);
  }

  // 台子（她 2026-11-22：别处摆的擂台跟这里长得不一样——这一块搬成公共的，哪儿摆擂台都用这一个）
  //   props：t、topic、judge（裁判名，可空）、parts:[{ key, name, av, color, stance }]、tally（名字→台下票数）、open、onToggle
  function DebStage(props) {
    const t = props.t, stageOpen = !!props.open, anyVotes = Object.keys(props.tally || {}).length > 0;
    const HEAD_H = (stageOpen ? 50 : 42) + (anyVotes ? 13 : 0), AV = stageOpen ? 29 : 24;
    return h("div", { style: { background: t.bg2, borderBottom: "1px solid " + t.line, paddingTop: 9 } },
      // 台上方那条横幅：今天要吵的这件事。底边中间收一个尖口，是布幡不是标题栏
      h("div", { style: { margin: "0 18px 9px", padding: "6px 12px 10px", background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.3, textAlign: "center", clipPath: "polygon(0 0,100% 0,100% 100%,50% calc(100% - 7px),0 100%)" } }, props.topic),
      props.judge ? h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: 1, color: t.sub, margin: "-3px 0 8px" } }, "裁判 · " + props.judge) : null,
      h("div", { style: { position: "relative", padding: "0 10px 4px" } },
        // 台裙：台面线以下这一片是台前，立场牌就挂在这上面
        h("div", { "aria-hidden": "true", style: { position: "absolute", left: 0, right: 0, top: HEAD_H, bottom: 0, background: "linear-gradient(180deg,rgba(38,34,28,.13),rgba(38,34,28,.03))", borderTop: "3px solid " + t.ink, boxShadow: "0 5px 9px -6px rgba(38,34,28,.85)" } }),
        h("div", { className: "flex justify-center items-start", style: { position: "relative", gap: 6 } },
          (props.parts || []).map(function (p) {
            return h("div", { key: p.key, style: { flex: "1 1 0", minWidth: 0, maxWidth: 104, display: "flex", flexDirection: "column", alignItems: "center" }, "data-wk": "debarena" },
              h("div", { style: { height: HEAD_H, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end" } },
                h(Avatar, { character: p.av || { name: p.name }, size: AV, radius: 999 }),
                h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.ink, marginTop: 3, maxWidth: "100%" } }, p.name),
                // 记分：整场台下累计几票（一票都还没投过的局不挂，免得一排 0）。
                // ⚠️挂在台面线【上面】那一段里：挂在下面会被那道 3px 的台面线从中间横穿过去。
                anyVotes ? h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(11px * var(--app-fs, 1))", lineHeight: "13px", height: 13, color: p.color } }, (props.tally[p.name] || 0) + " 票") : null),
              // 挂绳：牌子是【挂在台前】的，不是浮在那儿的
              h("div", { "aria-hidden": "true", style: { width: 1, height: stageOpen ? 7 : 4, background: p.color, opacity: .7 } }),
              // ⚠️放下来的时候不许锁行数：锁了就是「看不全」。收起来的时候只留一行。
              h("div", { style: Object.assign({ fontFamily: F_BODY, fontSize: "calc(9px * var(--app-fs, 1))", lineHeight: 1.35, color: "#fff", background: p.color, borderRadius: 3, padding: "4px 6px 5px", width: "100%", textAlign: "center", wordBreak: "break-word", boxShadow: "0 2px 5px rgba(38,34,28,.28)" },
                stageOpen ? null : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) },
                p.stance || "—"));
          }))),
      // 台沿上那个把手：牌子放下来 / 收上去
      h("button", { onClick: props.onToggle, className: "w-full active:opacity-60",
        style: { minHeight: 26, padding: "5px 0 7px", background: "transparent", border: "none", fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 1, color: t.fog }, "data-wk": "debarenabtn", "data-part": "1" },
        stageOpen ? "把牌子收上去 ▲" : "各人站哪边 ▼"));
  }
  // 回合牌：擂台边上挂的那块数字牌
  function DebRoundTag(props) {
    const t = props.t;
    return h("div", { style: { display: "flex", justifyContent: "center", margin: "8px 0 12px" } },
      h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(11.5px * var(--app-fs, 1))", letterSpacing: 2, color: t.sub, border: "1px solid " + t.line, borderTop: "3px solid " + t.ink, borderRadius: "0 0 4px 4px", padding: "4px 13px 5px", background: t.bg2 } }, props.label));
  }
  // ── 擂台上的几块（别处摆同一个擂台从 DebateShared 拿，单机这边自己也用这一份）──
  // 台上一段话：本名那块小牌子（压一道立场色）＋一整段，被说动了挂在底下。tn：{ name, text, color, at, yield, newStance, skipped }；av：头像那个人；extra：名字后面多挂的小件（念出来）
  //   不是聊天气泡，也不是左边一条色边的通用卡片。⚠️卡片里不许再套一层 maxHeight 滚动（mobile-ui-layout §3 只许一个主滚动容器）
  function DebTurnCard(props) {
    const t = props.t, tn = props.tn;
    if (tn.skipped) return h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, padding: "5px 0 11px" }, "data-wk": "debarenaturncard" }, "—— " + tn.name + " 没接这一句 ——");
    return h("div", { style: { marginBottom: 13 }, "data-wk": "debarena", "data-part": "r2" },
      h("div", { className: "flex items-center", style: { gap: 6 } },
        h("span", { className: "flex items-center", style: { gap: 5, background: t.ink, color: t.bg2, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", fontWeight: 700, padding: "5px 10px 4px", borderRadius: "5px 5px 0 0", borderBottom: "3px solid " + tn.color } },
          h(Avatar, { character: props.av || { name: tn.name }, size: 15, radius: 999 }), tn.name),
        tn.at ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog } }, "冲着 " + tn.at) : null,
        props.extra || null),
      h("div", { "data-wk": "block", style: { background: t.bg2, border: "1px solid " + t.line, borderTop: "1px solid " + tn.color + "55", borderRadius: "0 11px 11px 11px", padding: "11px 13px", fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.75, color: t.ink, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(tn.text) : tn.text)),
      // 被说动：松口认下一点／整个换了边——整场最值得看的那一下，挂在TA这段话下面
      (tn.yield || tn.newStance) ? h("div", { "data-wk": "debyield", "data-on": tn.newStance ? "1" : "0", style: { marginTop: 5, paddingLeft: 10, borderLeft: "2px solid " + tn.color, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.65, color: t.sub } },
        tn.newStance ? h("span", { style: { fontWeight: 700, color: tn.color } }, "换边了 → " + tn.newStance + (tn.yield ? "　" : "")) : h("span", { style: { color: t.fog } }, "松口："),
        tn.yield || null) : null);
  }
  // 场边那一声：台子有个边，他们就贴在那条边外头。一条竖的台边线＋本名＋那句话，小字、靠左——它是配角，不许比台上响。list：[{ name, text, at, ally }]
  function DebSideBlock(props) {
    const t = props.t, list = (props.list || []).filter(function (x) { return x && x.text; });
    if (!list.length) return null;
    return h("div", { style: { margin: "2px 2px 14px", paddingLeft: 12, borderLeft: "2px solid " + t.line }, "data-wk": "debarena", "data-part": "r3" },
      list.map(function (x, i2) {
        return h("div", { key: i2, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.7, color: t.sub, marginTop: i2 ? 5 : 0 }, "data-wk": "debarena", "data-part": "r4" },
          h("span", { style: { color: t.fog } }, props.label || "台边 · "),
          h("span", { style: { fontWeight: 700, color: t.ink } }, x.name),
          // 冲着谁（v63.61）：台上不止一个人，看不见这一条就分不清TA在接谁的话
          x.at ? h("span", { style: { color: t.fog } }, x.ally ? " 帮腔 " + x.at : " → " + x.at) : null,
          h("span", { style: { color: t.fog } }, "："),
          x.text);
      }));
  }
  // 记分牌：判了谁赢、判词、「他们其实在吵的是」、「最狠的那一句」。v：{ winner, reason, crux, best:{ quote, name, why } }
  function DebVerdictBoard(props) {
    const t = props.t, v = props.v || {};
    return h("div", { "data-wk": "block", style: { background: "#1e1d1b", border: "1px solid rgba(255,255,255,.14)", borderRadius: 8, padding: "15px 17px 16px", marginBottom: 20, boxShadow: "0 12px 26px rgba(0,0,0,.3)" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: 3, color: "#6f6a5f" } }, "判 了"),
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(25px * var(--app-fs, 1))", lineHeight: 1.25, color: "#f0c67a", margin: "6px 0 10px" } }, v.winner),
            h("div", { style: { height: 1, background: "rgba(255,255,255,.13)", marginBottom: 10 } }),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.85, color: "#d8d3c8", whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(v.reason) : v.reason)),
            // 「他们其实在吵的是」：只写「谁赢了」的话，这一场吵完什么都没留下。
            // 这一栏才是她看完会记住的东西——把两边话里那个没说破的分歧点点出来。
            v.crux ? h("div", { style: { marginTop: 15, paddingTop: 13, borderTop: "1px dashed rgba(255,255,255,.16)" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: 3, color: "#6f6a5f", marginBottom: 7 } }, "他们其实在吵的是"),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.85, color: "#d8d3c8" } }, (typeof transShow === "function" ? transShow(v.crux) : v.crux))) : null,
            // 「最狠的那一句」：从实录里逐字挑出来的原句（对不上就整块不显示，见 genResult）。
            // 引号压在左边，跟上面那两段一眼分得开——它是【谁说过的话】，不是裁判的话。
            (v.best && v.best.quote) ? h("div", { style: { position: "relative", marginTop: 15, paddingTop: 13, borderTop: "1px dashed rgba(255,255,255,.16)" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: 3, color: "#6f6a5f", marginBottom: 9 } }, "最狠的那一句"),
              h("div", { style: { borderLeft: "2px solid #f0c67a", paddingLeft: 11, fontFamily: "'Noto Serif SC',serif", fontSize: "calc(14.5px * var(--app-fs, 1))", lineHeight: 1.9, color: "#f4f1e9" } }, (typeof transShow === "function" ? transShow(v.best.quote) : v.best.quote)),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#8d877a", marginTop: 8 } },
                "—— " + (v.best.name || "台上") + (v.best.why ? "　" + v.best.why : ""))) : null);
  }
  // 下台之后：每位辩手的赛后感言。list：[{ name, text, color, av }]（av 没有就空一格，不画头像）
  function DebClosings(props) {
    const t = props.t, list = props.list || [];
    if (!list.length) return null;
    return h("div", { "data-wk": "debclosings" },
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 3, color: t.fog, marginBottom: 11 } }, "下 台 之 后"),
      list.map(function (c, i) {
        return h("div", { key: i, style: { display: "flex", gap: 8, marginBottom: 10 }, "data-wk": "debarena", "data-part": "r13" },
          c.av ? h(Avatar, { character: c.av, size: 26, radius: 999 }) : h("div", { style: { width: 26 } }),
          h("div", { style: { flex: 1 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", fontWeight: 700, color: c.color || t.ink, marginBottom: 2 } }, c.name),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.6, color: t.ink } }, (typeof transShow === "function" ? transShow(c.text) : c.text))));
      }));
  }
  // 别处（比如几个人各在各的手机上一起开一场）借用这几样：单机这边自己也用的同一份
  window.DebateShared = { modeRules: modeRules, debaterCard: debaterCard, genTurn: genTurn, pickSide: pickSide, genSideLine: genSideLine, genAfterword: genAfterword, genResult: genResult, drawTopics: drawTopics, fullTranscript: fullTranscript,
    TurnCard: DebTurnCard, SideBlock: DebSideBlock, VerdictBoard: DebVerdictBoard, Closings: DebClosings, Stage: DebStage, RoundTag: DebRoundTag };

  // ============================================================
  // 顶层：落地页（存档列表 + 发起）
  // ============================================================
  function Debate(props) {
    const t = useTheme();
    const [saves, setSaves] = useState(loadSaves);
    const [view, setView] = useState(() => (typeof takeOpenSub === "function" && takeOpenSub("debate", ["setup"])) || "home"); // "home" | "setup" | <sessionId>
    const persist = list => { if (saveSaves(list)) { setSaves(list); return true; } props.toast && props.toast("这次没保存成功，原存档还在"); return false; };
    const patchSession = (id, patch) => {
      const list = loadSaves().map(s => s.id === id ? Object.assign({}, s, typeof patch === "function" ? patch(s) : patch) : s);
      persist(list);
    };
    const delSession = id => requestAppConfirm("删掉这一场？", "删除后不能恢复。", () => { if (persist(loadSaves().filter(s => s.id !== id)) && view === id) setView("home"); }, "删除");
    // 长按删除（onContextMenu 在手机上不触发，得自己起计时器）
    const lpTimer = useRef(null), lpFired = useRef(false);
    const cancelLP = () => { if (lpTimer.current) { clearTimeout(lpTimer.current); lpTimer.current = null; } };
    const startLP = id => { lpFired.current = false; cancelLP(); lpTimer.current = setTimeout(() => { lpFired.current = true; delSession(id); }, 500); };

    // 上台那一栏和台上查头像／人设用的名单：她自己的人＋配角（stageNpcs）。场边那份名单不动，配角不当看客
    const stageChars = (props.characters || []).concat((props.stageNpcs || []).filter(n => !(props.characters || []).some(c => c.id === n.id)));
    if (view === "setup") {
      return h(Setup, {
        active: props.active, characters: stageChars, crowdChars: props.crowdChars, seatNpcs: props.stageNpcs, profile: props.profile, worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
        onCancel: () => setView("home"),
        onCreate: session => { persist([session].concat(loadSaves())); setView(session.id); }
      });
    }
    if (view !== "home") {
      const s = saves.find(x => x.id === view);
      if (!s) { setView("home"); return null; }
      return h(Arena, {
        session: s, active: props.active, characters: stageChars, crowdChars: props.crowdChars, seatNpcs: props.stageNpcs, npcFor: props.npcFor, groups: props.groups, profile: props.profile, worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
        onShareToChat: props.onShareToChat, onShareToGroup: props.onShareToGroup,
        onBack: () => { setSaves(loadSaves()); setView("home"); },
        onPatch: patch => patchSession(s.id, patch),
        onCreate: session => { persist([session].concat(loadSaves())); setView(session.id); }
      });
    }

    // 落地页：每一场是一张【场次单】——左边一条模式色的边条，
    // 判完的那场右上角盖一枚胜者印章（歪着盖的那种，不是又一个圆角徽章）。
    // ── 一叠战报（v62.65 重做）───────────────────────────────────────
    // 审美审计 2026-09-04：这一页是「左 4px 色条卡的通用列表，只有那枚『胜』章不通用」。
    // 有意思的是：**这个 app 的语言早就有了**——擂台本身（台面线、台裙、挂绳、
    // 立场牌、吊着的记分牌）是全库为数不多判【合格】的页面之一。
    // 缺的不是发明一套新的，是让列表跟那座台子长在一起。
    // 所以一场存档＝**一张贴在台边的战报**：顶上一道台面线（模式色，3px，
    // 跟台上那条同一个做法），方角、纸色，「胜」章照旧歪着盖上去。
    const arenaFloor = (typeof pageSkin === "function")
      ? pageSkin("cloth", t, { strength: .55, corner: false }) : { background: t.bg };
    return h("div", { className: "h-full flex flex-col", style: arenaFloor, "data-wk": "debpage" },
      h(Head, { zh: "擂台", onBack: props.onBack, bg: "transparent" }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-8" },
        // 「摆一场擂台」＝在场地上支起一块空台面：上面那道线是台面，下面是台裙。
        // 虚线圆角按钮是通用「新建」，跟擂台没有关系。
        h("button", {
          onClick: () => { if (!props.characters.length) { props.toast && props.toast("先去『人格档案馆』建个角色"); return; } setView("setup"); },
          className: "w-full active:opacity-70",
          style: {
            display: "block", padding: "16px 0 20px", margin: "4px 0 20px",
            // 空台面：线要比有人的那几张淡——满黑的一道 3px 看着是分隔线不是台子
            borderTop: "3px solid " + t.fog, borderRadius: 0,
            background: "linear-gradient(180deg,rgba(38,34,28,.05),transparent 78%)",
            fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", letterSpacing: ".08em", color: t.sub
          }, "data-wk": "debpagebtn", "data-part": "1"
        }, "摆一场擂台"),
        saves.length === 0
          ? h("div", { style: { textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.8, paddingTop: 40, whiteSpace: "pre-line" } }, "台子还空着。\n挑两三个人，给一句话，看他们怎么吵。")
          : h("div", { style: { display: "flex", flexDirection: "column", gap: 14 } },
            saves.slice().sort((a, b) => (b.lastTs || 0) - (a.lastTs || 0)).map(s => {
              const names = s.parts.filter(p => p.kind === "char").map(p => p.name).join("  ·  ");
              const ended = s.status === "ended";
              const modeInk = s.mode === "free" ? "#8a6d3b" : t.tint;
              return h("div", {
                key: s.id,
                onClick: () => { if (lpFired.current) { lpFired.current = false; return; } setView(s.id); },
                onContextMenu: e => { e.preventDefault(); delSession(s.id); },
                onTouchStart: () => startLP(s.id), onTouchEnd: cancelLP, onTouchMove: cancelLP, onTouchCancel: cancelLP,
                onMouseDown: () => startLP(s.id), onMouseUp: cancelLP, onMouseLeave: cancelLP,
                className: "active:opacity-70",
                // 台面线在顶上（3px，模式色），线下是台裙那一片渐深——跟台上同一个做法
                style: { position: "relative", cursor: "pointer", borderRadius: 0,
                  borderTop: "3px solid " + modeInk, padding: "12px 13px 15px",
                  background: "linear-gradient(180deg,rgba(255,255,255,.52),rgba(255,255,255,.20) 62%,transparent)" }, "data-wk": "debpage", "data-part": "r2"
              },
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", letterSpacing: 2, color: modeInk, marginBottom: 5 } }, s.mode === "free" ? "随便吵" : "讲道理"),
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16.5px * var(--app-fs, 1))", lineHeight: 1.35, color: t.ink, marginBottom: 6, paddingRight: ended ? 74 : 0 } }, s.topic),
                h("div", { className: "flex items-baseline", style: { gap: 8 } },
                  h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, minWidth: 0 } }, names),
                  h("span", { style: { flex: 1 } }),
                  h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } },
                    ended ? "共 " + ((s.rounds || []).length || 1) + " 回合" : "第 " + ((s.rounds || []).length || 1) + " 回合进行中")),
                // 判完的那一场：歪着盖上去的一枚章（这一件本来就是对的，原样留着）
                (ended && s.verdict) ? h("div", { style: { position: "absolute", right: 8, top: 12, transform: "rotate(-9deg)", border: "1.5px solid " + t.accent, color: t.accent, borderRadius: 4, padding: "3px 7px", textAlign: "center", maxWidth: 78, background: "rgba(255,255,255,.5)" } },
                  h("div", { style: { fontFamily: F_BODY, fontSize: "calc(8px * var(--app-fs, 1))", letterSpacing: 2 } }, "胜"),
                  h("div", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.2, marginTop: 1 } }, s.verdict.winner)) : null
              );
            })),
        saves.length > 0 ? h("div", { style: { marginTop: 16, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog } }, "长按可删除存档") : null
      ));
  }

  // ============================================================
  // 发起设置
  // ============================================================
  function Setup(props) {
    const t = useTheme();
    // 报名表也站在同一块场地上（v62.65）：这个 app 的语言早就有了，
    // 别的页面不该还悬在米白上。
    const arenaFloor = (typeof pageSkin === "function")
      ? pageSkin("cloth", t, { strength: .55, corner: false }) : { background: t.bg };
    const [topic, setTopic] = useState("");
    const [picked, setPicked] = useState([]); // charId[]
    const [mode, setMode] = useState("serious"); // serious | free
    const [winCond, setWinCond] = useState("");
    const [inject, setInject] = useState(false);
    // 旁观：她不上台，纯看他们吵（她 2026-09-01：「再加一个把我去除的功能纯看他们吵」）
    const [watchOnly, setWatchOnly] = useState(false);
    // 裁判：没上台的某一位（不请人＝照旧是没有脸的那位）
    const [judgeId, setJudgeId] = useState("");
    // 台下坐谁（她 2026-10-09）：没挑＝照旧自动拉没上台的那几位（至多 6）；挑了就只坐她挑的
    const [benchIds, setBenchIds] = useState([]);
    // 裁判和台下也能挑配角（她 2026-10-10）：她自己的人在前，配角接在后面；场边自动名单照旧不收配角，只有挑了才坐
    const seatPool = (props.crowdChars || []).concat((props.seatNpcs || []).filter(n => !(props.crowdChars || []).some(c => c.id === n.id)));
    const benchPool = seatPool.filter(c => c && !picked.includes(c.id) && c.id !== judgeId);
    useEffect(() => { setBenchIds(b => b.filter(id => !picked.includes(id) && id !== judgeId)); }, [picked, judgeId]);
    const toggleBench = id => setBenchIds(b => b.includes(id) ? b.filter(x => x !== id) : (b.length >= 6 ? (props.toast && props.toast("台下最多坐 6 个"), b) : b.concat(id)));
    // 台下拉几个路人（0＝不拉，照旧只有她自己的人）
    const [crowdN, setCrowdN] = useState(0);
    const [starting, setStarting] = useState(false);
    // 抽题（她 2026-10-09）：从上台这几个人跟她最近的事里现编三道
    const [drawn, setDrawn] = useState([]);
    const [drawing, setDrawing] = useState(false);
    const draw = async () => {
      if (drawing) return;
      if (!picked.length) { props.toast && props.toast("先挑上台的人，题从你们的事里出"); return; }
      setDrawing(true);
      try {
        const chars = picked.map(id => props.characters.find(c => c.id === id)).filter(Boolean);
        const list = await drawTopics(props.active, chars, (props.profile && props.profile.name) || "我");
        if (!list.length) props.toast && props.toast("这次没抽出来，再抽一次"); else setDrawn(list);
      } catch (e) { props.toast && props.toast("抽题失败：" + (e.message || "重试")); }
      setDrawing(false);
    };
    // 能当裁判的：场边那批人里没被拉上台的（言秋不当看客，也就不当裁判——场边名单已经把TA滤掉了）
    const judgePool = (props.crowdChars ? seatPool : (props.characters || [])).filter(c => c && !picked.includes(c.id));
    useEffect(() => { if (judgeId && picked.includes(judgeId)) setJudgeId(""); }, [picked, judgeId]);
    useEffect(() => { if (judgeId === "__me__" && !watchOnly) setJudgeId(""); }, [watchOnly, judgeId]);

    const toggle = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : (p.length >= 3 ? (props.toast && props.toast("台上最多站 3 个"), p) : p.concat(id)));

    const start = async () => {
      if (!topic.trim()) { props.toast && props.toast("先写要吵的那件事"); return; }
      if (!picked.length) { props.toast && props.toast("至少拉 1 个人上台"); return; }
      // 旁观局你不上台，台上只剩一个人就没得吵了
      if (watchOnly && picked.length < 2) { props.toast && props.toast("你不上台的话，台上得有两个人才吵得起来"); return; }
      setStarting(true);
      try {
        const chars = picked.map(id => props.characters.find(c => c.id === id)).filter(Boolean);
        const uName = (props.profile && props.profile.name) || "我";
        const routedLore = props.worldbookFor ? props.worldbookFor(picked, topic.trim()) : props.worldbook;
        const assigned = await assignStances(props.active, routedLore, topic.trim(), chars, mode === "free", crowdN);
        // 参赛者结构（含我）
        const parts = chars.map((c, i) => ({
          kind: "char", id: c.id, name: c.name, persona: c.persona || "",
          // 配角上台：记下TA是谁身边的人、认不认识她——配角不像她自己的人那样天然认识她
          npcOf: c.npc ? (((props.characters || []).find(x => x.id === c.ownerId) || {}).name || (c.ownerId === "me" ? "她" : "")) : "", knowsUser: c.npc ? !!(c.knowsUser || c.ownerId === "me") : true,
          stance: assigned.byName[c.name] || "自行把握", color: SIDE_COLORS[i % SIDE_COLORS.length],
          injection: inject ? recentChatSnippet(c.id, uName, c.name) : ""
        }));
        const me = { kind: "me", id: "__me__", name: uName, stance: "", color: ME_COLOR };
        // 旁观局：台上没有「我」这一位，也就不用选边、不用等我先说
        const watch = !!watchOnly;
        // 我固定每轮第一个发言；角色发言顺序：多人=乱序，1v1=就那一个。parts 里我排最前（台上榜也我在先）
        const order = shuffle(chars).map(c => ({ kind: "char", id: c.id }));
        const jc = judgeId && judgeId !== "__me__" ? judgePool.find(c => c.id === judgeId) : null;
        // 「我自己」只在她不上台时能选：上了台又当裁判就是自己判自己
        const judge = judgeId === "__me__" && watchOnly ? { id: "__me__", name: uName, me: true } : jc ? { id: jc.id, name: jc.name, persona: (jc.persona || "") + (jc.npc && !(jc.knowsUser || jc.ownerId === "me") ? "\n（TA是配角，本来不认识 " + uName + "，今天头一回打交道——别装熟）" : "") } : null;
        const session = {
          id: "db_" + Date.now(), topic: topic.trim(), mode: mode,
          winCond: mode === "free" ? (winCond.trim() || "") : "",
          spectate: watch,
          judge: judge,
          crowd: assigned.crowd || [],
          inject: inject,   // 场边那几位也要照这个开关决定给不给「平时怎么说话」（老存档没有＝不给）
          benchIds: benchIds.slice(),   // 空＝台下不坐自己人（只有路人，或者谁都没有）
          parts: watch ? parts : [me].concat(parts), order: order,
          myOptions: watch ? [] : assigned.myOptions, mySet: watch,
          rounds: [{ turns: [], audience: [], myDone: false, gen: false }],
          status: "ongoing", verdict: null, closings: [], createdTs: Date.now(), lastTs: Date.now()
        };
        props.onCreate(session);
      } catch (e) { props.toast && props.toast("开场失败：" + (e.message || "重试")); setStarting(false); }
    };

    const field = { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 11, padding: "11px 13px", width: "100%", outline: "none" };
    // 每一栏的抬头也压一道【台面线】：跟台上那条、跟存档列表上那条同一个做法。
    // 粗体小灰字是任何表单的 label，那道线才是这个 app 的话。
    const label = { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", fontWeight: 700, color: t.sub, marginBottom: 8, letterSpacing: .3,
      borderTop: "3px solid " + t.line, paddingTop: 9, marginTop: 4 };

    return h("div", { className: "h-full flex flex-col", style: arenaFloor, "data-wk": "debsetup" },
      h(Head, { zh: "摆台子", onBack: props.onCancel, bg: "transparent" }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-32" },
        // 题目
        h("div", { style: label }, "今天台上吵什么"),
        h("textarea", { "data-wk": "textarea", value: topic, onChange: e => setTopic(e.target.value), placeholder: "例：该不该为爱情放弃事业 / 咖啡还是茶 / 先有鸡还是先有蛋…", rows: 2, style: Object.assign({}, field, { resize: "none", marginBottom: 8 }), "data-wk": "debsetuptext", "data-part": "例：该不该为爱情放弃事业" }),
        h("div", { "data-wk": "debdraw", style: { marginBottom: 20 } },
          h("button", { onClick: draw, disabled: drawing, className: "active:opacity-60", "data-wk": "debdrawbtn",
            style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 40, color: t.sub, background: t.bg2, border: "1px dashed " + t.line, borderRadius: 999, padding: "6px 14px" } },
            drawing ? "正在从你们的事里找…" : (drawn.length ? "再抽一次" : "从你们的事里抽一题")),
          drawn.length ? h("div", { style: { display: "flex", flexDirection: "column", gap: 6, marginTop: 8 } }, drawn.map((x, i) =>
            h("button", { key: i, onClick: () => setTopic(x), className: "active:opacity-60 text-left", "data-wk": "debdrawpick", "data-on": topic === x ? "1" : "0",
              style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.55, minHeight: 40, color: t.ink, background: topic === x ? t.accent + "18" : t.bg2, border: "1px solid " + (topic === x ? t.accent : t.line), borderRadius: 10, padding: "8px 12px" } }, x))) : null),
        // 选角色
        h("div", { style: label }, "上台的人（选 1 个＝和你 1v1；2~3 个＝一台子人一起吵）"),
        h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 } },
          props.characters.length === 0 ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog } }, "还没有角色") :
            props.characters.map(c => {
              const on = picked.includes(c.id);
              return h("button", { key: c.id, onClick: () => toggle(c.id), className: "active:opacity-70",
                style: { display: "flex", alignItems: "center", gap: 6, padding: "6px 11px 6px 6px", borderRadius: 999, border: "1.5px solid " + (on ? t.accent : t.line), background: on ? t.accent + "18" : t.bg2 }, "data-wk": "debsetup", "data-part": "r2", "data-on": on ? "1" : "0" },
                h(Avatar, { character: c, size: 22, radius: 999 }),
                h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: on ? t.accent : t.ink, fontWeight: on ? 700 : 400 } }, c.name),
                c.npc ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog } }, "配角") : null);
            })),
        // 裁判（她 2026-09-23）：请一位没上台的人来判——TA有偏心，台上的人可以冲TA去
        judgePool.length ? h("div", { style: label }, "谁来当裁判") : null,
        judgePool.length ? h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 } },
          [{ id: "", name: "不请人" }].concat(watchOnly ? [{ id: "__me__", name: "我自己" }] : []).concat(judgePool).map(c => {
            const on = judgeId === c.id;
            return h("button", { key: c.id || "none", onClick: () => setJudgeId(c.id), className: "active:opacity-70",
              style: { display: "flex", alignItems: "center", gap: 6, padding: c.id ? "6px 11px 6px 6px" : "6px 12px", minHeight: 36, borderRadius: 999, border: "1.5px solid " + (on ? t.accent : t.line), background: on ? t.accent + "18" : t.bg2 }, "data-wk": "debsetup", "data-part": "r3", "data-on": on ? "1" : "0" },
              c.id ? h(Avatar, { character: c, size: 22, radius: 999 }) : null,
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: on ? t.accent : t.ink, fontWeight: on ? 700 : 400 } }, c.name));
          })) : null,
        benchPool.length ? h("div", { style: label }, "台下坐谁（不挑＝不坐自己人）") : null,
        benchPool.length ? h("div", { "data-wk": "debbench", style: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 } },
          benchPool.map(c => {
            const on = benchIds.includes(c.id);
            return h("button", { key: c.id, onClick: () => toggleBench(c.id), className: "active:opacity-70", "data-wk": "debbenchpick", "data-on": on ? "1" : "0",
              style: { display: "flex", alignItems: "center", gap: 6, padding: "6px 11px 6px 6px", minHeight: 40, borderRadius: 999, border: "1.5px solid " + (on ? t.accent : t.line), background: on ? t.accent + "18" : t.bg2 } },
              h(Avatar, { character: c, size: 22, radius: 999 }),
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: on ? t.accent : t.ink, fontWeight: on ? 700 : 400 } }, c.name));
          })) : null,
        // 路人（她 2026-09-23）：几个这个世界里的普通人站在台下，各带一个看法、会投票
        h("div", { style: label }, "台下再拉几个路人"),
        h("div", { style: { display: "flex", gap: 8, marginBottom: 20 } },
          [[0, "不拉"], [2, "2 个"], [4, "4 个"]].map(o =>
            h("button", { key: o[0], onClick: () => setCrowdN(o[0]), className: "active:opacity-70 flex-1",
              style: { minHeight: 40, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: crowdN === o[0] ? 700 : 400, color: crowdN === o[0] ? t.accent : t.ink,
                borderRadius: 11, border: "1.5px solid " + (crowdN === o[0] ? t.accent : t.line), background: crowdN === o[0] ? t.accent + "12" : t.bg2 }, "data-wk": "debsetupbtn", "data-part": "1" }, o[1]))),
        // 模式
        h("div", { style: label }, "模式"),
        h("div", { style: { display: "flex", gap: 8, marginBottom: mode === "free" ? 14 : 20 } },
          [["serious", "讲道理", "维持人设，正经论辩"], ["free", "随便吵", "允许按人设跑题发散"]].map(m =>
            h("button", { key: m[0], onClick: () => setMode(m[0]), className: "active:opacity-70 flex-1",
              style: { textAlign: "left", padding: "11px 13px", borderRadius: 11, border: "1.5px solid " + (mode === m[0] ? t.accent : t.line), background: mode === m[0] ? t.accent + "12" : t.bg2 }, "data-wk": "debsetupbtn", "data-part": "2" },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", fontWeight: 700, color: mode === m[0] ? t.accent : t.ink } }, m[1]),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 2 } }, m[2])))),
        // 放飞：获胜条件（可自定；留空则结算时系统临场定，不额外花 API）
        mode === "free" ? h("div", { style: { marginBottom: 20 } },
          h("div", { style: label }, "怎么算赢（可自定，留空＝收台时临场定）"),
          h("textarea", { "data-wk": "textarea", value: winCond, onChange: e => setWinCond(e.target.value), placeholder: "例：谁先把对方逗笑 / 谁成功把话题带跑偏…（不填也行，结算时系统会定标准）", rows: 2, style: Object.assign({}, field, { resize: "none" }), "data-wk": "debsetuptext", "data-part": "例：谁先把对方逗笑 / " })) : null,
        // 我上不上台
        h("button", { onClick: () => setWatchOnly(v => !v), className: "active:opacity-70",
          style: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "11px 13px", borderRadius: 11, border: "1px solid " + t.line, background: t.bg2, marginBottom: 10 }, "data-wk": "debsetupbtn", "data-part": "3" },
          h("div", { style: { width: 38, height: 22, borderRadius: 999, background: watchOnly ? t.accent : t.line, position: "relative", transition: "background .15s", flexShrink: 0 } },
            h("div", { "data-wk": "block", style: { width: 18, height: 18, borderRadius: 999, background: "#fff", position: "absolute", top: 2, left: watchOnly ? 18 : 2, transition: "left .15s", boxShadow: "0 1px 3px rgba(0,0,0,.25)" } })),
          h("div", { style: { textAlign: "left" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink } }, "我不上台，纯看他们吵"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 1 } }, "开了就不用你先开口，台上至少要两个人"))),
        // 注入聊天
        h("button", { onClick: () => setInject(v => !v), className: "active:opacity-70",
          style: { display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "11px 13px", borderRadius: 11, border: "1px solid " + t.line, background: t.bg2, marginBottom: 4 }, "data-wk": "debsetupbtn", "data-part": "4" },
          h("div", { style: { width: 38, height: 22, borderRadius: 999, background: inject ? t.accent : t.line, position: "relative", transition: "background .15s", flexShrink: 0 } },
            h("div", { "data-wk": "block", style: { width: 18, height: 18, borderRadius: 999, background: "#fff", position: "absolute", top: 2, left: inject ? 18 : 2, transition: "left .15s", boxShadow: "0 1px 3px rgba(0,0,0,.25)" } })),
          h("div", { style: { textAlign: "left" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink } }, "注入你俩最近的聊天"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 1 } }, "只当语气/近况参考，下了台什么都不写回记忆"))),
      ),
      // 底部开始
      h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "12px 20px calc(12px + env(safe-area-inset-bottom) * 0.4)", background: "linear-gradient(to top," + t.bg + " 70%,transparent)" } },
        h("button", { onClick: start, disabled: starting, className: "w-full active:opacity-80",
          style: { fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: starting ? t.fog : t.accent, borderRadius: 13, padding: "13px 0" }, "data-wk": "debsetupbtn", "data-part": "5" },
          starting ? "正在给各人排立场…" : "上台")));
  }

  // ============================================================
  // 擂台
  // ============================================================
  function Arena(props) {
    const t = useTheme();
    const s = props.session;
    const uName = (props.profile && props.profile.name) || "我";
    // 我在擂台上的头像：用真实资料卡头像，没有再退回底色首字
    const meAv = { name: uName, avatarImage: props.profile && props.profile.avatarImage, avatarEmoji: props.profile && props.profile.avatarEmoji, color: (props.profile && props.profile.color) || ME_COLOR };
    const [busy, setBusy] = useState(false);
    const [phaseMsg, setPhaseMsg] = useState("");
    const [draft, setDraft] = useState("");
    const [sideDraft, setSideDraft] = useState(null); // 自定义立场的就地输入（原生 prompt 同样会被 PWA 吞掉）
    const [shareOpen, setShareOpen] = useState(false); // 把这一场发给谁
    // 纸条：这一轮开吵前递给台上某一位，只有TA看得到（null＝没在写）
    const [slipTo, setSlipTo] = useState(null);
    const [slipText, setSlipText] = useState("");
    const [judgeDraft, setJudgeDraft] = useState("");      // 她当裁判时这一轮的判语
    const [verdictAsk, setVerdictAsk] = useState(null);    // 她当裁判、收台时：{ winner, reason }
    // 台上有没有人开过口——「牌子要不要收上去」和「有没有东西可分享」问的是同一件事，别写两遍
    const spoke = function (sess) {
      return (((sess && sess.rounds) || [])).some(function (r) { return (r.turns || []).some(function (x) { return x && !x.skipped && x.text; }); });
    };
    // 立场牌放下来还是收上去。默认：还没人开口＝放下（这时你正需要看谁站哪边），
    // 台上一有人说话＝收成一条（这时你要看的是台上在说什么）。
    const [stageOpen, setStageOpen] = useState(function () { return !spoke(props.session); });
    const stageTouched = useRef(false);   // 她自己动过手之后，就不再替她收/放
    const feedRef = useRef(null);
    const dtp = typeof useTtsPlayer === "function" ? useTtsPlayer() : null; // 发言朗读（懒合成）
    const curRound = () => (s.rounds[s.rounds.length - 1] || { turns: [], audience: [] });

    // 新一回合出来：停在【这一回合的开头】，不是整页最底下（她 2026-09-23：「每一回合出来的都会跳到最下面
    //   还得重新往上翻」）。还在生成时照旧沉底，好看见那一行「…」。
    const roundsSeenRef = useRef((s.rounds || []).length);
    useEffect(() => {
      const el = feedRef.current; if (!el) return;
      const n = (s.rounds || []).length;
      if (n > roundsSeenRef.current) {
        roundsSeenRef.current = n;
        const head = el.querySelector('[data-round="' + (n - 1) + '"]');
        if (head) { el.scrollTop = Math.max(0, el.scrollTop + head.getBoundingClientRect().top - el.getBoundingClientRect().top - 8); return; }
      }
      roundsSeenRef.current = n;
      if (busy) el.scrollTop = el.scrollHeight;
    }, [s.rounds, busy, phaseMsg]);

    // 保存补丁：始终基于最新 session 做，避免闭包过期
    const patch = obj => props.onPatch(prev => Object.assign({}, prev, typeof obj === "function" ? obj(prev) : obj, { lastTs: Date.now() }));

    // 每轮阶段：我先发言(myDone) → 一次批量生成全部角色+未决争点(gen) → 下一轮
    const roundMyDone = r => !!(r && (r.myDone || (r.turns || []).some(x => x.who === "me")));
    const roundGen = r => !!(r && (r.gen || (r.audience && r.audience.length) || (r.turns || []).some(x => x.who === "char")));
    const cr = curRound();
    // 旁观局（她不上台）：没有「我先说」这一步，一按就直接让台上吵
    const watch = !!s.spectate;
    const myTurnNow = !watch && s.mySet && !roundMyDone(cr);   // 该我(固定先手)发言
    const needGen = (watch || roundMyDone(cr)) && !roundGen(cr); // 等这一次批量生成（失败可重试）
    const roundDone = (watch || roundMyDone(cr)) && roundGen(cr);
    const roundNo = s.rounds.length;
    const scopedWorldbook = function (extra) {
      const ids = (s.parts || []).filter(function (p) { return p.kind === "char"; }).map(function (p) { return p.id; });
      return props.worldbookFor ? props.worldbookFor(ids, [s.topic, prevTranscript(s), extra || ""].filter(Boolean).join("\n")) : props.worldbook;
    };

    // 一次调用批量生成【全部角色发言(按序) + 未决争点】
    const runGen = async (myText, skip) => {
      if (busy) return;   // 连点两下＝白花两次钱（她按次计费）
      setBusy(true); setPhaseMsg("台上依次接话、场边看着的人也想说两句…");
      try {
        const charParts = s.parts.filter(p => p.kind === "char");
        const orderedChars = (s.order || []).map(o => charParts.find(c => c.id === o.id)).filter(Boolean);
        const prior = (s.rounds || []).length > 1 ? s.rounds[s.rounds.length - 2] : null;
        const slip = slipTo && slipText.trim() ? { to: slipTo, text: slipText.trim() } : null;
        // 临时规矩：由代码掷要不要（大约三轮一次，上一轮刚立过就不立），内容由模型照这一场现编
        const ruleAsk = !(prior && prior.rule) && Math.random() < 0.35;
        const r = await genRound(props.active, { mode: s.mode, topic: s.topic }, uName, scopedWorldbook(myText), {
          chars: orderedChars.map(c => ({ name: c.name, id: c.id, persona: c.persona, stance: c.stance, color: c.color, injection: c.injection })),
          myText: skip ? "" : myText, transcript: prevTranscript(s), focus: prior && prior.focus, watch: watch,
          rule: prior && prior.rule, slip: slip, ruleAsk: ruleAsk,
          // 她是谁：整场只发一次，台上台下都看得到（身份不是往事，跟「记忆不互通」不冲突）
          mePersona: String((props.profile && props.profile.persona) || "").replace(/\s+/g, " ").slice(0, 900),
          // 场边＝她的角色里【没上台的那些】。至多摆 6 个进上下文（她按次计费）；
          // 各带一小段平时跟她怎么说话——不给的话TA只知道一个名字，开口就成了「人家小姑娘」
          // 裁判不在场边：TA判，不投票（自己投自己判就不叫裁判了）
          // 台下三拨人：她自己的人（至多 6）＋台上那几位身边的配角（至多 3，她 2026-09-23：
          // 「角色的 npc 也可以当台下，当他们的联系角色上场的时候」）＋开场捏好的路人。
          // 配角只在她【挑过】台下坐谁的新局里才进得来（老存档没有 benchIds，照旧只自动拉她自己的人）
          bench: (props.crowdChars || []).concat(Array.isArray(s.benchIds) ? (props.seatNpcs || []).filter(function (n) {
            return !(props.crowdChars || []).some(function (c) { return String(c.id) === String(n.id); });
          }) : []).filter(function (c) {
            // 她在摆台子时挑过台下坐谁，就只坐她挑的
            // 新局一律只坐她挑的（不挑＝一个都不坐，她 2026-10-09：「不选的话就不能纯路人吗」）；老存档没有这一栏，照旧自动拉
            if (Array.isArray(s.benchIds) && !s.benchIds.some(function (id) { return String(id) === String(c.id); })) return false;
            return !orderedChars.some(function (x) { return String(x.id) === String(c.id); })
              && !(s.judge && String(s.judge.id) === String(c.id));
          }).slice(0, 6).map(function (c) {
            return c.npc
              ? { id: c.id, name: c.name, persona: c.persona, kind: "npc", note: "配角；" + (c.knowsUser || c.ownerId === "me" ? "认识 " + uName : "不认识 " + uName) }
              : { id: c.id, name: c.name, persona: c.persona, kind: "char", injection: s.inject ? recentChatSnippet(c.id, uName, c.name) : "" };
          }).concat((props.npcFor ? props.npcFor(orderedChars.map(function (c) { return c.id; })) : []).filter(function (c) {
            return !(Array.isArray(s.benchIds) && s.benchIds.some(function (id) { return String(id) === String(c.id); }));
          }).slice(0, 3).map(function (c) {
            return { id: c.id, name: c.name, persona: c.persona, kind: "npc", note: c.note || "" };
          })).concat((s.crowd || []).map(function (x) {
            return { id: x.id, name: x.name, persona: x.who, kind: "passer", note: "开场偏向：" + (x.lean || "中立") };
          })),
          judge: s.judge ? (s.judge.me ? { name: uName, me: true } : { name: s.judge.name, persona: s.judge.persona, injection: s.inject ? recentChatSnippet(s.judge.id, uName, s.judge.name) : "" }) : null,
          voteHist: voteHistory(s)
        });
        patch(prev => {
          const rounds = prev.rounds.slice();
          const last = Object.assign({}, rounds[rounds.length - 1]);
          last.turns = last.turns.concat(r.turns.map(tn => ({ who: "char", id: tn.id, name: tn.name, stance: tn.stance, color: tn.color, text: tn.text, at: tn.at, yield: tn.yield || "", newStance: tn.newStance || "" })));
          if (slip) last.slip = slip;
          if (r.nextRule) last.rule = r.nextRule;
          last.focus = r.focus;
          last.side = r.side || [];
          last.votes = r.votes || [];
          last.call = r.call || "";
          last.audience = []; // 旧的台下弹幕字段：只为旧存档兼容，新局不再往里写
          last.gen = true;
          rounds[rounds.length - 1] = last;
          // 换了边的人：台前那块立场牌跟着换
          const sw = r.turns.filter(tn => tn.newStance);
          const parts = sw.length ? prev.parts.map(pp => { const x = sw.find(tn => tn.id === pp.id); return x ? Object.assign({}, pp, { stance: x.newStance }) : pp; }) : prev.parts;
          return { rounds: rounds, parts: parts };
        });
        if (slip) { setSlipTo(null); setSlipText(""); }
      } catch (e) { props.toast && props.toast("生成失败：" + (e.message || "重试")); }
      setBusy(false); setPhaseMsg("");
    };

    // 我先发言（或跳过）→ 立刻触发本轮批量生成
    const submitRound = async skip => {
      if (busy) return;
      const myText = skip ? "" : draft.trim();
      if (!skip && !myText) { props.toast && props.toast("说点什么，或者这轮不说"); return; }
      const mePart = s.parts.find(p => p.kind === "me") || { stance: "" };
      patch(prev => {
        const rounds = prev.rounds.slice();
        const last = Object.assign({}, rounds[rounds.length - 1]);
        last.turns = last.turns.concat([{ who: "me", id: "__me__", name: uName, stance: mePart.stance, color: ME_COLOR, skipped: skip, text: skip ? "（跳过了这一回合）" : myText }]);
        last.myDone = true;
        rounds[rounds.length - 1] = last;
        return { rounds: rounds };
      });
      setDraft("");
      await runGen(myText, skip);
    };

    // 生成失败后的重试：找回本轮我说的话再跑一次（旁观局本来就没有我这一句）
    const retryGen = () => { const t2 = (cr.turns || []).find(x => x.who === "me"); runGen(t2 && !t2.skipped ? t2.text : "", !!(watch || (t2 && t2.skipped))); };

    const nextRound = () => patch(prev => ({ rounds: (prev.rounds || []).concat([{ turns: [], audience: [], myDone: false, gen: false }]) }));

    // 我的立场未定 → 先选边
    const setMySide = st => patch(prev => {
      const parts = prev.parts.map(p => p.kind === "me" ? Object.assign({}, p, { stance: st }) : p);
      return { parts: parts, mySet: true };
    });

    // 结束判定
    // ⚠️不许用原生 confirm：iOS/PWA 里她勾一次「不再显示」就永久吞掉，
    //   这颗键从此按下去毫无反应（app.js 那层 requestAppConfirm 就是为这个立的）。
    const endDebate = () => (s.judge && s.judge.me) ? setVerdictAsk({ winner: "", reason: "" })
      : requestAppConfirm("收台，判胜负？", "判完这一场就结束了，不能再往下吵。", () => runEnd(null), "收台");
    const runEnd = async (myVerdict) => {
      if (busy) return;
      setVerdictAsk(null);
      setBusy(true); setPhaseMsg(myVerdict ? "你判完了，台上的人准备感言…" : "裁判合议、选手准备感言…");
      try {
        // 判定 + 各角色感言合并成一次调用（省一次 API）
        const r = await genResult(props.active, s, uName, myVerdict);
        patch({ status: "ended", verdict: { winner: r.winner, reason: r.reason, crux: r.crux, best: r.best }, closings: r.closings });
      } catch (e) { props.toast && props.toast("判定失败：" + (e.message || "重试")); }
      setBusy(false); setPhaseMsg("");
    };

    // 换边再战（她 2026-10-09）：同一个题目、同一拨人，立场挪一位再吵一场——两方就是对调，三四方就是轮一圈
    const rematch = () => {
      const ps = s.parts || [];
      const st = ps.map(p => p.stance || "");
      const moved = ps.map((p, i) => Object.assign({}, p, { stance: st[(i + st.length - 1) % st.length] }));
      props.onCreate && props.onCreate(Object.assign({}, s, {
        id: "db_" + Date.now(), parts: moved, mySet: true,
        rounds: [{ turns: [], audience: [], myDone: false, gen: false }],
        status: "ongoing", verdict: null, closings: [], createdTs: Date.now(), lastTs: Date.now(), rematchOf: s.id
      }));
    };
    // ---------- 渲染：结束态 ----------
    const ended = s.status === "ended";

    // ── 台子 ────────────────────────────────────────────────
    // 这个 app 在现实里是【一个搭起来的擂台】：台上几个人各站一边，脚下同一块台面；
    // 每人的立场牌挂在台前那道台裙上；台下黑压压一片人在起哄；台子上方吊着记分牌。
    // ⚠️判据（tabs-not-plain-pills.md）：一排头像＋一列左边带色条的卡片＋一个深色评论区，
    //   原样搬进任何一个 app 都成立——那就是没设计。下面每一样都得是【擂台才有的东西】。
    // ── 台子 ────────────────────────────────────────────────
    // ⚠️她 2026-09-01 截图（四个人那一局）：「显示不出来他们全部立场，而且占位太多
    //   看不到实际擂台了」。两件其实是同一件：立场牌【常驻】在顶上，
    //   于是长立场必须锁行数才不撑爆屏（＝看不全），锁了行数它还占掉大半屏（＝看不见台上）。
    //   真实的台子本来就不是这样：牌子开场放下来给你看一眼，看完就收上去，你才好看戏。
    //   所以牌子会【收起来】：还没人开口时自动放下（这时你正需要看谁站哪边），
    //   台上一有人说话就收成一条；点一下再放下来，放下来的时候【不锁行数】，立场给全。
    const tally = voteTally(s);
    const anyVotes = Object.keys(tally).length > 0;
    const stage = h(DebStage, { t: t, topic: s.topic, judge: s.judge ? s.judge.name : "", tally: tally, open: stageOpen,
      onToggle: function () { stageTouched.current = true; setStageOpen(function (v) { return !v; }); },
      parts: s.parts.map(function (p) { return { key: p.kind === "me" ? "me" : p.id, name: p.kind === "me" ? uName : p.name, color: p.color,
        stance: p.stance || (p.kind === "me" ? "还没选边" : ""), av: p.kind === "char" ? (props.characters.find(function (c) { return c.id === p.id; }) || { name: p.name }) : meAv }; }) });

    // ── 发言：台上那个人面前那块名牌，话写在牌子后面 ──────────
    // 不是聊天气泡，也不是左边一条色边的通用卡片。
    // ⚠️卡片里【不许再套一层 maxHeight 滚动】：一页里嵌一个 300px 的小滚动区，
    //   在手机上会跟整页抢手势（mobile-ui-layout §3 只允许一个主滚动容器）。长就让它长。
    const turnCard = function (tn, k) {
      const av = tn.who === "char" ? (props.characters.find(function (c) { return c.id === tn.id; }) || { name: tn.name }) : meAv;
      return h(DebTurnCard, { key: k, t: t, tn: tn, av: av, extra: (tn.who === "char" && dtp && typeof TtsDot === "function") ? h(TtsDot, { k: "dbt" + k, text: tn.text, spk: props.characters.find(function (c) { return c.id === tn.id; }), tp: dtp }) : null });
    };

    // ── 回合落点：未决争点 ──────────────────────────────────
    // 不再让一群自动捏造的路人在所有人说完之后排队点评；记录员只留一张没有人格的争点卡。
    // 它不是裁判，不判输赢，只把下一轮真正值得继续咬住的那处漏洞递回来。
    // 场边那一声（v60.41）
    // 形状不是弹幕、不是气泡：台子有个边，他们就贴在那条边外头。
    // 一条竖的台边线 + 本名 + 那句话，小字、靠左——**它是配角，不许比台上响**。
    const sideBlock = function (side, k) { return h(DebSideBlock, { key: "side" + k, t: t, list: side }); };
    // 台下这一轮的票（她 2026-09-23）。
    // 形状跟场边那一声同一条台边线——投票的就是那几位，别另起一块卡片抢台上的戏。
    // 先一行这一轮的票数（谁几票），下面每位一行：投给谁、什么来路、TA的理由。
    const voteBlock = function (votes, k) {
      const list = (votes || []).filter(function (v) { return v && v.for; });
      if (!list.length) return null;
      const count = {};
      list.forEach(function (v) { count[v.for] = (count[v.for] || 0) + 1; });
      const partOf = function (n) { return (s.parts || []).find(function (p) { return p.name === n; }); };
      return h("div", { key: "vote" + k, style: { margin: "0 2px 14px", paddingLeft: 12, borderLeft: "2px solid " + t.line }, "data-wk": "debarenapartof" },
        h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 10px", marginBottom: 6, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } },
          h("span", { style: { letterSpacing: 1 } }, "台下这一轮"),
          Object.keys(count).sort(function (a, b) { return count[b] - count[a]; }).map(function (n) {
            const pp = partOf(n);
            return h("span", { key: n, style: { color: (pp && pp.color) || t.ink, fontWeight: 700 }, "data-wk": "debarena", "data-part": "r5" }, n + " " + count[n] + " 票");
          })),
        // 理由默认收起（她 2026-10-09 点头：一轮六七条理由排一长串，台上在吵什么反倒要往下翻）：
        //   只露少见的那几种（被说动／交情／随手投／她自己那票），「这一轮说得好」那一片点开再看
        (function () {
          const row = function (v, i2) {
          return h("div", { key: i2, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.7, color: t.sub, marginTop: i2 ? 3 : 0 }, "data-wk": "debarena", "data-part": "r6" },
            h("span", { style: { fontWeight: 700, color: t.ink } }, v.name),
            h("span", { style: { color: t.fog } }, " 投 "),
            h("span", { style: { fontWeight: 700, color: ((partOf(v.for) || {}).color) || t.ink } }, v.for),
            v.why === "stay"
              ? h("span", { style: { color: t.fog } }, "（接着投）")
              : h(React.Fragment, null,
                // 「这一轮说得好」是常态，挂出来就是清一色一排（她 2026-09-23：「哈哈清一色的这一轮说得好」）——
                //   只有少见的那几种才挂标签，一挂就显眼
                h("span", { style: { color: t.fog } }, "　" + (v.why === "round" || v.why === "value" ? "" : (VOTE_WHY[v.why] || "") + " · ")),
                v.reason));
          };
          const loud = list.filter(function (v) { return v.me || (v.why && v.why !== "round" && v.why !== "value" && v.why !== "stay"); });
          const quiet = list.filter(function (v) { return loud.indexOf(v) < 0; });
          return h(React.Fragment, null, loud.map(row),
            quiet.length ? h("details", { "data-wk": "debvotemore", style: { marginTop: loud.length ? 4 : 0 } },
              h("summary", { style: { cursor: "pointer", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, minHeight: 28, display: "flex", alignItems: "center" } }, "其余 " + quiet.length + " 票的理由"),
              quiet.map(row)) : null);
        })());
    };
    // 裁判这一轮那一句：比场边响一点（TA是裁判），但仍然不比台上响
    // 观战时她自己也投一票：每轮一票，点别人就改投，再点一次撤回。
    //   票跟台下那些人的落在同一个 r.votes 里，所以下一轮台上的人、裁判、最后判定读到的实录和票数里都有她这一票。
    const myVoteBlock = function (r, k) {
      if (!watch || !r.gen || ended) return null;
      const names = (s.parts || []).filter(function (p) { return p.kind === "char"; }).map(function (p) { return p.name; });
      const mine = (r.votes || []).find(function (v) { return v && v.me; });
      const cast = function (n) {
        patch(function (prev) {
          const rounds = prev.rounds.slice(), one = Object.assign({}, rounds[k]);
          const rest = (one.votes || []).filter(function (v) { return !(v && v.me); });
          one.votes = mine && mine.for === n ? rest : rest.concat([{ name: uName, for: n, why: "me", reason: "", me: true }]);
          rounds[k] = one;
          return { rounds: rounds };
        });
      };
      return h("div", { "data-wk": "myvote", style: { margin: "8px 0 12px", padding: "10px 12px", border: "1px dashed " + t.line, borderRadius: 12 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, marginBottom: 7 } }, mine ? "你这一轮投给了「" + mine.for + "」，台上和裁判都会知道" : "这一轮你觉得谁说得好？"),
        h("div", { className: "flex flex-wrap", style: { gap: 6 } }, names.map(function (n) {
          const on = mine && mine.for === n;
          return h("button", { key: n, onClick: function () { cast(n); }, className: "active:opacity-60",
            style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 30, padding: "4px 12px", borderRadius: 999, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: on ? t.bg : t.ink }, "data-wk": "debarena", "data-part": "r7", "data-on": on ? "1" : "0" }, n);
        })));
    };
    // 她当裁判：每轮台上吵完，她写这一轮的判语（写了下一轮台上的人就读得到；空着也能接着吵）
    const meJudgeBlock = function (r, k) {
      if (!(s.judge && s.judge.me) || !r.gen || ended || r.call || k !== (s.rounds || []).length - 1) return null;
      return h("div", { "data-wk": "block", key: "mj" + k, "data-wk": "debmejudge", style: { margin: "0 2px 14px", padding: "10px 12px", background: t.bg2, border: "1px solid " + t.line, borderTop: "3px solid " + t.ink, borderRadius: "0 0 8px 8px" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: 2, color: t.fog, marginBottom: 6 } }, "你是裁判 · 这一轮你怎么判"),
        h("textarea", { "data-wk": "textarea", value: judgeDraft, onChange: function (e) { setJudgeDraft(e.target.value); }, rows: 2, placeholder: "写了台上的人下一轮就读得到；不写也能接着吵",
          style: { width: "100%", fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, background: t.bg, border: "1px solid " + t.line, borderRadius: 9, padding: "8px 10px", resize: "none", outline: "none" } }),
        h("div", { style: { display: "flex", justifyContent: "flex-end", marginTop: 6 } },
          h("button", { onClick: function () { const v = judgeDraft.trim(); if (!v) return; patch(function (prev) { const rounds = prev.rounds.slice(), one = Object.assign({}, rounds[k], { call: v }); rounds[k] = one; return { rounds: rounds }; }); setJudgeDraft(""); },
            className: "active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: 700, minHeight: 40, color: "#fff", background: t.ink, borderRadius: 10, padding: "6px 16px" } }, "判了")));
    };
    const callBlock = function (call, k) {
      if (!call || !s.judge) return null;
      const jc = s.judge.me ? meAv : ((props.characters || []).find(function (c) { return c.id === s.judge.id; }) || { name: s.judge.name });
      return h("div", { "data-wk": "block", key: "call" + k, style: { display: "flex", gap: 8, alignItems: "flex-start", margin: "0 2px 14px", padding: "8px 10px", background: t.bg2, border: "1px solid " + t.line, borderTop: "3px solid " + t.ink, borderRadius: "0 0 8px 8px" }, "data-wk": "debarena", "data-part": "r8" },
        h(Avatar, { character: jc, size: 20, radius: 999 }),
        h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.7, color: t.ink } },
          h("span", { style: { fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 2, color: t.fog, marginRight: 6 } }, "裁判"),
          h("span", { style: { fontWeight: 700, marginRight: 4 } }, s.judge.name + "："), call));
    };
    // 这一轮没吵拢的那个分歧（v60.41 降级）
    // v60.26 把它做成一张带字距标签的卡摆在正文里，还附一句「下一轮可追问」——
    // 前者比台上还抢眼、后者替她想好了下一句该问什么。分歧本身有用（下一轮才接得住），
    // 但它是【给下一轮看的一行注脚】，不是这一页的主角。
    const focusBlock = function (focus, k) {
      const issue = focus && focus.issue;
      if (!issue) return null;
      return h("div", { key: "focus" + k, style: { margin: "0 2px 16px", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.7, color: t.fog }, "data-wk": "debarenafocusblock" },
        h("span", { style: { letterSpacing: 1 } }, "还没吵拢的是——"), issue);
    };

    // 临时规矩：这一轮末尾立的，只管下一轮
    const ruleBlock = function (rule, k) {
      if (!rule) return null;
      return h("div", { key: "rule" + k, "data-wk": "debrule", style: { margin: "0 2px 16px", padding: "9px 12px", border: "1.5px dashed " + t.ink, borderRadius: 10, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.7, color: t.ink } },
        h("div", { style: { fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 2, color: t.fog, marginBottom: 3 } }, (s.judge && !s.judge.me ? s.judge.name + " 立的" : "") + "下一轮的临时规矩"), rule);
    };
    // 她递过的纸条：只有她和收纸条的那位知道，记在这一轮底下
    const slipBlock = function (slip, k) {
      if (!slip || !slip.text) return null;
      return h("div", { key: "slip" + k, "data-wk": "debslip", style: { margin: "0 2px 14px", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.65, color: t.fog } },
        "你这一轮递给 " + slip.to + " 的纸条：", h("span", { style: { color: t.sub } }, (typeof transShow === "function" ? transShow(slip.text) : slip.text)));
    };
    // 递纸条：开吵前写给台上某一位
    const stageNames = (s.parts || []).filter(function (p) { return p.kind === "char"; }).map(function (p) { return p.name; });
    const slipBar = (!ended && !busy && (myTurnNow || (watch && needGen))) ? (slipTo === null
      ? h("div", { style: { display: "flex", justifyContent: "flex-end", marginBottom: 8 } },
          h("button", { onClick: function () { setSlipTo(stageNames[0] || ""); }, className: "active:opacity-60", "data-wk": "debslipbtn",
            style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", minHeight: 40, color: t.sub, background: t.bg2, border: "1px dashed " + t.line, borderRadius: 999, padding: "6px 14px" } }, "递纸条"))
      : h("div", { "data-wk": "debslipedit", style: { marginBottom: 8, padding: "9px 10px", background: t.bg2, border: "1px dashed " + t.line, borderRadius: 12 } },
          h("div", { className: "flex flex-wrap items-center", style: { gap: 6, marginBottom: 7 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.fog } }, "偷偷递给"),
            stageNames.map(function (n) { const on = slipTo === n; return h("button", { key: n, onClick: function () { setSlipTo(n); }, className: "active:opacity-60",
              style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 40, padding: "4px 12px", borderRadius: 999, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: on ? t.bg : t.ink } }, n); })),
          h("div", { style: { display: "flex", gap: 6 } },
            h("input", { "data-wk": "input", value: slipText, onChange: function (e) { setSlipText(e.target.value); }, placeholder: "只有TA看得到，别人不知道", style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg, border: "1px solid " + t.line, borderRadius: 9, padding: "8px 10px", outline: "none" } }),
            h("button", { onClick: function () { setSlipTo(null); setSlipText(""); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 40, color: t.sub, padding: "0 10px" } }, "不递了")),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 5 } }, slipText.trim() ? "这一轮开吵时递过去" : "写好就行，开吵时一起递过去"))) : null;

    // 旧存档不删数据：原来的台下弹幕默认折叠，不再占据新玩法的主流程。
    const legacyAudience = function (crowd, k) {
      if (!crowd || !crowd.length) return null;
      return h("details", { key: "legacy" + k, style: { margin: "2px 2px 16px", borderTop: "1px solid " + t.line, borderBottom: "1px solid " + t.line, padding: "8px 4px" }, "data-wk": "debarenalegacyaudience" },
        h("summary", { style: { cursor: "pointer", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, letterSpacing: 1 } }, "旧看台记录 · " + crowd.length + " 条"),
        h("div", { style: { padding: "8px 4px 2px" } }, crowd.map(function (c, i) {
          return h("div", { key: i, style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.65, color: t.sub, marginBottom: 5 }, "data-wk": "debarena", "data-part": "r9" },
            h("span", { style: { fontWeight: 700 } }, c.name + "："), c.text);
        })));
    };

    // ── 把这一场发给谁 ──────────────────────────────────────
    // 她 2026-09-01：「既然这个是可以多人的，那就群和单聊都可以分享吧」。
    // 用居中框不用半窗：半窗上面糊着的那半屏是上一层，看着像没加载完（no-half-sheet.md）。
    const hasSomething = spoke(s);
    // 台上第一句话落下来的时候，牌子自己收上去（除非她已经自己动过手）。
    // 不做这一下的话，新开一局从头到尾牌子都放着，占掉的还是那半屏。
    useEffect(function () { if (!stageTouched.current && hasSomething) setStageOpen(false); }, [hasSomething]);
    const sharePanel = shareOpen && typeof CenterCard === "function" ? h(CenterCard, { onClose: function () { setShareOpen(false); }, maxWidth: 360, wk: "centercard" },
      h("div", { className: "shrink-0", style: { padding: "15px 17px 11px", borderBottom: "1px solid " + t.line } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(17px * var(--app-fs, 1))", color: t.ink } }, "把这一场发给谁"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 3 } },
          ended ? "题目、台上说的话、判词一起发过去" : "还没收台，发过去的是到这一回合为止的")),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "8px 12px 16px" } },
        (props.characters || []).filter(function (c) { return c && !c.npc; }).map(function (c) {
          return h("button", { key: c.id, onClick: function () { setShareOpen(false); props.onShareToChat && props.onShareToChat(s, c); },
            className: "w-full flex items-center gap-3 active:opacity-60", style: { padding: "9px 5px", minHeight: 46 }, "data-wk": "debarena", "data-part": "r10" },
            h(Avatar, { character: c, size: 32, radius: 999 }),
            h("span", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink } }, c.remark || c.name));
        }),
        (props.groups || []).length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 2, color: t.fog, margin: "12px 5px 4px" } }, "群 聊") : null,
        (props.groups || []).map(function (g) {
          return h("button", { key: g.id, onClick: function () { setShareOpen(false); props.onShareToGroup && props.onShareToGroup(s, g); },
            className: "w-full flex items-center gap-3 active:opacity-60", style: { padding: "9px 5px", minHeight: 46 }, "data-wk": "debarena", "data-part": "r11" },
            h("div", { style: { width: 32, height: 32, borderRadius: 10, background: t.line, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, flexShrink: 0 } }, String((g.memberIds || []).length || "群")),
            h("span", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink } }, g.name));
        }),
        (!(props.characters || []).filter(function (c) { return c && !c.npc; }).length && !(props.groups || []).length)
          ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, padding: "18px 5px", textAlign: "center" } }, "还没有可以发过去的人") : null)) : null;

    // 台子以外那一片也得是场地（v62.65 审计：「页底仍是米白，台子以外没有场地」）
    const arenaFloor2 = (typeof pageSkin === "function")
      ? pageSkin("cloth", t, { strength: .55, corner: false }) : { background: t.bg };
    return h("div", { "data-wk": "debarena", "data-part": "r12", className: "h-full flex flex-col", style: arenaFloor2 },
      // 头
      // ⚠️底铺在外壳上了，顶栏就不能再自己刷一档平色——那样顶上会横着一条
      //   没盖住的带子（mobile-ui-layout.md §3.5）。
      h("div", { className: "shrink-0", style: { background: "transparent" } },
        // ⚠️顶栏自己吃刘海（mobile-ui-layout.md §1：顶栏自己吃 safe-area-inset-top，用公共 safeTop(px)）。
        //   这一条原来只写了 pt-4＝16px，在刘海屏上根本让不开——返回键和右边那两颗牌
        //   直接压在时钟和电量上（她 2026-09-01 截图：「这个返回键又太上了」）。
        //   ⚠️返回键还要有 40×40 的可点区：一个 19px 的图标点不着（§1 那套紧凑标题栏的标尺）。
        // ⚠️这一条【不换成公共 Head】：它没有标题，右边那几枚是「第几回合／已收台」这种
        //   赛况牌——换成标题栏就把赛况挤没了。挂点只加属性，长相一个像素没动。
        h("div", { "data-wk": "head", className: "flex items-center justify-between px-4 pb-2", style: { paddingTop: safeTop(10) } },
          h("button", { onClick: props.onBack, "aria-label": "返回", "data-wk": "headink", className: "active:opacity-50 flex items-center justify-center", style: { width: 40, height: 40, marginLeft: -8 } }, h(IArrow, { size: 19, color: t.ink, wk: "headink" })),
          h("div", { "data-wk": "headdim", style: { display: "flex", alignItems: "center", gap: 7 } },
            hasSomething ? h("button", { onClick: function () { setShareOpen(true); }, className: "active:opacity-60",
              style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", minHeight: 26, color: t.sub, border: "1px solid " + t.line, borderRadius: 7, padding: "3px 9px" }, "data-wk": "debarenabtn", "data-part": "2" }, "分享") : null,
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", letterSpacing: 1, fontWeight: 700, color: "#fff", background: s.mode === "free" ? "#8a6d3b" : t.tint, padding: "3px 9px", borderRadius: 4 } }, s.mode === "free" ? "随便吵" : "讲道理"),
            !ended ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub } }, "第 " + roundNo + " 回合") : h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.accent, padding: "2px 9px", borderRadius: 7 } }, "已收台"))),
        stage),
      // 正文
      h("div", { ref: feedRef, className: "flex-1 overflow-y-auto px-4 pt-3", style: { paddingBottom: ended ? 90 : 150 } },
        (s.rounds || []).map((r, ri2) => h("div", { key: ri2, "data-round": ri2 },
          // 回合牌：擂台边上挂的那块数字牌，不是一条 ── 标题 ── 分割线
          h("div", { style: { display: "flex", justifyContent: "center", margin: "8px 0 12px" } },
            h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(11.5px * var(--app-fs, 1))", letterSpacing: 2, color: t.sub, border: "1px solid " + t.line, borderTop: "3px solid " + t.ink, borderRadius: "0 0 4px 4px", padding: "4px 13px 5px", background: t.bg2 } }, "第 " + (ri2 + 1) + " 回合")),
          (r.turns || []).map(turnCard),
          sideBlock(r.side, ri2),
          voteBlock(r.votes, ri2),
          myVoteBlock(r, ri2),
          slipBlock(r.slip, ri2),
          callBlock(r.call, ri2),
          meJudgeBlock(r, ri2),
          focusBlock(r.focus, ri2),
          ruleBlock(r.rule, ri2),
          legacyAudience(r.audience, ri2))),
        busy ? h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, padding: "10px 0" } }, phaseMsg || "…") : null,
        // 结束态：判定 + 感言
        ended && s.verdict ? h("div", { style: { marginTop: 26, position: "relative" } },
          // 记分牌：吊在台子上方那块牌。两根吊绳往上接出去，牌子才是「吊着的」
          h("div", { "aria-hidden": "true", style: { position: "absolute", left: "26%", top: -18, width: 1, height: 18, background: t.line } }),
          h("div", { "aria-hidden": "true", style: { position: "absolute", right: "26%", top: -18, width: 1, height: 18, background: t.line } }),
          h(DebVerdictBoard, { t: t, v: s.verdict }),
          h(DebClosings, { t: t, list: (s.closings || []).filter(c => c.name !== uName).map(c => { const cp = s.parts.find(p => p.name === c.name && p.kind === "char");
            return { name: c.name, text: transShow(c.text), color: cp ? cp.color : "", av: cp ? (props.characters.find(x => x.id === cp.id) || { name: c.name }) : null }; }) })) : null),
      // 底部操作
      ended ? (props.onCreate && (s.parts || []).length >= 2 ? h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 16px calc(10px + env(safe-area-inset-bottom) * 0.4)", background: "linear-gradient(to top," + t.bg + " 78%,transparent)" } },
        h("button", { onClick: rematch, className: "w-full active:opacity-80", "data-wk": "debrematch",
          style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.ink, borderRadius: 11, padding: "12px 0" } }, "换边再吵一场 ⇄")) : null)
      : h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "10px 16px calc(10px + env(safe-area-inset-bottom) * 0.4)", background: "linear-gradient(to top," + t.bg + " 78%,transparent)" } },
        slipBar,
        verdictAsk ? h("div", { "data-wk": "debmyverdict", style: { padding: "10px 12px", background: t.bg2, border: "1px solid " + t.line, borderRadius: 12 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub, marginBottom: 7 } }, "你是裁判：判谁赢？"),
          h("div", { className: "flex flex-wrap", style: { gap: 6, marginBottom: 8 } }, stageNames.concat(["平局"]).map(function (n) { const on = verdictAsk.winner === n;
            return h("button", { key: n, onClick: function () { setVerdictAsk(Object.assign({}, verdictAsk, { winner: n })); }, className: "active:opacity-60",
              style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", minHeight: 40, padding: "4px 14px", borderRadius: 999, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: on ? t.bg : t.ink } }, n); })),
          h("textarea", { "data-wk": "textarea", value: verdictAsk.reason, onChange: function (e) { setVerdictAsk(Object.assign({}, verdictAsk, { reason: e.target.value })); }, rows: 2, placeholder: "判词（可以不写）",
            style: { width: "100%", fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, background: t.bg, border: "1px solid " + t.line, borderRadius: 9, padding: "8px 10px", resize: "none", outline: "none", marginBottom: 8 } }),
          h("div", { style: { display: "flex", gap: 8 } },
            h("button", { onClick: function () { setVerdictAsk(null); }, className: "active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", minHeight: 40, color: t.sub, background: t.bg, border: "1px solid " + t.line, borderRadius: 11, padding: "0 16px" } }, "再吵吵"),
            h("button", { onClick: function () { if (!verdictAsk.winner) { props.toast && props.toast("先点一个赢家"); return; } runEnd({ winner: verdictAsk.winner, reason: verdictAsk.reason.trim() }); },
              className: "flex-1 active:opacity-80", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, minHeight: 40, color: "#fff", background: t.accent, borderRadius: 11 } }, "收台，就这么判"))) :
        busy
          ? h("button", { disabled: true, className: "w-full", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.fog, borderRadius: 11, padding: "12px 0" }, "data-wk": "debarenabtn", "data-part": "3" }, phaseMsg || "生成中…")
          // 我的立场未定 → 先选边
          : !s.mySet ? (sideDraft !== null
            // ⚠️自定义立场原来走 window.prompt——和 confirm 一样会被 iOS/PWA 永久吞掉，
            //   吞掉之后这颗键按下去毫无反应。改成就地输入。
            ? h("div", { style: { display: "flex", gap: 8 } },
              h("input", { "data-wk": "input", value: sideDraft, autoFocus: true, onChange: e => setSideDraft(e.target.value),
                onKeyDown: e => { if (e.key === "Enter" && sideDraft.trim()) setMySide(sideDraft.trim()); },
                placeholder: "你要站的那一边…",
                style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 11, padding: "10px 12px", outline: "none" }, "data-wk": "debarenainput", "data-part": "你要站的那一边…" }),
              h("button", { onClick: () => setSideDraft(null), className: "active:opacity-70",
                style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.sub, background: t.bg2, border: "1px solid " + t.line, borderRadius: 11, padding: "10px 13px" }, "data-wk": "debarenabtn", "data-part": "4" }, "取消"),
              h("button", { onClick: () => { if (sideDraft.trim()) setMySide(sideDraft.trim()); }, className: "active:opacity-80",
                style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: ME_COLOR, borderRadius: 11, padding: "10px 15px" }, "data-wk": "debarenabtn", "data-part": "5" }, "站这边"))
            : h("div", null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub, marginBottom: 8, textAlign: "center" } }, "你站哪边？（你每回合第一个开口）"),
              h("div", { style: { display: "flex", flexWrap: "wrap", gap: 7, justifyContent: "center" } },
                (s.myOptions || ["支持", "反对"]).map((op, i) => h("button", { key: i, onClick: () => setMySide(op), className: "active:opacity-70",
                  style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 40, color: "#fff", background: ME_COLOR, borderRadius: 999, padding: "8px 15px" }, "data-wk": "debarenabtn", "data-part": "6" }, op)),
                h("button", { onClick: () => setSideDraft(""), className: "active:opacity-70",
                  style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", minHeight: 40, color: t.sub, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "8px 15px" }, "data-wk": "debarenabtn", "data-part": "7" }, "自己写一个"))))
          // 我先发言（含跳过）
          // 旁观局：不用你先开口，一按就让台上吵下去
          : (watch && needGen) ? h("div", { style: { display: "flex", gap: 8 } },
            h("button", { onClick: endDebate, className: "active:opacity-70",
              style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.accent, background: t.bg2, border: "1px solid " + t.accent, borderRadius: 11, padding: "11px 14px" }, "data-wk": "debarenabtn", "data-part": "8" }, "收台判胜负"),
            h("button", { onClick: () => runGen("", true), className: "flex-1 active:opacity-80",
              style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.ink, borderRadius: 11, padding: "11px 0" }, "data-wk": "debarenabtn", "data-part": "9" },
              roundNo === 1 ? "开吵 →" : "让他们接着吵 →"))
          : myTurnNow ? h("div", { style: { display: "flex", flexDirection: "column", gap: 8 } },
            h("textarea", { "data-wk": "textarea", value: draft, onChange: e => setDraft(e.target.value), placeholder: roundNo === 1 ? "你先开口，把话头抛出去…" : "轮到你先说，接着吵…", rows: 2,
              style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 12, padding: "10px 12px", resize: "none", outline: "none" }, "data-wk": "debarenatext", "data-part": "1" }),
            h("div", { style: { display: "flex", gap: 8 } },
              h("button", { onClick: () => submitRound(true), className: "active:opacity-70",
                style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.sub, background: t.bg2, border: "1px solid " + t.line, borderRadius: 11, padding: "10px 16px" }, "data-wk": "debarenabtn", "data-part": "10" }, "这轮不说"),
              h("button", { onClick: () => submitRound(false), className: "flex-1 active:opacity-80",
                style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: ME_COLOR, borderRadius: 11, padding: "10px 0" }, "data-wk": "debarenabtn", "data-part": "11" }, "说完，看他们接")))
          // 生成失败兜底：重试
          : needGen ? h("div", { style: { display: "flex", gap: 8 } },
            h("button", { onClick: endDebate, className: "active:opacity-70",
              style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.accent, background: t.bg2, border: "1px solid " + t.accent, borderRadius: 11, padding: "11px 14px" }, "data-wk": "debarenabtn", "data-part": "12" }, "收台判胜负"),
            h("button", { onClick: retryGen, className: "flex-1 active:opacity-80",
              style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.ink, borderRadius: 11, padding: "11px 0" }, "data-wk": "debarenabtn", "data-part": "13" }, "↻ 台上没接上，再来一次"))
          // 本轮已完成 → 结束 / 下一轮
          : h("div", { style: { display: "flex", gap: 8 } },
            h("button", { onClick: endDebate, className: "active:opacity-70",
              style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.accent, background: t.bg2, border: "1px solid " + t.accent, borderRadius: 11, padding: "11px 14px" }, "data-wk": "debarenabtn", "data-part": "14" }, "收台判胜负"),
            h("button", { onClick: nextRound, className: "flex-1 active:opacity-80",
              style: { fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", fontWeight: 700, color: "#fff", background: t.ink, borderRadius: 11, padding: "11px 0" }, "data-wk": "debarenabtn", "data-part": "15" }, "下一回合 →"))),
      sharePanel);
  }

  window.Debate = Debate;
})();
