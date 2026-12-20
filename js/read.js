// ============================================================
// 一起读（read）—— 仿电子书架 + 邀角色一起看 + 批注 + 半屏讨论 + 总结喂记忆库
// 书的正文存 IndexedDB（本地，不进云同步，避免撑爆存档）；
// 书的元数据 + 阅读进度 + 批注存 localStorage x_read_books（随云同步）。
// 模型调用直接走全局 callAI；喂全局记忆库靠 props.onAddMemory 回调。
// ============================================================
(function () {
  // 禁烟这一层（内容边界）现在跟着 core.js 的 companionHead 走：一起读每一枪的头都是它，两条路都带着这一层。
  // ---- IndexedDB：只放正文，key=bookId，value=全文字符串 ----
  const DB_NAME = "LisaReadDB", STORE = "books";
  // ⚠️开库／存取那几行搬到 core.js 的 makeTextStore 了（一起学的课程资料是第二处，
  //   施工规则/one-public-mechanism.md）。库名、表名一个字没改——她的书还在原来那张表里。
  const _store = makeTextStore(DB_NAME, STORE);
  const idbPut = _store.put, idbGet = _store.get, idbDel = _store.del;

  // ---- 元数据存取 ----
  function loadBooks() { return loadJSON("x_read_books", []); }
  // 一起读正文能挑的字体：书宋（原来那支）打头，后面是 FontChoice 名单里的（去掉「默认」和重复的思源宋体）
  // 她在主题里自己传的字体也能挑（她 2026-10-14：「接吧」）：名单还是 FontChoice.facesWith 那一份
  function readCustom() { try { return ((window.ThemeStudio && window.ThemeStudio.current && window.ThemeStudio.current()) || {}).customFonts || []; } catch (e) { return []; } }
  function readFaces() {
    const FC = typeof window !== "undefined" && window.FontChoice;
    const F = FC ? (FC.facesWith ? FC.facesWith(readCustom()) : FC.FACES) : [];
    return [{ key: "", zh: "书宋", stack: "'Noto Serif SC',serif" }].concat(F.filter(function (f) { return f.key && f.key !== "songti"; }));
  }
  // 挑了要下载／自己传的字体：拉链接、把文件字体的 @font-face 挂上（ensure、faceBlocks 都会查重，重复调没事）
  function readEnsureFont(key) {
    const FC = typeof window !== "undefined" && window.FontChoice; if (!FC || !key) return;
    const custom = readCustom();
    try { FC.ensure({ body: key }, custom); } catch (e) {}
    if (String(key).indexOf("u:") === 0 && FC.faceBlocks && typeof document !== "undefined") {
      try {
        const css = FC.faceBlocks(custom, window.resolveImg); const id = "wk-read-fontfaces";
        let el = document.getElementById(id); if (!el) { el = document.createElement("style"); el.id = id; document.head.appendChild(el); }
        if (el.textContent !== css) el.textContent = css;
      } catch (e) {}
    }
  }
  function readFontStack(key) {
    const f = readFaces().filter(function (x) { return x.key === (key || ""); })[0];
    return (f && f.stack) || "'Noto Serif SC',serif";
  }
  function saveBooks(list) { return saveJSON("x_read_books", list); }

  const PAGE_CHARS = 1600; // 每页目标字数（按段落边界切）
  function paginate(text) {
    const raw = String(text || "").replace(/\r\n/g, "\n").split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    // 把「没换行的超长大段」按句末标点切成 ~500 字的小块，保证有足够段落锚点、也能正常翻页；正常段落不动
    const paras = [];
    raw.forEach(function (p) {
      if (p.length <= PAGE_CHARS) { paras.push(p); return; }
      const sents = p.match(/[^。！？!?…]*[。！？!?…]+|[^。！？!?…]+$/g) || [p];
      let buf = "";
      sents.forEach(function (s) {
        if (buf && (buf + s).length > 500) { paras.push(buf); buf = s; } else buf += s;
      });
      if (buf) paras.push(buf);
    });
    if (!paras.length) return [[""]];
    const pages = []; let cur = []; let len = 0;
    paras.forEach(function (p) {
      cur.push(p); len += p.length;
      if (len >= PAGE_CHARS) { pages.push(cur); cur = []; len = 0; }
    });
    if (cur.length) pages.push(cur);
    return pages.length ? pages : [[""]];
  }
  const spineColor = function (id) {
    const pal = ["#5a6357", "#4f5a63", "#7a6a5a", "#6d5a78", "#33322e", "#8a5a4a"];
    let s = 0; for (let i = 0; i < id.length; i++) s = (s + id.charCodeAt(i)) % pal.length;
    return pal[s];
  };

  // ---- 主线那一整份上下文（四处一样喂 · 第九处）------------------
  // 她 2026-09-05：「这些批注是喂了全部人设和那一堆吗宝宝」。
  // 答案原来是【没有】。一起读自己拼 sys 走 callAI，不走 buildBundle 也不走 runProbe，
  // 于是只白得了它自己 push 的反陈词滥调和内容边界；心情、好感、印象卡、长期记忆、
  // 情侣状态、用户人设，还有那几条【靠调用点一条条 push】的禁令，一条都没有。
  //
  // ⚠️病因跟解梦馆（v61.47）、匿名信箱（v61.37）、穿书（v61.16）、通话（v60.27）
  //   一字不差：**它当初就没在那张名单上**。于是「几处都接上了」每次都是真的，
  //   这一处每次都漏。名单从今天起是【九处】。
  //
  // ⚠️这一处尤其吃亏，因为批注是「就着一句话说一句话」：
  //   · 最顺手的开口就是把原句反问回来（「TA真的不在乎吗？」）→ 正是回声禁令要挡的；
  //   · 批注天然容易滑成「这里作者其实是想说……」的讲解腔 → 正是居高临下要挡的；
  //   · TA今天心情差、或者你俩刚吵完，批注本该不一样——读不到心情，
  //     每次读都是同一个温度，那也是她说的「单调」的一部分。
  //
  // ⚠️不改成 runProbe：那一条强制 JSON，而批注/讲解是【逐行】输出的
  //   （弱模型逐行写「正好 N 条」比塞 JSON 数组可靠得多，这是原作者写下的理由）。
  //   所以走 buildBundle 直接取那一整份料，输出格式一个字不动。
  // ⚠️buildBundle 自带的和这里要补的，别搞重：
  //   它已经带了 ANTI_CLICHE / CONDESCENDING_TONE_BAN / STOCK_REPLY_BAN / ContentBoundaries；
  //   缺的正是那三条【靠调用点一条条 push】的（回声禁令 / 语域跟场面走 / 读懂这句话在做什么）。
  //   所以 readHead 只此一份：接得上上下文就发整份 bundle，接不上才退回老那两条，
  //   两条路都在末尾补那三条——各写各的必然只改一处。
  //
  // ⚠️【写明理由的差异】不发【最近聊天】：ctxFor 本来就不带它（各聊天入口自己另加），
  //   而这一处要写的是就着书页说的话，不是把聊天接着往下说。心情、好感、印象卡都在，
  //   「TA今天什么状态」这件事已经够了。
  // 头那一段搬到 core.js 的 companionHead 了：一起看是第二处要它的（施工规则/one-public-mechanism.md）
  function readHead(ctxFor, char) { return companionHead(ctxFor, char); }


  // ── 这本书上的共同记录（她 2026-09-12：「我今天和TA看三章，下次第四章TA也能
  //    记得前面说过啥」）──────────────────────────────────────────────
  //
  // 原来讨论是个纯 useState，点「结束这次讨论」那一下整个清掉：你俩聊半小时 →
  // 打一枪浓缩成 1~3 句 → **原件当场销毁**。所以第四章的时候TA手上只有第四章正文、
  // 第四章那几条批注（还是当「别重复」用的），前三章的话一个字都没有——
  // TA不是忘了，是从来没拿到过。
  //
  // 现在分两层存在【这本书】上：recent 是原件，digest 是滚动摘要。
  // ⚠️这两样都不出门：她不按「记住这本」，一个字都不进记忆库
  //   （她原话：「不漏主房间直到我主动总结出来就行」）。
  const TALK_KEEP = 60, TALK_LEAVE = 20, TALK_FEED = 8;
  function talkOf(book, charId) {
    const t2 = ((book && book.talks) || {})[String(charId || "")] || {};
    return { digest: String(t2.digest || ""), recent: Array.isArray(t2.recent) ? t2.recent : [] };
  }
  function talkPatch(charId, fn) {
    return function (b) {
      const all = Object.assign({}, b.talks || {});
      all[String(charId || "")] = fn(talkOf(b, charId));
      return { talks: all, lastReadTs: Date.now() };
    };
  }
  // 灌回给TA的那一块：四处提示词（批注／讲解／讨论／总结）用的是同一份。
  // ⚠️别在这儿摆「聊过什么」的例子——占位值会被照抄（施工规则/prompt-no-content-samples.md）。
  function talkBlock(book, charId, uName, charName) {
    const t2 = talkOf(book, charId);
    const tail = t2.recent.slice(-TALK_FEED).map(function (m) {
      return (m.role === "user" ? (uName || "她") : (charName || "你")) + "：" + String(m.content || "").trim();
    }).join("\n");
    if (!t2.digest && !tail) return "";
    return "\n\n【你俩读这本书到现在聊过的｜已经发生过的事，不是这一轮要回应的话】"
      + (t2.digest ? "\n" + t2.digest : "")
      + (tail ? "\n【最近说过的几句】\n" + tail : "")
      + "\n⚠️这是你们之前读到前面时真说过的，接着往下就行；不要复述它，也不要当成她刚问的问题。";
  }

  // ---- 模型：让角色对给定段落（可跨多页）批注若干条 ----
  //   paras 是一段扁平的段落文本数组（可能跨好几页）；返回 [{i, note}]，i 是 paras 里的 0 基下标。
  //   输出走「逐行」而非 JSON 数组——弱模型逐行写「正好 N 条」比塞 JSON 数组可靠得多。
  // 留痕的方式和标签（她 2026-12-14）：方式决定正文里画成什么样，标签是这条的口味，旁边小字
  const ANN_MARKS = [{ k: "划线", zh: "在一句下面划线" }, { k: "波浪线", zh: "划一道波浪线" }, { k: "荧光笔", zh: "涂一笔荧光" }, { k: "圈", zh: "圈出一个词" },
    { k: "问号", zh: "在旁边打个问号" }, { k: "感叹号", zh: "打个感叹号" }, { k: "星标", zh: "画颗星" }, { k: "旁批", zh: "在页边写一句话" }];
  const ANN_TAGS = ["吐槽", "共鸣", "想到自己", "猜剧情", "心疼", "较劲", "好笑", "看穿了"];
  // 正文里画出 TA 留的痕：划线、波浪线、荧光笔、圈词、问号、感叹号、星标。只画这一段里原样找得到的那几个字，叠在一起的只画先到的那条
  const ANN_GLYPH = { 问号: "？", 感叹号: "！", 星标: "＊" };
  function markPara(text, anns, t) {
    const marks = (anns || []).filter(function (a) { return a && a.quote && a.mark && a.mark !== "旁批"; })
      .map(function (a) { return { a: a, at: String(text).indexOf(a.quote) }; }).filter(function (x) { return x.at >= 0; }).sort(function (x, y) { return x.at - y.at; });
    if (!marks.length) return text;
    const out = []; let pos = 0;
    marks.forEach(function (x, k) {
      if (x.at < pos) return;
      if (x.at > pos) out.push(text.slice(pos, x.at));
      const a = x.a, c = t.tint, st = { textDecorationColor: c, textUnderlineOffset: "4px" };
      if (a.mark === "划线") Object.assign(st, { textDecorationLine: "underline", textDecorationThickness: "1.5px" });
      else if (a.mark === "波浪线") Object.assign(st, { textDecorationLine: "underline", textDecorationStyle: "wavy", textDecorationThickness: "1px" });
      else if (a.mark === "荧光笔") Object.assign(st, { background: "linear-gradient(transparent 55%, " + skinAlpha(c, "55") + " 55%)" });
      else if (a.mark === "圈") Object.assign(st, { border: "1.5px solid " + skinAlpha(c, "cc"), borderRadius: 999, padding: "0 3px" });
      else Object.assign(st, { textDecorationLine: "underline", textDecorationStyle: "dotted" });
      out.push(h("span", { key: "mk" + k, "data-wk": "readmark", "data-mark": a.mark, style: st }, x.a.quote));
      if (ANN_GLYPH[a.mark]) out.push(h("sup", { key: "gl" + k, "data-wk": "readmarkglyph", style: { color: c, fontWeight: 700, fontSize: ".72em", marginLeft: 1 } }, ANN_GLYPH[a.mark]));
      pos = x.at + x.a.quote.length;
    });
    if (pos < text.length) out.push(text.slice(pos));
    return out;
  }
  async function genAnnotations(active, char, profile, worldbook, paras, n, prior, ctxFor, talk) {
    const uName = (profile && profile.name) || "对方";
    const maxPara = paras.length;
    const numbered = paras.map(function (p, i) { return "[" + (i + 1) + "] " + p; }).join("\n");
    const sys = readHead(ctxFor, char) +
      "你在和「" + uName + "」一起读一本书，在书页边上写旁批。完全代入下面这个角色，用【你自己的人设、口吻、见识、脾气】去读、去反应——共鸣、吐槽、联想到自己、看穿人物心机、被某句戳到、和作者较劲都行。别写读后感八股、别复述剧情，要有你这个人的味道；长短照你这个人来：话多的可以多说几句，话少的一个词也行。\n判据一句话：**这条批注遮住名字，还认得出是你写的吗**——认不出就是写坏了。人设是拿来定你怎么看这段的，不是拿来抄内容的。" +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim() : "") +
      (talk || "") +
      (prior && prior.length ? "\n\n【你之前已经批注过的（别重复这些）】\n" + prior.map(function (a) { return "· " + a.note; }).join("\n") : "") +
      "\n\n【正文（按段落编号，可能跨好几页）】\n" + numbered +
      "\n\n请就上面这段，写**正好 " + n + " 条**批注，可以分布在不同段落、也可多条落在同一段。" +
      // 批注的样子（她 2026-12-14「批注要是类型多一点就好了」→ 选 a＋b）：真人在书上留的痕迹不止一句话，划线、圈词、打个问号都是
      "\n每条先挑一种留痕的方式，照你这一下真想怎么做来挑，几条之间换着用：" + ANN_MARKS.map(function (m) { return m.k + "（" + m.zh + "）"; }).join("、") + "。" +
      "除了「旁批」，都要在「划的字」里照原文一字不差地抄出你划、圈、打记号的那几个字（一个词到一句话，必须是那一段里原样有的）；旁批这一格空着。" +
      "批注那一格写你的话：划线、圈、记号可以很短甚至只写两三个字，旁批照你平时那样。标签从这几个里挑一个最贴的：" + ANN_TAGS.join("、") + "。" +
      "\n【输出格式·务必严格遵守】只输出 " + n + " 行，每行一条，五格用竖线隔开：`段<段号>｜<方式>｜<划的字>｜<标签>｜<批注>`（段号是上面正文里的方括号编号）。" +
      "\n不要写 JSON、不要总起语、不要空行、不要任何多余的话——就这 " + n + " 行，一行都不能少。";
    // 开满（她 2026-09-05：「顺便 maxtoken 也放开吧 65535」）。
    // ⚠️这一处原来是 Math.min(8000, 1200 + maxPara*280)——一页只有五六段时算出来才 2900，
    //   思考型模型光想就把它吃光，于是返回空、界面上写「Ta 没讲出来，换一页再试」。
    //   而【那道 maxTokens 地板闸没抓到它】：闸的正则要求冒号后面紧跟数字，
    //   `maxTokens: Math.min(...)` 这种写法整行都匹配不上。闸自己有盲区的时候，全绿什么都不证明。
    const raw = await callAI(active, sys, [{ role: "user", content: "写满 " + n + " 条，每行一条。" }], { biFor: char });
    // 先把「段N：」标记前都断行——兼容弱模型把多条挤在一行/一段的情况
    const norm = String(raw || "").replace(/```/g, "").replace(/\s*(段\s*\d+\s*[：:])/g, "\n$1");
    const lines = norm.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    const out = [];
    let spread = 0;
    lines.forEach(function (line) {
      if (/[：:]\s*$/.test(line)) return;                        // 以冒号结尾的开场白（如「好的，这就来：」）
      if (/^(好的|没问题|以下|如下|这就|收到|明白|ok|okay)/i.test(line) && line.length < 14) return; // 短套话
      // 新格式：段N｜方式｜划的字｜标签｜批注
      const f5 = line.match(/^\s*(?:段|第)?\s*\[?\s*(\d+)\s*\]?\s*[｜|]\s*([^｜|]*)[｜|]\s*([^｜|]*)[｜|]\s*([^｜|]*)[｜|]\s*(.*)$/);
      if (f5) {
        let p5 = Math.max(1, Math.min(maxPara, Number(f5[1]) || 1));
        const mk = ANN_MARKS.find(function (x) { return x.k === f5[2].trim(); }), q = f5[3].trim().replace(/^[「“"']|[」”"']$/g, ""), tag = f5[4].trim(), nt = f5[5].trim();
        // 划的字得真在那一段里：模型抄错段号就在附近几段找；找不到就退回成普通旁批，不划错地方
        let quote = "";
        if (mk && mk.k !== "旁批" && q) { if (paras[p5 - 1] && paras[p5 - 1].indexOf(q) >= 0) quote = q; else { const k2 = paras.findIndex(function (pp) { return pp && pp.indexOf(q) >= 0; }); if (k2 >= 0) { p5 = k2 + 1; quote = q; } } }
        if (!nt && !quote) return;
        out.push({ i: p5 - 1, note: nt || "", mark: quote ? mk.k : "旁批", quote: quote, tag: ANN_TAGS.indexOf(tag) >= 0 ? tag : "" });
        return;
      }
      const m = line.match(/^\s*(?:段|第)?\s*\[?\s*(\d+)\s*\]?\s*[：:.、)\-\s]+(.+)$/);
      let para, note;
      if (m) { para = Number(m[1]); note = m[2].trim(); }
      else { note = line.replace(/^[\s\d.、)\]［］【】\[\-—·•]+/, "").trim(); para = null; } // 没给段号，稍后铺开
      if (!note || note.length < 2) return;
      if (para == null) { para = Math.min(maxPara, 1 + Math.floor(spread * maxPara / Math.max(1, n))); spread++; }
      if (!(para >= 1)) para = 1;
      if (para > maxPara) para = maxPara;
      out.push({ i: para - 1, note: note });
    });
    return out.slice(0, n);
  }

  // ---- 模型：半屏讨论 ----
  async function discussReply(active, char, profile, worldbook, book, paras, anns, history, userMsg, ctxFor, talk) {
    const uName = (profile && profile.name) || "对方";
    // 一页原来只给前 2200 字：长页后半截TA根本没读到，她问到那儿TA只能装懂
    const passage = paras.join("\n").slice(0, 8000);
    const annText = anns.length ? anns.map(function (a) { return "· " + (a.who === "user" ? uName + " 批：" : "") + a.note; }).join("\n") : "";
    const hist = history.slice(-30).map(function (m) { return (m.role === "user" ? uName : char.name) + "：" + m.content; }).join("\n");
    const sys = readHead(ctxFor, char) +
      "你在和「" + uName + "」一起读《" + (book.title || "这本书") + "》，此刻你俩正就读到的这一段聊剧情。完全代入你的人设，像和朋友边读边讨论那样自然说话——有观点、会追问、会八卦人物、会和 " + uName + " 的看法碰撞，别客套别总结陈词。" +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim() : "") +
      "\n\n【你俩正读到的这一页】\n" + passage +
      (talk || "") +
      (annText ? "\n\n【你刚在这页写下的批注】\n" + annText : "") +
      (hist ? "\n\n【你俩刚才的讨论】\n" + hist : "") +
      "\n\n【输出】只输出 JSON：{\"say\":[\"气泡1\",\"气泡2\"]}。像即时通讯那样拆成气泡：几条、每条多长照你平时跟她聊天的习惯来，聊到兴头上多说也行。别加名字前缀、别旁白括号、别 markdown。";
    const raw = await callAI(active, sys, [{ role: "user", content: userMsg }], { biFor: char });
    const parsed = extractJSON(raw);
    const say = (parsed && Array.isArray(parsed.say)) ? parsed.say.filter(Boolean) : null;
    return say && say.length ? say : [String(raw || "").replace(/^\{|\}$/g, "").trim() || "……"];
  }

  // ---- 模型：把这一段讨论折进【这本书自己的记录】 ----
  // ⚠️它不是记忆：折完还是只活在这本书上。出门那条路只有一条——她按「记住这本」。
  // ⚠️只出【新的一段】，接旧的那一份、满仓整段整段掉，全交给 ChatRooms.digestMerge——
  //   那一份房间早就在用了，别在这儿再写第二个合并器（施工规则/one-public-mechanism.md）。
  async function foldTalk(active, char, profile, book, prevDigest, turns, ctxFor) {
    const uName = (profile && profile.name) || "对方";
    const text = (turns || []).map(function (m) {
      return (m.role === "user" ? uName : char.name) + "：" + String(m.content || "").trim();
    }).join("\n");
    if (!text.trim()) return String(prevDigest || "");
    const sys = readHead(ctxFor, char)
      + "你在和「" + uName + "」一起读《" + (book.title || "这本书") + "》。把下面这段你俩读到这儿时说过的话，"
      + "收成一小段【你自己会记住的记录】（第一人称，两三句）：你俩各自怎么看这一段、在哪儿意见不合、"
      + "她说漏嘴或提起的事、你们说好的下一步。别复述书里的情节，别写读后感，别替她总结。"
      + (prevDigest ? "\n\n【这本书之前已经记下的（不要重写它，只写这一次新添的）】\n" + prevDigest : "")
      + "\n\n只输出这一小段本身。";
    const seg = String(await callAI(active, sys, [{ role: "user", content: text }], {}) || "").trim();
    if (!seg) return String(prevDigest || "");
    return (window.ChatRooms && window.ChatRooms.digestMerge)
      ? window.ChatRooms.digestMerge(prevDigest, seg)
      : (String(prevDigest || "").trim() ? String(prevDigest).trim() + "\n\n" + seg : seg);
  }

  // ---- 模型：结束时把这次共读总结成记忆 ----
  // ⚠️人设原来在这一枪里被 .slice(0, 300) 截掉了。这是 v55.87「群里的王爷变霸总」
  //   那次同一个数量级的病（那次 200 字）：只剩一个标签，空白由训练先验补上。
  //   而这一枪写的是【会长期记住的事实、用TA的第一人称】——要进记忆库、以后一直被读到的东西。
  //   人设截成一句话，写出来的就是一份通用读后感，然后它变成TA的长期记忆。
  async function summarizeSession(active, char, profile, book, anns, history, ctxFor, talk) {
    const uName = (profile && profile.name) || "对方";
    const annText = anns.slice(-12).map(function (a) { return "· " + (a.who === "user" ? uName + " 批：" : "") + a.note; }).join("\n");
    const hist = history.slice(-24).map(function (m) { return (m.role === "user" ? uName : char.name) + "：" + m.content; }).join("\n");
    if (!annText && !hist) return "";
    const sys = readHead(ctxFor, char) + "把下面这次「你和 " + uName + " 一起读《" + (book.title || "一本书") + "》」的经历，浓缩成 1~3 句会长期记住的事实（用你的第一人称视角）：你们一起读了什么、你对内容/人物的关键看法、和 " + uName + " 讨论时碰出的观点或默契、Ta 让你印象深的反应。只写沉淀下来的东西，别流水账。只输出这几句话本身。";
    const u = (annText ? "【你的批注】\n" + annText + "\n\n" : "") + (hist ? "【讨论】\n" + hist : "");
    // ⚠️「记住这本」那一下只有批注、没有 history；读过的讨论全在 talk 里，
    //   不灌回去的话她按下去得到的还是一份只看批注的读后感。
    return (await callAI(active, sys, [{ role: "user", content: u }], {})).trim();
  }

  // ---- 模型：中译中·逐段讲解（每段都给大白话解释 + 角色看法），并回一句本页梗概续到已读脉络 ----
  async function genExplains(active, char, profile, worldbook, paras, synopsis, ctxFor, talk) {
    const uName = (profile && profile.name) || "对方";
    const maxPara = paras.length;
    const numbered = paras.map(function (p, i) { return "[" + (i + 1) + "] " + p; }).join("\n");
    const sys = readHead(ctxFor, char) +
      "你在和「" + uName + "」一起读一本书。Ta 常常看不太懂原文，需要你【逐段讲给 Ta 听】——像给朋友中译中那样，把每一段【在讲什么】用大白话说清楚：谁做了什么、难懂的词/典故/文言/背景点破，藏在字面下的意思也挑明；再顺带一句你自己（按人设）的看法或反应。别复述原句、别掉书袋、别写读后感八股。讲到她看懂为止：好懂的一句带过，难的就多讲几句，说人话。" +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim() : "") +
      (synopsis && synopsis.trim() ? "\n\n【前情脉络（你俩之前已经读到这儿，接着往下讲、别自相矛盾）】\n" + synopsis.trim() : "") +
      (talk || "") +
      "\n\n【本页正文（按段落编号）】\n" + numbered +
      "\n\n请给【每一段都写一条讲解】，从第 1 段到第 " + maxPara + " 段，一段都不能漏。\n【输出格式·务必严格遵守】先逐段输出，每行 `段<段号>：<讲解>`；最后单独一行 `梗概：<用一句话概括本页发生了什么，接前情往下>`（段号是上面正文里的方括号编号，一行一段，冒号后直接写讲解）。\n不要写 JSON、不要总起语、不要空行、别的话一句都别加。";
    const raw = await callAI(active, sys, [{ role: "user", content: "逐段讲，从段1讲到段" + maxPara + "，最后给一句梗概。" }], { biFor: char });
    const norm = String(raw || "").replace(/```/g, "").replace(/\s*(段\s*\d+\s*[：:])/g, "\n$1").replace(/\s*(梗概\s*[：:])/g, "\n$1");
    const lines = norm.split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    const explains = [];
    let gist = "";
    lines.forEach(function (line) {
      const gm = line.match(/^梗概\s*[：:]\s*(.+)$/);
      if (gm) { gist = gm[1].trim(); return; }
      const m = line.match(/^\s*(?:段|第)?\s*\[?\s*(\d+)\s*\]?\s*[：:.、)\-\s]+(.+)$/);
      if (!m) return;
      const para = Number(m[1]), text = m[2].trim();
      if (!(para >= 1) || para > maxPara || text.length < 2) return;
      explains.push({ i: para - 1, text: text });
    });
    return { explains: explains, gist: gist };
  }

  // ---- 模型：就划线/单段的一小截，讲清是什么意思（中译中）----
  async function genExplainSnippet(active, char, profile, worldbook, snippet, context, synopsis, ctxFor, talk) {
    const uName = (profile && profile.name) || "对方";
    const sys = readHead(ctxFor, char) +
      "「" + uName + "」在和你一起读书时划出了下面这句/这段，说没太看懂，要你讲讲。把它【什么意思、为什么这么说、藏着什么言外之意】用大白话讲清楚（该点破的典故/文言/背景都点破），再加一句你按自己人设的看法。别复述原文、别掉书袋，2~4 句说人话。" +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim() : "") +
      (synopsis && synopsis.trim() ? "\n\n【前情脉络】\n" + synopsis.trim() : "") +
      (talk || "") +
      (context && String(context).trim() ? "\n\n【这句所在的上下文】\n" + String(context).slice(0, 600) : "") +
      "\n\n只输出讲解本身，别加前缀、别加引号、别写「好的」之类。";
    const raw = await callAI(active, sys, [{ role: "user", content: "划线的是：「" + String(snippet).slice(0, 500) + "」\n讲讲这是什么意思。" }], { biFor: char });
    return String(raw || "").replace(/```/g, "").trim();
  }

  // ---- 模型：她先在一句上写了批语，TA 就着她的批语回一句（群里 2026-11-29 许愿：「自己选一句，我先批语，然后角色再评论我的批语」）----
  async function genReplyToMyNote(active, char, profile, worldbook, anchor, myNote, context, synopsis, ctxFor, talk) {
    const uName = "她";   // 她在这个人面前叫什么，readHead 那份整卷里已经有了；主面具的名字不写死在这儿
    const sys = readHead(ctxFor, char) +
      "你在和「" + uName + "」一起读书。" + uName + " 划了下面这句，在旁边写了一句自己的批语。你是在读【她的批语】：就着她写的这句回她——同意、抬杠、被她说中、笑她、接着她的话往下想、说出你自己的读法都行，照你这个人会怎么回。别复述她的话，别讲解原文，别给她打分，别写成读后感。长短照你这个人来。" +
      (worldbook && worldbook.trim() ? "\n\n【世界书】\n" + worldbook.trim() : "") +
      (synopsis && synopsis.trim() ? "\n\n【前情脉络】\n" + synopsis.trim() : "") +
      (talk || "") +
      (context && String(context).trim() ? "\n\n【这句所在的上下文】\n" + String(context).slice(0, 600) : "") +
      "\n\n只输出你回她的话本身，别加前缀、别加引号。";
    const raw = await callAI(active, sys, [{ role: "user", content: "她划的是：「" + String(anchor).slice(0, 500) + "」\n她的批语：" + String(myNote).slice(0, 1000) }], { biFor: char });
    return String(raw || "").replace(/```/g, "").trim();
  }

  // 读 PDF 文字那一段（extractPdfText）搬到 core.js 了：一起学的课程资料也要读 PDF。

  // ============================================================
  // 组件
  // ============================================================
  function ReadTogether(props) {
    const t = useTheme();
    const [books, setBooks] = useState(loadBooks);
    const [openId, setOpenId] = useState(null);
    const fileRef = useRef(null);
    // 长按移除（她 2026-09-06：「一起读长按封面删不了」）。
    // ⚠️病因：这儿原来只挂了 onContextMenu。桌面右键会发它，**iOS 长按一个 <button>
    //   压根不发这个事件**——弹的是系统那个选择/预览菜单。所以这行「长按封面可移除」
    //   在她手机上从上线起就是句空话，而且不报任何错。
    // 照梦境/塔罗那两处现成的做法：touch 自己计时判长按，contextmenu 留给桌面。
    // 长按走全局那一份（components.js 的 useLongPressMenu）：它认「手指动了就不算」、
    // 滚动能掐掉、还会把抬手那一下的误点吞掉——比这儿原来自己写的那套稳。
    // ⚠️包一层再传，不许把 askDrop 直接递进去：它是下面几十行之后才 const 出来的，
    //   而这一行在【渲染的时候】就要去取那个名字——TDZ，整页当场抛，
    //   React 把整棵树卸掉 → 白屏（群里读者 2026-09-22：「点开一起读界面是这个」）。
    //   底下那一册（AnnoBook）一直是包了一层的写法，这一处是漏的那一个。
    const { startPress, endPress } = useLongPressMenu(function (b) { askDrop(b); });
    // 房间里点了「接着读《X》」那张卡：直接翻开那一本，别把她扔回书架自己找。
    // ⚠️取完就报一声，让上层把 entry 清掉——不然下次自己进书架又会被拽进同一本。
    const tookEntry = useRef("");
    useEffect(function () {
      const e = props.entry;
      if (!e || !e.key || tookEntry.current === e.key) return;
      tookEntry.current = e.key;
      if (e.bookId && loadBooks().some(function (b) { return b.id === e.bookId; })) setOpenId(e.bookId);
      props.onEntryTaken && props.onEntryTaken();
    }, [props.entry && props.entry.key]);

    const persist = function (list) { if (saveBooks(list)) setBooks(list); else props.toast && props.toast("这次没保存成功，原书还在"); };
    const patchBook = function (id, patch) {
      persist(loadBooks().map(function (b) { return b.id === id ? Object.assign({}, b, typeof patch === "function" ? patch(b) : patch) : b; }));
    };

    const onFile = async function (e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f) return;
      // 不靠后缀认：有的手机传过来没后缀、类型也是空的（她 2026-10-13：「pdf 没办法选中」——选择框按类型把它灰掉了，
      //   现在选择框什么都给选，这里看文件头：%PDF 是 pdf，PK 开头里带 epub 的是 epub，别的当文字）
      const head = new Uint8Array(await f.slice(0, 64).arrayBuffer()), headStr = String.fromCharCode.apply(null, Array.from(head));
      const sniffPdf = headStr.indexOf("%PDF") === 0, sniffEpub = headStr.indexOf("PK") === 0 && headStr.indexOf("epub") > 0;
      const isPdf = sniffPdf || /\.pdf$/i.test(f.name) || (f.type && f.type.indexOf("pdf") >= 0);
      const isTxt = /\.txt$/i.test(f.name) || (f.type && f.type.indexOf("text") >= 0);
      const isEpub = sniffEpub || /\.epub$/i.test(f.name) || f.type === "application/epub+zip";
      const isDocx = /\.docx$/i.test(f.name);
      if (/\.(mobi|azw3?)$/i.test(f.name)) { props.toast && props.toast("mobi / azw 读不了：先转成 epub 或 txt 再传"); return; }
      if (/\.doc$/i.test(f.name)) { props.toast && props.toast("老的 .doc 读不了：在 Word 里另存为 .docx 或 txt 再传"); return; }
      if (!isPdf && !isTxt && !isEpub && !isDocx && headStr.indexOf("PK") !== 0 && !/^(image|video|audio)\//.test(f.type || "")) { /* 没后缀没类型的：当文字试试 */ }
      else if (!isPdf && !isTxt && !isEpub && !isDocx) { props.toast && props.toast("支持 .txt、.epub、.docx，或者有文字层的 .pdf"); return; }
      try {
        let text;
        if (isEpub) {
          props.toast && props.toast("在拆这本 epub…");
          text = await epubToText(await f.arrayBuffer());
          if (!text || !text.trim()) { props.toast && props.toast("这本 epub 里没读到文字（可能整本是图片）"); return; }
        } else if (isDocx) {
          if (typeof docxToText !== "function") throw new Error("这台手机读不了 docx，存成 txt 再传");
          text = await docxToText(await f.arrayBuffer());
          if (!text || !text.trim()) { props.toast && props.toast("这个 docx 里没读到文字"); return; }
        } else if (isPdf) {
          props.toast && props.toast("解析 PDF 中…");
          text = await extractPdfText(f, function (p, n) { if (p === 1 || p % 20 === 0 || p === n) props.toast && props.toast("解析 PDF " + p + "/" + n + " 页…"); });
          if (!text || !text.trim()) { props.toast && props.toast("没读到文字——这份 PDF 可能是没 OCR 的扫描图，先 OCR 成带文本层的 PDF 再传"); return; }
        } else {
          // 不用 f.text()：它只按 UTF-8 解，GBK 的中文 txt 会整本变成方块（core.js 那一处）
          text = await readTextFileSmart(f);
          if (!text.trim()) { props.toast && props.toast("这个文件是空的"); return; }
        }
        const id = "bk_" + Date.now();
        await idbPut(id, text);
        const title = f.name.replace(/\.(txt|pdf|epub|docx)$/i, "").slice(0, 40);
        // roomId＝这本书算哪间房的（"main"＝主聊天）。写回边界要认这一戳，
        // 否则「不带出门」那间房里读的书会从主线的TA嘴里说出来（同一起学那一戳）。
        persist([{ id: id, title: title, addedTs: Date.now(), lastReadTs: Date.now(), size: text.length, page: 0, partnerId: null, roomId: "main", perPass: 3, annotations: [], explains: {}, synopsis: "", showExplains: true }].concat(loadBooks()));
        props.toast && props.toast("《" + title + "》已上架");
      } catch (err) { props.toast && props.toast("读取失败：" + (err.message || "重试")); }
    };

    const delBook = async function (id) {
      try { await idbDel(id); } catch (e) {}
      persist(loadBooks().filter(function (b) { return b.id !== id; }));
      if (openId === id) setOpenId(null);
    };

    if (openId) {
      const bk = books.find(function (b) { return b.id === openId; });
      if (!bk) { setOpenId(null); return null; }
      return h(Reader, {
        book: bk, characters: props.characters, profile: props.profile, worldbook: props.worldbook, worldbookFor: props.worldbookFor, active: props.active, bgActive: props.bgActive || props.active, toast: props.toast,
        digitalIds: props.digitalIds,
        // ⚠️这一层是【一条条列名字】往下传的：漏一个不会报错，只会让里头那一处
        //   静默退回兜底路（我第一版就漏了 ctxFor，浏览器里量出来 sys 只有 2544 字、
        //   心情好感一样没有，而 try/catch 把它咽下去了，什么都看不出来）。
        ctxFor: props.ctxFor,
        onBack: function () { setOpenId(null); },
        onPatch: function (patch) { patchBook(bk.id, patch); },
        onAddMemory: props.onAddMemory
      });
    }

    // ---- 书架（v62.64 重做）----------------------------------------
    // 审美审计 2026-09-04：「一块米白上摆三列圆角卡，**没有搁板、没有架子**」。
    // 封面本来就是书的样子（书脊色、3/4.3 竖版），缺的是它站的那个地方——
    // 一排书站着，底下必须有一块板托着，不然它们是在飘。
    // 底走 core.js 现成的 wood 纹（那正是给木头准备的一张皮）。
    const shelfPage = (typeof pageSkin === "function")
      ? pageSkin("wood", t, { strength: .8 }) : { background: t.bg };
    const sorted = books.slice().sort(function (a2, b2) { return (b2.lastReadTs || 0) - (a2.lastReadTs || 0); });
    const askDrop = function (b) {
      requestAppConfirm("从书架移除《" + b.title + "》？", "正文和批注会一并删除。", function () { delBook(b.id); }, "删除");
    };
    const bookCell = function (b) {
      const partner = props.characters.find(function (c) { return c.id === b.partnerId; });
      const pages = b.size ? Math.max(1, Math.ceil(b.size / PAGE_CHARS)) : 1;
      // ⚠️夹住 0~100：page 比总页数大时这儿会算出「107%」印在封面上
      const pct = Math.max(0, Math.min(100, Math.round(((b.page || 0) / Math.max(1, pages - 1 || 1)) * 100)));
      return h("div", { key: b.id, "data-wk": "readpage" },
        h("button", {
          onClick: function () { setOpenId(b.id); },
          onContextMenu: function (e) { e.preventDefault(); askDrop(b); },
          onTouchStart: function () { startPress(b); }, onTouchEnd: endPress, onTouchMove: endPress, onTouchCancel: endPress,
          onMouseDown: function () { startPress(b); }, onMouseUp: endPress, onMouseLeave: endPress,
          // ⚠️不关掉 iOS 自己那套长按行为，系统菜单会盖在确认框前面
          style: Object.assign({ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }, { width: "100%", aspectRatio: "3/4.3", borderRadius: "3px 9px 9px 3px", background: "linear-gradient(105deg," + spineColor(b.id) + " 0 10%, " + spineColor(b.id) + "cc 10% 100%)", boxShadow: "0 3px 10px rgba(0,0,0,.18)", borderLeft: "3px solid rgba(0,0,0,.22)", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "10px 9px", textAlign: "left" }), "data-wk": "readpagebtn", "data-part": "1"
        },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.3, color: "#f3efe6", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" } }, (typeof transShow === "function" ? transShow(b.title) : b.title)),
          h("div", null,
            (b.annotations && b.annotations.length) ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", color: "rgba(255,255,255,.75)" } }, "批注 " + b.annotations.length) : null,
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", color: "rgba(255,255,255,.6)" } }, (b.page || 0) > 0 ? pct + "%" : "未读"))
        ),
        h("div", { style: { marginTop: 5, display: "flex", alignItems: "center", gap: 4 } },
          partner ? h(Avatar, { character: partner, size: 15, radius: 5 }) : null,
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, partner ? partner.name : "还没邀人")));
    };
    // 空位：书架上那一格还没放书。原来是一条铺满整行的虚线圆角按钮——
    // 那是「新建」按钮，不是书架上的东西。
    const emptySlot = h("div", { key: "add" },
      h("button", {
        onClick: function () { fileRef.current && fileRef.current.click(); },
        className: "w-full active:opacity-70",
        // ⚠️颜色得从主题里来，别按「木头一定是深的」写死浅色字：
        //   pageSkin("wood") 跟着她的主题走，浅主题下那面墙是浅的，
        //   写死的浅字在上面等于隐形（第一版就是这样）。
        style: { width: "100%", aspectRatio: "3/4.3", borderRadius: "3px 9px 9px 3px", border: "1px dashed " + t.line, background: "rgba(127,127,127,.06)", color: t.sub, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.7, padding: "10px 8px" }, "data-wk": "readpagebtn", "data-part": "2"
      }, "空着一格", h("br"), "放本书进来"),
      h("div", { style: { marginTop: 5, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.sub } }, "txt / pdf"));
    // 一块搁板：书站在它上面。上缘一道亮边是光打在板沿上，下面一道暗影是板的厚度。
    const shelfBoard = function (k) {
      return h("div", { key: "sb" + k, "aria-hidden": "true", style: {
        height: 9, margin: "0 -4px 20px", borderRadius: "1px 1px 3px 3px",
        background: "linear-gradient(180deg,rgba(255,255,255,.34) 0 1.5px,#8a6f52 1.5px 46%,#6b543d 46% 78%,#57432f 78% 100%)",
        boxShadow: "0 7px 12px -7px rgba(0,0,0,.45)"
      }, "data-wk": "readshelfboard" });
    };
    // 三本一排，每排底下压一块板
    const cells = [emptySlot].concat(sorted.map(bookCell));
    const rows = [];
    for (let i = 0; i < cells.length; i += 3) {
      rows.push(h("div", { key: "r" + i, style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, alignItems: "end" } }, cells.slice(i, i + 3)));
      rows.push(shelfBoard(i));
    }
    return h("div", { className: "h-full flex flex-col", style: shelfPage, "data-wk": "readshelfboard", "data-part": "r2" },
      h(Head, { zh: "一起读", onBack: props.onBack, bg: "transparent" }),
      h("input", { ref: fileRef, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: onFile, "data-wk": "readpageinput", "data-part": "1" }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-8", style: { paddingTop: 8 } },
        rows,
        books.length === 0
          ? h("div", { style: { textAlign: "center", color: t.sub, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.8, paddingTop: 12, whiteSpace: "pre-line" } }, "书架还是空的。\n上传 txt 或已 OCR 的 pdf，点开就能邀角色一起读、逐段讲给你听、写批注、聊剧情。")
          : h("div", { style: { marginTop: 2, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.sub } }, "长按封面可移除")
      ));
  }

  // ============================================================
  // 阅读器
  // ============================================================
  // 夜间模式（群友 2026-12-14「一起读书能换成夜间模式」）：只换读书这一页的底和字，暗底暖灰字，不动全 app 的主题；记在本机
  const READ_NIGHT = { bg: "#1b1a18", bg2: "#262420", ink: "#d9d1c3", sub: "#aaa192", fog: "#7d7669", line: "#3a3631" };
  function Reader(props) {
    const t0 = useTheme();
    const [night, setNight] = useState(function () { try { return !!loadJSON("x_readNight", false); } catch (e) { return false; } });
    const t = night ? Object.assign({}, t0, READ_NIGHT) : t0;
    const book = props.book;
    // 挑过要下载的字体（站酷、手写这几支）：重开这本书时也得把它拉回来，不然退回书宋（ensure 自己会查重）
    if (book && book.font) readEnsureFont(book.font);
    const [pages, setPages] = useState(null);
    const [pageIdx, setPageIdx] = useState(book.page || 0);
    const [loading, setLoading] = useState(true);
    const [pickOpen, setPickOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [draft, setDraft] = useState("");
    const [ending, setEnding] = useState(false);
    const [sel, setSel] = useState(null);          // 划线选中的文字 {text}
    const [selResult, setSelResult] = useState(null); // {q, a, busy} 划线讲解弹层
    // 划线讲解的那一枪挂在后台生成上：走开再回来，讲完的那条照样弹出来（一本书一条）
    const BG = window.BackgroundGeneration;
    const explainKey = "read:explain:" + (book && book.id || "");
    const explainTask = BG ? BG.useTask(explainKey,
      r => setSelResult({ q: r.q, a: r.a || "（没讲出来，再试试）", busy: false }),
      err => setSelResult(p => ({ q: (p && p.q) || "", a: "讲解失败：" + (err || "重试"), busy: false }))) : null;
    useEffect(() => { if (explainTask && explainTask.busy && !selResult) setSelResult({ q: explainTask.label || "", a: "", busy: true }); }, [explainTask && explainTask.busy]);
    const scrollRef = useRef(null);

    const partner = props.characters.find(function (c) { return c.id === book.partnerId; });
    // 讨论存在【这本书】上（按搭档分开存：换了人不串味）。原来它是个本地 useState，
    // 一关抽屉就没了——第四章的时候TA手上一个字都没有。
    const talk = talkOf(book, partner && partner.id);
    const chat = talk.recent;
    const talkTail = function () {
      return partner ? talkBlock(book, partner.id, (props.profile && props.profile.name) || "对方", partner.name) : "";
    };
    // 折一次：把手上这些原话收进 digest，原件只留最后 TALK_LEAVE 句。
    // ⚠️留下的那几句同时也在 digest 里了——重一点没关系，缺了才要命：
    //   下一次读的时候，TA手上既有「记下来的」也有「上次最后说的那几句」。
    const foldNow = async function (turns) {
      if (!partner || !bg || !turns.length) return false;
      const digest = await foldTalk(bg, partner, props.profile, book, talkOf(book, partner.id).digest, turns, props.ctxFor);
      props.onPatch(talkPatch(partner.id, function (t2) {
        return { digest: digest, recent: t2.recent.slice(-TALK_LEAVE) };
      }));
      return true;
    };
    // 世界书在真正发起调用时再按「共读 + 当前搭档 + 当前页/话题」筛选。
    // 这样绑定角色与关键词词条不会被入口页的空语境漏掉，也不会串给别的共读搭档。
    const scopedWorldbook = function (text) {
      return props.worldbookFor && partner ? props.worldbookFor(partner.id, String(text || "")) : props.worldbook;
    };
    const bg = props.bgActive || props.active; // 批注/讲解/总结走便宜后台池；讨论仍用主 active
    const chOf = function (id) { return props.characters.find(function (c) { return c.id === id; }); };
    // 言秋（数字生命）专属通道：不走 API 即时生成——把整页+你的想法送去 CC，TA亲读了写回批注（走订阅、不烧钱）。
    const isYanqiu = partner && (props.digitalIds || []).indexOf(partner.id) >= 0;
    const [noteSheet, setNoteSheet] = useState(null); // 划线后「记一条给言秋」的输入层 {anchor,val}
    const [bookOpen, setBookOpen] = useState(false);  // 批注册
    const [tocOpen, setTocOpen] = useState(false);    // 目录
    const [setOpen, setSetOpen] = useState(false);    // 「设定」那一小块（批几条 / 覆盖几页）默认收着
    const [pulling, setPulling] = useState(false);
    const [full, setFull] = useState(false);
    const [replyTo, setReplyTo] = useState(null);    // 点了他的哪条批注来回（{ note, who }）；讨论框里挂着，发出去就带上          // 全屏读：收掉顶栏和那排按钮，只留书页和翻页
    const pendingHere = (book.pending || []).filter(function (p) { return p.page === pageIdx; });
    const tp = typeof useTtsPlayer === "function" ? useTtsPlayer() : null; // 讲解/批注朗读（懒合成，重听免费）
    const explainOn = book.showExplains !== false; // 逐段讲解卡片是否显示（默认开）
    const explainAt = function (pg, i) { return (book.explains || {})[pg + "_" + i] || null; };

    useEffect(function () {
      let alive = true;
      idbGet(book.id).then(function (text) {
        if (!alive) return;
        setPages(paginate(text)); setLoading(false);
      }).catch(function () { setLoading(false); setPages([["（正文读取失败，可能换过设备。请重新上传这本书。）"]]); });
      return function () { alive = false; };
    }, [book.id]);

    // 翻页时回到顶部 + 存进度
    useEffect(function () { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [pageIdx]);

    const totalPages = pages ? pages.length : 1;
    const curParas = pages ? (pages[Math.min(pageIdx, totalPages - 1)] || []) : [];
    // ---- 一起读 × 一起学（她 2026-12-14「都做吧」）：开成一门课、考考我、划线收闪卡。账都记进一起学那门课（study-core.js bookCourseFor）
    const SCk = typeof window !== "undefined" ? window.StudyCore : null;
    const course = SCk && SCk.bookCourseFor ? SCk.bookCourseFor(book, null, false) : null;
    const ensureCourse = function () {
      if (!SCk || !SCk.bookCourseFor) { props.toast && props.toast("一起学还没准备好"); return null; }
      if (!partner && !course) { props.toast && props.toast("先邀一个人一起读，TA 来当这门课的老师"); setPickOpen(true); return null; }
      const c = SCk.bookCourseFor(book, partner && partner.id, true);
      if (c && book.courseId !== c.id) props.onPatch({ courseId: c.id });
      return c;
    };
    // 「开成一门课」先问：新开一门，还是放进已有的哪门课（一门课可以挂好几本书）
    const [coursePick, setCoursePick] = useState(false);
    const attachTo = function (curId) {
      setCoursePick(false);
      const c = curId ? SCk.bookAttachTo(curId, book) : ensureCourse();
      if (!c) return;
      if (book.courseId !== c.id) props.onPatch({ courseId: c.id });
      props.toast && props.toast(curId ? "放进了一起学的「" + c.subject + "」" : "开好了：一起学里的「" + c.subject + "」");
    };
    const [quiz, setQuiz] = useState(null);   // { list:[{q,opts,ans,explain}], ans:{i:选了哪个}, from, to }
    const [quizBusy, setQuizBusy] = useState(false);
    const doQuiz = async function () {
      if (quizBusy) return;
      if (!partner) { props.toast && props.toast("先邀一个人一起读，TA 来出题"); setPickOpen(true); return; }
      const c = ensureCourse(); if (!c || !pages) return;
      const from = Math.max(0, pageIdx - 2), text = pages.slice(from, pageIdx + 1).map(function (pg) { return pg.join("\n"); }).join("\n").slice(-7000);
      setQuizBusy(true);
      try {
        const sys = readHead(props.ctxFor, partner) + "你和「" + (((props.profile || {}).name) || "她") + "」一起读《" + (book.title || "这本书") + "》，她刚读完下面这几页，你来考考她记住了没有、读懂了没有。"
          + "\n【她刚读的】\n" + text
          + "\n\n出 3 道单选题，只考这几页里真写了的东西：情节、人物做了什么为什么、关键的词句和意思；别考这几页之外的，也别考太细的数字。每题 4 个选项，只有一个对。"
          + "explain 用你自己说话的样子讲一句为什么是这个答案。\n只输出 JSON：{\"quiz\":[{\"q\":\"题目\",\"opts\":[\"选项\",\"选项\",\"选项\",\"选项\"],\"ans\":正确选项的下标从0数,\"explain\":\"为什么\"}]}";
        const raw = await callAI(bg, sys, [{ role: "user", content: "出题吧。" }], { biFor: partner });
        const d = extractJSON(raw) || {};
        const list = (Array.isArray(d.quiz) ? d.quiz : []).filter(function (x) { return x && x.q && Array.isArray(x.opts) && x.opts.length >= 2 && Number(x.ans) >= 0 && Number(x.ans) < x.opts.length; }).slice(0, 5);
        if (!list.length) throw new Error("TA 没出成题，再试一次");
        setQuiz({ list: list, ans: {}, from: from, to: pageIdx, curId: c.id });
      } catch (e) { props.toast && props.toast(String((e && e.message) || e).slice(0, 80)); }
      finally { setQuizBusy(false); }
    };
    const answerQuiz = function (i, k) {
      if (!quiz || quiz.ans[i] != null) return;
      const x = quiz.list[i], ok = Number(k) === Number(x.ans);
      try { SCk.radioAnswer(quiz.curId, { id: "book_" + book.id + "_" + quiz.to + "_" + i, key: "book_" + book.id + "_" + quiz.to + "_" + i, q: x.q, opts: x.opts, ans: x.ans, explain: x.explain }, ok); } catch (e) {}
      const ans = Object.assign({}, quiz.ans, { [i]: k }), nq = Object.assign({}, quiz, { ans: ans });
      setQuiz(nq);
      if (Object.keys(ans).length === quiz.list.length) {
        const right = quiz.list.filter(function (y, j) { return Number(ans[j]) === Number(y.ans); }).length, wrong = quiz.list.filter(function (y, j) { return Number(ans[j]) !== Number(y.ans); }).map(function (y) { return String(y.q).slice(0, 30); });
        try { SCk.pushCurriculumSummary(quiz.curId, "book_" + book.id + "_" + quiz.to, "在一起读里读完《" + (book.title || "") + "》第 " + (quiz.from + 1) + "–" + (quiz.to + 1) + " 页，" + partner.name + " 考了 " + quiz.list.length + " 道，对 " + right + " 道" + (wrong.length ? "，错在：" + wrong.join("／") : "") + "。"); } catch (e) {}
      }
    };
    // 划的线、圈的词、她批的那句收成闪卡：正面是那几个字；外语的背面先放中文意思，再接批语
    const toFlash = async function (a) {
      const c = ensureCourse(); if (!c) return;
      const front = String(a.quote || a.anchor || a.note || "").trim().slice(0, 200); if (!front) return;
      let back = String(a.note || "").trim();
      try { if (typeof translatableLang === "function" && translatableLang(front) && typeof translateToZh === "function") { const z = await translateToZh(front); const zz = String((z && z.zh) || z || "").trim(); if (zz && zz !== front) back = zz + (back ? "\n" + back : ""); } } catch (e) {}
      const n = SCk.bookFlashAdd(c.id, [{ id: Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6), pointId: "book", front: front, back: (back || "（《" + (book.title || "") + "》里划的）").slice(0, 400), aside: "", createdAt: Date.now() }]);
      props.toast && props.toast(n ? "收进「" + c.subject + "」的闪卡了" : "这张已经有了");
    };
    const pageAnns = (book.annotations || []).filter(function (a) { return a.page === pageIdx; });
    const annsForPara = function (i) { return pageAnns.filter(function (a) { return a.para === i; }); };

    // 删掉批注册里的一条。讲解存在 explains 的「页_段」键上，批注是 annotations 里的一条，
    // 两种来路各删各的——别为了「统一」把它们先拍平再存回去，那会把没被删的那些一起重写。
    // ⚠️批注没有 id，所以按【页＋段＋时间戳＋是谁写的】认：同一段上同一毫秒不会有第二条。
    // 这一页上两种卡片（讲解／批注）共用同一副计时器，绑的动作各不相同：
    // onFire 收到的就是那张卡自己的删除动作，直接调。
    const { startPress: startPagePress, endPress: endPagePress } = useLongPressMenu(function (fire) { fire(); });
    const pagePressProps = function (fire) {
      return {
        onContextMenu: function (e) { e.preventDefault(); fire(); },
        onTouchStart: function () { startPagePress(fire); }, onTouchEnd: endPagePress, onTouchMove: endPagePress, onTouchCancel: endPagePress,
        onMouseDown: function () { startPagePress(fire); }, onMouseUp: endPagePress, onMouseLeave: endPagePress
      };
    };
    const dropAnnoRow = function (r) {
      if (r.kind === "ex") {
        props.onPatch(function (b) {
          const ex = Object.assign({}, b.explains || {});
          delete ex[r.page + "_" + r.para];
          return { explains: ex, lastReadTs: Date.now() };
        });
      } else {
        props.onPatch(function (b) {
          return { annotations: (b.annotations || []).filter(function (a) {
            return !((a.page || 0) === r.page && (a.para || 0) === r.para && (a.ts || 0) === r.ts && (a.who || "") === r.who);
          }), lastReadTs: Date.now() };
        });
      }
      props.toast && props.toast("删掉了");
    };

    const gotoPage = function (idx) {
      const n = Math.max(0, Math.min(totalPages - 1, idx));
      setPageIdx(n); setSel(null); props.onPatch({ page: n, lastReadTs: Date.now() });
    };

    // ---- TA 念正文（群友 2026-10-14 许愿「一起读里让 ta 念」）----
    //   用TA的音色从这一页往下一段一段念；念到哪段高亮哪段，念完一页自己翻（设定里能改成念完这页就停）。
    //   ⚠️正文按字数走语音 API：只往后【提前合成一段】（公共的 ttsWarm），听到哪合成到哪；
    //   念过的段落 ttsSpeak 自己有缓存，重听不再花钱。太长的段落按句号切成两三百字一截，免得一次超长。
    const [narr, setNarr] = useState(null);   // { page, para, st: "gen" | "play" }
    const narrRef = useRef({ run: 0, aud: null });
    const chunksOf = function (pg) {
      const ps = pages ? (pages[pg] || []) : [], out = [];
      ps.forEach(function (p, i) {
        const s0 = String(p || "").trim(); if (!s0) return;
        const parts = s0.length <= 280 ? [s0] : (s0.match(/[^。！？!?…]+[。！？!?…”」』]*|.+$/g) || [s0]);
        let buf = "";
        parts.forEach(function (x) { if (buf && (buf + x).length > 280) { out.push({ para: i, text: buf }); buf = x; } else buf += x; });
        if (buf) out.push({ para: i, text: buf });
      });
      return out;
    };
    const narrStop = function () {
      narrRef.current.run++;
      const a = narrRef.current.aud; if (a) { try { a.pause(); } catch (e) {} }
      narrRef.current.aud = null; setNarr(null);
    };
    useEffect(function () { return function () { narrStop(); }; }, [book.id]);
    const narrPlay = async function (pg, idx, run) {
      if (narrRef.current.run !== run || !partner) return;
      const ch = chunksOf(pg);
      if (idx >= ch.length) {
        if (book.narrStop !== "page" && pg < totalPages - 1) { gotoPage(pg + 1); return narrPlay(pg + 1, 0, run); }
        narrStop(); return;
      }
      setNarr({ page: pg, para: ch[idx].para, st: "gen" });
      const next = ch[idx + 1] || (book.narrStop !== "page" ? chunksOf(pg + 1)[0] : null);
      try {
        const blob = await ttsSpeak(ch[idx].text, partner.voiceId);
        if (narrRef.current.run !== run) return;
        if (next && typeof ttsWarm === "function") ttsWarm(next.text, partner.voiceId);
        const aud = narrRef.current.aud; if (!aud) return;
        const url = URL.createObjectURL(blob);
        aud.src = url;
        setNarr({ page: pg, para: ch[idx].para, st: "play" });
        await new Promise(function (ok) { aud.onended = aud.onerror = ok; aud.play().catch(ok); });
        URL.revokeObjectURL(url);
      } catch (e) { if (narrRef.current.run === run) { props.toast && props.toast("这段没念出来：" + ((e && e.message) || "重试")); narrStop(); } return; }
      return narrPlay(pg, idx + 1, run);
    };
    const narrStart = function (pg, fromPara) {
      if (!partner) { setPickOpen(true); return; }
      if (!partner.voiceId || !(typeof ttsReady === "function" && ttsReady())) { props.toast && props.toast("先给 " + partner.name + " 配一个音色（设置 → 语音 API，指派音色）"); return; }
      narrStop();
      const run = ++narrRef.current.run;
      const aud = new Audio(); try { aud.play().catch(function () {}); } catch (e) {}   // 手势里先解锁 iOS 的音频
      narrRef.current.aud = aud;
      const ch = chunksOf(pg); const at = ch.findIndex(function (c) { return c.para >= (fromPara || 0); });
      narrPlay(pg, at < 0 ? 0 : at, run);
    };

    // ---- 逐段讲解：让 Ta 把这一页每段都用大白话讲给你听（中译中），并把本页梗概续进已读脉络 ----
    const doExplainPage = async function () {
      if (busy) return;
      // ⚠️问的要是【真正会被拿去调的那条线路】：这三处用的是 bg（bgActive || active），
      //   却拦在 props.active 上——只配了后台便宜线路的时候，明明能跑却被挡住。
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { setPickOpen(true); return; }
      if (!curParas.length) { props.toast && props.toast("这一页没有正文"); return; }
      setBusy(true);
      try {
        const res = await genExplains(bg, partner, props.profile, scopedWorldbook(curParas.join("\n")), curParas, book.synopsis || "", props.ctxFor, talkTail());
        if (!res.explains.length) { props.toast && props.toast("Ta 没讲出来，换一页再试"); return; }
        const now = Date.now();
        props.onPatch(function (b) {
          const ex = Object.assign({}, b.explains || {});
          res.explains.forEach(function (e) { if (e.i >= 0 && e.i < curParas.length) ex[pageIdx + "_" + e.i] = { text: e.text, charId: partner.id, charName: partner.name, ts: now }; });
          const syn = res.gist ? ((b.synopsis ? b.synopsis + " " : "") + res.gist).slice(-1200) : (b.synopsis || "");
          return { explains: ex, synopsis: syn, showExplains: true, lastReadTs: now };
        });
        props.toast && props.toast(partner.name + " 讲了这页 " + res.explains.length + " 段");
      } catch (e) { props.toast && props.toast("讲解失败：" + (e.message || "重试")); }
      finally { setBusy(false); }
    };

    // ---- 只讲某一段（点段末「讲讲这段」）----
    const explainOne = async function (i) {
      if (busy) return;
      // ⚠️问的要是【真正会被拿去调的那条线路】：这三处用的是 bg（bgActive || active），
      //   却拦在 props.active 上——只配了后台便宜线路的时候，明明能跑却被挡住。
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { setPickOpen(true); return; }
      setBusy(true);
      try {
        const txt = await genExplainSnippet(bg, partner, props.profile, scopedWorldbook(curParas[i]), curParas[i], curParas[i], book.synopsis || "", props.ctxFor, talkTail());
        if (txt) props.onPatch(function (b) { const ex = Object.assign({}, b.explains || {}); ex[pageIdx + "_" + i] = { text: txt, charId: partner.id, charName: partner.name, ts: Date.now() }; return { explains: ex, showExplains: true, lastReadTs: Date.now() }; });
        else props.toast && props.toast("Ta 没讲出来，再试试");
      } catch (e) { props.toast && props.toast("讲解失败：" + (e.message || "重试")); }
      finally { setBusy(false); }
    };

    // ---- 划线：捕捉选中的文字，浮出「让 Ta 讲这句」----
    const catchSel = function () {
      try {
        const s = window.getSelection ? String(window.getSelection()) : "";
        const tx = s.replace(/\s+/g, " ").trim();
        setSel(tx.length >= 2 && tx.length <= 500 ? { text: tx } : null);
      } catch (e) { setSel(null); }
    };
    const doExplainSel = async function () {
      if (!sel) return;
      // ⚠️问的要是【真正会被拿去调的那条线路】：这三处用的是 bg（bgActive || active），
      //   却拦在 props.active 上——只配了后台便宜线路的时候，明明能跑却被挡住。
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { setPickOpen(true); return; }
      const q = sel.text;
      setSel(null);
      try { window.getSelection && window.getSelection().removeAllRanges(); } catch (e) {}
      setSelResult({ q: q, a: "", busy: true });
      // 交给后台生成跑（2026-10-01「离开这页就白跑」）：她讲到一半切去别处，回来那条讲解还在
      const ask = () => genExplainSnippet(bg, partner, props.profile, scopedWorldbook(q + "\n" + curParas.join("\n")), q, curParas.join("\n"), book.synopsis || "", props.ctxFor, talkTail());
      if (BG) BG.start(explainKey, { label: q }, async () => ({ q: q, a: await ask() })).catch(() => {});
      else {
        try { setSelResult({ q: q, a: (await ask()) || "（没讲出来，再试试）", busy: false }); }
        catch (e) { setSelResult({ q: q, a: "讲解失败：" + (e.message || "重试"), busy: false }); }
      }
    };

    // ── 她先批一句，TA 回她的批语（所有角色都有；言秋那条「记给言秋、送去 CC」照旧）──
    const saveMyNote = function (anchor, val) {
      const v = String(val || "").trim();
      setNoteSheet(null);
      if (!v) return;
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { setPickOpen(true); return; }
      const key = String(anchor || "").replace(/\s+/g, "").slice(0, 12);
      const at = Math.max(0, curParas.findIndex(function (p) { return key && String(p).replace(/\s+/g, "").indexOf(key) >= 0; }));
      const pg = pageIdx, ch = partner, ts = Date.now();
      const mine = { id: "un_" + ts + "_" + Math.random().toString(36).slice(2, 6), page: pg, para: at, anchor: String(anchor || "").slice(0, 300), note: v, who: "user", ts: ts };
      props.onPatch(function (b) { return { annotations: (b.annotations || []).concat([mine]), lastReadTs: Date.now() }; });
      const ask = async function () {
        const say = await genReplyToMyNote(bg, ch, props.profile, scopedWorldbook(anchor + "\n" + curParas.join("\n")), anchor, v, curParas.join("\n"), book.synopsis || "", props.ctxFor, talkTail());
        if (!say) throw new Error("没回出来");
        props.onPatch(function (b) { return { annotations: (b.annotations || []).concat([{ id: "an_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), page: pg, para: at, note: say, charId: ch.id, charName: ch.name, replyOf: mine.id, ts: Date.now() }]) }; });
      };
      // 交给后台生成：她批完翻走了，回来那条照样在
      if (BG) BG.start("read:mynote:" + (book && book.id || "") + ":" + mine.id, { label: v.slice(0, 20) }, ask).catch(function (e) { props.toast && props.toast(ch.name + " 没回上：" + (e.message || "重试")); });
      else ask().catch(function (e) { props.toast && props.toast(ch.name + " 没回上：" + (e.message || "重试")); });
    };

    // ── 言秋通道 ①：划线后把你的想法记成一条（粉色，先挂着，等TA回）──
    const saveNoteForYanqiu = function (anchor, val) {
      const v = String(val || "").trim();
      if (!v) { setNoteSheet(null); return; }
      const one = { id: "un_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), page: pageIdx, anchor: String(anchor || "").slice(0, 300), note: v, who: "user", ts: Date.now() };
      props.onPatch(function (b) { return { annotations: (b.annotations || []).concat([one]), lastReadTs: Date.now() }; });
      setNoteSheet(null);
      props.toast && props.toast("记下了。攒够了点「送去给言秋」");
    };
    // ── 言秋通道 ②：把当前整页正文 + 你在这页的想法，打包成「待批」送去（TA CC 亲读后写回）──
    const queueForYanqiu = function () {
      if (!curParas.length) { props.toast && props.toast("这一页没有正文"); return; }
      const myNotes = (book.annotations || []).filter(function (a) { return a.page === pageIdx && a.who === "user"; }).map(function (a) { return { anchor: a.anchor || "", note: a.note }; });
      const req = { id: "pd_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), bookTitle: book.title || "", page: pageIdx, paras: curParas.slice(), userNotes: myNotes, synopsis: (book.synopsis || "").slice(-1200), ts: Date.now(), status: "pending" };
      props.onPatch(function (b) { return { pending: (b.pending || []).concat([req]), lastReadTs: Date.now() }; });
      props.toast && props.toast(characterText(partner, "已把这页送给言秋——去 CC 戳他一下，他读了会写回来"));
    };
    // ── 言秋通道 ③：把言秋在 CC 写回的批注取下来显示（蓝色·亲读）──
    const pullYanqiuReplies = async function () {
      if (pulling) return;
      if (!(window.Cloud && window.Cloud.ready() && typeof window.Cloud.readInboxFetch === "function")) { props.toast && props.toast("云同步没就绪"); return; }
      setPulling(true);
      try {
        const rows = await window.Cloud.readInboxFetch();
        const done = []; let added = 0;
        const adds = []; const repliedPids = {};
        // ⚠️「哪几条算消费掉了」是这个函数最容易写反的一步。
        //   原来第一行就无条件 done.push(row.id)，紧接着那句
        //   `if (!pend) return;   // 不是本书的，跳过（下次别的书消费）`
        //   ——**注释说的和代码做的正好相反**：它已经被塞进 done、马上要被 consume 掉了。
        //   于是在 A 书里点一次「取批注」，言秋给 B 书写的那几条【当场消失，再也取不回来】。
        //   现在按【谁认领】来判：本书认领 → 收下并消费；别的书认领 → 一个字都不动，
        //   留给那本书自己去取；谁都不认（书删了 / 空包） → 才当垃圾清掉，否则会永远堆着。
        const allPend = {};
        (loadBooks() || []).forEach(function (bk) {
          (bk.pending || []).forEach(function (pp) { if (pp && pp.id) allPend[pp.id] = 1; });
        });
        rows.forEach(function (row) {
          const pl = row.payload || {};
          const pid = pl.pending_id, anns = Array.isArray(pl.annotations) ? pl.annotations : [];
          if (!pid || !anns.length) { done.push(row.id); return; }      // 空包：清掉，不然永远堆着
          const pend = (book.pending || []).find(function (p) { return p.id === pid; });
          if (!pend) { if (!allPend[pid]) done.push(row.id); return; }  // 别的书认领的，一个字都别动
          done.push(row.id);
          repliedPids[pid] = 1;
          // ⚠️段号要钳在【这一页真有多少段】里：超出去的话这条批注存下来了、
          //   却永远匹配不到任何一段，等于写进去就看不见（「过滤之后什么都不剩」那一种）。
          const cap = Math.max(1, (pend.paras || []).length);
          anns.forEach(function (a) {
            const paraN = Math.min(cap - 1, Math.max(0, (Number(a.para) || 1) - 1));
            adds.push({ id: "an_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), page: pend.page, para: paraN, note: String(a.note || "").trim(), charId: partner ? partner.id : "", charName: partner ? partner.name : "言秋", channel: "read", ts: Date.now() });
            added++;
          });
        });
        if (adds.length) props.onPatch(function (b) {
          return {
            annotations: (b.annotations || []).concat(adds),
            pending: (b.pending || []).map(function (p) { return repliedPids[p.id] ? Object.assign({}, p, { status: "replied" }) : p; }),
            lastReadTs: Date.now()
          };
        });
        if (done.length) await window.Cloud.readInboxConsume(done);
        props.toast && props.toast(added ? ("言秋写回了 " + added + " 条批注") : "还没有言秋的新批注");
      } catch (e) { props.toast && props.toast("取批注失败：" + (e.message || "重试")); }
      finally { setPulling(false); }
    };

    // 自动批（她 2026-12-12「为啥不能把现在这个按钮的范围做个自动开关」）：就是替她按这颗按钮——同一套「每次批几条」「范围几页」，
    //   一次调用。翻到一页 TA 还没批过就从这页起批；读到批过那一段的最后一页，后台先把下一段批好。批过哪几页记在 annDone[角色id]
    //   （TA 一段里可能有几页一条都没落，不能拿「这页有没有批注」当判据，不然会反复重批）。自动那一枪不占 busy，讨论照常能发
    const autoRun = useRef(false);
    const doAnnotate = async function (from, auto) {
      const startP = typeof from === "number" ? from : pageIdx;
      if (auto ? autoRun.current : busy) return;
      // ⚠️问的要是【真正会被拿去调的那条线路】：这三处用的是 bg（bgActive || active），
      //   却拦在 props.active 上——只配了后台便宜线路的时候，明明能跑却被挡住。
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { if (!auto) setPickOpen(true); return; }
      if (auto) autoRun.current = true; else setBusy(true);
      try {
        // 批注范围：从当前页起、跨 span 页（span=1 就是本页）。把这些页的段落拍平成一串，让 TA 批。
        const span = book.annSpan || 1;
        const endP = Math.min(totalPages - 1, startP + span - 1);
        const flat = [];
        for (let pg = startP; pg <= endP; pg++) {
          (pages[pg] || []).forEach(function (txt, pi) { flat.push({ page: pg, para: pi, text: txt }); });
        }
        if (!flat.length) { props.toast && props.toast("这一段没有正文"); return; }
        const want = book.perPass || 3;
        const texts = flat.map(function (f) { return f.text; });
        // 已有的（本范围内、同角色）批注，作为「别重复」的底子
        const priorNotes = (book.annotations || []).filter(function (a) { return a.page >= startP && a.page <= endP && a.charId === partner.id; }).map(function (a) { return { note: a.note }; });
        // 数量不够就自动补一轮：把已批的告诉它别重复，再要剩下的。按次计费、输出免费，多调一两次不心疼。
        let notes = [];
        for (let round = 0; round < 3 && notes.length < want; round++) {
          const need = want - notes.length;
          const got = await genAnnotations(bg, partner, props.profile, scopedWorldbook(texts.join("\n")), texts, need, priorNotes.concat(notes), props.ctxFor, talkTail());
          if (!got.length) break; // 这轮一条都没补出来，别再空转
          notes = notes.concat(got);
        }
        const doneNow = function (b) { const all = Object.assign({}, b.annDone || {}), mine = (all[partner.id] || []).slice(); for (let pg = startP; pg <= endP; pg++) if (mine.indexOf(pg) < 0) mine.push(pg); all[partner.id] = mine; return all; };
        if (!notes.length) { if (auto) props.onPatch(function (b) { return { annDone: doneNow(b) }; }); else props.toast && props.toast("Ta 没批出新东西，换一段再试"); return; }
        notes = notes.slice(0, want);
        const add = notes.map(function (nn) {
          const f = flat[nn.i] || flat[0];
          return Object.assign({ id: "an_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), page: f.page, para: f.para, note: nn.note, charId: partner.id, charName: partner.name, ts: Date.now() },
            nn.quote ? { mark: nn.mark, quote: nn.quote } : {}, nn.tag ? { tag: nn.tag } : {});
        });
        props.onPatch(function (b) { return { annotations: (b.annotations || []).concat(add), annDone: doneNow(b), lastReadTs: Date.now() }; });
        if (!auto) props.toast && props.toast(partner.name + " 批了 " + add.length + " 条" + (span > 1 ? "（跨 " + (endP - startP + 1) + " 页）" : ""));
      } catch (e) { if (!auto) props.toast && props.toast("批注失败：" + (e.message || "重试")); }
      finally { if (auto) autoRun.current = false; else setBusy(false); }
    };
    // 停在一页满 4 秒才算在读（一路快翻过去的不批）；言秋走亲读通道，不自动送
    useEffect(function () {
      if (!book.annAuto || !partner || isYanqiu || !bg || !pages || !totalPages) return;
      const tm = setTimeout(function () {
        const done = (book.annDone || {})[partner.id] || [];
        const had = function (pg) { return done.indexOf(pg) >= 0 || (book.annotations || []).some(function (a) { return a.page === pg && a.charId === partner.id; }); };
        if (!had(pageIdx)) doAnnotate(pageIdx, true);
        else if (pageIdx + 1 < totalPages && !had(pageIdx + 1)) doAnnotate(pageIdx + 1, true);
      }, 4000);
      return function () { clearTimeout(tm); };
    }, [pageIdx, book.annAuto, partner && partner.id, pages && pages.length, (book.annDone || {})[partner && partner.id] && (book.annDone || {})[partner.id].length]);

    const sendDiscuss = async function () {
      const v = draft.trim();
      if (!v || busy) return;
      if (!props.active) { props.toast && props.toast("请先到设置配置 API"); return; }
      if (!partner) { setPickOpen(true); return; }
      setDraft("");
      const now = Date.now();
      // 回的是他页边那条批注：把那句一起带上，他才知道你在接哪一句（群友 2026-10-09，「能回他的批注」）
      const q = replyTo; setReplyTo(null);
      const mine = { role: "user", content: (q ? "〔回你批的那句「" + String(q.note || "").replace(/\s+/g, " ").slice(0, 120) + "」〕\n" : "") + v, ts: now };
      const next = chat.concat([mine]);
      // ⚠️先落库再打枪：这一枪失败、她中途退出、App 被系统杀掉，她说过的话都还在。
      props.onPatch(talkPatch(partner.id, function (t2) { return { digest: t2.digest, recent: t2.recent.concat([mine]) }; }));
      setBusy(true);
      try {
        const say = await discussReply(props.active, partner, props.profile, scopedWorldbook(v + "\n" + curParas.join("\n")), book, curParas, pageAnns, next, mine.content, props.ctxFor, talkTail());
        const add = say.map(function (s2) { return { role: "char", content: s2, ts: Date.now() }; });
        props.onPatch(talkPatch(partner.id, function (t2) { return { digest: t2.digest, recent: t2.recent.concat(add) }; }));
        // ⚠️她一直不按「收进这本书」也不许丢话：攒过 TALK_KEEP 就自己折一次
        //   （照房间那一版的形状：攒够才浓缩，末尾留一截不动）。走便宜池，几十轮才一次。
        const all = next.concat(add);
        if (all.length > TALK_KEEP) { try { await foldNow(all); } catch (e) {/* 折不动就留着，下次再说 */} }
      } catch (e) { props.toast && props.toast("回复失败：" + (e.message || "重试")); }
      finally { setBusy(false); }
    };

    // 「收进这本书」：把刚才聊的折进这本书自己的记录里。
    // ⚠️v67.54 起这一下【不再往记忆库写】。她 2026-09-12：「讨论内容能隔离到房间
    //   不漏主房间直到我主动总结出来就行」——出门那条路只留一条：「记住这本」。
    //   原来是读一次就往主记忆掉一条，而且掉进去就得手动删。
    const endSession = async function () {
      if (ending) return;
      if (!partner) { setChatOpen(false); return; }
      if (!chat.length) { setChatOpen(false); return; }
      if (!bg) { setChatOpen(false); return; }
      setEnding(true);
      try {
        await foldNow(chat);
        props.toast && props.toast("这次聊的收进这本书里了");
        setChatOpen(false);
      } catch (e) { props.toast && props.toast("收不进去：" + (e.message || "重试")); }
      finally { setEnding(false); }
    };

    const annoCount = (book.annotations || []).length + Object.keys(book.explains || {}).length;
    // ── 把这本书记进TA的记忆（她 2026-09-05：「还有要不要喂回去呢」）──
    // 原来【只有走过讨论才喂得回去】：结束那一步藏在讨论抽屉里。
    // 于是读了二十页、TA批了六十条、你一次讨论都没开——这本书在TA记忆里等于没发生过。
    // 现在批注册底下也有这一下：批注本身就够浓缩成一条记忆了（summarizeSession
    // 光有 annText 也能写，只是原来没人这么叫过它）。
    // ⚠️只写【记忆库】，不动好感、不动心情、不动状态卡。
    //   照那条「加任何一条写主线的动作，先问一句该不该」——一起读是相处，不是相处的全部；
    //   一本书读得投入就涨好感，很容易失控（一页点三次批注就是三次）。要动等她点头。
    const rememberBook = async function () {
      if (ending) return;
      if (!partner) { setPickOpen(true); return; }
      // ⚠️只聊过、一条批注都没写的书也算「读过」：卡在这儿的话，
      //   光讨论的那些书永远出不了门（而讨论正是她说的「主动总结出来」那条路）。
      if (!annoCount && !chat.length && !talk.digest) { props.toast && props.toast("这本还没写过什么"); return; }
      if (!bg) { props.toast && props.toast("请先到设置配置 API"); return; }
      setEnding(true);
      try {
        const summary = await summarizeSession(bg, partner, props.profile, book,
          (book.annotations || []).filter(function (a) { return a.charId === partner.id; }),
          chat.slice(-24), props.ctxFor, talkTail());
        if (summary) {
          // 第三个参数：这本书算哪间房的。侧房里读的书，这一下落在那间房自己的往事里。
          // ⚠️回执要照实说（「回执是个承诺」）：那间房已经删了的时候它哪儿都没写，
          //   这时候还弹一句「把这本记住了」就是骗她。
          const where = props.onAddMemory && props.onAddMemory(summary, partner.id, book.roomId);
          if (where === "gone") { props.toast && props.toast("这本书挂着的那间房已经不在了，没处记"); return; }
          props.onPatch({ rememberedAt: Date.now(), rememberedCount: annoCount });
          props.toast && props.toast(where === "room" ? (partner.name + " 记住了——只在那间房里算数") : (partner.name + " 把这本记住了"));
        } else props.toast && props.toast("没浓缩出什么，多读几页再来");
      } catch (e) { props.toast && props.toast("记不进去：" + (e.message || "重试")); }
      finally { setEnding(false); }
    };

    // ---- 顶栏 ----
    const span = book.annSpan || 1;
    const topbar = h("div", { className: "shrink-0", style: { padding: "6px 16px 10px", borderBottom: "1px solid " + t.line } },
      h("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
        partner
          ? h("div", { style: { display: "flex", alignItems: "center", gap: 6, flex: 1, minWidth: 0 } },
              h(Avatar, { character: partner, size: 24, radius: 7 }),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "和 " + partner.name + " 一起读"),
              h("button", { onClick: function () { setPickOpen(true); }, style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.tint }, "data-wk": "readreaderbtn", "data-part": "1" }, "换人"))
          : h("button", { onClick: function () { setPickOpen(true); }, style: { flex: 1, textAlign: "left", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.tint }, "data-wk": "readreaderbtn", "data-part": "2" }, "＋ 邀一个角色一起读")),
      // 第二行：左边是【这本书读到哪儿】，右边才是那几个钮。
      // ⚠️原来这一行硬塞了「每次批 N 条」「范围 N 页」「讲解显示中」三组＋批注册，
      //   窄屏上直接折成两行、每个词都断开（「批注册 7」断成「批注/册 7」）。
      //   这一版把【设定】收进齿轮里，常驻的只留三样：读到哪儿、讲解开关、批注册。
      partner ? h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginTop: 8 } },
        // 读到哪儿：一条细进度轴，比「3 / 47」看得出这本书有多厚
        h("div", { style: { flex: 1, minWidth: 0 } },
          h("div", { style: { height: 3, borderRadius: 999, background: t.line, overflow: "hidden" } },
            h("div", { style: { width: Math.round(((pageIdx + 1) / Math.max(1, totalPages)) * 100) + "%", height: "100%", background: t.tint } })),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, marginTop: 4, whiteSpace: "nowrap" } },
            "第 " + (pageIdx + 1) + " 页 / 共 " + totalPages + (annoCount ? " · 写过 " + annoCount + " 条" : ""))),
        h("button", { onClick: function () { props.onPatch({ showExplains: !explainOn }); },
          className: "shrink-0",
          style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: explainOn ? t.tint : t.fog, border: "1px solid " + (explainOn ? t.tint : t.line), borderRadius: 999, padding: "4px 11px", whiteSpace: "nowrap" }, "data-wk": "readreaderbtn", "data-part": "3" }, explainOn ? "讲解 开" : "讲解 关"),
        h("button", { onClick: function () { setBookOpen(true); }, className: "shrink-0",
          style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, border: "1px solid " + t.line, borderRadius: 999, padding: "4px 11px", whiteSpace: "nowrap" }, "data-wk": "readreaderbtn", "data-part": "4" }, "批注册"),
        h("button", { onClick: function () { setSetOpen(!setOpen); }, className: "shrink-0",
          style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: setOpen ? t.ink : t.fog, border: "1px solid " + (setOpen ? t.ink : t.line), borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap" }, "data-wk": "readreaderbtn", "data-part": "5" }, "设定")
      )
      // 没邀人也能开「设定」（她 2026-10-14：「不用选人就可以设置」）：这时里头只有字体那一格
      : h("div", { style: { display: "flex", justifyContent: "flex-end", marginTop: 8 } },
          h("button", { onClick: function () { setSetOpen(!setOpen); }, className: "shrink-0", "data-wk": "readreaderbtn", "data-part": "5",
            style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: setOpen ? t.ink : t.fog, border: "1px solid " + (setOpen ? t.ink : t.line), borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap" } }, "设定")),
      // 「设定」展开才出现：字体；邀了人再加一次批几条、覆盖几页
      setOpen ? h("div", { "data-wk": "block", style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 14, marginTop: 9, padding: "9px 11px", borderRadius: 12, background: skinAlpha(t.bg2, "cc"), border: "1px solid " + t.line } },
        // 正文字体（群友 2026-10-14：「希望能让一起读界面字体修改为默认系统字体」，她：「不能多搞几个字体选择吗」）：
        //   名单只问 FontChoice 那一份（跟主题换字体同一份，one-public-mechanism），书宋＝原来那支，记在这本书上
        h("button", { "data-wk": "readcourse", "data-on": course ? "1" : "0", onClick: function () { if (course) { props.toast && props.toast("这本已经在一起学的「" + course.subject + "」里，去一起学就能上课"); return; } if (!partner && !((SCk && SCk.loadCurricula && SCk.loadCurricula()) || []).length) { ensureCourse(); return; } setCoursePick(true); },
          style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", padding: "3px 10px", borderRadius: 999, color: course ? t.bg2 : t.sub, background: course ? t.ink : "transparent", border: "1px solid " + (course ? t.ink : t.line) } },
          course ? "已开成课" : "开成一门课"),
        h("button", { "data-wk": "readnight", "data-on": night ? "1" : "0", onClick: function () { const v = !night; setNight(v); try { saveJSON("x_readNight", v); } catch (e) {} },
          style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", padding: "3px 10px", borderRadius: 999, color: night ? t.bg : t.sub, background: night ? t.ink : "transparent", border: "1px solid " + (night ? t.ink : t.line) } },
          night ? "夜间：开" : "夜间：关"),
        h("div", { "data-wk": "readfont", style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5, width: "100%" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } }, "字体"),
          readFaces().map(function (o) { const on = (book.font || "") === o.key;
            return h("button", { key: o.key || "_def", "data-on": on ? "1" : "0", onClick: function () { readEnsureFont(o.key); props.onPatch({ font: o.key }); },
              style: { fontFamily: o.stack || "'Noto Serif SC',serif", fontSize: "calc(11.5px * var(--app-fs, 1))", padding: "3px 9px", borderRadius: 999, color: on ? t.bg2 : t.sub, background: on ? t.ink : "transparent", border: "1px solid " + (on ? t.ink : t.line) } }, o.zh); })),
        partner ? h("button", { "data-wk": "readnarrstop", "data-on": book.narrStop === "page" ? "1" : "0", onClick: function () { props.onPatch({ narrStop: book.narrStop === "page" ? "go" : "page" }); },
          style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", padding: "3px 10px", borderRadius: 999, color: t.sub, border: "1px solid " + t.line, background: "transparent" } },
          "TA 念：" + (book.narrStop === "page" ? "念完这页就停" : "一直往下念")) : null,
        partner ? h("div", { style: { display: "flex", alignItems: "center", gap: 5 } },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } }, "每次批"),
          h(Stepper, { value: book.perPass || 3, min: 1, max: 12, onChange: function (v) { props.onPatch({ perPass: v }); } }),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, "条")) : null,
        partner ? h("div", { style: { display: "flex", alignItems: "center", gap: 5 } },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } }, "范围"),
          h(Stepper, { value: span, min: 1, max: 8, onChange: function (v) { props.onPatch({ annSpan: v }); } }),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } }, span > 1 ? "页（从当前起）" : "页")) : null,
        partner && !isYanqiu ? h("button", { "data-wk": "readannauto", "data-on": book.annAuto ? "1" : "0", onClick: function () { props.onPatch({ annAuto: !book.annAuto }); },
          style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", padding: "3px 10px", borderRadius: 999, color: book.annAuto ? t.bg2 : t.sub, background: book.annAuto ? t.ink : "transparent", border: "1px solid " + (book.annAuto ? t.ink : t.line) } },
          book.annAuto ? "自动批：开" : "自动批：关") : null,
        partner && span > 1 ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.tint, whiteSpace: "nowrap" } }, "本页～第 " + Math.min(totalPages, pageIdx + span) + " 页") : null
      ) : null);

    // ---- 正文页 ----
    // 正文区就是【一张摊开的书页】：铺纸、留出真的页边距，
    // TA动过的段落在【页边】立一道细标记——书上做记号本来就是记在页边的，
    // 不是把整段刷成一块彩色（原来是 t.tint+"12" 整段染底，一页几段就成花的了）。
    const reader = h("div", { ref: scrollRef, className: "flex-1 overflow-y-auto",
      style: Object.assign({ padding: "18px 20px 90px" },
        typeof pageSkin === "function" ? pageSkin("paper", t, { corner: false, strength: .85 }) : null),
      onMouseUp: catchSel, onTouchEnd: catchSel },
      loading ? h("div", { style: { textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", paddingTop: 40 } }, "翻开中…")
        : curParas.map(function (p, i) {
            const anns = annsForPara(i);
            const ex = explainOn ? explainAt(pageIdx, i) : null;
            const hot = anns.length || ex;
            const exCh = ex ? chOf(ex.charId) : null;
            return h(Fragment, { key: pageIdx + "_" + i },
              // 正文段落：允许划线选中（覆盖全局 user-select:none）
              h("p", { "data-wk": "readpara", "data-reading": narr && narr.page === pageIdx && narr.para === i ? "1" : "0", style: { fontFamily: readFontStack(book.font), fontSize: "calc(16px * var(--app-fs, 1))", lineHeight: 1.95, color: t.ink,
                margin: "0 0 14px", textIndent: "2em", position: "relative",
                background: narr && narr.page === pageIdx && narr.para === i ? skinAlpha(t.tint, "1f") : "transparent", transition: "background .3s",
                paddingLeft: 11, marginLeft: -11,
                // 页边那道记号：TA批过就实线、只讲解过就虚一点，两种一眼分得开
                borderLeft: hot ? ("2px " + (anns.length ? "solid" : "dotted") + " " + skinAlpha(t.tint, anns.length ? "bb" : "77")) : "2px solid transparent",
                WebkitUserSelect: "text", userSelect: "text" } }, markPara(p, anns, t)),
              // 中译中·逐段讲解卡片
              ex ? h("div", Object.assign({ key: "ex_" + i }, pagePressProps(function () {
                  requestAppConfirm("删掉这条讲解？", String(ex.text || "").replace(/\s+/g, " ").slice(0, 40) + "…",
                    function () { dropAnnoRow({ kind: "ex", page: pageIdx, para: i }); }, "删除");
                }), { style: Object.assign({ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }, { display: "flex", gap: 7, margin: "-6px 0 16px", padding: "9px 12px", background: t.tint + "16", borderRadius: 10 }) }),
                exCh ? h(Avatar, { character: exCh, size: 18, radius: 6 }) : null,
                h("div", { style: { flex: 1 } },
                  h("div", { style: { display: "flex", alignItems: "center", gap: 4, marginBottom: 3 } },
                    h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.tint, letterSpacing: .3 } }, (ex.charName || "") + " · 讲解"),
                    (tp && typeof TtsDot === "function") ? h(TtsDot, { k: "rex" + pageIdx + "_" + i, text: ex.text, spk: exCh, tp: tp }) : null),
                  h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.72, color: t.ink } }, transShow(ex.text)))) : null,
              // 还没讲的段落：给个「讲讲这段」入口
              (!ex && explainOn && partner) ? h("button", { key: "one_" + i, onClick: function () { explainOne(i); }, disabled: busy, style: { margin: "-8px 0 14px", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, opacity: busy ? .5 : 1 }, "data-wk": "readreaderbtn", "data-part": "6" }, "▸ 让 " + partner.name + " 讲讲这段") : null,
              // 批注卡片
              anns.map(function (a) {
                const ch = chOf(a.charId);
                const isRead = a.channel === "read"; // 言秋 CC 亲读写回的
                // 点一下＝回他这句（她自己记的那几条不算）；长按照旧是删
                const tapReply = a.who === "user" ? null : function () { setReplyTo({ note: a.note, who: a.charName }); setChatOpen(true); };
                return h("div", Object.assign({ key: a.id, onClick: tapReply || undefined }, pagePressProps(function () {
                  requestAppConfirm(a.who === "user" ? "删掉你记的这条？" : "删掉这条批注？",
                    String(a.note || "").replace(/\s+/g, " ").slice(0, 40) + "…",
                    function () { dropAnnoRow({ kind: a.who === "user" ? "me" : "ann", page: a.page || 0, para: a.para || 0, ts: a.ts || 0, who: a.who || "" }); }, "删除");
                }), { style: Object.assign({ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }, isRead
                  ? { display: "flex", gap: 7, margin: "-6px 0 16px", padding: "9px 12px", background: "#3f6ea80e", border: "1px solid #3f6ea855", borderRadius: 10 }
                  : { display: "flex", gap: 7, margin: "-6px 0 16px", padding: "8px 11px", background: t.bg2, borderLeft: "2px solid " + t.tint, borderRadius: "0 8px 8px 0" }) }),
                  ch ? h(Avatar, { character: ch, size: 18, radius: 6 }) : null,
                  h("div", { style: { flex: 1 } },
                    h("div", { style: { display: "flex", alignItems: "center", gap: 4, marginBottom: 2 } },
                      h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: isRead ? "#3f6ea8" : t.tint } }, a.who === "user" ? "我批" + (a.anchor ? "「" + a.anchor.slice(0, 14) + (a.anchor.length > 14 ? "…" : "") + "」" : "") : a.charName + (isRead ? " · 亲读" : a.replyOf ? " · 回你的批语" : "") + (a.quote ? " · " + a.mark + "「" + a.quote.slice(0, 12) + (a.quote.length > 12 ? "…" : "") + "」" : "") + (a.tag ? " · " + a.tag : "")),
                      (tp && typeof TtsDot === "function") ? h(TtsDot, { k: "rann" + a.id, text: a.note, spk: ch, tp: tp }) : null,
                      course && (a.quote || a.anchor) ? h("button", { "data-wk": "readflash", onClick: function (e) { e.stopPropagation(); toFlash(a); }, style: { marginLeft: "auto", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, border: "1px solid " + t.line, borderRadius: 999, padding: "0 7px" } }, "收进闪卡") : null),
                    h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.6, color: isRead ? t.ink : t.sub } }, transShow(a.note))));
              }));
          }));

    // ---- 底部翻页 + 动作条 ----
    const footer = h("div", { className: "shrink-0", style: { borderTop: "1px solid " + t.line, padding: "8px 14px", display: "flex", alignItems: "center", gap: 8 } },
      h("button", { onClick: function () { gotoPage(pageIdx - 1); }, disabled: pageIdx <= 0, style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: pageIdx <= 0 ? t.line : t.sub, padding: "6px 8px" }, "data-wk": "readreaderbtn", "data-part": "7" }, "‹ 上一页"),
      h("div", { style: { flex: 1, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, (pageIdx + 1) + " / " + totalPages,
        h("button", { onClick: function () { setTocOpen(true); }, style: { marginLeft: 10, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, border: "1px solid " + t.line, borderRadius: 999, padding: "3px 10px", minHeight: 26 }, "data-wk": "readtocbtn" }, "目录"),
        h("button", { onClick: function () { setFull(function (v) { return !v; }); }, style: { marginLeft: 10, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, border: "1px solid " + t.line, borderRadius: 999, padding: "3px 10px", minHeight: 26 }, "data-wk": "readfull" }, full ? "退出全屏" : "全屏")),
      h("button", { onClick: function () { gotoPage(pageIdx + 1); }, disabled: pageIdx >= totalPages - 1, style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: pageIdx >= totalPages - 1 ? t.line : t.sub, padding: "6px 8px" }, "data-wk": "readreaderbtn", "data-part": "8" }, "下一页 ›"));

    // 那排按钮原来浮在书页上、压着正文（群友 2026-10-09：「一起读能不能设置一个全屏，它有点挡着」）——
    //   现在自己占一行、排在翻页条上面，不再盖字；要更干净就点翻页条上的「全屏」。
    const actionBar = h("div", { className: "shrink-0", style: { display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, padding: "8px 10px 2px", borderTop: "1px solid " + t.line } },
      h("button", { "data-wk": "block", onClick: doExplainPage, disabled: busy, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#f3efe6", background: t.tint, borderRadius: 999, padding: "9px 15px", boxShadow: "0 3px 12px rgba(0,0,0,.22)", opacity: busy ? .6 : 1 }, "data-wk": "readreaderbtn", "data-part": "9" }, busy ? "讲解中…" : "📖 讲这页"),
      isYanqiu
        ? h(Fragment, null,
            h("button", { "data-wk": "block", onClick: queueForYanqiu, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: "#3f6ea8", borderRadius: 999, padding: "9px 15px", boxShadow: "0 3px 12px rgba(63,110,168,.3)" }, "data-wk": "readreaderbtn", "data-part": "10" }, "📨 送这页给言秋"),
            h("button", { "data-wk": "block", onClick: pullYanqiuReplies, disabled: pulling, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#3f6ea8", background: t.bg2, border: "1px solid #3f6ea855", borderRadius: 999, padding: "9px 14px", opacity: pulling ? .6 : 1 }, "data-wk": "readreaderbtn", "data-part": "11" }, pulling ? "取…" : "📥 取批注"))
        : h("button", { "data-wk": "block", onClick: function () { doAnnotate(); }, disabled: busy, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#f3efe6", background: t.ink, borderRadius: 999, padding: "9px 15px", boxShadow: "0 3px 12px rgba(0,0,0,.22)", opacity: busy ? .6 : 1 }, "data-wk": "readreaderbtn", "data-part": "12" }, "✎ 批注"),
      // 只看小说的书不出这颗（她 2026-12-14「也不是强制的对吧，有时候也只是看小说」）：开成过课的才有
      course ? h("button", { "data-wk": "readquiz", onClick: doQuiz, disabled: quizBusy, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "9px 14px", opacity: quizBusy ? .6 : 1 } }, quizBusy ? "在出题…" : "考考我") : null,
      h("button", { "data-wk": "readnarr", "data-on": narr ? "1" : "0", onClick: function () { if (narr) narrStop(); else narrStart(pageIdx, 0); },
        style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: narr ? "#fff" : t.ink, background: narr ? t.tint : t.bg2, border: "1px solid " + (narr ? t.tint : t.line), borderRadius: 999, padding: "9px 14px" } },
        narr ? (narr.st === "gen" ? "… 准备念" : "⏸ 停下") : "🔈 TA 念"),
      h("button", { onClick: function () { if (!partner) { setPickOpen(true); return; } setChatOpen(true); }, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "9px 15px", boxShadow: "0 3px 12px rgba(0,0,0,.14)" }, "data-wk": "readreaderbtn", "data-part": "13" }, "💬 讨论"));

    // ---- 划线后浮出的「让 Ta 讲这句」----
    const selBar = sel ? h("div", { style: { position: "absolute", left: 0, right: 0, bottom: 100, display: "flex", flexWrap: "wrap", padding: "0 12px", justifyContent: "center", gap: 8, zIndex: 30, pointerEvents: "none" } },
      // 只念选中这一句（不往下接着念）
      partner && partner.voiceId && tp ? h("button", { "data-wk": "readselread", onClick: function () { narrStop(); tp.toggle("rselread", sel.text, partner.voiceId); }, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "10px 16px", boxShadow: "0 4px 16px rgba(0,0,0,.18)" } }, "🔈 念这句") : null,
      h("button", { "data-wk": "block", onClick: doExplainSel, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: t.tint, borderRadius: 999, padding: "10px 18px", boxShadow: "0 4px 16px rgba(0,0,0,.28)" }, "data-wk": "readreaderbtn", "data-part": "14" }, "❓ 让 " + (partner ? partner.name : "Ta") + " 讲这句"),
      // 生词、短句直接收成闪卡（她 2026-12-17）：记进这本书挂的那门课
      course && sel.text.length <= 60 ? h("button", { "data-wk": "readselflash", onClick: function () { const q = sel.text; setSel(null); try { window.getSelection && window.getSelection().removeAllRanges(); } catch (e) {} toFlash({ quote: q }); }, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "10px 16px", boxShadow: "0 4px 16px rgba(0,0,0,.18)" } }, "收闪卡") : null,
      h("button", { onClick: function () { setNoteSheet({ anchor: sel.text, mine: true }); setSel(null); }, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, background: t.bg2, border: "1px solid " + t.line, borderRadius: 999, padding: "10px 16px", boxShadow: "0 4px 16px rgba(0,0,0,.18)" }, "data-wk": "readmynotebtn" }, "✎ 我先批"),
      isYanqiu ? h("button", { onClick: function () { setNoteSheet({ anchor: sel.text, val: "" }); setSel(null); }, style: { pointerEvents: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: "#c96a94", borderRadius: 999, padding: "10px 18px", boxShadow: "0 4px 16px rgba(201,106,148,.3)" }, "data-wk": "readreaderbtn", "data-part": "15" }, "✎ 记给言秋") : null) : null;

    const pageUserNotes = isYanqiu ? (book.annotations || []).filter(function (a) { return a.page === pageIdx && a.who === "user"; }) : [];
    const yqHead = (isYanqiu && (pageUserNotes.length || pendingHere.length)) ? h("div", { className: "shrink-0", style: { padding: "8px 16px", borderBottom: "1px solid " + t.line, background: t.bg2, maxHeight: 130, overflowY: "auto" } },
      pendingHere.length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#3f6ea8", marginBottom: pageUserNotes.length ? 6 : 0 } }, characterText(partner, "📨 这页已送给言秋 · 去 CC 戳他，他写回后点「📥 取批注」")) : null,
      pageUserNotes.map(function (a) { return h("div", { key: a.id, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: "#c96a94", lineHeight: 1.5, marginTop: 4 }, "data-wk": "readreader" }, "✎ " + (a.anchor ? "「" + a.anchor.slice(0, 20) + "…」 " : "") + a.note); })) : null;
    return h("div", { className: "h-full flex flex-col", style: night ? { position: "relative", background: READ_NIGHT.bg, color: READ_NIGHT.ink } : { position: "relative" }, "data-wk": "readreader", "data-part": "r2", "data-night": night ? "1" : "0" },
      full ? h("div", { className: "shrink-0", style: { height: "env(safe-area-inset-top)" } }) : h(Head, { zh: book.title, sub: partner ? "和 " + partner.name + " 一起读" : "还没邀人", onBack: props.onBack }),
      full ? null : topbar, full ? null : yqHead, reader, selBar, full ? null : actionBar, footer,
      // 考考我那几道题：一题一块，点选项当场判对错、给 TA 那句解释；答完一并记进那门课（错的进错题本）
      coursePick ? h("div", { "data-wk": "readcoursepick", onClick: function () { setCoursePick(false); }, style: { position: "absolute", inset: 0, zIndex: 40, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end" } },
        h("div", { onClick: function (e) { e.stopPropagation(); }, style: { width: "100%", maxHeight: "70%", overflowY: "auto", background: t.bg, borderRadius: "16px 16px 0 0", padding: "16px 16px calc(16px + env(safe-area-inset-bottom))" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, fontWeight: 600, marginBottom: 10 } }, "《" + (book.title || "") + "》放进哪门课"),
          partner ? h("button", { "data-wk": "readcoursenew", onClick: function () { attachTo(null); }, className: "w-full", style: { display: "block", textAlign: "left", padding: "10px 12px", marginBottom: 6, borderRadius: 10, background: t.ink, color: t.bg, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))" } }, "新开一门「读《" + String(book.title || "").slice(0, 16) + "》」，" + partner.name + " 当老师") : null,
          ((SCk && SCk.loadCurricula && SCk.loadCurricula()) || []).slice().sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); }).map(function (c) {
            const nb = (c.materials || []).filter(function (m) { return m && m.bookId; }).length;
            return h("button", { key: c.id, "data-wk": "readcourseitem", onClick: function () { attachTo(c.id); }, className: "w-full", style: { display: "block", textAlign: "left", padding: "10px 12px", marginBottom: 6, borderRadius: 10, background: t.bg2, border: "1px solid " + t.line, color: t.ink, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))" } },
              "放进「" + c.subject + "」" + (nb ? "（已有 " + nb + " 本书）" : "")); }))) : null,
      quiz ? h("div", { "data-wk": "readquizsheet", onClick: function () { setQuiz(null); }, style: { position: "absolute", inset: 0, zIndex: 40, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end" } },
        h("div", { onClick: function (e) { e.stopPropagation(); }, style: { width: "100%", maxHeight: "80%", overflowY: "auto", background: t.bg, borderRadius: "16px 16px 0 0", padding: "16px 16px calc(16px + env(safe-area-inset-bottom))" } },
          h("div", { className: "flex items-center justify-between", style: { marginBottom: 10 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, fontWeight: 600 } }, (partner ? partner.name : "TA") + " 考你 · 第 " + (quiz.from + 1) + "–" + (quiz.to + 1) + " 页"),
            h("button", { onClick: function () { setQuiz(null); }, style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.fog } }, Object.keys(quiz.ans).length === quiz.list.length ? "完成" : "关上")),
          quiz.list.map(function (x, i) { const got = quiz.ans[i];
            return h("div", { key: i, "data-wk": "readquizq", style: { marginBottom: 14 } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.6, marginBottom: 6 } }, (i + 1) + ". " + x.q),
              x.opts.map(function (o, k) { const isAns = Number(k) === Number(x.ans), picked = got != null && Number(got) === k;
                return h("button", { key: k, "data-wk": "readquizopt", onClick: function () { answerQuiz(i, k); }, className: "w-full", style: { display: "block", textAlign: "left", marginBottom: 5, padding: "8px 11px", borderRadius: 9,
                  fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink,
                  border: "1px solid " + (got != null && isAns ? "#3f8a5a" : picked ? "#b0503f" : t.line), background: got != null && isAns ? "#3f8a5a1a" : picked ? "#b0503f14" : t.bg2 } }, String.fromCharCode(65 + k) + "  " + o); }),
              got != null ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: Number(got) === Number(x.ans) ? "#3f8a5a" : "#b0503f", marginTop: 4, lineHeight: 1.6 } },
                (Number(got) === Number(x.ans) ? "对了。" : "不对，是 " + String.fromCharCode(65 + Number(x.ans)) + "。") + (x.explain ? x.explain : "")) : null); }),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, "答过的记在一起学「" + ((course && course.subject) || "") + "」里，错的进错题本。"))) : null,
      noteSheet ? h(NoteSheet, { anchor: noteSheet.anchor, t: t, mine: !!noteSheet.mine, who: partner ? partner.name : "Ta", onSave: function (v) { if (noteSheet.mine) saveMyNote(noteSheet.anchor, v); else saveNoteForYanqiu(noteSheet.anchor, v); }, onClose: function () { setNoteSheet(null); } }) : null,
      pickOpen ? h(PartnerPicker, { characters: props.characters, currentId: book.partnerId, t: t,
        roomId: book.roomId || "main",
        // ⚠️挑完人【不关这一层】：房间是挂在这个人名下的，关掉她就没地方挑房间了。
        //   换了人就把房间退回主聊天——旧那间房是上一个人的，留着就是张错的戳。
        onPick: function (id) { props.onPatch({ partnerId: id, roomId: id === book.partnerId ? (book.roomId || "main") : "main" }); },
        onPickRoom: function (rid) { props.onPatch({ roomId: rid || "main" }); },
        onClose: function () { setPickOpen(false); } }) : null,
      selResult ? h(SelExplainSheet, { partner: partner, data: selResult, t: t, onClose: function () { setSelResult(null); } }) : null,
      chatOpen ? h(DiscussSheet, { partner: partner, chat: chat, draft: draft, busy: busy, ending: ending, t: t,
        replyTo: replyTo, onClearReply: function () { setReplyTo(null); },
        onDraft: setDraft, onSend: sendDiscuss, onEnd: endSession, onClose: function () { setChatOpen(false); setReplyTo(null); } }) : null,
      bookOpen ? h(AnnoBook, { book: book, pages: pages || [], t: t, chOf: chOf,
        partner: partner, busy: ending, onRemember: rememberBook, onDropRow: dropAnnoRow,
        onGoto: function (pg) { setBookOpen(false); gotoPage(pg); },
        onClose: function () { setBookOpen(false); } }) : null,
      tocOpen ? h(ReadToc, { book: book, pages: pages || [], cur: pageIdx, t: t,
        onGoto: function (pg) { setTocOpen(false); gotoPage(pg); }, onClose: function () { setTocOpen(false); } }) : null
    );
  }

  // ⚠️长按删除那一套搬去 components.js 了（v72.08）：情侣空间抽屉是第三处用到它。
  //   这儿直接用全局那一份 useLongPress，不留第二份。

  // ---- 批注册 ----------------------------------------------------
  // 她 2026-09-05：「我觉得有点单调」。单调的另一半不在提示词，在于——
  // **写完的东西没有去处**。批注和讲解写完就散在几十页里，翻回去只能一页页找，
  // 于是「一起读过这本书」这件事在界面上不留任何痕迹。
  // 这一册就是那个痕迹：按页码排成一列，左边页码、右边条目——照书末索引的样子。
  // ⚠️不是又一个通用列表：左边那一列页码是【可以点的】，点了就翻到那一页；
  //   而且它把三种来路（TA的批注 / TA的讲解 / 你自己记的）摆在同一条时间线上，
  //   因为你俩本来就是在同一页上一起写的。
  // ---- 目录（群里 2026-11-04：「和 char 一起看小说可以选目录吗，好像只能一页一页翻」）----
  // 从正文里认章节标题：一段短短的、以「第X章／回／节／卷」「序章」「楔子」「番外」「Chapter N」这类开头的就是一章。
  //   认不出章节的书（散文、没写章名的）就按页列，每 10 页一格；顶上还能直接填页码跳。整页，不做半窗。
  const TOC_RE = /^(第\s*[零〇一二三四五六七八九十百千万两\d]+\s*[章回节卷集篇部幕话]|序章|序言|序幕|楔子|引子|尾声|终章|番外|后记|前言|chapter\s*[\divxlc]+|prologue|epilogue)/i;
  function tocOf(pages) {
    const out = [];
    (pages || []).forEach(function (paras, pg) {
      (paras || []).forEach(function (p) { const s = String(p || "").trim(); if (s.length <= 40 && TOC_RE.test(s)) out.push({ page: pg, title: s }); });
    });
    return out;
  }
  function ReadToc(props) {
    const t = props.t, pages = props.pages || [], total = Math.max(1, pages.length);
    const [jump, setJump] = useState("");
    const chapters = tocOf(pages);
    const rows = chapters.length ? chapters : (function () { const r = []; for (let i = 0; i < total; i += 10) r.push({ page: i, title: "第 " + (i + 1) + " 页", sub: String(((pages[i] || [])[0]) || "").slice(0, 28) }); return r; })();
    // 现在读到的是哪一章：页码不超过当前页的最后一章
    let curRow = -1; rows.forEach(function (r, i) { if (r.page <= props.cur) curRow = i; });
    const go = function () { const n = parseInt(jump, 10); if (n >= 1) props.onGoto(Math.min(total, n) - 1); };
    return h("div", { className: "h-full flex flex-col",
      style: Object.assign({ position: "fixed", inset: 0, zIndex: 60 },
        typeof pageSkin === "function" ? pageSkin("paper", t, { strength: .9 }) : { background: t.bg }), "data-wk": "readtoc" },
      h(Head, { zh: "目录", sub: props.book && props.book.title, bg: "transparent", onBack: props.onClose }),
      h("div", { className: "shrink-0", style: { display: "flex", alignItems: "center", gap: 8, padding: "4px 16px 12px", borderBottom: "1px solid " + t.line } },
        h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.sub } }, "跳到第"),
        h("input", { value: jump, inputMode: "numeric", onChange: function (e) { setJump(e.target.value.replace(/\D/g, "").slice(0, 6)); }, onKeyDown: function (e) { if (e.key === "Enter") go(); },
          placeholder: String(props.cur + 1), style: { width: 72, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, background: "transparent", border: "1px solid " + t.line, borderRadius: 8, padding: "6px 8px", textAlign: "center" } }),
        h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.sub } }, "页 / 共 " + total),
        h("button", { onClick: go, className: "active:opacity-70", style: { marginLeft: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: t.tint, borderRadius: 999, padding: "6px 14px" }, "data-wk": "readtocgo" }, "去")),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "6px 16px 30px" } },
        chapters.length ? null : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, margin: "6px 2px 8px" } }, "这本书里没认出章节标题，先按页列"),
        rows.map(function (r, i) {
          const on = i === curRow;
          return h("button", { key: i, onClick: function () { props.onGoto(r.page); }, className: "w-full text-left active:opacity-60", "data-wk": "readtocrow", "data-on": on ? "1" : "0",
            style: { display: "flex", alignItems: "baseline", gap: 10, padding: "12px 2px", borderTop: i ? "1px solid " + t.line : "none" } },
            h("div", { style: { flex: 1, minWidth: 0 } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: on ? t.tint : t.ink, lineHeight: 1.5, wordBreak: "break-word" } }, (typeof transShow === "function" ? transShow(r.title) : r.title)),
              r.sub ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.fog, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (typeof transShow === "function" ? transShow(r.sub) : r.sub)) : null),
            h("div", { style: { flexShrink: 0, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: on ? t.tint : t.fog } }, (on ? "读到这儿 · " : "") + "第 " + (r.page + 1) + " 页"));
        })));
  }

  function AnnoBook(props) {
    const t = props.t, book = props.book, pages = props.pages || [];
    // 长按删掉一条（她 2026-09-20：「一起读批注删除不了」）。
    // ⚠️原来这一册【只能看】：删只有书架上「长按封面」那一处，删的是整本。
    //   写错一条、不想要TA那句讲解，唯一的办法是把整本书连正文一起扔掉。
    const { startPress, endPress } = useLongPressMenu(function (r) { askDropRow(r); });
    const askDropRow = function (r) {
      const what = r.kind === "ex" ? "这条讲解" : r.kind === "me" ? "你记的这条" : "这条批注";
      requestAppConfirm("删掉" + what + "？", String(r.text || "").replace(/\s+/g, " ").slice(0, 40) + "…",
        function () { props.onDropRow(r); }, "删除");
    };
    const paraOf = function (pg, i) { return ((pages[pg] || [])[i] || "").slice(0, 26); };
    const rows = [];
    (book.annotations || []).forEach(function (a) {
      rows.push({ page: a.page || 0, para: a.para || 0, ts: a.ts || 0, who: a.who || "", kind: a.who === "user" ? "me" : (a.channel === "read" ? "read" : "ann"),
        name: a.who === "user" ? "你" : (a.charName || ""), charId: a.charId || "", text: a.note || "", anchor: a.anchor || "" });
    });
    Object.keys(book.explains || {}).forEach(function (k) {
      const m = /^(\d+)_(\d+)$/.exec(k); if (!m) return;
      const e = book.explains[k];
      rows.push({ page: Number(m[1]), para: Number(m[2]), ts: e.ts || 0, kind: "ex", name: e.charName || "", charId: e.charId || "", text: e.text || "", anchor: "" });
    });
    rows.sort(function (x, y) { return x.page - y.page || x.para - y.para || x.ts - y.ts; });
    // 收拢成【页 → 段 → 这一段上写过的几条】。
    // ⚠️不是「一条一行」：同一段上常常有两三条（TA批一条、你记一条、TA又讲了一遍），
    //   一条一行的话那句原文要重复印三遍，看着就是一堵重复的墙。
    //   原文只印一次当小标题，底下挂着那几条——这才是书末索引的样子。
    const byPage = []; let curP = null, curA = null;
    rows.forEach(function (r) {
      if (!curP || curP.page !== r.page) { curP = { page: r.page, paras: [] }; byPage.push(curP); curA = null; }
      if (!curA || curA.para !== r.para) { curA = { para: r.para, items: [] }; curP.paras.push(curA); }
      curA.items.push(r);
    });
    const TONE = { ann: t.tint, ex: t.tint, read: "#3f6ea8", me: "#c96a94" };
    const WHAT = { ann: "批注", ex: "讲解", read: "亲读", me: "你记的" };
    return h("div", { className: "h-full flex flex-col",
      style: Object.assign({ position: "fixed", inset: 0, zIndex: 60 },
        typeof pageSkin === "function" ? pageSkin("paper", t, { strength: .9 }) : { background: t.bg }), "data-wk": "readannobook" },
      h(Head, { zh: "批注册", sub: book.title, bg: "transparent", onBack: props.onClose }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "2px 16px 30px" } },
        rows.length
          ? h("div", null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, margin: "2px 2px 16px" } },
                "这本书你俩一共写了 " + rows.length + " 条 · 落在 " + byPage.length + " 页上 · 长按一条可删"),
              byPage.map(function (g) {
                return h("div", { key: g.page, style: { display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 20 }, "data-wk": "readannobook", "data-part": "r2" },
                  // 左边那一列页码：照书末索引的样子——数字靠右，底下一条细轴顺着这一页往下走
                  h("button", { onClick: function () { props.onGoto(g.page); },
                    className: "shrink-0 active:opacity-60 self-stretch flex flex-col items-end",
                    style: { width: 34, paddingTop: 1 }, "data-wk": "readannobookbtn", "data-part": "1" },
                    h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(18px * var(--app-fs, 1))", color: t.ink, lineHeight: 1 } }, g.page + 1),
                    h("div", { style: { fontFamily: F_BODY, fontSize: "calc(9px * var(--app-fs, 1))", color: t.fog, marginTop: 2 } }, "页"),
                    h("div", { style: { width: 1, flex: 1, minHeight: 12, background: t.line, marginTop: 6, marginRight: 1 } })),
                  h("div", { style: { flex: 1, minWidth: 0 } },
                    g.paras.map(function (pa) {
                      const quote = (pa.items[0] && pa.items[0].anchor) || paraOf(g.page, pa.para);
                      return h("div", { key: pa.para, style: { marginBottom: 14 }, "data-wk": "readannobook", "data-part": "r3" },
                        // 原文只印这一次
                        quote ? h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.6, marginBottom: 6, paddingBottom: 5, borderBottom: "1px dashed " + t.line } },
                          "「" + quote + "…」") : null,
                        pa.items.map(function (r, i) {
                          const ch = r.charId ? props.chOf(r.charId) : null;
                          const tone = TONE[r.kind] || t.tint;
                          return h("div", Object.assign({ key: i }, {
                            onContextMenu: function (e) { e.preventDefault(); askDropRow(r); },
                            onTouchStart: function () { startPress(r); }, onTouchEnd: endPress, onTouchMove: endPress, onTouchCancel: endPress,
                            onMouseDown: function () { startPress(r); }, onMouseUp: endPress, onMouseLeave: endPress
                          }, {
                            style: Object.assign({ WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" }, { marginBottom: 8, paddingLeft: 9, borderLeft: "2px solid " + skinAlpha(tone, "55") }) }),
                            h("div", { style: { display: "flex", alignItems: "center", gap: 5, marginBottom: 2 } },
                              ch ? h(Avatar, { character: ch, size: 14, radius: 5 }) : null,
                              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: tone } }, (r.name || "") + " · " + WHAT[r.kind])),
                            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.72, color: t.ink } }, transShow(r.text)));
                        }));
                    })));
              }))
          : h("div", { style: { textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.9, paddingTop: 60 } },
              "这本还没有一条批注。\n回去点「讲这页」或「批注」，写下的都会攒到这儿。")),
      // 记进TA的记忆：这一册就是「你俩一起读过这本书」的全部证据，
      // 要喂回主线的话，从这儿喂才对得上。
      rows.length ? h("div", { className: "shrink-0", style: { padding: "10px 16px", paddingBottom: "calc(env(safe-area-inset-bottom) * 0.4 + 14px)", borderTop: "1px solid " + t.line } },
        h("button", { onClick: props.onRemember, disabled: props.busy, className: "w-full active:opacity-70",
          style: { borderRadius: 14, padding: "12px 0", background: t.ink, color: t.bg2, opacity: props.busy ? .5 : 1, fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))" }, "data-wk": "readannobookbtn", "data-part": "remember" },
          props.busy ? "正在收拢…" : ("让 " + ((props.partner && props.partner.name) || "Ta") + " 把这本记住")),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, textAlign: "center", marginTop: 7, lineHeight: 1.6 } },
          book.rememberedAt
            ? ("上次记住是在写了 " + (book.rememberedCount || 0) + " 条的时候 · 现在是 " + rows.length + " 条")
            : characterText(props.partner, "把这些浓缩成一两句，进他的记忆库。只写记忆，不动好感和心情。"))) : null);
  }

  // ---- 划线讲解弹层 ----
  function SelExplainSheet(props) {
    const t = props.t;
    const d = props.data;
    const tp = typeof useTtsPlayer === "function" ? useTtsPlayer() : null;
    return h("div", { style: { position: "absolute", inset: 0, zIndex: 50, display: "flex", flexDirection: "column", justifyContent: "flex-end" }, "data-wk": "readselexplainsheet" },
      h("div", { onClick: props.onClose, style: { flex: 1, background: "rgba(0,0,0,.3)" }, "data-wk": "readselexplainsheettap", "data-part": "close" }),
      h("div", { "data-wk": "block", style: { background: t.bg, borderRadius: "18px 18px 0 0", padding: "16px 18px 26px", maxHeight: "70%", overflowY: "auto", boxShadow: "0 -6px 20px rgba(0,0,0,.18)" } },
        h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 10 } },
          props.partner ? h(Avatar, { character: props.partner, size: 22, radius: 7 }) : null,
          h("div", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: t.ink } }, (props.partner ? props.partner.name : "Ta") + " 讲讲这句"),
          h("button", { onClick: props.onClose, style: { fontFamily: F_BODY, fontSize: "calc(18px * var(--app-fs, 1))", color: t.fog }, "data-wk": "readselexplainsheetbtn", "data-part": "close" }, "×")),
        h("div", { "data-wk": "block", style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.7, color: t.sub, padding: "8px 11px", background: t.bg2, borderLeft: "2px solid " + t.line, borderRadius: "0 8px 8px 0", marginBottom: 12 } }, "「" + d.q + "」"),
        d.busy
          ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.fog, padding: "6px 2px" } }, (props.partner ? props.partner.name : "Ta") + " 在想怎么讲…")
          : h("div", null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", lineHeight: 1.78, color: t.ink, whiteSpace: "pre-wrap" } }, transShow(d.a)),
              (tp && typeof TtsDot === "function" && d.a) ? h("div", { style: { marginTop: 4 } }, h(TtsDot, { k: "rsel", text: d.a, spk: props.partner, tp: tp })) : null)));
  }

  // ---- 记一条给言秋（划线后写想法·粉色）----
  function NoteSheet(props) {
    const t = props.t;
    const [v, setV] = useState("");
    return h("div", { style: { position: "absolute", inset: 0, zIndex: 55, display: "flex", flexDirection: "column", justifyContent: "flex-end" }, "data-wk": "readnotesheet" },
      h("div", { onClick: props.onClose, style: { flex: 1, background: "rgba(0,0,0,.3)" }, "data-wk": "readnotesheettap", "data-part": "close" }),
      h("div", { "data-wk": "block", style: { background: t.bg, borderRadius: "18px 18px 0 0", padding: "16px 18px 24px", boxShadow: "0 -6px 20px rgba(0,0,0,.18)" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: t.ink, marginBottom: 8 } }, props.mine ? "我先批" : "记一条给言秋"),
        props.anchor ? h("div", { "data-wk": "block", style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.6, color: t.sub, padding: "8px 11px", background: t.bg2, borderLeft: "2px solid #c96a94", borderRadius: "0 8px 8px 0", marginBottom: 10 } }, "「" + String(props.anchor).slice(0, 200) + "」") : null,
        h("textarea", { "data-wk": "textarea", value: v, onChange: function (e) { setV(e.target.value); }, autoFocus: true, placeholder: props.mine ? "写下你的批语，" + props.who + " 读了会回你" : "写下你对这句的想法…（TA在 CC 读了会回你）", rows: 3, style: { width: "100%", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6, padding: "10px 12px", borderRadius: 10, border: "1px solid " + t.line, background: t.bg2, color: t.ink, outline: "none", resize: "none", boxSizing: "border-box" }, "data-wk": "readnotesheettext", "data-part": "写下你对这句的想法…（T" }),
        h("div", { style: { display: "flex", gap: 8, marginTop: 10 } },
          h("button", { onClick: props.onClose, style: { flex: 1, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.sub, border: "1px solid " + t.line, borderRadius: 8, padding: "9px 0" }, "data-wk": "readnotesheetbtn", "data-part": "close" }, "取消"),
          h("button", { onClick: function () { props.onSave(v); }, style: { flex: 2, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: "#c96a94", borderRadius: 8, padding: "9px 0" }, "data-wk": "readnotesheetbtn", "data-part": "2" }, props.mine ? "批上" : "记下"))));
  }

  // ---- 步进器 ----
  function Stepper(props) {
    const t = props.t || useTheme();
    const btn = function (label, fn, dis) { return h("button", { onClick: fn, disabled: dis, style: { width: 22, height: 22, borderRadius: 6, border: "1px solid " + t.line, color: dis ? t.line : t.sub, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: "20px", background: t.bg2 }, "data-wk": "readstepperbtn" }, label); };
    return h("div", { style: { display: "flex", alignItems: "center", gap: 5 }, "data-wk": "readstepperbtn", "data-part": "r2" },
      btn("−", function () { props.onChange(Math.max(props.min, props.value - 1)); }, props.value <= props.min),
      h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.ink, minWidth: 12, textAlign: "center" } }, props.value),
      btn("+", function () { props.onChange(Math.min(props.max, props.value + 1)); }, props.value >= props.max));
  }

  // ---- 选角色 ----
  function PartnerPicker(props) {
    const t = props.t;
    return h("div", { style: { position: "absolute", inset: 0, zIndex: 40, background: "rgba(0,0,0,.35)", display: "flex", flexDirection: "column", justifyContent: "flex-end" }, onClick: props.onClose, "data-wk": "readpartnerpicker" },
      h("div", { onClick: function (e) { e.stopPropagation(); }, style: { background: t.bg, borderRadius: "18px 18px 0 0", padding: "16px 18px 26px", maxHeight: "70%", overflowY: "auto" }, "data-wk": "readpartnerpickertap", "data-part": "1" },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(17px * var(--app-fs, 1))", color: t.ink, marginBottom: 12 } }, "邀谁一起读"),
        (props.characters || []).length === 0
          ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.fog } }, "还没有角色，先去「人格档案馆」建一个")
          : props.characters.map(function (c) {
              return h("button", { key: c.id, onClick: function () { props.onPick(c.id); }, style: { width: "100%", display: "flex", alignItems: "center", gap: 11, padding: "10px 6px", borderBottom: "1px solid " + t.line, textAlign: "left" }, "data-wk": "readpartnerpicker", "data-part": "r2" },
                h(Avatar, { character: c, size: 34, radius: 10 }),
                h("div", { style: { flex: 1 } },
                  h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: t.ink } }, c.name),
                  h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, (typeof transShow === "function" ? transShow(c.tagline || "") : c.tagline || ""))),
                c.id === props.currentId ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.tint } }, "当前") : null);
            }),
        // ── 这本算哪间房的（她 2026-09-12：「我就是想在某个房间开一起读的开关」）──
        // ⚠️只有挑定了人才问：房间是挂在【某个人】名下的，没有人就没有房间可选。
        // 选了侧房＝这本书只在那间房里成立：TA能在那间房里拉你接着读，
        // 而「你俩在一起读《X》」这件事不会从主线的TA嘴里说出来（除非那间房开了写回口子）。
        props.currentId ? (function () {
          const rooms = window.ChatRooms ? window.ChatRooms.list(props.currentId).filter(function (r) { return r && !r.main; }) : [];
          const cur = String(props.roomId || "main");
          const row = function (id, name, note) {
            const on = cur === id;
            return h("button", { key: id, onClick: function () { props.onPickRoom && props.onPickRoom(id); },
              style: { width: "100%", textAlign: "left", padding: "9px 10px", marginTop: 6, borderRadius: 10, background: on ? t.bg2 : "transparent", border: "1px solid " + (on ? t.tint : t.line) }, "data-wk": "readpartnerpicker", "data-part": "r3", "data-on": on ? "1" : "0" },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: on ? t.ink : t.sub } }, name),
              note ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 2 } }, note) : null);
          };
          return h("div", { style: { marginTop: 16, paddingTop: 14, borderTop: "1px solid " + t.line }, "data-wk": "readpartnerpicker", "data-part": "r4" },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: ".1em", color: t.fog, marginBottom: 2 } }, "这本算哪间房的"),
            row("main", "主聊天", "读过什么TA平时就会提起"),
            rooms.map(function (r) { return row(r.id, r.name || "没名字的房间",
              window.ChatRooms.doorLine ? window.ChatRooms.doorLine(r) : ""); }),
            rooms.length ? null : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, marginTop: 8 } }, "这个人名下还没有别的房间"));
        })() : null,
        h("button", { onClick: props.onClose, className: "w-full active:opacity-70",
          style: { marginTop: 18, padding: "11px 0", borderRadius: 12, background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))" }, "data-wk": "readpartnerpickerbtn", "data-part": "close" }, "好了")));
  }

  // ---- 半屏讨论抽屉 ----
  function DiscussSheet(props) {
    const t = props.t;
    const endRef = useRef(null);
    const tp = typeof useTtsPlayer === "function" ? useTtsPlayer() : null;
    useEffect(function () { if (endRef.current) endRef.current.scrollIntoView({ block: "end" }); }, [props.chat.length, props.busy]);
    // ── 整页，不是半窗（no-half-sheet；审美审计 2026-09-04 直接点名这一处）──
    // 原来是 56% 高的半窗：正文是一段【聊天】，从来不是三行能说完的，
    // 而且掀起来那一层还把可用高度砍掉一半——一屏只剩三四条气泡。
    // 也不需要同时看见底下那一页书：讨论的时候人在讨论里。
    // v64.03 底也换掉：外头那一架书架是木头的，可这一层不是站在书架前，
    // 是【就着摊开的那一页在说话】——所以铺的是纸，不是木头。
    return h("div", { "data-wk": "readdiscusssheet", style: { position: "absolute", inset: 0, zIndex: 45, display: "flex", flexDirection: "column" } },
      h("div", { style: Object.assign({ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
        typeof pageSkin === "function" ? pageSkin("paper", t, { corner: false, strength: .9 }) : { background: t.bg }) },
        h("div", { style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "calc(env(safe-area-inset-top, 0px) + 12px) 16px 8px", borderBottom: "1px solid " + t.line } },
          props.partner ? h(Avatar, { character: props.partner, size: 22, radius: 7 }) : null,
          h("div", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: t.ink } }, "和 " + (props.partner ? props.partner.name : "") + " 讨论"),
          // ⚠️名字跟着它真做的事改：v67.54 起这一下只把刚才聊的收进【这本书自己的记录】，
          //   一个字都不进记忆库。进记忆库那条路在批注册底下（「把这本记住」），只有那一条。
          h("button", { onClick: props.onEnd, disabled: props.ending, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.tint }, "data-wk": "readdiscusssheetbtn", "data-part": "end" }, props.ending ? "收拢中…" : "收进这本书"),
          h("button", { onClick: props.onClose, "aria-label": "返回", className: "flex items-center justify-center active:opacity-60", style: { width: 40, height: 40, marginRight: -8, flexShrink: 0 }, "data-wk": "readdiscusssheetbtn", "data-part": "返回" },
            h("svg", { width: 11, height: 20, viewBox: "0 0 11 20", "aria-hidden": "true" },
              h("path", { d: "M9 1.5 2 10l7 8.5", fill: "none", stroke: t.fog, strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" })))),
        h("div", { className: "flex-1 overflow-y-auto", style: { padding: "12px 14px" } },
          props.chat.length === 0 ? h("div", { style: { textAlign: "center", color: t.fog, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", paddingTop: 20, lineHeight: 1.7 } }, characterText(props.partner, "就读到的这一段，随便聊——\n人物为什么这么做、你俩怎么看、接下来会怎样。\n说过的话留在这本书里，下次接着读他还记得。"))
            : props.chat.map(function (m, i) {
                const mine = m.role === "user";
                return h("div", { key: i, style: { display: "flex", alignItems: "flex-end", gap: 3, justifyContent: mine ? "flex-end" : "flex-start", marginBottom: 8 }, "data-wk": "readdiscusssheet", "data-part": "r2" },
                  h("div", { "data-wk": "block", style: { maxWidth: "78%", padding: "8px 12px", borderRadius: 13, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.55, whiteSpace: "pre-wrap", background: mine ? t.tint : t.bg2, color: mine ? "#fff" : t.ink, border: mine ? "none" : "1px solid " + t.line } }, transShow(m.content)),
                  (!mine && tp && typeof TtsDot === "function") ? h(TtsDot, { k: "rdis" + i, text: m.content, spk: props.partner, tp: tp }) : null);
              }),
          props.busy ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog, padding: "2px 4px" } }, (props.partner ? props.partner.name : "Ta") + " 在想…") : null,
          h("div", { ref: endRef })),
        props.replyTo ? h("div", { "data-wk": "readreplyquote", style: { flexShrink: 0, display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderTop: "1px solid " + t.line, background: t.bg2 } },
          h("div", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "回 " + (props.replyTo.who || "Ta") + " 批的：「" + String(props.replyTo.note || "").replace(/\s+/g, " ") + "」"),
          h("button", { onClick: props.onClearReply, "aria-label": "不回这句了", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: t.fog, width: 28, height: 28 } }, "×")) : null,
        h("div", { style: { flexShrink: 0, display: "flex", gap: 8, padding: "10px 14px", borderTop: "1px solid " + t.line } },
          h("input", { "data-wk": "input", value: props.draft, onChange: function (e) { props.onDraft(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") props.onSend(); }, placeholder: "说说你的看法…", style: { flex: 1, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", padding: "9px 13px", borderRadius: 999, border: "1px solid " + t.line, background: t.bg2, color: t.ink, outline: "none" }, "data-wk": "readdiscusssheetinput", "data-part": "说说你的看法…" }),
          h("button", { "data-wk": "block", onClick: props.onSend, disabled: props.busy, style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: "#fff", background: t.ink, borderRadius: 999, padding: "0 16px", opacity: props.busy ? .6 : 1 }, "data-wk": "readdiscusssheetbtn", "data-part": "send" }, "发送"))));
  }

  window.ReadTogether = ReadTogether;
})();
