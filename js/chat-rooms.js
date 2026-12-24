(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ChatRooms = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const STORAGE_KEY = "x_chatRooms_v1";
  const SUMMARY_KEY = "x_chatRoomSummaries_v1";
  const MAIN_ID = "main";
  // 这几栏的字是给她看的，不是给工程师看的：说的是「TA进这扇门带着什么」，
  // 不是「cognition 权限位」。key 一个都没动。
  const GROUPS = {
    cognition: [
      ["formalMemory", "你们一起经历过的事", "TA记得你们的正式记忆和共同经历"],
      ["innerLife", "你们处到哪一步了", "TA带着现在的关系、心情和TA这个人长出来的样子"],
      ["mainDelta", "主聊天后来发生的", "回到这间房时，先补看主聊天这段时间的事"],
      ["schedule", "今天几号、TA此刻在干嘛", "TA知道现实时间、TA那边的时间和今天的行程"],
      ["otherScenes", "群里和见面时发生的", "TA记得共同群聊和线下相处留下的事"],
      // 世界书（她 2026-09-28）：原来它在「永远给」那一档，理由写着「世界书是【世界的设定】，
      // 不是你俩的过去」。可真实情况是大家把两人的往事、惯用称呼都写进了常开词条——
      // 于是一间全关的房里 TA 照样「知道我们聊过的事」（用户 2026-09-28 报的就是这个）。
      // ⚠️缺省＝开：没有这个键的老房子行为一个字不变，不许静默把谁的世界观关掉。
      ["worldbook", "世界书里写的事", "TA带着世界书里常开的那些设定；关掉＝这间房只剩人设"]
    ],
    actions: [
      ["study", "TA可以拉你一起学", "允许TA在这间房自然提议一起学"],
      ["games", "TA可以拉你玩点什么", "允许TA在这间房自然提议玩小游戏"],
      // 一起写（她 2026-09-11：「一起学一起玩一起写能不能都同时存在一个房间里，懒得开那么多」）——
      // 本来就是独立开关，一间房想开几样开几样。同人文里TA替你写的那几章就落在这种房里。
      ["fanfic", "TA可以拉你一起写", "允许TA在这间房自然提议接着写那篇文"],
      // 一起读（她 2026-09-12：「我就是想在某个房间开一起读的开关」）——
      // 跟一起学、一起写同一个形状：房里开了这一条，TA才能开口说「接着读那本」。
      ["read", "TA可以拉你一起读", "允许TA在这间房自然提议接着读那本书"],
      // 算一卦（她 2026-09-13：「给房间开可以算塔罗」）——跟上面三样同一个形状。
      // ⚠️牌是代码发的：TA只能【提议】，抽哪几张、正逆全在她点开之后由塔罗那头掷，
      //   所以这一格准TA开口，不准TA报牌面（提示词那头写死了这一条）。
      ["tarot", "TA可以给你抽一张", "允许TA在这间房自然提议算一卦"]
    ],
    writeback: [
      ["roomHistory", "这里说过的话留在这里", "这间房永远留着自己完整的聊天记录"],
      ["memoryCandidate", "这里的事可以进记忆", "重要的能进候选箱，仍要过现有那道记忆闸"],
      ["sharedState", "这里的事算数", "允许这间房改动你们共同的关系、情绪和状态"],
      ["stateMood", "其中·能改TA的心情", "关掉后这间房不动主线的实时心情（需先开「这里的事算数」）"],
      ["stateGaze", "其中·能改「Ta 眼里」", "关掉后这间房不动那张印象卡（需先开「这里的事算数」）"],
      ["mainSummary", "出门时给主聊天捎一句", "离开这间房后，给主聊天留一份说得清的交接"],
      // 重过一段以前的事（她 2026-10-11：群友「过去有一段经历过得不够具体，想再过一遍收到（过去）记忆里」）
      ["pastMemory", "这里演的是以前的事", "进记忆的那几条贴上「过去」，按你填的时候记，不算成最近发生的"]
    ]
  };
  // ── 这间房里，上下文的哪几栏成立（v65.04）─────────────────────────
  // 她 2026-09-06 报：一间「不带出门」的房里，TA还知道「我们开了情侣空间 3 天」。
  //
  // ⚠️病根不是漏了 coupleStatus 这一条，是那道闸原来写成了**手抄的黑名单**：
  //   ctxFor 造 41 栏，闸只点名擦掉 18 栏，**剩下 23 栏默认放行**——
  //   好感度、生理期、情侣档案那七栏、纪念日、TA送过什么、一起听过什么，全在里头。
  //   而且黑名单的错法是看不见的：以后 ctxFor 每加一栏，隔离房就自动多漏一条，
  //   不报错、不红任何测试（stub-from-the-writer.md 那条「过滤等于没有」）。
  //
  // 所以改成**白名单**：每一栏都得在下面登记归谁管，没登记的**默认挡住**。
  //   加错方向至少是「少给了」——她看得见；黑名单加错方向是「私事漏出去了」，看不见。
  // ⚠️test/room-ctx-gate 钉着「ctxFor 造的每一栏都必须在这张表里」，漏登记就红。
  const CTX_GATE = {
    // 永远给：这几栏说的是【TA是谁】和【怎么说话】，不是你们之间发生过什么
    always: [
      "onlinePreset", // 线上用的文风台预设：管的是怎么说话
      "char",         // 当前说话的人本身；生成引擎直接读 ctx.char.name，绝不能被认知闸清掉
      "chars",        // 在场都有谁（指代解析要用）
      "profile",      // 对方是谁；房间可以隔离经历，不能把正在和谁说话也抹掉
      "notRoleplay",  // 是不是不被扮演的（言秋，或开了本体模式的）
      "ccSelf",       // 是不是住在 CC 里的那一位（「你是谁」那句只给TA）
      "directives",   // 这一轮的提示词指令
      "homeCity",     // TA自己住哪儿——属于TA这个人
      "recentChat",   // 房间自己那份（调用点已经按房换过了）
      "nowPlaying"    // 此刻正放着的歌：同一间屋里响着的东西，关了记忆的房间也该听得见
    ],
    // 你们一起经历过的事
    formalMemory: [
      "memory", "memLib", "extMem", "ccContinuity", "yanqiuWall",
      "coupleArchive",  // 情侣空间那七栏：称呼、梗、小仪式、安慰说明书、边界、喜欢清单、第一次们
      "giftLog", "usedLog", "carryLog", "listenLog",
      "dreamKeep",      // 从梦里带出来的东西——她和 Ta 两个人之间的
      "capsuleWait",    // 埋着的时光胶囊
      "financeNote", "ownWalletNote", "memoNote",   // 主线里攒出来的TA的日常账目/备忘
      "zyNote",         // 照影：她和 TA 一起做过的那几套测试、各自怎么选的——你们一起经历过的事，关了正式记忆的房间里不带
      "moneyWithHer"    // 你俩之间真花过的钱（v75.940）：谁给谁转过、买过——跟账目同一档，关了正式记忆的房间里不带
    ],
    // 你们处到哪一步了
    innerLife: [
      "rels",         // 有方向的关系网；关掉时给空表，不能给 null 把引擎撞断
      "moodLabel", "moodNote", "aMood", "gazeText", "personaGrown", "personaEvolve",
      "affinity",       // 好感度
      "shikeNote",      // 时刻 · 快到的日子（认识/在一起第几天、周年、生日）——你们处到哪一步的那种事
      "coupleStatus",   // 是不是恋人、在一起多少天 ← 她这次看见的就是它
      "nickname",       // TA私下管她叫的那个称呼（抽卡 s_title）——跟情侣状态同一档：
                        // 它说的是【你们处到哪一步】，隔离房里不该带着走
      "dateNote",       // 生日与纪念日
      "periodNote",     // 生理期——这一栏尤其不该漏
      "healthNote",     // 健康 app 里她让TA帮着盯的吃喝——跟生理期同一档私密
      "makerNote",      // 她让TA知道的：在造物集自己造的 app 里做了什么
      "blockLine",      // 正被拉黑 / 刚解除拉黑——这说的正是「你们处到哪一步」
      "forumFollowNote", // 论坛上你俩互相关注着没有、闹别扭取关了没有——你们处到哪一步那种事，跟拉黑同一类
      "onMe",           // 她今天带着谁的东西出门
      "spaceDoor",      // 空间门口：门牌、东西在谁那儿、今晚谁给谁留了灯（v75.816）——跟 onMe 同一种，隔离房里不带
      "wishLog"         // 她在购物里点了「想要」的那些
    ],
    // 世界书：⚠️它和别的组不一样，【缺省是开】——见 normalizeCognition
    worldbook: ["worldbook"],
    // 今天几号、TA此刻在干嘛
    schedule: ["schedNow", "geo", "timeAware", "sleepTone"],
    // 群里和见面时发生的
    // watchedNote＝今天她在【别的地方】看着TA刷手机、还敲了TA——跟朋友圈回声同一档：
    // 是这间房外面发生的事，隔离房里不该知道。
    otherScenes: ["offlineNow", "pastOffline", "groupEcho", "groupOfflineEcho", "forumEcho", "forumPmLog", "momentLog", "storyLine", "dreamEcho", "watchedNote", "shuaTaste"]
  };
  // 清空成什么，按这一栏原来是什么类型来：数组→[]、字符串→""、真假→false、其余→null。
  // 逐栏写一遍 empty 值就是又一张要同步的表（加一栏忘一栏），所以照类型来。
  const emptyLike = v => Array.isArray(v) ? []
    : v && typeof v === "object" ? {}
    : typeof v === "string" ? "" : typeof v === "boolean" ? false : null;
  // ⚠️cognition 里【没写】那个键时算开还是算关，只在这一处定：
  //   别的档一律「没写＝关」（那是它们从第一天起的语义，老房子都是按这个存的）；
  //   worldbook 是后加的一档，老房子里根本没有这个键——按「没写＝关」会把所有人
  //   已经在用的世界观静默关掉，所以它「没写＝开」。加一档就在这儿写清楚它算哪种。
  const OPT_IN_OFF = { worldbook: true };   // 这些键：没写＝开
  const cognitionOf = room => {
    const rc = (room && room.cognition) || {};
    const out = { ...rc };
    Object.keys(OPT_IN_OFF).forEach(k => { if (out[k] === undefined) out[k] = true; });
    return out;
  };
  // 「这间房开没开某一档」只此一份：调用点要提前省掉检索也问它，不另写一套判断
  //（施工规则/one-public-mechanism.md）。主房永远全开。
  function allows(room, group) {
    if (!room || room.main || !room.cognition) return true;
    return !!cognitionOf(room)[group];
  }
  // 按这间房的 cognition 把上下文过一遍。主房和没有 cognition 的原样放行。
  function gateCtx(ctx, room) {
    if (!ctx || !room || room.main || !room.cognition) return ctx;
    const rc = cognitionOf(room), out = { ...ctx };
    // roomPrompt 是线下调用点在 ctxFor 之后追加的本房边界，不是主线背景。
    const allowed = new Set(CTX_GATE.always.concat(["roomPrompt", "sceneSetting"]));
    Object.keys(CTX_GATE).forEach(group => {
      if (rc[group]) CTX_GATE[group].forEach(k => allowed.add(k));
    });
    Object.keys(out).forEach(k => { if (!allowed.has(k)) out[k] = emptyLike(out[k]); });
    // 小号房里TA没认出来：【对方是谁】整栏换成小号那张面具，主面具一个字都不漏
    if (altHidesMe(room)) out.profile = altProfile(room);
    return out;
  }
  const bools = (entries, on) => Object.fromEntries(entries.map(([key]) => [key, !!on]));
  const PRESETS = {
    everyday: { label: "慢慢聊这件事", note: "另留一条长期话题，也跟得上你们的日常近况", cognition: { ...bools(GROUPS.cognition, true) }, actions: { ...bools(GROUPS.actions, true) }, writeback: { ...bools(GROUPS.writeback, true), pastMemory: false }, syncMode: "follow" },
    focused: { label: "一起做件事", note: "把课程、计划或长期项目收在一条不跑题的分线里", cognition: { ...bools(GROUPS.cognition, true), otherScenes: false }, actions: { ...bools(GROUPS.actions, false), study: true, fanfic: true, read: true }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true, memoryCandidate: true, mainSummary: true }, syncMode: "ask" },
    isolated: { label: "不带出门", note: "只在这里成立，不补主线、不改共同状态，也不进入记忆", cognition: { ...bools(GROUPS.cognition, false) }, actions: { ...bools(GROUPS.actions, false) }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true }, syncMode: "frozen" },
    // ⚠️「长篇如果」是【同一个世界里的另一段人生】：世界书照旧给，不然架空世界观会跟着一起没。
    //   「不带出门」才是真的什么都不带——它那份 bools(false) 里 worldbook 也是关的。
    alternate: { label: "长篇如果", note: "让同一个人带着另一段年龄、处境或关系与你长期对话", cognition: { ...bools(GROUPS.cognition, false), worldbook: true }, actions: { ...bools(GROUPS.actions, false) }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true }, syncMode: "frozen" },
    // 微光庭院（她 2026-09-16：「专门做一间房只给庭院的…要接主聊天的话也调下设置就行」）。
    // ⚠️它跟上面几个是同一种东西，不是新机制：一间庭院房＝一个庭院存档，
    //   进门带什么由 cognition 决定（默认全关＝和以前的架空庭院一模一样），
    //   出门带什么由 writeback 决定（默认只留自己的记录）。她想接主线就来拨这几个开关。
    // 小号房间（她 2026-10-07：群友许愿「我们和 char 可以开微信小号」）。
    //   第一批：她开小号（换一张面具去找TA）。TA认不认得出由 alt.knows 定，见 ALT_KNOWS。
    //   默认全关、不出门：小号里聊的事不改你们主线；想让TA带着过去起疑，就把「你们一起经历过的事」开开。
    altme: { label: "小号房间", note: "你换一个号去找TA；TA认不认得出你，你来定", cognition: { ...bools(GROUPS.cognition, false), worldbook: true }, actions: { ...bools(GROUPS.actions, false) }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true }, syncMode: "frozen", alt: { who: "me", knows: "no" } },
    // 一起听房（她 2026-10-15：「开个一起听的房间，从那里进去之后在一起听说的话落进房间而不是单聊」）。
    //   跟一起学同一个形状：from:"listen" 记着它是哪儿来的，房里那条横幅导回播放页；
    //   从这间房进去听，边听边说落进这间房、TA读的也是这间房。出不出门照常由下面这几格定。
    listen: { label: "一起听", note: "从这间房进去一起听歌，边听边说的话落在这儿，不进主聊天", cognition: { ...bools(GROUPS.cognition, true) }, actions: { ...bools(GROUPS.actions, false) }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true, memoryCandidate: true, mainSummary: true }, syncMode: "ask", from: "listen" },
    garden: { label: "微光庭院", note: "一间房＝一个庭院存档；默认是架空的，想接主线就拨上面的开关", cognition: { ...bools(GROUPS.cognition, false) }, actions: { ...bools(GROUPS.actions, false) }, writeback: { ...bools(GROUPS.writeback, false), roomHistory: true }, syncMode: "frozen", garden: true }
  };

  // 进门先给一句话，别一上来就是十个开关。说的是这两件事：
  // TA在这儿记不记得你们，和这儿发生的事出不出得了这道门。
  function doorLine(room) {
    const r = room || {}, c = r.cognition || {}, w = r.writeback || {};
    if (r.main) return "TA在这儿是完整的TA，说过的都算数。";
    const brings = c.formalMemory && c.innerLife ? "TA记得你们的全部"
      : c.formalMemory ? "TA记得你们经历过的事，但没带着现在的心情"
      : c.innerLife ? "TA带着现在的心情，但想不起具体经历过什么"
      : (r.startFrom || r.fork) ? "TA接着进门时留下的聊天" : "TA在这儿不记得你们的过去";
    const takes = w.sharedState && w.memoryCandidate ? "这儿说的话会跟着TA走出门"
      : w.memoryCandidate ? "这儿的事能记进去，但不动你们现在的状态"
      : w.sharedState ? "这儿的事会改你们现在的状态，但不进记忆"
      : "这儿的事TA也带不出去";
    return brings + "，" + takes + "。";
  }
  // 攒够这么多条就浓缩一次，末尾这些条留着不动（照线下那一版的数，不另拍一个）
  const ROOM_SUM_THRESH = 50, ROOM_SUM_BUFFER = 15, ROOM_DIGEST_CAP = 4000;
  // 房内浓缩的上限每间房自己拉（她 2026-09-29：「上限搞个拉条自由选择」）。
  // ROOM_DIGEST_CAP 是没拉过时的默认；拉条只在这个范围里走。
  const ROOM_DIGEST_MIN = 2000, ROOM_DIGEST_MAX = 16000, ROOM_DIGEST_STEP = 1000;
  function digestCapOf(room) {
    const n = Number(room && room.digestCap);
    return Number.isFinite(n) && n > 0 ? Math.max(ROOM_DIGEST_MIN, Math.min(ROOM_DIGEST_MAX, Math.round(n))) : ROOM_DIGEST_CAP;
  }
  // 这间房该浓缩了吗：返回要浓缩的那一段，不够就 null
  function digestDue(room, msgs) {
    if (!room || room.main) return null;
    // 进门时复制来的原话只是开场，不是这间房后来新发生的内容。
    const list = (msgs || []).filter(m => m && !m.forkSeed && !m.recalled && m.content);
    const from = Math.max(0, Number(room.selfSummedCount || 0));
    if (list.length - from < ROOM_SUM_THRESH) return null;
    const slice = list.slice(from, list.length - ROOM_SUM_BUFFER);
    return slice.length ? { slice, upto: list.length - ROOM_SUM_BUFFER } : null;
  }
  // 把新浓缩的一段接到房里那一份后面。⚠️满仓时【整段整段地掉】，
  // 不许按字数拦腰砍——照 maybeSummarize 那一版（砍出来的开头是半句话，看着像坏了）。
  function digestMerge(prev, seg, capIn) {
    const cap = Number(capIn) > 0 ? Number(capIn) : ROOM_DIGEST_CAP;
    const merged = String(prev || "").trim() ? String(prev).trim() + "\n\n" + seg : seg;
    if (merged.length <= cap) return merged;
    const segs = merged.split("\n\n");
    while (segs.length > 1 && segs.join("\n\n").length > cap) segs.shift();
    const out = segs.join("\n\n");
    return out.length > cap ? out.slice(out.length - cap) : out;
  }
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const id = () => "room_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  const mainRoom = personId => ({ id: MAIN_ID, personId: String(personId), createdAt: 0, updatedAt: Date.now(), ...clone(PRESETS.everyday), actions: bools(GROUPS.actions, false), name: "主聊天", main: true, preset: "everyday" });
  // TA认不认得出小号后面是你。三档，说的是TA这一边知道多少。
  const ALT_KNOWS = [
    ["no", "完全不知道", "当你是网上刚认识的陌生人"],
    ["hint", "隐约觉得像", "说话方式、小习惯会让TA起疑、试探"],
    ["knows", "早就认出来了", "TA知道是你，装不知道陪你演"]
  ];
  function altNorm(a) {
    if (!a || typeof a !== "object") return null;
    const ta = a.ta && typeof a.ta === "object" ? a.ta : {};
    return {
      // 谁开小号：me 她开 / ta TA开 / both 两个都是（第三批起）
      who: ["me", "ta", "both"].includes(a.who) ? a.who : "me",
      // TA的小号：网名＋小号上的样子。TA自己起（onGenAlt）或她写
      ta: { name: String(ta.name || "").slice(0, 24), persona: String(ta.persona || "").slice(0, 1500), ...(typeof ta.avatar === "string" && ta.avatar ? { avatar: ta.avatar.slice(0, 600000) } : {}) },
      // 她知不知道那个号是TA：不知道＝界面上也不露TA的真名和头像
      youKnow: !!a.youKnow,
      // TA自己承认那个号是TA的时刻（第四批）；承认了 youKnow 跟着翻开
      revealedAt: Number(a.revealedAt || 0),
      maskId: String(a.maskId || "").slice(0, 80),
      // 挑面具那一刻抄一份下来：房间自己带着小号是谁，闸（gateCtx）不用回头去翻面具库
      mask: a.mask && typeof a.mask === "object" ? a.mask : null,
      knows: ALT_KNOWS.some(([k]) => k === a.knows) ? a.knows : "no",
      // TA能不能自己拆穿你（第二批）。拆穿那一下 knows 翻成 "knows"，unmaskedAt 记下是什么时候
      unmask: !!a.unmask,
      unmaskedAt: Number(a.unmaskedAt || 0)
    };
  }
  // 这间房是不是小号房；不是就 null。只此一处判断（施工规则/one-public-mechanism）
  function altOf(room) { return room && !room.main && room.alt ? room.alt : null; }
  // 小号这一边TA看到的是谁：没认出来时，【对方是谁】那一栏就换成小号那张面具
  const altMe = a => !!(a && a.who !== "ta");
  const altTa = a => !!(a && a.who !== "me");
  function altHidesMe(room) { const a = altOf(room); return !!(altMe(a) && a.knows !== "knows"); }
  // 她这一边【我】要不要显示成小号
  function altShowsMe(room) { return altMe(altOf(room)); }
  // TA开了小号、她又不知道是TA：界面上TA那一边显示成小号（返回 {name, persona}，否则 null）
  // 头像（她 2026-10-24）：她给小号挑了图就用那张；没挑就按小号网名画一张——原来按角色 id 画，没传头像的角色小号和大号是同一张脸
  function altTaFace(room) { const a = altOf(room); if (!(altTa(a) && !a.youKnow)) return null; const name = a.ta.name || "陌生人";
    return { name, persona: a.ta.persona, avatar: a.ta.avatar || (typeof autoAvatarSrc === "function" ? autoAvatarSrc("altroom:" + name) : "") }; }
  // 没起名字的小号：名字回落成「陌生网友」，但她挑的头像照样带着（群里 2026-11-23「小号房换不了头像，点了对勾聊天里也不变」）
  // 挑的是面具库里的一张：照那张面具【现在】的样子（她改了头像、名字，房里跟着变）；挑的时候存下的那份只当面具被删了时的后备
  //   （群里 2026-11-23「面具里边改好了，但是小号房间里还是不变」）
  function altMaskNow(a) {
    if (!a || !a.maskId || a.maskId === "__own") return a && a.mask;
    try { const live = (typeof loadJSON === "function" ? loadJSON("x_masks", []) : []).find(m => m && m.id === a.maskId); if (live) return live; } catch (e) {}
    return a.mask;
  }
  function altProfile(room) { const a0 = altOf(room); const a = a0 ? { ...a0, mask: altMaskNow(a0) } : a0; return a && a.mask && String(a.mask.name || a.mask.label || "").trim() ? a.mask : { name: "陌生网友", persona: a && a.mask && a.mask.persona || "", ...(a && a.mask && a.mask.avatarImage ? { avatarImage: a.mask.avatarImage } : {}) }; }
  function altName(room) { const p = altProfile(room); return String(p.name || p.label || "陌生网友"); }
  // TA没认出来时，叫她用的名字（认出来了或不是小号房：空串，调用点回落到她本来的名字）
  function altCallName(room) { return altHidesMe(room) ? altName(room) : ""; }
  // TA这一轮自己承认小号是TA：只认TA开了小号、还没承认过的房
  function altReveal(room) {
    const a = altOf(room);
    if (!altTa(a) || a.revealedAt) return null;
    return save(room.personId, { ...room, alt: { ...a, youKnow: true, revealedAt: Date.now() } });
  }
  // TA这一轮说破了：只有开了「能拆穿」、而且还没认出来的房才算数。返回存好的新房，不算数返回 null
  function altUnmask(room) {
    const a = altOf(room);
    if (!altMe(a) || !a.unmask || a.knows === "knows") return null;
    return save(room.personId, { ...room, alt: { ...a, knows: "knows", unmaskedAt: Date.now() } });
  }
  function normalize(room, personId) {
    const base = room && room.id === MAIN_ID ? mainRoom(personId) : { id: room && room.id || id(), personId: String(personId), name: "新房间", main: false, createdAt: Date.now(), updatedAt: Date.now(), preset: "everyday", ...clone(PRESETS.everyday) };
    const src = room || {};
    return {
      ...base, ...src, personId: String(personId), name: String(src.name || base.name).trim().slice(0, 24) || base.name,
      purpose: String(src.purpose || "").trim().slice(0, 120),
      scenario: String(src.scenario || "").trim().slice(0, 3000),
      // 【开场】：一个瞬间（门被推开的那一刻）。跟【底子】分开存，因为它只在第一轮当指令发。
      // ⚠️旧存档里的 scenario 一律当【底子】——多数旧设定本来就是背景（TA 17 岁 / 你们是师生），
      //   那部分每轮发是对的，不用迁移。
      opening: String(src.opening || "").trim().slice(0, 1500),
      cognition: { ...base.cognition, ...(src.cognition || {}) },
      actions: base.main ? bools(GROUPS.actions, false) : { ...base.actions, ...(src.actions || {}) },
      writeback: { ...base.writeback, ...(src.writeback || {}) },
      syncMode: ["follow", "ask", "frozen"].includes(src.syncMode) ? src.syncMode : base.syncMode,
      // 这间房是不是庭院房。庭院的世界存档挂在房上（x_fairyGarden::<chatKey>），
      // 所以开几间就有几档，「存档已经切换」那个报错也跟着没了。
      garden: !!src.garden,
      // 这间房是从哪儿开出来的（她 2026-09-23：「从哪儿开房就要有横幅导回哪儿」）。
      // 庭院房自己有 garden 那一格；从一起学开的记 "study"，房里那条「在学」横幅就一直在。
      from: ["study", "train", "pets", "listen"].includes(src.from) ? src.from : "",
      // 那条横幅上此刻亮着哪一门课（她点「换课」挑的）；空＝最近上过的那门
      studyPick: String(src.studyPick || "").slice(0, 80),
      syncOnce: !!src.syncOnce,
      alt: altNorm(src.alt),
      // 记忆只到起点那一句（她 2026-10-05：「翻到三天前的然后不想要这三天的新记忆」）——只对带开场的房有意义
      memUntilAnchor: !!src.memUntilAnchor,
      // 这段以前的事大概是什么时候（她填的，可空）：开着「这里演的是以前的事」才用得上
      pastWhen: String(src.pastWhen || "").trim().slice(0, 40),
      mainCursorTs: Number(src.mainCursorTs || 0),
      summaryCursorTs: Number(src.summaryCursorTs || 0),
      summaryFrame: String(src.summaryFrame || "我们刚刚在另一间房里经历了这些："),
      // 房内自留的浓缩（v65.04）：她 2026-09-06 问「过了上限就只能丢了对吗，因为不能进记忆库」。
      // 是的——记忆那条路被 memoryCandidate 关着，掉出窗口的就再也回不来了。
      // 这一份【只存在这间房里、只喂这间房】：不进长期记忆、不进记忆库、不出门，
      // 所以「不带出门」一个字都没破——它从来就没打算出门。
      digestCap: digestCapOf(src),
      // 拉条往小拉时：照 digestMerge 整段整段掉最早的，不拦腰砍
      selfDigest: digestMerge("", String(src.selfDigest || ""), digestCapOf(src)),
      selfSummedCount: Math.max(0, Number(src.selfSummedCount || 0)),
      // 交接是拼进 system 的、每轮都发，而且不过 ChatContextWindow 的秤——
      // 摘要一条能到两三千字，六条比整个历史窗口预算还大（她 2026-08-28 让查的冲突①）。
      carryCount: Math.max(1, Math.min(6, Number(src.carryCount || 4))),
      carryChars: Math.max(150, Math.min(1500, Number(src.carryChars || 600))),
      updatedAt: Number(src.updatedAt || Date.now())
    };
  }
  function read() {
    try { const v = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (_) { return {}; }
  }
  function write(all) {
    const value = all || {};
    if (typeof saveJSON === "function") return saveJSON(STORAGE_KEY, value) ? value : null;
    try {
      const encoded = JSON.stringify(value);
      localStorage.setItem(STORAGE_KEY, encoded);
      return localStorage.getItem(STORAGE_KEY) === encoded ? value : null;
    } catch (_) { return null; }
  }
  function list(personId) {
    const all = read(), saved = Array.isArray(all[personId]) ? all[personId] : [];
    const savedMain = all.__main && all.__main[personId];
    return [normalize(savedMain ? { ...savedMain, id: MAIN_ID, main: true } : mainRoom(personId), personId), ...saved.filter(r => r && r.id !== MAIN_ID).map(r => normalize(r, personId))];
  }
  function save(personId, room) {
    const all = read(), rooms = Array.isArray(all[personId]) ? all[personId] : [], next = normalize({ ...room, updatedAt: Date.now() }, personId);
    if (next.id === MAIN_ID) {
      const existing = all.__main || {}; existing[personId] = next; all.__main = existing;
    } else {
      const i = rooms.findIndex(r => r.id === next.id); if (i >= 0) rooms[i] = next; else rooms.push(next); all[personId] = rooms;
    }
    // Main settings live separately to avoid inserting a fake side-room row.
    if (next.id === MAIN_ID) all.__main[personId] = next;
    return write(all) ? next : null;
  }
  function get(personId, roomId) {
    if (!roomId || roomId === MAIN_ID) { const all = read(), m = all.__main && all.__main[personId]; return normalize(m ? { ...m, id: MAIN_ID, main: true } : mainRoom(personId), personId); }
    return list(personId).find(r => r.id === roomId) || mainRoom(personId);
  }
  function create(personId, name, preset) {
    const p = PRESETS[preset] || PRESETS.everyday;
    return save(personId, normalize({ id: id(), name: name || p.label, preset: preset || "everyday", ...clone(p), createdAt: Date.now() }, personId));
  }
  // 分支与房门预览共用可见原文规则；卡片只留下文字，不复制可执行的邀请/交易。
  function visibleText(m) {
    if (!m || m.recalled || m.pending || !["user", "assistant", "narration"].includes(m.role)) return "";
    if (["system", "silence"].includes(m.kind)) return "";
    if (typeof ChatContextFilter !== "undefined" && ChatContextFilter.isExcluded(m)) return "";
    return String(m.content || m.desc || m.keyword || m.place || "").trim();
  }
  function resumeLines(messages) {
    return (Array.isArray(messages) ? messages : []).filter(m => visibleText(m)).slice(-2).map(m => ({
      role: m.kind === "narration" ? "narration" : m.role, text: visibleText(m).replace(/\s+/g, " ").slice(0, 100)
    }));
  }
  // 新房只有一种；startMode 只决定进门时房里先放哪段已载入聊天。
  // recent＝最近二十条；until＝从当前已载入开头截至选中句；blank＝空房。
  function prepareStart(personId, room, sourceRoom, messages, startMode, index) {
    if (!room || String(room.personId) !== String(personId) || !sourceRoom ||
        String(sourceRoom.personId) !== String(personId) || !Array.isArray(messages)) return null;
    const mode = ["blank", "recent", "until"].includes(startMode) ? startMode : "blank";
    const roomId = room.id;
    let picked = [];
    if (mode === "recent") picked = messages.filter(m => visibleText(m)).slice(-20);
    if (mode === "until") {
      if (!Number.isInteger(index) || index < 0 || index >= messages.length || !visibleText(messages[index])) return null;
      picked = messages.slice(0, index + 1).filter(m => visibleText(m));
    }
    const rows = picked.map((m, i) => ({
      id: roomId + "_seed_" + i, role: m.role, content: visibleText(m), ts: Number(m.ts || 0),
      ...(m.kind === "narration" || m.kind === "ooc" ? { kind: m.kind } : {}),
      read: true, forkSeed: true
    }));
    const anchor = mode === "until" ? messages[index] : picked[picked.length - 1];
    const seedCursorTs = rows.reduce((max, m) => Math.max(max, Number(m.ts || 0)), 0);
    const prepared = normalize({ ...room, summaryCursorTs: seedCursorTs, startFrom: mode === "blank" ? null : {
      mode, sourceRoomId: sourceRoom.id, sourceRoomName: sourceRoom.name,
      messageId: anchor && anchor.id || null, anchorTs: Number(anchor && anchor.ts || 0),
      anchorText: anchor ? visibleText(anchor).slice(0, 300) : "", seedCount: rows.length
    } }, personId);
    return { room: prepared, messages: rows };
  }
  // 这间房的记忆截到哪一刻：开了「只记得到起点为止」、而且房是带着一段开场开出来的，才返回那一句的时间。
  //   0＝不截。没有时间戳的老记忆一律放行（说不清是哪天的，宁可留着）。
  function memCutoff(room) {
    if (!room || room.main || !room.memUntilAnchor) return 0;
    const ts = Number(room.startFrom && room.startFrom.anchorTs || 0);
    return ts > 0 ? ts : 0;
  }
  // 只带截过的记忆库（她 2026-10-05：「有一个只开到那一句之前的记忆库」）：
  //   「你们一起经历过的事」关着、这一格开着＝只给记忆库那一栏（截到起点），档案、礼物、长期记忆那几样都不给。
  function memOnly(room) {
    return memCutoff(room) > 0 && !allows(room, "formalMemory");
  }
  function memBefore(lib, cutoff) {
    const c = Number(cutoff || 0);
    if (!c) return lib || [];
    return (lib || []).filter(e => !(Number(e && e.ts || 0) > c));
  }
  // 清房只擦掉进门以后新长出来的记录；带入/挑句形成的开场原文留在门内。
  function messagesAfterClear(room, messages) {
    if (!room || room.main) return Array.isArray(messages) ? messages : [];
    const hasOpening = !!(room.startFrom || room.fork);
    return hasOpening ? (Array.isArray(messages) ? messages : []).filter(m => m && m.forkSeed) : [];
  }
  function resetAfterClear(room, keptMessages) {
    if (!room || room.main) return room;
    const cursor = (Array.isArray(keptMessages) ? keptMessages : []).reduce((max, m) => Math.max(max, Number(m && m.ts || 0)), 0);
    return normalize({ ...room, selfDigest: "", selfSummedCount: 0, summaryCursorTs: cursor }, room.personId);
  }
  async function commitStart(draft, writeHistory) {
    if (!draft || !draft.room || typeof writeHistory !== "function") return null;
    const room = draft.room, key = chatKey(room.personId, room.id);
    // 不覆盖已经创建的房间；失败重试仍使用同一个草稿 id。
    if (list(room.personId).some(r => r.id === room.id)) return null;
    try {
      if (!await writeHistory("x_chat:" + key, draft.messages)) return null;
      const saved = save(room.personId, room);
      return saved ? { room: saved, key, messages: draft.messages } : null;
    } catch (_) { return null; }
  }
  function remove(personId, roomId) {
    if (!roomId || roomId === MAIN_ID) return false;
    const all = read(); all[personId] = (all[personId] || []).filter(r => r.id !== roomId); return !!write(all);
  }
  // ── 房间自己的记忆（她 2026-09-29：「12一起做」）──────────────────────
  // 一间房把「这里的事可以进记忆」关着的时候，这儿发生的事记在【这间房自己名下】：
  //   只有这间房读得到；主聊天、别的房、群、记忆库之外的任何一处都看不见。
  // ⚠️故意不放进 x_memLib 加个标签：那个库有七十多处直接在读（召回、抽取去重、
  //   情侣空间、查手机、发呆……），加标签就得一处一处堵，漏一处就是串线。
  //   单独一个键，那七十多处天生看不见它；云端跟着整份存档走（x_ 前缀自动带上）。
  // 形状照 addMemEntry 那一份写（text/tags/charIds/knownBy/ts/source/v/a），
  //   这样 retrieveMemories 能直接拿来打分，不另写一套召回。
  const MEM_KEY = "x_roomMem_v1", ROOM_MEM_LIMIT = 400;
  function memRead() {
    try {
      if (typeof loadJSON === "function") { const v = loadJSON(MEM_KEY, {}); return v && typeof v === "object" ? v : {}; }
      const v = JSON.parse(localStorage.getItem(MEM_KEY) || "{}"); return v && typeof v === "object" ? v : {};
    } catch (_) { return {}; }
  }
  function memWrite(all) {
    let ok = false;
    if (typeof saveJSON === "function") ok = !!saveJSON(MEM_KEY, all);
    else { try { localStorage.setItem(MEM_KEY, JSON.stringify(all)); ok = true; } catch (_) { ok = false; } }
    if (ok) memVecSoon();
    return ok;
  }
  // 房间记忆也配向量（她 2026-09-29：「要是接了向量也用向量吧」）。走主线那一个 ensureMemVecs，
  //   没配 embedding 时它自己直接返回。防抖 4 秒，照 saveMemLib 那一版。
  //   noCloud：共用向量表是跟 CC 共用的，房里的事不上去；noPrune：手上只有房间这份，不许替主线清孤儿。
  let memVecTimer = null;
  function memVecSoon() {
    if (typeof ensureMemVecs !== "function" || typeof setTimeout !== "function") return;
    clearTimeout(memVecTimer);
    memVecTimer = setTimeout(() => { try { const p = ensureMemVecs(memAll(), { noCloud: true, noPrune: true }); if (p && p.catch) p.catch(() => {}); } catch (_) {} }, 4000);
  }
  function memAll() {
    const all = memRead();
    return Object.keys(all).reduce((out, k) => out.concat(Array.isArray(all[k]) ? all[k].filter(e => e && e.id && e.text) : []), []);
  }
  function memAllIds() { return memAll().map(e => e.id); }
  const memNorm = t => String(t || "").replace(/[\s，。！？、,.!?~～…「」“”"'：:；;（）()]/g, "");
  // roomId 不传＝这个人名下所有房的；传了＝只那一间
  function memList(personId, roomId) {
    const rows = memRead()[String(personId)];
    return (Array.isArray(rows) ? rows : []).filter(e => e && e.text && (!roomId || e.roomId === roomId));
  }
  function memCount(personId, roomId) { return memList(personId, roomId).length; }
  // 返回真写进去的那几条（重复的、空的不算）
  function memAdd(personId, roomId, entries) {
    const pid = String(personId);
    if (!pid || !roomId || roomId === MAIN_ID) return [];
    const all = memRead(), cur = Array.isArray(all[pid]) ? all[pid] : [];
    const seen = new Set(cur.filter(e => e && e.roomId === roomId).map(e => memNorm(e.text)));
    const now = Date.now(), added = [];
    (Array.isArray(entries) ? entries : [entries]).forEach((e, i) => {
      const text = String(e && e.text || "").trim(), n = memNorm(text);
      if (!text || n.length < 2 || seen.has(n)) return;
      seen.add(n);
      added.push({
        id: "rm_" + now.toString(36) + "_" + i + "_" + Math.random().toString(36).slice(2, 6),
        roomId: String(roomId), personId: pid, text,
        tags: Array.isArray(e.tags) ? e.tags.map(String).slice(0, 6) : [],
        charIds: [pid], knownBy: [pid],
        ts: Number(e.ts) || now, source: String(e.source || "auto"),
        v: Math.max(-5, Math.min(5, Math.round(Number(e.v) || 0))),
        a: Math.max(0, Math.min(5, Math.round(e.a == null ? 1 : Number(e.a) || 0))),
        pinned: !!e.pinned
      });
    });
    if (!added.length) return [];
    // 每人封顶：满了先掉最旧的、没钉住的
    let next = [...added, ...cur];
    while (next.length > ROOM_MEM_LIMIT) {
      const k = next.map(e => !e.pinned).lastIndexOf(true);
      if (k < 0) break;
      next.splice(k, 1);
    }
    all[pid] = next;
    return memWrite(all) ? added : [];
  }
  function memUpdate(personId, memId, patch) {
    const pid = String(personId), all = memRead(), cur = Array.isArray(all[pid]) ? all[pid] : [];
    const i = cur.findIndex(e => e && e.id === memId);
    if (i < 0) return null;
    const p = patch || {};
    cur[i] = { ...cur[i], ...(p.text != null ? { text: String(p.text).trim() || cur[i].text } : {}),
      ...(Array.isArray(p.tags) ? { tags: p.tags.map(String) } : {}), ...(p.pinned != null ? { pinned: !!p.pinned } : {}) };
    all[pid] = cur;
    return memWrite(all) ? cur[i] : null;
  }
  function memRemove(personId, memId) {
    const pid = String(personId), all = memRead(), cur = Array.isArray(all[pid]) ? all[pid] : [];
    all[pid] = cur.filter(e => e && e.id !== memId);
    return memWrite(all);
  }
  function memDropRoom(personId, roomId) {
    const pid = String(personId), all = memRead(), cur = Array.isArray(all[pid]) ? all[pid] : [];
    all[pid] = cur.filter(e => e && e.roomId !== roomId);
    return memWrite(all);
  }
  // 这一轮该想起这间房里的哪几条。打分直接借 retrieveMemories（跟主线同一把尺），
  // ⚠️touch:false —— 主线那份「上一轮召回」快照只按 charId 存、不认房间，
  //   这儿要是去写它，「TA 知道什么」面板就会把房里的事当成主线召回（09-28 那一幕反过来）。
  function memRecall(room, queryText, limit, record) {
    if (!room || room.main) return [];
    const rows = memList(room.personId, room.id);
    if (!rows.length) return note([]);
    const n = Math.max(1, Number(limit) || 5);
    if (typeof retrieveMemories === "function") {
      // 查询向量要调用点先用【同一段字】预热过（primeQueryVec）才拿得到，拿不到就退回关键词
      try { return note(retrieveMemories(rows, String(room.personId), String(queryText || ""), { limit: n, touch: false, associationLimit: 0 }).slice(0, n + 4)); } catch (_) {}
    }
    return note(rows.slice(0, n));
    // 真发出去的那一轮（opts.record）留一张收据给「TA 知道什么」看；预览不留。
    // ⚠️跟主线那份快照分开放：那一份只按 charId 存、写着「主线召回」，混进去就又是 09-28 那一幕。
    function note(picked) {
      if (record && typeof window !== "undefined") {
        const store = window.__roomRecallSnapshots || (window.__roomRecallSnapshots = Object.create(null));
        store[String(room.personId)] = { ts: Date.now(), roomId: room.id, roomName: room.name || "", candidateCount: rows.length,
          mode: typeof getQueryVec === "function" && getQueryVec(String(queryText || "")) ? "hybrid" : "keyword",
          picked: picked.map(e => ({ id: e.id, text: String(e.text || "") })) };
      }
      return picked;
    }
  }
  function chatKey(personId, roomId) { return !roomId || roomId === MAIN_ID ? String(personId) : String(personId) + "::room::" + roomId; }
  function isSideKey(key) { return String(key || "").includes("::room::"); }
  function personFromKey(key) { return String(key || "").split("::room::")[0]; }
  // React 的 chats state 是一张按 chatKey 索引的表。侧房消息一直都有单独写盘，
  // 但如果启动时只装主房，重开 App 后侧房看起来就会像被清空一样。
  function hydrateChats(characters, load) {
    const out = {};
    if (typeof load !== "function") return out;
    (Array.isArray(characters) ? characters : []).forEach(character => {
      const personId = String(character && typeof character === "object" ? character.id || "" : character || "");
      if (!personId) return;
      out[personId] = load("x_chat:" + personId, []);
      list(personId).filter(room => room && !room.main).forEach(room => {
        const key = chatKey(personId, room.id);
        out[key] = load("x_chat:" + key, []);
      });
    });
    return out;
  }
  function readSummaries() {
    try { const v = JSON.parse(localStorage.getItem(SUMMARY_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (_) { return []; }
  }
  function addSummary(row) {
    const next = readSummaries().concat([{ id: "rs_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6), ts: Date.now(), ...row }]).slice(-300);
    localStorage.setItem(SUMMARY_KEY, JSON.stringify(next));
    return next[next.length - 1];
  }
  function listSummaries(personId) {
    return readSummaries().filter(x => x && String(x.personId) === String(personId)).sort((a, b) => Number(a.ts || 0) - Number(b.ts || 0));
  }
  // 课也认房间：一起学的课节记着 roomId（study.js 建课/建节时戳的），没戳的算主线。
  // 不按房筛的话，「不带出门」那间房照样看得见你在主线上跟TA上的课。
  function roomIdOf(session) { return String(session && session.roomId ? session.roomId : MAIN_ID); }
  function studySessionsFor(personId, roomId) {
    try {
      if (!window.Study || typeof window.Study.loadSessions !== "function") return [];
      const want = String(roomId || MAIN_ID);
      return window.Study.loadSessions()
        .filter(s => s && s.mode !== "selfstudy" && (String(s.teacher_id || "") === String(personId) || (s.character_ids || []).map(String).includes(String(personId))))
        .filter(s => roomIdOf(s) === want)
        .sort((a, b) => Number(b.updated_at || 0) - Number(a.updated_at || 0));
    } catch (_) { return []; }
  }
  // 这间房里发生的事算不算数：主线的一律算；侧房的要那间房自己开了写回口子才算。
  // 读的那头（发呆的「你俩一起做过的事」）拿这一句问，别自己再判一遍。
  // ⚠️v67.53 之前这一份只认「一节课」。一起读进来之后同一个问题有了第二个问法，
  //   所以抠成对着 roomId 问的一份，课那一头改成转交（施工规则/one-public-mechanism.md：
  //   开了公共的就要把已有的搬过去，不许留两份各判各的）。
  function roomCounts(personId, roomId) {
    const rid = String(roomId || MAIN_ID);
    if (rid === MAIN_ID) return true;
    const room = list(personId).find(r => r && r.id === rid);
    if (!room) return false;                        // 房间已经删了：按不算数处理，宁可少说
    const w = room.writeback || {};
    return !!(w.sharedState || w.memoryCandidate);   // 两个口子有一个开着，这里的事才算数
  }
  function studyCounts(personId, session) { return roomCounts(personId, roomIdOf(session)); }
  // 这间房里放着哪几本正在一起读的书（照 studySessionsFor 那一份的形状）。
  // ⚠️存档里那一栏叫 partnerId，不叫 charId（施工规则/stub-from-the-writer.md：
  //   照【写存档的那段】写——read.js 建书那一行写的就是 partnerId）。
  function readBooksFor(personId, roomId) {
    try {
      const want = String(roomId || MAIN_ID);
      // ⚠️走公共那扇门，不许自己 localStorage.getItem：x_ 这些键有 IDB 镜像和回落，
      //   自己读会绕过那一层（loadJSON 那段就是为此写的）。
      const raw = typeof loadJSON === "function" ? loadJSON("x_read_books", []) : [];
      return (Array.isArray(raw) ? raw : [])
        .filter(b => b && String(b.partnerId || "") === String(personId))
        .filter(b => String(b.roomId || MAIN_ID) === want)
        .sort((a, b) => Number(b.lastReadTs || 0) - Number(a.lastReadTs || 0));
    } catch (_) { return []; }
  }
  // 写回闸。sharedState 是总开关，心情和印象卡各自还有一道。
  // ⚠️最要紧的一条：认知里关了「关系与内在状态」时，这两样一律不许写——
  // 心情要拿上一轮当起点（MOOD_TURN_RULE 明写「是起点不是答案」），印象卡更是【整块重写】，
  // 让一间看不见旧内容的房去覆盖它，等于凭空抹掉。自定义房能配出 innerLife=false + sharedState=true
  // 这个组合，所以这道闸必须在代码里，不能只靠开关摆着好看。
  function canWrite(room, kind) {
    if (!room) return true;                         // 没有房间概念＝主线本身
    const w = room.writeback || {}, c = room.cognition || {};
    if (!w.sharedState) return false;
    if (kind === "mood" || kind === "gaze") {
      if (kind === "mood" && w.stateMood === false) return false;
      if (kind === "gaze" && w.stateGaze === false) return false;
      if (!c.innerLife) return false;
    }
    return true;
  }
  function canRead(room, group) {
    return !room || room.main || !!(room.cognition && room.cognition[group]);
  }
  // 这些出口只实现了主线存档，不具备房间落点；提示和执行共用此表。
  // 转账、红包房里也能发（她 2026-12-21「小房间也搞可以转账，只不过没有额度不走钱包」）：卡落在房里、标 play，不动钱包
  const MAIN_ONLY_FIELDS = ["moment", "momentComment", "gift", "takeout", "kinshipcard", "herkinspend", "shuaShare", "coupleInvite", "loveLetter", "whisper", "carve", "toGroup", "memo", "ledger", "health"];
  function allowsField(room, field) {
    return !room || room.main || !MAIN_ONLY_FIELDS.includes(field);
  }
  // opts.turns＝这间房已经有几条真对话（调用点数好传进来）。
  // ⚠️它只决定一件事：【开场】那半是当指令发，还是当往事发。
  // 这间房的底子：交给 engine.js 的 sceneSettingBlock 包（所有「她写的设定」同一个说法），
  // 本房自己的边界（只用标为可用的背景、别把本房设定说成主线事实）跟在后面。
  function scenarioSetting(room) {
    if (!room || room.main || !room.scenario) return "";
    const extra = "只使用上面标为可用的背景、只执行允许的写回；不要补入未开放的主线经历，也不要在没有写回授权时把本房设定说成主线事实。";
    const wrap = typeof sceneSettingBlock === "function" ? sceneSettingBlock
      : (typeof window !== "undefined" && window.sceneSettingBlock) || null;
    return wrap ? wrap("这间房的底子", room.scenario, extra) : "【这间房的底子】\n" + String(room.scenario).trim() + "\n" + extra;
  }
  function prompt(room, mainMessages, opts) {
    if (!room) return "";
    const started = Number((opts || {}).turns || 0) > 0;
    const c = room.cognition || {}, a = room.actions || {}, w = room.writeback || {};
    const allowedActions = GROUPS.actions.filter(([k]) => a[k]).map(([, label]) => label);
    if (room.id === MAIN_ID) {
      const nCarry = Math.max(1, Math.min(6, Number(room.carryCount || 4)));
      const capCarry = Math.max(150, Math.min(1500, Number(room.carryChars || 600)));
      const carried = listSummaries(room.personId).slice(-nCarry);
      if (!carried.length) return "";
      return "\n\n【从其他房间带回的交接｜是已经发生过的背景，不是对方刚发来的新消息】\n" + carried.map(function (x) {
        const body = String(x.frame || "") + String(x.summary || "");
        // 带上是哪天的事（她 2026-11-07：小号好几天前试探的，主聊天里TA当成今天）：用那段结束的时刻，跟聊天里一样写成「前天」「几天前」
        const when = Number(x.toTs || x.ts || 0), fmt = typeof fmtStampAI === "function" ? fmtStampAI
          : (typeof window !== "undefined" && typeof window.fmtStampAI === "function" ? window.fmtStampAI : null);
        const whenTxt = when && fmt ? "（" + fmt(when, room.personId) + "）" : "";
        return "·「" + (x.roomName || "侧房") + "」" + whenTxt + "：" + (body.length > capCarry ? body.slice(0, capCarry) + "…" : body);
      }).join("\n");
    }
    const lines = ["【当前房间】你和对方正在「" + room.name + "」里交谈。这是一条独立时间线，不要假装侧房里没发生过的对话已经发生。"];
    if (w.pastMemory) lines.push("【这间房演的是你们以前的事】" + (room.pastWhen ? "时间是「" + room.pastWhen + "」。" : "")
      + "你们正回到那时候重新过一遍：照那时候的你、那时候你们的关系说话，别拿现在才知道的事、现在的称呼和口气套进去。");
    const startFrom = room.startFrom || room.fork;
    if (startFrom) lines.push("【进门时带来的聊天】本房从「" + startFrom.sourceRoomName + "」带来了 " + startFrom.seedCount + " 条聊天原文。它们是本房开场前已经发生的内容；原房在这之后的内容不属于本房经历。卡片只作为历史文字，不代表本房已执行活动或交易。");
    // 这间房自己前面发生过的（掉出上下文窗口那些）。只在这儿出现，不出门。
    if (room.selfDigest) lines.push("【这间房前面发生过的｜是这条线自己的往事，不是别处的记忆】\n" + room.selfDigest);
    // 这间房自己名下记住的事（只在这儿出现，不出门）。opts.queryText＝这间房最近几句，拿来挑相关的。
    const roomMems = memRecall(room, (opts || {}).queryText || "", (opts || {}).memLimit || 5, !!(opts || {}).record);
    if (roomMems.length) lines.push("【在这间房里记下的｜只属于这条线，出了这扇门不算数】\n" + roomMems.map(e => "· " + String(e.text).replace(/\s+/g, " ").slice(0, 200)).join("\n"));
    // 开场已经过去了：从第二轮起它是【往事】，不是指令。
    // ⚠️这一步转换就是「走得出去」。第一版把一个【瞬间】当【设定】每轮重发，
    //   等于每一轮在TA开口之前把TA按回门被推开的那一刻——她 2026-09-11 报的
    //   「出轨被TA捉奸在床一直人机八股得要死」就是这么来的，戏永远走不出第一拍。
    if (started && room.opening) lines.push("【这间房是从这儿开始的｜已经发生过的事，不是这一轮的指令】\n" + room.opening
      + "\n**它已经过去了。时间会往前走**：那一刻之后可以是吵起来、可以是谁都不说话、可以是TA转身走了、"
      + "也可以是几天以后在别的地方再碰上。接下来发生什么由这一轮真正发生的事决定，"
      + "别把场面按回那一刻反复重演，也不要每一轮都重新交代一遍它。");
    lines.push(c.schedule
      ? "【时间边界】本房已开启现实时间与行程，可按角色当地时间、现实钟和当前行程自然回应；若它与本房限定设定冲突，以本房设定为准。"
      : "【时间边界】本房未开启现实时间与行程；不要拿主时间线此刻几点、人在何处、下一段行程来约束本房。只以本房设定与本房已经发生的内容判断时间。",
      // ⚠️她 2026-09-28：房里聊几轮心声就不填了。原来这一句只说「不得改写主房」，
      //   跟下面写回边界那句「不改变共同状态」连着读，模型读成了「这房里状态字段不用填」。
      //   所以正面说清：照常每轮填，落在这间房自己的卡上。
      "【心声与状态】心声、心情、动作照常每轮填写，它们记在这间房自己的状态卡上，只在这间房里算数。");
    if (room.purpose) lines.push("【这间房想慢慢继续的事】" + room.purpose + "。它是这条分线的共同方向，不是每轮必须汇报的任务；相关时自然接着，不相关时正常聊天。");
    const alt = altOf(room);
    if (altTa(alt)) {
      lines.push("【你的小号】这间房里你用的是自己的一个小号" + (alt.ta.name ? "，网名「" + alt.ta.name + "」" : "") + "。"
        + (alt.ta.persona ? "小号上的你：" + alt.ta.persona + "。" : "")
        + (alt.revealedAt ? "你已经在这间房里亲口承认了这个号是你，她知道了。"
          : "对方面对的是这个号；你不确定她有没有看出来是你。藏到什么时候、要不要露馅，由你。要是你这一轮亲口承认这个号就是你，就在输出 JSON 里加一个字段 \"revealed\":true；没承认就别写。"));
    }
    if (altMe(alt)) {
      const o = opts || {}, nick = altName(room);
      lines.push("【小号】对方是用一个小号来找你的，网名「" + nick + "」。" + (alt.knows === "knows"
        ? "你一眼就认出来了：这个号后面是" + (o.realName ? "「" + o.realName + "」" : "你认识的那个人") + "。你装作不知道，陪她演；要不要点破、什么时候点破，由你。"
        : alt.knows === "hint"
          ? "你不知道这个号后面是谁。但对方的说话方式、小习惯，让你隐约想起一个熟悉的人——你可以起疑、试探，没有把握之前别一口咬定。"
          : "你不知道这个号后面是谁，就把对方当成网上刚认识的人；你自己的生活和身边的人照旧。")
        // 没认出来时她的真身原来一个字都不给（profile 整栏换成小号）——她坦白「是我」他都不知道是谁（群友 2026-10-20）。
        //   现在告诉他现实里有这么个人、叫什么，只是不知道这个号是她；她自己说破时他认得这个名字。
        + (alt.knows !== "knows" && o.realName ? "你现实里本来就认识「" + o.realName + "」——平时一直跟你聊天的就是她。你不知道这个号后面是不是她，别凭空往她身上猜；要是对方自己说出「我是" + o.realName + "」，你认得这个名字、知道她是谁，信不信、怎么反应照你的性子来。" : "")
        + (alt.unmaskedAt ? "这个号是你后来自己认出来的，已经当面说破了。" : "")
        + (alt.unmask && alt.knows !== "knows"
          ? "要是你真的确定认出了这个号后面是谁，并且这一轮当面说破，就在输出 JSON 里加一个字段 \"unmasked\":true；没说破就别写这个字段。"
          : ""));
    }
    lines.push("【认知边界】" + GROUPS.cognition.map(([k, label]) => label + (c[k] ? "可用" : "不可用")).join("；") + "。");
    if (allowedActions.length) lines.push("【本房可提议的活动】" + allowedActions.join("、") + "。只需在真的想做时自然开口，不要把它当作每轮任务，也不要假装界面已经打开。");
    if (a.study) {
      const ss = studySessionsFor(room.personId, room.id).slice(0, 6);
      lines.push("【一起学邀请规则】先看下面已有课程；主题相关时优先提议续上现有 session。没有合适旧课时，你可以先提出一个轻量课程想法（学什么、为什么此刻想一起学、建议从哪个小点开始），但不能声称已经建课或已经打开界面，必须等对方确认。\n" + (ss.length ? "已有课程：\n" + ss.map(s => "· sessionId=" + s.id + "｜" + (s.title || s.subject || "未命名") + "｜" + (s.subject || "")).join("\n") : "目前没有你参与的已有课程。"));
    }
    const scenarioOn = !!room.scenario;
    lines.push("【写回边界】" + (w.sharedState ? "本房可影响共同状态" : "主房那边的关系和好感不因本房变化") + "；" + (w.memoryCandidate ? "重要内容可经过既有闸进入记忆候选" : "本房内容不进入正式记忆或候选") + "；" + (w.mainSummary ? "离房时可以形成一份可追溯交接" : "不向主房生成交接") + "。");
    const mayReadMainDelta = room.syncMode === "follow" || (room.syncMode === "ask" && room.syncOnce);
    if (c.mainDelta && mayReadMainDelta && Array.isArray(mainMessages)) {
      const since = Number(room.mainCursorTs || room.createdAt || 0);
      const delta = mainMessages.filter(m => Number(m.ts || 0) > since && (m.role === "user" || m.role === "assistant") && m.content).slice(-16);
      if (delta.length) lines.push("【主房后来发生的事｜只作参考，不是本房新消息】\n" + delta.map(m => (m.role === "user" ? "对方" : "你") + "：" + String(m.content).slice(0, 300)).join("\n"));
    }
    // 必须压在整份本轮任务的最后。设定负责校准分线，认知/写回权限仍由 Lisa 自由混搭。
    // ⚠️v66.80 拆成两半（她 2026-09-11 报「困在一个 state 出不来」）：
    //   【底子】＝三天之后还成立的那些（TA 17 岁 / 你们是师生 / TA还不认识你）→ 每轮发，对的；
    //   【开场】＝一个瞬间（门被推开的那一刻）→ 只第一轮当指令发，之后转成往事（见上面那一段）。
    //   判据一句：**这句话三天之后还成立吗？**
    // ⚠️底子不在这儿了（她 2026-09-29）：它原来压在整份任务的最末、标着「本房内优先级最高」，
    //   TA 就每轮都在演里面那几个词，演成一张标签。现在走 scenarioSetting → ctx.sceneSetting，
    //   由 buildBundle 挨着人设放（线上、线下、通话一起），说法在 engine.js 的 sceneSettingBlock 一处。
    // 第一轮：开场就是此刻正在发生的事，压在最后。
    if (!started && room.opening) lines.push("【这一房的开场｜就是此刻正在发生的事】\n" + room.opening
      + "\n从这个场面开始写你的第一反应——不要先总结它、不要复述它、也不要把它当成一段背景介绍。"
      + "**这一刻之后这场戏就要往下走了**，它不是一个要反复回到的定格。");
    return "\n\n" + lines.join("\n");
  }
  // ── 一间房里放好几本书（她 2026-09-12 点头）──────────────────────────
  //
  // 她当场问的那一句就是这件事的全部难点：
  //   「讨论了 a 然后发 b 把 a 上下文冲掉了再想聊 a 咋算」
  //
  // ⚠️得把「上下文」拆成两半看，因为这两半的命运完全不一样：
  //   · 【a 的设定和前情】没被冲掉，也冲不掉——那一份是每一轮从 a 自己身上**现拼**的
  //     （地基／设定卡／伏笔盒／每章锚点／最后一章的结尾），不是一点点攒起来的。
  //     换回 a，它就原样长回来，一个字不少。这一半她不用担心。
  //   · 【你们商量过的走向】才是真会串的那一半：roomTalkOf 取的是「最近 14 条」，
  //     不分书。聊完 b 再让TA写 a 的下一章，TA手上那份「我们说好的」会是 b 的。
  //
  // 所以这一层只做一件事：**把房里每一条消息判给它当时那本书**，
  // 只把【当前这本】名下的那几段交出去。判据一句话：
  //   **这条消息之前，最后一次提到的是哪一本，它就归哪一本。**
  // 换书本身也算一次「提到」（带时间戳），所以换回 a 之后新说的话归 a，
  // 而换书**之前**那一段聊 a 的话照样还在 a 名下——这正是她问的那种情况：
  // 聊过的不会因为中间插了一本 b 就丢掉。
  //
  // ⚠️只认卡上带的 ficId：正文里提一句书名不算。猜错比不猜更难查。
  const ROOM_FIC_CAP = 8;
  // 待写入口只认这本书最后一次邀请/交稿；重进房间也从原消息恢复。
  function pendingFicInvite(messages, ficId) {
    if (!ficId) return null;
    for (let i = (messages || []).length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m || m.recalled || m.pending || String(m.ficId || "") !== String(ficId)) continue;
      if (m.kind === "ficdone") return null;
      if (m.kind === "ficinvite") return m;
    }
    return null;
  }
  function ficMarks(messages, pick) {
    const marks = [];
    (messages || []).forEach(function (m) {
      const id = m && String(m.ficId || "").trim();
      if (id) marks.push({ ts: Number((m && m.ts) || 0), id: id, title: String((m && m.ficTitle) || "").slice(0, 40) });
    });
    if (pick && pick.id) marks.push({ ts: Number(pick.ts) || 0, id: String(pick.id).trim(), title: String(pick.title || "").slice(0, 40) });
    // ⚠️稳定排序：同一毫秒里「她刚挑的那本」要排在卡后面，不然点了换书没反应。
    //   靠的就是【她那一条永远最后 push 进来】＋按原始下标兜底，不另加一个比较
    //   （加了也是死的——写这一版时试过，删掉它一条测试都不红）。
    return marks.map(function (x, i) { return [x, i]; })
      .sort(function (a, b) { return (a[0].ts - b[0].ts) || (a[1] - b[1]); })
      .map(function (x) { return x[0]; });
  }
  // 房↔文那根线的【反向】：这一篇是在哪间房里发生的（她 2026-09-12 点名要先补的那根线）。
  // ⚠️不另存一份「文→房」的表。房里那几张卡本来就是这件事的真相——ficMarks 认的就是
  //   消息上的 ficId，onFileChapter 放进去的那张 ficshare 带着它，房里那张 ficinvite 也带着它。
  //   另存一份就是又一处要同步的地方（施工规则/one-public-mechanism.md）。
  // ⚠️同一篇进过好几间房时，认【最近一次进的那间】：这一章刚在哪儿聊过，它就发生在哪儿。
  // getChat(chatKey) 由调用方给（聊天记录在 app 那头），这一层只管认。
  function roomOfFic(personId, ficId, getChat) {
    const pid = String(personId == null ? "" : personId);
    const fid = String(ficId == null ? "" : ficId).trim();
    if (!pid || !fid || typeof getChat !== "function") return null;
    let best = null;
    list(pid).forEach(function (r) {
      if (!r || r.main) return;
      const msgs = getChat(chatKey(pid, r.id)) || [];
      let ts = 0;
      (Array.isArray(msgs) ? msgs : []).forEach(function (m) {
        if (m && String(m.ficId == null ? "" : m.ficId).trim() === fid) ts = Math.max(ts, Number(m.ts) || 0);
      });
      if (!ts) return;
      if (!best || ts > best.ts) best = { roomId: r.id, personId: pid, name: String(r.name || ""), ts: ts };
    });
    return best;
  }
  // 现在在聊哪一本：最后一个标记说了算（她刚挑的，或者刚放进来的那张卡）
  function currentFicId(messages, pick) {
    const marks = ficMarks(messages, pick);
    return marks.length ? marks[marks.length - 1].id : "";
  }
  // 这间房里放过哪几本（最近的在前），给「换书」那张单子用
  function roomFicList(messages, pick) {
    const out = [], seen = {};
    const marks = ficMarks(messages, pick);
    for (let i = marks.length - 1; i >= 0 && out.length < ROOM_FIC_CAP; i--) {
      const m = marks[i];
      if (!m.id || seen[m.id]) { if (m.id && m.title && !titleOf(out, m.id)) fillTitle(out, m.id, m.title); continue; }
      seen[m.id] = 1;
      out.push({ id: m.id, title: m.title || "" });
    }
    return out;
  }
  function titleOf(list, id) { const r = list.filter(function (x) { return x.id === id; })[0]; return r ? r.title : ""; }
  function fillTitle(list, id, title) { list.forEach(function (x) { if (x.id === id && !x.title) x.title = title; }); }
  // 跟 messages 等长的一张表：每一条当时在聊哪一本（没有就是空串）
  // ⚠️要求 messages 按时间升序——聊天数组本来就是往后追加的。
  function ficTrack(messages, pick) {
    const marks = ficMarks(messages, pick);
    let mi = 0, cur = "";
    return (messages || []).map(function (m) {
      const ts = Number((m && m.ts) || 0);
      while (mi < marks.length && marks[mi].ts <= ts) { cur = marks[mi].id; mi++; }
      return cur;
    });
  }

  return { readSummaries, ALT_KNOWS, altReveal, altOf, altHidesMe, altShowsMe, altTaFace, altProfile, altName, altCallName, altUnmask, canRead, allowsField, allows, visibleText, resumeLines, prepareStart, memCutoff, memBefore, memOnly, commitStart, messagesAfterClear, resetAfterClear, doorLine, STORAGE_KEY, SUMMARY_KEY, MAIN_ID, GROUPS, PRESETS, CTX_GATE, gateCtx, ROOM_SUM_THRESH, ROOM_SUM_BUFFER, ROOM_DIGEST_CAP, ROOM_DIGEST_MIN, ROOM_DIGEST_MAX, ROOM_DIGEST_STEP, digestCapOf, digestDue, digestMerge, MEM_KEY, memList, memCount, memAdd, memUpdate, memRemove, memDropRoom, memRecall, memAll, memAllIds, mainRoom, normalize, list, get, save, create, remove, chatKey, isSideKey, personFromKey, hydrateChats, readSummaries, addSummary, listSummaries, studySessionsFor, studyCounts, roomCounts, readBooksFor, canWrite, prompt, scenarioSetting,
    ROOM_FIC_CAP, pendingFicInvite, ficMarks, currentFicId, roomFicList, roomOfFic, ficTrack };
});
