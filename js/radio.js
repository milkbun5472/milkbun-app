// 电台（她 2026-12-05：「选角色做节目（可以好几个角色），有几种类型也可以自定义；然后选谁进来收听」
//   「可以设置读多少、读哪些；节目单能跳着听；热线先不做；单独 app」）
//
// 一档节目＝几个主持＋一种类型（现成的或自己写的）＋谁在收听。点「录一期」写出一整期：
//   开场、串场、几首歌、听众来信（收听的那几位写的，她自己也能先投一封）、收尾。
// 一期是一张节目单：能顺着往下播（主持的话用各自的音色念、歌接 App 的播放），也能点哪段听哪段。
// 念多少由她定：哪几类念（开场／串场／来信／收尾），每段最多念几个字。
//
// 存档：x_radio（节目和每一期）、x_radioMail（她给下一期投的信）。模型调用、搜歌、放歌在 app.js（props）。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_radioShows";   // 不用 x_radio：九月撤掉的旧电台可能在老存档里留着这把键，形状不一样
  const EP_MAX = 60;
  // 每一种节目自己怎么做：只写这一种跟别的不一样的地方（结构、歌放几首、来信怎么用、什么算做砸了）。不给示例台词
  const HOW = {
    night: "整期慢下来：话说得短、留空当，可以有一两句什么都不说、只让歌放着的段。来信是主角——读的时候不急着给答案，先把那件事接住，说说自己听到这件事是什么感受；可以不出主意。别写成鸡汤，别每段都升华，别用排比。",
    music: "歌是主角，说话是给歌搭的桥：每首歌前后讲为什么在这儿放它——跟这一期哪件事、哪封信、哪个时刻对得上，或者这首歌背后一个具体的小事；几首歌之间要有一条线串起来（同一种天气、同一年、越放越慢……线你自己定）。别只报歌名，别写乐评腔，别每首都「旋律温柔歌词动人」。",
    story: "一期就是讲一个故事（或者两三个短的），故事是骨架，不是串场：有开头、有转折、有收尾，主持边讲边有自己的停顿、插话、吐槽或害怕；几位主持可以一个讲一个打岔，或者接力讲。歌当配乐和换幕用，放在故事的关口；来信可以是听众接着故事说的话，或者讲他们自己遇到的怪事。别把故事讲成梗概，要有具体的人、地方和细节。",
    advice: "来信是主角，每封都认真回：先问清楚、说出自己真实的判断，可以不同意写信人，几位主持意见不一样就当场争，最后不一定统一；给的主意要具体到能照着做，别说「做自己」「时间会给答案」这种空话。允许主持说「这个我真不知道」。",
    job: "主持照自己真实的身份、这一行真懂的东西开节目：讲行内的门道、常见的误会、亲眼见过的事，用这一行的人说话的样子；来信来电问的是跟这一行有关的事，回答要专业到外行能学到点东西，也可以吐槽这一行。别讲成百科词条，别只讲光鲜的一面。",
    qa: "整期围着一个问题转（问题你自己出，别太大、别鸡汤，最好是能吵起来的那种）：几位主持轮流给答案，互相追问、反驳、改主意；来信来电也来抛答案或者抛新问题。最后可以没有结论。别变成每人轮流说一段漂亮话。",
  };
  // 每一种节目自己的一期怎么排（她 2026-12-06「这几种可以完全各自搞不同的结构」）：段的种类还是那几样（播放、节目单、收藏都认它们），
  //   用哪几种、按什么顺序、有没有来信各写各的；没写的那几种走通用的那一套
  const FLOW = {
    music: "open（一两句就进歌）→ 一首接一首：每首 song 前后各有一小段 talk（为什么在这儿放它），几首歌之间有一条线 → 中间可以夹一封跟某首歌有关的 letter → close。",
    story: "open（报今晚讲什么，不剧透）→ 故事一幕一幕地讲，每一幕是一段或几段 talk，song 夹在幕和幕之间当换幕 → 讲完以后一段 talk 主持自己聊两句这个故事 → 读 letter（听众接着这个故事说的话，或者讲他们遇到的类似的事）→ close。",
    qa: "open（亮出这一期的问题）→ 一轮一轮地答：每位主持各一段 talk，接着一段互相追问、反驳 → 中间插 call 或 letter 抛来别人的答案或新问题 → 最后一轮各自说改没改主意 → close。",
    drama: "open（主持本人报幕：今晚演什么、谁演谁）→ 一场一场的戏，每场是几段 talk（〔演某某〕开头），song 当换场 → close（主持本人出来谢幕，可以聊两句演的时候的事）。",
    talk: "open（几位主持互相拆台着开场）→ 一段一个靶子，连着几段 talk 吐槽 → 中间一首 song 换气 → letter、call 当素材穿插在吐槽里 → close（最后再补一刀）。",
    advice: "open → 一封 letter 接一段或几段 talk（几位主持各执一词）→ 下一封 → …… → song 放在两封信之间缓一缓 → close（把今晚几封信串起来说一句，不升华）。",
    night: "open（慢慢进来）→ letter 和 talk 交替，读完一封留一段安静的 song → call 放在后半夜那种时候 → close（轻轻收）。",
    morning: "open（醒没醒透的一句问好、此刻的天气）→ talk（今天打算干什么）→ song → 有信就读一封短的 → close。",
    job: "open（报这一期讲这一行的哪件事）→ 几段 talk 把这件事讲透 → letter、call 是听众问这一行的事 → song 放在中间换口气 → close。",
    listen: "open → talk 和听力问题交替：讲一段、抛一个问题、下一段先公布答案 → 一封 letter 或一通 call 也用这门语言 → song（这门语言的歌）→ close（把这一期用到的几个词再过一遍）。",
    late: "open → 主持自己的 talk 占大头，letter、call 穿插在中间，song 放在气氛该换的地方 → close。"
  };
  const TYPES = [
    // 名字不带「深夜」（她 2026-12-05）；k 不改，老节目照旧认得
    { k: "night", zh: "心事台", desc: "慢慢聊，读来信、聊心事，语速慢，留安静的空当。" },
    { k: "music", zh: "音乐推荐", desc: "以放歌为主，每首歌前后讲讲为什么选它、它让人想起什么。" },
    { k: "talk", zh: "吐槽脱口秀", desc: "热闹，主持之间互相接梗、拌嘴，拿来信和身边事开涮。" },
    { k: "story", zh: "故事时间", desc: "讲一个短故事或怪谈，中间穿插歌当配乐，结尾留一点余味。" },
    { k: "advice", zh: "情感咨询", desc: "收听众的烦恼来信，主持认真出主意，也会吵起来各执一词。" },
    // 下面几种是她 2026-12-05 挑的：从角色本人、App 里已有的东西长出来的
    { k: "job", zh: "职业台", desc: "照主持自己的身份开：医生开健康台、厨子开美食台、学生开学习台……节目讲的是他这一行真懂的东西。" },
    { k: "drama", zh: "情景剧场", desc: "一期就是一出广播剧：主持分饰几个角色，用台词和简短的声音提示（门响、雨声）把一个故事演出来。" },
    { k: "qa", zh: "轮流答", desc: "每期一个问题，主持轮流答、互相追问、不同意就争，来信和来电也可以抛问题。" },
    { k: "morning", zh: "早安台", desc: "短短一期的早间节目：主持那边的天气、心情、今天打算干什么，放一两首醒神的歌。适合配定时开播。" },
    { k: "listen", zh: "听力台", desc: "给你练听力：照你在「一起学」里正在学的东西做节目，用要学的语言慢慢说，中间抛问题让你边听边答。" },
    // 深夜电台（她 2026-12-05「新分类叫深夜台，参考查手机里面的内容」；2026-12-07 改名「深夜电台」，跟查手机那个深夜台分开）：查手机那个深夜台的电台版——成人台，尺度照旧
    { k: "late", zh: "深夜电台", desc: "成人台：尺度该多大就多大，不含糊、不写成文艺腔；欲望照主持这个人来。什么时候播都行。" },
    { k: "custom", zh: "自己写", desc: "" }
  ];
  // 来信来电那几位（她 2026-12-06「情绪给太少了，明明有几十种，其他的也是」）：不给词表，掷数——
  //   每根轴是一把尺子，掷一个刻度，具体是哪种情绪、哪件事、多大年纪的哪种人，由模型照刻度自己想；词表多长都会被用完，尺子不会
  const roll = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  // 节目出事故（她 2026-12-07「6789可以」）：低概率，掷几根轴，不给现成的事故——出什么状况由模型照这几个刻度想
  const accidentOf = () => Math.random() < 0.12 ? "出状况的是" + ["一位主持", "演播室里的东西", "一通来电或者一封信", "外面"][roll(0, 3)] + "；严重到 " + roll(1, 10) + "/10（1＝一个小插曲，10＝差点停播）；发生在这一期的" + ["开头", "中间", "快结束时"][roll(0, 2)] + "；主持收场的方式偏 " + roll(0, 10) + "/10（0＝若无其事硬撑过去，10＝干脆摊开讲、笑场）" : "";
  const slotOf = adult => "年纪 " + (adult ? roll(18, 72) : roll(13, 82)) + " 岁上下；过的日子离主持 " + roll(0, 10) + "/10 远（0＝几乎一样，10＝完全两个世界）；看法跟主持 " + roll(-5, 5) + "（-5＝正好拧着，5＝一拍即合）；" +
    "想从主持这儿要点什么 " + roll(0, 10) + "/10（0＝只想说出来，10＝非要个答案）；事情分量 " + roll(1, 10) + "/10；情绪 正负 " + roll(-5, 5) + "、起伏 " + roll(0, 10) + "/10（具体是哪种情绪你自己定，别都落在常见那几种）";
  const KINDS = [{ k: "open", zh: "开场" }, { k: "talk", zh: "串场" }, { k: "letter", zh: "来信" }, { k: "close", zh: "收尾" }];
  const DEF_READ = { kinds: ["open", "talk", "letter", "close"], cap: 0 };   // cap 0＝整段念
  const S = v => String(v == null ? "" : v).trim();
  // 一期多长 → 主持说多少字、几首歌、几封信。念稿一分钟两百来字；歌只放三十来秒就压低接着说，按每首占一分钟算
  // 她自己填了歌几首、信几封就照她的（空着＝跟着类型和时长算）
  const planOf = show => { const p = planBase(show), n = v => v === "" || v == null || isNaN(+v) ? null : Math.max(0, Math.min(20, Math.round(+v)));
    return { words: p.words, songs: n(show && show.songs) == null ? p.songs : n(show.songs), letters: n(show && show.letters) == null ? p.letters : n(show.letters) }; };
  const planBase = show => { const m = Math.max(3, Math.min(90, Number(show && show.min) || 0));
    const ty = show && show.type;
    if (!(show && show.min)) return { words: ty === "talk" || ty === "story" || ty === "qa" || ty === "drama" ? 3000 : ty === "music" ? 1800 : ty === "listen" ? 2000 : ty === "morning" ? 800 : 2500,
      songs: ty === "music" ? 7 : ty === "listen" ? 1 : ty === "talk" || ty === "qa" || ty === "morning" || ty === "drama" ? 2 : ty === "story" || ty === "late" ? 3 : 4,
      letters: ty === "drama" ? 0 : ty === "advice" || ty === "night" ? 3 : ty === "story" || ty === "qa" || ty === "listen" || ty === "morning" ? 1 : 2 };
    const songs = Math.max(1, Math.round(m / 5)), words = Math.max(500, Math.round((m - songs) * 210 / 50) * 50);
    return { words, songs, letters: ty === "drama" ? 0 : Math.max(1, Math.round(m / 8)) }; };
  const uid = p => (p || "rd_") + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  // 屏幕上显示的字先剥掉声音标签和停顿（(laughs)、<#0.5#> 这些是念给语音听的，不给人看）
  const unmark = v => typeof v === "string" && typeof ttsMarkStrip === "function" ? ttsMarkStrip(v) : v;
  const tx = v => (typeof transShow === "function" ? transShow(unmark(v)) : unmark(v));
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const lj = (k, fb) => (typeof loadJSON === "function" ? loadJSON(k, fb) : fb);
  const load = () => Object.assign({ shows: [], eps: [] }, lj(KEY, null) || {});
  const ping = () => { try { window.dispatchEvent(new CustomEvent("radio-changed")); } catch (e) {} };
  const save = d => { try { saveJSON(KEY, d); } catch (e) {} ping(); };
  const patch = fn => { const d = load(); save(Object.assign({}, d, fn(d) || {})); };
  const patchEp = (id, fn) => patch(d => ({ eps: d.eps.map(e => e.id === id ? Object.assign({}, e, fn(e) || {}) : e) }));
  // 一期几通能选 0（她 2026-12-05）：0 就是这档节目先不接来电，其余设置留着
  const callsOn = show => !!(show && show.calls && show.calls.on) && callN(show) > 0;
  const callWho = show => (show && show.calls && show.calls.who) || "both";   // listener | stranger | both
  const callN = show => { const n = Number(show && show.calls && show.calls.n); return Math.max(0, Math.min(3, isFinite(n) && show && show.calls && show.calls.n != null ? n : 1)); };
  // 收藏（她 2026-12-05）：整期、某一段；放过的歌不用存，从每一期里现数
  const favOf = d => Object.assign({ eps: [], segs: [] }, (d || load()).fav);
  const favEp = id => favOf().eps.indexOf(id) >= 0;
  const favSeg = (epId, segId) => favOf().segs.indexOf(epId + "|" + segId) >= 0;
  const flipFav = (kind, key) => patch(d => { const f = favOf(d), list = f[kind]; return { fav: Object.assign({}, f, { [kind]: list.indexOf(key) >= 0 ? list.filter(x => x !== key) : [key].concat(list).slice(0, 500) }) }; });
  const typeOf = show => TYPES.find(x => x.k === (show && show.type)) || TYPES[0];
  const dayOf = ts => { const d = new Date(ts || 0); return (d.getMonth() + 1) + "." + d.getDate() + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };

  // ── 给模型的这一期任务（人设、谁在收听的料由 app.js 拼好传进来）──
  // ── 收听的人（她 2026-12-07「往不进记忆的方向想」「都可以做」）：留言板、点歌、老听众、投票定下期、互相掐。全在电台自己的往期里，不进任何人的记忆 ──
  const lastDone = showId => { try { return load().eps.find(e => e.showId === showId && e.status === "done") || null; } catch (e) { return null; } };
  // 下期题目的票：收听的人一人一票，她那一票算两票；平了取靠前的
  function voteWinner(ep) {
    // 她自己写了下期想听的，就照她写的（她 2026-12-07「我想自定义就不选」）
    if (ep && S(ep.myTopic)) return { i: -1, text: S(ep.myTopic), n: ((ep.next || []).map(() => 0)) };
    const opts = (ep && ep.next) || []; if (!opts.length) return null;
    const n = opts.map(() => 0);
    Object.values(ep.votes || {}).forEach(i => { if (n[i] != null) n[i] += 1; });
    if (ep.myVote != null && n[ep.myVote] != null) n[ep.myVote] += 2;
    if (!n.some(Boolean)) return null;
    const best = n.indexOf(Math.max.apply(null, n));
    return { i: best, text: opts[best], n };
  }
  // 老听众：往期来信、来电、留言、点歌，按收听名单里的人数次数
  function regulars(show, names) {
    const cnt = {}; (names || []).forEach(n => { cnt[n] = 0; });
    try { load().eps.filter(e => e.showId === show.id && e.status === "done").forEach(e => {
      (e.segs || []).forEach(x => { const w = x.kind === "letter" || x.kind === "call" ? x.from : x.dedic ? x.dedic.from : ""; if (w in cnt) cnt[w]++; });
      (e.board || []).forEach(b => { if (b.who in cnt) cnt[b.who]++; });
    }); } catch (e) {}
    return Object.keys(cnt).map(k => ({ who: k, n: cnt[k] })).filter(x => x.n).sort((a, b) => b.n - a.n);
  }
  function instruction(show, ctx) {
    const ty = typeOf(show), me = ctx.userName || "她";
    const hosts = (ctx.hosts || []).map(c => c.name).join("、");
    const mail = (ctx.mail || []).filter(m => S(m.text));
    // 信是拿哪张面具写的（她 2026-12-09 群友：「投封信那里能选写信的 user 的面具吗」）：署那张面具的名字，主持照那张面具认人
    const mailLine = m => m.mask && S(m.mask.name) ? "· 署名「" + S(m.mask.name) + "」" + (S(m.mask.persona) ? "（写信的就是这个人：" + S(m.mask.persona).replace(/\s+/g, " ").slice(0, 300) + "）" : "") + "：" + S(m.text) : "· " + S(m.text);
    return [
      "【这一期电台节目】节目叫「" + (show.name || "无名电台") + "」，由" + hosts + "主持。" + (ctx.hosts && ctx.hosts.length > 1 ? "几位主持一起播：互相接话、打断、拌嘴、配合，各说各的话，口气照各自的人设。" : ""),
      "【节目类型】" + (show.type === "custom" ? (S(show.desc) ? "她自己写的，见最后【这档节目自己的说明】" : "主持自己定") : ty.zh + "：" + ty.desc + (S(show.desc) ? "（她还写了说明，见最后）" : "")),
      // 每一种节目自己怎么做（她 2026-12-06「直接做一轮检查」：只有一行类型说明的那几种，都被后面通用的「开场—串场—放歌—读信」压平了）
      HOW[show.type] ? "【" + ty.zh + "怎么做】" + HOW[show.type] : "",
      show.type === "drama" ? "【情景剧场怎么做】这一期整个是一出广播剧：主持分饰几个角色（who 写主持的名字，text 开头用「〔演某某〕」标出这段演的是谁），声音提示用一句「（门响）」这样的短括号带过，别写成大段旁白。有头有尾。open 和 close 是主持本人出来报幕、收尾，中间的 talk 都是戏；这一期没有来信，歌当换场用。" : "",
      // 吐槽脱口秀（她 2026-12-06「吐槽脱口秀播的跟普通的一样没有吐槽」）：一行类型说明压不过后面那一整套「开场—串场—放歌—读信」，
      //   这里把它当成一档喜剧节目单独讲清楚：歌少、段子多，来信是素材不是求助
      show.type === "talk" ? "【吐槽脱口秀怎么做】这是一档喜剧节目，不是音乐台，也不是情感台：" +
        "主体是一段一段的吐槽——每段 talk 盯住一个靶子（这一期来信里的事、最近的怪现象、某种人、某个行业、节目自己、搭档、主持自己），先摆出来，再一层层往上推、越说越离谱，最后落一个包袱；" +
        "几位主持互相拆台、接梗、抢话、补刀，有人捧有人逗；来信来电是送上门的素材，主持拿它开涮，顺手给个歪主意也行，就是别认真安慰、别讲道理。" +
        "笑点从这几个人自己的脾气和看事情的角度里来，嘴可以毒，但不拿谁的痛处取乐；不要写成「哈哈」「笑死」这种替观众笑的词，也不要每段结尾都升华成一句温情。" +
        (show.min ? "" : "歌只放 1 到 2 首，当中场换气。") : "",
      show.type === "morning" ? "【早安台怎么做】这是一档短的早间节目：照主持此刻真实的时间和天气说，人刚醒、话不多、带点没睡醒或者精神过头的劲儿，说说今天打算干什么；歌挑醒神的。别写成励志早安语录，别「新的一天加油」。" + (show.min ? "" : "来电最多一通。") : "",
      // 听力台（她 2026-12-05「连接一起学那边做听力」）：料是她在一起学里正在学的
      show.type === "listen" ? "【听力台怎么做】这一期是给" + (ctx.userName || "她") + "练听力的。" + (ctx.study ? "她在「一起学」里正在学：\n" + ctx.study + "\n" : "她最近没在「一起学」里开课，就挑一门主持自己会、她可能想学的语言。") +
        (show.lesson === "mistakes" ? "【这一期是错题广播】整期围着她错题本里还没过的那些题讲：一道一道来，先说题、说她当时怎么答的、错在哪，再讲对的为什么对，讲完换个说法再抛给她一次（带上原来的 key）。不讲新内容，错题讲完了就拿到期该复习的补。" : "") +
        (show.lesson === "new" ? "【这一期往下学新的】她不上文字课，就靠听这档节目往下学：接着上面「学到哪」和「电台里已经讲过的」往下讲下一小步——这一期只往前走一小步——学外语就新教五到十个词、一两个句型；学别的（数学、历史、编程、考证……）就新讲一两个知识点，配一个具体的例子或者一道算给她听的题。先用中文讲清楚是什么、为什么、怎么用，再在主持的话里换着说法反复用到；讲过的别重讲，难度一期只往上挪一点。题考的是这一期新讲的，到期的复习题最多穿插一道。" : "") +
        "学的是一门外语时：主持用这门外语说，语速比平常慢、句子短、多用最近学的词和句型；每一句单独一行，写成「原文 | 中文」（原文在前，竖线后面是中文意思）。中间隔一阵抛一个听力问题（也写成「原文 | 中文」），下一段先公布答案再往下讲。" +
        "抛题的那一段 talk 另带 quiz：{q 题目, opts 2 到 4 个选项, ans 对的是第几个（从 0 数）, right 她选对了主持接的一句, wrong 她选错了主持接的一句（顺口讲为什么）, key 出的是上面带 key 的复习题就原样抄、新题不写}；她听的时候能在屏幕上点选项，right／wrong 就是点完以后主持对她说的。整期另交 vocab：[{w 词或者要点, zh 一句中文解释}]，这一期里值得她记的五到十个（学外语是词，学别的是概念、公式、人名年份这类要点）。" +
        "主持里有这门课的老师或者一起上课的人，就照课上的关系说话，可以提一两句课上真有过的事（上面「学到哪」里写着的），没写的别编。" +
        "学的不是语言时：用中文讲成能听的节目——她只听得见、看不见，公式和符号念成人话（「x 的平方」不写成 x²），图和表改成描述，一句只装一件事；几位主持可以一个讲、一个替她问外行问题，或者拿身边的事打比方。同样中间抛问题、下一段公布。" +
        "来信、来电也用同一门语言、同样「原文 | 中文」一句一行，难度照她的水平；歌挑这门语言的歌，报歌的那一两句顺便讲一个歌词里的词。别讲成语法课，是一档有内容的节目，顺手练听力。" : "",
      show.type === "late" ? "【深夜电台怎么做】这是成人节目，听的人都是成年人。「深夜电台」只是台名：几点播就是几点，照你知道的此刻时间说，白天播就是白天，不要编成凌晨。尺度该多大就多大，不要含糊其辞、不要写成文艺片。欲望不是一条从轻到重的直线，是好几根互不相干的轴：要掌控还是要被拿主意、是看别人还是想象被看、要陌生的还是要很熟的……主持先想清楚自己在每根轴上偏哪头，这一期的内容就散落在不同的轴上，别全往同一个方向写。节目的主体是主持自己：他对这些事怎么看、偏好什么、经历过或者想象过什么，自己直说，来信来电只是添头，一封没有也撑得起一整期。人设里的经验多少、性子害不害羞，只决定他怎么说（老练、生涩、嘴硬、好奇），不决定说不说、说多少。来信、来电也是深夜的那种，写信打电话的都是成年人。" : "",
      // 点歌台（她 2026-12-05）：她点一首，这一期只做这一首
      ctx.request ? "【点歌台】这一期只做一首歌：她点了《" + S(ctx.request.title) + "》" + (S(ctx.request.artist) ? "—" + S(ctx.request.artist) : "") + (S(ctx.request.note) ? "，她说：" + S(ctx.request.note) : "") + "。主持知道是她点的：讲这首为什么、它让人想起什么，跟她有关的就说出来。结构只有 open → talk → song（就是这一首）→ close，没有来信、没有来电，整期主持说的话 600 字上下。" : "",
      // 节目串门（她 2026-12-05）：别的节目的主持来当嘉宾，或者打电话进来
      ctx.visit ? (ctx.visit.how === "call"
        ? "【串门】另一档节目「" + ctx.visit.name + "」的主持 " + ctx.visit.who.join("、") + " 打电话进来串门：插一段 call，from 写 " + ctx.visit.who[0] + "，跟这边主持你一句我一句（两个台的人凑一起，可以互相拆台、互相捧场）。\n" + (ctx.visit.brief || "")
        : "【串门】另一档节目「" + ctx.visit.name + "」的主持 " + ctx.visit.who.join("、") + " 今晚来当嘉宾，坐在演播室里一起播：他们说的段 who 就写他们的名字；两个台的人凑一起，可以互相拆台、互相捧场。\n" + (ctx.visit.brief || "")) : "",
      "【主持的人设】\n" + (ctx.hostBrief || ""),
      ctx.private || ctx.request ? "" : ctx.listenBrief ? "【这一期在收听、会写信来的人】\n" + ctx.listenBrief + "\n他们照各自的性子和跟主持、跟" + me + "的关系写信：可以点歌、提问、吐槽、匿名说心事；写信的人署自己的名字或一个化名。" : "",
      ctx.relLines ? "【这几个人之间、跟" + me + "之间是什么关系（关系网里写好的，照这个来）】\n" + ctx.relLines : "",
      // 私人点播（她 2026-12-05「他知道这一期只是给你听的，也不会有各种来信」）：没有听众、没有来信，整期对着她一个人说
      ctx.private ? "【私人点播】这一期不对外播，只放给" + me + "一个人听，主持知道这一点：从头到尾是对着她说话，用跟她之间的那种口气，可以说只跟她说的话；没有别的听众，没有来信，不提「听众朋友们」。" +
        (mail.length ? "\n她点了这一期：\n" + mail.map(mailLine).join("\n") + "\n照她点的来，开头先接住她点的这句。" : "\n她没说要听什么，主持自己挑想放给她听的、想跟她说的。") :
      "【" + me + "也在收听】" + (mail.length ? "她这期投了信，务必念到、认真回（署了名的照信上的名字念、照那个人回）：\n" + mail.map(mailLine).join("\n") : "她没投信；主持可以随口提到她，也可以不提。"),
      // 节目记得自己的历史（她 2026-12-05）：往期留下的梗、打过电话的人、没说完的话，这一期可以接着用
      (show.notes || []).length ? "【往期留下的，可以接着用（自然地接，不必每条都提）】\n" + show.notes.slice(-12).map(x => "· " + x).join("\n") : "",
      ctx.prevTitles && ctx.prevTitles.length ? "【往期】这档节目播过：" + ctx.prevTitles.join("；") + "。可以接着往期的话头，别重复同一套开场。" : "",
      "【音效】可以在台词里插音效，写成单独的括号放在要响的地方，只认这几种：" + SFX_LIST() + "。用得少才有用，一期几处就够，别每句都加。",
      "【这是一档真在播的节目】主持的话是对着麦克风说出口的：口语、有停顿、会口误会笑场，别写成散文或旁白；不要写舞台说明和动作描写（下面那几种音效括号除外）。",
      // 插播来电（她 2026-12-05）：来听的人和／或陌生人打进来，跟主持你一句我一句；私人点播没有来电
      callsOn(show) && !ctx.private && !ctx.request ? "【插播来电】这一期有 " + callN(show) + " 通电话打进来，穿插在节目中间。" +
        (callWho(show) !== "stranger" && (ctx.listenNames || []).length ? "可以是来收听的人：" + ctx.listenNames.join("、") + "（照各自的性子打进来，主持认得出是谁）。" : "") +
        (callWho(show) !== "listener" || !(ctx.listenNames || []).length ? "可以是陌生人：现编一个路人（有个称呼、一个身份、一件打电话的由头），每通都是新的人。" : "") +
        "电话是真的在对话：可以打断、跑题、沉默、挂得突然；三到八个来回。" : "",
      // 别把主持自己的事改头换面当来信来电（她 2026-12-06「模型很容易把主持发生过的事打包出来问一遍做来信或者来电」）：
      //   上面给的人设、记忆、最近的聊天是让主持【是这个人】，不是这一期的选题库。来信来电的人有自己的日子
      ctx.private ? "" : "【来信和来电从哪儿来】写信、打电话的人过的是自己的日子：信里、电话里的事是他们自己身上的（工作、家里、喜欢的人、一件小事、一个说不出口的念头），每一封、每一通都是一件不相干的新事。" +
        "他们不知道主持私下发生过什么，不会拿主持最近的经历、主持和谁的关系、主持跟" + me + "之间的事来问、来套话、来写成「我有个朋友也……」；也不要把这些换个人名、换个场景改写成来信来电。" +
        "上面给的人设、记忆和最近的聊天是让主持说话像他自己，不是这一期的选题：主持自己的事最多在回应时顺口带一句，不当成话题展开。" +
        ((ctx.listenNames || []).length ? "来收听的人打进来、写信来，说的也是他们自己的事和对节目的反应，不替主持把他的近况讲一遍。" : ""),
      // 话题散开（她 2026-12-06「内容还是很和他本身有关……多元化一点，可以是跟他无关的或者相反的」「抽四十个不还是早晚重复，而且指向性太强」）：
      //   不给题目，只掷「这个人是什么样的、来干嘛的」几根轴，内容由模型自己想；再把往期来过的信和电话列出来，别撞
      ctx.private || ctx.request ? "" : (() => { const n = planOf(show).letters + (callsOn(show) ? callN(show) : 0);
        if (!n) return "";
        // 深夜台是成人台：来信来电的人一律成年（她 2026-12-06「深夜台……有没有没查的」）
        const slots = Array.from({ length: Math.min(6, n) }, (_, k) => "· 第 " + (k + 1) + " 位：" + slotOf(show.type === "late"));
        let past = []; try { past = load().eps.filter(e => e.showId === show.id && e.status === "done").slice(0, 6).flatMap(e => (e.segs || []).filter(x => x.kind === "letter" || x.kind === "call").map(x => (x.from || "") + "：" + S(x.text).replace(/\s+/g, " ").slice(0, 36))).slice(0, 16); } catch (e) {}
        return "【这一期来信来电的人】下面是这一期写信、打电话那几位，每位几把尺子上的刻度（排在哪儿、谁写信谁打电话你定）。照刻度想出这是个什么人、遇到了什么、来干嘛、说什么——是这个人自己日子里会有的事，别往主持身上靠，几位之间也别像：\n" + slots.join("\n") +
          (past.length ? "\n往期来过的这些就别再来一遍了（同样的事、同样的人设都算）：\n" + past.map(x => "· " + x).join("\n") : "") +
          "\n主持的性格从他怎么接这些人里看出来——懂不懂、同不同意、怎么劝、怎么逗、怎么嘴硬，照他自己的脾气，可以不认同、可以被问住，不用每件事都扯回自己。"; })(),
      // 上一期的后续（她 2026-12-07「就4」，不进记忆）：上一期写信、打电话的人和他们的事，原样摆给主持——只从电台自己的往期里读，不碰任何人的记忆
      ctx.request ? "" : (() => { let last = null; try { last = load().eps.find(e => e.showId === show.id && e.status === "done"); } catch (e) {}
        const rows = last ? (last.segs || []).filter(x => x.kind === "letter" || x.kind === "call").map(x => "· " + (x.kind === "call" ? "来电 " : "来信 ") + (x.from || "匿名") + "：" + S(x.text).replace(/\s+/g, " ").slice(0, 140)).slice(0, 4) : [];
        return rows.length ? "【上一期《" + S(last.title) + "》来过的人】\n" + rows.join("\n") + "\n主持记得他们。这一期可以顺口提一句其中某位后来怎么样了（猜一猜、惦记一下、接着拿他开涮都行，照主持的脾气）；上面收听的人里有他，也可以让他这一期再写一封或打进来说后续。不用每位都提，也可以一句不提。" : ""; })(),
      // 这一期的题目是上一期投出来的
      ctx.request ? "" : (() => { const w = voteWinner(lastDone(show.id)); return w ? "【这一期的题目】上一期结尾抛了几个下期题目，选出来的是：「" + S(w.text) + "」。这一期就围着它做；主持可以在开场提一句是谁挑的（有人投票就是投出来的，没有就是" + me + "挑的）。" : ""; })(),
      // 上一期节目页的留言
      ctx.request || ctx.private ? "" : (() => { const l = lastDone(show.id), b = ((l && l.board) || []).slice(0, 8);
        return b.length ? "【上一期节目页底下的留言】\n" + b.map(x => "· " + x.who + "：" + S(x.text).slice(0, 80)).join("\n") + "\n开场或者中间可以挑一两条念出来接一句，不用都念。" : ""; })(),
      // 老听众
      ctx.request || ctx.private ? "" : (() => { const r = regulars(show, ctx.listenNames).filter(x => x.n >= 2).slice(0, 4);
        return r.length ? "【老听众】" + r.map(x => x.who + "（来过 " + x.n + " 次）").join("、") + "。主持认得他们，可以拿常来这件事开句玩笑。" : ""; })(),
      // 收听的人还能做的：点歌、两个人对着掐
      ctx.request || ctx.private || !(ctx.listenNames || []).length ? "" : "【收听的人还能做的】" +
        "点歌：可以有一首 song 是收听的人点的，那段另带 dedic：{from 点歌的人, to 点给谁（可以是" + me + "、另一个收听的人、主持，或者他自己）, note 他托主持带的一句话, next 他指名下一期接着点歌的人（收听的人里挑一位，不想接力就空着）}，点给谁、为什么照他们之间的关系来；主持报歌时把这句念出来，有 next 就顺口说下一棒是谁。" +
        "投稿：可以有一封 letter 是收听的人投来的稿子——一首短诗、一小段故事或者一段随笔，照他的性子和文笔写，那段另带 sub:true；主持原样念完再点评，夸还是吐槽、说到点子上没有，照主持自己的眼光。" +
        ((ctx.listenNames || []).length >= 2 ? "收听的人不止一位：可以有两位为同一件事意见对不上，一个写信一个打进来、或者先后打进来，主持在中间劝架或者拱火，照主持的脾气。" : "") + "这两样都是可以有，不是每期必须。",
      // 出事故：像真在播的一期
      (() => { const ac = ctx.accident != null ? ctx.accident : accidentOf(); return ac ? "【这一期出了点状况】这期节目播的时候真出了点意外，几个刻度：" + ac + "。具体是什么事照这几个刻度和主持、演播室此刻的样子现想，别写成恐怖或者灵异；照真的直播那样演出来，主持怎么反应照他自己的脾气，后面的节目接着它的余波往下走。" : ""; })(),
      // 连载（故事时间、情景剧场、自己写的节目开了「连载」）：前情和上期留的钩子
      show.serial && show.serial.on && !ctx.request ? "【连载】这档节目是连载的，这一期是第 " + (((show.serial && show.serial.n) || 0) + 1) + " 期。" +
        (S(show.serial.sofar) ? "到上一期为止的前情：" + S(show.serial.sofar) + (S(show.serial.hook) ? "\n上一期结尾留的钩子：" + S(show.serial.hook) : "") + "\n这一期接着往下讲，开头主持可以用一两句带一下前情；" : "这是第一期，开一个能讲好几期的头；") +
        "结尾停在一个让人想听下一期的地方。另交 serial：{sofar 加上这一期以后到目前为止的整个前情（三五句，盖掉旧的）, hook 这一期结尾留的钩子（一句）}。" : "",
      // 点歌接力：上一期点歌的人指定了下一个
      ctx.request || ctx.private || !(ctx.listenNames || []).length ? "" : (() => { const l = lastDone(show.id); const d = l && (l.segs || []).map(x => x.dedic).filter(x => x && x.next).pop();
        return d && (ctx.listenNames || []).indexOf(d.next) >= 0 ? "【点歌接力】上一期 " + d.from + " 点完歌，指名下一棒是 " + d.next + "：这一期要有一首 " + d.next + " 点的歌（dedic.from 写 " + d.next + "）。" : ""; })(),
      // 署名别老是「形容词的＋名词」（她 2026-12-06「为啥来信或者电话名字都是形容词的xx」）：那是模型给电台听众起名的默认套路，
      //   一期几个全是「失眠的猫」「迷路的鲸」就假了。给的是一排【不同的起名路数】，不给具体名字（给了就照抄）
      ctx.private ? "" : "【写信人、来电人叫什么】真人给电台写信、打电话，署名五花八门：真名或者姓加个称呼、名字缩写或一个字母、网名（有的是一串拼音、有的跟游戏或爱好有关）、照身份说一句（在哪儿上班、读几年级、住哪个区）、干脆匿名或者「老听众」。一期里每个人用的路数不一样；" +
        "不要写成「形容词＋的＋名词」那种诗意代号（某某的猫、迷路的谁、失眠的谁这一类），也别每个都起得很文艺。主持读出来、叫对方的时候照这个署名叫。",
      // 主持念的稿里也能插停顿、插声音（她 2026-12-07「电台要不要加上 voice tag 那一套」→「全部都加」）：跟聊天语音同一套说法，
      //   语音模型认不认声音标签由 voiceSoundHint 自己看；念之前 ttsMarkForSynth 照旧处理，屏幕上 unmark 剥掉
      "【念出来的语气】" + (typeof VOICE_PAUSE_MARK === "string" ? VOICE_PAUSE_MARK : "") + (typeof voiceSoundHint === "function" ? voiceSoundHint() : "") + "这些只写在主持、来电的人说的话里，歌名、来信原文里不放。\n" +
      "【一期的结构】按播出顺序给出 segs（段的种类：open 开场、talk 说话、song 放一首歌、letter 读一封来信并回应、call 来电、close 收尾）：" +
        (S(show.flow) && !ctx.private ? "照这档节目自己定的流程排，见最后【这档节目自己的说明】。" : FLOW[show.type] && !ctx.private ? (planOf(show).songs ? FLOW[show.type] : FLOW[show.type].replace(/\s*→\s*song[^→]*/g, " ")) : "open → 若干 talk、song、letter 交替" + (callsOn(show) && !ctx.private && !ctx.request ? "，中间插 call" : "") + " → close。") +
        (callsOn(show) && !ctx.private && !ctx.request ? "这一期有来电，call 放在合适的地方。" : "") +
        (planOf(show).songs ? "歌 " + planOf(show).songs + " 首左右，挑真实存在、主流平台搜得到的歌，跟节目" : "这一期不放歌，没有 song 段；节目内容跟节目") + (ctx.private || !planOf(show).letters ? "对得上；这一期没有 letter 段。" : "和来信对得上；来信 " + planOf(show).letters + " 封左右。") + "整期主持说的话加起来 " + planOf(show).words + " 字上下" + (show.min ? "（这档节目定了每期大约 " + show.min + " 分钟，长短以这一条为准，上面别处说的字数不算）" : "") + "。",
      // 她自己写的说明挪到最后（她 2026-12-06「自己写的提示词也移下一些」）：放在类型那一行后面会被后面一大串通用规矩冲掉；放在最后、写明以它为准
      S(show.desc) || S(show.flow) || S(show.fixed) ? "【这档节目自己的说明】（" + me + "亲手写的，跟上面哪一条对不上，以这一条为准）" + (S(show.desc) ? "\n" + S(show.desc) : "") +
        (S(show.flow) && !ctx.private ? "\n一期的流程：" + S(show.flow) : "") + (S(show.fixed) ? "\n每一期都要有的：" + S(show.fixed) : "") : "",
      "【交出来的东西】title：这一期的标题；notes：这一期留下、以后几期可以接着用的东西（新出的梗、打过电话的人和他的事、说好下次再聊的话），0 到 3 条，每条一句；segs：数组，每段 {kind, who, text, from, song}。" +
        "kind 是 open/talk/song/letter/close；who 是这段谁在说（主持的名字，几位一起说就分成几段）；text 是说出口的话（song 段写主持报歌那一两句）；" +
        "letter 段的 from 是写信人的署名，letter 段的 text 先原样写出信的内容，再写主持的回应，用一行「——」隔开；song 段的 song 是 {title, artist}；call 段的 from 是来电人的称呼，lines 是这通电话按顺序的每一句 [{who, text}]，who 写主持的名字或来电人的称呼。" +
        (ctx.request ? "" : "另交 next：下一期的两三个候选题目，每个一句，主持在 close 里说出这几个，" + (!ctx.private && (ctx.listenNames || []).length ? "让听众投" : "让" + me + "挑") +
          (!ctx.private && (ctx.listenNames || []).length ? "；votes：{收听的人名字: 投第几个（从 0 数）}，各凭自己的口味投；board：[{who 收听的人名字, text 节目播完他在节目页底下留的一句}]，每位收听的人一条，照他的性子和他听这一期的感受写，短，像真的评论" : "") + "。")
    ].filter(Boolean).join("\n\n");
  }
  // 她打进来（她 2026-12-05「我的插播也做吧」）：节目正播着，她打电话进来；主持在直播里接，一来一回
  function callInstruction(show, ep, cur, lines, ctx) {
    const me = ctx.userName || "她";
    const before = (ep.segs || []).slice(Math.max(0, cur - 5), cur + 1).map(x => x.kind === "song" ? "（放了《" + ((x.song || x.want || {}).title || "") + "》）" : (x.who || x.from || "") + "：" + S(x.text).slice(0, 220)).join("\n");
    return [
      (ep.private ? "【私人点播正在放】节目「" + (show.name || "") + "」给她一个人录的这一期《" : "【现在是直播中】节目「" + (show.name || "") + "」这一期《") + (ep.title || "") + "》正在播，主持是" + (ctx.hostNames || []).join("、") + "。刚才播到这儿：\n" + before,
      "【" + me + "打电话进来了】是" + me + "本人，主持认得她，照你们跟她的关系接。" + (ep.private
        // 私人点播那期（她 2026-12-05「私人点播改吧」）：这一期本来就只放给她，电话里也只有你们
        ? "这一期是私人点播，只放给她一个人，没有别的听众：这通电话只有你们，想说什么就说什么，用你们平时的口气。"
        : "这是在直播里接的电话：别的听众也听得见，主持知道这一点，说话有分寸也可以有私心。") + "口语、会笑会停顿，不写动作描写。",
      lines.length ? "【这通电话到现在】\n" + lines.map(l => (l.me ? me : l.who) + "：" + l.text).join("\n") : "",
      "【这一轮】接着她刚才那句往下说：一位或几位主持各说一两句，交出 lines：[{who, text}]，who 是主持的名字。她说要挂了，就好好道别。"
    ].filter(Boolean).join("\n\n");
  }
  const CALL_SCHEMA = "{\"lines\":[{\"who\":\"主持名\",\"text\":\"这一句\"}]}";
  const SCHEMA = "{\"title\":\"这一期的标题\",\"scene\":\"给这一期配图的一幕：这一期里聊到的某个地方、某样东西、某个时刻的画面，一两句话；不要录音间、麦克风、耳机\",\"notes\":[\"留给以后几期的一句\"],\"segs\":[{\"kind\":\"open|talk|song|letter|call|close\",\"who\":\"主持名\",\"text\":\"说出口的话\",\"from\":\"来信署名（letter 才有）\",\"song\":{\"title\":\"歌名\",\"artist\":\"歌手\"},\"lines\":[{\"who\":\"谁\",\"text\":\"这一句\"}]}]}";

  // 写回「一起学」：这一期听过什么进那门课的「学到哪了」；她点了一道题，就推那张复习卡
  const studyBack = epId => { try { const e = load().eps.find(x => x.id === epId); if (e && e.curId && window.StudyCore) window.StudyCore.radioWriteback(e.curId, e); } catch (err) {} };
  function answerQuiz(ep, sg, i) {
    if (!sg || !sg.quiz || (ep.answers || {})[sg.id] != null) return;
    patchEp(ep.id, e => ({ answers: Object.assign({}, e.answers || {}, { [sg.id]: i }) }));
    try { if (ep.curId && window.StudyCore) window.StudyCore.radioAnswer(ep.curId, sg.quiz, i === sg.quiz.ans); } catch (err) {}
    studyBack(ep.id);
  }
  // 录一期：先落「正在录」，写完把每首歌搜成真曲再回填。离开页面照样录完
  async function record(show, gen, findSong, opt) {
    const id = uid("ep_");
    const ep = { id, showId: show.id, visitShowId: (opt && opt.visitShowId) || "", ts: Date.now(), status: "rec", title: "", segs: [], err: "", private: !!(opt && opt.private), mode: (opt && opt.mode) || "", guests: (opt && opt.guests) || [] };
    patch(d => ({ eps: [ep].concat(d.eps).slice(0, EP_MAX) }));
    try {
      const out = await gen(show, instruction);
      const raw = Array.isArray(out && out.segs) ? out.segs : [];
      if (!raw.length) throw new Error("这一期没录出东西，再试一次");
      const segs = [];
      for (const r of raw) {
        const kind = ["open", "talk", "song", "letter", "call", "close"].indexOf(r && r.kind) >= 0 ? r.kind : "talk";
        const seg = { id: uid("sg_"), kind, who: S(r.who).slice(0, 20), text: S(r.text).slice(0, 2000), from: S(r.from).slice(0, 20) };
        if (kind === "song" && r.dedic && S(r.dedic.from)) seg.dedic = { from: S(r.dedic.from).slice(0, 20), to: S(r.dedic.to).slice(0, 20), note: S(r.dedic.note).slice(0, 200), next: S(r.dedic.next).slice(0, 20) };
        if (kind === "letter" && r.sub) seg.sub = true;
        if (kind === "song" && r.song && S(r.song.title)) {
          seg.want = { title: S(r.song.title).slice(0, 60), artist: S(r.song.artist).slice(0, 40) };
          try { seg.song = findSong ? await findSong(seg.want) : null; } catch (e) { seg.song = null; }
        }
        if (kind === "call") {
          seg.lines = (Array.isArray(r.lines) ? r.lines : []).map(x => ({ who: S(x && x.who).slice(0, 20), text: S(x && x.text).slice(0, 600) })).filter(x => x.text).slice(0, 24);
          seg.text = seg.lines.map(x => x.who + "：" + x.text).join("\n");
          if (!seg.lines.length) continue;
        }
        // 听力台的题（她 2026-12-07）：能在屏幕上点着答，答完写回「一起学」那门课
        if (r.quiz && S(r.quiz.q) && Array.isArray(r.quiz.opts) && r.quiz.opts.length >= 2) {
          // 选项写成 {text:…}、答案写成「B」或者选项原文的，也认得（不认就整题没了）
          const optTxt = x => x && typeof x === "object" ? S(x.text || x.t || x.opt || x.label || "") : S(x).replace(/^[A-Da-d][.、．:：)）]\s*/, "");
          const opts = r.quiz.opts.map(x => optTxt(x).slice(0, 120)).filter(Boolean).slice(0, 4);
          const ar = S(r.quiz.ans), ai = /^\d+$/.test(ar) ? parseInt(ar, 10) : /^[A-Da-d]$/.test(ar) ? ar.toUpperCase().charCodeAt(0) - 65 : opts.findIndex(o => o === optTxt(r.quiz.ans));
          const ans = Math.max(0, Math.min(opts.length - 1, ai >= 0 ? ai : 0));
          if (opts.length >= 2) seg.quiz = { id: seg.id, q: S(r.quiz.q).slice(0, 200), opts, ans, right: S(r.quiz.right).slice(0, 300), wrong: S(r.quiz.wrong).slice(0, 300), key: S(r.quiz.key).slice(0, 80) };
        }
        if (seg.text || seg.want) segs.push(seg);
      }
      // 下期投票、节目页留言（收听的人）：没有收听的人就不收
      const okName = n => !!n && (show.listeners || []).length > 0;
      const next = (Array.isArray(out.next) ? out.next : []).map(x => S(x).slice(0, 60)).filter(Boolean).slice(0, 3);
      const votes = {}; if (next.length && out.votes && typeof out.votes === "object") Object.keys(out.votes).forEach(k => { const v = parseInt(out.votes[k], 10); if (okName(S(k)) && v >= 0 && v < next.length) votes[S(k).slice(0, 20)] = v; });
      const board = (Array.isArray(out.board) ? out.board : []).map(x => ({ who: S(x && x.who).slice(0, 20), text: S(x && x.text).slice(0, 200) })).filter(x => x.who && x.text && okName(x.who)).slice(0, 8);
      const curId = S(out._curId) || (opt && opt.curId) || "";
      const vocab = (Array.isArray(out.vocab) ? out.vocab : []).map(x => ({ w: S(x && x.w).slice(0, 40), zh: S(x && x.zh).slice(0, 40) })).filter(x => x.w).slice(0, 12);
      patchEp(id, () => Object.assign({ status: "done", title: S(out.title).slice(0, 40) || "这一期", scene: S(out.scene).slice(0, 200), segs, next, votes, board }, curId ? { curId, vocab, lesson: (opt && opt.lesson) || "" } : {}));
      if (curId) studyBack(id);
      const notes = (Array.isArray(out.notes) ? out.notes : []).map(x => S(x).slice(0, 80)).filter(Boolean).slice(0, 3);
      if (show.serial && show.serial.on && out.serial && S(out.serial.sofar)) patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { serial: Object.assign({}, x.serial, { sofar: S(out.serial.sofar).slice(0, 800), hook: S(out.serial.hook).slice(0, 200), n: ((x.serial && x.serial.n) || 0) + 1 }) }) : x) }));
      // 串门那一档也记一笔（她 2026-12-07「串台的话能不能记录两边都有」）：往期列表两边都有这一期，来串门那档的「往期留下的」也写一句
      if (opt && opt.visitShowId) patch(d => ({ shows: d.shows.map(x => x.id === opt.visitShowId ? Object.assign({}, x, { notes: (x.notes || []).concat(["去「" + (show.name || "别的节目") + "」串过门：《" + (S(out.title).slice(0, 40) || "这一期") + "》"]).slice(-15) }) : x) }));
      if (notes.length) patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { notes: (x.notes || []).concat(notes).slice(-15) }) : x) }));
      return true;
    } catch (e) {
      patchEp(id, () => ({ status: "fail", err: String((e && e.message) || e).slice(0, 120) }));
      return false;
    }
  }
  // 念哪一段、念多少（她：「可以设置读多少、读哪些」）
  // 报歌那句（她 2026-12-05「放歌的那句话也能读出来吗」）：单独一个开关 read.song，默认念；老节目没存过这个开关也当开着
  const readable = (show, seg) => { const r = Object.assign({}, DEF_READ, show && show.read); return seg.kind === "song" ? r.song !== false && !!S(seg.text) : seg.kind === "call" ? r.call !== false : r.kinds.indexOf(seg.kind) >= 0; };
  const readText = (show, seg) => { const r = Object.assign({}, DEF_READ, show && show.read); const t = String(seg.text || "").replace(/\n?——\n?/g, "。"); return r.cap > 0 ? t.slice(0, r.cap) : t; };

  // 第二版样子（她 2026-12-05 贴了一个收音机 app 的截图：「弄好看点，做成大概这种」）：
  //   频道页是浅色的「发现」：最近播过的一排方台标、我的节目两列方台标；点开一期是整屏的「正在播」，
  //   中间一张能翻面的卡：正面是正在说话那位的头像（或者画好的节目照），反面是这一段的台词。
  //   只借版式（方台标、整屏播放、底下一排控制键），台标、名字、配色都是自己的。
  function RadioApp(props) {
    const t = useTheme();
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("radio-changed", on); return () => window.removeEventListener("radio-changed", on); }, []);
    const [view, setView] = useState({ v: "list" });   // list | edit | show | ep
    const [fWho, setFWho] = useState(""), [fType, setFType] = useState("");   // 我的节目：按主持、按类型筛（她 2026-12-07「节目越攒越多很难翻」）
    // 从「一起学」课页「出一期听力」进来（她 2026-12-07）：找这门课的听力台，没有就开一档（主持是这门课的老师和一起上课的人），进去直接录
    useEffect(() => { const en = props.entry; if (!en || !en.curId) return; props.onEntryUsed && props.onEntryUsed();
      const cur = window.StudyCore && window.StudyCore.findCurriculum(en.curId); if (!cur) return;
      let sh = load().shows.find(x => x.type === "listen" && x.curId === cur.id);
      if (!sh) { const hosts = [cur.teacher_id].concat(cur.character_ids || []).filter((id, i, a) => id && a.indexOf(id) === i && chars.some(c => c.id === id)).slice(0, 3);
        if (!hosts.length) { props.toast && props.toast("这门课还没有老师在，先去电台自己开一档听力台"); return; }
        sh = { id: uid("sh_"), name: S(cur.subject).slice(0, 14) + "听力台", type: "listen", hosts, listeners: [], curId: cur.id, desc: "", read: DEF_READ, calls: { on: true, who: "both", n: 1, voice: "" } };
        const made = sh; patch(d => ({ shows: d.shows.concat([made]) })); }
      setView({ v: "show", id: sh.id, go: en.ts, lesson: en.lesson || "" });
    }, [props.entry && props.entry.ts]);
    const d = load();
    const charOf = id => chars.find(c => c.id === id);
    const back = () => { if (view.v === "ep") { const e = d.eps.find(x => x.id === view.id); setView(view.from === "fav" ? { v: "fav" } : view.from === "home" ? { v: "list" } : e ? { v: "show", id: e.showId } : { v: "list" }); } else if (view.v !== "list") setView({ v: "list" }); else props.onBack && props.onBack(); };
    const page = (part, title, body, right) => h("div", { "data-wk": "radiopage", "data-part": part, className: "h-full flex flex-col", style: { background: RT.bg } },
      h(Head, { zh: title, onBack: back, right, bg: RT.bg, ink: RT.ink }), h("div", { className: "flex-1 overflow-y-auto px-5 pb-14" }, body));
    if (view.v === "sfx") return page("sfx", "音效", h(SfxPage, null));
    if (view.v === "edit") return page("edit", view.id ? "改节目" : "开一档节目", h(ShowEdit, { chars, show: d.shows.find(s => s.id === view.id), onDone: id => setView(id ? { v: "show", id } : { v: "list" }) }));
    if (view.v === "show") { const show = d.shows.find(s => s.id === view.id); if (show) return page("show", "", h(ShowPage, { key: show.id + (view.go || ""), show, chars, charOf, props, autoGo: !!view.go, lessonOnce: view.lesson || "", eps: d.eps.filter(e => e.showId === show.id || e.visitShowId === show.id), onEp: id => setView({ v: "ep", id }) }),
      h("button", { "data-wk": "radioeditbtn", onClick: () => setView({ v: "edit", id: show.id }), className: "active:opacity-50", style: { minWidth: 40, height: 34, fontFamily: F_BODY, fontSize: fs(13), color: RT.ink } }, "改")); }
    if (view.v === "ep") { const ep = d.eps.find(e => e.id === view.id), show = ep && d.shows.find(s => s.id === ep.showId); if (ep && show) return h(EpPage, { key: ep.id + "@" + (view.at || 0), ep, show, charOf, props, onBack: back, at: view.at }); }
    if (view.v === "fav") return h(FavPage, { d, charOf, props, tab0: view.tab, onBack: back, onEp: (id, at) => setView({ v: "ep", id, at, from: "fav" }) });
    // ── 发现：最近播过、我的节目 ──
    const recent = d.eps.filter(e => e.status === "done" && d.shows.some(s => s.id === e.showId)).slice(0, 8);
    const sec = (zh, right) => h("div", { className: "flex items-baseline justify-between", style: { marginTop: 26, marginBottom: 12 } },
      h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: RT.ink, fontWeight: 600 } }, zh), right || null);
    return h("div", { "data-wk": "radiopage", "data-part": "list", className: "h-full flex flex-col", style: { background: RT.bg } },
      h(Head, { zh: "", onBack: back, bg: RT.bg, ink: RT.ink }),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-14" },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(30), color: RT.ink, fontWeight: 700, letterSpacing: ".02em" } }, "电台"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog, marginTop: 4 } }, "挑几个人开一档节目，再挑谁来收听"),
        recent.length ? h(React.Fragment, null, sec("最近播放"),
          h("div", { className: "flex overflow-x-auto", style: { gap: 12, margin: "0 -20px", padding: "0 20px 4px" } }, recent.map(e => { const s = d.shows.find(x => x.id === e.showId);
            return h("button", { key: e.id, "data-wk": "radiorecent", onClick: () => setView({ v: "ep", id: e.id }), className: "active:opacity-80", style: { flexShrink: 0, width: 96, textAlign: "left" } },
              h(Tile, { show: s, charOf, size: 96, img: e.img }),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.ink, marginTop: 6, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, tx(e.title || s.name))); }))) : null,
        // 我的收藏（她 2026-12-05「做成这种方的，每个收藏的单独一个」）：收藏的每一期、每一段各一格；放过的歌一格；点「全部」进收藏页
        (() => { const f = favOf(d), songs = allSongs(d);
          const items = f.eps.map(id => { const e = d.eps.find(x => x.id === id); return e ? { k: "e" + id, e, i: 0 } : null; })
            .concat(f.segs.map(key => { const [eid, sid] = key.split("|"), e = d.eps.find(x => x.id === eid), i = e ? (e.segs || []).findIndex(x => x.id === sid) : -1; return i >= 0 ? { k: "s" + key, e, i, x: e.segs[i] } : null; })).filter(Boolean);
          if (!items.length && !songs.length) return null;
          const cap = (top, sub) => h(React.Fragment, null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.ink, marginTop: 6, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, top),
            sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: RT.fog, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, sub) : null);
          return h(React.Fragment, null, sec("我的收藏", h("button", { "data-wk": "radiofav", onClick: () => setView({ v: "fav" }), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog } }, "全部")),
            h("div", { className: "flex overflow-x-auto", style: { gap: 12, margin: "0 -20px", padding: "0 20px 4px" } },
              items.map(it => { const s0 = d.shows.find(x => x.id === it.e.showId), [c1, c2] = toneOf(s0);
                return h("button", { key: it.k, "data-wk": "radiofavtile", "data-kind": it.x ? it.x.kind : "ep", onClick: () => setView({ v: "ep", id: it.e.id, at: it.i, from: "home" }), className: "active:opacity-80", style: { flexShrink: 0, width: 96, textAlign: "left" } },
                  it.x ? h("div", { style: { position: "relative", width: 96, height: 96, borderRadius: 16, overflow: "hidden", background: "linear-gradient(150deg," + c1 + "," + c2 + ")", boxShadow: "0 6px 14px -8px rgba(0,0,0,.45)", padding: "10px 10px 8px", display: "flex", flexDirection: "column", color: "#fff" } },
                      h("span", { style: { opacity: .85 } }, kindIcon(it.x.kind, 16)),
                      h("span", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(11), lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } },
                        it.x.kind === "song" ? ((it.x.song || it.x.want || {}).title || "") : tx(String(it.x.text || "").replace(/\n?——\n?/, " "))))
                    : h(Tile, { show: s0, charOf, size: 96, img: it.e.img }),
                  cap(it.x ? (it.x.kind === "call" ? "来电 · " + (it.x.from || "") : it.x.kind === "letter" ? "来信 · " + (it.x.from || "") : it.x.kind === "song" ? "一首歌" : it.x.who || "一段") : tx(it.e.title || "这一期"), s0 ? s0.name || "" : "")); }),
              songs.length ? h("button", { key: "songs", "data-wk": "radiofavtile", "data-kind": "songs", onClick: () => setView({ v: "fav", tab: "songs" }), className: "active:opacity-80", style: { flexShrink: 0, width: 96, textAlign: "left" } },
                h("div", { style: { width: 96, height: 96, borderRadius: 16, background: "linear-gradient(150deg,#8d969d,#4e5459)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", boxShadow: "0 6px 14px -8px rgba(0,0,0,.45)" } }, IcNote(34)),
                cap("放过的歌", songs.length + " 首")) : null)); })(),
        h("button", { "data-wk": "radiosfxentry", onClick: () => setView({ v: "sfx" }), className: "w-full flex items-baseline justify-between active:opacity-60", style: { marginTop: 26, textAlign: "left" } },
          h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(18), color: RT.ink, fontWeight: 600 } }, "音效"),
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog } }, "自带 " + Object.keys(SFX).length + " 个" + (mySfx().length ? " · 我写的 " + mySfx().length + " 个" : " · 自己写一个") + " ›")),
        // 我的节目：最近播过的排前面；节目多了上面多一排主持头像、一排类型，点了只看那些
        (() => { const lastOf = s => (d.eps.find(e => e.showId === s.id) || {}).ts || s.ts || 0;
          const hostIds = []; d.shows.forEach(s => (s.hosts || []).forEach(id => { if (charOf(id) && hostIds.indexOf(id) < 0) hostIds.push(id); }));
          const types = TYPES.filter(ty => d.shows.some(s => s.type === ty.k));
          const shows = d.shows.filter(s => (!fWho || (s.hosts || []).indexOf(fWho) >= 0) && (!fType || s.type === fType)).slice().sort((a, b) => lastOf(b) - lastOf(a));
          const many = d.shows.length > 6;
          return h(React.Fragment, null,
            sec("我的节目", d.shows.length ? h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog } }, (fWho || fType ? shows.length + " / " : "") + d.shows.length + " 档") : null),
            many && hostIds.length > 1 ? h("div", { "data-wk": "radiofilterwho", className: "flex overflow-x-auto", style: { gap: 12, margin: "0 -20px 12px", padding: "0 20px 2px" } },
              hostIds.map(id => { const c = charOf(id), on = fWho === id;
                return h("button", { key: id, "data-on": on ? "1" : "0", onClick: () => setFWho(on ? "" : id), className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 48, opacity: !fWho || on ? 1 : .4 } },
                  h(Avatar, { character: c, size: 36, radius: 999 }),
                  h("span", { style: { marginTop: 3, maxWidth: 48, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(10.5), color: on ? RT.ink : RT.fog } }, c.name)); })) : null,
            many && types.length > 1 ? h("div", { "data-wk": "radiofiltertype", className: "flex overflow-x-auto", style: { gap: 16, margin: "0 -20px 14px", padding: "0 20px 2px" } },
              types.map(ty => { const on = fType === ty.k;
                return h("button", { key: ty.k, "data-on": on ? "1" : "0", onClick: () => setFType(on ? "" : ty.k), className: "active:opacity-60",
                  style: { flexShrink: 0, padding: "4px 2px", fontFamily: F_BODY, fontSize: fs(13), color: on ? RT.ink : RT.fog, borderBottom: "2px solid " + (on ? RT.amber : "transparent"), whiteSpace: "nowrap" } }, ty.zh); })) : null,
        h("div", { style: { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "16px 12px" } },
          shows.map(s => { const n = d.eps.filter(e => e.showId === s.id).length;
            return h("button", { key: s.id, "data-wk": "radioshow", onClick: () => setView({ v: "show", id: s.id }), className: "active:opacity-80", style: { textAlign: "left", minWidth: 0 } },
              h(Tile, { show: s, charOf }),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: RT.ink, marginTop: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.name || "无名电台"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: RT.fog, marginTop: 1 } }, typeOf(s).zh + (n ? " · " + n + " 期" : ""))); }),
          h("button", { "data-wk": "radionew", onClick: () => setView({ v: "edit" }), className: "active:opacity-70", style: { textAlign: "left", minWidth: 0 } },
            h("div", { style: { aspectRatio: "1 / 1", borderRadius: 16, border: "1.5px dashed " + RT.line, display: "flex", alignItems: "center", justifyContent: "center", color: RT.fog, fontSize: fs(26) } }, "＋"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: RT.sub, marginTop: 6 } }, "开一档节目")))); })()));
  }
  // 音效页：自带的点一下试听；自己写的能试听、改、删；底下写一个新的
  function SfxPage() {
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("radio-changed", on); return () => window.removeEventListener("radio-changed", on); }, []);
    const spRef = useRef(null);
    useEffect(() => () => { try { spRef.current && spRef.current.dispose(); } catch (e) {} }, []);
    const blank = { zh: "", kind: "notes", notes: "1 3 5 1'", wave: "sine", tone: "high", dir: "up", len: .8, vol: .5 };
    const [f, setF] = useState(blank), [sure, setSure] = useState("");
    const set = o => setF(x => Object.assign({}, x, o));
    const try1 = spec => { try { spRef.current && spRef.current.dispose(); } catch (e) {} if (!window.SceneSound) return; spRef.current = window.SceneSound.create({ t: spec }); spRef.current.unlock(); spRef.current.play("t"); };
    const mine = mySfx(), name = S(f.zh).replace(/[（）()]/g, "").slice(0, 8);
    const taken = name && (Object.keys(SFX).some(k => SFX[k].zh === name) || mine.some(u => u.zh === name && u.id !== f.id));
    const save = () => { if (!name || taken) return; const u = Object.assign({}, f, { zh: name, id: f.id || uid("sfx_") }); saveMySfx(f.id ? mine.map(x => x.id === f.id ? u : x) : mine.concat([u])); setF(blank); };
    const lab = zh => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog, marginTop: 18, marginBottom: 6 } }, zh);
    const pick = (list, cur, on) => h("div", { className: "flex flex-wrap", style: { gap: "6px 16px" } }, list.map(o => h("button", { key: o.k, "data-wk": "radiosfxopt", onClick: () => on(o.k), className: "active:opacity-60",
      style: { fontFamily: F_BODY, fontSize: fs(13.5), color: cur === o.k ? RT.ink : RT.fog, fontWeight: cur === o.k ? 600 : 400, borderBottom: "1.5px solid " + (cur === o.k ? RT.on : "transparent"), paddingBottom: 2 } }, o.zh)));
    const link = (zh, on, wk, col) => h("button", { "data-wk": wk, onClick: on, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(13), color: col || RT.on, padding: "4px 0" } }, zh);
    const field = (v, on, ph, wk) => h("input", { "data-wk": wk, value: v, onChange: e => on(e.target.value), placeholder: ph, className: "w-full outline-none",
      style: { background: "transparent", border: 0, borderBottom: "1px solid " + RT.line, padding: "6px 0", fontFamily: F_BODY, fontSize: fs(14.5), color: RT.ink } });
    return h("div", { "data-wk": "radiosfx" },
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: RT.sub, lineHeight: 1.6, marginTop: 4 } }, "主持写台词时会从下面这些里挑，写成（名字）放进去，念到就响。自己写的也一样能被挑到。"),
      lab("自带的 · 点一下听听"),
      h("div", { className: "flex flex-wrap", style: { gap: "8px 16px" } }, Object.keys(SFX).map(k => link(SFX[k].zh, () => try1(SFX[k]), "radiosfxbuiltin", RT.ink))),
      lab(mine.length ? "我写的" : "我写的 · 还没有"),
      mine.map(u => h("div", { key: u.id, "data-wk": "radiosfxmine", className: "flex items-center", style: { gap: 14, padding: "8px 0", borderBottom: "1px solid " + RT.line } },
        h("span", { className: "flex-1 min-w-0", style: { fontFamily: F_BODY, fontSize: fs(14.5), color: RT.ink } }, u.zh),
        link("听", () => try1(specOf(u)), "radiosfxplay"),
        link("改", () => { setF(Object.assign({}, blank, u)); setSure(""); }, "radiosfxedit", RT.sub),
        sure === u.id ? link("确定删", () => { saveMySfx(mine.filter(x => x.id !== u.id)); setSure(""); if (f.id === u.id) setF(blank); }, "radiosfxdel", "#c0392b")
          : link("删", () => setSure(u.id), "radiosfxdel", RT.fog))),
      h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), color: RT.ink, fontWeight: 600, marginTop: 28 } }, f.id ? "改「" + (mine.find(x => x.id === f.id) || {}).zh + "」" : "写一个新的"),
      lab("名字（主持在括号里写的就是它，八个字以内）"),
      field(f.zh, v => set({ zh: v }), "比如：猫叫、开瓶盖、八音盒", "radiosfxname"),
      taken ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "#c0392b", marginTop: 4 } }, "这个名字已经有了，换一个") : null,
      lab("怎么响"),
      pick([{ k: "notes", zh: "一串音符" }, { k: "noise", zh: "一阵沙沙声" }, { k: "sweep", zh: "一道滑音" }], f.kind, k => set({ kind: k })),
      f.kind === "notes" ? h(React.Fragment, null, lab("简谱：1–7，空格隔开；后面加 ' 高一个八度，加 , 低一个八度，0 停一拍"), field(f.notes, v => set({ notes: v }), "1 3 5 1'", "radiosfxnotes")) : null,
      f.kind === "noise" ? h(React.Fragment, null, lab("粗细"), pick(NOISES, f.tone, k => set({ tone: k }))) : null,
      f.kind === "sweep" ? h(React.Fragment, null, lab("方向"), pick([{ k: "up", zh: "往上" }, { k: "down", zh: "往下" }], f.dir, k => set({ dir: k }))) : null,
      f.kind !== "noise" ? h(React.Fragment, null, lab("音色"), pick(WAVES, f.wave, k => set({ wave: k }))) : null,
      lab("长短 " + (+f.len).toFixed(1) + " 秒"),
      h("input", { "data-wk": "radiosfxlen", type: "range", min: .2, max: 4, step: .1, value: f.len, onChange: e => set({ len: +e.target.value }), className: "w-full", style: { accentColor: RT.on } }),
      lab("音量"),
      h("input", { "data-wk": "radiosfxvol", type: "range", min: .1, max: 1, step: .05, value: f.vol, onChange: e => set({ vol: +e.target.value }), className: "w-full", style: { accentColor: RT.on } }),
      h("div", { className: "flex items-center", style: { gap: 22, marginTop: 18 } },
        link("试听", () => try1(specOf(f)), "radiosfxtry"),
        link(f.id ? "存好" : "保存", save, "radiosfxsave", name && !taken ? RT.on : RT.fog),
        f.id ? link("不改了", () => setF(blank), "radiosfxcancel", RT.sub) : null));
  }
  // 浅色那几页的颜色（正在播那一页另用节目自己的颜色）
  const RT = { bg: "#f6f3f1", card: "#ffffff", ink: "#26211f", sub: "#6e655f", fog: "#a39a93", line: "rgba(38,33,31,.12)", amber: "#e2673f", on: "#e2673f" };
  const freqOf = (s, i) => { let n = 0; String((s && s.id) || i).split("").forEach(ch => { n = (n * 31 + ch.charCodeAt(0)) % 2000; }); return (87.5 + (n % 205) / 10).toFixed(1); };
  // 每档节目自己的一对颜色（台标底色、正在播那一页的背景）
  // 压低饱和、别太深（她 2026-12-05「蓝色饱和度太高了太深了」）：台标用中间调，正在播那一页用灰一点的同色
  const TONES = [["#c9826c", "#6e5249"], ["#7f95b5", "#4a5568"], ["#9d8bb6", "#564d66"], ["#7ea595", "#465a52"], ["#c48b9b", "#664a52"], ["#c1a26d", "#625640"], ["#8d969d", "#4e5459"]];
  const toneOf = s => { if (s && s.type === "late") return ["#6b3a48", "#18141a"];   // 深夜台：跟查手机那个深夜台一样暗，带一点酒红
    let n = 0; String((s && s.id) || "").split("").forEach(ch => { n = (n * 17 + ch.charCodeAt(0)) % 997; }); return TONES[n % TONES.length]; };
  // 存图（群友 2026-12-06 许愿「电台节目的图可以保存」）：节目照、这一期的图原图进相册，走公共那一条 saveImgOriginal
  function SaveImgBtn({ k, name, color, wk }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k || null) : null;
    const [busy, setBusy] = useState(false);
    if (!url) return null;
    return h("button", { "data-wk": wk, disabled: busy, onClick: async () => { setBusy(true); try { const ok = window.saveImgOriginal && await window.saveImgOriginal(url, name || "电台"); if (!ok && window.__toast) window.__toast("没存下来，再点一次"); } catch (e) { if (window.__toast) window.__toast("存图失败：" + ((e && e.message) || e)); } finally { setBusy(false); } },
      className: "active:opacity-60", style: { flexShrink: 0, minHeight: 30, padding: "0 4px", fontFamily: F_BODY, fontSize: fs(12), color, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: "currentColor" } }, busy ? "存…" : "存图");
  }
  function ShowImg({ k, style }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k || null) : null;
    return url ? h("img", { src: url, alt: "", style: Object.assign({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }, style) }) : null;
  }
  // 方台标：画过节目照就是那张；没有就是底色＋节目名＋调频＋主持头像
  function Tile({ show, charOf, size, img }) {
    const pic = img || (show && show.img);
    const [c1, c2] = toneOf(show), hs = ((show && show.hosts) || []).map(charOf).filter(Boolean);
    return h("div", { "data-wk": "radiotile", style: { position: "relative", width: size || "100%", aspectRatio: "1 / 1", borderRadius: 16, overflow: "hidden", background: "linear-gradient(150deg," + c1 + "," + c2 + ")", boxShadow: "0 6px 14px -8px rgba(0,0,0,.45)" } },
      pic ? h(ShowImg, { k: pic }) : null,
      pic ? h("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(180deg,transparent 45%,rgba(0,0,0,.55))" } }) : null,
      h("div", { style: { position: "absolute", left: 9, right: 9, top: 9, fontFamily: F_DISPLAY, fontSize: size ? fs(12.5) : fs(13.5), lineHeight: 1.25, color: "#fff", fontWeight: 700, textShadow: "0 1px 2px rgba(0,0,0,.25)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } }, show ? show.name || "无名电台" : ""),
      h("div", { className: "flex items-center", style: { position: "absolute", left: 9, right: 9, bottom: 8, gap: 4 } },
        h("span", { className: "flex-1", style: { fontFamily: "'Courier New',monospace", fontSize: fs(10.5), color: "rgba(255,255,255,.85)" } }, "FM " + freqOf(show, 0)),
        pic ? null : hs.slice(0, 2).map((c, k) => h("span", { key: c.id, style: { marginLeft: k ? -7 : 0, borderRadius: 999, boxShadow: "0 0 0 1.5px rgba(255,255,255,.7)" } }, h(Avatar, { character: c, size: 20, radius: 999 })))));
  }
  // 电台放过的歌：从每一期里现数（不另存一份），新的在前，同一首只留一次
  // 「放过的歌」里点掉的那几首记在 hideSongs（群友 2026-12-09「收藏好像没有删除的选项」）：只是不再列，往期里照旧在
  const allSongs = d => { const seen = new Set((d || load()).hideSongs || []), out = []; (d || load()).eps.forEach(e => (e.segs || []).forEach((x, i) => { if (x.kind === "song" && x.song && !seen.has(x.song.id)) { seen.add(x.song.id); out.push({ song: x.song, ep: e, i }); } })); return out; };
  function FavPage({ d: d0, charOf, props, onBack, onEp, tab0 }) {
    const [tab, setTab] = useState(tab0 || "eps");
    const d = load() || d0;   // 点了 × 以后现读一遍，不等外面那份
    const f = favOf(d), showOf = id => d.shows.find(s => s.id === id);
    const eps = f.eps.map(id => d.eps.find(e => e.id === id)).filter(Boolean);
    const segs = f.segs.map(k => { const [eid, sid] = k.split("|"); const e = d.eps.find(x => x.id === eid); const i = e ? (e.segs || []).findIndex(x => x.id === sid) : -1; return i >= 0 ? { e, i, x: e.segs[i] } : null; }).filter(Boolean);
    const songs = allSongs(d);
    // 每一格右边一颗 ×：整期、某一段＝取消收藏；放过的歌＝从这张单子拿掉（往期不动）
    const [, bump] = useState(0);
    const withX = (el, onX, k) => h("div", { key: k, className: "flex items-center" }, h("div", { className: "flex-1 min-w-0" }, el),
      h("button", { "data-wk": "radiofavdel", "aria-label": "删掉", onClick: () => { onX(); bump(n => n + 1); }, className: "active:opacity-60", style: { flexShrink: 0, width: 40, minHeight: 44, color: RT.fog, fontFamily: F_BODY, fontSize: fs(16) } }, "×"));
    const unSong = id => patch(d0 => ({ hideSongs: [id].concat(d0.hideSongs || []).slice(0, 2000) }));
    const row = (key, icon, top, sub, onClick, wkp) => h("button", Object.assign({ key, onClick, className: "w-full flex items-center active:opacity-60", style: { gap: 12, padding: "12px 0", borderBottom: "1px solid " + RT.line, textAlign: "left" } }, wkp),
      h("span", { style: { flexShrink: 0, width: 28, display: "flex", alignItems: "center", justifyContent: "center", color: RT.sub } }, icon),
      h("span", { className: "flex-1 min-w-0" }, h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(14), color: RT.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, top),
        h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, sub)));
    const tabBtn = (k, zh, n) => h("button", { key: k, "data-wk": "radiofavtab", "data-on": tab === k ? "1" : "0", onClick: () => setTab(k), className: "active:opacity-60", style: { paddingBottom: 6, fontFamily: F_BODY, fontSize: fs(14), color: tab === k ? RT.ink : RT.fog, borderBottom: "2px solid " + (tab === k ? RT.amber : "transparent") } }, zh + " " + n);
    return h("div", { "data-wk": "radiopage", "data-part": "fav", className: "h-full flex flex-col", style: { background: RT.bg } },
      h(Head, { zh: "我的收藏", onBack, bg: RT.bg, ink: RT.ink }),
      h("div", { className: "flex", style: { gap: 22, padding: "6px 20px 0", borderBottom: "1px solid " + RT.line } }, tabBtn("eps", "整期", eps.length), tabBtn("segs", "某一段", segs.length), tabBtn("songs", "放过的歌", songs.length)),
      h("div", { className: "flex-1 overflow-y-auto px-5 pb-14" },
        tab === "eps" ? (eps.length ? eps.map(e => { const s = showOf(e.showId); return withX(row(e.id, h("span", { style: { width: 36, height: 36 } }, h(Tile, { show: s, charOf, size: 36, img: e.img })), tx(e.title || "这一期"), (s ? s.name || "" : "") + " · " + dayOf(e.ts), () => onEp(e.id, 0), { "data-wk": "radiofavrow" }), () => flipFav("eps", e.id), e.id); }) : h("div", { style: { padding: "50px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: RT.fog } }, "正在播那一页右上的星点一下，这一期就收进来"))
        : tab === "segs" ? (segs.length ? segs.map(({ e, i, x }) => withX(row(e.id + i, kindIcon(x.kind, 18), x.kind === "song" ? (x.song ? x.song.title : (x.want || {}).title || "") : tx(String(x.text || "").replace(/\n?——\n?/, " ")), (x.kind === "call" ? "来电 · " + (x.from || "") : x.kind === "letter" ? "来信 · " + (x.from || "") : x.who || "") + " · " + (e.title || ""), () => onEp(e.id, i), { "data-wk": "radiofavrow" }), () => flipFav("segs", e.id + "|" + x.id), e.id + i)) : h("div", { style: { padding: "50px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: RT.fog } }, "节目单里每一段右边的星点一下，那一段就收进来；点开从那一段听"))
        : h(React.Fragment, null,
          songs.length && props.playQueue ? h("button", { "data-wk": "radioplaysongs", onClick: () => props.playQueue(songs.map(x => x.song)), className: "active:opacity-70", style: { marginTop: 14, minHeight: 40, padding: "0 18px", borderRadius: 999, background: RT.amber, color: "#fff", fontFamily: F_BODY, fontSize: fs(13.5), display: "flex", alignItems: "center", gap: 6 } }, IcPlay(16), "全部放") : null,
          songs.length ? songs.map(({ song, ep, i }) => withX(row(song.id, IcNote(18), song.title + (song.artist ? " · " + song.artist : ""), "《" + (ep.title || "") + "》里放的", () => props.playSong && props.playSong(song), { "data-wk": "radiofavrow" }), () => unSong(song.id), song.id))
            : h("div", { style: { padding: "50px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: RT.fog } }, "电台放过的歌会自己记在这儿"))));
  }

  // ── 开一档／改一档 ──
  // 没写节目名时的默认名（她 2026-12-06「选两个人以上的电台没写名字会被写成一个人的电台」）：几位主持都写上，三位以上写「谁和谁们」
  const defaultName = hs => { const ns = hs.map(c => c.remark || c.name).filter(Boolean); return !ns.length ? "无名电台" : ns.length === 1 ? ns[0] + " 的电台" : ns.length === 2 ? ns[0] + "和" + ns[1] + "的电台" : ns[0] + "、" + ns[1] + "他们的电台"; };
  function ShowEdit({ chars, show, onDone }) {
    const [f, setF] = useState(() => Object.assign({ name: "", hosts: [], type: "night", desc: "", listeners: [], read: DEF_READ, calls: { on: true, who: "both", n: 1, voice: "" } }, show || {}));
    const set = p => setF(o => Object.assign({}, o, p));
    const flip = (k, id) => set({ [k]: f[k].indexOf(id) >= 0 ? f[k].filter(x => x !== id) : f[k].concat([id]) });
    const label = (zh, sub) => h("div", { style: { marginTop: 24 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, zh),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2, lineHeight: 1.6 } }, sub) : null);
    const face = (c, on, onClick, wkp) => h("button", Object.assign({ key: c.id, onClick, className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 56 } }, wkp),
      h("span", { style: { borderRadius: 999, padding: 2, border: "2px solid " + (on ? RT.amber : "transparent"), opacity: on ? 1 : .5 } }, h(Avatar, { character: c, size: 40, radius: 999 })),
      h("span", { style: { marginTop: 4, maxWidth: 56, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(11), color: on ? RT.ink : RT.fog } }, c.name));
    const field = { width: "100%", border: 0, borderBottom: "1px solid " + RT.line, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), padding: "8px 0", outline: "none", borderRadius: 0 };
    const read = Object.assign({}, DEF_READ, f.read);
    const ok = f.hosts.length > 0;
    const go = () => {
      if (!ok) return;
      const s = Object.assign({}, f, { id: f.id || uid("sh_"), name: S(f.name) || defaultName(f.hosts.map(id => chars.find(c => c.id === id)).filter(Boolean)), desc: S(f.desc).slice(0, 2000), listeners: f.listeners.filter(id => f.hosts.indexOf(id) < 0) });
      patch(d => ({ shows: d.shows.some(x => x.id === s.id) ? d.shows.map(x => x.id === s.id ? s : x) : d.shows.concat([s]) }));
      onDone(s.id);
    };
    return h("div", { "data-wk": "radioedit" },
      label("节目名", "不写就用几位主持的名字起一个"),
      h("input", { "data-wk": "radioname", value: f.name, onChange: e => set({ name: e.target.value.slice(0, 24) }), placeholder: "比如：凌晨两点的收音机", style: field }),
      label("谁来主持", "可以选好几个，一起播"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.map(c => face(c, f.hosts.indexOf(c.id) >= 0, () => flip("hosts", c.id), { "data-wk": "radiohost" }))),
      label("什么节目"),
      h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 8 } }, TYPES.map(ty => h("button", { key: ty.k, "data-wk": "radiotype", "data-on": f.type === ty.k ? "1" : "0", onClick: () => set({ type: ty.k }), className: "active:opacity-60",
        style: { padding: "6px 2px", fontFamily: F_BODY, fontSize: fs(13.5), color: f.type === ty.k ? RT.ink : RT.fog, borderBottom: "2px solid " + (f.type === ty.k ? RT.amber : "transparent") } }, ty.zh))),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 8, lineHeight: 1.6 } }, f.type === "custom" ? "在下面写这档节目是干什么的、什么调调" : typeOf(f).desc),
      // 连载（她 2026-12-07）：故事时间、情景剧场、自己写的节目可以一期接一期讲下去；前情和钩子记在节目上，不进记忆
      f.type === "story" || f.type === "drama" || f.type === "custom" ? (() => { const sr = f.serial || {};
        return h("div", { "data-wk": "radioserial", style: { marginTop: 12 } },
          h("div", { className: "flex items-center", style: { gap: 10 } },
            h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: RT.ink } }, "连载"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, lineHeight: 1.6, marginTop: 2 } }, sr.on && sr.n ? "已经讲到第 " + sr.n + " 期，下一期接着上期的钩子往下讲" : "一期接一期讲同一个故事，每期结尾留个钩子")),
            h(Toggle, { on: !!sr.on, onChange: v => set({ serial: Object.assign({}, sr, { on: v }) }) })),
          sr.on && sr.n ? h("button", { "data-wk": "radioserialnew", onClick: () => set({ serial: { on: true, sofar: "", hook: "", n: 0 } }), className: "active:opacity-60", style: { marginTop: 6, minHeight: 32, fontFamily: F_BODY, fontSize: fs(12), color: RT.sub, textDecoration: "underline", textUnderlineOffset: 4 } }, "从头开一个新故事") : null); })() : null,
      // 听力台绑哪门课（她 2026-12-07）：绑了就照那门课出题、写回那门课；「自动」＝主持在场的、最近的那门。挑了课且还没选主持，就把那门课的老师和同学放上去
      f.type === "listen" ? (() => { const curs = ((window.StudyCore && window.StudyCore.loadCurricula()) || []).filter(c => c && c.subject);
        if (!curs.length) return h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 6 } }, "「一起学」里还没开课；开了课，这里能挑一门来练。");
        const pick = c => set(c ? Object.assign({ curId: c.id }, f.hosts.length ? {} : { hosts: [c.teacher_id].concat(c.character_ids || []).filter((id, i, a) => id && a.indexOf(id) === i && chars.some(x => x.id === id)).slice(0, 3) }) : { curId: "" });
        return h("div", { "data-wk": "radiocourse", className: "flex flex-wrap", style: { gap: "4px 16px", marginTop: 8 } },
          [null].concat(curs).map(c => h("button", { key: c ? c.id : "auto", "data-on": (c ? f.curId === c.id : !f.curId) ? "1" : "0", onClick: () => pick(c), className: "active:opacity-60",
            style: { padding: "5px 2px", fontFamily: F_BODY, fontSize: fs(13), color: (c ? f.curId === c.id : !f.curId) ? RT.ink : RT.fog, borderBottom: "2px solid " + ((c ? f.curId === c.id : !f.curId) ? RT.amber : "transparent") } }, c ? c.subject : "自动挑一门"))); })() : null,
      h("textarea", { "data-wk": "radiodesc", value: f.desc, rows: 3, onChange: e => { set({ desc: e.target.value.slice(0, 2000) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 240); },
        placeholder: f.type === "custom" ? "比如：两个人假装在开美食节目，其实一直在吵架" : "还想加点什么（可空）",
        style: Object.assign({}, field, { marginTop: 8, lineHeight: 1.7, resize: "none" }) }),
      // 自己定（她 2026-12-06「自己写也可以更多自定义」）：歌几首、信几封（可以 0）、一期的流程、每期固定有的环节；空着就跟着类型走
      // 歌几首、信几封每种节目都能自己定（她 2026-12-07「学习台能不能选不放歌」）：原来只有「自己写」那种节目才有这两格；填 0 就不放
      h("div", { "data-wk": "radiocount" },
        h("div", { className: "flex items-baseline", style: { gap: 10, marginTop: 14, fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } },
          "歌", h("input", { "data-wk": "radiosongs", type: "number", inputMode: "numeric", min: 0, max: 20, value: f.songs == null ? "" : f.songs, placeholder: String(planBase(f).songs), onChange: e => set({ songs: e.target.value === "" ? "" : Math.max(0, Math.min(20, Math.round(+e.target.value) || 0)) }), style: Object.assign({}, field, { width: 48, textAlign: "center" }) }), "首",
          h("span", { style: { width: 10 } }), "信", h("input", { "data-wk": "radioletters", type: "number", inputMode: "numeric", min: 0, max: 20, value: f.letters == null ? "" : f.letters, placeholder: String(planBase(f).letters), onChange: e => set({ letters: e.target.value === "" ? "" : Math.max(0, Math.min(20, Math.round(+e.target.value) || 0)) }), style: Object.assign({}, field, { width: 48, textAlign: "center" }) }), "封"),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 4 } }, "空着就照默认；可以填 0。电话几通在下面「插播来电」里定")),
      f.type === "custom" ? h("div", { "data-wk": "radiocustom" },
        h("textarea", { "data-wk": "radioflow", value: f.flow || "", rows: 2, onChange: e => { set({ flow: e.target.value.slice(0, 1000) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 200); },
          placeholder: "一期的流程（可空）：比如先连放三首歌，再一起读信，最后一个人念一首诗收尾", style: Object.assign({}, field, { marginTop: 12, lineHeight: 1.7, resize: "none" }) }),
        h("textarea", { "data-wk": "radiofixed", value: f.fixed || "", rows: 2, onChange: e => { set({ fixed: e.target.value.slice(0, 1000) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 200); },
          placeholder: "每期都要有的（可空）：比如开头念一条天气，结尾点名谢谢写信的人", style: Object.assign({}, field, { marginTop: 10, lineHeight: 1.7, resize: "none" }) })) : null,
      // 每期多长（群友 2026-12-06 许愿「自由设置电台节目的时间长度」）：自己填分钟，空着就是十五分钟左右
      label("每期多长", "大概几分钟，自己填 3 到 90；空着就是十五分钟左右。越长字越多、一期越贵，录得也越久"),
      h("div", { className: "flex items-baseline", style: { gap: 8, marginTop: 6 } },
        h("input", { "data-wk": "radiomin", type: "number", inputMode: "numeric", min: 3, max: 90, value: f.min || "", placeholder: "15", onChange: e => set({ min: e.target.value === "" ? 0 : Math.max(0, Math.min(90, Math.round(+e.target.value) || 0)) }), style: Object.assign({}, field, { width: 70, textAlign: "center" }) }),
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "分钟" + (f.min ? " · 主持大约说 " + planOf(f).words + " 字、" + planOf(f).songs + " 首歌" : ""))),
      label("谁在收听", "选进来的人会给节目写信、点歌；你自己一直在听"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.filter(c => f.hosts.indexOf(c.id) < 0).map(c => face(c, f.listeners.indexOf(c.id) >= 0, () => flip("listeners", c.id), { "data-wk": "radiolistener" }))),
      label("念出来", "主持的话用各自的音色念（要先给 TA 配好音色）。挑哪几类念，每段最多念多少字"),
      h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 8 } }, KINDS.map(k => { const on = read.kinds.indexOf(k.k) >= 0;
        return h("button", { key: k.k, "data-wk": "radioreadkind", "data-on": on ? "1" : "0", onClick: () => set({ read: Object.assign({}, read, { kinds: on ? read.kinds.filter(x => x !== k.k) : read.kinds.concat([k.k]) }) }), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: on ? RT.ink : RT.fog } },
          h("span", { style: { width: 16, height: 16, borderRadius: 4, border: "1.5px solid " + (on ? RT.amber : RT.line), background: on ? RT.amber : "transparent", color: "#fff", fontSize: 11, lineHeight: "13px", textAlign: "center" } }, on ? "✓" : ""), k.zh); }),
        h("button", { "data-wk": "radioreadsong", "data-on": read.song !== false ? "1" : "0", onClick: () => set({ read: Object.assign({}, read, { song: read.song === false }) }), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: read.song !== false ? RT.ink : RT.fog } },
          h("span", { style: { width: 16, height: 16, borderRadius: 4, border: "1.5px solid " + (read.song !== false ? RT.amber : RT.line), background: read.song !== false ? RT.amber : "transparent", color: "#fff", fontSize: 11, lineHeight: "13px", textAlign: "center" } }, read.song !== false ? "✓" : ""), "报歌")),
      h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "每段最多念"),
        h("input", { "data-wk": "radioreadcap", inputMode: "numeric", value: read.cap ? String(read.cap) : "", placeholder: "全部", onChange: e => set({ read: Object.assign({}, read, { cap: Math.min(3000, Number(e.target.value.replace(/\D/g, "").slice(0, 4)) || 0) }) }), style: Object.assign({}, field, { width: 70, textAlign: "center", padding: "4px 0" }) }),
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "字")),
      // 定时开播（她 2026-12-05）：每天到点自己录一期，第一位主持在私聊里说一声
      (() => { const sc = Object.assign({ on: false, at: "23:00" }, f.sched);
        return h("div", { "data-wk": "radiosched" },
          h("div", { className: "flex items-center justify-between", style: { marginTop: 24, minHeight: 40 } },
            h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, "定时开播"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2, lineHeight: 1.5 } }, "每天到点自己录一期，主持在私聊里叫你来听。每期花一次调用；App 开着才会录")),
            h(Toggle, { on: sc.on, onChange: v => set({ sched: Object.assign({}, sc, { on: !!v }) }) })),
          sc.on ? h("div", { className: "flex items-center", style: { gap: 10, marginTop: 6 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "每天"),
            h("input", { "data-wk": "radioschedat", type: "time", value: sc.at, onChange: e => set({ sched: Object.assign({}, sc, { at: e.target.value || "23:00" }) }),
              style: { padding: "6px 10px", borderRadius: 10, border: 0, background: RT.card, color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), boxShadow: "inset 0 0 0 1px " + RT.line } }),
            h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, "开播")) : null); })(),
      // 插播来电（她 2026-12-05）：开不开、谁打进来、几通、陌生人用哪个声音
      (() => { const cl = Object.assign({ on: false, who: "both", n: 1, voice: "" }, f.calls), setCl = p => set({ calls: Object.assign({}, cl, p) });
        const chip = (on, lb, onClick, wkp) => h("button", Object.assign({ onClick, className: "active:opacity-60", style: { padding: "6px 2px", fontFamily: F_BODY, fontSize: fs(13), color: on ? RT.ink : RT.fog, borderBottom: "2px solid " + (on ? RT.amber : "transparent") } }, wkp), lb);
        const voices = (typeof loadVoiceLib === "function" ? loadVoiceLib() : []).map(v => ({ id: String(v.id || "").trim(), name: S(v.note) || String(v.id || "").slice(0, 14) }))
          .concat((typeof TTS_VOICES !== "undefined" ? TTS_VOICES : []).map(v => ({ id: v.id, name: v.name }))).filter((v, k, a) => v.id && a.findIndex(x => x.id === v.id) === k);
        return h("div", { "data-wk": "radiocalls" },
          h("div", { className: "flex items-center justify-between", style: { marginTop: 24, minHeight: 40 } },
            h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: RT.ink } }, "插播来电"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 2 } }, "节目中间有人打电话进来，跟主持你一句我一句；私人点播那期没有")),
            h(Toggle, { on: cl.on, onChange: v => setCl({ on: !!v }) })),
          cl.on ? h("div", null,
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.sub, marginTop: 10 } }, "谁会打进来"),
            h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 4 } },
              chip(cl.who === "listener", "来听的人", () => setCl({ who: "listener" }), { "data-wk": "radiocallwho" }),
              chip(cl.who === "stranger", "陌生人", () => setCl({ who: "stranger" }), { "data-wk": "radiocallwho" }),
              chip(cl.who === "both", "都可以", () => setCl({ who: "both" }), { "data-wk": "radiocallwho" })),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.sub, marginTop: 12 } }, "一期几通"),
            h("div", { className: "flex", style: { gap: 8, marginTop: 6 } }, [0, 1, 2, 3].map(n => chip(cl.n === n, n + " 通", () => setCl({ n }), { key: n, "data-wk": "radiocalln" }))),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.sub, marginTop: 12 } }, "陌生人的声音（来听的人用自己的音色）"),
            h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 4 } },
              chip(!cl.voice, "不念", () => setCl({ voice: "" }), { "data-wk": "radiocallvoice" }),
              voices.map(v => chip(cl.voice === v.id, v.name, () => setCl({ voice: v.id }), { key: v.id, "data-wk": "radiocallvoice" }))),
            !voices.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 6 } }, "音色库里还没有音色：先去 设置 → 语音 API 加一个") : null) : null); })(),
      h("button", { "data-wk": "radiosave", onClick: go, disabled: !ok, className: "w-full active:opacity-70 disabled:opacity-40",
        style: { marginTop: 28, minHeight: 46, borderRadius: 999, background: RT.amber, color: "#fff", fontFamily: F_DISPLAY, fontSize: fs(15) } }, show ? "存好" : "开这档节目"),
      show ? h("button", { "data-wk": "radiodelshow", onClick: () => { if (typeof requestAppConfirm === "function") requestAppConfirm("删掉这档节目？", "录过的每一期也一起删。", () => { patch(d => ({ shows: d.shows.filter(x => x.id !== show.id), eps: d.eps.filter(e => e.showId !== show.id) })); onDone(null); }, "删掉"); },
        className: "w-full active:opacity-60", style: { marginTop: 14, minHeight: 36, fontFamily: F_BODY, fontSize: fs(12.5), color: RT.fog } }, "删掉这档节目") : null);
  }

  // 画一张节目照（她：「正面也可以选择生图替换掉头像显示」）：几位主持在录音间里；有参考照的锁脸
  const pickOne = a => a[Math.floor(Math.random() * a.length)];
  // 一律画主持的脸（她 2026-12-07「电台生图能不能强制生脸，不生别的」）：主持是画面主体、脸清楚；这一期那一幕只当他身后的地方
  // 每次重画都要真的换一张（她 2026-12-25「都是直直看镜头，重画也不会换衣服换姿势」）：原来取景只有四种、一半看镜头，
  //   参考照又没说只认脸，画出来就照抄那张的衣服、姿势、背景。现在远近、姿势、视线、地点、衣服分开抽，都避开上一张用过的
  const SHOTS = {
    frame: ["胸口以上的近景", "半身，人偏在画面一边，另一边留空", "半身，镜头略高一点往下", "大半身，能看见手在做什么", "三分之二侧脸的近景", "侧脸，轮廓对着镜头"],
    pose: ["身体朝着侧边，转过一点脸来", "一只手撑着头", "侧靠着身边的什么", "微微往前探着身子", "手上正忙着一件小事", "走着走着停下来", "往后靠着，整个人是松的", "正在笑，或者正要开口说话"],
    gaze: ["看着画面外的一处，没看镜头", "垂着眼，看着手上", "看向身边的什么", "眼睛看着远处", "刚抬眼看到镜头"],
    place: ["屋里靠窗的地方", "夜里的街上", "车里", "阳台或者楼顶", "一家小店里", "楼梯上", "一排书架前", "照节目的调性你来定"]
  };
  const pickNew = (arr, last) => { const a = arr.length > 1 ? arr.filter(x => x !== last) : arr; return pickOne(a.length ? a : arr); };
  // 抽一套新的；last＝这档节目（这一期）上一张用的那套。wears(id)＝TA 衣柜里那几身，锁了固定服装就穿锁的
  function rollShot(hosts, last, wears) {
    const L = last || {}, r = {}; Object.keys(SHOTS).forEach(k => { r[k] = pickNew(SHOTS[k], L[k]); });
    r.wear = {}; hosts.forEach(c => { const lock = S(c.photoOutfit), sets = lock ? [] : ((typeof wears === "function" && wears(c.id)) || []).map(S).filter(Boolean);
      r.wear[c.id] = lock || (sets.length ? pickNew(sets, (L.wear || {})[c.id]) : ""); });
    return r;
  }
  const faceLine = (hosts, r) => hosts.length ? "画面主体是" + hosts.map(c => c.name).join("、") + (hosts.length > 1 ? "同框" : "") + "。取景：" + r.frame + "；姿势：" + r.pose + "；视线：" + r.gaze + "。脸要清楚、占画面的大块，" + (hosts.length > 1 ? "每个人的脸都看得见；" : "") + "不画空镜、不画只有东西的特写、不画背影。长相：" +
    hosts.map(c => c.name + "：" + S(c.appearance || "").slice(0, 160)).join("；") + "。穿的：" +
    hosts.map(c => c.name + "：" + (r.wear[c.id] || "照 TA 的性子另配一身，不是参考照里那件")).join("；") + "。" +
    (hosts.some(c => c.refPhoto) ? "参考照只用来认脸：五官、发型发色照它；它的衣服、姿势、表情、视线、镜头角度和背景都不要，照上面写的画。" : "") : "";
  async function drawShow(show, hosts, wears) {
    if (typeof imgApiReady !== "function" || !imgApiReady()) throw new Error("先去 设置·图像API 配一下");
    const names = hosts.map(c => c.name).join("、"), r = rollShot(hosts, show.shot, wears);
    const prompt = "一张电台节目的封面照：节目叫「" + (show.name || "") + "」，是" + typeOf(show).zh + "节目" +
      (S(show.desc) ? "（" + S(show.desc).slice(0, 80) + "）" : "") + "，主持是 " + names + "。" + faceLine(hosts, r) + "地点：" + r.place + "。氛围照节目的调性来，像一张有情绪的唱片封面；不一定要画录音间和麦克风。方形构图，画面里不要任何文字、台标、水印。";
    // 谁有参考照带谁的（她 2026-12-06「谁有带谁的」）：原来要每位主持都有才带，缺一位就一张不带
    const refs = hosts.map(c => c.refPhoto).filter(Boolean);
    const out = await generateSelfieImage(prompt, refs.length ? refs.slice(0, 10) : null, { size: "1024x1024" });
    const blob = typeof imgOutBlob === "function" ? await imgOutBlob(out) : null;
    if (!blob) throw new Error("没拿到图");
    const key = "img_radio_" + show.id + "_" + Date.now().toString(36);
    await idbImgPut(key, blob);
    patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { img: key, face: "img", shot: r }) : x) }));
    return key;
  }

  // 每一期单独一张（她 2026-12-05「为啥不能每一期单独一张照」）：照这一期讲了什么画，主持在场的话锁脸
  async function drawEp(ep, show, hosts, wears) {
    if (typeof imgApiReady !== "function" || !imgApiReady()) throw new Error("先去 设置·图像API 配一下");
    const talk = (ep.segs || []).filter(x => x.kind !== "song").map(x => S(x.text)).join(" ").slice(0, 260);
    const songs = (ep.segs || []).filter(x => x.kind === "song" && (x.song || x.want)).map(x => (x.song || x.want).title).slice(0, 4).join("、");
    // 别每张都是对着麦克风（她 2026-12-05「感觉会每一张都是他们对着录音设备」）：先用录这一期时写下的那一幕；
    //   没有的（旧的几期）随机挑一种取景，录音间只是其中很少的一种
    const place = S(ep.scene) ? "他身后是这一期里的这一幕：" + S(ep.scene) : "他在这一期聊到的某个地方，下了节目在做别的事";
    const r = rollShot(hosts, ep.shot || show.shot, wears);
    const prompt = "电台节目「" + (show.name || "") + "」这一期《" + (ep.title || "") + "》的配图。这一期聊了：" + talk + (songs ? "。放了：" + songs : "") + "。" + faceLine(hosts, r) + place +
      "。不要画录音间、麦克风、耳机、调音台、电台设备，除非那一幕本来就是。方形构图，画面里不要任何文字、台标、水印。";
    const refs = hosts.map(c => c.refPhoto).filter(Boolean);
    const out = await generateSelfieImage(prompt, refs.length ? refs.slice(0, 10) : null, { size: "1024x1024" });
    const blob = typeof imgOutBlob === "function" ? await imgOutBlob(out) : null;
    if (!blob) throw new Error("没拿到图");
    const key = "img_radio_ep_" + ep.id + "_" + Date.now().toString(36);
    await idbImgPut(key, blob);
    patchEp(ep.id, () => ({ img: key, shot: r }));
    patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { face: "img" }) : x) }));
    return key;
  }

  // 播完以后：下期投票、节目页留言、老听众（她 2026-12-07）。她那一票算两票、能改；下一期照投出来的做
  // 都不想要：自己写一个。写了就下期照它做，票不算了；清空就回到投票
  function MyTopic({ ep, ink, fog, line }) {
    const [v, setV] = useState(ep.myTopic || "");
    const save = () => { const t = S(v).slice(0, 80); if (t !== S(ep.myTopic)) patchEp(ep.id, () => (t ? { myTopic: t, myVote: null } : { myTopic: "" })); };
    return h("input", { "data-wk": "radiomytopic", value: v, onChange: e => setV(e.target.value.slice(0, 80)), onBlur: save, onKeyDown: e => { if (e.key === "Enter") e.target.blur(); },
      placeholder: "都不想要？自己写一个下期想听的", className: "w-full outline-none",
      style: { marginTop: 8, minHeight: 40, padding: "8px 12px", borderRadius: 10, border: "1px " + (S(ep.myTopic) ? "solid " + ink : "dashed " + line), background: "transparent", color: ink, fontFamily: F_BODY, fontSize: fs(13.5) } });
  }
  function AfterShow({ ep, show, charOf, dark }) {
    if (!ep || ep.status !== "done") return null;
    const ink = dark ? "#fff" : RT.ink, fog = dark ? "rgba(255,255,255,.6)" : RT.fog, line = dark ? "rgba(255,255,255,.16)" : RT.line;
    const next = ep.next || [], board = ep.board || [], w = voteWinner(ep);
    // 没人收听（私人点播、没选收听的人）：就是她一个人挑下期，不摆票数（她 2026-12-07「都是0票」）
    const solo = !Object.keys(ep.votes || {}).length && !(show.listeners || []).length || !!ep.private;
    const regs = regulars(show, (show.listeners || []).map(id => (charOf(id) || {}).name).filter(Boolean)).slice(0, 5);
    if (!next.length && !board.length && !regs.length) return null;
    const vote = i => patchEp(ep.id, e => ({ myVote: e.myVote === i ? null : i, myTopic: "" }));
    const face = name => { const c = (show.listeners || []).map(charOf).find(c => c && c.name === name); return c ? h(Avatar, { character: c, size: 22, radius: 999 }) : null; };
    const hd = zh => h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: fog, margin: "20px 0 8px", letterSpacing: ".04em" } }, zh);
    return h("div", { "data-wk": "radioafter", style: { textAlign: "left" } },
      next.length ? h(React.Fragment, null, hd(solo ? "下一期想听哪个 · 点一个，下期就做它" : "下一期做什么 · 你的一票算两票"),
        next.map((o, i) => { const n = (w && w.n[i]) || 0, mine = ep.myVote === i, who = Object.keys(ep.votes || {}).filter(k => ep.votes[k] === i);
          return h("button", { key: i, "data-wk": "radiovote", "data-on": mine ? "1" : "0", onClick: () => vote(i), className: "w-full flex items-center active:opacity-70",
            style: { gap: 8, minHeight: 42, marginTop: 6, padding: "8px 12px", borderRadius: 10, border: "1px solid " + (mine ? ink : line), textAlign: "left" } },
            h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fs(13.5), color: ink } }, tx(o)),
            who.map(k => h("span", { key: k }, face(k))),
            solo ? null : h("span", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: fog } }, n + " 票")); }),
        h(MyTopic, { ep, ink, fog, line })) : null,
      board.length ? h(React.Fragment, null, hd("节目页底下的留言"),
        board.map((b, i) => h("div", { key: i, "data-wk": "radioboard", className: "flex", style: { gap: 8, padding: "8px 0", borderBottom: "1px solid " + line } },
          face(b.who), h("div", { style: { flex: 1, minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: fog } }, b.who),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: ink, lineHeight: 1.65, overflowWrap: "anywhere" } }, tx(b.text)))))) : null,
      regs.length ? h(React.Fragment, null, hd("老听众"),
        h("div", { "data-wk": "radioregulars", className: "flex flex-wrap", style: { gap: "8px 16px" } }, regs.map(r => h("span", { key: r.who, className: "flex items-center", style: { gap: 6, fontFamily: F_BODY, fontSize: fs(12.5), color: ink } },
          face(r.who), r.who, h("span", { style: { color: fog } }, "来过 " + r.n + " 次"))))) : null);
  }
  // ── 一档节目：大台标、主持和收听、投信、录一期、往期 ──
  // 删一期（她 2026-12-06「往期能不能删掉」）：连收藏里指着这一期、这一期某一段的那几格一起拿掉；节目自己和别的期不动
  const delEp = id => patch(d => { const f = favOf(d); return { eps: d.eps.filter(e => e.id !== id), fav: Object.assign({}, f, { eps: f.eps.filter(x => x !== id), segs: f.segs.filter(x => x.split("|")[0] !== id) }) }; });
  function ShowPage({ show: show0, chars, charOf, props, eps, onEp, autoGo, lessonOnce }) {
    // 从一起学「错题广播」点进来的：这一期按错题讲，不改这档节目平时的设置
    const show = lessonOnce ? Object.assign({}, show0, { lesson: lessonOnce }) : show0;
    const [sureDel, setSureDel] = useState("");
    const [mail, setMail] = useState("");
    // 拿哪张面具写信：空＝她本人
    const masks = (() => { try { return (typeof loadJSON === "function" ? loadJSON("x_masks", []) : []).filter(m => m && m.id && S(m.name)); } catch (e) { return []; } })();
    const [mailMask, setMailMask] = useState("");
    const [busy, setBusy] = useState(false), [drawing, setDrawing] = useState(false), [mode, setMode] = useState("normal"), [req, setReq] = useState({ title: "", artist: "" }), [visit, setVisit] = useState({ showId: "", how: "guest" });
    const priv = mode === "private";
    const others = (load().shows || []).filter(x => x.id !== show.id && (x.hosts || []).some(id => charOf(id)));
    const hs = (show.hosts || []).map(charOf).filter(Boolean), ls = (show.listeners || []).map(charOf).filter(Boolean);
    const [c1] = toneOf(show);
    const go = async () => {
      if (busy || !hs.length) return; setBusy(true);
      const m = S(mail); setMail("");
      const vs = mode === "visit" ? others.find(x => x.id === visit.showId) : null;
      if (mode === "request" && !S(req.title)) { setBusy(false); props.toast && props.toast("先写点哪首歌"); return; }
      if (mode === "visit" && !vs) { setBusy(false); props.toast && props.toast("先挑一档节目来串门"); return; }
      const mk = masks.find(x => x.id === mailMask);
      const extra = { private: priv, mail: m ? [Object.assign({ text: m }, mk ? { mask: { name: S(mk.name), persona: S(mk.persona) } } : {})] : [], prevTitles: eps.filter(e => e.status === "done").slice(0, 5).map(e => e.title),
        request: mode === "request" ? { title: S(req.title), artist: S(req.artist), note: m } : null,
        visit: vs ? { showId: vs.id, name: vs.name || "", how: visit.how, ids: (vs.hosts || []).filter(id => charOf(id)) } : null };
      if (mode === "request") extra.mail = [];
      const ok = await record(show, (s, ins) => props.gen(s, ins, extra), props.findSong, { lesson: show.type === "listen" ? show.lesson || "review" : "", private: priv, mode: mode === "normal" ? "" : mode, guests: vs ? (vs.hosts || []).filter(id => charOf(id)) : [], visitShowId: vs ? vs.id : "" });
      setBusy(false);
      if (ok) { const e = load().eps.find(x => x.showId === show.id); if (e) onEp(e.id); } else if (props.toast) props.toast("这一期没录成，再点一次");
    };
    useEffect(() => { if (autoGo) go(); }, []);
    const draw = () => { if (drawing) return; setDrawing(true); drawShow(show, hs, props.wearsOf).catch(e => props.toast && props.toast(String((e && e.message) || e).slice(0, 60))).finally(() => setDrawing(false)); };
    const people = (zh, list) => list.length ? h("div", { className: "flex items-center", style: { gap: 10, marginTop: 10 } },
      h("span", { style: { width: 30, fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog } }, zh),
      h("div", { className: "flex flex-wrap", style: { gap: "6px 12px" } }, list.map(c => h("span", { key: c.id, className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: fs(13), color: RT.sub } }, h(Avatar, { character: c, size: 22, radius: 999 }), c.name)))) : null;
    return h("div", { "data-wk": "radioshowpage" },
      h("div", { className: "flex", style: { gap: 16, alignItems: "flex-end" } },
        h("div", { style: { width: 128, flexShrink: 0 } }, h(Tile, { show, charOf })),
        h("div", { className: "flex-1 min-w-0", style: { paddingBottom: 4 } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(21), color: RT.ink, fontWeight: 700, lineHeight: 1.3, wordBreak: "break-all" } }, show.name || "无名电台"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog, marginTop: 4 } }, "FM " + freqOf(show, 0) + " · " + typeOf(show).zh),
          h("button", { "data-wk": "radiodraw", onClick: draw, className: "active:opacity-60", style: { marginTop: 8, minHeight: 30, fontFamily: F_BODY, fontSize: fs(12), color: RT.sub, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: RT.line } },
            drawing ? "在画…" : show.img ? "重画节目照" : "画一张节目照"),
          show.img ? h("span", { style: { marginLeft: 12 } }, h(SaveImgBtn, { k: show.img, name: (show.name || "电台") + "·节目照", color: RT.sub, wk: "radiosaveshow" })) : null)),
      h("div", { style: { marginTop: 14 } }, people("主持", hs), people("收听", ls)),
      // 这一期录成什么（她 2026-12-05）：普通一期／私人点播（只给你）／点歌台（你点一首）／串门（别的节目的主持来）
      h("div", { "data-wk": "radiomode", className: "flex flex-wrap", style: { gap: "4px 20px", marginTop: 22 } }, [["normal", "普通一期"], ["private", "私人点播"], ["request", "点歌台"], ["visit", "串门"]].map(([k, zh]) =>
        h("button", { key: k, "data-wk": "radiomodeitem", "data-on": mode === k ? "1" : "0", onClick: () => setMode(k), className: "active:opacity-60",
          style: { padding: "6px 2px", fontFamily: F_BODY, fontSize: fs(14), color: mode === k ? RT.ink : RT.fog, borderBottom: "2px solid " + (mode === k ? c1 : "transparent") } }, zh))),
      h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, marginTop: 8, lineHeight: 1.6 } },
        mode === "private" ? "这一期只放给你听：主持知道，没有别的听众和来信" : mode === "request" ? "你点一首，这一期就只做这一首：主持讲它为什么、想起什么" : mode === "visit" ? "别的节目的主持来串门：坐进演播室当嘉宾，或者打电话进来" : "照这档节目平常的样子录一期"),
      // 听力台这一期学什么（她 2026-12-07「想要纯听力也能有新内容」「不上文字课就听」）：记在节目上，下次进来还是这个
      show.type === "listen" ? h("div", { "data-wk": "radiolesson", className: "flex flex-wrap items-baseline", style: { gap: "4px 18px", marginTop: 14 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog } }, "这一期"),
        [["review", "复习学过的"], ["new", "往下学新的"], ["mistakes", "错题广播"]].map(([k, zh]) => { const on = (show.lesson || "review") === k;
          return h("button", { key: k, "data-on": on ? "1" : "0", onClick: () => patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { lesson: k }) : x) })), className: "active:opacity-60",
            style: { padding: "5px 2px", fontFamily: F_BODY, fontSize: fs(13.5), color: on ? RT.ink : RT.fog, borderBottom: "2px solid " + (on ? c1 : "transparent") } }, zh); }),
        h("div", { style: { width: "100%", fontFamily: F_BODY, fontSize: fs(11.5), color: RT.fog, lineHeight: 1.6 } }, show.lesson === "mistakes" ? "整期讲错题本里还没过的题：错在哪、对的为什么对，再换个说法考一遍" : show.lesson === "new"
          ? "不用先上文字课：节目接着学到哪往下讲新的词和句型，一期一小步；讲过的记进那门课，下一期接着讲"
          : "拿学过的词、到期该复习的题、错题本出题")) : null,
      mode === "request" ? h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
        h("input", { "data-wk": "radioreqtitle", value: req.title, onChange: e => setReq(Object.assign({}, req, { title: e.target.value.slice(0, 60) })), placeholder: "歌名", style: { flex: 2, minWidth: 0, padding: "8px 0", border: 0, borderBottom: "1px solid " + RT.line, borderRadius: 0, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), outline: "none" } }),
        h("input", { "data-wk": "radioreqartist", value: req.artist, onChange: e => setReq(Object.assign({}, req, { artist: e.target.value.slice(0, 40) })), placeholder: "歌手（可空）", style: { flex: 1, minWidth: 0, padding: "8px 0", border: 0, borderBottom: "1px solid " + RT.line, borderRadius: 0, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), outline: "none" } })) : null,
      mode === "visit" ? h("div", { style: { marginTop: 10 } },
        !others.length ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog } }, "还没有别的节目。先去开第二档。")
          : h("div", { className: "flex overflow-x-auto", style: { gap: 10, paddingBottom: 4 } }, others.map(o => h("button", { key: o.id, "data-wk": "radiovisitshow", "data-on": visit.showId === o.id ? "1" : "0", onClick: () => setVisit(Object.assign({}, visit, { showId: o.id })), style: { flexShrink: 0, width: 76, textAlign: "left", opacity: visit.showId === o.id ? 1 : .55 } },
            h(Tile, { show: o, charOf, size: 76 }), h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: RT.ink, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, o.name || "无名电台")))),
        others.length ? h("div", { className: "flex", style: { gap: 8, marginTop: 8 } }, [["guest", "来当嘉宾"], ["call", "打电话进来"]].map(([k, zh]) => h("button", { key: k, "data-wk": "radiovisithow", onClick: () => setVisit(Object.assign({}, visit, { how: k })),
          style: { padding: "6px 2px", fontFamily: F_BODY, fontSize: fs(13), color: visit.how === k ? RT.ink : RT.fog, borderBottom: "2px solid " + (visit.how === k ? c1 : "transparent") } }, zh))) : null) : null,
      masks.length && mode !== "request" ? h("div", { "data-wk": "radiomailas", className: "flex overflow-x-auto", style: { gap: 6, marginTop: 12, alignItems: "center" } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: RT.fog, flexShrink: 0 } }, "用谁的身份写"),
        [{ id: "", name: "我" }].concat(masks).map(m => h("button", { key: m.id || "me", "data-on": mailMask === m.id ? "1" : "0", onClick: () => setMailMask(m.id),
          style: { flexShrink: 0, minHeight: 32, padding: "0 12px", borderRadius: 999, border: "1px solid " + (mailMask === m.id ? c1 : RT.line), background: mailMask === m.id ? c1 : "transparent", color: mailMask === m.id ? "#fff" : RT.ink, fontFamily: F_BODY, fontSize: fs(12.5) } }, m.name))) : null,
      h("textarea", { "data-wk": "radiomail", value: mail, rows: 2, onChange: e => { setMail(e.target.value.slice(0, 600)); if (typeof fitTextarea === "function") fitTextarea(e.target, 200); }, placeholder: priv ? "想听什么、想让 TA 聊什么（可空）" : mode === "request" ? "想对 TA 说点什么，跟这首歌一起（可空）" : "给下一期投封信：点歌、问个问题、吐个槽（可空）",
        style: { width: "100%", marginTop: 12, padding: "8px 0", border: 0, borderBottom: "1px solid " + RT.line, borderRadius: 0, background: "transparent", color: RT.ink, fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.7, resize: "none", outline: "none" } }),
      h("button", { "data-wk": "radiorec", onClick: go, disabled: busy || !hs.length, className: "w-full active:opacity-70 disabled:opacity-50",
        style: { marginTop: 12, minHeight: 50, borderRadius: 999, background: c1, color: "#fff", fontFamily: F_DISPLAY, fontSize: fs(15), fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", gap: 9 } },
        h("span", { style: { width: 9, height: 9, borderRadius: 999, background: "#fff", animation: busy ? "radioBlink 1s infinite" : "none" } }), busy ? "正在录…" : priv ? "录一期私人点播" : mode === "request" ? "点这一首" : mode === "visit" ? "录一期串门" : "录一期"),
      h("style", null, "@keyframes radioBlink{50%{opacity:.25}}"),
      h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), color: RT.fog, marginTop: 8 } }, "录一期花一次调用；念出来按字数另算。离开这页也会录完。"),
      h(AfterShow, { ep: eps.find(e => e.status === "done" && e.showId === show.id), show, charOf }),
      eps.length ? h("div", { style: { marginTop: 26, fontFamily: F_DISPLAY, fontSize: fs(17), color: RT.ink, fontWeight: 600 } }, "往期") : null,
      eps.map(e => h("div", { key: e.id, className: "flex items-center", style: { borderBottom: "1px solid " + RT.line } }, h("button", { "data-wk": "radioep", "data-status": e.status, onClick: () => { setSureDel(""); onEp(e.id); }, className: "flex-1 min-w-0 flex items-center active:opacity-60", style: { gap: 12, padding: "12px 0", textAlign: "left" } },
        h("span", { style: { flexShrink: 0, width: 34, height: 34, borderRadius: 999, background: e.status === "done" ? c1 : RT.line, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fs(12) } }, e.status === "rec" ? "…" : e.status === "fail" ? "!" : IcPlay(14)),
        h("span", { className: "flex-1 min-w-0" },
          h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(14), color: e.status === "fail" ? RT.fog : RT.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, e.status === "rec" ? "正在录…" : e.status === "fail" ? "没录成" : tx(e.title), e.private || e.mode ? h("span", { style: { marginLeft: 6, fontSize: fs(10.5), color: RT.amber } }, e.private ? "私人" : e.mode === "request" ? "点歌" : e.visitShowId === show.id ? "去「" + ((load().shows.find(x => x.id === e.showId) || {}).name || "别的节目") + "」串门" : e.mode === "visit" ? "串门" : "") : null),
          h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(11), color: RT.fog, marginTop: 2 } }, dayOf(e.ts) + (e.status === "done" ? " · " + (e.segs || []).filter(x => x.kind === "song").length + " 首歌" : "")))),
        e.status === "rec" ? null : h("button", { "data-wk": "radioepdel", "data-on": sureDel === e.id ? "1" : "0", onClick: () => { if (sureDel !== e.id) { setSureDel(e.id); return; } setSureDel(""); delEp(e.id); },
          className: "active:opacity-60", style: { flexShrink: 0, minWidth: 44, minHeight: 40, paddingLeft: 10, textAlign: "right", fontFamily: F_BODY, fontSize: fs(12.5), color: sureDel === e.id ? "#c0392b" : RT.fog } }, sureDel === e.id ? "确定删" : "删"))));
  }

  // ── 正在播：整屏节目色，中间一张翻面卡（正面头像／节目照，反面台词），底下上一段、播停、下一段，节目单拉出来跳着听 ──
  function EpPage({ ep, show, charOf, props, onBack, at }) {
    const tp = useTtsPlayer();
    const [cur, setCur] = useState(Math.max(0, Number(at) || 0));
    const [auto, setAuto] = useState(false);
    const [flip, setFlip] = useState(false);     // 翻到反面看台词
    const [drawingEp, setDrawingEp] = useState(false);
    const [myCall, setMyCall] = useState(null);
    const [sharing, setSharing] = useState(false);   // 发到聊天：挑发给谁   // 她打进来那一通：{ lines:[{me,who,text}], draft, busy }
    const [list, setList] = useState(false);     // 节目单拉出来
    // 全稿（她 2026-12-05「除了看正面背面能不能播放的时候也能看完整稿」）：整期从头到尾一页，边播边看；正在念的那段亮着、自动滚过去，点哪段从哪段播
    const [full, setFull] = useState(false);
    const fullRef = useRef(null);
    const autoRef = useRef(false); autoRef.current = auto;
    const songWait = useRef(null);
    const bgSong = useRef(null);   // 电台放的那首：放到头就停（她开着单曲循环时，主持压着歌往下说，那首会一直循环）
    useEffect(() => { if (!full || !fullRef.current) return; const el = fullRef.current.querySelector('[data-cur="1"]'); if (el && el.scrollIntoView) try { el.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {} }, [full, cur]);
    const sfxRef = useRef(null);
    const sfx = () => { const sig = JSON.stringify(mySfx()); if (sfxRef.current && sfxRef.sig !== sig) { try { sfxRef.current.dispose(); } catch (e) {} sfxRef.current = null; } if (!sfxRef.current && window.SceneSound) { sfxRef.current = window.SceneSound.create(allSfx()); sfxRef.sig = sig; } return sfxRef.current; };
    useEffect(() => () => { try { sfxRef.current && sfxRef.current.dispose(); } catch (e) {} }, []);
    const [sent, setSent] = useState(0);         // 正面显示这一段的第几句（就是正在念的那一句）
    const runRef = useRef(0);
    const segs = ep.segs || [];
    // 串门来当嘉宾的，在这一期里也算主持（头像、音色照他们自己的）
    const hosts = (show.hosts || []).map(charOf).filter(Boolean).concat((ep.guests || []).map(charOf).filter(Boolean).filter(c => !(show.hosts || []).includes(c.id)));
    const hostOf = name => hosts.find(c => c.name === name || c.remark === name) || hosts[0];
    const canTts = typeof ttsReady === "function" && ttsReady();
    const [c1, c2] = toneOf(show);
    const duck = on => { try { props.duck && props.duck(on); } catch (e) {} };
    // 停：念的停、排好的下一段不接；正放着这一期的歌也一起停（她 2026-12-07 按了暂停歌还在放、像没停）
    const stopAll = () => { const songOn = !!(songWait.current || bgSong.current); setAuto(false); autoRef.current = false; songWait.current = null; bgSong.current = null; runRef.current++; tp.stop(); duck(false);
      if (songOn && props.pausePlay) { try { props.pausePlay(); } catch (e) {} } };
    useEffect(() => () => { autoRef.current = false; try { props.duck && props.duck(false); } catch (e) {} }, []);   // 离开这页，压低的歌声放回去
    const listeners = (show.listeners || []).map(charOf).filter(Boolean).concat(hosts);   // 串门打进来的也认得出
    const callVoice = (show.calls || {}).voice || "";
    // 一段拆成一句一句的「谁说、用什么声音、说什么」：主持的段全是主持；来电是主持和来电的人你一句我一句
    //   来电的人：来听的角色用 TA 自己的音色，陌生人用节目设置里的「来电音色」（她 2026-12-05 选的 C）
    const itemsOf = sg => {
      if (sg.kind === "call") {
        const caller = listeners.find(c => c.name === sg.from || c.remark === sg.from) || null;
        return (sg.lines || []).flatMap(ln => { const hh = hosts.find(c => c.name === ln.who || c.remark === ln.who);
          const sp = hh || caller || { name: sg.from || "来电" }, voice = hh ? hh.voiceId : ln.me ? "" : caller ? caller.voiceId || callVoice : callVoice;   // 她自己打进来说的那几句不念，只出字
          return sentencesOf(ln.text).map(t => ({ text: t, voice: voice || "", sp, tel: !hh })); });
      }
      const hh = hostOf(sg.who);
      return sentencesOf(readText(show, sg)).map(t => ({ text: t, voice: (hh && hh.voiceId) || "", sp: hh }));
    };
    // 同一个声音连着的几句并成一口气（带音效括号的那句另起）
    const runsOf = (items, start) => { const runs = [];
      for (let k = start; k < items.length; k++) { const it = items[k], prev = runs[runs.length - 1];
        if (prev && prev.voice === it.voice && it.voice && !sfxOf(it.text).length) prev.ks.push(k); else runs.push({ voice: it.voice, ks: [k] }); }
      return runs; };
    const runText = (items, r) => r.ks.map(k => speakOf(items[k].text)).filter(Boolean).join(" ");
    const playAt = (i, from) => {
      if (i < 0 || i >= segs.length) { stopAll(); return; }
      const sg = segs[i]; setCur(i);
      // 往下接一段（她 2026-12-07「按了暂停还是会继续跳到下一段」）：排好的「过一会儿接下一段」到点时再看一眼——
      //   这期间按过暂停（autoRef 关了、runRef 变了）就不接。原来只在排的那一刻看，不念的段要等好几秒，暂停按在这几秒里照样跳
      const later = (j, ms) => { const g = runRef.current; setTimeout(() => { if (autoRef.current && runRef.current === g) playAt(j); }, ms); };
      const next = () => { if (autoRef.current) later(i + 1, 300); };
      // 放歌：先念报歌那句（开着的话），念完再放
      const playIt = () => { if (sg.song && props.playSong) { duck(false); props.playSong(sg.song); bgSong.current = sg.song.id;
        if (autoRef.current) { const w = { id: sg.song.id, i }; songWait.current = w;
          // 歌没放起来（没版权、链接失效、网卡）也别一直等：15 秒还没在走就接着往下念
          setTimeout(() => { const q = plRef.current || {}; if (songWait.current === w && autoRef.current && !(q.songId === w.id && q.t > 0.5)) { songWait.current = null; playAt(i + 1); } }, 15000); } } else next(); };
      const done = sg.kind === "song" ? playIt : next;
      setSent(0);
      const items = itemsOf(sg);
      if (canTts && readable(show, sg) && items.some(x => x.voice)) {
        // 一整段一起合成（她 2026-12-06「选句子的时候可以分句，但是合成是一整段，现在等一句就不连贯」）：
        //   同一个声音连着的那几句并成一口气念（主持一段就是一口气；来电是你一句我一句，换人才断开），
        //   句子只用来显示和点选：正面那一句按声音放到哪儿估出来（念过的字数／这口气的总字数）。
        //   带音效括号的那句另起一口气，先响再念。runRef 防的是：念到一半点了别的段，旧的那串还在往下接
        const run = ++runRef.current;
        const start = Math.max(0, Math.min(items.length - 1, Number(from) || 0));
        const runs = runsOf(items, start);
        const textOf = r => runText(items, r);
        const warmRun = (r, its) => { try { if (r && r.voice && typeof ttsWarm === "function") ttsWarm(runText(its || items, r), r.voice); } catch (e) {} };
        const sayRun = ri => {
          if (runRef.current !== run) return;
          if (ri >= runs.length) { done(); return; }
          const r = runs[ri], first = r.ks[0];
          setSent(first);
          // 卡住不出声（她 2026-12-06）：声音没回来、放歌时被掐、播完没报「结束」——go 只认第一次，另有看门的到点就接下一口气
          let went = false, dog = 0, tick = 0;
          const go = () => { if (went) return; went = true; clearTimeout(dog); clearInterval(tick); if (runRef.current === run) setTimeout(() => sayRun(ri + 1), 60); };
          const cues = sfxOf(items[first].text); let wait = 0;
          if (cues.length) { const sp = sfx(); if (sp) { sp.unlock(); cues.forEach((c, n) => setTimeout(() => sp.play(c), n * 500)); wait = 500 * cues.length + 300; } }
          const spoken = textOf(r);
          if (!spoken) { setTimeout(go, wait || 600); return; }
          // 念这一口气时，把下一口气（或者下一段的第一口气）先合成好
          if (ri + 1 < runs.length) warmRun(runs[ri + 1]);
          else if (autoRef.current) { const n2 = segs[i + 1]; if (n2 && readable(show, n2)) { const f2 = itemsOf(n2); const r2 = runsOf(f2, 0)[0]; if (r2) warmRun(r2, f2); } }
          // 看门的：声音是被暂停的（锁屏、耳机线控、系统播放条按的暂停），那就是她要停，整期停下，不当成卡住往下跳
          dog = setTimeout(() => { if (went || runRef.current !== run) return; const a = tp.audio && tp.audio();
            if (a && a.paused && !a.ended && a.currentTime > 0) { clearInterval(tick); setAuto(false); autoRef.current = false; runRef.current++; return; }
            tp.stop(); go(); }, 40000 + spoken.length * 450);
          // 正面跟着声音换句：按这口气里每句的字数，看声音放到第几个字
          const lens = r.ks.map(k => speakOf(items[k].text).length), total = lens.reduce((x, y) => x + y, 0) || 1;
          let heard = 0, lastT = 0, shown = 0;
          const follow = () => { const a = tp.audio && tp.audio(); if (!a || a.paused) return;
            const t = a.currentTime || 0, d = a.duration;
            if (t >= lastT) heard += t - lastT; else heard += t; lastT = t;
            const pos = isFinite(d) && d > 0 && total <= 800 ? (t / d) * total : heard * 4.6;
            let acc = 0, at = r.ks.length - 1; for (let n = 0; n < lens.length; n++) { acc += lens[n]; if (pos < acc) { at = n; break; } }
            // 只往前走、变了才换（她 2026-12-06「台词一直闪」）：声音刚开头时时长还没读出来，按字速估；读出来以后换成按进度算，
            //   两种估法对不上，字幕就在两句之间来回跳。现在估出来比现在这句靠前的一律不理
            if (at <= shown) return; shown = at; setSent(r.ks[at]); };
          const talk = () => { if (runRef.current !== run) return;
            if (r.voice) { tp.toggle("rd" + i + "_" + first, spoken, r.voice, undefined, go); if (r.ks.length > 1) tick = setInterval(follow, 250); }
            else { tp.stop(); setTimeout(go, Math.min(6000, 900 + spoken.length * 150)); } };
          if (wait) setTimeout(talk, wait); else talk();
        };
        sayRun(0);
      } else if (sg.kind === "song") { runRef.current++; tp.stop(); playIt(); }
      else { runRef.current++; tp.stop(); if (autoRef.current) later(i + 1, Math.min(8000, 1200 + String(sg.text || "").length * 40)); }
    };
    // 选了答案，主持回的那句也念出来（她 2026-12-07「学习台选了答案出来那句话不会读出来」）：用这一段主持的声音念；
    //   正在顺着往下播的话，先停下这口气，念完这句再接着播下一段
    const sayQuizBack = (x, k) => {
      const q = x && x.quiz; if (!q) return;
      const line = speakOf(String((k === q.ans ? q.right : q.wrong) || "")), hh = hostOf(x.who), voice = hh && hh.voiceId;
      if (!line || !canTts || !voice) return;
      const i = segs.indexOf(x), wasAuto = autoRef.current, run = ++runRef.current;
      const back = cur > i ? cur : i + 1;   // 已经播到后面去了就回到那一段接着播，还停在这道题就往下一段
      tp.toggle("rdq" + i + "_" + k, line, voice, undefined, () => { if (wasAuto && autoRef.current && runRef.current === run) playAt(back); });
    };
    // 暂停再播（她 2026-12-06「暂停了再重新播放又会从那一段刚开始放」）：大播放键接着停下的那一句（sent），不从段头来
    // 点节目单、上一段／下一段、进度条：都是「从这一段开始顺着往下播」（她 2026-12-05「读完了不会跳到下一段」）
    const playFrom = (i, k) => { try { const sp = sfx(); sp && sp.unlock(); } catch (e) {} setAuto(true); autoRef.current = true; playAt(i, k); };
    const pl = props.player || {};
    const plRef = useRef(pl); plRef.current = pl;
    useEffect(() => {
      const b = bgSong.current;
      if (b && pl.songId === b && pl.dur > 0 && pl.t >= pl.dur - 1.2 && !songWait.current) { bgSong.current = null; duck(false); if (props.pausePlay) props.pausePlay(); }
      else if (b && pl.songId && pl.songId !== b) bgSong.current = null;
    }, [pl.songId, pl.t, pl.dur]);
    useEffect(() => {
      const w = songWait.current; if (!w || !autoRef.current) return;
      // 歌放到 OVER_AT 秒（她 2026-12-05 选的「歌放一小会儿再接着念」）：歌声压低，主持接着往下说，歌照放；
      //   下一首歌开始时音量回来。歌比这还短的，照旧放完再接
      const over = pl.songId === w.id && pl.dur > OVER_AT + 20 && pl.t >= OVER_AT;
      const done = (pl.songId && pl.songId !== w.id) || (pl.songId === w.id && pl.dur > 0 && pl.t >= pl.dur - 1.2);
      if (over) { songWait.current = null; duck(true); playAt(w.i + 1); }
      else if (done) { songWait.current = null; if (pl.songId === w.id && props.pausePlay) props.pausePlay(); playAt(w.i + 1); }
    }, [pl.songId, pl.t, pl.dur]);
    // ── 她打进来的那一通 ──
    const userName = props.userName || "我";
    // 主持回她的那几句（她 2026-12-11「电台合成怎么还是一句一句的」→「改」）：同一个人连着说的并成一口气合成；
    //   念这一口的时候先把下一口合成好（跟主线播放同一个分寸，只提前一口）
    const sayLines = (ls, run) => {
      const groups = [];
      ls.forEach(ln => { const hh = hosts.find(c => c.name === ln.who) || hosts[0], v = canTts && hh && hh.voiceId ? hh.voiceId : "";
        const g = groups[groups.length - 1]; if (g && g.voice && g.voice === v) g.text += " " + ln.text; else groups.push({ voice: v, text: ln.text }); });
      let k = 0;
      const step = () => { if (runRef.current !== run || k >= groups.length) return; const g = groups[k++], nx = groups[k];
        if (nx && nx.voice && typeof ttsWarm === "function") { try { ttsWarm(nx.text, nx.voice); } catch (e) {} }
        if (g.voice) tp.toggle("rc" + run + "_" + k, g.text, g.voice, undefined, () => setTimeout(step, 60)); else step(); };
      step(); };
    const sendCall = async () => {
      const c = myCall; if (!c || c.busy || !S(c.draft) || !props.callIn) return;
      const lines = c.lines.concat([{ me: true, who: userName, text: S(c.draft).slice(0, 400) }]);
      setMyCall({ lines, draft: "", busy: true });
      try {
        const out = await props.callIn(show, (ins) => ins(show, ep, cur, lines, { userName, hostNames: hosts.map(x => x.name) }));
        const got = (Array.isArray(out && out.lines) ? out.lines : []).map(x => ({ who: S(x && x.who).slice(0, 20) || (hosts[0] || {}).name || "", text: S(x && x.text).slice(0, 600) })).filter(x => x.text);
        setMyCall(m => m ? { lines: m.lines.concat(got), draft: m.draft, busy: false } : m);
        sayLines(got, ++runRef.current);
      } catch (e) { setMyCall(m => m ? Object.assign({}, m, { busy: false }) : m); props.toast && props.toast("电话没接通：" + String((e && e.message) || e).slice(0, 50)); }
    };
    // 挂断：这一通存进这一期，接在她打进来时播到的那段后面
    const hangUp = () => {
      const c = myCall; setMyCall(null); runRef.current++; tp.stop();
      if (!c || !c.lines.some(l => !l.me)) return;
      const seg = { id: uid("sg_"), kind: "call", mine: true, from: userName, who: (hosts[0] || {}).name || "", lines: c.lines.map(l => ({ who: l.me ? userName : l.who, text: l.text, me: !!l.me })) };
      seg.text = seg.lines.map(l => l.who + "：" + l.text).join("\n");
      patchEp(ep.id, e => ({ segs: (e.segs || []).slice(0, cur + 1).concat([seg]).concat((e.segs || []).slice(cur + 1)) }));
      setCur(cur + 1);
    };
    const callPanel = () => h("div", { "data-wk": "radiomycall", className: "flex-1 flex flex-col", style: { margin: "14px 14px 0", padding: "14px 14px 12px", borderRadius: 22, background: "rgba(0,0,0,.18)", minHeight: 0 } },
      h("div", { className: "flex items-center", style: { gap: 8, fontFamily: F_BODY, fontSize: fs(12.5), color: "rgba(255,255,255,.75)" } }, IcPhone(15), (ep.private ? "只有你们俩的电话 · " : "你打进了直播 · ") + hosts.map(c => c.name).join("、") + " 在接"),
      h("div", { className: "flex-1 overflow-y-auto", style: { marginTop: 10 } },
        !myCall.lines.length ? h("div", { style: { padding: "30px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: "rgba(255,255,255,.6)", lineHeight: 1.8 } }, "电话接通了。说点什么吧。") : null,
        myCall.lines.map((l, k) => h("div", { key: k, style: { display: "flex", justifyContent: l.me ? "flex-end" : "flex-start", marginBottom: 8 } },
          h("div", { style: { maxWidth: "80%", padding: "8px 12px", borderRadius: 14, background: l.me ? "rgba(255,255,255,.88)" : "rgba(255,255,255,.12)", color: l.me ? "#2b2622" : "#fff", fontFamily: F_BODY, fontSize: fs(14), lineHeight: 1.65 } },
            l.me ? null : h("div", { style: { fontSize: fs(11), color: "rgba(255,255,255,.55)", marginBottom: 2 } }, l.who), l.me ? l.text : tx(l.text)))),
        myCall.busy ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.6)" } }, "……") : null),
      h("div", { className: "flex items-end", style: { gap: 8, marginTop: 8 } },
        h("textarea", { "data-wk": "radiomycallinput", rows: 1, value: myCall.draft, onChange: e => { const v = e.target.value.slice(0, 400); setMyCall(m => Object.assign({}, m, { draft: v })); if (typeof fitTextarea === "function") fitTextarea(e.target, 120); }, placeholder: "说一句",
          style: { flex: 1, minWidth: 0, padding: "9px 12px", borderRadius: 14, border: 0, background: "rgba(255,255,255,.14)", color: "#fff", fontFamily: F_BODY, fontSize: fs(14), resize: "none", outline: "none" } }),
        h("button", { "data-wk": "radiomycallsend", onClick: sendCall, disabled: myCall.busy || !S(myCall.draft), className: "active:opacity-70 disabled:opacity-40", style: { flexShrink: 0, minHeight: 38, padding: "0 14px", borderRadius: 999, background: "#fff", color: c2, fontFamily: F_BODY, fontSize: fs(13) } }, "说"),
        h("button", { "data-wk": "radiomycallend", onClick: hangUp, className: "active:opacity-70", style: { flexShrink: 0, minHeight: 38, padding: "0 14px", borderRadius: 999, background: "#c8553d", color: "#fff", fontFamily: F_BODY, fontSize: fs(13) } }, "挂断")));
    // 画过这一期（或节目照）就把图铺成整页背景，压一层暗色让字看得清（她 2026-12-05「生成图片之后去掉头像，图片显示成背景」）
    const bgPic = ep.img || show.img, bgOn = !!bgPic && show.face !== "avatar";
    const shell = kids => h("div", { "data-wk": "radioeppage", "data-bg": bgOn ? "img" : "tone", className: "h-full flex flex-col", style: { position: "relative", background: "linear-gradient(180deg," + c2 + " 0%," + mix(c2) + " 100%)", color: "#fff", overflow: "hidden" } },
      bgOn ? h("div", { "aria-hidden": "true", style: { position: "absolute", inset: 0, zIndex: 0 } }, h(ShowImg, { k: bgPic }), h("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,.35) 40%,rgba(0,0,0,.78) 100%)" } })) : null,
      h("div", { className: "flex-1 flex flex-col", style: { position: "relative", zIndex: 1, minHeight: 0 } }, h(Head, { zh: "", onBack, bg: "transparent", ink: "#fff" }), kids));
    if (ep.status === "rec") return shell(h("div", { style: { padding: "90px 20px", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: "rgba(255,255,255,.7)" } }, "正在录这一期…"));
    if (ep.status === "fail") return shell(h("div", { style: { padding: "80px 20px", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: "rgba(255,255,255,.7)", lineHeight: 2 } }, "这一期没录成。", h("br"), ep.err || ""));
    const sg = segs[cur] || {};
    // 听力题（她 2026-12-07）：点一个选项，主持接一句；对错写回「一起学」那门课的复习卡、答错进错题本
    const quizBox = x => { const q = x && x.quiz; if (!q) return null;
      const got = (ep.answers || {})[x.id], done = got != null, ok = done && Number(got) === q.ans;
      return h("div", { "data-wk": "radioquiz", "data-done": done ? (ok ? "right" : "wrong") : "", onClick: e => e.stopPropagation(), style: { width: "100%", marginTop: 16, textAlign: "left" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(13), color: "rgba(255,255,255,.75)", marginBottom: 8 } }, tx(q.q)),
        q.opts.map((o, k) => h("button", { key: k, "data-wk": "radioquizopt", "data-on": done && (k === q.ans || k === Number(got)) ? (k === q.ans ? "right" : "wrong") : "0", disabled: done, onClick: () => { answerQuiz(ep, x, k); sayQuizBack(x, k); },
          className: "w-full active:opacity-70", style: { display: "block", textAlign: "left", minHeight: 40, marginTop: 6, padding: "8px 12px", borderRadius: 10, fontFamily: F_BODY, fontSize: fs(13.5), color: "#fff",
            background: done && k === q.ans ? "rgba(120,190,140,.45)" : done && k === Number(got) ? "rgba(200,85,61,.5)" : "rgba(255,255,255,.12)" } }, String.fromCharCode(65 + k) + ". ", tx(o))),
        done && (ok ? q.right : q.wrong) ? h("div", { style: { marginTop: 10, fontFamily: F_BODY, fontSize: fs(13.5), lineHeight: 1.7, color: "#fff" } }, x.who ? x.who + "：" : "", tx(ok ? q.right : q.wrong)) : null,
        ep.curId ? h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: fs(11), color: "rgba(255,255,255,.55)" } }, done ? "记进「一起学」那门课了" : "答完会记进「一起学」那门课") : null);
    };
    const host = sg.kind !== "song" ? hostOf(sg.who) : null;
    const playing = auto || !!(tp.play && String(tp.play.k).indexOf("rd" + cur + "_") === 0);
    const parts = sg.kind === "letter" ? String(sg.text || "").split(/\n?——\n?/) : [sg.text || ""];
    // 正面：画过节目照、选了用它就显示它；不然是这一段说话那位的头像（放歌时是歌的封面）
    const pic = bgPic, useImg = bgOn;   // 这一期画过就用这一期的，没画过用节目照
    // 正面（她 2026-12-05「正面是头像，然后说一句台词就只显示当前那一句」）：头像（或节目照／歌的封面）＋正在念的那一句
    const its = itemsOf(sg), cit = its[Math.min(sent, Math.max(0, its.length - 1))] || {}, line = cit.text || "";
    const who = sg.kind === "call" ? cit.sp : host;   // 来电时正面换成正在说话的那一位
    const label = sg.kind === "song" ? (sg.dedic ? "点歌 · " + sg.dedic.from + (sg.dedic.to ? " 点给 " + sg.dedic.to : "") : "正在放") : sg.kind === "letter" ? (sg.sub ? "投稿 · " : "来信 · ") + (sg.from || "匿名") : sg.kind === "call" ? "来电 · " + (sg.from || "陌生人") + (cit && cit.sp && cit.tel ? "" : cit && cit.sp ? " · " + cit.sp.name + " 接" : "") : (sg.who || "主持");
    // 正面：没框，台词直接在屏幕上（她 2026-12-05「去掉外面的框」）。铺了背景图就不再放头像；没图时是说话那位的头像（放歌时是歌的封面）
    const face = h("div", { className: "w-full flex flex-col items-center", style: { padding: "0 8px" } },
      useImg || sg.quiz ? null : h("div", { style: { position: "relative", width: 150, height: 150, borderRadius: 999, overflow: "hidden", flexShrink: 0, boxShadow: "0 14px 30px -14px rgba(0,0,0,.55)", background: "rgba(255,255,255,.12)", marginBottom: 22 } },
        sg.kind === "song" && sg.song && sg.song.cover ? h("img", { src: sg.song.cover, alt: "", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } })
          : who && who.id ? h(Avatar, { character: who, size: 150, radius: 999 }) : who && who.name ? h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: 60, color: "rgba(255,255,255,.85)" } }, String(who.name).slice(0, 1)) : h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "rgba(255,255,255,.7)" } }, IcNote(46))),
      h("div", { "data-wk": "radioline", style: { fontFamily: F_BODY, fontSize: fs(useImg ? 20 : (line.length > 24 ? 17 : 19)), lineHeight: 1.7, textAlign: "center", color: "#fff", overflowWrap: "anywhere", textShadow: useImg ? "0 1px 8px rgba(0,0,0,.6)" : "none" } },
        sg.kind === "song" ? (sg.song ? sg.song.title + (sg.song.artist ? " · " + sg.song.artist : "") : sg.want ? sg.want.title + "（没搜到）" : "") : tx(line)));
    // 点哪一句从哪一句念（她 2026-12-06「能不能点击某一句就从那句开始读」）：念的那几段拆成一句一句，正在念的那句亮着；
    //   不念的段（读稿设置里关了的）照原文摆
    const tapLines = (i, x, size) => { const its = readable(show, x) ? itemsOf(x) : [];
      if (!its.length) return null;
      return h("div", { "data-wk": "radiosents", style: { fontFamily: F_BODY, fontSize: fs(size), lineHeight: 1.85, overflowWrap: "anywhere" } }, its.map((it, k) => {
        const on = cur === i && sent === k, lead = x.kind === "call" && (k === 0 || its[k - 1].sp !== it.sp);
        return h(React.Fragment, { key: k }, lead ? h("div", { style: { fontSize: fs(11.5), color: "rgba(255,255,255,.6)", marginTop: k ? 10 : 0 } }, (it.sp && it.sp.name) || "") : null,
          h("span", { "data-wk": "radiosent", "data-on": on ? "1" : "0", role: "button", onClick: e => { e.stopPropagation(); playFrom(i, k); },
            style: { cursor: "pointer", borderRadius: 4, padding: "1px 0", background: on ? "rgba(255,255,255,.18)" : "transparent", color: on ? "#fff" : "inherit" } }, tx(it.text)), " ");
      })); };
    // 反面（看台词）：这一段全部的话，也没有框
    const back = h("div", { "data-wk": "radioscript", className: "w-full", style: { textAlign: "left", textShadow: useImg ? "0 1px 6px rgba(0,0,0,.6)" : "none" } },
      h("div", { className: "flex items-center", style: { gap: 7, fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.7)", marginBottom: 10 } }, host ? h(Avatar, { character: host, size: 20, radius: 999 }) : null, label),
      sg.kind === "song" ? h("div", null, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(20), lineHeight: 1.4 } }, sg.song ? sg.song.title : sg.want ? sg.want.title + "（没搜到）" : ""),
          sg.text ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(16), lineHeight: 1.85, marginTop: 14 } }, tx(sg.text)) : null)
        : tapLines(cur, sg, 17) || (sg.kind === "call" ? h("div", null, (sg.lines || []).map((ln, k) => h("div", { key: k, style: { marginBottom: 12 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "rgba(255,255,255,.6)" } }, ln.who),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(16.5), lineHeight: 1.75 } }, tx(ln.text)))))
        : h("div", null,
          sg.kind === "letter" ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(14.5), lineHeight: 1.8, color: "rgba(255,255,255,.75)", fontStyle: "italic", paddingLeft: 10, borderLeft: "2px solid rgba(255,255,255,.3)", marginBottom: 12 } }, tx(parts[0])) : null,
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(17.5), lineHeight: 1.85, whiteSpace: "pre-wrap" } }, tx(sg.kind === "letter" ? parts.slice(1).join("\n") : sg.text)))));
    const ctl = (lb, onClick, wkp, big) => h("button", Object.assign({ onClick, className: "active:opacity-60", style: { width: big ? 68 : 52, height: big ? 68 : 52, borderRadius: 999, background: big ? "#fff" : "transparent", color: big ? c2 : "#fff", fontSize: big ? fs(24) : fs(22), display: "flex", alignItems: "center", justifyContent: "center" } }, wkp), lb);
    return shell(h(React.Fragment, null,
      h("div", { className: "flex items-center", style: { gap: 12, padding: "0 22px" } },
        h("div", { style: { width: 46, flexShrink: 0 } }, h(Tile, { show, charOf, size: 46 })),
        h("div", { className: "flex-1 min-w-0" },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15.5), fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, tx(ep.title || show.name)),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "rgba(255,255,255,.65)", marginTop: 2 } }, (show.name || "") + " · " + hosts.map(c => c.name).join("、") + " · " + typeOf(show).zh)),
        props.onShare ? h("button", { "data-wk": "radioshare", onClick: () => setSharing(v => !v), "aria-label": "发到聊天里", className: "active:opacity-60", style: { flexShrink: 0, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", color: sharing ? "#fff" : "rgba(255,255,255,.75)" } }, IcShare(19)) : null,
        h("button", { "data-wk": "radiofavep", "data-on": favEp(ep.id) ? "1" : "0", onClick: () => flipFav("eps", ep.id), "aria-label": "收藏这一期", className: "active:opacity-60", style: { flexShrink: 0, width: 32, height: 32, display: "flex", alignItems: "center", justifyContent: "center", color: favEp(ep.id) ? "#f2c76b" : "rgba(255,255,255,.75)" } }, IcStar(20, favEp(ep.id))),
),
      h("div", { className: "flex items-center", style: { gap: 14, padding: "2px 22px 0 80px" } },
        h("button", { "data-wk": "radiodrawep", onClick: () => { if (drawingEp) return; setDrawingEp(true); drawEp(ep, show, hosts, props.wearsOf).catch(e => props.toast && props.toast(String((e && e.message) || e).slice(0, 60))).finally(() => setDrawingEp(false)); }, className: "active:opacity-60",
          style: { flexShrink: 0, minHeight: 30, padding: "0 4px", fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.8)", textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: "rgba(255,255,255,.35)" } }, drawingEp ? "在画…" : ep.img ? "重画这期" : "画这一期"),
        bgPic ? h(SaveImgBtn, { k: bgPic, name: (show.name || "电台") + "·" + (ep.img ? ep.title || "这一期" : "节目照"), color: "rgba(255,255,255,.8)", wk: "radiosaveep" }) : null,
        pic ? h("button", { "data-wk": "radioface", onClick: () => patch(d => ({ shows: d.shows.map(x => x.id === show.id ? Object.assign({}, x, { face: useImg ? "avatar" : "img" }) : x) })), className: "active:opacity-60",
          style: { flexShrink: 0, minHeight: 30, padding: "0 4px", fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.8)", textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: "rgba(255,255,255,.35)" } }, useImg ? "换头像" : "换成图") : null),
      // 发给谁（她 2026-12-05「发到聊天里」）：点一个人，这一期变成一张卡片进 TA 的私聊；TA 什么时候回由你在聊天里点
      sharing ? h("div", { "data-wk": "radiosharepick", style: { margin: "12px 14px 0", padding: "12px 12px 10px", borderRadius: 18, background: "rgba(0,0,0,.2)" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: "rgba(255,255,255,.7)", marginBottom: 8 } }, "发给谁听"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 12, paddingBottom: 2 } }, (props.characters || []).filter(c => c && !c.npc).map(c => h("button", { key: c.id, "data-wk": "radiosharewho", onClick: () => { setSharing(false); props.onShare(c, shareOf(ep, show, hosts)); }, className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 52 } },
          h(Avatar, { character: c, size: 40, radius: 999 }), h("span", { style: { marginTop: 4, maxWidth: 52, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(10.5), color: "rgba(255,255,255,.8)" } }, c.name))))) : null,
      myCall ? callPanel() : list ? h("div", { "data-wk": "radiolist", className: "flex-1 overflow-y-auto", style: { margin: "16px 14px 0", padding: "4px 8px", borderRadius: 18, background: "rgba(0,0,0,.18)" } },
        segs.map((x, i) => h("div", { key: x.id || i, className: "flex items-center", style: { borderBottom: "1px solid rgba(255,255,255,.08)" } }, h("button", { "data-wk": "radioseg", "data-kind": x.kind, "data-on": cur === i ? "1" : "0", onClick: () => { playFrom(i); setList(false); setFlip(false); }, className: "flex-1 min-w-0 flex active:opacity-70", style: { gap: 10, padding: "11px 6px", textAlign: "left" } },
          h("span", { style: { flexShrink: 0, width: 20, textAlign: "center", fontSize: fs(12), color: cur === i ? "#fff" : "rgba(255,255,255,.45)" } }, kindIcon(x.kind, 16)),
          h("span", { className: "flex-1 min-w-0" },
            h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(11), color: "rgba(255,255,255,.5)" } }, x.kind === "song" ? (x.dedic ? "点歌 · " + x.dedic.from + (x.dedic.to ? " 点给 " + x.dedic.to : "") : "歌") : x.kind === "call" ? "来电 · " + (x.from || "陌生人") : x.kind === "letter" ? (x.sub ? "投稿 · " : "来信 · ") + (x.from || "匿名") : (x.who || "") + (readable(show, x) ? "" : " · 不念")),
            h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: fs(13.5), color: cur === i ? "#fff" : "rgba(255,255,255,.8)", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
              x.kind === "song" ? (x.song ? x.song.title + (x.song.artist ? " · " + x.song.artist : "") : (x.want ? x.want.title + "（没搜到）" : "")) : tx(String(x.text || "").replace(/\n?——\n?/, " "))))),
          h("button", { "data-wk": "radiofavseg", "data-on": favSeg(ep.id, x.id) ? "1" : "0", onClick: () => flipFav("segs", ep.id + "|" + x.id), "aria-label": "收藏这一段", className: "active:opacity-60", style: { flexShrink: 0, width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", color: favSeg(ep.id, x.id) ? "#f2c76b" : "rgba(255,255,255,.35)" } }, IcStar(16, favSeg(ep.id, x.id))))))
      : full ? h("div", { ref: fullRef, "data-wk": "radiofull", className: "flex-1 overflow-y-auto", style: { minHeight: 0, padding: "14px 26px 8px", textShadow: useImg ? "0 1px 6px rgba(0,0,0,.6)" : "none" } },
        segs.map((x, i) => h(React.Fragment, { key: x.id || i }, h("button", { "data-wk": "radiofullseg", "data-cur": cur === i ? "1" : "0", onClick: () => playFrom(i), className: "w-full active:opacity-70",
          style: { display: "block", textAlign: "left", padding: "10px 0 10px 12px", borderLeft: "2px solid " + (cur === i ? "#fff" : "transparent"), opacity: cur === i ? 1 : .55, transition: "opacity .3s" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "rgba(255,255,255,.65)", marginBottom: 3 } },
            x.kind === "song" ? "歌" : x.kind === "call" ? "来电 · " + (x.from || "陌生人") : x.kind === "letter" ? "来信 · " + (x.from || "匿名") : (x.who || "主持")),
          x.kind === "song" ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(15.5), lineHeight: 1.75 } }, (x.song ? x.song.title + (x.song.artist ? " · " + x.song.artist : "") : x.want ? x.want.title + "（没搜到）" : "") + "")
            : tapLines(i, x, 15.5) || (x.kind === "call" ? (x.lines || []).map((ln, k) => h("div", { key: k, style: { fontFamily: F_BODY, fontSize: fs(15.5), lineHeight: 1.75, marginBottom: 4 } }, h("span", { style: { color: "rgba(255,255,255,.6)", marginRight: 6 } }, ln.who), tx(ln.text)))
            : h("div", { style: { fontFamily: F_BODY, fontSize: fs(15.5), lineHeight: 1.8, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } }, tx(String(x.text || "").replace(/\n?——\n?/, "\n")))),
          x.kind === "song" && x.text ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(15.5), lineHeight: 1.8, marginTop: 4 } }, tx(x.text)) : null), x.quiz ? h("div", { style: { paddingLeft: 12, marginBottom: 8 } }, quizBox(x)) : null)),
        h("div", { style: { paddingLeft: 12, paddingBottom: 12 } }, h(AfterShow, { ep, show, charOf, dark: true })))
      // 台词和题放进同一块里一起滚（她 2026-12-07「台词还是看不见，被题目挡住了」）：原来题在外面单独一块、不跟台词一起滚，
      //   题一长，台词那块只剩一条缝。现在台词在上、题在下，同一块里往下滑；放得下时整块上下居中（auto 外边距，不用 center，放不下也不会切掉上半截）。
      //   翻到背面就是整期全文，每段的题已经挂在那一段底下
      : h("div", { "data-wk": "radiostage", className: "flex-1 flex flex-col", style: { minHeight: 0, overflowY: "auto" } },
        h("div", { style: { margin: flip ? "0" : "auto 0", width: "100%" } },
          h("button", { "data-wk": "radioflip", "data-side": flip ? "back" : "front", onClick: () => setFlip(v => !v), className: "w-full flex flex-col", style: { padding: "20px 30px 8px", background: "transparent", textAlign: "left", border: "none", color: "inherit" } },
            flip ? back : face),
          !flip && sg.quiz ? h("div", { "data-wk": "radioquizwrap", style: { padding: "0 30px 6px" } }, quizBox(sg)) : null)),
      h("div", { style: { padding: "6px 22px 0", textAlign: "center" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(17), fontWeight: 600 } }, label),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: "rgba(255,255,255,.6)", marginTop: 4 } }, "第 " + (cur + 1) + " / " + segs.length + " 段" + (canTts ? "" : " · 没配语音，只出字"))),
      // 进度：一段一格
      h("div", { className: "flex", style: { gap: 3, padding: "14px 22px 0" } }, segs.map((x, i) => h("span", { key: i, onClick: () => playFrom(i), style: { flex: 1, height: 3, borderRadius: 2, background: i < cur ? "rgba(255,255,255,.75)" : i === cur ? "#fff" : "rgba(255,255,255,.2)" } }))),
      h("div", { className: "flex items-center justify-center", style: { gap: 26, padding: "16px 0 6px" } },
        ctl(IcPrev(24), () => playFrom(Math.max(0, cur - 1)), { "data-wk": "radioprev", "aria-label": "上一段" }),
        ctl(playing ? IcPause(28) : IcPlay(28), () => { if (playing) stopAll(); else playFrom(cur, sent); }, { "data-wk": "radioplayall", "aria-label": playing ? "停" : "播" }, true),
        ctl(IcNext(24), () => playFrom(Math.min(segs.length - 1, cur + 1)), { "data-wk": "radionext", "aria-label": "下一段" })),
      h("div", { className: "flex items-center justify-center", style: { gap: 40, padding: "6px 0 calc(18px + env(safe-area-inset-bottom, 0px))" } },
        myCall ? null : h("button", { "data-wk": "radiocallin", onClick: () => { stopAll(); setList(false); setMyCall({ lines: [], draft: "", busy: false }); }, className: "active:opacity-60", style: { display: "flex", alignItems: "center", gap: 5, fontFamily: F_BODY, fontSize: fs(12.5), color: "#fff" } }, IcPhone(15), "打进去"),
        h("button", { "data-wk": "radiolistbtn", onClick: () => { setFull(false); setList(v => !v); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(12.5), color: list ? "#fff" : "rgba(255,255,255,.65)" } }, list ? "收起节目单" : "节目单"),
        h("button", { "data-wk": "radiofullbtn", onClick: () => { setList(false); setFull(v => !v); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(12.5), color: full ? "#fff" : "rgba(255,255,255,.65)" } }, full ? "收起全稿" : "全稿"),
        full ? null : h("button", { "data-wk": "radioflipbtn", onClick: () => { setList(false); setFlip(v => !v); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: fs(12.5), color: "rgba(255,255,255,.65)" } }, flip ? "看正面" : "看台词"))));
  }
  // 控制键一律画 SVG（她 2026-12-05「不准用 emoji」：⏮ ▶ ⏭ ✉ 在苹果上会变成彩色表情方块）
  const svg = (d, n, extra) => h("svg", { viewBox: "0 0 24 24", width: n || 22, height: n || 22, fill: "currentColor", "aria-hidden": "true", style: { display: "block" } }, d.map((x, k) => h("path", Object.assign({ key: k, d: x }, extra))));
  const IcPlay = n => svg(["M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"], n);
  const IcPause = n => svg(["M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"], n);
  const IcPrev = n => svg(["M6 5h2v14H6zM19 6.2v11.6a.9.9 0 0 1-1.4.75L9.8 12.75a.9.9 0 0 1 0-1.5l7.8-5.8A.9.9 0 0 1 19 6.2z"], n);
  const IcNext = n => svg(["M16 5h2v14h-2zM5 6.2v11.6a.9.9 0 0 0 1.4.75l7.8-5.8a.9.9 0 0 0 0-1.5L6.4 5.45A.9.9 0 0 0 5 6.2z"], n);
  const IcNote = n => svg(["M9 17.5a2.5 2.5 0 1 1-2-2.45V5.8l10-2v10.7a2.5 2.5 0 1 1-2-2.45V7.1l-6 1.2z"], n);
  const IcMail = n => svg(["M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zm.8 1.6 7.2 5 7.2-5"], n, { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinejoin: "round" });
  const IcTalk = n => svg(["M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zm-6 8a6 6 0 0 0 12 0M12 17v4"], n, { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" });
  const OVER_AT = 35;   // 歌放多少秒以后主持接着说
  const IcStar = (n, on) => svg(["M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.6l-5.1 2.6 1-5.6-4.1-4 5.7-.8z"], n, on ? {} : { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinejoin: "round" });
  const IcShare = n => svg(["M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"], n, { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" });
  const IcPhone = n => svg(["M6.6 3.8 9 3.3l1.7 4-1.9 1.3a10.5 10.5 0 0 0 6.6 6.6l1.3-1.9 4 1.7-.5 2.4a2 2 0 0 1-2.2 1.6A16 16 0 0 1 5 5.9a2 2 0 0 1 1.6-2.1z"], n);
  const kindIcon = (k, n) => k === "song" ? IcNote(n) : k === "letter" ? IcMail(n) : k === "call" ? IcPhone(n) : IcTalk(n);
  // 发到聊天里的那张卡：节目、这一期、谁主持、放了哪几首、开头几句（给 TA 看的那段话也从这儿拼）
  const shareOf = (ep, show, hosts) => ({ showId: show.id, showName: show.name || "", epId: ep.id, title: ep.title || "", freq: freqOf(show, 0), tone: toneOf(show), img: ep.img || show.img || "", type: typeOf(show).zh,
    hosts: hosts.map(c => c.name), songs: (ep.segs || []).filter(x => x.kind === "song" && (x.song || x.want)).map(x => (x.song || x.want).title).slice(0, 6),
    lines: (ep.segs || []).filter(x => x.kind !== "song").slice(0, 4).map(x => (x.kind === "call" ? "来电 " + (x.from || "") : x.kind === "letter" ? "来信 " + (x.from || "") : x.who || "") + "：" + S(x.text).replace(/\n?——\n?/, " ").slice(0, 120)) });
  // 一段拆成一句一句（正面只显示正在念的那一句）
  // 长句再在逗号处切开（她 2026-12-05 截图：正面那一句太长被截掉）：一块不超过 CHUNK 个字，念和显示都按块走，正面一次放得下
  const CHUNK = 30;
  const chunkOf = x => { if (x.length <= CHUNK) return [x]; const parts = x.split(/(?<=[，,、；;：:])/), out = []; let cur = "";
    parts.forEach(p => { if (cur && (cur + p).length > CHUNK) { out.push(cur); cur = p; } else cur += p; }); if (cur) out.push(cur);
    return out.flatMap(y => y.length <= CHUNK * 1.6 ? [y] : y.match(new RegExp(".{1," + CHUNK + "}", "g"))); };
  // 「原文 | 中文」那种双语行（听力台、外语主持）整行不拆：拆了原文和中文会分家
  const sentencesOf = t => String(t || "").replace(/\n?——\n?/g, "\n").split(/\n+/).map(x => x.trim()).filter(Boolean)
    .flatMap(line => / \| /.test(line) ? [line] : line.split(/(?<=[。！？!?…~～])\s*/).map(x => x.trim()).filter(Boolean).flatMap(chunkOf));
  // ── 音效（她 2026-12-05「自己写点音效让模型挑，（）里认出来就播一下」）──
  //   全是现场合成的（公共的 SceneSound／playSynthNotes），不带音频文件。模型在台词里写「（下雨）」这样的括号，念到那一句先响一下
  const SFX = {
    knock: { zh: "敲门", notes: [[170, 0, .07], [170, .2, .07], [170, .4, .07]], wave: "triangle", noise: { duration: .06, frequency: 500, gain: .3 }, volume: .5 },
    bell: { zh: "门铃", notes: [[988, 0, .35], [784, .32, .5]], volume: .12 },
    ring: { zh: "电话铃", notes: [[1400, 0, .06], [1800, .07, .06], [1400, .14, .06], [1800, .21, .06], [1400, .28, .06], [1800, .35, .06], [1400, .7, .06], [1800, .77, .06], [1400, .84, .06], [1800, .91, .06]], volume: .08 },
    hangup: { zh: "挂断", notes: [[480, 0, .22], [480, .4, .22], [480, .8, .22]], wave: "square", volume: .04 },
    rain: { zh: "下雨", notes: [], noise: { duration: 2.6, type: "highpass", frequency: 2600, gain: .35 }, volume: .35 },
    wind: { zh: "刮风", notes: [], noise: { duration: 2.4, type: "lowpass", frequency: 420, gain: .7 }, volume: .45 },
    thunder: { zh: "打雷", notes: [[55, 0, 1.2, 40]], wave: "triangle", noise: { duration: 2.2, type: "lowpass", frequency: 160, gain: 1 }, volume: .6 },
    steps: { zh: "脚步", notes: [[110, 0, .06], [110, .32, .06], [110, .64, .06], [110, .96, .06]], wave: "triangle", noise: { duration: .05, frequency: 300, gain: .2 }, volume: .45 },
    clock: { zh: "钟声", notes: [[523, 0, 1.4], [784, 0, 1.1]], volume: .1 },
    chime: { zh: "风铃", notes: [[1568, 0, .3], [2093, .08, .32], [2637, .16, .36], [2093, .3, .3]], volume: .07 },
    clap: { zh: "掌声", notes: [], noise: { duration: 1.6, type: "bandpass", frequency: 2400, gain: .6 }, volume: .35 },
    drop: { zh: "水滴", sweep: [1500, 600, .12], volume: .12 },
    clink: { zh: "碰杯", notes: [[2600, 0, .35], [3150, .02, .3]], volume: .06 },
    lighter: { zh: "打火机", notes: [[2200, 0, .02]], noise: { duration: .25, type: "highpass", frequency: 3000, gain: .4 }, volume: .3 },
    jingle: { zh: "开场", notes: [[523, 0, .14], [659, .14, .14], [784, .28, .14], [1046, .42, .3]], volume: .08 }
  };
  // 括号里写的词（含近义的几个说法）→ 哪个音效
  const SFX_WORDS = { knock: ["敲门"], bell: ["门铃"], ring: ["电话铃", "电话响", "铃声"], hangup: ["挂断", "忙音", "嘟嘟"], rain: ["下雨", "雨声"], wind: ["刮风", "风声"], thunder: ["打雷", "雷声"],
    steps: ["脚步"], clock: ["钟声", "钟响"], chime: ["风铃"], clap: ["掌声", "鼓掌"], drop: ["水滴", "滴答"], clink: ["碰杯", "杯子"], lighter: ["打火机", "点烟"], jingle: ["开场音", "开场"] };
  const CUE_RE = /[（(]([^（）()]{1,12})[）)]/g;
  const sfxOf = t => { const mine = mySfx(); const out = []; String(t || "").replace(CUE_RE, (m, w) => { const u = mine.find(x => x.zh && w.indexOf(x.zh) >= 0); const k = u ? u.id : Object.keys(SFX_WORDS).find(id => SFX_WORDS[id].some(x => w.indexOf(x) >= 0)); if (k) out.push(k); return m; }); return out; };
  // ── 自己写的音效（她 2026-12-05「自己写可以让ai选然后可以保存可以删」）──
  //   三种写法：一串简谱音符（1–7，后面加 ' 高八度、加 , 低八度、0 是停一拍）；一阵沙沙声（高／中／低）；一道滑音（往上／往下）。
  //   存在 x_radioSfx，跟自带的一起列进提示词，主持就能挑；括号里写的就是她起的名字
  const SFX_KEY = "x_radioSfx";
  const mySfx = () => { const a = lj(SFX_KEY, []); return Array.isArray(a) ? a.filter(x => x && x.id && x.zh) : []; };
  const saveMySfx = a => { try { saveJSON(SFX_KEY, a); } catch (e) {} ping(); };
  const WAVES = [{ k: "sine", zh: "清亮" }, { k: "triangle", zh: "闷一点" }, { k: "square", zh: "像老电子" }];
  const NOISES = [{ k: "high", zh: "细（雨、沙沙）", f: ["highpass", 2800] }, { k: "mid", zh: "中（翻纸、人声嘈杂）", f: ["bandpass", 1000] }, { k: "low", zh: "粗（风、远处轰隆）", f: ["lowpass", 260] }];
  const noteHz = tok => { const m = /^([0-7])(['’]*)([,，]*)$/.exec(tok); if (!m || m[1] === "0") return 0; const semi = [0, 0, 2, 4, 5, 7, 9, 11][+m[1]] + 12 * m[2].length - 12 * m[3].length; return 523.25 * Math.pow(2, semi / 12); };
  const specOf = u => {
    const len = Math.max(.15, Math.min(4, +u.len || .8)), vol = Math.max(.02, Math.min(1, +u.vol || .5));
    if (u.kind === "noise") { const n = NOISES.find(x => x.k === u.tone) || NOISES[0]; return { notes: [], noise: { duration: len, type: n.f[0], frequency: n.f[1], gain: .6 }, volume: .6 * vol }; }
    if (u.kind === "sweep") return { sweep: u.dir === "down" ? [1500, 260, len] : [260, 1500, len], wave: u.wave || "sine", volume: .2 * vol };
    const toks = String(u.notes || "").trim().split(/\s+/).filter(Boolean).slice(0, 32), step = len / Math.max(1, toks.length);
    return { notes: toks.map((t, i) => [noteHz(t), i * step, step * .95]).filter(n => n[0] > 0), wave: u.wave || "sine", volume: .16 * vol };
  };
  const allSfx = () => { const o = Object.assign({}, SFX); mySfx().forEach(u => { o[u.id] = Object.assign({ zh: u.zh }, specOf(u)); }); return o; };
  const SFX_LIST = () => Object.keys(SFX).map(k => "（" + SFX[k].zh + "）").concat(mySfx().map(u => "（" + u.zh + "）")).join("");
  // 念的时候只念原文那一半（竖线后面的中文是给她看的）；音效括号不念
  const speakOf = t => String(t || "").split(" | ")[0].replace(CUE_RE, "").trim();
  // 底色往下压暗一点（正在播那一页的渐变尾巴）
  const mix = hex => { const n = parseInt(String(hex).slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const k = .78; return "rgb(" + Math.round(r * k) + "," + Math.round(g * k) + "," + Math.round(b * k) + ")"; };
  // 听力台（群里 2026-12-27「电台说有题实际没出」）：题和词表只写在说明里、格式样例里没有这两格，
  //   模型常常嘴上说了「来一道题」，结构里却不带 quiz——屏幕上就没有能点的选项。听力台单独给一份带这两格的样例
  const LISTEN_SCHEMA = SCHEMA.replace(/\]\}\]\}$/, "]},{\"kind\":\"talk\",\"who\":\"主持名\",\"text\":\"抛题的这一段\",\"quiz\":{\"q\":\"题目\",\"opts\":[\"选项\",\"选项\",\"选项\"],\"ans\":0,\"right\":\"选对了接的一句\",\"wrong\":\"选错了接的一句\",\"key\":\"\"}}],\"vocab\":[{\"w\":\"词或要点\",\"zh\":\"中文解释\"}]}");
  window.RadioKit = { rollShot, faceLine, SHOTS, voteWinner, regulars, FLOW, defaultName, HOW, slotOf, planOf, delEp, SFX, sfxOf, specOf, noteHz, allSfx, mySfx, speakOf, allSongs, favOf, flipFav, callInstruction, CALL_SCHEMA, drawEp, drawShow, toneOf, KEY, TYPES, load, save, patch, instruction, record, readable, readText, SCHEMA, LISTEN_SCHEMA };
  window.RadioApp = RadioApp;
})();
