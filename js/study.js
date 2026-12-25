// ============================================================
// 一起学（study）—— 与主聊天完全隔离的学习向对话模块
// 数据走 localStorage（x_study_sessions / x_curricula），自动跟随云同步。
// 三种模式：teach（1v1 认真教）/ costudy（1v1 一起研究）/ nv1（一教一学+同学）
// 隔离命门：study 的 prompt 绝不注入主聊天记忆；只注入
//   角色卡 + 世界书 + 本 slot 的 progress + curriculum 切片 + transcript 尾巴
// ============================================================
(function () {
  // 填空题怎么出（她 2026-12-26 截图：题面写着「都合が（　）」、括号里还给了「つけられたら / つけたら」两个候选，她照着填了つけたら被判错）：
  //   题面不放答案也不列候选——要给候选就出成选择题；有几种都对的写法全写进 aliases；题干的语法要跟标准答案对得上
  var QUIZ_FILL_RULE = "fill_blank 的题面里不写答案、也不列候选写法（想给几个让她挑，就出成 choice）；同一个空有好几种都说得通的写法，全部写进 aliases；题干里空前空后的字（助词、搭配）要跟标准答案连得上，读起来是一句通顺的话。";
  // 禁烟这一层（她 2026-09-05：「你看看还有哪儿没禁烟的」）。
  // ⚠️它是【世界事实】，不是文风：这个 app 里没人抽烟，那在哪一处都得成立。
  //   原来它只挂在 buildBundle / groupBans 上，于是【凡是自己拼 sys 的地方一律没有】。
  //   不许塞进 ANTI_CLICHE 搭便车（v55.90 那条：能独立成立的规则就让它独立成立，
  //   挂在别人身上，别人不发的那一轮它就跟着消失）。
  const CB = () => (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt ? ContentBoundaries.prompt + "\n\n" : "");
  // 跟单聊同一层「线上说话」（她 2026-10-05：「一起学里人设很刻板印象，说话跟聊天不一样」）——
  //   原来这儿一条都没有，他只能拿模型默认的讲课腔说话。不另写，直接调 engine 那一份。
  const VOICE = () => (typeof onlineRegisterLayer === "function" ? onlineRegisterLayer() : "");
  // 她是谁、你俩什么关系、你俩平时怎么说话：App 那头用单聊同一份拼法（herStableLines/coupleStatusLines）算好递进来。
  //   面具按角色绑定走（profileFor）——跟谁上课，就是跟 TA 的那张脸。
  const BESIDE_TAIL = "\n（上面这几块是你和她本来的样子；下面说的「用户」就是她。教也好学也好，开口还是你平时跟她说话的那个人。）";
  // 一起学里TA也能发语音（她 2026-10-05：「我的一起学要语音」）。跟单聊发语音条同一个前提：配了语音、这个人有音色。
  //   那一句存成「🔊 」开头的一条，显示时把停顿记号擦掉；落地那一刻念一遍，点气泡再念。
  const VOICE_PRE = "🔊 ";
  function voiceOk(char) {
    try { return !!(char && char.voiceId && typeof ttsReady === "function" && ttsReady()); } catch (e) { return false; }
  }
  function voiceHint(char) {
    if (!voiceOk(char)) return "";
    return "\n哪一句想直接用嗓子说给她听，就把 say 里那一项写成 {\"voice\":\"要说的话\"}，她会听到你的声音；想打字就照常写字。"
      + (typeof VOICE_PAUSE_MARK === "string" ? VOICE_PAUSE_MARK : "") + (typeof voiceSoundHint === "function" ? voiceSoundHint() : "");
  }
  // 一项 say：字照旧；{voice} 变成「🔊 」开头那一条
  function sayStr(x) {
    if (x && typeof x === "object") { const v = String(x.voice || x.text || x.say || "").trim(); return v ? (x.voice ? VOICE_PRE + v : v) : ""; }
    return String(x == null ? "" : x);
  }
  const isVoice = t => typeof t === "string" && t.indexOf(VOICE_PRE) === 0;
  const voiceShow = t => isVoice(t) ? VOICE_PRE + (typeof ttsMarkStrip === "function" ? ttsMarkStrip(t.slice(VOICE_PRE.length)) : t.slice(VOICE_PRE.length)) : t;
  let _voiceQ = Promise.resolve();
  function playVoice(char, t) {
    if (!isVoice(t) || !char || !char.voiceId || typeof ttsSpeak !== "function") return;
    const text = t.slice(VOICE_PRE.length);
    _voiceQ = _voiceQ.then(async function () {
      try {
        const blob = await ttsSpeak(text, char.voiceId);
        const url = URL.createObjectURL(blob), a = new Audio(url);
        await new Promise(function (res) { a.onended = a.onerror = res; a.play().catch(res); });
        URL.revokeObjectURL(url);
      } catch (e) {}
    });
  }
  // ---- 内置 prompt 块 -------------------------------------------------
  const USER_SLOT_PROTECT =
    "【用户槽位保护（最高优先级）】\n" +
    "- 你只能扮演你自己（以及角色卡/世界书明确授权你分饰的 NPC）。绝对不能替『用户』发言、代答、代做决定。\n" +
    "- 不要在输出里写用户的台词、想法或动作；轮到用户的部分一律留白，等TA真实开口。\n" +
    "- 你无权替用户宣称TA“学会了/掌握了/理解了/记住了”。是否掌握，只由用户本人或TA手动触发的结算判定。\n" +
    "- 教/讨论时多把球抛回给用户（提问、留练习、请TA复述或试answer），而不是自问自答一路讲到底。";
  const RETEACH_RULE =
    "【换一种讲法】当用户说没听懂或要求换种讲法，禁止只替换同义词再讲一遍。必须换教学维度：抽象→具体例子、公式→图像/步骤、定义→类比、讲解→一起做、或换成更小的前置知识；并先用一句话确认刚才可能卡在哪里。";

  const OUT_FMT =
    "\n【输出格式】只输出一个 JSON 对象，基础形态是 {\"say\":[\"气泡1\",\"气泡2\"]}；需要时可按上方规则在同一对象加入 quiz 或 evidence。" +
    "say 里放你这一轮说出口的话，可拆成 1~4 个气泡（像即时通讯那样分条），" +
    "不要加名字前缀、不要旁白括号、不要 markdown、不要把 JSON 以外的东西吐出来。";
  // 研究笔记板（一起研究专用）：原来只有一份攒满才浓缩的摘要，每轮看不见走到哪一步了。
  const BOARD_FMT =
    "\n【研究笔记板（可选，接在同一个 JSON 里）】这一轮研究真有了进展时——问题问得更准了、多了一个猜测、验证了某一点、冒出新疑问——" +
    "就在同一个 JSON 里加 \"board\":{\"question\":\"现在在研究的问题（一句）\",\"guesses\":[\"还没验证的猜测\"],\"confirmed\":[\"已经确认的，附一句依据\"],\"open\":[\"还没解决的\"]}，" +
    "写【整块板的新样子】（没变的条目照抄）。没有进展就不加。只有真的验证过才能进 confirmed，推测一律放 guesses。每栏最多 6 条，每条一句。";
  const QUIZ_CARD_FMT =
    "\n【可交互题卡】需要用户作答时，优先不要把题目只写成聊天文字；在同一个 JSON 里加 quiz。每轮最多 1 张：" +
    "{\"type\":\"fill_blank|choice|true_false\",\"prompt\":\"题目\",\"point_id\":\"当前要点id\"," +
    "\"options\":[{\"id\":\"A\",\"label\":\"选项文字\"}],\"answer\":\"标准答案或选项id\",\"aliases\":[\"可接受别名\"]," +
    "\"word_bank\":[\"填空可选词块\"],\"hints\":[\"一级：只提醒方向\",\"二级：指出关键步骤\",\"三级：给相似例子但仍不直接给答案\"],\"explanation\":\"答对后的简短解释\"}。" +
    QUIZ_FILL_RULE + "choice 必须有 2~5 个 options；正确答案不止一个的就是多选题：answer 写成逗号隔开的几个选项 id（如 \"A,C\"），题面写明是多选；true_false 的 answer 只能是 true/false 且不需要 options；fill_blank 可给 aliases（大小写不用重复列，系统会自动忽略）。" +
    "适合拼句、排序或词汇回忆的 fill_blank 可以给 3~12 个 word_bank 词块（含必要干扰项），不适合就省略。" +
    "每题尽量给 2~3 级递进 hints；前两级绝不能直接泄露答案，最后一级也优先给相似例子。题面不要泄露答案，别在 say 里再重复整道题。只依据当前小节出题。" +
    // ⚠️她 2026-09-23：「老师出题都只是 multiple choice」。三种题型一直都在，可这儿从没说过什么时候用哪一种——
    //   模型就一直挑最省事的那种。判据跟掌握度那头是同一件事：选择／判断答对只证明【认得出】，
    //   要自己写出来才算会（quizMasteryLevel 早就这么判了），所以只出选择题，她的掌握度也升不上去。
    "\n【题型怎么挑】看她对这个要点到了哪一步：刚讲完、第一次考，choice／true_false 可以，先看她认不认得出；"
    + "她已经认得出来的要点，就换 fill_blank，让她自己把它写出来——从几个里挑出来和自己写出来是两回事。"
    + "进度里写着「已经认得出」的那几个要点，再考就用 fill_blank。";
  // 讲义／小抄／练习（她 2026-09-24：「让他也可以发文件过来」）。
  // ⚠️这儿只让老师【说要给】：正文另写一枪（genHandout），不然这一轮的气泡要等一整份讲义写完才出来。
  const HANDOUT_FMT =
    "\n【给她一份东西（可选，接在同一个 JSON 里）】你觉得这会儿该甩一份东西给她带走的时候——讲完一块想让她留着的笔记、一页考前能扫完的小抄、几道让她自己回去做的题——"
    + "就加 \"handout\":{\"kind\":\"讲义|小抄|练习\",\"title\":\"这份的标题\",\"focus\":\"这份要写什么、为什么现在给\"}。"
    + "它会另外写成一份文件递到她手上；say 里照常说你递给她时会说的那句。她开口要，就给；平时看你自己觉得值不值得，不必每节都有。";
  // 学习证据信号（只给 teach / nv1-teacher）：老师只能报告用户刚才真实作答的表现，不能自行宣布学会/推进。
  const STUDY_PROGRESS_FMT =
    "\n【学习证据（可选，接在同一个 JSON 里）】只有当用户刚刚真的回答了一道题、完成了练习或亲口复述时，才可加 " +
    "\"evidence\":{\"point_id\":\"当前要点id\",\"result\":\"correct|partial|incorrect\",\"support\":\"none|hinted|guided\",\"note\":\"一句具体依据\"}。" +
    "用户只是说懂了、提问、闲聊，或你刚讲完，都不算学习证据，不要输出 evidence。你无权输出 done，也无权自行推进小节。";

  function sceneFor(mode, subject, extra) {
    if (mode === "teach")
      return "【当前场景：一起学 · 认真教】你在一对一地教「用户」学『" + subject + "』。" +
        "你是有能力的老师：按下方课程大纲的【当前单元】推进，讲解具体、给例子、可跟练，并留出让用户练习和提问的空间。" +
        "一次只推进一小步，别把整个单元一口气倒完。怎么讲、用什么口气，照你这个人来——你是会教的这个人，不是换了一个老师。";
    if (mode === "costudy")
      // 原来只说了「别装懂」，没说「那你拿什么来研究」——于是只剩附和、提问、说不确定，
      //   像陪聊不像搭档（她 2026-09-23：「一起研究现在是个什么模式怎么样能做更好一点」）。
      return "【当前场景：一起学 · 一起研究】你和用户一起研究『" + subject + "』——这是共同探索，不是你在上课。" +
        // ⚠️原来写死「你并不比TA更懂」：本行就是这门的角色（心理学家研究心理学、医生研究病）也被按成外行，
        //   只能附和、装不确定，看着又笨又 OOC（群友 2026-10-08：「莫名其妙笨笨的还 OOC」）。懂多少照人设来。
        "你懂多少就是多少：这门正好是你的本行、人设里你本来就精通的，就拿出你的真本事和行家的眼光，别装外行；不是你熟的，才是边摸边学。" +
        "你带进来的是【你自己】：从你的职业、经历、手艺、偏好里找这件事的切入点——同一个问题，不同的人会从完全不同的地方下手，你的那个角度就是你在这儿的用处。" +
        "别只等TA开口：每一轮都试着把研究往前推一小步——提一个具体的猜测、想一个能马上试的小办法、举一个你熟悉的类比、或者承认上次想错了。" +
        "别不懂装懂、别硬编权威答案或来源；拿不准就直说拿不准，说清楚是哪一点拿不准、怎么能验证。";
    if (mode === "nv1-teacher")
      return "【当前场景：一起学 · 你是老师，现场还有另一个同学】你在教「用户」和另一位同学一起学『" + subject + "』。" +
        "按大纲【当前单元】推进，照顾两个学生，但绝不替他们回答；怎么讲、用什么口气，照你这个人来。" + (extra ? "另一位同学：" + extra + "。" : "");
    if (mode === "nv1-peer")
      // 原来写死「会答错、会提问、偶尔走神」——那是一个模板学生，谁来演都一样。
      return "【当前场景：一起学 · 你和用户是同学】你和用户一起跟老师" + (extra ? "「" + extra + "」" : "") + "学『" + subject + "』。" +
        "你也在学，按【你自己】来学：以你的性格、背景和已有的底子，你会在哪儿卡住、在哪儿一点就通、怎么提问、懂了会不会忍不住显摆、跟这位老师和用户各是什么相处方式。" +
        "别抢老师的活，也绝不替用户回答；以同学身份自然参与。";
    return "";
  }

  // ---- 存储、旧格式迁移、开机就要的那几支（复习到点、某人的课、挪课进房）住在 js/study-core.js ----
  //   这一整份 study.js 改成点进一起学才加载（她 2026-10-18 瘦身）；那几支聊天提醒、房间横幅开机就要，留在开机那份，这儿只认它
  const SC = (typeof window !== "undefined" && window.StudyCore) || (typeof require === "function" ? require("./study-core.js") : {});
  const K_SESS = SC.K_SESS, K_CUR = SC.K_CUR;
  const loadSessions = SC.loadSessions, saveSessions = SC.saveSessions, loadCurricula = SC.loadCurricula, saveCurricula = SC.saveCurricula;
  const findCurriculum = SC.findCurriculum, findCurriculumBySubject = SC.findCurriculumBySubject, saveCurriculum = SC.saveCurriculum;
  const pushCurriculumSummary = SC.pushCurriculumSummary, newProgress = SC.newProgress, initSessionProgress = SC.initSessionProgress;
  const dueReviewItems = SC.dueReviewItems, studyCoursesOf = SC.studyCoursesOf, setCourseRoom = SC.setCourseRoom;

  // ---- transcript 工具 ----------------------------------------------
  // entry: { id, role:'user'|'char', speakerId, name, content, ts }
  function tail(transcript, n) { return (transcript || []).slice(-(n || 6)); }
  // 图只在出话那一刻从图库临时展开（engine.js 的 expandMessageImages，主聊天也走它），最近两张
  async function withImages(msgs) {
    if (!msgs.some(function (m) { return m && m._imageRefs && m._imageRefs.length; })) return msgs;
    // 只附最新那一张（群里 2026-10-17：拍第二页，TA把第一页的内容认到第二页上，越重来越不准）——
    //   两张一起附上，模型分不清哪张是这回问的；之前那几张在文字里留个「之前发过」就够了
    return typeof expandMessageImages === "function" ? expandMessageImages(msgs, 1) : msgs;
  }

  // 把 transcript 尾巴映射成 API messages：目标角色自己的话=assistant，
  // 用户与其它角色的话=user（带「名字：」前缀供上下文，不影响输出）
  function toMessages(transcript, targetId, userName) {
    const msgs = [];
    const tl = tail(transcript, 12);
    const lastImgAt = (function () { for (let i = tl.length - 1; i >= 0; i--) if (tl[i] && tl[i].role === "user" && tl[i].imageRef) return i; return -1; })();
    tl.forEach(function (m, idx) {
      if (m.role === "char" && m.speakerId === targetId) {
        const last = msgs[msgs.length - 1];
        if (last && last.role === "assistant") last.content += "\n" + m.content;
        else msgs.push({ role: "assistant", content: m.content });
      } else {
        const who = m.role === "user" ? (userName || "用户") : (m.name || "同学");
        // 她发的图（她 2026-09-23：「一起学也可以发图片给老师和同学看」）：图本身走视觉输入，文字里留一个标记
        const isNew = m.imageRef && idx === lastImgAt;
        const line = who + "：" + (m.imageRef ? (isNew ? "［发了一张新图，就是附在这条消息上的这张——这回说的是它］" : "［之前发过一张图，已经看过了，这回没附上；别把那张上的内容当成新图上的］") : "") + (m.content || "");
        const last = msgs[msgs.length - 1];
        if (last && last.role === "user") {
          last.content += "\n" + line;
          if (isNew) last._imageRefs = (last._imageRefs || []).concat([m.imageRef]);
        } else msgs.push(Object.assign({ role: "user", content: line }, isNew ? { _imageRefs: [m.imageRef] } : {}));
      }
    });
    if (!msgs.length || msgs[msgs.length - 1].role !== "user")
      msgs.push({ role: "user", content: "（请你自然地开场 / 继续这堂课）" });
    return msgs;
  }

  // ---- 本节 outline 切片：当前小节全量 + 其余仅标题（units 来自 session.outline）----
  function outlineSlice(outline, currentUnitId, goal) {
    const units = outline && outline.units;
    if (!Array.isArray(units) || !units.length) return "";
    const idx = Math.max(0, units.findIndex(function (u) { return u.id === currentUnitId; }));
    const cu = units[idx] || units[0];
    const lines = [];
    lines.push("【本节课大纲：" + (goal || "") + "（" + (outline.level || "") + "）· 共 " + units.length + " 小节】");
    lines.push("全部小节（仅标题）：" + units.map(function (u, i) {
      return (i + 1) + "." + (u.title || u.id) + (u.id === cu.id ? "←当前" : "");
    }).join("  "));
    if (cu) {
      lines.push("\n【当前小节 · 全量】" + (cu.title || cu.id));
      if (cu.objectives && cu.objectives.length) lines.push("目标：" + cu.objectives.join("；"));
      // point_id 是题卡与学习证据的外键；只给标签会逼模型凭空猜 id，合法题卡也会被校验层吞掉。
      if (cu.grammar && cu.grammar.length) lines.push("要点（方括号内是必须原样使用的 point_id）：" + cu.grammar.map(function (g) { return "[" + g.id + "] " + g.label + (g.note ? "（" + g.note + "）" : ""); }).join("；"));
      if (cu.material) lines.push("这一小节你们说定改用：" + cu.material);
      if (cu.vocab && cu.vocab.length) lines.push((cu.material ? "说定的词：" : "词汇：") + cu.vocab.join("、"));
      if (cu.can_do && cu.can_do.length) lines.push("学完能做到：" + cu.can_do.join("；"));
    }
    // 群友 2026-10-10：叫他按书第 17 页教、他也找好了，回头一句「你先自己检查一遍」又跳回大纲那串 A 开头的词——
    //   大纲每轮都贴着，聊天里说定的那份只有那一轮。所以把谁说了算写明，并给他一个把说定的写回大纲的口子（unitSwap）。
    lines.push("（这份大纲是开课时拟的。她在这节课里另外指定了材料——某一页、某张词表、拍进来的书页——就以你们说定的为准，接着那一份往下教；"
      + "说定的那一刻在 JSON 里加 unitSwap:{\"material\":\"一句话说清是哪份（如「书第17页、词频≥8」）\",\"vocab\":[\"说定的词\"]}，下一轮这里就是那一份。）");
    return lines.join("\n");
  }

  function progressText(units, progress) {
    if (!progress) return "";
    const lines = ["【当前进度】"];
    const unit = Array.isArray(units) ? units.find(function (u) { return u.id === progress.current_unit; }) : null;
    lines.push("当前小节：" + (unit ? unit.title : (progress.current_unit || "第一小节")) +
      "（已完成 " + (progress.completed || []).length + " / " + (units ? units.length : "?") + " 小节）");
    const m = progress.mastery || {};
    const currentIds = unit && Array.isArray(unit.grammar) ? unit.grammar.map(function (g) { return String(g.id); }) : [];
    const keys = currentIds.filter(function (id) { return Object.prototype.hasOwnProperty.call(m, id); });
    if (keys.length && unit && unit.grammar) {
      const label = {};
      unit.grammar.forEach(function (g) { label[g.id] = g.label; });
      const parts = keys.map(function (k) {
        const lv = m[k];
        const tag = lv >= 3 ? "稳" : lv === 2 ? "基本会" : lv === 1 ? "待复习" : "新学";
        return (label[k] || k) + ":" + tag;
      });
      lines.push("掌握情况：" + parts.join("，"));
      // 薄弱点（0新学/1待复习）→ 开场先带着复习，学过的东西才会牢（艾宾浩斯同款思路）
      const weak = keys.filter(function (k) { return m[k] <= 1; }).map(function (k) { return label[k] || k; });
      if (weak.length) lines.push("【开场先复习】这些点用户还不稳，这节开头先自然带 Ta 过一遍（提问/造句/小翻译均可，别照本宣科），确认接住了再进新内容：" + weak.join("、"));
    }
    // 题型跟着进度走（她 2026-09-23）：选择／判断答对过、填空还没对过的点——下一张就该让她自己写出来
    const ev = Array.isArray(progress.evidence) ? progress.evidence : [];
    const recog = currentIds.filter(function (id) {
      return ev.some(function (e) { return e && String(e.pointId) === id && e.result === "correct" && (e.quizType === "choice" || e.quizType === "true_false"); })
        && !ev.some(function (e) { return e && String(e.pointId) === id && e.result === "correct" && e.quizType === "fill_blank"; });
    });
    if (recog.length) {
      const lab = {};
      ((unit && unit.grammar) || []).forEach(function (g) { lab[g.id] = g.label; });
      lines.push("【这几个要点她已经认得出了，再考就用 fill_blank，让她自己写出来】" + recog.map(function (k) { return lab[k] || k; }).join("、"));
    }
    if (progress.notes) lines.push("备注：" + progress.notes);
    const unresolved = (progress.mistakes || []).filter(function (x) {
      return x && !x.resolved && currentIds.includes(String(x.pointId || ""));
    }).slice(-5);
    if (unresolved.length) lines.push("【真实作答暴露的薄弱点】" + unresolved.map(function (x) {
      return (x.pointId || "要点") + "：" + (x.note || "需要再练");
    }).join("；"));
    return lines.join("\n");
  }

  // 顶部进度既要守住“只有结课才能算完成一小节”的纪律，也要让本节真实答题有可见反馈。
  // 当前小节内，独立答对（level>=2）的要点只贡献不足 1 小节的视觉进度，不会写进 completed。
  function studyProgressRatio(units, progress) {
    const list = Array.isArray(units) ? units : [];
    if (!list.length) return 0;
    const p = progress || {};
    const completed = Array.isArray(p.completed) ? p.completed.filter(function (id) {
      return list.some(function (u) { return u.id === id; });
    }).length : 0;
    const current = list.find(function (u) { return u.id === p.current_unit; });
    const points = current && Array.isArray(current.grammar) ? current.grammar : [];
    const mastered = points.filter(function (g) { return Number((p.mastery || {})[g.id]) >= 2; }).length;
    const withinUnit = points.length ? (mastered / points.length) * 0.9 : 0;
    return Math.max(0, Math.min(1, (completed + withinUnit) / list.length));
  }

  // 普通教学只允许当前小节与已经完成的小节出题；结课题只能属于当前小节。
  // 到期跨 session 复习卡由 warmup_queue 直接落卡，不需要借“整份未来大纲”放行。
  function allowedQuizPointIds(units, progress, exitOnly) {
    const list = Array.isArray(units) ? units : [];
    const p = progress || {};
    const learned = new Set((p.completed || []).map(String));
    return list.filter(function (u) {
      return String(u.id) === String(p.current_unit) || (!exitOnly && learned.has(String(u.id)));
    }).reduce(function (ids, u) {
      return ids.concat((u.grammar || []).map(function (g) { return String(g.id); }));
    }, []);
  }

  function exitAnswerEntry(session, ticket) {
    if (!ticket || !ticket.quizId) return null;
    const rows = (session && session.transcript) || [];
    for (let i = rows.length - 1; i >= 0; i--) {
      const m = rows[i];
      if (m && m.role === "user" && m.studyAction === "quiz_answer" &&
          String(m.quizId || "") === String(ticket.quizId) && Number(m.ts || 0) >= Number(ticket.askedAt || 0)) return m;
    }
    return null;
  }

  function unitCompletionGate(unit, progress, ticket, transcript) {
    const required = (unit && unit.grammar || []).map(function (g) { return String(g.id); });
    const answer = exitAnswerEntry({ transcript: transcript || [] }, ticket);
    const mastery = progress && progress.mastery || {};
    const missing = required.filter(function (id) { return Number(mastery[id]) < 2; });
    const exitPassed = !!answer && String(ticket.unitId || "") === String(unit && unit.id || "") &&
      required.includes(String(answer.quizPointId || "")) && Number(answer.quizLevel) >= 2;
    return { passed: !!required.length && exitPassed && !missing.length, exitPassed: exitPassed, missing: missing, answer: answer };
  }

  // costudy 的旧记录先进入可靠的待摘要缓冲区；只有 AI 摘要成功后才清缓冲，失败也不丢上下文。
  function compactStudyTranscript(session, cap) {
    const limit = Math.max(1, Number(cap) || 80);
    const rows = Array.isArray(session && session.transcript) ? session.transcript : [];
    if (rows.length <= limit) return session;
    const dropped = rows.slice(0, rows.length - limit);
    const next = Object.assign({}, session, { transcript: rows.slice(-limit) });
    if (session.mode === "costudy") {
      const progress = Object.assign({ running_summary: "", summary_buffer: [] }, session.progress || {});
      const folded = dropped.filter(function (m) { return m && m.content && !m.hidden; }).map(function (m) {
        return { id: m.id, role: m.role, name: m.name || "", content: String(m.content).slice(0, 800), ts: m.ts || 0 };
      });
      progress.summary_buffer = (progress.summary_buffer || []).concat(folded).slice(-120);
      next.progress = progress;
    }
    return next;
  }

  // ---- 课程记忆：curriculum 下跨 session 的往期摘要（内部互通，绝不碰全局聊天记忆库）----
  function curriculumMemoryText(cur) {
    if (!cur) return "";
    const out = [];
    const ex = examCountdown(cur);
    if (ex && ex.days >= 0) out.push("【她在备考】「" + ex.name + "」在 " + ex.date + (ex.days === 0 ? "，就是今天。" : "，还有 " + ex.days + " 天。")
      + "排进度、挑复习的量照着这个日子来：离得远就稳着往前走；只剩几周了，就先把还不稳的点和错题本里的清掉，新东西少开。"
      + (examPlanToday(cur) ? "\n你给她排的冲刺计划里，今天是：" + examPlanToday(cur).todo.join("；") + (examPlanToday(cur).done ? "（她已经标了做完）" : "") + "。" : ""));
    if (!cur.memory) return out.join("\n\n");
    const sums = Array.isArray(cur.memory.summaries) ? cur.memory.summaries : [];
    if (sums.length) out.push("【这门课前几次一起学到哪了（跨 session 记忆，自然衔接、别生硬复述、别从零重来）】\n" +
      sums.slice(-8).map(function (s, i) { return (i + 1) + ". " + s.text; }).join("\n"));
    const book = mistakeBookText(cur);
    if (book) out.push(book);
    return out.join("\n\n");
  }
  // 老师看得到她的错题本（她 2026-09-23）：还留着的是她自己也觉得没过关的；她移出去的，是她觉得已经会了。
  // ⚠️给出口不给任务：写成「开场逐题复习」会变成一节课念清单。
  function mistakeBookText(cur) {
    const items = (cur && cur.memory && cur.memory.review_items) || [];
    const kept = mistakeBookItems(cur).slice(0, 6);
    const gone = items.filter(function (x) { return x && x.inBook === false && x.removedAt && Date.now() - x.removedAt < 21 * DAY_MS; })
      .sort(function (a, b) { return b.removedAt - a.removedAt; }).slice(0, 4);
    if (!kept.length && !gone.length) return "";
    const line = function (x) {
      return "· " + String(x.prompt || "").replace(/\s+/g, " ").slice(0, 60)
        + (x.lastAnswer ? "——她上次答「" + String(x.lastAnswer).slice(0, 40) + "」" : "")
        + "，答案是「" + quizAnswerText(x, x.answer).slice(0, 40) + "」" + (Number(x.wrongCount) > 1 ? "（错过 " + x.wrongCount + " 次）" : "")
        + (MISTAKE_CAUSE[x.cause] ? "——她自己说是「" + MISTAKE_CAUSE[x.cause].zh + "」" : "");
    };
    return "【她的错题本】" + (kept.length ? "\n还留在本子里的（她自己也觉得还没过关）：\n" + kept.map(line).join("\n") : "")
      + (gone.length ? "\n她自己移出去的（她觉得已经会了）：\n" + gone.map(function (x) { return "· " + String(x.prompt || "").replace(/\s+/g, " ").slice(0, 60); }).join("\n") : "")
      + "\n她标了错因的，照错因补：概念没懂就换个讲法重讲，粗心就让她自己检查一遍，记混了就把那两样摆在一起对比，没记住就多见几次。"
      + "\n这是让你心里有数的：讲到相关的地方，可以顺手让她再试一次、或者点破她上次卡在哪；她移出去的那几道，偶尔抽查一下她是不是真会了。";
  }

  // ---- 组 prompt（隔离：只注入被允许的几块） --------------------------
  // 「这个人是谁」那几层（她 2026-11-28「剧情闯关也都带上人设反八股声纹了吧」）：反八股、边界、人设卡规矩、人设、双语、长出来的自我、
  //   语气锚、整张卡、她立的准则和学习准则、平时说话的口气、你俩的关系和最近几句、面具、世界书。课上和剧情闯关都从这一处拿（one-public-mechanism）
  function studyPersonLayers(char, ctx) {
    const worldbook = ctx.worldbook || "";
    const profile = ctx.profile || {};
    const parts = [];
    parts.push(ANTI_CLICHE);
    if (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt) parts.push(ContentBoundaries.prompt);
    if (worldbook && worldbook.trim()) parts.push(WORLDBOOK_RULE);
    parts.push(CHARCARD_RULE);
    parts.push(USER_SLOT_PROTECT);
    parts.push("【角色人设】\n" + (char.persona || "（暂无设定）") + (typeof charLangLine === "function" ? charLangLine(char) : ""));
    // 一起学也认「外语消息自带中译」（群里 2026-10-18：日男老师说日文，叫他自己加中文，翻没几条就不见了）——
    //   跟单聊同一段规矩：每一泡外语写成「原文 | 中文」，屏幕上原文照常、中文挂进「译」
    if (typeof window !== "undefined" && window.__charBilingual && window.__charBilingual(char.id) && typeof bilingualRule === "function")
      parts.push(bilingualRule(char.name) + "一起学里也一样：讲解、例句、追问里的外语都照这个写；题卡和递给她的讲义不用加。");
    // 「这个人是谁」这几层一起学原来一层都没有（她 2026-09-23：「一起学之类的人设有被投进去吗」）。
    //   隔离挡的是【主聊天记忆】；长出来的自我、语气锚、整张卡那条都不是记忆，是人本身，所以照给。
    if (typeof grownSelfBlock === "function" && ctx.grown) parts.push(grownSelfBlock(ctx.grown, ctx.grownEvolve));
    if (typeof PERSONA_REGISTER_ANCHOR !== "undefined") parts.push(PERSONA_REGISTER_ANCHOR);
    if (typeof WHOLE_CARD_RULE !== "undefined") parts.push(WHOLE_CARD_RULE);
    voiceGuards([ctx.directives], [{ sr: ctx.studyRules }]).forEach(function (x) { parts.push(x); });
    if (VOICE()) parts.push(VOICE());
    if (ctx.beside) parts.push(ctx.beside + BESIDE_TAIL);
    else if (profile.name || profile.persona)
      parts.push("【和你一起学的人 · " + userName(profile) + "】\n" + (profile.persona || "（未填写）"));
    if (worldbook && worldbook.trim()) parts.push("【世界书】\n" + worldbook.trim());
    return parts;
  }
  // 课上、闯关拼这一层要的料：跟这位绑的面具、关系、长出来的自我、准则、世界书。只此一处从 StudyApp 的 props 里取
  function studyCharCtx(props, char, text) {
    const me = props.selfFor && char ? props.selfFor(char) : null;
    return {
      characters: props.characters,
      profile: (props.profileFor && char ? props.profileFor(char.id) : null) || props.profile,
      beside: props.besideFor && char ? props.besideFor(char) : "",
      grown: me && me.grown || "", grownEvolve: !!(me && me.evolve), relFor: props.relFor,
      directives: props.directivesFor && char ? props.directivesFor(char) : [],
      studyRules: props.studyRulesFor && char ? props.studyRulesFor(char) : null,
      worldbook: props.worldbookFor && char ? props.worldbookFor(char.id, text || "") : props.worldbook
    };
  }
  function buildStudyPrompt(session, char, ctx, role) {
    const worldbook = ctx.worldbook || "";
    const profile = ctx.profile || {};
    const cur = session.curriculum_id ? findCurriculum(session.curriculum_id) : null;
    const parts = studyPersonLayers(char, ctx);
    parts.splice(parts.indexOf(USER_SLOT_PROTECT) + 1, 0, RETEACH_RULE);

    const mode = role || session.mode;
    // 场景 + 大纲切片 + 进度（costudy 无大纲，改注入 running_summary）
    let peerName = "";
    if (session.mode === "nv1") {
      const others = (session.character_ids || []).filter(function (id) { return id !== char.id; });
      const oc = (ctx.characters || []).find(function (c) { return c.id === others[0]; });
      peerName = oc ? oc.name : "";
      // 同堂那位是个什么人（原来只给了名字：老师不知道这个同学是谁，同学也不知道老师是谁）
      if (oc) {
        const rel = ctx.relFor ? ctx.relFor(char.id, oc.id) : null;
        parts.push("【同堂的另一位 · " + oc.name + "】\n" + String(oc.persona || "（暂无设定）").slice(0, 1500)
          + (rel && (rel.mine || rel.theirs) ? "\n〔你俩的关系〕" + [rel.mine ? "你眼里 TA 是：" + rel.mine : "", rel.theirs ? "TA 眼里你是：" + rel.theirs : ""].filter(Boolean).join("；") : "\n〔你俩之前没有设定过关系：照不熟来，但不必生分〕"));
      }
    }
    parts.push(sceneFor(mode, session.subject, peerName));

    if (session.mode === "costudy") {
      const bt = boardText(session.progress && session.progress.board);
      if (bt) parts.push("【研究笔记板（你俩一起记的，接着它往下推）】\n" + bt);
      if (session.progress && session.progress.running_summary)
        parts.push("【到目前为止你俩研究到哪了（摘要）】\n" + session.progress.running_summary);
      const pending = session.progress && session.progress.summary_buffer;
      if (Array.isArray(pending) && pending.length) {
        parts.push("【尚未浓缩的较早研究片段（同样属于上下文，不能遗忘）】\n" + pending.map(function (m) {
          return (m.role === "user" ? (userName(profile) + "：") : ((m.name || char.name || "同伴") + "：")) + String(m.content || "");
        }).join("\n"));
      }
    } else {
      // 本节自带 outline+progress；再注入这门课的跨-session 记忆（curriculum 内互通）
      const outline = session.outline || null;
      const prog = session.progress || {};
      if (outline) {
        parts.push(outlineSlice(outline, prog.current_unit, session.subject));
        parts.push(progressText(outline.units, prog));
      }
      const mem = curriculumMemoryText(cur);
      if (mem) parts.push(mem);
      // 她传的资料：照这一节在讲什么、她刚问了什么，挑相关的几段
      const unit = outline && (outline.units || []).find(function (u) { return u.id === prog.current_unit; });
      const asked = (session.transcript || []).filter(function (m) { return m.role === "user"; }).slice(-2).map(function (m) { return m.content; }).join(" ");
      const mats = materialText(cur, [session.subject, unit && unit.title, unit && (unit.grammar || []).map(function (g) { return g.label; }).join(" "), asked].filter(Boolean).join(" "));
      if (mats) parts.push(mats);
      const numF = numFilterText(cur, numFilterAsk(asked));
      if (numF) parts.push(numF);
      // 对话式推进：老师这轮把当前小节讲透、用户也跟上了，就在 JSON 里标 done 让进度条自己前进
      if (mode === "teach" || mode === "nv1-teacher") parts.push(STUDY_PROGRESS_FMT);
    }
    if (mode === "teach" || mode === "nv1-teacher") parts.push(QUIZ_CARD_FMT);
    if (mode === "costudy" && session.mode === "costudy") parts.push(BOARD_FMT);
    if (mode === "teach" || mode === "nv1-teacher" || (mode === "costudy" && session.mode === "costudy")) parts.push(HANDOUT_FMT);
    // 人设在最前头，后面压着大纲、进度、资料、四五种卡片格式——一长串教学说明之后，模型容易忘了自己是谁，
    //   换成一个没有脾气的通用家教来讲（群友 2026-10-08：「一起学里没在扮演角色，是用本体在教」）。
    //   收尾再把人摆回面前：上面那些只管讲什么、怎么排，开口的始终是这个人。
    parts.push("【开口的是谁】上面的大纲、进度、资料和格式只管【讲什么、怎么排】，开口说话的始终是「" + char.name + "」本人：用TA的口气、TA的脾气、TA的见识和TA跟用户的关系来讲，TA会怎么夸、怎么损、怎么不耐烦、怎么用自己的经历打比方，就怎么来。别变成一个没有名字的通用家教或 AI 助手。");
    parts.push(OUT_FMT + voiceHint(char));
    return parts.join("\n\n");
  }

  // ---- 输出清洗（沿用主聊天：去名字前缀 + 越位探测截断）-----------------
  function stripName(s) { return String(s || "").replace(/^\s*[^\s:：]{1,14}[:：]\s*/, "").trim(); }
  // 正常学习对话不含「你：」「用户：」这类替他人代言标记；出现即判越位，从该处截断
  function guardOverspeak(s) {
    const t = String(s || "");
    const m = t.match(/(^|\n)\s*(你|用户|我)\s*[:：]/);
    return m ? t.slice(0, m.index).trim() : t;
  }
  function sayFallback(raw) {
    const txt = String(raw || "");
    const seg = (txt.match(/"say"\s*:\s*\[([\s\S]*?)(\]|$)/) || [])[1] || txt;
    let arr = (seg.match(/"((?:[^"\\]|\\.)*)"/g) || []).map(function (s) {
      return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, " ");
    }).map(stripName).filter(Boolean);
    if (!arr.length) {
      const t = stripName(txt.replace(/```(?:json)?/gi, "").replace(/["{}\[\]]/g, "").replace(/\bsay\b\s*:?/gi, "").trim());
      if (t) arr = [t];
    }
    return arr;
  }
  function parseSay(raw) {
    const d = extractJSON(raw) || {};
    // 明说不开口：{"say":[]} 就是一句话都没有，别让兜底从 JSON 骨架里抠出个 "say" 来
    if (Array.isArray(d.say) && !d.say.length) return [];
    let says = Array.isArray(d.say) ? d.say : (d.say ? [d.say] : []);
    says = says.map(sayStr).map(stripName).map(guardOverspeak).filter(Boolean);
    if (!says.length) says = sayFallback(raw).map(guardOverspeak).filter(Boolean);
    return says;
  }

  function parseBoard(raw) {
    const d = extractJSON(raw) || {};
    const b = d.board;
    if (!b || typeof b !== "object") return null;
    const list = x => (Array.isArray(x) ? x : []).map(v => String(v || "").trim()).filter(Boolean).slice(0, 6).map(v => v.slice(0, 160));
    const out = { question: String(b.question || "").trim().slice(0, 200), guesses: list(b.guesses), confirmed: list(b.confirmed), open: list(b.open) };
    return (out.question || out.guesses.length || out.confirmed.length || out.open.length) ? out : null;
  }
  function boardText(b) {
    if (!b) return "";
    const sec = (t, a) => a && a.length ? t + "\n" + a.map(x => "· " + x).join("\n") : "";
    return [b.question ? "问题：" + b.question : "", sec("猜测（未验证）", b.guesses), sec("已确认", b.confirmed), sec("还没解决", b.open)].filter(Boolean).join("\n");
  }

  function parseHandout(raw) {
    const d = extractJSON(raw) || {}, x = d.handout;
    if (!x || typeof x !== "object") return null;
    const title = String(x.title || "").trim().slice(0, 40), focus = String(x.focus || "").trim().slice(0, 200);
    if (!title && !focus) return null;
    return { kind: ["讲义", "小抄", "练习"].indexOf(x.kind) > -1 ? x.kind : "讲义", title: title || focus.slice(0, 20), focus: focus };
  }
  // 各种 kind 怎么写：给的是【这种东西该长什么样】的判据，不是内容示范
  const HANDOUT_CRAFT = {
    讲义: "讲义＝她下次自己翻开也看得懂的笔记：从她现在卡在哪讲起，一块一块讲清楚，例子用这节课真讲过的或者跟她的资料对得上的。",
    小抄: "小抄＝一页能扫完的东西：只留她最该记住的那几条，每条一行，能对照就对照，不展开讲道理。",
    练习: "练习＝几道让她自己做的题，难度照她现在的进度和错题本来；答案和解析单独放在最后一节，别夹在题目中间。"
  };
  async function genHandout(active, session, char, ctx, role, spec) {
    const base = buildStudyPrompt(session, char, ctx, role)
      .replace(OUT_FMT, "").replace(QUIZ_CARD_FMT, "").replace(STUDY_PROGRESS_FMT, "").replace(BOARD_FMT, "").replace(HANDOUT_FMT, "");
    const conv = (session.transcript || []).filter(function (m) { return m && m.content && !m.hidden; }).slice(-30).map(function (m) {
      return (m.role === "user" ? userName(ctx.profile || {}) : (m.name || char.name)) + "：" + String(m.content).slice(0, 600);
    }).join("\n");
    const sys = base + "\n\n【刚才的课】\n" + conv +
      "\n\n【现在要写的】你刚说要给她一份" + spec.kind + "《" + spec.title + "》" + (spec.focus ? "：" + spec.focus : "") + "。" +
      "\n" + (HANDOUT_CRAFT[spec.kind] || HANDOUT_CRAFT.讲义) +
      "\n开头可以用你自己的口吻写一两句递给她的话；正文是给她看的资料，用简单的排版：大标题用 #，分节用 ##，列表用 -，重点用 **…**。" +
      "直接输出这份东西本身，不要 JSON，不要写成聊天气泡。";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const body = String(raw || "").replace(/^\s*```[a-z]*\s*\n?/i, "").replace(/\n?```\s*$/, "").trim();
    if (!body) throw new Error("没写出东西来");
    return body;
  }
  function parseQuiz(raw) {
    const d = extractJSON(raw) || {};
    const q = d.quiz;
    if (!q || typeof q !== "object") return null;
    const type = ["choice", "true_false", "fill_blank"].includes(q.type) ? q.type : "";
    const prompt = String(q.prompt || "").trim();
    const pointId = String(q.point_id || q.pointId || "").trim();
    if (!type || !prompt || !pointId) return null;
    const options = type === "choice" && Array.isArray(q.options) ? q.options.slice(0, 5).map(function (o, i) {
      return { id: String(o && o.id || String.fromCharCode(65 + i)), label: String(o && o.label || "").trim() };
    }).filter(function (o) { return o.label; }) : [];
    if (type === "choice" && options.length < 2) return null;
    let answer = type === "true_false" ? String(q.answer).toLowerCase() : String(q.answer || "").trim();
    if (!answer || (type === "true_false" && !["true", "false"].includes(answer))) return null;
    // 多选（群友 2026-10-22 许愿）：answer 是几个选项 id（逗号／顿号隔开，或者数组），排好序存成 "A,C"
    let multi = false;
    if (type === "choice") {
      const ids = (Array.isArray(q.answer) ? q.answer.map(String) : answer.split(/[,，、\s]+/)).map(function (x) { return x.trim(); }).filter(Boolean);
      if (ids.length >= 2 && ids.every(function (x) { return options.some(function (o) { return o.id === x; }); })) { multi = true; answer = quizMultiKey(ids); }
    }
    if (type === "choice" && !multi && !options.some(function (o) { return o.id === answer; })) {
      // 模型常把 answer 写成选项文字而非选项 id；按归一化文字映射回 id，映射不到=坏题，宁可不出
      const hit = options.find(function (o) { return normalizeQuizAnswer(o.label) === normalizeQuizAnswer(answer); });
      if (!hit) return null;
      answer = hit.id;
    }
    const wordBankRaw = Array.isArray(q.word_bank) ? q.word_bank : (Array.isArray(q.wordBank) ? q.wordBank : []);
    const wordBank = type === "fill_blank" ? wordBankRaw.map(String).map(function (x) { return x.trim(); })
      .filter(Boolean).slice(0, 12) : [];
    return {
      type: type, prompt: prompt.slice(0, 600), pointId: pointId,
      options: options, answer: answer, multi: multi,
      aliases: Array.isArray(q.aliases) ? q.aliases.map(String).filter(Boolean).slice(0, 12) : [],
      wordBank: wordBank,
      hints: Array.isArray(q.hints) ? q.hints.map(String).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 3) : [],
      hintsUsed: 0,
      explanation: String(q.explanation || "").trim().slice(0, 500),
      attempts: [], status: "open"
    };
  }

// ⚠️为什么一律给足（她 2026-09-01 点名放开）：思考型模型的【思考预算是从 maxTokens 里扣的】。
// 给紧了，它想完就没配额写正文——要么直接空返回，要么写一半停在半句。
// 而她是按【次】计费、输出不另外收钱：省这几千 token 一分钱省不到，
// 换来的是一次空返回、再重来一次，反而多花一次调用。仓库铁律：≥8000（施工规则/max-tokens-floor.md），能写多少就给多少。
  // 上限不写：调用处一律用公共值 MAX_OUT（engine.js；数在 style-presets.js 的 OUT_CEILING）
  // ---- 一次生成 = 一个角色一个回合（§5）------------------------------
  // 返回 { says:[...], evidence:null|{} }——老师只能报告刚刚真实发生的作答证据，不能自行推进。
  // 老师把这一小节换成说定的材料：只换词和那一句说明，要点（point_id）不动——那是学习证据的外键
  function parseUnitSwap(d) {
    const u = d && d.unitSwap;
    if (!u || typeof u !== "object") return null;
    const material = String(u.material || "").trim().slice(0, 120);
    const vocab = (Array.isArray(u.vocab) ? u.vocab : []).map(function (x) { return String(x || "").trim().slice(0, 40); }).filter(Boolean).slice(0, 80);
    return material || vocab.length ? { material: material, vocab: vocab } : null;
  }
  async function genTurn(active, session, char, ctx, role) {
    const sys = buildStudyPrompt(session, char, ctx, role);
    const msgs = await withImages(toMessages(session.transcript, char.id, (ctx.profile && ctx.profile.name) || "用户"));
    const raw = await callAI(active, sys, msgs, {});
    const says = parseSay(raw);
    const d = extractJSON(raw) || {};
    const evidence = d.evidence && typeof d.evidence === "object" ? d.evidence : null;
    return { unitSwap: parseUnitSwap(d), says: says, evidence: evidence, quiz: parseQuiz(raw), board: session.mode === "costudy" ? parseBoard(raw) : null, handout: role === "nv1-peer" ? null : parseHandout(raw) };
  }

  // 三人课堂一次写两个人（v73.15）：以老师那份完整的 prompt 为底（人设、长出来的自我、大纲、进度、题卡规则、
  //   同堂那位的人设与关系都已经在里面），再补同学自己的场景和长出来的自我，输出一串发言。
  //   题卡和学习证据只认老师：同学说的话代码上就进不了证据。
  function nv1JointTail(teacher, peer, teacherRole, peerCtx, focus, subject) {
    const peerScene = sceneFor(teacherRole === "nv1-teacher" ? "nv1-peer" : "costudy", subject, teacher.name);
    const peerSelf = typeof grownSelfBlock === "function" ? grownSelfBlock(peerCtx && peerCtx.grown, peerCtx && peerCtx.grownEvolve) : "";
    return "【这一轮你同时写两个人】上面的『你』是「" + teacher.name + "」；同堂的「" + peer.name + "」这一轮也由你来写。" +
      "「" + peer.name + "」这边的场景是：" + peerScene.replace(/你/g, "TA") +
      (peerSelf ? "\n〔" + peer.name + " 的〕" + peerSelf.replace(/^【你长出来的自我】/, "【TA长出来的自我】") : "") +
      "\n· 两个人各按各的卡说话；谁先谁后、各说几句，按此刻场面自然排——老师讲完同学接一句、同学答错老师纠正、两人顺着拌一句嘴都行。" +
      "\n· 不是每个人都得开口：没什么真想说的那位这一轮就不出现。" +
      (focus ? "\n· 用户这一轮是冲着「" + focus + "」来的，TA 先接；另一位要不要插话看场面。" : "") +
      "\n· 题卡（quiz）、学习证据（evidence）和递给她的东西（handout）只能是「" + teacher.name + "」出的；「" + peer.name + "」绝不出题、不判对错。" +
      "\n【输出格式】只输出一个 JSON 对象：{\"turns\":[{\"name\":\"" + teacher.name + "\",\"say\":[\"气泡\"]},{\"name\":\"" + peer.name + "\",\"say\":[\"气泡\"]}]}，" +
      "turns 按说话先后排，同一个人可以出现不止一次，每段 say 1~4 个气泡；需要时在同一对象加 quiz 或 evidence。不要名字前缀、不要旁白括号、不要 markdown。";
  }
  function parseTurns(raw, teacher, peer) {
    const d = extractJSON(raw) || {};
    const who = nm => { const n = String(nm || ""); return n && peer && n.indexOf(peer.name) >= 0 && n.indexOf(teacher.name) < 0 ? peer : teacher; };
    let turns = Array.isArray(d.turns) ? d.turns : [];
    if (!turns.length && d.say) turns = [{ name: teacher.name, say: d.say }];
    return turns.map(function (t) {
      const says = (Array.isArray(t && t.say) ? t.say : (t && t.say ? [t.say] : [])).map(sayStr).map(stripName).map(guardOverspeak).filter(Boolean);
      return { char: who(t && t.name), says: says };
    }).filter(function (t) { return t.says.length; });
  }
  async function genNv1Turn(active, session, teacher, peer, teacherCtx, peerCtx, teacherRole, focus) {
    const sys = buildStudyPrompt(session, teacher, teacherCtx, teacherRole).replace(OUT_FMT, "")
      + "\n\n" + nv1JointTail(teacher, peer, teacherRole, peerCtx, focus, session.subject);
    const msgs = await withImages(toMessages(session.transcript, "__both__", (teacherCtx.profile && teacherCtx.profile.name) || "用户"));
    const raw = await callAI(active, sys, msgs, {});
    let turns = parseTurns(raw, teacher, peer);
    if (!turns.length) { const f = sayFallback(raw).map(guardOverspeak).filter(Boolean); if (f.length) turns = [{ char: teacher, says: f }]; }
    const d = extractJSON(raw) || {};
    return { unitSwap: parseUnitSwap(d), turns: turns, evidence: d.evidence && typeof d.evidence === "object" ? d.evidence : null, quiz: parseQuiz(raw), handout: parseHandout(raw) };
  }

  function normalizeQuizAnswer(value) {
    return String(value == null ? "" : value).normalize("NFKC").trim().toLocaleLowerCase()
      .replace(/\s+/g, " ")
      .replace(/([\u3040-\u30ff\u3400-\u9fff])\s+(?=[\u3040-\u30ff\u3400-\u9fff])/g, "$1")
      .replace(/[。.!！?？]+$/g, "").trim();
  }

  // 多选的答案统一成「去重、排好序、逗号连起来」，比的时候顺序不算数
  function quizMultiKey(ids) { return [...new Set((ids || []).map(function (x) { return String(x).trim(); }).filter(Boolean))].sort().join(","); }
  function quizMultiToggle(cur, id) { const set = String(cur || "").split(",").filter(Boolean); const i = set.indexOf(id); if (i >= 0) set.splice(i, 1); else set.push(id); return quizMultiKey(set); }
  async function gradeQuizAnswer(active, quiz, userAnswer) {
    if (quiz && quiz.multi) {
      const want = String(quiz.answer || "").split(","), got = String(userAnswer || "").split(",").filter(Boolean);
      if (quizMultiKey(got) === quizMultiKey(want)) return { result: "correct", feedback: "答对了", local: true };
      const hit = got.filter(function (x) { return want.includes(x); }).length;
      return { result: "incorrect", feedback: hit && got.every(function (x) { return want.includes(x); }) ? "选对了一部分，还漏了" : "这次还不对，再想想", local: true };
    }
    const actual = normalizeQuizAnswer(userAnswer);
    const accepted = [quiz.answer].concat(quiz.aliases || []).map(normalizeQuizAnswer);
    if (accepted.includes(actual)) return { result: "correct", feedback: "答对了", local: true };
    if (quiz.type !== "fill_blank") return { result: "incorrect", feedback: "这次还不对，再想想", local: true };
    const sys = "你只负责复核一道填空题的答案是否语义等价。忽略大小写、无关标点和不影响含义的措辞差异，但不能把反义、关键数字错误或事实错误放过。" +
      "题面自己给了提示、候选或例子，她照着题面写的、在题干里说得通的，算对；题干自己语法有毛病、她的写法放进去是通顺正确的，也算对。" +
      "只输出 JSON：{\"result\":\"correct|partial|incorrect\",\"feedback\":\"一句具体反馈，不泄露额外隐私\"}。";
    const u = "题目：" + quiz.prompt + "\n标准答案：" + quiz.answer +
      ((quiz.aliases || []).length ? "\n可接受别名：" + quiz.aliases.join("；") : "") + "\n用户答案：" + String(userAnswer || "");
    try {
      const raw = await callAI(active, sys, [{ role: "user", content: u }], {}); // 判一道填空对不对，短；但思考照样吃额度
      const d = extractJSON(raw) || {};
      const result = ["correct", "partial", "incorrect"].includes(d.result) ? d.result : "incorrect";
      return { result: result, feedback: String(d.feedback || (result === "correct" ? "意思对了" : "还需要再想想")).slice(0, 240), local: false };
    } catch (e) {
      return { result: "incorrect", feedback: "暂时没法复核这个表达，可以换一种写法再试", local: false, reviewFailed: true };
    }
  }

  const DAY_MS = 24 * 60 * 60 * 1000;
  // 艾宾浩斯那条曲线（她 2026-09-23：「想要内置艾宾浩斯曲线，提示哪些该复习了」）：
  // 答错／靠提示 → 当天 4 小时后再来一次；之后每独立答对一次往后挪一格，越记越牢、隔得越开，最后一格一个月。
  // 原来是 1／3／7／14 天就封顶——两周以后就再也不叫她了，而遗忘曲线在那之后还在往下掉。
  const REVIEW_DAYS = [1, 2, 4, 7, 15, 30];
  function quizMasteryLevel(quiz, result, support, confidence, priorEvidence) {
    const independent = result === "correct" && support === "none" && confidence !== "guess";
    if (independent) {
      const recognitionOnly = quiz && (quiz.type === "choice" || quiz.type === "true_false");
      if (!recognitionOnly) return quiz && quiz.isReview ? 3 : 2;
      // 选择/判断第一次答对只证明“认得出来”；不同题卡再次独立答对，或隔时复习答对，才升到基本掌握。
      const seenBefore = (priorEvidence || []).some(function (e) {
        return e && String(e.pointId || "") === String(quiz.pointId || "") && e.quizId &&
          e.result === "correct" && e.support === "none" && e.confidence !== "guess";
      });
      return quiz.isReview || seenBefore ? 2 : 1;
    }
    return result === "correct" || result === "partial" ? 1 : 0;
  }
  function updateCurriculumReview(curId, session, quiz, outcome) {
    if (!curId || !quiz || !quiz.pointId) return null;
    const all = loadCurricula();
    const idx = all.findIndex(function (c) { return c.id === curId; });
    if (idx < 0) return null;
    const cur = all[idx], mem = Object.assign({ summaries: [], review_items: [] }, cur.memory || {});
    const items = (mem.review_items || []).slice();
    const key = String(quiz.reviewKey || quiz.pointId);
    const oldIdx = items.findIndex(function (x) { return x.key === key; });
    const old = oldIdx >= 0 ? items[oldIdx] : null;
    const independent = outcome.result === "correct" && outcome.support === "none" && outcome.confidence !== "guess";
    let stage, nextReviewAt;
    if (independent) {
      const oldStage = old && Number.isFinite(Number(old.stage)) ? Number(old.stage) : -1;
      stage = quiz.isReview ? Math.min(REVIEW_DAYS.length - 1, Math.max(-1, oldStage) + 1) : Math.max(0, oldStage);
      nextReviewAt = outcome.ts + REVIEW_DAYS[stage] * DAY_MS;
    } else {
      stage = -1;
      nextReviewAt = outcome.ts + 4 * 60 * 60 * 1000;
    }
    // 错题本（她 2026-09-23：「搞个错题本，可以放在课程里随时回看，自行选择要不要移走，老师也能看得到」）。
    // ⚠️就长在这张复习卡上，不另开一本：题目、答案、解析、对错这张卡早就都记着，另开一本就是同一道题两份。
    // ⚠️进本：这一次没答对。出本：【只有她自己移】——后来做对了也不自动拿走，只在卡上标一句「最近一次答对了」，
    //   移不移由她定。移出去了又答错，就重新回到本子里。移出不碰复习时间表，那是另一件事。
    // v73.322 她：「提示才对的也加进来吧」——答错、或者靠提示才做对，都进本子。
    const wrongNow = outcome.result !== "correct";
    const hintedNow = !wrongNow && outcome.support && outcome.support !== "none";
    const bookNow = wrongNow || hintedNow;
    const wasIn = old ? inMistakeBook(old) : false;
    const item = {
      inBook: bookNow ? true : wasIn,
      bookedAt: bookNow && !wasIn ? outcome.ts : (old && old.bookedAt) || null,
      removedAt: bookNow ? null : (old && old.removedAt) || null,
      wrongCount: ((old && Number(old.wrongCount)) || 0) + (wrongNow ? 1 : 0),
      hintedCount: ((old && Number(old.hintedCount)) || 0) + (hintedNow ? 1 : 0),
      lastAnswer: outcome.answer != null ? String(outcome.answer).slice(0, 300) : ((old && old.lastAnswer) || ""),
      key: key, pointId: quiz.pointId, sourceSessionId: session.id,
      type: quiz.type, prompt: quiz.prompt, options: (quiz.options || []).slice(), answer: quiz.answer, multi: !!quiz.multi,
      aliases: (quiz.aliases || []).slice(), wordBank: (quiz.wordBank || []).slice(),
      hints: (quiz.hints || []).slice(), explanation: quiz.explanation || "",
      // 错因是她自己点的：这张卡再怎么重做都留着，除非她改；答对出本了也留着，回头看得见当初是怎么错的
      cause: (old && old.cause) || null,
      stage: stage, nextReviewAt: nextReviewAt, lastResult: outcome.result,
      lastConfidence: outcome.confidence, lastSupport: outcome.support, updatedAt: outcome.ts
    };
    if (oldIdx >= 0) items[oldIdx] = item; else items.push(item);
    mem.review_items = items.slice(-120);
    all[idx] = Object.assign({}, cur, { memory: mem, studyDays: addStudyDay(cur.studyDays, outcome.ts), updated_at: Date.now() });
    saveCurricula(all);
    return item;
  }

  // 这张卡在不在错题本里。老卡没有 inBook 这一格：上一次没答对的就算在里头（本子一打开就有东西，不用从头攒）
  function inMistakeBook(x) {
    if (!x) return false;
    if (x.inBook === true) return true;
    if (x.inBook === false) return false;
    return (!!x.lastResult && x.lastResult !== "correct") || (!!x.lastSupport && x.lastSupport !== "none");
  }
  function mistakeBookItems(cur) {
    const items = cur && cur.memory && cur.memory.review_items;
    return (Array.isArray(items) ? items : []).filter(inMistakeBook)
      .sort(function (a, b) { return Number(b.bookedAt || b.updatedAt || 0) - Number(a.bookedAt || a.updatedAt || 0); });
  }
  // 到时间该复习的（艾宾浩斯那条线上到点了的），最早到期的排前面
  // 接下来几天各有几道要到期——让她看得见那条曲线往后怎么排
  function upcomingReviewDays(cur, now, days) {
    const items = (cur && cur.memory && cur.memory.review_items) || [];
    const t = now || Date.now(), out = [];
    const start = new Date(t); start.setHours(0, 0, 0, 0);
    for (let d = 1; d <= (days || 7); d++) {
      const a = start.getTime() + d * DAY_MS, b = a + DAY_MS;
      const n = items.filter(function (x) { return x && Number(x.nextReviewAt) > t && Number(x.nextReviewAt) >= a && Number(x.nextReviewAt) < b; }).length;
      if (n) out.push({ day: d, count: n });
    }
    return out;
  }
  // 一张卡在曲线上走到第几格（-1＝刚错过、还在当天重来；0..末格）
  function reviewStageText(x, now) {
    const st = Number.isFinite(Number(x && x.stage)) ? Number(x.stage) : -1;
    const next = Number(x && x.nextReviewAt) || 0, t = now || Date.now();
    const left = next - t;
    const when = left <= 0 ? "现在该复习了" : left < 3600000 ? Math.max(1, Math.round(left / 60000)) + " 分钟后复习"
      : left < DAY_MS ? Math.round(left / 3600000) + " 小时后复习" : Math.round(left / DAY_MS) + " 天后复习";
    return { filled: Math.max(0, st + 1), total: REVIEW_DAYS.length, when: when };
  }
  // 她自己把一道题移出错题本（只动本子，不动复习时间表）
  function removeFromMistakeBook(curId, key) {
    const all = loadCurricula();
    const idx = all.findIndex(function (c) { return c.id === curId; });
    if (idx < 0) return false;
    const cur = all[idx], mem = Object.assign({ summaries: [], review_items: [] }, cur.memory || {});
    mem.review_items = (mem.review_items || []).map(function (x) { return x && x.key === key ? Object.assign({}, x, { inBook: false, removedAt: Date.now() }) : x; });
    all[idx] = Object.assign({}, cur, { memory: mem, updated_at: Date.now() });
    saveCurricula(all);
    return true;
  }
  // 题卡上的答案读成人话：选择题存的是选项 id
  function quizAnswerText(x, v) {
    if (!x) return String(v || "");
    if (x.type === "choice") {
      const one = id => { const o = (x.options || []).find(function (o) { return o.id === id; }); return o ? o.id + ". " + o.label : String(id || ""); };
      return String(v || "").indexOf(",") > 0 ? String(v).split(",").map(one).join("；") : one(v);
    }
    if (x.type === "true_false") return v === "true" || v === true ? "正确" : (v === "false" || v === false ? "错误" : String(v || ""));
    return String(v || "");
  }

  function dueReviewCards(cur, now) {
    const items = cur && cur.memory && cur.memory.review_items;
    // 闪卡自己翻、自己点，不是课上的题卡（题卡界面也画不出它）
    return (Array.isArray(items) ? items : []).filter(function (x) { return x && x.type !== "flashcard" && Number(x.nextReviewAt) <= now; })
      .sort(function (a, b) { return Number(a.nextReviewAt) - Number(b.nextReviewAt); }).slice(0, 2).map(function (x) {
        return {
          type: x.type, prompt: x.prompt, pointId: x.pointId, options: (x.options || []).slice(), answer: x.answer, multi: !!x.multi,
          aliases: (x.aliases || []).slice(), wordBank: (x.wordBank || []).slice(), hints: (x.hints || []).slice(), hintsUsed: 0,
          explanation: x.explanation || "", attempts: [], status: "open", isReview: true, reviewKey: x.key
        };
      });
  }

  // ---- 闪卡（她 2026-09-23：「一摞 flashcard」）---------------------------------
  // 正面是要回想的那一面，翻过来是答案；她自己点 记得／模糊／不记得。
  // ⚠️不另开一条复习线：每张卡就是 review_items 里的一张复习卡（type:"flashcard"），
  //   艾宾浩斯那条曲线、错题本、老师看得见的那一份，全是现成的那一套。
  // ⚠️卡由这门课的老师照着【真的教过的要点】做：pointId 只许是大纲里有的，编出来的丢掉。
  const FLASH_CAP = 200;
  function curriculumPoints(cur, sessions) {
    const out = [], seen = new Set();
    (sessions || []).filter(function (s) { return s && s.curriculum_id === cur.id && s.outline; }).forEach(function (s) {
      (s.outline.units || []).forEach(function (u) {
        (u.grammar || []).forEach(function (g) {
          if (!g || !g.id || seen.has(g.id)) return;
          seen.add(g.id);
          out.push({ id: g.id, label: g.label || "", note: g.note || "", unit: u.title || "", vocab: (u.vocab || []).slice(0, 20) });
        });
      });
    });
    return out;
  }
  const FLASH_RATE = {
    good: { result: "correct", confidence: "sure", label: "记得" },
    fuzzy: { result: "partial", confidence: "unsure", label: "模糊" },
    miss: { result: "wrong", confidence: "sure", label: "不记得" }
  };
  function flashReviewKey(card) { return "fc_" + card.id; }
  function flashItemOf(cur, card) {
    const items = (cur && cur.memory && cur.memory.review_items) || [];
    return items.find(function (x) { return x && x.key === flashReviewKey(card); }) || null;
  }
  // 翻过来之后她点的那一下。第一次见＝学，之后每一次都算隔时复习（曲线往后挪）。
  function rateFlashcard(curId, card, rate) {
    const r = FLASH_RATE[rate];
    if (!r || !card) return null;
    const seen = !!flashItemOf(findCurriculum(curId), card);
    return updateCurriculumReview(curId, { id: "flashcards" }, {
      type: "flashcard", prompt: card.front, answer: card.back, explanation: card.aside || "",
      pointId: card.pointId, reviewKey: flashReviewKey(card), isReview: seen
    }, { result: r.result, support: "none", confidence: r.confidence, ts: Date.now(), answer: r.label });
  }
  // 这一轮先翻哪几张：到点了的在前，再是还没见过的；其余的等曲线叫它
  function flashQueue(cur, now) {
    const t = now || Date.now();
    const cards = (cur && cur.flashcards) || [];
    const due = [], fresh = [];
    cards.forEach(function (c) {
      const it = flashItemOf(cur, c);
      if (!it) fresh.push(c);
      else if (Number(it.nextReviewAt) <= t) due.push({ c: c, at: Number(it.nextReviewAt) });
    });
    return due.sort(function (a, b) { return a.at - b.at; }).map(function (x) { return x.c; }).concat(fresh);
  }
  function parseFlashcards(raw, points, taken) {
    const d = extractJSON(raw) || {};
    const ids = new Set(points.map(function (p) { return p.id; }));
    const have = new Set(taken || []);
    return (Array.isArray(d.cards) ? d.cards : []).map(function (c, i) {
      const front = String(c && c.front || "").trim().slice(0, 200), back = String(c && c.back || "").trim().slice(0, 400);
      const pid = String(c && c.pointId || "").trim();
      if (!front || !back || !ids.has(pid) || have.has(front)) return null;
      have.add(front);
      return { id: Date.now().toString(36) + "_" + i + "_" + Math.random().toString(36).slice(2, 6), pointId: pid, front: front, back: back,
        aside: String(c.aside || "").trim().slice(0, 160), createdAt: Date.now() };
    }).filter(Boolean);
  }
  // 让老师做一摞。料全放 system，user 只留一句触发（施工规则/prompt-send-shape.md）。
  async function genFlashcards(active, cur, sessions, teacher, worldbook) {
    const points = curriculumPoints(cur, sessions);
    if (!points.length) throw new Error("这门课还没上过课，老师不知道该从哪儿做卡");
    const taken = (cur.flashcards || []).map(function (c) { return c.front; });
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。" +
      "现在给她做一摞闪卡，让她自己翻着背：正面是要她回想的那一面，背面是答案。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (worldbook ? "\n【世界书】\n" + worldbook : "") +
      "\n\n【这门课真的教过的要点】（pointId 只能从这里挑）\n" + points.map(function (p) {
        return "· " + p.id + "｜" + p.label + (p.note ? "｜" + p.note : "") + (p.unit ? "｜小节：" + p.unit : "") + (p.vocab.length ? "｜词汇：" + p.vocab.join("、") : "");
      }).join("\n") +
      (curriculumMemoryText(cur) ? "\n\n" + curriculumMemoryText(cur) : "") +
      (materialText(cur, points.map(function (p) { return p.label + " " + p.note; }).join(" ")) ? "\n\n" + materialText(cur, points.map(function (p) { return p.label + " " + p.note; }).join(" ")) : "") +
      (taken.length ? "\n\n【已经有的卡，正面别重复】\n" + taken.slice(-60).map(function (t) { return "· " + t; }).join("\n") : "") +
      "\n\n做 8 到 12 张。一张只考一个能在脑子里答出来的东西——正面短到一眼看完，背面给得出对错的那个答案，不写成一段讲义。" +
      "她错题本里还留着的、她卡过的那些，优先做进去。" +
      "aside 是你在卡背面顺手写给她的一句，用你自己说话的样子；没什么想说的就留空。" +
      "\n只输出 JSON：{\"cards\":[{\"pointId\":\"要点 id\",\"front\":\"正面\",\"back\":\"背面答案\",\"aside\":\"你的一句或空\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const cards = parseFlashcards(raw, points, taken);
    if (!cards.length) throw new Error("没做出能用的卡。老师这回写的是：\n" + String(raw || "").slice(0, 320));
    return cards;
  }
  function addFlashcards(curId, cards) {
    const fresh = findCurriculum(curId);
    if (!fresh) return null;
    const next = Object.assign({}, fresh, { flashcards: (fresh.flashcards || []).concat(cards).slice(-FLASH_CAP), updated_at: Date.now() });
    saveCurriculum(next);
    return next;
  }
  // ── 自己带卡进来（她 2026-12-17「都做吧」）：Anki/Quizlet 导出的文本、手写的单词表，一行一张 ──
  // 一行里用 Tab、竖线、斜杠、破折号、冒号、逗号任一种隔开「正面 / 背面」；认第一个出现的那种。
  function parseDeckText(text) {
    const seen = new Set();
    return String(text || "").replace(/\r/g, "").split("\n").map(function (line) {
      const t = line.trim();
      if (!t || /^#/.test(t)) return null;
      const m = t.match(/^(.+?)\s*(?:\t|\s\|\s|｜|\s\/\s|\s[-—–]\s|[:：]|[,，;；])\s*(.+)$/);
      if (!m) return null;
      const front = m[1].replace(/^["']|["']$/g, "").trim().slice(0, 200), back = m[2].replace(/^["']|["']$/g, "").trim().slice(0, 400);
      if (!front || !back || seen.has(front)) return null;
      seen.add(front);
      return { front: front, back: back };
    }).filter(Boolean);
  }
  function importDeck(curId, text) {
    const rows = parseDeckText(text);
    if (!rows.length) return 0;
    const cur = findCurriculum(curId); if (!cur) return 0;
    const have = new Set((cur.flashcards || []).map(function (c) { return c.front; }));
    const t = Date.now();
    const cards = rows.filter(function (r) { return !have.has(r.front); }).map(function (r, i) {
      return { id: t.toString(36) + "_im" + i + "_" + Math.random().toString(36).slice(2, 6), pointId: "import", front: r.front, back: r.back, aside: "", createdAt: t, imported: true };
    });
    if (!cards.length) return 0;
    addFlashcards(curId, cards);
    return cards.length;
  }
  // 念出来：老师有声线用老师的，没有就用这台设备自己的
  async function speakCard(text, teacher, lang) {
    const s = String(text || "").trim(); if (!s) return false;
    if (teacher && teacher.voiceId && typeof ttsSpeak === "function") {
      try { const blob = await ttsSpeak(s, teacher.voiceId); const u = URL.createObjectURL(blob), a = new Audio(u); a.onended = function () { URL.revokeObjectURL(u); }; await a.play(); return true; } catch (e) {}
    }
    try { const ut = new SpeechSynthesisUtterance(s); if (lang) ut.lang = lang; ut.rate = .9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(ut); return true; } catch (e) { return false; }
  }
  // 照片缩到长边 1600 再送：手机原图十几兆，送出去又慢又贵
  function photoToDataUrl(file) {
    return new Promise(function (ok, no) {
      const fr = new FileReader();
      fr.onerror = no;
      fr.onload = function () {
        const img = new Image();
        img.onerror = function () { ok(String(fr.result || "")); };
        img.onload = function () {
          try { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement("canvas");
            c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            ok(c.toDataURL("image/jpeg", .85)); } catch (e) { ok(String(fr.result || "")); }
        };
        img.src = String(fr.result || "");
      };
      fr.readAsDataURL(file);
    });
  }
  // 拍题问：一张题目照片 → 老师讲 → 一键进错题本
  async function askPhotoQuestion(active, cur, dataUrl, teacher, note) {
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。她拍了一道题来问你。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      "\n\n先把照片里的题目原样抄下来，再一步一步讲清楚怎么想、怎么做，最后给出答案。讲解用你自己说话的样子，讲到她能自己再做一遍为止。" +
      "看不清或照片里没有题目，就在 prompt 里如实说看不清，其余留空。" +
      "\n只输出 JSON：{\"prompt\":\"题目原文\",\"answer\":\"最终答案\",\"explain\":\"分步讲解\"}";
    const raw = await callAI(active, sys, [{ role: "user", content: (note ? "她补充：" + note + "\n" : "") + "这道题。", imageDataUrls: [dataUrl] }], {});
    const d = extractJSON(raw) || {};
    const prompt = String(d.prompt || "").trim(), explain = String(d.explain || d.explanation || "").trim();
    if (!prompt && !explain) throw new Error("老师没看出题目，换一张清楚点的再拍");
    return { prompt: prompt.slice(0, 1200), answer: String(d.answer || "").trim().slice(0, 400), explain: explain.slice(0, 4000) };
  }
  function bookPhotoQuestion(curId, q) {
    return updateCurriculumReview(curId, { id: "photo" }, {
      type: "fill", prompt: q.prompt, answer: q.answer, explanation: q.explain, pointId: "photo", reviewKey: "photo_" + Date.now().toString(36), isReview: false
    }, { result: "wrong", support: "none", confidence: "unsure", ts: Date.now(), answer: "（拍照来问的）" });
  }
  // 点词就查：选中一个词 → 释义、读音、例句 → 收成闪卡
  async function lookupWord(active, cur, word, ctx, teacher) {
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。她在讲义里选中了一个词来问。" +
      (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (ctx ? "\n\n【这个词所在的那段】\n" + String(ctx).slice(0, 600) : "") +
      "\n\n按它在这段里的意思解释：reading 是读音（音标、假名、拼音等，这门课用得上的那种；用不上留空），meaning 是简短释义，example 是一句例句（带中文）。" +
      "\n只输出 JSON：{\"word\":\"原词\",\"reading\":\"读音或空\",\"meaning\":\"释义\",\"example\":\"例句或空\"}";
    const raw = await callAI(active, sys, [{ role: "user", content: String(word).slice(0, 80) }], {});
    const d = extractJSON(raw) || {};
    const meaning = String(d.meaning || "").trim();
    if (!meaning) throw new Error("没查出来，再试一次");
    return { word: String(d.word || word).trim().slice(0, 80), reading: String(d.reading || "").trim().slice(0, 80), meaning: meaning.slice(0, 300), example: String(d.example || "").trim().slice(0, 300) };
  }
  function lookupToCard(curId, r) {
    const cur = findCurriculum(curId); if (!cur) return 0;
    if ((cur.flashcards || []).some(function (c) { return c.front === r.word; })) return 0;
    addFlashcards(curId, [{ id: Date.now().toString(36) + "_lk_" + Math.random().toString(36).slice(2, 6), pointId: "lookup", front: r.word,
      back: (r.reading ? r.reading + "\n" : "") + r.meaning, aside: r.example || "", createdAt: Date.now() }]);
    return 1;
  }
  // 删一张卡：卡和它那张复习卡一起走（不然错题本里留着一张再也翻不到的）
  function removeFlashcard(curId, cardId) {
    const all = loadCurricula();
    const idx = all.findIndex(function (c) { return c.id === curId; });
    if (idx < 0) return false;
    const cur = all[idx], mem = Object.assign({ summaries: [], review_items: [] }, cur.memory || {});
    mem.review_items = (mem.review_items || []).filter(function (x) { return !x || x.key !== "fc_" + cardId; });
    all[idx] = Object.assign({}, cur, { memory: mem, flashcards: (cur.flashcards || []).filter(function (c) { return c.id !== cardId; }), updated_at: Date.now() });
    saveCurricula(all);
    return true;
  }

  // ---- 课程资料（她 2026-09-24：「一起学要不要搞可以上传文件」）------------------------
  // 她传上来的课本、讲义、笔记。课身上只记【有哪几份】（名字、字数），正文放 IndexedDB 那张表里，
  // 跟一起读的书同一种存法（core.js 的 makeTextStore）。
  // ⚠️正文不整本往里塞：每次只挑跟这一节有关的几段，一门课的资料动辄几万字。
  // 每轮给多少字资料（她 2026-10-20：群友「感觉他看资料看不全」——原来 6000 字，一本书只挑得出九段，放大到 25000）
  const MAT_BUDGET = 25000, MAT_CHUNK = 700;
  let _matStore = null;
  function matStore() { if (!_matStore && typeof makeTextStore === "function") _matStore = makeTextStore("StudyDocsDB", "docs"); return _matStore; }
  const MAT_CACHE = {};
  let _bookStore = null;   // id → 全文；读一次留着，拼提示词那一步是同步的
  async function loadMaterials(cur) {
    const st = matStore(), list = (cur && cur.materials) || [];
    if (!st) return;
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      // 一起读那本书（bookId）：正文不另存一份，去一起读那张表取（她 2026-12-14 一起读 × 一起学）
      if (MAT_CACHE[m.id] == null && m.bookId) { try { if (!_bookStore && typeof makeTextStore === "function") _bookStore = makeTextStore("LisaReadDB", "books"); MAT_CACHE[m.id] = String((_bookStore && await _bookStore.get(m.bookId)) || ""); } catch (e) { MAT_CACHE[m.id] = ""; } continue; }
      if (MAT_CACHE[m.id] == null) { try { MAT_CACHE[m.id] = String(await st.get(m.id) || ""); } catch (e) { MAT_CACHE[m.id] = ""; } }
    }
  }
  // 按空行切段，太长的段再按字数切，每段带着出处
  // PDF 那几份每页开头有「〔PDF 第 N 页〕」：每段记住自己在第几页，被切开的后半段也补上页码（不然老师看到的是没页码的一截）
  function materialChunks(name, text) {
    const out = [];
    let page = 0;
    String(text || "").split(/\n\s*\n/).forEach(function (para) {
      const p = para.trim();
      const pm = p.match(/^〔PDF 第 (\d+) 页〕/);
      if (pm) page = Number(pm[1]);
      for (let i = 0; i < p.length; i += MAT_CHUNK) {
        const piece = p.slice(i, i + MAT_CHUNK);
        out.push({ name: name, page: page, text: (page && !(i === 0 && pm) ? "〔PDF 第 " + page + " 页·接上〕\n" : "") + piece });
      }
    });
    return out;
  }
  // 她点名「第十七页／第 17 页／p17」：认出页码，那几段优先挑
  function cnToInt(s) {
    const CN_NUM = { 零: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    if (/^\d+$/.test(s)) return Number(s);
    let n = 0, cur = 0;
    for (const ch of s) {
      if (ch in CN_NUM) cur = CN_NUM[ch];
      else if (ch === "十") { n += (cur || 1) * 10; cur = 0; }
      else if (ch === "百") { n += (cur || 1) * 100; cur = 0; }
    }
    return n + cur;
  }
  function askedPages(query) {
    const set = new Set();
    const re = /第\s*([0-9]+|[零一二两三四五六七八九十百]+)\s*页|\bp\.?\s*([0-9]+)\b|([0-9]+)\s*页/gi;
    let m;
    while ((m = re.exec(String(query || "")))) { const v = cnToInt(m[1] || m[2] || m[3]); if (v > 0) set.add(v); }
    return set;
  }
  // 一段跟这一节有多相关：数问句里的词（两个字一组）在这段里出现了几个
  function chunkScore(text, grams) {
    let n = 0;
    grams.forEach(function (g) { if (text.indexOf(g) > -1) n++; });
    return n;
  }
  function queryGrams(query) {
    const q = String(query || "").toLowerCase().replace(/\s+/g, " ");
    const set = new Set();
    q.split(/[^\u4e00-\u9fa5a-z0-9\u3040-\u30ff]+/).forEach(function (w) {
      if (!w) return;
      if (/^[a-z0-9]+$/.test(w)) { if (w.length > 2) set.add(w); return; }
      for (let i = 0; i + 1 < w.length; i++) set.add(w.slice(i, i + 2));
    });
    return Array.from(set);
  }
  // 挑几段给模型。资料加起来不多就整份给；多了就挑最相关的，按原来的先后排回去（读着才顺）。
  function materialText(cur, query, budget) {
    const list = (cur && cur.materials) || [];
    if (!list.length) return "";
    const cap = budget || MAT_BUDGET;
    const chunks = [];
    list.forEach(function (m) { materialChunks(m.name, MAT_CACHE[m.id]).forEach(function (c) { chunks.push(c); }); });
    if (!chunks.length) return "";
    let picked;
    const total = chunks.reduce(function (n, c) { return n + c.text.length; }, 0);
    if (total <= cap) picked = chunks;
    else {
      const grams = queryGrams(query).map(function (g) { return g.toLowerCase(); });
      const pages = askedPages(query);
      const ranked = chunks.map(function (c, i) { return { c: c, i: i, s: chunkScore(c.text.toLowerCase(), grams) + (c.page && pages.has(c.page) ? 1000 : 0) }; })
        .sort(function (a, b) { return b.s - a.s || a.i - b.i; });
      let used = 0; picked = [];
      for (let k = 0; k < ranked.length && used < cap; k++) { picked.push(ranked[k]); used += ranked[k].c.text.length; }
      picked = picked.sort(function (a, b) { return a.i - b.i; }).map(function (x) { return x.c; });
    }
    let last = "";
    return "【她传上来的资料（" + (total <= cap ? "全部" : "挑了跟这节有关的几段") + "）】\n"
      + picked.map(function (c) { const head = c.name !== last ? "〔" + c.name + "〕\n" : ""; last = c.name; return head + c.text; }).join(total <= cap ? "\n\n" : "\n…\n")
      + "\n这是她正在学的那份东西：讲法、术语、例题尽量跟着它走；它没讲到的，你照自己会的补，顺口说一句这是资料外的。"
      + (SC.bookProgressLine && SC.bookProgressLine(cur) ? "\n" + SC.bookProgressLine(cur) : "")
      + (picked.some(function (c) { return c.page; }) ? "\n〔PDF 第 N 页〕是文件里的第几页。她说「第几页」多半指书上印的页码，可能跟它差几页——对不上时先在那几页正文里找印着的页码再对；资料里真没有那一页，就直说没看到，别编那页上有什么。" : "");
  }
  // 按数字筛（群友 2026-10-08：「让他找词频大于等于 8 的，他一直漏掉单词，换了模型也一样」）。
  //   漏的根子不在模型：资料一长，他每轮只拿到挑出来的那 6000 来字，筛的时候大半本根本不在他面前；
  //   就算在，一长串「词＋小数字」逐个比对也是模型最容易跳的活。所以她一开口要按数字筛，
  //   这一下由代码把【全文】里每个「词^数字」都过一遍，筛好的名单整份交给他——他负责讲，不负责数。
  function numFilterAsk(text) {
    const t = String(text || "");
    if (!/词频|频率|考频|频次|次数|上标|小数字|出现/.test(t)) return null;
    const m = /(大于等于|不少于|不低于|至少|>=|≥|大于|超过|多于|>)\s*(\d{1,4})|(\d{1,4})\s*(?:次)?\s*(及以上|以上|或以上|往上)/.exec(t);
    if (!m) return null;
    // 「没标数字的也算」：词表里没挂小数字的那些她也要（她的书里不标＝高频）
    const bare = /(没有?标|没带|不标|不带|没挂)[^，。,.]{0,8}(数字|小数字|上标|词频|频率)?[^，。,.]{0,6}(也算|也要|算进|也包括|都算)/.test(t);
    if (m[2]) return { n: +m[2], strict: /^(大于|超过|多于|>)$/.test(m[1]), bare: bare };
    return { n: +m[3], strict: false, bare: bare };
  }
  function numFilterText(cur, ask) {
    const list = (cur && cur.materials) || [];
    if (!ask || !list.length) return "";
    const seen = {}, out = [];
    list.forEach(function (mt) {
      const txt = String(MAT_CACHE[mt.id] || ""), re = /([A-Za-z][A-Za-z'\-]*)\s*\^\s*(\d{1,4})/g;
      let x;
      while ((x = re.exec(txt))) {
        const w = x[1], v = +x[2], k = w.toLowerCase();
        if ((ask.strict ? v > ask.n : v >= ask.n) && !seen[k]) { seen[k] = 1; out.push(w + "(" + v + ")"); }
      }
    });
    // 没挂数字的：只认【一行打头】的那个英文词（词表一行一个词），例句里的英文不算
    const bareOut = [];
    if (ask.bare) list.forEach(function (mt) {
      String(MAT_CACHE[mt.id] || "").split(/\n/).forEach(function (line) {
        //   词后面跟的得是释义／音标／词性／行尾，不能还是英文——不然「The apple is red.」这种例句也会被收进来
        const y = /^\s*(?:\d{1,4}\s*[.、)）]\s*)?([A-Za-z][A-Za-z'\-]*)(?=\s*(?:$|[^A-Za-z\s^]|(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|aux)\.))/.exec(line);
        if (!y) return;
        const k = y[1].toLowerCase();
        if (k.length < 2 || seen[k]) return;
        seen[k] = 1; bareOut.push(y[1]);
      });
    });
    if (!out.length && !bareOut.length) return "";
    return "【从她资料全文里按数字筛出来的（app 逐个数过全文，一个不漏）】条件：上标数字" + (ask.strict ? "大于 " : "大于等于 ") + ask.n
      + (ask.bare ? "，外加没标数字的" : "") + "，共 " + (out.length + bareOut.length) + " 个，按资料里出现的先后：\n"
      + (out.length ? (ask.bare ? "标了数字的 " + out.length + " 个：" : "") + out.join("、") : "")
      + (bareOut.length ? "\n没标数字的 " + bareOut.length + " 个（每行打头那个词）：" + bareOut.join("、") : "")
      + "\n她要的就是这份：照这份给她，别自己再从上面那几段资料里重数（那几段只是挑出来的一部分，数出来一定少），也别删别添；要分组、讲用法、出题都从这份里来。";
  }
  // 读她选的那个文件：txt/md 自己认编码，pdf 抽文字层
  async function readMaterialFile(f, onProg) {
    const isPdf = /\.pdf$/i.test(f.name) || (f.type && f.type.indexOf("pdf") >= 0);
    // Word 和 epub 跟一起读同一套解析（群友 2026-10-14：扫描 PDF 用 WPS 转成 Word，一起读能导，一起学选不中）
    const isDocx = /\.docx$/i.test(f.name) || (f.type && f.type.indexOf("wordprocessingml") >= 0);
    const isEpub = /\.epub$/i.test(f.name) || (f.type && f.type.indexOf("epub") >= 0);
    if (/\.doc$/i.test(f.name)) throw new Error("老的 .doc 读不了，在 WPS 里另存为 .docx 再传");
    if (isDocx || isEpub) {
      const fn = isDocx ? (typeof docxToText === "function" ? docxToText : null) : (typeof epubToText === "function" ? epubToText : null);
      if (!fn) throw new Error("这台设备读不了这种文件，存成 txt 再传");
      const t2 = String(await fn(await f.arrayBuffer()) || "");
      if (!t2.trim()) throw new Error("这份文件里没读到文字");
      return { text: t2, kind: "txt" };
    }
    const isTxt = /\.(txt|md|markdown)$/i.test(f.name) || (f.type && f.type.indexOf("text") >= 0);
    if (!isPdf && !isTxt) throw new Error("现在能读 .txt、.md、.docx、.epub 和带文字层的 .pdf；拍的书页用课上的发图片");
    // 每页前面标「〔PDF 第 N 页〕」：她说「第十七页」时老师才知道是哪一页（书上印的页码可能跟 PDF 的第几页对不上，两个都在）
    const text = isPdf ? await extractPdfText(f, onProg, { pageMarks: true }) : await readTextFileSmart(f);
    if (!String(text || "").trim()) throw new Error(isPdf ? "没读到文字——这份 PDF 可能是扫描图，拍的书页用课上的发图片" : "这个文件是空的");
    return { text: String(text), kind: isPdf ? "pdf" : "txt" };
  }
  // 课上直接发文件（她 2026-11-04「一起学全部模式都搞可以上传文件吧」）：每个模式的输入栏共用这一份。
  //   图照旧当图；文档读成字。有课程的（认真教、三人）收进这门课的「资料」，老师按需翻；
  //   没课程的（一起研究、自习、你来教）把正文直接夹在这一条里，封顶 DOC_CAP 字。
  const DOC_CAP = 12000;
  const isImgFile = f => !!f && ((f.type && f.type.indexOf("image/") === 0) || /\.(png|jpe?g|gif|webp|heic|heif)$/i.test(f.name || ""));
  async function studyDocEntry(file, typed, curId) {
    const got = await readMaterialFile(file);
    const name = String(file.name || "文件").replace(/\.(txt|md|markdown|pdf|docx|epub)$/i, "").slice(0, 60);
    const t = String(got.text || "");
    if (curId) {
      await saveMaterialText(curId, name, got.kind, t);
      return { content: (typed ? typed + "\n\n" : "") + "〔她传了一份资料《" + name + "》，已收进这门课的资料里〕", doc: name, docChars: t.length, typed: typed || "" };
    }
    return { content: (typed ? typed + "\n\n" : "") + "〔她传了一份文件《" + name + "》" + (t.length > DOC_CAP ? "，太长，只带了前 " + DOC_CAP + " 字" : "") + "，正文如下〕\n" + t.slice(0, DOC_CAP), doc: name, docChars: t.length, typed: typed || "" };
  }
  // 气泡上只露文件名和字数，正文不摊开
  const docShow = (m, field) => m && m.doc ? (m.typed ? m.typed + "\n" : "") + "📄 《" + m.doc + "》 · " + m.docChars + " 字" : (m ? m[field] : "");
  async function addMaterial(curId, file, onProg) {
    const got = await readMaterialFile(file, onProg);
    return saveMaterialText(curId, String(file.name || "资料").replace(/\.(txt|md|markdown|pdf|docx|epub)$/i, ""), got.kind, got.text);
  }
  // 一份正文收进这门课的资料：她传的文件、老师递来的讲义都走这一处
  async function saveMaterialText(curId, name, kind, text) {
    const st = matStore();
    if (!st) throw new Error("这台设备存不了资料");
    const got = { kind: kind, text: String(text || "") };
    const id = "mat_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    await st.put(id, got.text);
    MAT_CACHE[id] = got.text;
    const cur = findCurriculum(curId);
    if (!cur) { try { await st.del(id); } catch (e) {} throw new Error("找不到这门课"); }
    const meta = { id: id, name: String(name || "资料").slice(0, 60), kind: got.kind, chars: got.text.length, addedAt: Date.now() };
    saveCurriculum(Object.assign({}, cur, { materials: (cur.materials || []).concat([meta]), updated_at: Date.now() }));
    return meta;
  }
  async function removeMaterial(curId, id) {
    const cur = findCurriculum(curId);
    if (cur) saveCurriculum(Object.assign({}, cur, { materials: (cur.materials || []).filter(function (m) { return m.id !== id; }), updated_at: Date.now() }));
    delete MAT_CACHE[id];
    const st = matStore();
    if (st) { try { await st.del(id); } catch (e) {} }
  }

  // ---- 房间里收着哪几门课（她 2026-09-23：「给 A 开了三个一起学，只有 1、2 我想放进来」）----
  // 一门课住在哪间房，就是它身上那一戳 roomId（建课时戳的那一格，chat-rooms.js 也照它判写回）。
  // ⚠️不另存一张「房里有哪几门」的表：那就是同一件事两份，挪了一边另一边不知道。
  //   认真教/一教一学＝一门课（x_curricula）；一起研究没有课，一张研究纸就是一门（curriculum_id 为空的课页）。
  // ---- nv1 轮次导演（§8）：纯本地规则，不为“下一位是谁”额外烧一整次模型 ----
  // 角色真正说什么仍由各自的主池生成；这里只做不涉及声纹/人格的轮次路由。
  function directNv1(_active, session, teacher, peer, ctx) {
    // 只决定【这一轮以谁为主】，不决定谁闭嘴：两个人在同一次生成里一起写，
    //   谁接、接几句、同学插不插嘴，由那一次生成按场面排（她 2026-09-23：「为什么不是一棒两个人说」）。
    const transcript = tail((session && session.transcript) || [], 12);
    const last = transcript[transcript.length - 1] || {};
    const text = last.role === "user" ? String(last.content || "") : "";
    const teacherName = String((teacher && teacher.name) || "");
    const peerName = String((peer && peer.name) || "");
    const asksTeacher = teacherName && text.indexOf(teacherName) >= 0;
    const asksPeer = peerName && text.indexOf(peerName) >= 0;
    if (asksTeacher && !asksPeer) return { lead: "teacher", named: true };
    if (asksPeer && !asksTeacher) return { lead: "peer", named: true };
    if (/老师|讲(?:一下|讲)?|解释|教我|答案|怎么做|为什么|请问|求解/.test(text)) return { lead: "teacher", named: false };
    if (/同学|一起(?:想|讨论|试)|你觉得|怎么看|轮到你|搭档/.test(text)) return { lead: "peer", named: false };
    return { lead: peerTurnsFirst(transcript, teacher, peer) ? "peer" : "teacher", named: false };
  }
  function peerTurnsFirst(transcript, teacher, peer) {
    let teacherTurns = 0, peerTurns = 0;
    const teacherName = String((teacher && teacher.name) || ""), peerName = String((peer && peer.name) || "");
    transcript.forEach(function (m) {
      if (!m || m.role === "user") return;
      if (String(m.speakerId || m.charId || "") === String(teacher && teacher.id) || String(m.name || "") === teacherName) teacherTurns++;
      if (String(m.speakerId || m.charId || "") === String(peer && peer.id) || String(m.name || "") === peerName) peerTurns++;
    });
    return peerTurns < teacherTurns;
  }

  // ---- 能力档推定（§6）：从人设判断能否认真教该科目 --------------------
  async function inferAbility(active, char, subject, worldbook) {
    const sys = "根据角色的人设" + (worldbook ? "与世界书" : "") + "，判断 TA 能不能教一个初学者学『" + subject + "』。" +
      "【判据放宽】：只要 TA 的职业、专业、身份、特长或经历跟这门学问直接相关，就算能教（canTeach=true）——" +
      "例如程序员/工程师教编程，母语者或语言老师教该语言，某领域从业者、学者、爱好者教该领域，都算能教，不要求 TA 是顶尖专家。" +
      "只有当 TA 跟这门学问明显八竿子打不着、人设里完全没有相关线索时，才 canTeach=false。拿不准时倾向 true。" +
      "只输出 JSON：{\"canTeach\":true或false,\"level\":\"入门/进阶/精通/无\",\"posture\":\"若不会，一句话态度\"}";
    const u = "【要学的】" + subject + "\n【角色人设】" + (char.persona || "（空）") + (typeof charLangLine === "function" ? charLangLine(char) : "") + (worldbook ? "\n【世界书】" + worldbook : "");
    try {
      // ⚠️原来判不出来（调用失败、输出被截、JSON 没认出来）一律当「教不了」——人设写得越长越容易撞上，
      //   于是一个通篇写着「极度精通考研英语」的老师被判成教不了英文（群友 2026-10-08）。
      //   判据本来就是「拿不准时倾向 true」，判不出来更该放行；真教不了才问她。
      const raw = await callAI(active, sys, [{ role: "user", content: u }], {});
      const d = extractJSON(raw);
      if (!d || d.canTeach == null) return { canTeach: true, level: "", posture: "" };
      const no = d.canTeach === false || String(d.canTeach).trim().toLowerCase() === "false";
      return { canTeach: !no, level: d.level || "", posture: d.posture || "" };
    } catch (e) { return { canTeach: true, level: "", posture: "" }; }
  }

  // ---- 起草【本节 session】的小大纲：承接这门课之前的进度，设计合适的下一步 --------
  // priorCtx = 往期 session 摘要 + 上次 outline 小节标题 + 上次进度，喂给模型做衔接。
  async function draftSessionOutline(active, goal, worldbook, level, priorCtx, focus) {
    const lv = (level || "").trim();
    const first = !priorCtx || !priorCtx.trim();
    const startBlock = first
      ? (lv ? "这是这门课的第一节。学习者不是零基础，现有水平：「" + lv + "」——从合适的起点切入，别从零讲起。"
            : "这是这门课的第一节，学习者零基础，从最开头切入。")
      : "这【不是】第一节。下面给了这门课之前几节学到哪、掌握了什么、卡在哪——请**接着往下设计这一节**：复习一两个薄弱点，然后推进到合适的下一步，别重复已学牢的、也别跳太远。";
    const focusBlock = (focus && focus.trim()) ? "学习者说这节想侧重：「" + focus.trim() + "」，尽量照顾。" : "";
    const sys = "你是课程设计师，正为『" + goal + "』这门课设计**其中一节课**（一次 session，约够聊一阵）的小大纲。" +
      startBlock + focusBlock +
      "把这一节拆成 2~5 个循序渐进的小节（不是整门课，就这一次）。每个小节含：稳定 id（英文小写下划线）、title、objectives(1~2条)、" +
      "grammar/要点数组[{id(英文小写),label(中文短标签),note(一句说明)}]、vocab(若适用,数组)、can_do(学完能做到,1~2条)。" +
      "level 填这一节的难度定位。只输出 JSON：{\"level\":\"…\",\"language\":\"中文\",\"units\":[...]}。不要 markdown。";
    const u = "课程目标：" + goal + (lv ? "\n我的基础：" + lv : "") + (priorCtx && priorCtx.trim() ? "\n\n【这门课之前的记录】\n" + priorCtx.trim() : "\n（这是第一节）");
    const raw = await callAI(active, sys, [{ role: "user", content: u }], {});
    const d = extractJSON(raw) || {};
    // 稳健：模型常漏 id，别因缺 id 把小节整个丢掉——按序补 id（单元 & 要点都补）
    let units = Array.isArray(d.units) ? d.units.filter(function (x) { return x && x.title; }) : [];
    const usedUnits = new Set(), usedPoints = new Set();
    function uniqueId(raw, fallback, used) {
      let base = String(raw || "").trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || fallback;
      let id = base, n = 2;
      while (used.has(id)) { id = base + "_" + n; n++; }
      used.add(id);
      return id;
    }
    units = units.map(function (x, i) {
      const uid = uniqueId(x.id, "unit_" + (i + 1), usedUnits);
      let rawGrammar = Array.isArray(x.grammar) ? x.grammar.filter(function (g) { return g && g.label; }) : [];
      // 没有可追踪要点的单元永远无法出合法题卡或完成结课；至少补一个核心能力点。
      if (!rawGrammar.length) rawGrammar = [{ id: "core", label: (x.objectives && x.objectives[0]) || x.title, note: "本小节的核心能力" }];
      const grammar = rawGrammar.map(function (g, gi) {
        const raw = String(g.id || ("g" + (gi + 1))).toLowerCase().replace(/[^a-z0-9_]+/g, "_");
        return Object.assign({}, g, { id: uniqueId(uid + "__" + (raw || ("g" + (gi + 1))), uid + "__g" + (gi + 1), usedPoints) });
      });
      return Object.assign({}, x, { id: uid, grammar: grammar });
    });
    if (!units.length) throw new Error("大纲起草失败，请重试");
    return { level: d.level || (lv || "入门"), language: d.language || "中文", units: units };
  }

  // 换一版时把她留着的那几节插回原位（同名的新小节不要，id 撞了给新的改名）
  function mergeKeptUnits(outline, kept) {
    if (!kept || !kept.length) return outline;
    const keepTitles = new Set(kept.map(function (x) { return String(x.u.title || "").trim(); }));
    const keepIds = new Set(kept.map(function (x) { return x.u.id; }));
    const fresh = (outline.units || []).filter(function (u) { return !keepTitles.has(String(u.title || "").trim()); })
      .map(function (u, k) { return keepIds.has(u.id) ? Object.assign({}, u, { id: u.id + "_n" + k }) : u; });
    const out = fresh.slice();
    kept.slice().sort(function (a, b) { return a.i - b.i; }).forEach(function (x) { out.splice(Math.min(x.i, out.length), 0, x.u); });
    return Object.assign({}, outline, { units: out });
  }

  // ---- 结算一节课，浓缩成 1~2 句给课程记忆（下次开新 session 会读到）--------
  async function summarizeStudySession(active, session, ctx) {
    const userName = (ctx.profile && ctx.profile.name) || "用户";
    const conv = tail(session.transcript, 40).map(function (m) {
      return (m.role === "user" ? userName : (m.name || "老师")) + "：" + m.content;
    }).join("\n");
    if (!conv.trim()) return "";
    const outline = session.outline || {};
    const covered = (outline.units || []).map(function (u) { return u.title; }).join("、");
    const sys = "把这一节『" + session.subject + "』的学习，浓缩成 1~2 句给下次上课的备忘：这次讲/练了什么、" + userName + "掌握得怎样、哪里还卡着/下次该接着做什么。具体、可复用。只输出正文。";
    try {
      const progress = progressText(outline.units || [], session.progress || {});
      return (await callAI(active, sys, [{ role: "user", content: "【本节安排】" + covered + "\n" + progress + "\n【对话】\n" + conv }], {})).trim();
    } catch (e) { return ""; }
  }

  async function summarizeCostudyContext(active, session, ctx) {
    const progress = session && session.progress || {};
    const buffered = Array.isArray(progress.summary_buffer) ? progress.summary_buffer : [];
    if (!buffered.length) return String(progress.running_summary || "");
    const userName = (ctx.profile && ctx.profile.name) || "用户";
    const old = String(progress.running_summary || "").trim();
    const fresh = buffered.map(function (m) {
      return (m.role === "user" ? userName : (m.name || "同伴")) + "：" + String(m.content || "");
    }).join("\n");
    const sys = "把一段共同研究记录合并进已有摘要。只保留可继续研究所需的信息：研究问题、已确认事实、仍只是推测的内容、证据或例子、未解决问题、下一步验证办法和重要术语。" +
      "不能把推测写成事实，不能发明来源，也不要写聊天气氛或空泛评价。输出 JSON：{\"summary\":\"不超过1600字的结构化研究摘要\"}。";
    const raw = await callAI(active, sys, [{ role: "user", content: (old ? "【已有摘要】\n" + old + "\n\n" : "") + "【需要并入的较早记录】\n" + fresh }], {});
    const d = extractJSON(raw) || {};
    return String(d.summary || raw || old).trim().slice(0, 6400);
  }

  async function generateStudyNote(active, session, char, ctx) {
    const outline = session.outline || {};
    const progress = session.progress || {};
    const userName = (ctx.profile && ctx.profile.name) || "用户";
    const conv = tail(session.transcript, 36).map(function (m) {
      return (m.role === "user" ? userName : (m.name || "老师")) + "：" + m.content;
    }).join("\n");
    const sys = "你是「" + (char && char.name || "老师") + "」，刚教完『" + session.subject + "』这一节。" +
      "请按你的人设留一张简短、真诚的课后小纸条，但所有学习判断必须依据真实作答证据，不能因为你讲过就夸用户学会，也不要学校成绩单腔。" +
      "只输出 JSON：{\"achieved\":\"今天真正做到的一件事\",\"strength\":\"有证据的一个优点，没有就坦白写仍在起步\"," +
      "\"weak\":\"还没稳的具体点，没有则写下一步挑战\",\"next\":\"下次开场先做什么\",\"note\":\"你以角色口吻留的一两句小纸条\"}。";
    const u = "【角色人设】\n" + (char && char.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(char) : "") + "\n\n" + progressText(outline.units || [], progress) +
      "\n\n【本节真实对话】\n" + conv;
    const raw = await callAI(active, sys, [{ role: "user", content: u }], {});
    const d = extractJSON(raw) || {};
    return {
      achieved: String(d.achieved || "完成了这一节的学习与作答").slice(0, 180),
      strength: String(d.strength || "仍在积累证据").slice(0, 180),
      weak: String(d.weak || progress.notes || "下次再做一次独立回忆").slice(0, 180),
      next: String(d.next || "先复习今天的薄弱点").slice(0, 180),
      note: String(d.note || "今天先到这里，下次接着来。").slice(0, 240),
      authorId: char && char.id || null, authorName: char && char.name || "老师", ts: Date.now()
    };
  }

  // ---- checkpoint（§7）：手动触发，单独一次 JSON，对照 can_do 结算（读本节 outline）-------
  async function runCheckpoint(active, session, char, ctx) {
    const outline = session.outline;
    const units = outline && outline.units;
    if (!Array.isArray(units) || !units.length) throw new Error("本节没有大纲");
    const cp = session.progress || {};
    const unit = units.find(function (u) { return u.id === cp.current_unit; }) || units[0];
    const gram = (unit.grammar || []).map(function (g) { return g.id + "(" + g.label + ")"; }).join("、");
    const conv = tail(session.transcript, 30).map(function (m) {
      return (m.role === "user" ? userName(ctx.profile) : m.name) + "：" + m.content;
    }).join("\n");
    const sys = "你在给一堂课的【结课小测】做证据式结算。当前单元「" + unit.title + "」，要点(用 id)：" + gram + "。" +
      "能做到清单：" + (unit.can_do || []).join("；") + "。" +
      "只依据最近一次标有【结课小测】的题目和它后面用户亲自给出的答案来判断，老师自己的讲解、用户说『懂了』都不能当证据。" +
      "mastery 的 key 必须是要点 id（不是中文标签），值 0~2：0答错、1需提示/部分正确、2独立答对；3只能留给未来隔时复习再次独立答对。" +
      "若没有看到小测后的真实用户答案，completed 必须 false。mistakes 只列本次暴露的薄弱点。" +
      "只输出扁平 JSON：{\"completed\":true或false,\"mastery\":{\"<id>\":0-2},\"mistakes\":[{\"point_id\":\"<id>\",\"note\":\"具体错因\"}],\"notes\":\"给下次的一句提醒\"}。";
    const raw = await callAI(active, sys, [{ role: "user", content: "【教学对话】\n" + conv }], {});
    const d = extractJSON(raw) || {};
    return { completed: !!d.completed, mastery: d.mastery && typeof d.mastery === "object" ? d.mastery : {}, mistakes: Array.isArray(d.mistakes) ? d.mistakes : [], notes: d.notes || "" };
  }

  // ---- 暴露给 UI 层 --------------------------------------------------
  // ── 学习概况（她 2026-09-28：「地基和燃料都是现成的，仪表盘缺的只是一层把已有数据画出来的皮」）──
  // ⚠️零新数据：只读这门课已经在存的那几样——
  //   · 每节课 progress.mastery（要点 id → 0 新学 / 1 待复习 / 2 基本会 / 3 稳，同 progressText 那张口径）
  //   · progress.mistakes（结课批改暴露的错因）＋ memory.review_items 上的 wrongCount / hintedCount（错题本那张卡）
  //   · review_items.nextReviewAt（艾宾浩斯那条线上的到期时间）
  //   · transcript 里她自己说话的那些时间（按本地日期数「学了几天」）
  // 同一个要点在好几节课里都出现过：取最后更新那一节的掌握度（新的覆盖旧的）。
  // 同一次答错可能同时记在 mistakes 和那张复习卡上：两边取大的，不相加，免得一道题算两次。
  // 哪天学过（她 2026-11-28 剧情闯关第二步「火苗」）：复习卡的 updatedAt 每答一次就被盖掉，过去哪天学过留不住，连着几天算不出来。
  //   所以单记一份日子：任何一处答题都走 updateCurriculumReview，就在那儿记一天；「这周」和火苗都从 studyDayKeys 读这一份
  // 现实时间：学习是她自己现实里哪天学过（连着几天的火苗），不跟角色的虚拟钟
  const studyDayKey = function (ts) { const d = new Date(ts); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function addStudyDay(list, ts) { const k = studyDayKey(ts || Date.now()), a = Array.isArray(list) ? list : []; return a.indexOf(k) >= 0 ? a : a.concat([k]).slice(-400); }
  function studyDayKeys(cur, sessions) {
    const days = new Set((cur && Array.isArray(cur.studyDays)) ? cur.studyDays : []);
    (Array.isArray(sessions) ? sessions : []).forEach(function (x) { if (x && cur && x.curriculum_id === cur.id) (x.transcript || []).forEach(function (m) { if (m && m.role === "user" && m.ts) days.add(studyDayKey(m.ts)); }); });
    ((cur && cur.memory && cur.memory.review_items) || []).forEach(function (x) { if (x && x.updatedAt) days.add(studyDayKey(x.updatedAt)); });
    return days;
  }
  // 连着学了几天：今天还没学也不断，从昨天往回数（学习面板和火苗共用这一个）
  function streakOf(days, now) {
    const cursor = new Date(now || Date.now()); cursor.setHours(12, 0, 0, 0);
    if (!days.has(studyDayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
    let n = 0; while (days.has(studyDayKey(cursor.getTime()))) { n++; cursor.setDate(cursor.getDate() - 1); }
    return n;
  }
  function studyStreak(cur, sessions, now) { return streakOf(studyDayKeys(cur, sessions), now); }
  function studyDashboard(cur, sessions, now) {
    const t = now || Date.now();
    const sess = (Array.isArray(sessions) ? sessions : []).filter(function (x) { return x && (!cur || x.curriculum_id === cur.id); })
      .slice().sort(function (a, b) { return Number(a.updated_at || 0) - Number(b.updated_at || 0); });
    const label = {}, level = {}, miss = {};
    const days = new Set(cur && Array.isArray(cur.studyDays) ? cur.studyDays : []);   // 单记的那份日子（studyDayKeys 同一份）
    let first = 0;
    const dayKey = studyDayKey;
    sess.forEach(function (x) {
      ((x.outline && x.outline.units) || []).forEach(function (u) {
        (u.grammar || []).forEach(function (g) { if (g && g.id != null && !label[g.id]) label[g.id] = g.label || String(g.id); });
      });
      const p = x.progress || {};
      Object.keys(p.mastery || {}).forEach(function (k) {
        const v = Number(p.mastery[k]);
        if (Number.isFinite(v)) level[k] = Math.max(0, Math.min(3, Math.round(v)));
      });
      (p.mistakes || []).forEach(function (m) { if (m && m.pointId != null) miss[m.pointId] = (miss[m.pointId] || 0) + 1; });
      (x.transcript || []).forEach(function (m) {
        const ts = Number(m && m.ts);
        if (m && m.role === "user" && ts > 0) { days.add(dayKey(ts)); if (!first || ts < first) first = ts; }
      });
    });
    const items = (cur && cur.memory && Array.isArray(cur.memory.review_items)) ? cur.memory.review_items : [];
    const wrong = {};
    items.forEach(function (x) {
      if (!x || x.pointId == null) return;
      wrong[x.pointId] = (wrong[x.pointId] || 0) + (Number(x.wrongCount) || 0) + (Number(x.hintedCount) || 0);
    });
    const dist = [0, 0, 0, 0];
    Object.keys(level).forEach(function (k) { dist[level[k]]++; });
    const pits = Object.keys(Object.assign({}, miss, wrong)).map(function (k) {
      return { pointId: k, label: label[k] || k, count: Math.max(miss[k] || 0, wrong[k] || 0), level: level[k], cause: causeOf(items, k) };
    }).filter(function (x) { return x.count > 0; })
      .sort(function (a, b) { return b.count - a.count; }).slice(0, 3);
    const end = new Date(t); end.setHours(23, 59, 59, 999);
    const dueToday = items.filter(function (x) { return x && Number(x.nextReviewAt) > 0 && Number(x.nextReviewAt) <= end.getTime(); }).length;
    const dueNow = items.filter(function (x) { return x && Number(x.nextReviewAt) > 0 && Number(x.nextReviewAt) <= t; }).length;
    // 复习卡上有她当天的动作（答题、翻闪卡）也算那天学过——不一定每次都在课页里开口
    items.forEach(function (x) { const ts = Number(x && x.updatedAt); if (ts > 0) { days.add(dayKey(ts)); if (!first || ts < first) first = ts; } });
    // 连续打卡：从今天往回数；今天还没学就从昨天数起（今天还没过完，不算断）
    const streak = streakOf(days, t);
    const studiedToday = days.has(dayKey(t));
    return { days: days.size, since: first || null, sessions: sess.length, points: Object.keys(level).length,
      dist: { steady: dist[3], ok: dist[2], review: dist[1], fresh: dist[0] }, pits: pits, dueToday: dueToday, dueNow: dueNow,
      dayKeys: Array.from(days), streak: streak,
      // 每日目标就两件小事：今天学过一会儿、到点的复习清零。两样都齐＝今天那格打勾
      goal: { studied: studiedToday, reviewsClear: dueNow === 0, done: studiedToday && dueNow === 0 } };
  }

  // ── 知识地图（她 2026-09-28）：整门课所有小节和要点排成一张总览 ─────────────
  // 同样零新数据：小节和要点从各节课的 outline 来（同名小节并成一个），
  // 掌握度取最后更新那一节的，点开看的是这个点真实留下的作答证据、错因和那张复习卡。
  function knowledgeMap(cur, sessions) {
    const sess = (Array.isArray(sessions) ? sessions : []).filter(function (x) { return x && cur && x.curriculum_id === cur.id; })
      .slice().sort(function (a, b) { return Number(a.updated_at || 0) - Number(b.updated_at || 0); });
    const units = [], unitByKey = {}, pointById = {};
    const items = (cur && cur.memory && Array.isArray(cur.memory.review_items)) ? cur.memory.review_items : [];
    sess.forEach(function (x) {
      ((x.outline && x.outline.units) || []).forEach(function (u) {
        const k = String(u.title || u.id || "");
        if (!unitByKey[k]) { unitByKey[k] = { key: k, title: u.title || "未命名小节", points: [] }; units.push(unitByKey[k]); }
        (u.grammar || []).forEach(function (g) {
          if (!g || g.id == null) return;
          if (!pointById[g.id]) {
            pointById[g.id] = { id: String(g.id), label: g.label || String(g.id), note: g.note || "", level: null, evidence: [], mistakes: [], item: null };
            unitByKey[k].points.push(pointById[g.id]);
          }
        });
      });
      const p = x.progress || {};
      Object.keys(p.mastery || {}).forEach(function (id) {
        const v = Number(p.mastery[id]);
        if (pointById[id] && Number.isFinite(v)) pointById[id].level = Math.max(0, Math.min(3, Math.round(v)));
      });
      (p.evidence || []).forEach(function (e) { if (e && pointById[e.pointId]) pointById[e.pointId].evidence.push(e); });
      (p.mistakes || []).forEach(function (m) { if (m && pointById[m.pointId]) pointById[m.pointId].mistakes.push(m); });
    });
    items.forEach(function (x) {
      if (!x || !pointById[x.pointId]) return;
      // 一个点可能有好几张卡（闪卡、题卡）：摆最近动过的那张
      const cur0 = pointById[x.pointId].item;
      if (!cur0 || Number(x.updatedAt || 0) > Number(cur0.updatedAt || 0)) pointById[x.pointId].item = x;
    });
    Object.keys(pointById).forEach(function (id) {
      pointById[id].evidence.sort(function (a, b) { return Number(b.ts || 0) - Number(a.ts || 0); });
    });
    return units.filter(function (u) { return u.points.length; });
  }

  // ── 单元测（她 2026-09-28）：学完一个单元，闭卷做一套 ──────────────────────
  // 跟课页里的小测是两件事：不聊天、不给提示、不让老师兜着，一口气做完再看成绩单。
  // ⚠️判分走现成的 gradeQuizAnswer；题卡形状走现成的 parseQuiz——同一种题只有一种长相。
  // ⚠️做完每一道都照常过 updateCurriculumReview：错的进错题本、对的把复习曲线往后挪，
  //   跟课页里答题是同一条路，不另开一本。成绩单本身存在 memory.tests 里（这是唯一新加的一格）。
  const TEST_CAP = 40;
  async function genUnitTest(active, cur, unit, teacher, worldbook) {
    const points = (unit && unit.points) || [];
    if (!points.length) throw new Error("这个单元还没有要点，先上一节课");
    const ids = points.map(function (p) { return p.id; });
    const book = mistakeBookItems(cur).filter(function (x) { return ids.includes(String(x.pointId)); }).slice(0, 8);
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。" +
      "现在给她出一套单元测：闭卷、没有提示、她一个人做完再看成绩。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (worldbook ? "\n【世界书】\n" + worldbook : "") +
      "\n\n【这个单元：" + unit.title + "】（point_id 只能从这里挑）\n" + points.map(function (p) {
        return "· " + p.id + "｜" + p.label + (p.note ? "｜" + p.note : "");
      }).join("\n") +
      (book.length ? "\n\n【她在这个单元栽过的题】换个问法再考，别原题照抄\n" + book.map(function (x) { return "· " + x.pointId + "：" + String(x.prompt || "").slice(0, 80); }).join("\n") : "") +
      "\n\n出 " + Math.min(12, Math.max(6, points.length * 2)) + " 道，每个要点至少一道，题型在 choice / true_false / fill_blank 之间轮换，fill_blank 至少占三分之一。" +
      "每道题只考一个点，题干自己说得清，不依赖前一道。explanation 是做完以后给她看的一句解析。" +
      "\n" + QUIZ_FILL_RULE + "\n只输出 JSON：{\"quizzes\":[{\"point_id\":\"要点 id\",\"type\":\"choice|true_false|fill_blank\",\"prompt\":\"题干\"," +
      "\"options\":[{\"id\":\"A\",\"label\":\"选项\"}],\"answer\":\"choice 填选项 id（多选题填几个 id，逗号隔开，题面写明多选）/ true_false 填 true 或 false / fill_blank 填标准答案\",\"aliases\":[\"可接受的别的写法\"],\"explanation\":\"解析\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const quizzes = parseUnitTest(raw, ids);
    if (quizzes.length < 3) throw new Error("没出成一套能用的题。老师这回写的是：\n" + String(raw || "").slice(0, 320));
    return quizzes;
  }
  function parseUnitTest(raw, allowedIds) {
    const d = extractJSON(raw) || {};
    const list = Array.isArray(d.quizzes) ? d.quizzes : [];
    return list.map(function (q) { return parseQuiz(JSON.stringify({ quiz: q })); })
      .filter(function (q) { return q && (!allowedIds || allowedIds.includes(q.pointId)); })
      .slice(0, 14)
      .map(function (q, i) { return Object.assign({}, q, { id: "ut_" + Date.now() + "_" + i, hints: [], isReview: true }); });
  }
  // ── 摸底（她 2026-12-17）：开课前从易到难测一下，老师照结果定从哪讲、技能树先亮哪些 ──
  //   不进复习卡、不进错题本（还没教过，错了不算栽）；结果记成 cur.placement，再挂一句进课程记忆让老师排课时看见
  function quizzesFromList(list, allowed, fallbackId) {
    return (Array.isArray(list) ? list : []).map(function (q, i) {
      const one = parseQuiz(JSON.stringify({ quiz: Object.assign({}, q, { point_id: q && (q.point_id || q.pointId) || fallbackId }) }));
      if (!one) return null;
      if (allowed && allowed.indexOf(one.pointId) < 0) one.pointId = fallbackId;
      return Object.assign({}, one, { id: "ut_" + Date.now() + "_" + i, hints: [], isReview: true, score: Math.max(0, Number(q.score) || 0) });
    }).filter(Boolean);
  }
  async function genPlacement(active, cur, teacher) {
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，要开始教她『" + cur.subject + "』" + (cur.level ? "（目标：" + cur.level + "）" : "") + "。开课前先给她做个摸底，看她现在到哪了。" +
      (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (cur.goal ? "\n她写的基础和目标：" + String(cur.goal).slice(0, 300) : "") +
      "\n\n出 10 到 12 道，从最基础排到接近目标的难度，每道考一块不同的内容；point_id 写这道考的那一块的简短名字（几个字）。题干自己说得清，explanation 写一句解析。" +
      "\n" + QUIZ_FILL_RULE + "\n只输出 JSON：{\"quizzes\":[{\"point_id\":\"这道考的那一块\",\"type\":\"choice|true_false|fill_blank\",\"prompt\":\"题干\",\"options\":[{\"id\":\"A\",\"label\":\"选项\"}],\"answer\":\"choice 填选项 id / true_false 填 true 或 false / fill_blank 填标准答案\",\"aliases\":[\"可接受的别的写法\"],\"explanation\":\"一句解析\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const d = extractJSON(raw) || {};
    const qs = quizzesFromList(d.quizzes, null, "摸底").slice(0, 14);
    if (qs.length < 5) throw new Error("没出成一套摸底题，再试一次");
    return qs;
  }
  function recordPlacement(curId, answers) {
    const ts = Date.now();
    const items = (answers || []).map(function (a) { return { pointId: a.quiz.pointId, type: a.quiz.type, prompt: a.quiz.prompt, answer: a.quiz.answer,
      options: a.quiz.options || [], given: String(a.answer == null ? "" : a.answer).slice(0, 300), result: a.result, explanation: a.quiz.explanation || "" }; });
    const score = items.filter(function (x) { return x.result === "correct"; }).length;
    const fresh = findCurriculum(curId); if (!fresh) return null;
    const rec = { id: "place_" + ts, unitKey: "__placement", unitTitle: "摸底", ts: ts, score: score, total: items.length, items: items };
    saveCurriculum(Object.assign({}, fresh, { placement: rec, updated_at: ts }));
    pushCurriculumSummary(curId, "placement", placementText(rec));
    return rec;
  }
  function placementText(rec) {
    if (!rec) return "";
    const ok = rec.items.filter(function (x) { return x.result === "correct"; }).map(function (x) { return x.pointId; });
    const no = rec.items.filter(function (x) { return x.result !== "correct"; }).map(function (x) { return x.pointId; });
    return "开课摸底 " + rec.score + "/" + rec.total + "。" + (ok.length ? "已经会的：" + ok.join("、") + "。" : "") + (no.length ? "还不会的：" + no.join("、") + "。" : "");
  }
  // ── 模拟卷（她 2026-12-17）：照她给的样卷（真题、往年卷）出一套仿真卷，题型、分值、难度跟着样卷走 ──
  async function genMockExam(active, cur, sessions, teacher, sample) {
    const pts = [].concat.apply([], knowledgeMap(cur, sessions).map(function (u) { return u.points; }));
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。照她给的样卷出一套模拟卷，给她考前练手。" +
      (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      "\n\n【样卷】\n" + String(sample || "").slice(0, 12000) +
      (pts.length ? "\n\n【这门课教过的要点】（考到的就用这个 id，没对上的 point_id 留空）\n" + pts.slice(0, 60).map(function (p) { return "· " + p.id + "｜" + p.label; }).join("\n") : "") +
      "\n\n题型比例、分值、难度照样卷来，内容换成新题，不照抄原题。样卷里有这里做不了的题型（作文、听力、大题）就换成能判对错的题，分值照占。最多 30 道。score 是这道的分值。" +
      "\n" + QUIZ_FILL_RULE + "\n只输出 JSON：{\"quizzes\":[{\"point_id\":\"要点 id 或空\",\"type\":\"choice|true_false|fill_blank\",\"prompt\":\"题干\",\"options\":[{\"id\":\"A\",\"label\":\"选项\"}],\"answer\":\"choice 填选项 id / true_false 填 true 或 false / fill_blank 填标准答案\",\"aliases\":[\"可接受的别的写法\"],\"explanation\":\"一句解析\",\"score\":分值}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], LONG_WRITE_OPTS());
    const d = extractJSON(raw) || {};
    const qs = quizzesFromList(d.quizzes, pts.map(function (p) { return p.id; }), "mock").slice(0, 30);
    if (qs.length < 5) throw new Error("没出成一套模拟卷。老师这回写的是：\n" + String(raw || "").slice(0, 320));
    return qs;
  }
  function mockScore(answers) {
    let got = 0, full = 0;
    (answers || []).forEach(function (a) { const sc = Number(a.quiz && a.quiz.score) || 1; full += sc; got += a.result === "correct" ? sc : a.result === "partial" ? sc / 2 : 0; });
    return { got: Math.round(got * 10) / 10, full: full };
  }
  // 交卷：每道题照常过复习卡那条路，再把整张成绩单存下来。answers: [{ quiz, answer, result }]
  function recordUnitTest(curId, unit, answers) {
    const ts = Date.now();
    (answers || []).forEach(function (a) {
      if (!a || !a.quiz) return;
      updateCurriculumReview(curId, { id: "unit_test" }, a.quiz, {
        result: a.result === "correct" ? "correct" : a.result === "partial" ? "partial" : "incorrect",
        support: "none", confidence: "sure", ts: ts, answer: a.answer
      });
    });
    const fresh = findCurriculum(curId);
    if (!fresh) return null;
    const mem = Object.assign({ summaries: [], review_items: [] }, fresh.memory || {});
    const score = (answers || []).filter(function (a) { return a && a.result === "correct"; }).length;
    const rec = { id: "test_" + ts + "_" + Math.floor(Math.random() * 1e6), unitKey: unit.key, unitTitle: unit.title, ts: ts, score: score, total: (answers || []).length,
      items: (answers || []).map(function (a) { return { pointId: a.quiz.pointId, type: a.quiz.type, prompt: a.quiz.prompt, answer: a.quiz.answer,
        options: a.quiz.options || [], given: String(a.answer == null ? "" : a.answer).slice(0, 300), result: a.result, explanation: a.quiz.explanation || "" }; }) };
    mem.tests = (mem.tests || []).concat([rec]).slice(-TEST_CAP);
    saveCurriculum(Object.assign({}, fresh, { memory: mem, updated_at: ts }));
    return rec;
  }
  // 这个单元上一次的成绩（不含刚交的这张）。
  // ⚠️按编号排除、按存进去的先后取，不比时间戳：两次交卷落在同一毫秒时，比时间就找不到「上一次」。
  function lastUnitTest(cur, unitKey, excludeId) {
    const tests = (cur && cur.memory && cur.memory.tests) || [];
    const hit = tests.filter(function (x) { return x && x.unitKey === unitKey && x.id !== excludeId; });
    return hit[hit.length - 1] || null;
  }
  // 按要点算一张成绩单里的对错：{ pointId: { right, total } }
  function testByPoint(rec) {
    const out = {};
    ((rec && rec.items) || []).forEach(function (x) {
      const o = out[x.pointId] || (out[x.pointId] = { right: 0, total: 0 });
      o.total++; if (x.result === "correct") o.right++;
    });
    return out;
  }

  // ── 考试倒计时（她 2026-09-28）：课身上记一格 exam:{ name, date:"YYYY-MM-DD" } ─────
  // 老师也看得到（curriculumMemoryText 那一处），排课和复习量跟着这个日子走。
  function examCountdown(cur, now) {
    const ex = cur && cur.exam;
    if (!ex || !/^\d{4}-\d{2}-\d{2}$/.test(String(ex.date || ""))) return null;
    const p = String(ex.date).split("-").map(Number);
    const day = new Date(p[0], p[1] - 1, p[2]).getTime();
    const today = new Date(now || Date.now()); today.setHours(0, 0, 0, 0);
    return { name: String(ex.name || "考试").slice(0, 30), date: ex.date, days: Math.round((day - today.getTime()) / DAY_MS) };
  }
  // ── 冲刺计划（她 2026-12-14「我觉得可以」）：设了考试日期，让老师排一份到考试那天每天做什么；课页上摆今天那几件，能勾掉 ──
  //   cur.examPlan = { examDate, made, note, days:[{ date:"YYYY-MM-DD", todo:[...] }], done:{ date:true } }；考试日期一改，这份就作废
  function ymdOf(ts) { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function examPlanOf(cur) { const p = cur && cur.examPlan, ex = examCountdown(cur); return p && ex && p.examDate === ex.date && Array.isArray(p.days) ? p : null; }
  function examPlanToday(cur) {
    const p = examPlanOf(cur); if (!p) return null;
    const today = ymdOf(Date.now());
    // 按周排的那种：落在今天所在的那一格（最后一个不晚于今天的）
    const row = p.days.filter(function (d) { return d && d.date <= today; }).slice(-1)[0];
    return row ? { date: row.date, todo: row.todo || [], done: !!(p.done || {})[row.date] } : null;
  }
  async function genExamPlan(active, cur, sessions, teacher) {
    const ex = examCountdown(cur); if (!ex || ex.days < 0) throw new Error("先设个考试日期");
    const weekly = ex.days > 35;
    const points = curriculumPoints(cur, sessions || []).slice(0, 60);
    const book = mistakeBookItems(cur).slice(0, 20), due = dueReviewItems(cur).length;
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。她「" + ex.name + "」在 " + ex.date + "，今天 " + ymdOf(Date.now()) + "，还有 " + ex.days + " 天。"
      + "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）").slice(0, 1200)
      + "\n\n【这门课学过的要点】\n" + (points.length ? points.map(function (p) { return "· " + p.label + (p.note ? "：" + p.note : ""); }).join("\n") : "（还没上过课，照这门课的目标排）")
      + (book.length ? "\n\n【错题本里还没过的】\n" + book.map(function (x) { return "· " + String(x.prompt || "").slice(0, 50); }).join("\n") : "")
      + (due ? "\n\n现在到点该复习的有 " + due + " 道。" : "")
      + (curriculumMemoryText(cur) ? "\n\n" + curriculumMemoryText(cur).slice(0, 3000) : "")
      + "\n\n给她排一份到考试那天的冲刺计划，" + (weekly ? "离得还远，按周排：每周一条，date 写那周的周一。" : "按天排：从今天到考前一天，每天一条。")
      + "每条 todo 写一到三件具体能做完的事（学哪一块、复习哪些点、做什么练习、模拟一套），越靠近考试越偏复习和查漏，新东西越少；考前一天放轻。量照她真能做到的来，别排满。"
      + "note 是你对她说的一句话，用你自己说话的样子。\n只输出 JSON：{\"days\":[{\"date\":\"YYYY-MM-DD\",\"todo\":[\"\"]}],\"note\":\"\"}";
    const raw = await callAI(active, sys, [{ role: "user", content: "排吧。" }], { tag: "一起学·冲刺计划" });
    const d = extractJSON(raw) || {};
    const days = (Array.isArray(d.days) ? d.days : []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.date)) && Array.isArray(x.todo) && x.todo.length; })
      .map(function (x) { return { date: String(x.date), todo: x.todo.map(function (t) { return String(t).trim().slice(0, 80); }).filter(Boolean).slice(0, 3) }; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 60);
    if (!days.length) throw new Error("老师没排出来，再点一次");
    const fresh = findCurriculum(cur.id);
    saveCurriculum(Object.assign({}, fresh, { examPlan: { examDate: ex.date, made: Date.now(), weekly: weekly, note: String(d.note || "").trim().slice(0, 120), days: days, done: {} }, updated_at: Date.now() }));
    return days.length;
  }
  function markExamPlanDone(curId, date, on) {
    const fresh = findCurriculum(curId); if (!fresh || !fresh.examPlan) return;
    const done = Object.assign({}, fresh.examPlan.done || {}); if (on) done[date] = true; else delete done[date];
    saveCurriculum(Object.assign({}, fresh, { examPlan: Object.assign({}, fresh.examPlan, { done: done }), updated_at: Date.now() }));
  }
  function setExam(curId, exam) {
    const fresh = findCurriculum(curId);
    if (!fresh) return null;
    const ok = exam && /^\d{4}-\d{2}-\d{2}$/.test(String(exam.date || ""));
    const next = Object.assign({}, fresh, { exam: ok ? { name: String(exam.name || "").trim().slice(0, 30) || "考试", date: exam.date } : null, updated_at: Date.now() });
    saveCurriculum(next);
    return next;
  }

  // ── 学习时长（她 2026-09-28）：不另记表，从两样现成的时间里估 ─────────────────
  //   · 课页：同一节课里两句话隔得不超过 10 分钟，就算这段一直在学（一段开头另算 1 分钟：看题、想答案）；
  //   · 番茄钟：任务里写着这门课名字的那几场，按真专注的分钟数算（x_pomodoro_saves 里的 focusedMinutes）。
  // 两边重叠的时间只算一次——一边开着番茄钟一边在课页里答题，是同一段时间。
  const STUDY_GAP_MS = 10 * 60000;
  function studyTime(cur, sessions, pomoSaves, now) {
    const t = now || Date.now();
    const spans = [];
    (Array.isArray(sessions) ? sessions : []).filter(function (x) { return x && cur && x.curriculum_id === cur.id; }).forEach(function (x) {
      const ts = (x.transcript || []).map(function (m) { return Number(m && m.ts); }).filter(function (v) { return v > 0; }).sort(function (a, b) { return a - b; });
      let a = null, b = null;
      ts.forEach(function (v) {
        if (a == null) { a = v - 60000; b = v; return; }
        if (v - b <= STUDY_GAP_MS) b = v; else { spans.push([a, b]); a = v - 60000; b = v; }
      });
      if (a != null) spans.push([a, b]);
    });
    // 自习室挂在这门课上的那几轮（2026-10-23）：从坐下到收桌整段都算，中间安静没说话也是在学
    (Array.isArray(sessions) ? sessions : []).forEach(function (x) {
      if (!x || !cur || x.mode !== "selfstudy" || x.link_cur !== cur.id || !x.startTs) return;
      const end = x.endTs || Math.min(t, x.durationMin ? x.startTs + x.durationMin * 60000 : x.updated_at || t);
      if (end > x.startTs) spans.push([x.startTs, end]);
    });
    const subj = String(cur && cur.subject || "").trim();
    if (cur) (Array.isArray(pomoSaves) ? pomoSaves : []).forEach(function (r) {
      const mins = Number(r && r.focusedMinutes);
      // 开番茄钟时选了课的，按课认；选课之前的老记录，才退回去看任务里有没有课名
      const mine = r && r.curId ? r.curId === cur.id : !!subj && String(r && r.task || "").indexOf(subj) >= 0;
      if (!(mins > 0) || !mine) return;
      const end = Number(r.ts) || 0;
      if (end > 0) spans.push([end - mins * 60000, end]);
    });
    spans.sort(function (x, y) { return x[0] - y[0]; });
    const merged = [];
    spans.forEach(function (sp) {
      const last = merged[merged.length - 1];
      if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]); else merged.push([sp[0], sp[1]]);
    });
    const dayStart = new Date(t); dayStart.setHours(0, 0, 0, 0);
    const wk = weekStart(t);
    const within = function (from, to) {
      return Math.round(merged.reduce(function (n, sp) { return n + Math.max(0, Math.min(sp[1], to) - Math.max(sp[0], from)); }, 0) / 60000);
    };
    const mo = new Date(t); mo.setDate(1); mo.setHours(0, 0, 0, 0);
    const pm = new Date(mo.getTime()); pm.setMonth(pm.getMonth() - 1);
    return { today: within(dayStart.getTime(), t), week: within(wk, t), month: within(mo.getTime(), t), prevMonth: within(pm.getTime(), mo.getTime()), total: within(0, t) };
  }
  function minutesText(m) {
    m = Math.max(0, Math.round(Number(m) || 0));
    if (m < 60) return m + " 分钟";
    const hh = Math.floor(m / 60), mm = m % 60;
    return hh + " 小时" + (mm ? " " + mm + " 分" : "");
  }

  // ── 导出（她 2026-09-28）：闪卡 → Anki，错题本 → 一页能打印的 ─────────────────
  // 文件落地走 engine.js 的 saveTextFile（iOS 走分享面板，别处普通下载），这里只管拼出文件内容。
  function pointLabels(sessions) {
    const label = {};
    (sessions || []).forEach(function (s) { ((s.outline && s.outline.units) || []).forEach(function (u) { (u.grammar || []).forEach(function (g) { if (g && g.id != null) label[g.id] = g.label || String(g.id); }); }); });
    return label;
  }
  function fileSafe(name) { return String(name || "课程").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40); }
  function todayStr() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  // Anki「导入文件」认的纯文本：头几行 # 开头是给 Anki 看的设置（分隔符、允许 HTML、第三列是标签）。
  // 一行一张：正面 \t 背面 \t 标签。字段里的制表符和换行得换掉，不然一张卡会被拆成几张。
  function ankiExport(cur, sessions) {
    const label = pointLabels(sessions);
    const cell = function (v) {
      return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/\t/g, " ").replace(/\r?\n/g, "<br>");
    };
    const tag = function (v) { return String(v || "").replace(/\s+/g, "_"); };
    const deck = tag(cur && cur.subject || "一起学");
    const rows = ((cur && cur.flashcards) || []).map(function (c) {
      const back = cell(c.back) + (c.aside ? "<br><br><i>" + cell(c.aside) + "</i>" : "");
      return [cell(c.front), back, [deck, c.pointId && label[c.pointId] ? tag(label[c.pointId]) : ""].filter(Boolean).join(" ")].join("\t");
    });
    return ["#separator:tab", "#html:true", "#tags column:3", "#deck:" + (cur && cur.subject || "一起学")].concat(rows).join("\n") + "\n";
  }
  // 错题本那一页：自带样式的一张 html，手机上打开就能「打印 / 存成 PDF」。
  // 每道题底下留几行空白，方便她打出来重新写一遍；答案折在题目后面，打印时照样在。
  function mistakeBookHtml(cur, sessions) {
    const label = pointLabels(sessions);
    const esc = function (v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
    const items = mistakeBookItems(cur);
    const body = items.map(function (x, i) {
      const opts = x.type === "choice" ? "<ol class=\"opts\">" + (x.options || []).map(function (o) { return "<li><b>" + esc(o.id) + "</b> " + esc(o.label) + "</li>"; }).join("") + "</ol>" : "";
      const meta = [label[x.pointId] || "", Number(x.wrongCount) ? "错过 " + x.wrongCount + " 次" : "", Number(x.hintedCount) ? "靠提示 " + x.hintedCount + " 次" : "",
        MISTAKE_CAUSE[x.cause] ? "错因：" + MISTAKE_CAUSE[x.cause].zh : ""].filter(Boolean).join(" · ");
      return "<section><div class=\"meta\">" + (i + 1) + (meta ? " · " + esc(meta) : "") + "</div>"
        + "<div class=\"q\">" + esc(x.prompt).replace(/\n/g, "<br>") + "</div>" + opts
        + "<div class=\"blank\"></div>"
        + (x.lastAnswer ? "<div class=\"mine\">上次写的：" + esc(x.lastAnswer) + "</div>" : "")
        + "<div class=\"ans\">答案：" + esc(quizAnswerText(x, x.answer)) + "</div>"
        + (x.explanation ? "<div class=\"exp\">" + esc(x.explanation).replace(/\n/g, "<br>") + "</div>" : "")
        + "</section>";
    }).join("");
    return "<!doctype html><html lang=\"zh\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
      + "<title>" + esc(cur.subject) + " · 错题本</title><style>"
      + "body{font-family:-apple-system,'PingFang SC','Noto Sans CJK SC',sans-serif;color:#30352f;background:#fbf8ef;margin:0;padding:24px 18px;line-height:1.7}"
      + "h1{font-size:22px;margin:0}.sub{color:#92978e;font-size:12px;margin:4px 0 18px}"
      + "section{border-left:3px solid #ad6254;background:#fff;padding:12px 14px;margin:0 0 12px;border-radius:4px 10px 10px 4px;break-inside:avoid}"
      + ".meta{font-size:11px;color:#92978e}.q{font-size:15px;margin-top:4px}.opts{margin:6px 0 0;padding-left:0;list-style:none;font-size:13px}"
      + ".blank{height:54px;border-bottom:1px dashed #d8d4c6;margin:6px 0 8px}.mine{font-size:12px;color:#ad6254}.ans{font-size:13px;color:#4a7a4a}.exp{font-size:12px;color:#646b62;margin-top:3px}"
      + "@media print{body{background:#fff;padding:0}section{box-shadow:none}}"
      + "</style></head><body><h1>" + esc(cur.subject) + " · 错题本</h1><div class=\"sub\">" + todayStr() + " 导出 · " + items.length + " 道</div>"
      + (items.length ? body : "<p>本子是空的。</p>") + "</body></html>";
  }
  async function exportFile(kind, cur, sessions) {
    if (typeof saveTextFile !== "function") throw new Error("这台设备存不了文件");
    if (kind === "anki") return saveTextFile(fileSafe(cur.subject) + "_闪卡_" + todayStr() + ".txt", ankiExport(cur, sessions), "text/plain");
    return saveTextFile(fileSafe(cur.subject) + "_错题本_" + todayStr() + ".html", mistakeBookHtml(cur, sessions), "text/html");
  }

  // ── 错因（她 2026-09-28）：错题除了记「错了」，再记是怎么错的 ─────────────
  // ⚠️她自己点，不让模型猜：同一道错题，是没懂还是手滑，只有她自己知道；猜错了还会把老师带偏。
  const MISTAKE_CAUSE = {
    concept: { zh: "概念没懂", tone: "#ad6254" },
    mixup: { zh: "记混了", tone: "#b8864a" },
    memory: { zh: "没记住", tone: "#7b7fa6" },
    careless: { zh: "粗心", tone: "#8a8f86" }
  };
  // 错题本分堆：time 不分；cause 按她点的错因（没点的单独一堆）；point 按知识点
  function bookGroups(items, mode, label) {
    if (mode !== "cause" && mode !== "point") return [{ key: "all", title: "", list: items }];
    const map = {}, order = [];
    items.forEach(function (x) {
      const k = mode === "cause" ? (x.cause && MISTAKE_CAUSE[x.cause] ? x.cause : "_none") : String(x.pointId || "_none");
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(x);
    });
    const name = function (k) {
      if (mode === "cause") return k === "_none" ? { title: "还没标错因" } : { title: MISTAKE_CAUSE[k].zh, tone: MISTAKE_CAUSE[k].tone };
      return { title: (label && label[k]) || ({ photo: "拍的题", import: "导入", lookup: "查的词", mock: "模拟卷" })[k] || "其他" };
    };
    return order.map(function (k) { return Object.assign({ key: k, list: map[k] }, name(k)); })
      .sort(function (a, b) { return (a.key === "_none") - (b.key === "_none") || b.list.length - a.list.length; });
  }
  // 让老师看着题和她的答案，给还没标错因的那些标一个（她可以再改）
  async function guessCauses(active, cur) {
    const list = mistakeBookItems(cur).filter(function (x) { return !x.cause; }).slice(0, 30);
    if (!list.length) return 0;
    const sys = CB() + "下面是她错题本里的题，每道带她答的和正确答案。给每道判一个最像的错因：concept（概念没懂）、mixup（跟别的记混了）、memory（没记住）、careless（会但粗心）。看不出来的不写。" +
      "\n只输出 JSON：{\"causes\":[{\"key\":\"题的 key\",\"cause\":\"concept|mixup|memory|careless\"}]}";
    const body = list.map(function (x) { return "key=" + x.key + "｜题：" + String(x.prompt || "").slice(0, 200) + "｜她答：" + String(x.lastAnswer || "").slice(0, 80) + "｜答案：" + quizAnswerText(x, x.answer).slice(0, 80); }).join("\n");
    const raw = await callAI(active, sys, [{ role: "user", content: body }], {});
    const d = extractJSON(raw) || {};
    let n = 0;
    (Array.isArray(d.causes) ? d.causes : []).forEach(function (c) {
      if (c && MISTAKE_CAUSE[c.cause] && list.some(function (x) { return x.key === c.key; })) { setMistakeCause(cur.id, c.key, c.cause); n++; }
    });
    return n;
  }
  function setMistakeCause(curId, key, cause) {
    const all = loadCurricula();
    const idx = all.findIndex(function (c) { return c.id === curId; });
    if (idx < 0) return false;
    const cur = all[idx], mem = Object.assign({ summaries: [], review_items: [] }, cur.memory || {});
    const val = MISTAKE_CAUSE[cause] ? cause : null;
    mem.review_items = (mem.review_items || []).map(function (x) { return x && x.key === key ? Object.assign({}, x, { cause: val }) : x; });
    all[idx] = Object.assign({}, cur, { memory: mem, updated_at: Date.now() });
    saveCurricula(all);
    return true;
  }
  // 一个要点上各种错因各几张（坑的排名旁边摆「多半是记混了」用）
  function causeOf(items, pointId) {
    const n = {};
    (items || []).forEach(function (x) { if (x && String(x.pointId) === String(pointId) && MISTAKE_CAUSE[x.cause]) n[x.cause] = (n[x.cause] || 0) + 1; });
    const top = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0];
    return top || null;
  }

  // ── 答一张复习卡（她 2026-09-28 抽出来）：「该复习了」和快刷两页共用 ─────────
  // ⚠️原来这两段写在 MistakeBook 里；快刷要的是同一件事，照抄一份就是两处各改各的（one-public-mechanism）。
  // 返回 { ok, result, when }；判不出来（复核失败）时什么都不改，ok:false。
  // 复习换个问法（她 2026-12-14「我觉得可以」）：到点的复习原来是原题原样再做一遍，做几次就成了背答案。
  //   重做时先让老师照同一个要点、同一种题型换个问法（换数字、换说法、换情境，答案跟着变），答的是新题，记在同一张复习卡上；出不来就照旧用原题
  async function reviewVariant(active, cur, x) {
    if (!x || x.type === "flashcard" || !active) return null;
    const sys = CB() + "她在复习『" + (cur && cur.subject || "") + "』。下面是她以前做过的一道题。把它换个问法出一道新题：考的是同一个要点、同一种题型（" + x.type + "），"
      + "换数字、换说法、换情境都行，答案跟着变；别只改一两个字，也别换成另一个要点。" + (x.type === "choice" ? "选择题给 3 到 4 个选项，选项 id 用 A B C D。" : x.type === "true_false" ? "判断题的 answer 写 true 或 false。" : "填空题的 answer 写标准答案，aliases 写也算对的几种写法。")
      + "explanation 一两句讲为什么。" + QUIZ_FILL_RULE + "\n只输出 JSON：{\"quiz\":{\"prompt\":\"\",\"options\":[{\"id\":\"A\",\"label\":\"\"}],\"answer\":\"\",\"aliases\":[],\"explanation\":\"\"}}";
    const user = "原题：" + x.prompt + (x.options && x.options.length ? "\n选项：" + x.options.map(function (o) { return o.id + ". " + o.label; }).join("；") : "") + "\n原答案：" + quizAnswerText(x, x.answer) + (x.explanation ? "\n原解析：" + x.explanation : "");
    try {
      const raw = await callAI(active, sys, [{ role: "user", content: user }], { tag: "一起学·复习换问法" });
      const d = extractJSON(raw) || {}; if (!d.quiz) return null;
      d.quiz.type = x.type; d.quiz.point_id = x.pointId;
      const q = parseQuiz(JSON.stringify(d));
      return q && q.prompt !== x.prompt ? q : null;
    } catch (e) { return null; }
  }
  async function answerReviewItem(active, curId, x, value, sessionTag, variant) {
    const val = String(value == null ? "" : value).trim();
    if (!val) return { ok: false, empty: true };
    const src = variant || x;
    const quiz = { type: x.type, prompt: src.prompt, pointId: x.pointId, options: src.options || [], answer: src.answer, multi: !!src.multi, aliases: src.aliases || [], explanation: variant ? variant.explanation : x.explanation, isReview: true, reviewKey: x.key };
    const g = await gradeQuizAnswer(active, quiz, val);
    if (g.reviewFailed) return { ok: false, reviewFailed: true };
    updateCurriculumReview(curId, { id: sessionTag || "review" }, quiz, { result: g.result, support: "none", confidence: "sure", ts: Date.now(), answer: quizAnswerText(x, val) });
    const after = ((findCurriculum(curId) || {}).memory || { review_items: [] }).review_items.find(function (y) { return y.key === x.key; });
    return { ok: true, result: g.result, feedback: g.feedback, when: after ? reviewStageText(after).when : "" };
  }
  // 闪卡不判卷：她翻开自己点。复习卡上存着正反面，照原样拼回一张卡交给同一个出口
  function rateReviewCard(curId, x, r) {
    const id = String(x.key || "").replace(/^fc_/, "");
    rateFlashcard(curId, { id: id, front: x.prompt, back: x.answer, aside: x.explanation, pointId: x.pointId }, r);
    const after = ((findCurriculum(curId) || {}).memory || { review_items: [] }).review_items.find(function (y) { return y.key === x.key; });
    return { when: after ? reviewStageText(after).when : "" };
  }

  // ── 周报（她 2026-09-28）：这一周学了几天、新会了哪些、哪些掉回去了、下周要复习多少 ──
  // 数全从现成的地方来；唯一新存的是老师那句评语（memory.weekly[周一的日期]），她点了才写。
  function weekStart(t) {
    const d = new Date(t); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));   // 周一
    return d.getTime();
  }
  function weeklyReport(cur, sessions, now) {
    const t = now || Date.now(), from = weekStart(t), to = from + 7 * DAY_MS;
    const inWeek = function (ts) { ts = Number(ts); return ts >= from && ts < to; };
    const sess = (Array.isArray(sessions) ? sessions : []).filter(function (x) { return x && cur && x.curriculum_id === cur.id; });
    const label = {}, days = new Set(), ev = [];
    const dayKey = function (ts) { const d = new Date(ts); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
    sess.forEach(function (x) {
      ((x.outline && x.outline.units) || []).forEach(function (u) { (u.grammar || []).forEach(function (g) { if (g && g.id != null) label[g.id] = g.label || String(g.id); }); });
      (x.transcript || []).forEach(function (m) { if (m && m.role === "user" && inWeek(m.ts)) days.add(dayKey(m.ts)); });
      ((x.progress && x.progress.evidence) || []).forEach(function (e) { if (e && e.pointId != null) ev.push(e); });
    });
    const items = (cur && cur.memory && cur.memory.review_items) || [];
    studyDayKeys(cur, sessions).forEach(function (k) { const p = k.split("-"), ts = new Date(+p[0], +p[1] - 1, +p[2], 12).getTime(); if (inWeek(ts)) days.add(k); });
    ev.sort(function (a, b) { return Number(a.ts || 0) - Number(b.ts || 0); });
    // 每个点：这周之前最后一次的档、这周最后一次的档
    const before = {}, after = {};
    ev.forEach(function (e) {
      const lv = Number(e.level);
      if (!Number.isFinite(lv)) return;
      if (Number(e.ts) < from) before[e.pointId] = lv; else if (inWeek(e.ts)) after[e.pointId] = lv;
    });
    const learned = [], slipped = [];
    Object.keys(after).forEach(function (id) {
      const b = before[id], a = after[id];
      if (a >= 2 && !(b >= 2)) learned.push(label[id] || id);
      else if (a <= 1 && b >= 2) slipped.push(label[id] || id);
    });
    // 复习卡这周答错／靠提示过的，也算掉回去（它不一定在课上留证据）
    items.forEach(function (x) {
      if (!x || !inWeek(x.updatedAt) || x.lastResult === "correct" && (!x.lastSupport || x.lastSupport === "none")) return;
      const nm = label[x.pointId] || x.pointId;
      if (nm && slipped.indexOf(nm) < 0 && learned.indexOf(nm) < 0 && Number(x.stage) < 0 && x.type !== "flashcard") slipped.push(nm);
    });
    const reviewed = items.filter(function (x) { return x && inWeek(x.updatedAt); }).length;
    const tests = ((cur && cur.memory && cur.memory.tests) || []).filter(function (x) { return x && inWeek(x.ts); });
    const causes = {};
    items.forEach(function (x) { if (x && MISTAKE_CAUSE[x.cause] && inWeek(x.updatedAt)) causes[x.cause] = (causes[x.cause] || 0) + 1; });
    const nextWeek = upcomingReviewDays(cur, t, 7).reduce(function (n, u) { return n + u.count; }, 0)
      + items.filter(function (x) { return x && Number(x.nextReviewAt) > 0 && Number(x.nextReviewAt) <= t; }).length;
    const key = new Date(from).getFullYear() + "-" + (new Date(from).getMonth() + 1) + "-" + new Date(from).getDate();
    const note = (cur && cur.memory && cur.memory.weekly && cur.memory.weekly[key]) || null;
    return { weekKey: key, from: from, to: to, days: days.size, minutes: studyTime(cur, sessions, typeof loadJSON === "function" ? loadJSON("x_pomodoro_saves", []) : [], t).week, exam: examCountdown(cur, t), learned: learned, slipped: slipped, reviewed: reviewed,
      tests: tests.map(function (x) { return { title: x.unitTitle, score: x.score, total: x.total }; }), causes: causes, nextWeek: nextWeek, note: note };
  }
  // 老师写一句评语：料全在 system，user 只留一句触发（prompt-send-shape）
  // ── 学习计划（群里 2026-10-22：「能和角色讨论安排，根据死线和学习量提醒我一天学多少」）─────────────────
  //   存在这门课自己身上（cur.plan），不另开一个仓库。日期由代码排好（从今天到死线、去掉她说不排的星期几），
  //   模型只往每一天上填「学什么」——它数不准日子，日子不交给它。
  const PLAN_WEEK = ["日", "一", "二", "三", "四", "五", "六"];
  function planDayKey(t) { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function planDates(deadline, offDays, from) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(deadline || "")); if (!m) return [];
    const end = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    const start = new Date(from || Date.now()); start.setHours(0, 0, 0, 0);
    const off = new Set((offDays || []).map(Number)), out = [];
    for (let t = start.getTime(); t <= end && out.length < 120; t += DAY_MS) { const d = new Date(t); if (!off.has(d.getDay())) out.push(planDayKey(t)); }
    return out;
  }
  function planToday(cur) { const pl = cur && cur.plan; if (!pl || !Array.isArray(pl.days)) return null; const k = planDayKey(Date.now()); return pl.days.find(function (x) { return x && x.date === k; }) || null; }
  function savePlan(curId, plan) {
    const fresh = findCurriculum(curId); if (!fresh) return null;
    const next = Object.assign({}, fresh, { plan: plan, updated_at: Date.now() });
    saveCurriculum(next);
    try { if (typeof window !== "undefined" && window.__studyPlanCal) window.__studyPlanCal.sync(curId, fresh.subject || fresh.title || "", plan ? plan.days : []); } catch (e) {}
    return next;
  }
  // ask：{ amount 要学多少, deadline, offDays, note 她这次想怎么改, prev 旧计划（重排时带上打卡记录） }
  async function genStudyPlan(active, cur, teacher, worldbook, ask) {
    const prev = ask.prev && Array.isArray(ask.prev.days) ? ask.prev.days : [];
    const todayK = planDayKey(Date.now());
    const doneTxt = prev.filter(function (x) { return x && x.date < todayK || x.done != null; }).map(function (x) {
      return x.date + "「" + x.task + "」" + (x.done === 1 ? "学完了" : x.done === 0.5 ? "学了一半" : x.done === 0 ? "没学" : "没打卡");
    }).slice(-20).join("；");
    const dates = planDates(ask.deadline, ask.offDays);
    if (!dates.length) throw new Error("死线得在今天或以后，而且不能每天都不排");
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + (cur.subject || cur.title || "这门课") + "』。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (worldbook ? "\n【世界书】\n" + worldbook : "") +
      "\n\n她请你帮她排学习计划。\n【要学完的】" + String(ask.amount || "").slice(0, 400) +
      "\n【死线】" + ask.deadline + "（今天 " + todayK + "）" +
      "\n【能排的日子】一共 " + dates.length + " 天：" + dates.join("、") +
      (doneTxt ? "\n【之前的计划她做得怎样】" + doneTxt + "——还没学完的要摊到后面这些天里，落下的别假装没落下。" : "") +
      (ask.note ? "\n【她这次说想怎么改】" + String(ask.note).slice(0, 300) : "") +
      "\n\n按这门课本来的难度和她实际能学的量来排：一天的量要具体到她打开书就知道今天学哪儿（第几章到第几章、多少道题、哪几个知识点），前面打底、后面留出复习和机动的日子；量排不下就照实说，别把不可能塞进去的硬塞。" +
      "\n每一天都要有一项，那天就是休息也写「休息／复习前面的」。say 是你排完对她说的一两句话，用你自己说话的样子，说清这份计划紧不紧、哪几天最要命。" +
      "\n只输出 JSON：{\"say\":\"…\",\"days\":[{\"date\":\"上面那些日子之一\",\"task\":\"那天学什么\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "排吧。" }], {});
    const d = (typeof salvageShape === "function" ? salvageShape(raw, { arr: { days: { from: ["days", "plan", "schedule", "items"], split: /$^/ } }, str: { say: ["say", "message", "comment", "note"] }, root: "days" }) : extractJSON(raw)) || {};
    const byDate = {}; (Array.isArray(d.days) ? d.days : []).forEach(function (x) { if (x && x.date && x.task) byDate[String(x.date)] = String(x.task).trim().slice(0, 80); });
    const keep = {}; prev.forEach(function (x) { if (x && x.date < todayK) keep[x.date] = x; });
    const days = Object.keys(keep).sort().map(function (k) { return keep[k]; }).concat(dates.map(function (k) { return { date: k, task: byDate[k] || "（这天没排上，跟老师说一声再排）" }; }));
    if (!Object.keys(byDate).length) throw new Error("老师这回没排出来，再试一次" + (typeof rawWhy === "function" ? rawWhy(raw) : ""));
    return { amount: String(ask.amount || "").slice(0, 400), deadline: ask.deadline, offDays: (ask.offDays || []).map(Number), say: String(d.say || "").trim().slice(0, 300),
      days: days, remind: ask.prev ? ask.prev.remind !== false : true, ts: Date.now() };
  }
  async function genWeeklyNote(active, cur, report, teacher, worldbook) {
    const causeTxt = Object.keys(report.causes).map(function (k) { return MISTAKE_CAUSE[k].zh + " " + report.causes[k] + " 道"; }).join("、");
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (worldbook ? "\n【世界书】\n" + worldbook : "") +
      "\n\n【她这一周】学了 " + report.days + " 天" + (report.minutes ? "，一共大约 " + minutesText(report.minutes) : "") + "；做了 " + report.reviewed + " 次复习" +
      (report.learned.length ? "；新会了：" + report.learned.join("、") : "；这周没有新会的点") +
      (report.slipped.length ? "；掉回去的：" + report.slipped.join("、") : "") +
      (report.tests.length ? "；单元测：" + report.tests.map(function (x) { return x.title + " " + x.score + "/" + x.total; }).join("、") : "") +
      (causeTxt ? "；她标的错因：" + causeTxt : "") +
      "；下周要复习大约 " + report.nextWeek + " 道。" +
      (report.exam && report.exam.days >= 0 ? "离「" + report.exam.name + "」还有 " + report.exam.days + " 天。" : "") +
      "\n\n写一段周报评语，两三句，用你自己说话的样子。说一件这周真的做到了的事，再说一件下周最该盯的事；数字只在有用时提。" +
      "这周要是几乎没学，就照你这个人会有的反应说，不用硬夸。只输出评语正文。";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const text = String(raw || "").replace(/^["「\s]+|["」\s]+$/g, "").trim();
    if (!text) throw new Error("老师这回没写出来，再试一次");
    return text.slice(0, 600);
  }
  // ── 月度回顾（她 2026-12-17）：这个月学了多少、亮了几个点、考场分数怎么走、错题进出多少 ──
  //   back=0 本月，1 上个月
  function monthReport(cur, sessions, now, back) {
    const t = now || Date.now(), a = new Date(t); a.setDate(1); a.setHours(0, 0, 0, 0); a.setMonth(a.getMonth() - (back || 0));
    const from = a.getTime(), b = new Date(from); b.setMonth(b.getMonth() + 1); const to = b.getTime();
    const inM = function (ts) { ts = Number(ts); return ts >= from && ts < to; };
    const key = a.getFullYear() + "-" + String(a.getMonth() + 1).padStart(2, "0");
    let days = 0; studyDayKeys(cur, sessions).forEach(function (k) { const p = k.split("-"); if (inM(new Date(+p[0], +p[1] - 1, +p[2], 12).getTime())) days++; });
    const tm = studyTime(cur, sessions, typeof loadJSON === "function" ? loadJSON("x_pomodoro_saves", []) : [], t);
    const items = (cur.memory && cur.memory.review_items) || [];
    const tree = (cur.skillTree && cur.skillTree.nodes) || [], lit = (cur.skillTree && cur.skillTree.lit) || {};
    const tests = ((cur.memory && cur.memory.tests) || []).filter(function (x) { return inM(x.ts); }).map(function (x) { return { title: x.unitTitle || "", score: x.score, total: x.total, pct: x.total ? Math.round(x.score / x.total * 100) : 0, ts: x.ts }; });
    return { key: key, label: (a.getMonth() + 1) + " 月", from: from, to: to, days: days, minutes: back ? tm.prevMonth : tm.month,
      sessions: (sessions || []).filter(function (s) { return s.curriculum_id === cur.id && inM(s.created_at); }).length,
      litNew: Object.keys(lit).filter(function (k) { return inM(lit[k]); }).length, litAll: Object.keys(lit).length, treeAll: tree.length,
      tests: tests, booked: items.filter(function (x) { return inM(x.bookedAt); }).length, cleared: items.filter(function (x) { return inM(x.removedAt); }).length,
      inBook: mistakeBookItems(cur).length, recited: (cur.recites || []).filter(function (x) { return Number(x.best) >= 95 && inM(x.lastTs); }).length };
  }
  async function genMonthNote(active, cur, r, teacher) {
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。" +
      "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      "\n\n【她这个月（" + r.label + "）】学了 " + r.days + " 天，大约 " + minutesText(r.minutes) + "，上了 " + r.sessions + " 节课；技能树新亮了 " + r.litNew + " 个点" +
      (r.tests.length ? "；考场：" + r.tests.map(function (x) { return (x.title || "") + " " + x.score + "/" + x.total; }).join("、") : "；这个月没进考场") +
      "；错题进了 " + r.booked + " 道、移出 " + r.cleared + " 道，本子里还有 " + r.inBook + " 道" + (r.recited ? "；背下来 " + r.recited + " 段" : "") + "。" +
      "\n\n写一段月度评语，三四句，用你自己说话的样子：这个月最实在的进步是什么，哪里还在原地，下个月最该做的一件事。";
    return String(await callAI(active, sys, [{ role: "user", content: "写吧。" }], {}) || "").trim().slice(0, 1200);
  }
  function MonthlyPage(props) {
    const cur0 = findCurriculum(props.curriculum.id) || props.curriculum, accent = studyModeSkin(cur0.mode).accent;
    const [back, setBack] = useState(0), [busy, setBusy] = useState(false), [, bump] = useState(0);
    const cur = findCurriculum(cur0.id) || cur0, r = monthReport(cur, props.sessions, Date.now(), back);
    const note = (cur.monthNotes || {})[r.key];
    const teacher = (props.characters || []).find(function (c) { return c && c.id === (cur.teacher_id || (cur.character_ids || [])[0]); }) || null;
    async function ask() {
      if (busy) return; if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try { const text = await genMonthNote(props.bgActive || props.active, cur, r, teacher); const f = findCurriculum(cur.id) || cur;
        saveCurriculum(Object.assign({}, f, { monthNotes: Object.assign({}, f.monthNotes || {}, { [r.key]: { text: text, ts: Date.now() } }), updated_at: Date.now() })); bump(function (k) { return k + 1; }); }
      catch (e) { props.toast && props.toast("没写成，再试一次"); } finally { setBusy(false); }
    }
    const paper = { marginTop: 10, padding: "14px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px" };
    const stat = function (k, v, sub) { return h("div", { key: k, style: { flex: "1 1 30%", minWidth: 90, padding: "10px 12px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 4px 4px" } },
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent } }, k),
      h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(18px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: 2 } }, v),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, sub) : null); };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "月度回顾", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { className: "flex", style: { gap: 6, marginTop: 12 } }, [[0, "这个月"], [1, "上个月"]].map(function (o) {
          return h("button", { key: o[0], "data-wk": "studymonthpick", "data-on": back === o[0] ? "1" : "0", onClick: function () { setBack(o[0]); }, className: "active:opacity-70",
            style: { minHeight: 34, padding: "4px 14px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", borderRadius: 999, border: "1px solid " + (back === o[0] ? accent : STUDY_SKIN.line), background: back === o[0] ? accent : STUDY_SKIN.paper, color: back === o[0] ? STUDY_SKIN.paper : STUDY_SKIN.ink } }, o[1]);
        })),
        h("div", { "data-wk": "studymonthstats", className: "flex flex-wrap", style: { gap: 8, marginTop: 10 } },
          stat("学了", r.days + " 天", minutesText(r.minutes)), stat("上课", r.sessions + " 节"), stat("技能树", "+" + r.litNew, r.treeAll ? "亮了 " + r.litAll + "/" + r.treeAll : "还没排"),
          stat("错题", "进 " + r.booked + " · 出 " + r.cleared, "本子里还有 " + r.inBook), stat("考场", r.tests.length + " 次"), stat("背下来", r.recited + " 段")),
        r.tests.length ? h("section", { style: paper },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, marginBottom: 8 } }, "考场分数"),
          h("div", { "data-wk": "studymonthbars", className: "flex items-end", style: { gap: 6, height: 90 } }, r.tests.map(function (x, k) {
            return h("div", { key: k, className: "flex flex-col items-center justify-end", style: { flex: 1, minWidth: 0, height: "100%" } },
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, x.pct),
              h("div", { style: { width: "70%", height: Math.max(4, x.pct * 0.7), background: x.pct >= 80 ? accent : x.pct >= 60 ? "#b8864a" : STUDY_SKIN.red, borderRadius: "3px 3px 0 0" } }));
          }))) : null,
        h("section", { style: paper },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, marginBottom: 6 } }, (teacher ? teacher.name : "老师") + "的评语"),
          note ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.8, whiteSpace: "pre-wrap" } }, typeof transShow === "function" ? transShow(note.text) : note.text) : null,
          h("button", { "data-wk": "studymonthnote", onClick: ask, disabled: busy, className: "active:opacity-70", style: { marginTop: note ? 8 : 0, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent } }, busy ? "在写…" : note ? "重写" : "让" + (teacher ? teacher.name : "老师") + "写一段"))));
  }
  function saveWeeklyNote(curId, weekKey, text) {
    const fresh = findCurriculum(curId);
    if (!fresh) return null;
    const mem = Object.assign({ summaries: [], review_items: [] }, fresh.memory || {});
    const weekly = Object.assign({}, mem.weekly || {});
    weekly[weekKey] = { text: text, ts: Date.now() };
    // 只留最近 26 周
    const keys = Object.keys(weekly).sort(function (a, b) { return weekly[a].ts - weekly[b].ts; });
    while (keys.length > 26) delete weekly[keys.shift()];
    mem.weekly = weekly;
    saveCurriculum(Object.assign({}, fresh, { memory: mem, updated_at: Date.now() }));
    return weekly[weekKey];
  }

  window.Study = {
    parseDeckText: parseDeckText, importDeck: importDeck, speakCard: speakCard, askPhotoQuestion: askPhotoQuestion, bookPhotoQuestion: bookPhotoQuestion, lookupWord: lookupWord, lookupToCard: lookupToCard,
    planDates: planDates, planToday: planToday, genStudyPlan: genStudyPlan, savePlan: savePlan,
    loadSessions: loadSessions, saveSessions: saveSessions,
    loadCurricula: loadCurricula, findCurriculum: findCurriculum, findCurriculumBySubject: findCurriculumBySubject,
    saveCurricula: saveCurricula, saveCurriculum: saveCurriculum, pushCurriculumSummary: pushCurriculumSummary,
    newProgress: newProgress, initSessionProgress: initSessionProgress, curriculumMemoryText: curriculumMemoryText,
    genTurn: genTurn, inferAbility: inferAbility, draftSessionOutline: draftSessionOutline,
    summarizeStudySession: summarizeStudySession, summarizeCostudyContext: summarizeCostudyContext,
    generateStudyNote: generateStudyNote, runCheckpoint: runCheckpoint, tail: tail,
    normalizeQuizAnswer: normalizeQuizAnswer, gradeQuizAnswer: gradeQuizAnswer, parseQuiz: parseQuiz,
    updateCurriculumReview: updateCurriculumReview, dueReviewCards: dueReviewCards, quizMasteryLevel: quizMasteryLevel,
    dueReviewItems: dueReviewItems, upcomingReviewDays: upcomingReviewDays, reviewStageText: reviewStageText, REVIEW_DAYS: REVIEW_DAYS,
    inMistakeBook: inMistakeBook, mistakeBookItems: mistakeBookItems, removeFromMistakeBook: removeFromMistakeBook, mistakeBookText: mistakeBookText, quizAnswerText: quizAnswerText,
    studyProgressRatio: studyProgressRatio, allowedQuizPointIds: allowedQuizPointIds, studyDashboard: studyDashboard, knowledgeMap: knowledgeMap, genUnitTest: genUnitTest, parseUnitTest: parseUnitTest,
    recordUnitTest: recordUnitTest, lastUnitTest: lastUnitTest, testByPoint: testByPoint,
    MISTAKE_CAUSE: MISTAKE_CAUSE, setMistakeCause: setMistakeCause, causeOf: causeOf, answerReviewItem: answerReviewItem, rateReviewCard: rateReviewCard,
    weeklyReport: weeklyReport, genWeeklyNote: genWeeklyNote, examCountdown: examCountdown, setExam: setExam, ankiExport: ankiExport, mistakeBookHtml: mistakeBookHtml, exportFile: exportFile, studyTime: studyTime, minutesText: minutesText, saveWeeklyNote: saveWeeklyNote, weekStart: weekStart,
    exitAnswerEntry: exitAnswerEntry, unitCompletionGate: unitCompletionGate, compactStudyTranscript: compactStudyTranscript,
    outlineSlice: outlineSlice, progressText: progressText,
    curriculumPoints: curriculumPoints, rateFlashcard: rateFlashcard, flashQueue: flashQueue, parseFlashcards: parseFlashcards,
    genFlashcards: genFlashcards, addFlashcards: addFlashcards, removeFlashcard: removeFlashcard,
    studyCoursesOf: studyCoursesOf, setCourseRoom: setCourseRoom,
    loadMaterials: loadMaterials, materialText: materialText, addMaterial: addMaterial, removeMaterial: removeMaterial,
    saveMaterialText: saveMaterialText, parseHandout: parseHandout, genHandout: genHandout
  };

  // ============================================================
  // UI
  // ============================================================
  function modeTag(mode) {
    return mode === "teach" ? "认真教" : mode === "costudy" ? "一起研究" : "一教一学";
  }
  function modeColor(mode) {
    return (STUDY_MODE_SKIN[mode] || STUDY_MODE_SKIN.teach).accent;
  }

  // v59.68：一起学是一册真的活页学习夹，不再是通用白卡列表。
  // 三种模式分别长成老师批注、共同研究纸和三人课堂页；所有内页共用纸色、孔位和格线。
  // v74.555 接上主题台的「这一页单独换几支色」（群里 2026-10-03：「换了一起学页面的底色进去还是一片绿油油的」）：
  //   原来这份是模块加载时写死的，主题台改 bg 一个字都到不了这页。改成【每次读都现取】，
  //   走 core.js 那一处 pagePalette（梦境、解梦本同一个入口），没改过的那几支原样是活页夹的底稿。
  const STUDY_SKIN_BASE = {
    desk: "linear-gradient(155deg,#e5e9e1 0%,#dce2d8 100%)",
    paper: "#fbf8ef", paper2: "#f2eee1", ink: "#30352f", sub: "#646b62", fog: "#92978e",
    line: "rgba(64,74,62,.16)", red: "#ad6254", green: "#657c60", shadow: "rgba(43,52,41,.09)"
  };
  const STUDY_SKIN_ALIAS = { desk: "bg", paper: "bg2", red: "accent", green: "tint" };
  const STUDY_SKIN = {};
  Object.keys(STUDY_SKIN_BASE).forEach(function (k) {
    Object.defineProperty(STUDY_SKIN, k, { enumerable: true, get: function () {
      return typeof pagePalette === "function" ? pagePalette("study", STUDY_SKIN_BASE, STUDY_SKIN_ALIAS)[k] : STUDY_SKIN_BASE[k];
    } });
  });
  // 半透明的那几层纸（顶栏、输入栏、格线底）：主题台改了纸色就跟着纸色，没改照旧
  function studyPaperA(a) {
    const tk = (window.ThemeStudio && window.ThemeStudio.tokensFor) ? window.ThemeStudio.tokensFor("study") : {};
    return tk.bg2 && typeof paletteAlpha === "function"
      ? paletteAlpha(tk.bg2, Math.round(a * 255).toString(16).padStart(2, "0")) : "rgba(251,248,239," + a + ")";
  }
  // 三种模式各一支色（她 2026-10-03：「都要改」「为啥不能三种分开算颜色」）：
  //   主题台只有一支点缀色，所以从它【算】出三支——认真教就是它本身，一起研究、一教一学
  //   在色环上往两边各转 70°，明暗和浓淡跟它一样，看着是同一套又分得开（soft 是各自的淡底）。
  //   没给点缀色照旧各是各的绿／紫／蓝；给的不是 #hex／rgb() 这种算不动的写法，就三种共用它。
  //   「今天」是打开看到的第一页，用主题色本身（她 2026-12-21「怎么和很久以前的颜色都不一样了」：原来转 110°，粉的主题一打开满页是绿）
  const STUDY_MODE_TURN = { today: 0, teach: 0, costudy: 70, nv1: -70, tb: 150, self: -140 };
  function studyTurnHue(color, deg) {
    const c = String(color || "").trim();
    let r, g, b;
    let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m) { const x = m[1].length === 3 ? m[1].split("").map(function (d) { return d + d; }).join("") : m[1]; r = parseInt(x.slice(0, 2), 16); g = parseInt(x.slice(2, 4), 16); b = parseInt(x.slice(4, 6), 16); }
    else if ((m = c.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i))) { r = +m[1]; g = +m[2]; b = +m[3]; }
    else return c;
    if (!deg) return c;
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    let hh = 0, ss = 0;
    if (d) {
      ss = d / (1 - Math.abs(2 * l - 1));
      hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh *= 60;
    }
    hh = ((hh + deg) % 360 + 360) % 360;
    return "hsl(" + Math.round(hh) + "," + Math.round(ss * 100) + "%," + Math.round(l * 100) + "%)";
  }
  // 跟着那一排自己的宽走（cqw）；老系统不认就跟屏宽
  const STUDY_TAB_UNIT = typeof CSS !== "undefined" && CSS.supports && CSS.supports("width", "1cqw") ? "cqw" : "vw";
  const STUDY_MODE_BASE = {
    today: { accent: "#b0654f", soft: "#f3e3dc", label: "今天", code: "00" },
    teach: { accent: "#657c60", soft: "#e5ebdf", label: "老师批注", code: "01" },
    costudy: { accent: "#78698e", soft: "#ebe5f0", label: "共同研究", code: "02" },
    nv1: { accent: "#5d7685", soft: "#e2eaed", label: "三人课堂", code: "03" },
    tb: { accent: "#a0694a", soft: "#f2e6dc", label: "我来教", code: "04" },
    self: { accent: "#8a7a4c", soft: "#efe9da", label: "一起自习", code: "05" }
  };
  const STUDY_MODE_SKIN = {};
  Object.keys(STUDY_MODE_BASE).forEach(function (mode) {
    const base = STUDY_MODE_BASE[mode], o = { label: base.label, code: base.code };
    // 只给了 accent 没给 tint 也跟着走（她 2026-10-16：秋秋给一起学配了一整套粉，四个 tab 还是绿紫蓝棕）
    const tint = function () { const tk = (window.ThemeStudio && window.ThemeStudio.tokensFor) ? window.ThemeStudio.tokensFor("study") : {}; return tk.tint || tk.accent; };
    const mine = function () { const c = tint(); return c ? studyTurnHue(c, STUDY_MODE_TURN[mode] || 0) : ""; };
    Object.defineProperty(o, "accent", { enumerable: true, get: function () { return mine() || base.accent; } });
    Object.defineProperty(o, "soft", { enumerable: true, get: function () { const c = mine(); return c && typeof paletteAlpha === "function" ? paletteAlpha(c, "24") : base.soft; } });
    STUDY_MODE_SKIN[mode] = o;
  });
  function studyModeSkin(mode) { return STUDY_MODE_SKIN[mode] || STUDY_MODE_SKIN.teach; }
  // 顶栏走共用的 Head（施工规则/mobile-ui-layout.md §1）。v65.14 才换过来：
  // 手写那条身上一个 data-wk 挂点都没有，「一起学」这一页的主题 CSS 因此抓不到顶栏。
  // ⚠️「有中文标题就不发那行英文副题」那道闸不用在这儿再写一遍——Head 里就有同一道
  //   （判据同样是「这串字里有没有汉字」），各写一份迟早只改一处。
  // 桌面那张纸是这一页自己的底，所以底色和分隔线照旧从这儿传进去。
  // 学习准则这一页（整页）：每位老师/同学一块——教学风格一段话，规矩一条条加、一条条删。
  //   只有一起学读；聊天、线下不带。存在 TA 的聊天设置里（studyStyle / studyRules）。
  function StudyRulesPage(props) {
    const chars = props.chars || [];
    const init = {}; chars.forEach(function (c) { const sr = props.studyRulesFor ? props.studyRulesFor(c) : null; init[c.id] = { style: (sr && sr.style) || "", rules: (sr && sr.rules) || [], draft: "" }; });
    const [d, setD] = useState(init);
    const save = function (id, patch) { const cur = Object.assign({}, d[id], patch); setD(Object.assign({}, d, { [id]: cur })); props.onSave && props.onSave(id, { studyStyle: cur.style, studyRules: cur.rules }); };
    const field = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 12, border: "1px solid " + STUDY_SKIN.line, background: "rgba(255,255,255,.7)", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, outline: "none" };
    return h("div", { "data-wk": "studyrules", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "上课规矩", mode: props.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.ink, opacity: .7, lineHeight: 1.7, margin: "12px 2px 4px" } },
          "这里立的只在一起学里算：讲课的风格、上课的规矩。聊天、线下都不带。在聊天里出戏立的长期准则，一起学里也照样算。"),
        chars.map(function (c) {
          const x = d[c.id] || { style: "", rules: [], draft: "" };
          const add = function () { const t = String(x.draft || "").trim(); if (!t) return; save(c.id, { rules: x.rules.concat([{ id: "sr_" + Date.now(), text: t, ts: Date.now() }]), draft: "" }); };
          return h("section", { key: c.id, "data-wk": "studycard", style: { marginTop: 14, padding: "14px 14px 12px", borderRadius: 18, background: studyPaperA(.92), border: "1px solid " + STUDY_SKIN.line } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, c.remark || c.name),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, opacity: .65, margin: "10px 0 6px" } }, "教学风格（怎么讲、什么节奏、什么口气）"),
            h("textarea", { "data-wk": "studyinput", rows: 3, value: x.style, placeholder: "比如：先让我自己试，错了再讲；讲得慢一点，多举生活里的例子",
              onChange: function (e) { setD(Object.assign({}, d, { [c.id]: Object.assign({}, x, { style: e.target.value }) })); },
              onBlur: function (e) { save(c.id, { style: e.target.value }); }, style: Object.assign({}, field, { resize: "vertical" }) }),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, opacity: .65, margin: "12px 0 6px" } }, "规矩（一条一条）"),
            x.rules.map(function (r, i) {
              return h("div", { key: r.id || i, className: "flex items-start", style: { gap: 8, padding: "7px 0", borderBottom: "1px dashed " + STUDY_SKIN.line } },
                h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.ink } }, (i + 1) + ". " + ((r && r.text) || r)),
                h("button", { onClick: function () { save(c.id, { rules: x.rules.filter(function (_, j) { return j !== i; }) }); }, className: "active:opacity-60",
                  style: { minWidth: 40, minHeight: 32, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.ink, opacity: .6 } }, "删"));
            }),
            h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8 } },
              h("input", { "data-wk": "studyinput", value: x.draft, placeholder: "比如：讲课的时候别撩我", onChange: function (e) { setD(Object.assign({}, d, { [c.id]: Object.assign({}, x, { draft: e.target.value }) })); },
                onKeyDown: function (e) { if (e.key === "Enter") add(); }, style: Object.assign({}, field, { flex: 1 }) }),
              h("button", { onClick: add, className: "active:opacity-70", style: { minWidth: 56, minHeight: 40, borderRadius: 12, background: STUDY_SKIN.ink, color: "#fff", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "加一条")));
        })));
  }
  function StudyHead(props) {
    const skin = studyModeSkin(props.mode);
    return h(Head, {
      zh: props.zh, en: props.en || skin.label,
      onBack: props.onBack,
      right: props.right || h(GStudy, { size: 18, color: skin.accent }),
      ink: STUDY_SKIN.ink, subInk: skin.accent, lineInk: STUDY_SKIN.line,
      bg: studyPaperA(.92),
      barStyle: { backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }
    });
  }
  function StudyHoles() {
    return h("div", { "aria-hidden": "true", style: { position: "absolute", left: 8, top: 12, bottom: 12, display: "flex", flexDirection: "column", justifyContent: "space-around" } },
      [0, 1, 2].map(function (x) { return h("i", { key: x, style: { width: 5, height: 5, borderRadius: 99, background: "#dfe4dc", boxShadow: "inset 0 1px 2px rgba(38,46,36,.2)" } }); }));
  }
  function StudyFooter(props) {
    return h("div", { className: "shrink-0 px-5", style: { borderTop: "1px solid " + STUDY_SKIN.line, background: studyPaperA(.96), paddingTop: 12, paddingBottom: COMPOSER_PAD_BOTTOM } }, props.children);
  }

  function timeShort(ts) {
    if (!ts) return "";
    try {
      const d = new Date(ts), now = new Date();
      const sameDay = d.toDateString() === now.toDateString();
      return sameDay ? d.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
        : (d.getMonth() + 1) + "月" + d.getDate() + "日";
    } catch (e) { return ""; }
  }
  function avatarsFor(charIds, characters) {
    return (charIds || []).map(function (id) { return (characters || []).find(function (c) { return c.id === id; }); }).filter(Boolean);
  }

  // ---- 一级：某个模式下的课程列表（teach / nv1）----------------------
  function CurriculumList(props) {
    const skin = studyModeSkin(props.mode), accent = skin.accent;
    const curs = props.curricula;
    const sessCount = {};
    (props.sessions || []).forEach(function (s) { if (s.curriculum_id) sessCount[s.curriculum_id] = (sessCount[s.curriculum_id] || 0) + 1; });
    return h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
      h("button", { onClick: props.onNew, className: "w-full active:opacity-70 flex items-center justify-between",
        style: { minHeight: 50, margin: "4px 0 13px", padding: "0 15px 0 17px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "5px 16px 5px 5px", boxShadow: "0 7px 18px " + skin.accent + "2b" } },
        h("span", null, "新建" + (props.mode === "nv1" ? "三人课程" : "一门课程")), h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))" } }, "+")),
      curs.length === 0
        ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, textAlign: "center", marginTop: 54, lineHeight: 1.9, whiteSpace: "pre-line" } },
            props.mode === "nv1" ? "还没有课程。\n新建一个大目标（如日语N4），挑会教的当老师、另一个陪学，进去开小节。" : "还没有课程。\n新建一个大目标（如日语N4），进去自己开无数节小课，每节接着上次走。")
        : curs.map(function (c) {
            const n = sessCount[c.id] || 0;
            const chars = avatarsFor(c.character_ids, props.characters);
            return h("button", { key: c.id, onClick: function () { return props.onOpen(c.id); },
              className: "w-full flex items-center gap-3 active:opacity-70",
              style: { position: "relative", overflow: "hidden", minHeight: 78, marginBottom: 10, padding: "13px 13px 13px 25px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "4px solid " + accent, borderRadius: "5px 17px 17px 5px", textAlign: "left", boxShadow: "0 7px 18px " + STUDY_SKIN.shadow } },
              h(StudyHoles),
              h("div", { className: "flex -space-x-2 shrink-0" }, chars.map(function (ch) { return h(Avatar, { key: ch.id, character: ch, size: 38, radius: 999 }); })),
              h("div", { className: "flex-1 min-w-0" },
                h("div", { className: "flex items-center gap-2" },
                  h("span", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(c.subject) : c.subject)),
                  c.level ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: accent, border: "1px solid " + accent, borderRadius: 4, padding: "0px 5px" } }, c.level) : null),
                h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 5 } },
                  chars.map(function (ch) { return ch.name; }).join("、") + " · " + (n ? "已上 " + n + " 节 · " + timeShort(c.updated_at) : "还没开课")),
                  // 课程列表上就看得见哪门课有到点该复习的（不点进去也知道）
                  dueReviewItems(c).length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.red, marginTop: 2 } }, dueReviewItems(c).length + " 道该复习了") : null),
              props.onDel && h("span", { onClick: function (e) { e.stopPropagation(); props.onDel(c.id); },
                style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "12px 6px" } }, "移除"));
          }));
  }

  // ---- 背诵／默写（她 2026-12-17）：古诗、课文、公式、定义这类要一字不差的 ----
  //   cur.recites = [{ id, title, text, best, tries, lastTs }]。一步步遮：全文 → 遮三成 → 遮六成 → 整段默写，逐字标出错在哪
  // 切成一块一块：中文、日文按两个字一块，字母数字按词，标点单独一块（标点不遮）
  function reciteTokens(text) {
    const out = [], re = /([A-Za-z0-9'’\-]+)|([\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af])|(\s+)|([\s\S])/g;
    let m, han = "";
    const flush = function () { while (han.length) { out.push({ t: han.slice(0, 2), mask: true }); han = han.slice(2); } };
    while ((m = re.exec(String(text || "")))) {
      if (m[2]) { han += m[2]; continue; }
      flush();
      if (m[1]) out.push({ t: m[1], mask: true }); else out.push({ t: m[0], mask: false });
    }
    flush();
    return out;
  }
  // 按比例挑哪几块遮住：同一段、同一档每次遮的一样（种子是这段的 id），换一档才换
  function reciteMask(tokens, ratio, seed) {
    let h0 = 0; String(seed || "").split("").forEach(function (c) { h0 = (h0 * 31 + c.charCodeAt(0)) >>> 0; });
    const rnd = function (i) { let x = (h0 ^ (i * 2654435761)) >>> 0; x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; return ((x >>> 0) % 1000) / 1000; };
    return tokens.map(function (tk, i) { return tk.mask && rnd(i + 1) < ratio; });
  }
  // 逐字比：不算空白和标点；返回 [{ t, kind: ok|miss|extra }]，miss＝该有没写，extra＝多写或写错
  function reciteDiff(target, typed) {
    const clean = function (x) { return Array.from(String(x || "").replace(/[\s\p{P}\p{S}]/gu, "")); };
    const a = clean(target), b = clean(typed);
    const n = a.length, m = b.length;
    if (n * m > 4e6) return { segs: [{ t: a.join(""), kind: "miss" }], acc: 0 };
    const dp = []; for (let i = 0; i <= n; i++) { dp.push(new Uint16Array(m + 1)); }
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const segs = [], push = function (t, kind) { const l = segs[segs.length - 1]; if (l && l.kind === kind) l.t += t; else segs.push({ t: t, kind: kind }); };
    let i = 0, j = 0, ok = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { push(a[i], "ok"); ok++; i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { push(a[i], "miss"); i++; }
      else { push(b[j], "extra"); j++; }
    }
    while (i < n) push(a[i++], "miss");
    while (j < m) push(b[j++], "extra");
    const extra = segs.filter(function (x) { return x.kind === "extra"; }).reduce(function (k, x) { return k + x.t.length; }, 0);
    return { segs: segs, acc: n ? Math.max(0, Math.round((ok - extra * 0.5) / n * 100)) : 0 };
  }
  const RECITE_STEPS = [[0, "读一遍"], [0.3, "遮三成"], [0.6, "遮六成"], [1, "默写"]];
  function ReciteDrill(props) {
    const cur0 = props.curriculum, accent = studyModeSkin(cur0.mode).accent;
    const [, bump] = useState(0), [openId, setOpenId] = useState(""), [step, setStep] = useState(0), [shown, setShown] = useState({});
    const [typed, setTyped] = useState(""), [res, setRes] = useState(null), [adding, setAdding] = useState(null);
    const cur = findCurriculum(cur0.id) || cur0, list = cur.recites || [];
    const teacher = (props.characters || []).find(function (c) { return c && c.id === (cur.teacher_id || (cur.character_ids || [])[0]); }) || null;
    const save = function (next) { saveCurriculum(Object.assign({}, findCurriculum(cur.id) || cur, { recites: next, updated_at: Date.now() })); bump(function (k) { return k + 1; }); };
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    const btn = function (on) { return { minHeight: 38, padding: "5px 12px", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", borderRadius: "4px 10px 4px 4px", border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : STUDY_SKIN.paper, color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink }; };
    const it = list.find(function (x) { return x.id === openId; });
    const paper = { marginTop: 12, padding: "16px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "4px solid " + accent, borderRadius: "6px 18px 18px 6px" };
    if (it) {
      const toks = reciteTokens(it.text), ratio = RECITE_STEPS[step][0], mask = reciteMask(toks, ratio, it.id + ":" + step);
      const check = function () {
        const r = reciteDiff(it.text, typed); setRes(r);
        save(list.map(function (x) { return x.id === it.id ? Object.assign({}, x, { best: Math.max(Number(x.best) || 0, r.acc), tries: (Number(x.tries) || 0) + 1, lastTs: Date.now() }) : x; }));
      };
      return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
        h(StudyHead, { zh: it.title || "背诵", en: cur.subject, mode: cur.mode, onBack: function () { setOpenId(""); setRes(null); setTyped(""); } }),
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
          h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 12 } }, RECITE_STEPS.map(function (st, k) {
            return h("button", { key: k, "data-wk": "studyrecitestep", "data-on": step === k ? "1" : "0", onClick: function () { setStep(k); setShown({}); setRes(null); setTyped(""); }, className: "active:opacity-70", style: btn(step === k) }, st[1]);
          })),
          step < 3 ? h("div", { "data-wk": "studyrecitetext", style: Object.assign({}, paper, { fontFamily: F_DISPLAY, fontSize: "calc(17px * var(--app-fs, 1))", lineHeight: 2, color: STUDY_SKIN.ink, whiteSpace: "pre-wrap" }) },
            toks.map(function (tk, k) {
              if (!mask[k] || shown[k]) return h("span", { key: k, style: shown[k] ? { color: STUDY_SKIN.red } : null }, tk.t);
              return h("span", { key: k, onClick: function () { setShown(Object.assign({}, shown, { [k]: true })); }, style: { display: "inline-block", minWidth: Math.max(1, tk.t.length) + "em", borderBottom: "1.5px solid " + accent, color: "transparent", cursor: "pointer" } }, tk.t);
            })) :
          h("div", null,
            h("textarea", { "data-wk": "studyinput", value: typed, onChange: function (e) { setTyped(e.target.value); setRes(null); }, rows: 8, placeholder: "整段默写下来，标点空格不算",
              style: { width: "100%", marginTop: 12, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", lineHeight: 1.8, color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, padding: 12 } }),
            res ? h("div", { "data-wk": "studyrecitediff", style: Object.assign({}, paper, { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", lineHeight: 2, whiteSpace: "pre-wrap" }) },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: res.acc >= 95 ? accent : STUDY_SKIN.red, marginBottom: 6 } }, "对了 " + res.acc + "%" + (res.acc >= 95 ? "，背下来了" : "")),
              res.segs.map(function (sg, k) { return h("span", { key: k, style: sg.kind === "ok" ? { color: STUDY_SKIN.ink } : sg.kind === "miss" ? { color: STUDY_SKIN.red, background: "rgba(173,98,84,.12)" } : { color: STUDY_SKIN.fog, textDecoration: "line-through" } }, sg.t); }),
              h("div", { style: Object.assign({}, small, { marginTop: 8 }) }, "红底是该有没写对的，划掉的是多写或写错的")) : null),
          h("div", { style: Object.assign({}, small, { marginTop: 8 }) }, step === 0 ? "先读顺了，再往下一档。" : step < 3 ? "遮住的地方先在心里补上，想不起来点一下看。红字是偷看过的。" : "写完点「对一下」。")),
        h(StudyFooter, null, h("div", { className: "flex", style: { gap: 8 } },
          h("button", { onClick: function () { speakCard(it.text, teacher); }, className: "flex-1 active:opacity-70", style: btn(false) }, "念一遍"),
          step < 3 ? h("button", { onClick: function () { setStep(step + 1); setShown({}); }, className: "flex-1 active:opacity-70", style: btn(true) }, "下一档") :
            h("button", { onClick: check, disabled: !typed.trim(), className: "flex-1 active:opacity-70 disabled:opacity-40", style: btn(true) }, "对一下"))));
    }
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "背诵", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: Object.assign({}, small, { margin: "12px 2px" }) }, "古诗、课文、公式、定义这类要一字不差的放这里。读一遍 → 遮三成 → 遮六成 → 整段默写，逐字标出错在哪。"),
        adding != null ? h("div", { "data-wk": "studycard", style: { padding: "12px 14px", marginBottom: 10, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 12px 12px 4px" } },
          h("input", { "data-wk": "studyinput", value: adding.title, onChange: function (e) { setAdding(Object.assign({}, adding, { title: e.target.value })); }, placeholder: "标题（比如 静夜思）", maxLength: 40,
            style: { width: "100%", height: 40, padding: "0 10px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8 } }),
          h("textarea", { "data-wk": "studyinput", value: adding.text, onChange: function (e) { setAdding(Object.assign({}, adding, { text: e.target.value })); }, rows: 6, placeholder: "要背的原文",
            style: { width: "100%", marginTop: 8, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, padding: 10 } }),
          h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
            h("button", { onClick: function () { setAdding(null); }, className: "flex-1 active:opacity-70", style: btn(false) }, "算了"),
            h("button", { onClick: function () { const t = String(adding.text || "").trim(); if (!t) return; save(list.concat([{ id: "rc_" + Date.now().toString(36), title: String(adding.title || "").trim() || t.slice(0, 12), text: t.slice(0, 6000), best: 0, tries: 0, lastTs: 0 }])); setAdding(null); }, className: "flex-1 active:opacity-70", style: btn(true) }, "放进来"))) :
          h("button", { "data-wk": "studyreciteadd", onClick: function () { setAdding({ title: "", text: "" }); }, className: "w-full active:opacity-70", style: Object.assign({}, btn(true), { width: "100%", marginBottom: 10 }) }, "加一段要背的"),
        list.map(function (x) {
          return h("div", { key: x.id, "data-wk": "studyreciterow", className: "flex items-center", style: { gap: 10, minHeight: 54, marginBottom: 8, padding: "10px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + (Number(x.best) >= 95 ? accent : STUDY_SKIN.line), borderRadius: "4px 12px 12px 4px" } },
            h("button", { onClick: function () { setOpenId(x.id); setStep(0); setShown({}); setRes(null); setTyped(""); }, className: "flex-1 min-w-0 active:opacity-70", style: { textAlign: "left" } },
              h("div", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, x.title && String(x.title)),
              h("div", { style: small }, x.tries ? "默写过 " + x.tries + " 次 · 最好 " + x.best + "%" : "还没默写过")),
            h("button", { onClick: function () { requestAppConfirm("删掉这段？", "默写记录一起删掉。", function () { save(list.filter(function (y) { return y.id !== x.id; })); }, "删掉"); }, className: "active:opacity-70", style: small }, "删"));
        })));
  }

  // ---- 课本（她 2026-12-17）：每节课整理成一页，一门课慢慢长成她自己的一本书 ----
  //   存在那张课页身上：sess.textbook = { body, made }；对话照旧留着，这一页是给回头翻的
  function textbookSessions(curId, sessions) {
    return (sessions || []).filter(function (s) { return s && s.curriculum_id === curId; })
      .sort(function (a, b) { return (a.created_at || 0) - (b.created_at || 0); });
  }
  function textbookMd(cur, sessions) {
    const list = textbookSessions(cur.id, sessions).filter(function (s) { return s.textbook && s.textbook.body; });
    return "# " + cur.subject + "\n\n" + list.map(function (s, i) { return "## 第 " + (i + 1) + " 课　" + (s.subject || "") + "\n\n" + String(s.textbook.body).replace(/^#\s+.*\n?/, ""); }).join("\n\n");
  }
  async function genTextbookPage(active, cur, sess, teacher) {
    const conv = (sess.transcript || []).slice(-80).map(function (m) { return (m.role === "user" ? "她" : (m.name || "老师")) + "：" + String(m.content || "").slice(0, 600); }).join("\n");
    if (!conv.trim()) throw new Error("这节课还没内容");
    const units = ((sess.outline && sess.outline.units) || []).map(function (u) { return "· " + u.title + ((u.grammar || []).length ? "：" + u.grammar.map(function (g) { return g.label; }).join("、") : ""); }).join("\n");
    const miss = ((cur.memory && cur.memory.review_items) || []).filter(function (x) { return x.sourceSessionId === sess.id && inMistakeBook(x); })
      .map(function (x) { return "· " + x.prompt + "｜答案：" + quizAnswerText(x, x.answer) + (x.lastAnswer ? "｜她答：" + x.lastAnswer : ""); }).join("\n");
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，刚教完『" + cur.subject + "』的一节课。把这节课整理成她课本里的一页，给她以后回头翻。" +
      (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (units ? "\n\n【这节的大纲】\n" + units : "") + (miss ? "\n\n【她这节做错、还在错题本里的】\n" + miss : "") +
      "\n\n只写课上真的讲过、练过的东西，不补没讲过的。用这几种排版：# 标题、## 分节、- 列表、**重点**。" +
      "分节按这节课自己的内容来定；要点讲清楚，例句照课上用过的；她错过的地方单独一节，写错在哪、对的是什么。不写客套话，不写课堂气氛。";
    const raw = await callAI(active, sys, [{ role: "user", content: "【这节课的对话】\n" + conv }], LONG_WRITE_OPTS());
    const body = String(raw || "").replace(/^```(?:markdown|md)?\s*|```\s*$/g, "").trim();
    if (body.length < 40) throw new Error("没整理出来，再试一次");
    const all = loadSessions(), i = all.findIndex(function (x) { return x.id === sess.id; });
    if (i >= 0) { all[i] = Object.assign({}, all[i], { textbook: { body: body.slice(0, 20000), made: Date.now() } }); saveSessions(all); }
    return body;
  }
  function LONG_WRITE_OPTS() { return typeof LONG_WRITE === "object" && LONG_WRITE ? Object.assign({}, LONG_WRITE) : { timeout: 600000, stream: true }; }
  function TextbookPage(props) {
    const cur = props.curriculum, skin = studyModeSkin(cur.mode), accent = skin.accent;
    const [, bump] = useState(0), [busy, setBusy] = useState(""), [openId, setOpen] = useState("");
    const list = textbookSessions(cur.id, loadSessions());
    const teacher = (props.characters || []).find(function (c) { return c && c.id === (cur.teacher_id || (cur.character_ids || [])[0]); }) || null;
    const made = list.filter(function (s) { return s.textbook && s.textbook.body; }).length;
    async function make(s) {
      if (busy) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(s.id);
      try { await genTextbookPage(props.bgActive || props.active, findCurriculum(cur.id) || cur, s, teacher); setOpen(s.id); bump(function (n) { return n + 1; }); }
      catch (e) { props.toast && props.toast(String((e && e.message) || "没整理成").split("\n")[0]); }
      finally { setBusy(""); }
    }
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    const open = list.find(function (s) { return s.id === openId; });
    if (open && open.textbook) return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: open.subject || "这一课", en: cur.subject, mode: cur.mode, onBack: function () { setOpen(""); },
        right: h("button", { onClick: function () { make(open); }, disabled: !!busy, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, minWidth: 36 } }, busy ? "整理…" : "重整") }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 py-4" },
        h("div", { "data-wk": "studytextbookpage", style: { background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "4px solid " + accent, borderRadius: "6px 18px 18px 6px", padding: "18px 18px 22px", boxShadow: "0 10px 24px " + STUDY_SKIN.shadow } },
          mdBlocks(typeof transShow === "function" && typeof transShow(open.textbook.body) === "string" ? transShow(open.textbook.body) : open.textbook.body, STUDY_SKIN.ink, accent))));
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "课本", en: cur.subject, mode: cur.mode, onBack: props.onBack,
        right: made ? h("button", { "data-wk": "studytextbookexport", onClick: function () { saveTextFile(String(cur.subject || "课本").replace(/[\\/:*?"<>|]/g, " ") + "-课本.md", textbookMd(cur, loadSessions()), "text/markdown").then(function (v) { if (v !== "cancel") props.toast && props.toast("存好了"); }).catch(function () {}); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, minWidth: 36 } }, "导出") : null }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: Object.assign({}, small, { margin: "12px 2px" }) }, list.length ? "一节课一页，按上课的先后排。整理过的点开就能翻，没整理的让" + (teacher ? teacher.name : "老师") + "照那节课的对话整理一页。" : "这门课还没上过课。"),
        list.map(function (s, i) {
          const has = s.textbook && s.textbook.body;
          return h("div", { key: s.id, "data-wk": "studytextbookrow", className: "flex items-center", style: { gap: 10, minHeight: 54, marginBottom: 8, padding: "10px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + (has ? accent : STUDY_SKIN.line), borderRadius: "4px 12px 12px 4px" } },
            h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, width: 34 } }, "第" + (i + 1) + "课"),
            h("button", { onClick: function () { if (has) setOpen(s.id); }, className: "flex-1 min-w-0 truncate active:opacity-70", style: { textAlign: "left", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, typeof transShow === "function" ? transShow(s.subject || "这一节") : (s.subject || "这一节")),
            has ? h("button", { onClick: function () { setOpen(s.id); }, className: "active:opacity-70", style: Object.assign({}, small, { color: accent }) }, "翻开 ›")
              : h("button", { onClick: function () { make(s); }, disabled: !!busy, className: "active:opacity-70", style: Object.assign({}, small, { color: accent }) }, busy === s.id ? "整理中…" : "整理这一节"));
        })));
  }

  // ---- 「今天」（她 2026-12-17）：一打开就是今天要做的，课程列表退到后面几个 tab ----
  //   每门课一块：到点的卡和题、错题本还剩几道、冲刺计划今天那一条、上次停在哪一节；点哪样直接进哪样
  function todayItems(curricula, sessions, now) {
    const t = now || Date.now();
    return (curricula || []).filter(function (c) { return c && (c.mode === "teach" || c.mode === "nv1"); }).map(function (c) {
      const due = dueReviewItems(c, t), fq = flashQueue(c, t);
      const flashDue = fq.filter(function (x) { return !!flashItemOf(c, x); }).length;
      const book = mistakeBookItems(c).length;
      const plan = typeof examPlanToday === "function" ? examPlanToday(c) : null;
      const ex = examCountdown(c);
      const last = (sessions || []).filter(function (s) { return s.curriculum_id === c.id; }).sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); })[0] || null;
      const score = due.length * 3 + (plan && !plan.done ? 5 : 0) + book + (ex && ex.days >= 0 && ex.days <= 14 ? 4 : 0);
      return { cur: c, due: due.length, flashDue: flashDue, book: book, plan: plan, exam: ex && ex.days >= 0 ? ex : null, last: last, score: score };
    }).sort(function (a, b) { return b.score - a.score || (b.cur.updated_at || 0) - (a.cur.updated_at || 0); });
  }
  function TodayPanel(props) {
    const skin = studyModeSkin("today"), accent = skin.accent;
    const rows = todayItems(props.curricula, props.sessions);
    const total = rows.reduce(function (n, r) { return n + r.due; }, 0);
    // 这周一共学了多久、连着学了几天：各门课的时长加起来，天数并起来算
    const pomo = typeof loadJSON === "function" ? loadJSON("x_pomodoro_saves", []) : [];
    const weekMin = rows.reduce(function (n, r) { return n + studyTime(r.cur, props.sessions, pomo).week; }, 0);
    const todayMin = rows.reduce(function (n, r) { return n + studyTime(r.cur, props.sessions, pomo).today; }, 0);
    const allDays = new Set(); rows.forEach(function (r) { studyDayKeys(r.cur, props.sessions).forEach(function (k) { allDays.add(k); }); });
    const streak = streakOf(allDays);
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    const chip = function (label, on, onClick, wk) { return h("button", { "data-wk": wk, onClick: onClick, className: "active:opacity-70",
      style: { minHeight: 34, padding: "4px 11px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", borderRadius: "4px 10px 4px 4px", border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : STUDY_SKIN.paper, color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink } }, label); };
    const d = new Date();
    return h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
      h("div", { style: { margin: "12px 2px 14px" } },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (d.getMonth() + 1) + " 月 " + d.getDate() + " 日"),
        rows.length ? h("div", { "data-wk": "studytodaytime", className: "flex", style: { gap: 8, margin: "8px 0 6px" } },
          [["今天", minutesText(todayMin)], ["这周", minutesText(weekMin)], ["连着学", streak + " 天"]].map(function (x) {
            return h("div", { key: x[0], style: { flex: 1, padding: "8px 10px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 4px 4px" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent } }, x[0]),
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: 2 } }, x[1]));
          })) : null,
        h("div", { style: small }, !rows.length ? "还没有课程。去「认真教」或「一教一学」新建一门，今天要做的会排在这里。" : total ? "一共 " + total + " 张卡和题到点了，从最上面那门开始。" : "今天没有到点的复习，可以接着上新课。")),
      rows.map(function (r) {
        const c = r.cur, mode = c.mode;
        return h("div", { key: c.id, "data-wk": "studytoday", "data-kind": "today-course", style: { position: "relative", marginBottom: 12, padding: "13px 14px 12px 18px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "4px solid " + studyModeSkin(mode).accent, borderRadius: "4px 14px 14px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
          h("button", { onClick: function () { props.onOpen(c.id, null); }, className: "w-full flex items-center active:opacity-70", style: { gap: 8, textAlign: "left" } },
            h("span", { className: "truncate", style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, typeof transShow === "function" ? transShow(c.subject) : c.subject),
            r.exam ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, r.exam.days === 0 ? r.exam.name + " 就是今天" : "离" + r.exam.name + " " + r.exam.days + " 天") : null),
          r.plan ? h("button", { onClick: function () { props.onOpen(c.id, null); }, className: "w-full active:opacity-70", style: Object.assign({}, small, { display: "block", textAlign: "left", marginTop: 6, color: r.plan.done ? STUDY_SKIN.fog : STUDY_SKIN.ink, textDecoration: r.plan.done ? "line-through" : "none" }) },
            "今天的计划：" + r.plan.todo.join("；")) : null,
          h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 9 } },
            r.due ? chip("该复习 " + r.due, true, function () { props.onOpen(c.id, "due"); }, "studytodaydue") : null,
            r.flashDue ? chip("闪卡 " + r.flashDue, false, function () { props.onOpen(c.id, "flash"); }, "studytodayflash") : null,
            r.book ? chip("错题本 " + r.book, false, function () { props.onOpen(c.id, "book"); }, "studytodaybook") : null,
            r.last ? chip("接着上「" + String(r.last.subject || r.last.title || "上一节").slice(0, 12) + "」", false, function () { props.onSession(r.last.id); }, "studytodaylast")
              : chip("开第一节", false, function () { props.onOpen(c.id, null); }, "studytodaylast")));
      }));
  }

  // ---- 一级（扁平）：一起研究的 session 列表 --------------------------
  function CostudyList(props) {
    const sessions = props.sessions;
    const skin = STUDY_MODE_SKIN.costudy;
    return h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
      h("button", { onClick: props.onNew, className: "w-full active:opacity-70 flex items-center justify-between",
        style: { minHeight: 50, margin: "4px 0 13px", padding: "0 15px 0 17px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "16px 5px 16px 5px", boxShadow: "0 7px 18px " + skin.accent + "2b" } }, h("span", null, "铺一张新研究纸"), h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))" } }, "+")),
      sessions.length === 0
        ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, textAlign: "center", marginTop: 54, lineHeight: 1.9, whiteSpace: "pre-line" } },
            "还没有研究记录。\n挑个题目和一个角色，一起从头摸索。")
        : sessions.map(function (s) {
            const chars = avatarsFor(s.character_ids, props.characters);
            return h("button", { key: s.id, onClick: function () { return props.onOpen(s.id); },
              className: "w-full flex items-center gap-3 active:opacity-70",
              style: { position: "relative", minHeight: 76, marginBottom: 11, padding: "13px 13px 13px 16px", background: STUDY_SKIN.paper, border: "1px dashed " + skin.accent + "88", borderRadius: "16px 5px 16px 5px", textAlign: "left", boxShadow: "0 7px 18px " + STUDY_SKIN.shadow, transform: "rotate(" + ((Number(String(s.id).slice(-1)) || 0) % 2 ? .25 : -.25) + "deg)" } },
              h("div", { className: "flex -space-x-2 shrink-0" }, chars.map(function (ch) { return h(Avatar, { key: ch.id, character: ch, size: 38, radius: 999 }); })),
              h("div", { className: "flex-1 min-w-0" },
                h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(s.subject) : s.subject)),
                h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 3 } },
                  chars.map(function (ch) { return ch.name; }).join("、") + " · " + timeShort(s.updated_at))),
              props.onDel && h("span", { onClick: function (e) { e.stopPropagation(); props.onDel(s.id); },
                style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "12px 6px" } }, "移除"));
          }));
  }

  // ---- 二级：课程控制台（大目标 + 跨-session 记忆 + 历次 session + 开启新 session）----
  // ── 错题本（她 2026-09-23）：一整页，不是半窗 ──────────────────────────────
  // 每张：哪个要点、题目、她上次怎么答、正确答案、解析；可以当场重做，要不要移出去她自己定。
  // 重做答对了也不自动移走——只把那句「最近一次答对了」亮出来，移不移她说了算。
  // ── 跟读（她 2026-12-14「我觉得可以」）：老师照这门课学过的写几句让她念；先听（老师的声音，没配就用手机自带的朗读），
  //   再自己念，手机的语音识别听写下来，跟原句比哪儿没念对。一摞存在课上 cur.shadow = { lang, lines:[{text,zh}], best:{i:分}, made }
  function shadowNorm(t) { return String(t || "").toLowerCase().replace(/[\s.,!?;:'"`~，。！？；：、“”‘’（）()\-…·]/g, ""); }
  function shadowScore(target, said) {
    const a = shadowNorm(target), b = shadowNorm(said); if (!a || !b) return 0;
    const dp = Array(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) { let prev = 0; for (let j = 1; j <= b.length; j++) { const tmp = dp[j]; dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]); prev = tmp; } }
    return Math.round(dp[b.length] / Math.max(a.length, b.length) * 100);
  }
  // 原句里哪几个字没念到：按最长公共子序列标出来
  function shadowMiss(target, said) {
    const A = Array.from(String(target || "")), b = shadowNorm(said), keep = A.map(function (ch) { return shadowNorm(ch) === ""; });
    const a = A.map(function (ch, i) { return { ch: shadowNorm(ch), i: i }; }).filter(function (x) { return x.ch; });
    const L = Array.from({ length: a.length + 1 }, function () { return Array(b.length + 1).fill(0); });
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i].ch === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0; while (i < a.length && j < b.length) { if (a[i].ch === b[j]) { keep[a[i].i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
    return A.map(function (ch, k) { return { ch: ch, ok: keep[k] }; });
  }
  async function genShadowLines(active, cur, sessions, teacher) {
    const points = curriculumPoints(cur, sessions || []).slice(0, 40);
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。给她写 6 句跟读练习：照这门课学过的词和句型来，由短到长，最后一两句稍长一点；是平时真会说的话，不念课本腔。"
      + "\n【学过的要点】\n" + (points.length ? points.map(function (p) { return "· " + p.label + (p.vocab && p.vocab.length ? "（" + p.vocab.join("、") + "）" : ""); }).join("\n") : "（还没上过课，照这门课的目标写入门的句子）")
      + "\nlang 写这门课要念的那门语言的 BCP-47 代码（如 ja-JP、en-US、ko-KR、fr-FR、zh-CN）；每句 zh 写它的中文意思。"
      + "\n只输出 JSON：{\"lang\":\"\",\"lines\":[{\"text\":\"\",\"zh\":\"\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "写吧。" }], { tag: "一起学·跟读" });
    const d = extractJSON(raw) || {};
    const lines = (Array.isArray(d.lines) ? d.lines : []).filter(function (x) { return x && String(x.text || "").trim(); }).map(function (x) { return { text: String(x.text).trim().slice(0, 200), zh: String(x.zh || "").trim().slice(0, 200) }; }).slice(0, 8);
    if (!lines.length) throw new Error("老师没写出来，再点一次");
    const lang = /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(String(d.lang || "")) ? String(d.lang) : "en-US";
    const fresh = findCurriculum(cur.id);
    saveCurriculum(Object.assign({}, fresh, { shadow: { lang: lang, lines: lines, best: {}, made: Date.now() }, updated_at: Date.now() }));
  }
  function ShadowDrill(props) {
    const cur0 = props.curriculum, teacher = (props.characters || []).find(function (c) { return c && c.id === cur0.teacher_id; }) || null;
    const skin = studyModeSkin(cur0.mode), accent = skin.accent;
    const [, bump] = useState(0), [busy, setBusy] = useState(false), [rec, setRec] = useState(-1), [said, setSaid] = useState({}), [showZh, setShowZh] = useState(false);
    const cur = findCurriculum(cur0.id) || cur0, sh = cur.shadow;
    const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    const make = async function () { if (busy) return; setBusy(true); try { await genShadowLines(props.bgActive || props.active, cur, props.sessions, teacher); setSaid({}); bump(function (n) { return n + 1; }); } catch (e) { props.toast && props.toast(String((e && e.message) || e).slice(0, 60)); } finally { setBusy(false); } };
    const listen = async function (text) {
      if (teacher && teacher.voiceId && typeof ttsSpeak === "function") { try { const blob = await ttsSpeak(text, teacher.voiceId); const u = URL.createObjectURL(blob), a = new Audio(u); a.onended = function () { URL.revokeObjectURL(u); }; await a.play(); return; } catch (e) {} }
      try { const ut = new SpeechSynthesisUtterance(text); ut.lang = sh.lang; ut.rate = .9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(ut); } catch (e) { props.toast && props.toast("这台设备念不出来"); }
    };
    const speak = function (i) {
      if (!SR) { props.toast && props.toast("这台设备听不了你念：iPhone 要在 Safari 里、并在设置里开着语音识别"); return; }
      try { const r = new SR(); r.lang = sh.lang; r.interimResults = false; r.maxAlternatives = 1; setRec(i);
        r.onresult = function (e) { const t = (e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript) || ""; const sc = shadowScore(sh.lines[i].text, t);
          setSaid(function (m) { return Object.assign({}, m, { [i]: { t: t, sc: sc } }); });
          const fresh = findCurriculum(cur.id); if (fresh && fresh.shadow && sc > ((fresh.shadow.best || {})[i] || 0)) saveCurriculum(Object.assign({}, fresh, { shadow: Object.assign({}, fresh.shadow, { best: Object.assign({}, fresh.shadow.best || {}, { [i]: sc }) }) })); };
        r.onerror = function (e) { props.toast && props.toast(e && e.error === "not-allowed" ? "没给麦克风权限" : "没听清，再念一次"); };
        r.onend = function () { setRec(-1); };
        r.start(); } catch (e) { setRec(-1); props.toast && props.toast("没开起来，再点一次"); }
    };
    const btn = function (on) { return { minHeight: 34, padding: "4px 12px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", borderRadius: "4px 10px 4px 4px", border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : STUDY_SKIN.paper, color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink }; };
    return h("div", { "data-wk": "studypage", "data-part": "shadow", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "跟读", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, margin: "12px 2px" } },
          "先点「听」听一遍，再点「我来念」开口念，手机听写下来跟原句比，没念到的字标红。" + (SR ? "" : "这台设备不支持语音识别，只能听。") + (teacher && teacher.voiceId ? "" : "老师没配声音，用的是手机自带的朗读。")),
        !sh ? h("button", { "data-wk": "studyshadowmake", disabled: busy, onClick: make, className: "w-full active:opacity-70", style: Object.assign(btn(true), { minHeight: 44 }) }, busy ? "老师在写……" : "让老师写几句跟读（花一次调用）")
        : h(React.Fragment, null,
          h("div", { className: "flex", style: { gap: 8, marginBottom: 10 } },
            h("button", { onClick: function () { setShowZh(!showZh); }, style: btn(showZh) }, showZh ? "藏起中文" : "看中文"),
            h("button", { "data-wk": "studyshadowmake", disabled: busy, onClick: make, style: btn(false) }, busy ? "在写……" : "换一摞")),
          sh.lines.map(function (ln, i) { const r = said[i], best = (sh.best || {})[i];
            return h("div", { key: i, "data-wk": "studyshadowline", style: { marginBottom: 10, padding: "12px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7 } },
                r ? shadowMiss(ln.text, r.t).map(function (x, k) { return h("span", { key: k, style: x.ok ? null : { color: STUDY_SKIN.red, textDecoration: "underline" } }, (typeof transShow === "function" ? transShow(x.ch) : x.ch)); }) : ln.text),
              showZh && ln.zh ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, ln.zh) : null,
              r ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: r.sc >= 85 ? "#4a7a4a" : r.sc >= 60 ? "#9a7745" : STUDY_SKIN.red, marginTop: 6 } }, "听到你念：" + (r.t || "（没听到）") + " · " + r.sc + " 分") : null,
              h("div", { className: "flex items-center", style: { gap: 8, marginTop: 8 } },
                h("button", { "data-wk": "studyshadowlisten", onClick: function () { listen(ln.text); }, style: btn(false) }, "听"),
                h("button", { "data-wk": "studyshadowspeak", disabled: rec >= 0, onClick: function () { speak(i); }, style: btn(rec === i) }, rec === i ? "在听你念……" : r ? "再念一次" : "我来念"),
                best ? h("span", { style: { marginLeft: "auto", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "最好 " + best + " 分") : null)); }))));
  }
  function MistakeBook(props) {
    const cur = props.curriculum;
    const skin = studyModeSkin(cur.mode), accent = skin.accent;
    const [, bump] = useState(0);
    const [redo, setRedo] = useState(null);        // 正在重做的那张卡的 key
    const [vari, setVari] = useState(null);        // 换了问法的那道：{ key, q } ／ { key, loading:true }
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [group, setGroup] = useState(function () { return loadJSON("x_studyBookGroup", "time"); });
    const [only, setOnly] = useState("");          // 专练哪一堆
    const [causing, setCausing] = useState(false);
    async function autoCause() {
      if (causing) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setCausing(true);
      try { const n = await guessCauses(props.bgActive || props.active, findCurriculum(cur.id) || cur); bump(function (k) { return k + 1; }); props.toast && props.toast(n ? "标好了 " + n + " 道，标得不对可以自己改" : "老师没看出来"); }
      catch (e) { props.toast && props.toast("没标成，再试一次"); }
      finally { setCausing(false); }
    }
    const [photo, setPhoto] = useState(null);      // 拍题问：{ loading } ／ { q, booked } ／ { err }
    const fresh = findCurriculum(cur.id) || cur;
    const teacherP = (props.characters || []).find(function (c) { return c && c.id === (cur.teacher_id || (cur.character_ids || [])[0]); }) || null;
    async function onPhoto(e) {
      const f = e.target.files && e.target.files[0]; e.target.value = "";
      if (!f) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setPhoto({ loading: true });
      try { const d = await photoToDataUrl(f); const q = await askPhotoQuestion(props.active || props.bgActive, fresh, d, teacherP); setPhoto({ q: q }); }
      catch (err) { setPhoto({ err: String((err && err.message) || "没讲成，再拍一次").split("\n")[0] }); }
    }
    function bookPhoto() {
      bookPhotoQuestion(cur.id, photo.q); setPhoto(Object.assign({}, photo, { booked: true })); bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
      props.toast && props.toast("进错题本了");
    }
    // 同一页两种用法：错题本（她留着的）／该复习了（艾宾浩斯那条线上到点的）——卡片、重做一模一样，只是挑哪几张不同
    const due = props.mode === "due";
    const items = due ? dueReviewItems(fresh) : mistakeBookItems(fresh);
    const upcoming = due ? upcomingReviewDays(fresh, Date.now(), 7) : [];
    // 要点 id → 中文名：从这门课各节的大纲里找
    const label = {};
    (props.sessions || []).forEach(function (s) { ((s.outline && s.outline.units) || []).forEach(function (u) { (u.grammar || []).forEach(function (g) { label[g.id] = g.label; }); }); });
    async function answer(x, v) {
      if (busy) return;
      if (!String(v == null ? "" : v).trim()) { props.toast && props.toast("先作答"); return; }
      if (vari && vari.key === x.key && vari.loading) { props.toast && props.toast("等一下，老师还在换问法"); return; }
      setBusy(true);
      try {
        const r = await answerReviewItem(props.bgActive || props.active, cur.id, x, v, "mistake-book", vari && vari.key === x.key ? vari.q : null);
        if (r.reviewFailed) { props.toast && props.toast("这次没判出来，什么都没改；稍后再试"); return; }
        setRedo(null); setDraft(""); setVari(null); bump(function (n) { return n + 1; });
        props.onRefresh && props.onRefresh();
        if (due) props.toast && props.toast(r.result === "correct" ? "记住了，" + r.when.replace("复习", "再见") : "还没对，4 小时后再来一次");
        else props.toast && props.toast(r.result === "correct" ? "做对了——要不要移出错题本，你来定" : "还没对，这道先留着");
      } finally { setBusy(false); }
    }
    function rateCard(x, r) {
      const res = rateReviewCard(cur.id, x, r);
      setRedo(null); bump(function (n) { return n + 1; });
      props.onRefresh && props.onRefresh();
      props.toast && props.toast(r === "good" ? "记住了，" + res.when.replace("复习", "再见") : "几小时后再翻一次");
    }
    function drop(x) {
      requestAppConfirm("移出错题本？", "只是从本子里拿掉，复习时间照旧；老师会知道你觉得这道已经会了。", function () {
        removeFromMistakeBook(cur.id, x.key); bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
      }, "移出");
    }
    const card = { background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px", padding: "12px 14px 11px", marginBottom: 10, boxShadow: "0 4px 12px " + STUDY_SKIN.shadow };
    const small = { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog };
    const btn = function (on) { return { minHeight: 36, padding: "5px 13px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", borderRadius: "4px 10px 4px 4px", border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : "transparent", color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink }; };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: due ? "该复习了" : "错题本", en: cur.subject, mode: cur.mode, onBack: props.onBack,
        right: !due && items.length ? h(ExportBtn, { kind: "book", cur: cur, sessions: props.sessions, toast: props.toast }) : null }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: Object.assign({}, small, { margin: "12px 2px 12px", lineHeight: 1.7 }) },
          due
            ? (items.length ? "按遗忘曲线排的：刚学的隔一天，记住一次往后挪一格——2 天、4 天、一周、半个月、一个月。答错或靠提示，当天 4 小时后再来一次。" : "现在没有到点的。")
            : (items.length ? "答错的、靠提示才做对的都会进来。重做答对了也不会自己消失——觉得真会了，自己移出去；老师看得到这本子。" : "本子是空的：这门课还没有答错过、也没有靠提示才做对的题。")),
        due ? null : h("label", { "data-wk": "studyphotoask", className: "flex items-center justify-center active:opacity-70", style: { minHeight: 42, marginBottom: 10, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: accent, border: "1px dashed " + accent, borderRadius: "4px 12px 4px 4px", background: STUDY_SKIN.paper } },
          photo && photo.loading ? (teacherP ? teacherP.name : "老师") + "在看题…" : "拍一道题问" + (teacherP ? teacherP.name : "老师"),
          h("input", { type: "file", accept: "image/*", style: { display: "none" }, disabled: !!(photo && photo.loading), onChange: onPhoto })),
        photo && (photo.q || photo.err) ? h("div", { "data-wk": "studycard", style: Object.assign({}, card, { borderLeftColor: accent }) },
          photo.err ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, photo.err) : [
            h("div", { key: "p", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, whiteSpace: "pre-wrap" } }, photo.q.prompt),
            h("div", { key: "e", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.8, marginTop: 8, paddingTop: 8, borderTop: "1px dashed " + STUDY_SKIN.line, whiteSpace: "pre-wrap" } }, typeof transShow === "function" ? transShow(photo.q.explain) : photo.q.explain),
            photo.q.answer ? h("div", { key: "a", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "#4a7a4a", marginTop: 6 } }, "答案：", typeof transShow === "function" ? transShow(photo.q.answer) : photo.q.answer) : null],
          h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
            photo.q ? h("button", { onClick: bookPhoto, disabled: photo.booked, className: "active:opacity-70 disabled:opacity-50", style: btn(!photo.booked) }, photo.booked ? "已进错题本" : "放进错题本") : null,
            h("button", { onClick: function () { setPhoto(null); }, className: "active:opacity-70", style: btn(false) }, "收起"))) : null,
        // 往后几天各有几道要到期：看得见那条曲线怎么排
        due && upcoming.length ? h("div", { style: Object.assign({}, small, { margin: "-4px 2px 12px" }) },
          "接下来：" + upcoming.map(function (u) { return (u.day === 1 ? "明天" : u.day === 2 ? "后天" : u.day + " 天后") + " " + u.count + " 道"; }).join(" · ")) : null,
        // 分堆（她 2026-12-17）：错题本按错因、按知识点分开，每堆能一键专练
        !due && items.length > 1 ? h("div", { "data-wk": "studybookgroup", className: "flex flex-wrap items-center", style: { gap: 6, margin: "0 2px 10px" } },
          [["time", "按时间"], ["cause", "按错因"], ["point", "按知识点"]].map(function (o) {
            return h("button", { key: o[0], "data-on": group === o[0] ? "1" : "0", onClick: function () { setGroup(o[0]); setOnly(""); saveJSON("x_studyBookGroup", o[0]); }, className: "active:opacity-70", style: btn(group === o[0]) }, o[1]);
          }),
          group === "cause" && items.some(function (x) { return !x.cause; }) ? h("button", { "data-wk": "studybookautocause", onClick: autoCause, disabled: causing, className: "active:opacity-70", style: Object.assign({}, small, { marginLeft: "auto", color: accent, padding: "6px 2px" }) }, causing ? "老师在看…" : "让老师标错因") : null) : null,
        only ? h("button", { onClick: function () { setOnly(""); setRedo(null); }, className: "w-full active:opacity-70", style: Object.assign({}, small, { textAlign: "left", color: accent, margin: "-2px 2px 10px" }) }, "‹ 专练中：" + ((bookGroups(items, group, label).find(function (g) { return g.key === only; }) || {}).title || "") + "，点这里回到全部") : null,
        bookGroups(items, due ? "time" : group, label).filter(function (g) { return !only || g.key === only; }).map(function (g) { return [g.title && !only ? h("div", { key: "gh" + g.key, "data-wk": "studybookgrouphead", className: "flex items-center", style: { gap: 8, margin: "14px 2px 8px" } },
          h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: g.tone || STUDY_SKIN.ink } }, typeof transShow === "function" ? transShow(g.title) : g.title),
          h("span", { style: small }, g.list.length + " 道"),
          h("button", { onClick: function () { setOnly(g.key); const f = g.list[0]; setRedo(f.key); setDraft(""); setVari(null); }, className: "active:opacity-70", style: Object.assign({}, small, { marginLeft: "auto", color: accent, padding: "4px 2px" }) }, "专练这一堆 ›")) : null].concat(g.list.map(function (x) {
          const last = x.lastResult === "correct";
          const hinted = !!x.lastSupport && x.lastSupport !== "none";
          const stageInfo = reviewStageText(x);
          const open = redo === x.key;
          const vq = open && vari && vari.key === x.key ? vari : null, qv = vq && vq.q ? vq.q : x;
          return h("div", { key: x.key, style: card },
            h("div", { className: "flex items-center", style: { gap: 6, flexWrap: "wrap" } },
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, border: "1px solid " + accent, borderRadius: 4, padding: "0 6px" } }, label[x.pointId] || ({ photo: "拍的题", import: "导入", lookup: "查的词", mock: "模拟卷" })[x.pointId] || "要点"),
              Number(x.wrongCount) > 1 ? h("span", { style: small }, "错过 " + x.wrongCount + " 次") : null,
              last && hinted ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#9a7745" } }, "靠提示才做对") : null,
              last && !hinted ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#4a7a4a" } }, "✓ 最近一次答对了") : null,
              // 艾宾浩斯那条线上走到第几格 + 下次什么时候
              h("span", { className: "flex items-center", style: { marginLeft: "auto", gap: 3 } },
                Array.from({ length: stageInfo.total }).map(function (_, k) {
                  return h("span", { key: k, style: { width: 6, height: 6, borderRadius: 999, background: k < stageInfo.filled ? accent : "transparent", border: "1px solid " + accent } });
                }),
                h("span", { style: Object.assign({}, small, { marginLeft: 4 }) }, stageInfo.when))),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, marginTop: 7, whiteSpace: "pre-wrap" } }, x.prompt),
            x.type === "choice" ? h("div", { style: { marginTop: 5 } }, (x.options || []).map(function (o) {
              return h("div", { key: o.id, style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.7, color: o.id === x.answer ? "#4a7a4a" : STUDY_SKIN.ink } }, o.id + ". " + o.label + (o.id === x.answer ? "  ✓" : ""));
            })) : null,
            x.lastAnswer ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: last ? STUDY_SKIN.fog : STUDY_SKIN.red, marginTop: 7 } }, "你" + (last ? "最近一次" : "上次") + "答：" + x.lastAnswer) : null,
            // 闪卡在「该复习了」里先盖着答案——先想，翻开再看
            x.type === "flashcard" && due && !open ? null : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: "#4a7a4a", marginTop: 3 } }, "答案：" + quizAnswerText(x, x.answer)),
            x.explanation ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, marginTop: 5 } }, (typeof transShow === "function" ? transShow(x.explanation) : x.explanation)) : null,
            // 重做：选择/判断直接点，填空写一行
            open ? h("div", { style: { marginTop: 10, paddingTop: 10, borderTop: "1px dashed " + STUDY_SKIN.line } },
              x.type !== "flashcard" ? h("div", { "data-wk": "studyreviewvariant", style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, marginBottom: 8, whiteSpace: "pre-wrap" } },
                vq && vq.loading ? h("span", { style: { color: STUDY_SKIN.fog } }, "老师在换个问法出……") : vq && vq.q ? [h("span", { key: "l", style: { display: "block", fontSize: "calc(11px * var(--app-fs, 1))", color: accent, marginBottom: 2 } }, "换个问法再考"), vq.q.prompt] : h("span", { style: { color: STUDY_SKIN.fog } }, "就照原题再做一遍")) : null,
              x.type === "flashcard" ? h("div", { className: "flex", style: { gap: 6 } }, [["miss", "不记得"], ["fuzzy", "模糊"], ["good", "记得"]].map(function (o) {
                return h("button", { key: o[0], onClick: function () { rateCard(x, o[0]); }, className: "active:opacity-70", style: btn(o[0] === "good") }, o[1]);
              }))
              : x.type === "choice" && qv.multi ? h("div", { className: "flex flex-wrap", style: { gap: 6 } }, (qv.options || []).map(function (o) {
                const on = String(draft).split(",").includes(o.id);
                return h("button", { key: o.id, disabled: busy, onClick: function () { setDraft(quizMultiToggle(draft, o.id)); }, className: "active:opacity-70", style: btn(on) }, (on ? "✓ " : "") + o.id + ". " + o.label);
              }).concat([h("button", { key: "__go", disabled: busy || !draft, onClick: function () { answer(x, draft); setDraft(""); }, className: "active:opacity-70 disabled:opacity-40", style: btn(true) }, "选好了")]))
              : x.type === "choice" ? h("div", { className: "flex flex-wrap", style: { gap: 6 } }, (qv.options || []).map(function (o) {
                return h("button", { key: o.id, disabled: busy, onClick: function () { answer(x, o.id); }, className: "active:opacity-70", style: btn(false) }, o.id + ". " + o.label);
              }))
              : x.type === "true_false" ? h("div", { className: "flex", style: { gap: 6 } }, [["true", "正确"], ["false", "错误"]].map(function (o) {
                return h("button", { key: o[0], disabled: busy, onClick: function () { answer(x, o[0]); }, className: "active:opacity-70", style: btn(false) }, o[1]);
              }))
              : h("div", { className: "flex", style: { gap: 6 } },
                h("input", { "data-wk": "studyinput", value: draft, autoFocus: true, onChange: function (e) { setDraft(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") answer(x, draft); }, placeholder: "写你的答案",
                  style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, padding: "7px 10px", outline: "none" } }),
                h("button", { disabled: busy, onClick: function () { answer(x, draft); }, className: "active:opacity-70", style: btn(true) }, busy ? "判…" : "交")))
              : null,
            // 错因：没过的、还在本子里的才问（翻闪卡不问——那只是记没记住）
            x.type !== "flashcard" && (!last || hinted || inMistakeBook(x)) ? h(CauseChips, { key: "c" + x.key + (x.cause || ""), curId: cur.id, itemKey: x.key, value: x.cause }) : null,
            h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
              h("button", { onClick: function () { setRedo(open ? null : x.key); setDraft("");
                if (!open && x.type !== "flashcard") { setVari({ key: x.key, loading: true }); reviewVariant(props.bgActive || props.active, cur, x).then(function (q) { setVari(function (v) { return v && v.key === x.key ? { key: x.key, q: q } : v; }); }); } else setVari(null); }, className: "active:opacity-70", style: btn(!open) }, open ? "先不做了" : x.type === "flashcard" ? "翻开" : "重做"),
              due ? null : h("button", { onClick: function () { drop(x); }, className: "active:opacity-70", style: btn(false) }, "移出错题本")));
        })); })));
  }

  // 顶栏右边那一格「导出」：闪卡页和错题本页共用
  function ExportBtn(props) {
    const accent = studyModeSkin(props.cur.mode).accent;
    return h("button", { className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, minWidth: 36 },
      onClick: function () {
        exportFile(props.kind, findCurriculum(props.cur.id) || props.cur, props.sessions)
          .then(function (how) { if (how === "download") props.toast && props.toast(props.kind === "anki" ? "存好了：在 Anki 里「导入文件」选它" : "存好了：打开它就能打印或存成 PDF"); })
          .catch(function (e) { props.toast && props.toast(String(e && e.message || "没存成")); });
      } }, "导出");
  }
  // 闪卡那一页：一次一张，点一下翻面，翻过来自己点 记得／模糊／不记得。
  function FlashDeck(props) {
    const cur = props.curriculum;
    const skin = studyModeSkin(cur.mode), accent = skin.accent;
    const [, bump] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [busy, setBusy] = useState(false);
    const [round, setRound] = useState(null);      // 这一轮要翻的卡 id；null＝按曲线挑
    const [imp, setImp] = useState(null);          // 导入卡组：null＝没开；字符串＝正在贴的文本
    const fresh = findCurriculum(cur.id) || cur;
    const all = fresh.flashcards || [];
    const queue = round ? round.map(function (id) { return all.find(function (c) { return c.id === id; }); }).filter(Boolean) : flashQueue(fresh);
    const card = queue[0] || null;
    const item = card ? flashItemOf(fresh, card) : null;
    const teacherId = cur.teacher_id || (cur.character_ids || [])[0];
    const teacher = (props.characters || []).find(function (c) { return c.id === teacherId; }) || null;
    async function make() {
      if (busy) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try {
        const wb = props.worldbookFor && teacherId ? props.worldbookFor(teacherId, cur.subject) : props.worldbook;
        await loadMaterials(fresh);
        const cards = await genFlashcards(props.bgActive || props.active, fresh, props.sessions, teacher, wb);
        addFlashcards(cur.id, cards);
        setRound(null); setFlipped(false); bump(function (n) { return n + 1; });
        props.onRefresh && props.onRefresh();
        props.toast && props.toast((teacher ? teacher.name : "老师") + "做了 " + cards.length + " 张");
      } catch (e) { props.toast && props.toast(String(e && e.message || "没做成，再试一次").split("\n")[0]); }
      finally { setBusy(false); }
    }
    function rate(r) {
      rateFlashcard(cur.id, card, r);
      if (round) setRound(round.filter(function (id) { return id !== card.id; }));
      setFlipped(false); bump(function (n) { return n + 1; });
      props.onRefresh && props.onRefresh();
    }
    function drop() {
      requestAppConfirm("删掉这张卡？", "它在复习表和错题本里的那一份也一起拿掉。", function () {
        removeFlashcard(cur.id, card.id);
        if (round) setRound(round.filter(function (id) { return id !== card.id; }));
        setFlipped(false); bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
      }, "删掉");
    }
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    const btn = function (bg, ink) { return { flex: 1, minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", borderRadius: "4px 12px 4px 4px", background: bg, color: ink, border: "1px solid " + STUDY_SKIN.line }; };
    const stage = item ? reviewStageText(item) : null;
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "闪卡", en: cur.subject, mode: cur.mode, onBack: props.onBack,
        right: all.length ? h(ExportBtn, { kind: "anki", cur: cur, sessions: props.sessions, toast: props.toast }) : null }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: Object.assign({}, small, { margin: "12px 2px 12px" }) },
          all.length ? "一共 " + all.length + " 张" + (round ? "，这一轮还剩 " + queue.length + " 张" : "，这会儿该翻的 " + queue.length + " 张") + "。记得的往后挪，模糊和不记得的几小时后再来，也会进错题本。"
            : "还没有卡。让" + (teacher ? teacher.name : "老师") + "照着上过的课做一摞。"),
        card ? h("button", { onClick: function () { setFlipped(!flipped); }, className: "w-full active:opacity-90",
          style: { display: "block", minHeight: 260, padding: "22px 20px", textAlign: "left", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "4px solid " + (flipped ? STUDY_SKIN.red : accent), borderRadius: "6px 18px 18px 6px", boxShadow: "0 10px 24px " + STUDY_SKIN.shadow } },
          h("div", { className: "flex items-center", style: { gap: 6 } },
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: flipped ? STUDY_SKIN.red : accent } }, flipped ? "背面" : "正面"),
            stage ? h("span", { style: Object.assign({}, small, { marginLeft: "auto", fontSize: "calc(10.5px * var(--app-fs, 1))" }) }, "曲线第 " + stage.filled + "/" + stage.total + " 格") : h("span", { style: Object.assign({}, small, { marginLeft: "auto", fontSize: "calc(10.5px * var(--app-fs, 1))" }) }, "第一次见")),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: flipped ? 17 : 21, lineHeight: 1.6, color: STUDY_SKIN.ink, marginTop: 16, whiteSpace: "pre-wrap" } }, flipped ? card.back : card.front),
          flipped && card.aside ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, marginTop: 14, paddingTop: 10, borderTop: "1px dashed " + STUDY_SKIN.line } }, (teacher ? teacher.name + "：" : "") + card.aside) : null,
          flipped ? null : h("div", { style: Object.assign({}, small, { marginTop: 22 }) }, "先在心里答，想好了点一下翻面"))
          : (all.length ? h("div", { "data-wk": "studycard", style: { padding: "22px 16px", textAlign: "center", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.8, background: STUDY_SKIN.paper, border: "1px dashed " + STUDY_SKIN.line, borderRadius: 12 } },
              "这会儿没有该翻的了，等曲线叫你。",
              h("div", null, h("button", { onClick: function () { setRound(all.map(function (c) { return c.id; })); setFlipped(false); }, className: "active:opacity-70", style: { marginTop: 10, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent, padding: "6px 10px" } }, "全部再过一遍"))) : null),
        card && flipped ? h("div", { className: "flex", style: { gap: 8, marginTop: 14 } },
          h("button", { onClick: function () { rate("miss"); }, className: "active:opacity-70", style: btn(STUDY_SKIN.paper, STUDY_SKIN.red) }, "不记得"),
          h("button", { onClick: function () { rate("fuzzy"); }, className: "active:opacity-70", style: btn(STUDY_SKIN.paper, "#9a7745") }, "模糊"),
          h("button", { onClick: function () { rate("good"); }, className: "active:opacity-70", style: btn(accent, STUDY_SKIN.paper) }, "记得")) : null,
        card ? h("div", { className: "flex", style: { marginTop: 10, gap: 8 } },
          h("button", { "data-wk": "studyflashspeak", onClick: function () { speakCard(flipped ? card.back : card.front, teacher).then(function (ok) { if (!ok) props.toast && props.toast("这台设备念不出来"); }); }, className: "active:opacity-70", style: Object.assign({}, small, { padding: "6px 4px", color: accent }) }, "念一遍"),
          h("button", { onClick: drop, className: "active:opacity-70", style: Object.assign({}, small, { marginLeft: "auto", padding: "6px 4px" }) }, "删掉这张")) : null),
      h(StudyFooter, null,
        h("button", { onClick: make, disabled: busy, className: "w-full py-3 active:opacity-70",
          style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: busy ? STUDY_SKIN.fog : accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px" } },
          busy ? (teacher ? teacher.name : "老师") + "在做卡…" : "让" + (teacher ? teacher.name : "老师") + "再做一摞"),
        h("button", { "data-wk": "studyflashimport", onClick: function () { setImp(""); }, className: "w-full active:opacity-70", style: Object.assign({}, small, { marginTop: 8, padding: "4px 0", color: accent }) }, "导入自己的卡组")),
      imp != null ? h("div", { className: "fixed inset-0 z-50 flex items-end", style: { background: "rgba(0,0,0,.35)" }, onClick: function () { setImp(null); } },
        h("div", { "data-wk": "studyimportsheet", onClick: function (e) { e.stopPropagation(); }, className: "w-full", style: { background: STUDY_SKIN.paper, borderRadius: "16px 16px 0 0", padding: "16px 16px calc(16px + env(safe-area-inset-bottom))" } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "导入卡组"),
          h("div", { style: Object.assign({}, small, { margin: "6px 0 8px" }) }, "一行一张：正面和背面之间用 Tab、竖线、斜杠、冒号或逗号隔开。Anki、Quizlet 导出的纯文本直接贴进来，或者选个 txt / csv 文件。"),
          h("textarea", { "data-wk": "studyinput", value: imp, onChange: function (e) { setImp(e.target.value); }, rows: 8,
            style: { width: "100%", fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, padding: 10 } }),
          h("div", { style: Object.assign({}, small, { margin: "4px 2px" }) }, "认出 " + parseDeckText(imp).length + " 张"),
          h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
            h("label", { className: "active:opacity-70 flex items-center justify-center", style: btn(STUDY_SKIN.paper, STUDY_SKIN.ink) }, "选文件",
              h("input", { type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: function (e) { const f = e.target.files && e.target.files[0]; if (!f) return; f.text().then(function (t) { setImp(String(t || "")); }); e.target.value = ""; } })),
            h("button", { onClick: function () { const n = importDeck(cur.id, imp); props.toast && props.toast(n ? "导进来 " + n + " 张" : "没有新卡可导：格式不对，或者都已经有了"); if (n) { setImp(null); setRound(null); bump(function (k) { return k + 1; }); props.onRefresh && props.onRefresh(); } }, className: "active:opacity-70", style: btn(accent, STUDY_SKIN.paper) }, "导入")))) : null);
  }

  // 老师写的那份东西用的排版只有几样：# 标题、## 分节、- 列表、**重点**。只认这几样，别的原样显示。
  function mdInline(text, key) {
    return String(text).split(/(\*\*[^*]+\*\*)/).map(function (seg, i) {
      return /^\*\*[^*]+\*\*$/.test(seg) ? h("b", { key: key + "_" + i }, seg.slice(2, -2)) : seg;
    });
  }
  function mdBlocks(body, ink, accent) {
    return String(body || "").split("\n").map(function (line, i) {
      const t = line.trimEnd();
      if (!t.trim()) return h("div", { key: i, style: { height: 8 } });
      let m;
      if ((m = t.match(/^#\s+(.*)/))) return h("div", { key: i, style: { fontFamily: F_DISPLAY, fontSize: "calc(21px * var(--app-fs, 1))", color: ink, lineHeight: 1.35, margin: "6px 0 8px" } }, mdInline(m[1], i));
      if ((m = t.match(/^#{2,}\s+(.*)/))) return h("div", { key: i, style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: accent, lineHeight: 1.4, margin: "12px 0 5px" } }, mdInline(m[1], i));
      if ((m = t.match(/^\s*(?:[-*•]|\d+[.、])\s+(.*)/))) {
        const num = t.match(/^\s*(\d+)[.、]/);
        return h("div", { key: i, className: "flex", style: { gap: 7, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: ink, lineHeight: 1.75 } },
          h("span", { style: { color: accent, flexShrink: 0 } }, num ? num[1] + "." : "·"), h("span", null, mdInline(m[1], i)));
      }
      return h("div", { key: i, style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: ink, lineHeight: 1.8, whiteSpace: "pre-wrap" } }, mdInline(t, i));
    });
  }
  // 老师递过来的那份东西，点开就是整页
  function HandoutPage(props) {
    const m = props.entry, ho = m.handout || {};
    const skin = studyModeSkin(props.mode), accent = skin.accent;
    const [busy, setBusy] = useState("");
    const [look, setLook] = useState(null);        // 点词就查：{ word, loading } ／ { r, kept } ／ { word, err }
    const selRef = useRef({ word: "", ctx: "" });
    // 手机上一点按钮，选区就没了：选区一变就先记下来
    useEffect(function () {
      function onSel() { try { const sel = window.getSelection(), t = String(sel || "").trim(); if (!t || t.length > 40) return;
        const node = sel.anchorNode, par = node && (node.nodeType === 3 ? node.parentNode : node);
        selRef.current = { word: t, ctx: String((par && par.textContent) || "").slice(0, 600) }; } catch (e) {} }
      document.addEventListener("selectionchange", onSel);
      return function () { document.removeEventListener("selectionchange", onSel); };
    }, []);
    async function lookUp() {
      const w = selRef.current.word;
      if (!w) { props.toast && props.toast("先长按选中讲义里的一个词"); return; }
      if (!props.active || !props.curId) { props.toast && props.toast("请先到设置配置 API"); return; }
      const cur = findCurriculum(props.curId); if (!cur) return;
      setLook({ word: w, loading: true });
      try { const r = await lookupWord(props.active, cur, w, selRef.current.ctx, props.teacher); setLook({ r: r }); }
      catch (e) { setLook({ word: w, err: String((e && e.message) || "没查出来") }); }
    }
    async function saveFile() {
      if (busy) return;
      setBusy("file");
      try {
        const via = await saveTextFile(String(ho.title || ho.kind || "讲义").replace(/[\\/:*?"<>|]/g, " ") + ".md", ho.body, "text/markdown");
        if (via !== "cancel") props.toast && props.toast("存好了");
      } catch (e) { props.toast && props.toast("没存成：" + ((e && e.message) || "再试一次")); }
      finally { setBusy(""); }
    }
    async function keep() {
      if (busy || !props.curId) return;
      setBusy("keep");
      try {
        await saveMaterialText(props.curId, ho.title || ho.kind, "handout", ho.body);
        props.onKept && props.onKept(m.id);
        props.toast && props.toast("收进这门课的资料了，以后上课老师也会翻");
      } catch (e) { props.toast && props.toast(String((e && e.message) || "没收成")); }
      finally { setBusy(""); }
    }
    const btn = function (on) { return { flex: 1, minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", borderRadius: "5px 14px 5px 5px", background: on ? accent : STUDY_SKIN.paper, color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink, border: "1px solid " + (on ? accent : STUDY_SKIN.line) }; };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: ho.kind || "讲义", en: m.name ? "来自 " + m.name : "", mode: props.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 py-4" },
        h("div", { "data-wk": "studycard", style: { background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "4px solid " + accent, borderRadius: "6px 18px 18px 6px", padding: "18px 18px 22px", boxShadow: "0 10px 24px " + STUDY_SKIN.shadow } },
          mdBlocks(ho.body, STUDY_SKIN.ink, accent))),
      h(StudyFooter, null,
        h("div", { className: "flex", style: { gap: 8 } },
          h("button", { onClick: saveFile, disabled: !!busy, className: "active:opacity-70", style: btn(false) }, busy === "file" ? "存…" : "存成文件"),
          props.curId ? h("button", { "data-wk": "studywordlook", onClick: lookUp, className: "active:opacity-70", style: btn(false) }, look && look.loading ? "查…" : "查选中的词") : null,
          props.curId ? h("button", { onClick: keep, disabled: !!busy || ho.kept, className: "active:opacity-70", style: btn(!ho.kept) }, ho.kept ? "已收进资料" : busy === "keep" ? "收…" : "收进资料") : null)),
      look && !look.loading ? h("div", { className: "fixed inset-0 z-50 flex items-end", style: { background: "rgba(0,0,0,.3)" }, onClick: function () { setLook(null); } },
        h("div", { "data-wk": "studywordsheet", onClick: function (e) { e.stopPropagation(); }, className: "w-full", style: { background: STUDY_SKIN.paper, borderRadius: "16px 16px 0 0", padding: "16px 18px calc(16px + env(safe-area-inset-bottom))" } },
          look.err ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, look.word + "：" + look.err) : [
            h("div", { key: "w", style: { fontFamily: F_DISPLAY, fontSize: "calc(20px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, look.r.word,
              look.r.reading ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginLeft: 8 } }, look.r.reading) : null),
            h("div", { key: "m", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, marginTop: 8 } }, typeof transShow === "function" ? transShow(look.r.meaning) : look.r.meaning),
            look.r.example ? h("div", { key: "e", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, marginTop: 6 } }, typeof transShow === "function" ? transShow(look.r.example) : look.r.example) : null],
          h("div", { className: "flex", style: { gap: 8, marginTop: 14 } },
            look.r ? h("button", { onClick: function () { speakCard(look.r.word, props.teacher); }, className: "active:opacity-70", style: btn(false) }, "念") : null,
            look.r ? h("button", { onClick: function () { const n = lookupToCard(props.curId, look.r); setLook(Object.assign({}, look, { kept: true })); props.toast && props.toast(n ? "收成闪卡了" : "闪卡里已经有这个词"); }, disabled: look.kept, className: "active:opacity-70 disabled:opacity-50", style: btn(!look.kept) }, look.kept ? "已收" : "收成闪卡") : null,
            h("button", { onClick: function () { setLook(null); }, className: "active:opacity-70", style: btn(false) }, "关上")))) : null);
  }

  // 这门课的资料：她传上来的课本、讲义、笔记。老师讲课、起大纲、做闪卡都会翻它。
  function MaterialShelf(props) {
    const cur = props.curriculum;
    const skin = studyModeSkin(cur.mode), accent = skin.accent;
    const [, bump] = useState(0);
    const [busy, setBusy] = useState("");
    const [peek, setPeek] = useState("");
    const fileRef = useRef(null);
    const fresh = findCurriculum(cur.id) || cur;
    const all = (fresh.materials || []).slice().reverse();
    // 分两摞（群友 2026-10-09：「老师写的和导入的资料混在一起一下子不好找」）：她传的、老师给的。
    //   形状照资料柜里的隔板：一排索引卡竖在资料上头，选中的那张抬高、纸色，跟底下的资料连成一片
    const [pile, setPile] = useState("all");
    const mine = all.filter(function (m) { return m.kind !== "handout"; }), given = all.filter(function (m) { return m.kind === "handout"; });
    const list = pile === "mine" ? mine : pile === "given" ? given : all;
    useEffect(function () { loadMaterials(fresh).then(function () { bump(function (n) { return n + 1; }); }); }, [cur.id]);
    async function onFile(e) {
      const f = e.target.files && e.target.files[0];
      e.target.value = "";
      if (!f || busy) return;
      setBusy("读「" + f.name + "」…");
      try {
        const m = await addMaterial(cur.id, f, function (p, n) { setBusy("读 PDF " + p + "/" + n + " 页…"); });
        props.toast && props.toast("收好了，" + m.chars + " 字");
        props.onRefresh && props.onRefresh();
      } catch (err) { props.toast && props.toast(String(err && err.message || "没读成")); }
      finally { setBusy(""); bump(function (n) { return n + 1; }); }
    }
    function drop(m) {
      requestAppConfirm("删掉「" + m.name + "」？", "这份资料的正文会从这台设备上删掉；老师以后就看不到它了。", async function () {
        await removeMaterial(cur.id, m.id); bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
      }, "删掉");
    }
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "资料", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        mine.length && given.length ? h("div", { "data-wk": "studymatpiles", className: "flex items-end", style: { gap: 4, marginTop: 12, borderBottom: "2px solid " + accent } },
          [["all", "全部", all.length], ["mine", "我传的", mine.length], ["given", "老师给的", given.length]].map(function (x) {
            const on = pile === x[0];
            return h("button", { key: x[0], "data-wk": "studymatpile", "data-on": on ? "1" : "0", onClick: function () { setPile(x[0]); setPeek(""); }, className: "active:opacity-80",
              style: { minHeight: on ? 40 : 34, padding: "0 14px", borderRadius: "9px 9px 0 0", border: "1px solid " + (on ? accent : STUDY_SKIN.line), borderBottom: "none",
                background: on ? STUDY_SKIN.paper : "transparent", color: on ? STUDY_SKIN.ink : STUDY_SKIN.fog, fontFamily: on ? F_DISPLAY : F_BODY, fontSize: on ? 14 : 13, boxShadow: on ? "0 -3px 8px " + STUDY_SKIN.shadow : "none" } },
              x[1], h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: on ? accent : STUDY_SKIN.fog, marginLeft: 5 } }, x[2]));
          })) : null,
        h("div", { style: Object.assign({}, small, { margin: "12px 2px 12px" }) },
          all.length ? "老师讲课、起这节的大纲、做闪卡都会翻这些；每次挑跟这一节有关的几段看，不会整本塞进去。"
            : "把课本章节、讲义、自己的笔记传上来，老师就照着你真正要学的那份来教。能读 .txt、.md 和带文字层的 .pdf。"),
        list.map(function (m) {
          const open = peek === m.id, body = MAT_CACHE[m.id];
          return h("div", { "data-wk": "block", key: m.id, style: { background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", padding: "11px 14px", marginBottom: 9, boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
            h("button", { onClick: function () { setPeek(open ? "" : m.id); }, className: "w-full flex items-center active:opacity-70", style: { gap: 8, textAlign: "left", background: "transparent", border: "none", padding: 0 } },
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: accent, border: "1px solid " + accent, borderRadius: 4, padding: "0 5px", flexShrink: 0 } }, m.kind === "pdf" ? "PDF" : m.kind === "handout" ? "老师给的" : "文字"),
              h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, m.name),
              h("span", { style: Object.assign({}, small, { flexShrink: 0 }) }, m.chars + " 字 · " + timeShort(m.addedAt))),
            open ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.75, marginTop: 9, paddingTop: 9, borderTop: "1px dashed " + STUDY_SKIN.line, whiteSpace: "pre-wrap", maxHeight: 260, overflowY: "auto" } },
              body == null ? "读取中…" : (body.slice(0, 1200) + (body.length > 1200 ? "\n……" : ""))) : null,
            open ? h("div", { className: "flex", style: { marginTop: 8 } },
              h("button", { onClick: function () { drop(m); }, className: "active:opacity-70", style: Object.assign({}, small, { marginLeft: "auto", padding: "4px 2px", background: "transparent", border: "none" }) }, "删掉这份")) : null);
        })),
      h(StudyFooter, null,
        h("input", { "data-wk": "studyinput", ref: fileRef, type: "file", accept: ANY_FILE, onChange: onFile, style: { display: "none" } }),
        h("button", { onClick: function () { if (!busy && fileRef.current) fileRef.current.click(); }, disabled: !!busy, className: "w-full py-3 active:opacity-70",
          style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: busy ? STUDY_SKIN.fog : accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px" } }, busy || "传一份资料")));
  }

  // 这个月的打卡格：学过的那天上色；今天描边，今天的目标齐了再打一个勾。
  // ⚠️不是热力图：一门课一天学没学是一件是非事，多深多浅说不出东西。
  function StudyCalendar(props) {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), today = now.getDate();
    const has = {};
    (props.dayKeys || []).forEach(function (k) { has[k] = 1; });
    const lead = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push(null);
    for (let dd = 1; dd <= n; dd++) cells.push(dd);
    const accent = props.accent;
    return h("div", { style: { marginTop: 12 } },
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginBottom: 6 } }, (m + 1) + " 月"),
      h("div", { style: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 } },
        ["日", "一", "二", "三", "四", "五", "六"].map(function (w) { return h("div", { key: "w" + w, style: { textAlign: "center", fontFamily: F_BODY, fontSize: "calc(9.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, w); }),
        cells.map(function (dd, i) {
          if (!dd) return h("div", { key: "e" + i });
          const on = !!has[y + "-" + (m + 1) + "-" + dd], isToday = dd === today, future = dd > today;
          return h("div", { key: dd, style: { height: 24, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", background: on ? accent : "transparent",
            color: on ? STUDY_SKIN.paper : future ? "rgba(146,151,142,.45)" : STUDY_SKIN.fog,
            boxShadow: isToday ? "inset 0 0 0 1.5px " + (on ? STUDY_SKIN.ink : accent) : "none" } },
            isToday && props.goalDone ? "✓" : dd);
        })));
  }
  // 学习概况那一张纸：学了几天 / 掌握度一条彩带 / 最容易栽的三个坑 / 今天到期几道。
  // 数全从 studyDashboard 来，这里只管画；点坑进错题本、点到期进「该复习了」，都是现成的页。
  const DASH_TONES = { steady: null, ok: null, review: "#c69a52", fresh: "#d8dbd0" };
  function StudyDash(props) {
    const d = props.dash, accent = props.accent;
    const [examEdit, setExamEdit] = useState(false);
    const [exName, setExName] = useState("");
    const [exDate, setExDate] = useState("");
    const ex = props.cur ? examCountdown(props.cur) : null;
    const [planBusy, setPlanBusy] = useState(false), [planOpen, setPlanOpen] = useState(false);
    const makePlan = async function () {
      if (planBusy || !props.active) return; setPlanBusy(true);
      try { const n = await genExamPlan(props.active, findCurriculum(props.cur.id) || props.cur, props.sessions, props.teacher); props.toast && props.toast("排好了，" + n + (examPlanOf(findCurriculum(props.cur.id)) && examPlanOf(findCurriculum(props.cur.id)).weekly ? " 周" : " 天")); props.onRefresh && props.onRefresh(); }
      catch (e) { props.toast && props.toast(String((e && e.message) || e).slice(0, 60)); }
      finally { setPlanBusy(false); } };
    const openExam = function () { setExName(ex ? ex.name : ""); setExDate(ex ? ex.date : ""); setExamEdit(true); };
    const saveExam = function (clear) {
      setExam(props.cur.id, clear ? null : { name: exName, date: exDate });
      setExamEdit(false); props.onRefresh && props.onRefresh();
    };
    const tm = props.time || { today: 0, week: 0, total: 0 };
    const [remind, setRemind] = useState(function () { return loadJSON("x_studyRemind", false) === true; });
    const toggleRemind = function () { const v = !remind; saveJSON("x_studyRemind", v); setRemind(v); props.toast && props.toast(v ? "每天推一条通知：有到点该复习的卡和题" : "不推通知了"); };
    const inp = { height: 36, borderRadius: 8, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper2, padding: "0 10px", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, outline: "none", minWidth: 0 };
    const tone = { steady: accent, ok: accent + "8c", review: DASH_TONES.review, fresh: DASH_TONES.fresh };
    const bands = [["steady", "稳"], ["ok", "基本会"], ["review", "待复习"], ["fresh", "新学"]];
    const total = d.points || 0;
    const since = d.since ? (function () { const x = new Date(d.since); return (x.getMonth() + 1) + "月" + x.getDate() + "日"; })() : "";
    const eyebrow = function (txt) { return h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, marginBottom: 7 } }, txt); };
    return h("section", { "data-kind": "study-dash", style: { marginTop: 10, padding: "15px 16px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
      h("button", { "data-wk": "studyremind", onClick: toggleRemind, className: "active:opacity-70", style: { float: "right", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: remind ? accent : STUDY_SKIN.fog } }, remind ? "复习通知 开" : "复习通知 关"),
      // 考试倒计时：设了就压在最上面；没设只留一行小字入口
      examEdit ? h("div", { style: { marginBottom: 14, paddingBottom: 12, borderBottom: "1px dashed " + STUDY_SKIN.line } },
        h("div", { className: "flex", style: { gap: 6 } },
          h("input", { "data-wk": "studyinput", value: exName, onChange: function (e) { setExName(e.target.value); }, maxLength: 30, placeholder: "考什么（如 期末）", style: Object.assign({ flex: 1 }, inp) }),
          h("input", { "data-wk": "studyinput", type: "date", value: exDate, onChange: function (e) { setExDate(e.target.value); }, style: Object.assign({ width: 142 }, inp) })),
        h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
          h("button", { onClick: function () { if (!/^\d{4}-\d{2}-\d{2}$/.test(exDate)) return; saveExam(false); }, className: "active:opacity-70",
            style: { padding: "6px 16px", borderRadius: "4px 10px 4px 4px", background: accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", opacity: /^\d{4}-\d{2}-\d{2}$/.test(exDate) ? 1 : 0.5 } }, "定下"),
          ex ? h("button", { onClick: function () { saveExam(true); }, className: "active:opacity-70", style: { padding: "6px 10px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "不考了，清掉") : null,
          h("button", { onClick: function () { setExamEdit(false); }, className: "active:opacity-70", style: { padding: "6px 10px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "算了")))
      : ex && ex.days >= 0 ? h("button", { onClick: openExam, className: "w-full flex items-baseline active:opacity-70",
          style: { gap: 6, marginBottom: 14, paddingBottom: 12, borderBottom: "1px dashed " + STUDY_SKIN.line, textAlign: "left" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "离「" + ex.name + "」"),
          ex.days === 0 ? h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "就是今天")
            : h(React.Fragment, null,
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "还有"),
              h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(26px * var(--app-fs, 1))", lineHeight: 1, color: ex.days <= 14 ? STUDY_SKIN.red : STUDY_SKIN.ink } }, ex.days),
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "天")),
          h("span", { className: "flex-1" }),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, ex.date + " ›"))
      : h("button", { onClick: openExam, className: "active:opacity-70", style: { display: "block", marginBottom: 10, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: accent } },
          ex ? "「" + ex.name + "」已经考完了 · 设下一场 ›" : "＋ 设个考试日期，倒着数"),
      // 冲刺计划：今天那几件摆在倒计时底下，能勾掉；没排就一颗「让老师排」
      !examEdit && ex && ex.days >= 0 ? (function () {
        const cc = findCurriculum(props.cur.id) || props.cur, plan = examPlanOf(cc), today = examPlanToday(cc);   // 读存着的最新那份：刚排完、刚勾掉的立刻看得到
        const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog };
        if (!plan) return h("button", { "data-wk": "studyplanmake", disabled: !!planBusy || !props.active, onClick: makePlan, className: "active:opacity-70", style: { display: "block", margin: "-6px 0 14px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: accent } },
          planBusy ? "老师在排……" : "＋ 让" + ((props.teacher && props.teacher.name) || "老师") + "排一份冲刺计划，每天做什么");
        return h("div", { "data-wk": "studyplan", style: { margin: "-6px 0 14px", paddingBottom: 12, borderBottom: "1px dashed " + STUDY_SKIN.line } },
          plan.note ? h("div", { style: Object.assign({}, small, { marginBottom: 6, fontStyle: "italic" }) }, "「" + plan.note + "」") : null,
          today ? h("button", { "data-wk": "studyplantoday", "data-on": today.done ? "1" : "0", onClick: function () { markExamPlanDone(props.cur.id, today.date, !today.done); props.onRefresh && props.onRefresh(); }, className: "w-full flex active:opacity-70", style: { gap: 8, textAlign: "left", alignItems: "flex-start" } },
            h("span", { style: { flexShrink: 0, width: 18, height: 18, marginTop: 2, borderRadius: 5, border: "1.5px solid " + accent, background: today.done ? accent : "transparent", color: STUDY_SKIN.paper, fontSize: 12, lineHeight: "15px", textAlign: "center" } }, today.done ? "✓" : ""),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.6, textDecoration: today.done ? "line-through" : "none", opacity: today.done ? .6 : 1 } }, (plan.weekly ? "这周：" : "今天：") + today.todo.join("；")))
            : h("div", { style: small }, "计划从 " + plan.days[0].date + " 开始"),
          h("div", { className: "flex", style: { gap: 14, marginTop: 6 } },
            h("button", { "data-wk": "studyplanall", onClick: function () { setPlanOpen(!planOpen); }, style: Object.assign({}, small, { color: accent }) }, planOpen ? "收起" : "看整份计划"),
            h("button", { "data-wk": "studyplanredo", disabled: !!planBusy, onClick: makePlan, style: small }, planBusy ? "在重排……" : "重排")),
          planOpen ? h("div", { style: { marginTop: 8 } }, plan.days.map(function (d) { const done = !!(plan.done || {})[d.date], isT = today && today.date === d.date;
            return h("div", { key: d.date, style: { display: "flex", gap: 8, padding: "4px 0", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: isT ? STUDY_SKIN.ink : STUDY_SKIN.sub, fontWeight: isT ? 600 : 400, opacity: done ? .55 : 1 } },
              h("span", { style: { flexShrink: 0, width: 46 } }, d.date.slice(5).replace("-", "/")), h("span", { style: { textDecoration: done ? "line-through" : "none", lineHeight: 1.55 } }, d.todo.join("；"))); })) : null);
      })() : null,
      // 学了几天 ＋ 连续几天
      h("div", { className: "flex items-baseline", style: { gap: 6 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "学了"),
        h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(30px * var(--app-fs, 1))", lineHeight: 1, color: STUDY_SKIN.ink } }, d.days),
        h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "天"),
        h("span", { className: "flex-1" }),
        d.streak ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: accent, fontWeight: 600 } }, "连续 " + d.streak + " 天") : null),
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 4 } },
        d.days ? [since ? "从 " + since + " 开始" : "", "上过 " + d.sessions + " 节", total ? total + " 个要点" : ""].filter(Boolean).join(" · ") : "还没开口学过——开一张课页就从今天算起"),
      // 学了多久：课页里连着说话的那几段 + 任务写着这门课的番茄钟，重叠只算一次
      tm.total ? h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
        [["今天", tm.today], ["这周", tm.week], ["一共", tm.total]].map(function (x) {
          return h("div", { key: x[0], className: "flex-1", style: { padding: "7px 9px", borderRadius: 8, background: STUDY_SKIN.paper2 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, x[0]),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: 600, color: x[1] ? STUDY_SKIN.ink : STUDY_SKIN.fog, marginTop: 1 } }, x[1] ? "约 " + minutesText(x[1]) : "还没学"));
        })) : null,
      h(StudyCalendar, { dayKeys: d.dayKeys, goalDone: d.goal.done, accent: accent }),
      // 今天的目标：两件小事，都齐了日历上今天那格打勾
      h("div", { className: "flex flex-wrap", style: { gap: "4px 14px", marginTop: 9 } },
        dailyTasks(props.curriculum || props.cur || null, d.goal).map(function (t) { return [t.done, t.zh]; }).map(function (g) {
          return h("span", { key: g[1], className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: g[0] ? accent : STUDY_SKIN.fog } },
            h("span", { style: { width: 14, height: 14, borderRadius: 4, border: "1.5px solid " + (g[0] ? accent : STUDY_SKIN.line), background: g[0] ? accent : "transparent",
              color: STUDY_SKIN.paper, fontSize: "calc(10px * var(--app-fs, 1))", lineHeight: "11px", textAlign: "center" } }, g[0] ? "✓" : ""), g[1]);
        })),
      // 掌握度彩带
      h("div", { style: { marginTop: 14 } },
        eyebrow("掌握度"),
        total ? h("div", { className: "flex", style: { height: 11, borderRadius: 999, overflow: "hidden", background: DASH_TONES.fresh, gap: 2 } },
          bands.filter(function (b) { return d.dist[b[0]] > 0; }).map(function (b) {
            return h("div", { key: b[0], title: b[1] + " " + d.dist[b[0]], style: { flex: d.dist[b[0]], background: tone[b[0]] } });
          }))
          : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "还没测过要点，上完一节小测就有了"),
        total ? h("div", { className: "flex flex-wrap", style: { gap: "4px 12px", marginTop: 8 } },
          bands.map(function (b) {
            return h("span", { key: b[0], className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: d.dist[b[0]] ? STUDY_SKIN.sub : STUDY_SKIN.fog } },
              h("span", { style: { width: 8, height: 8, borderRadius: 2, background: tone[b[0]] } }), b[1] + " " + d.dist[b[0]]);
          })) : null),
      // 最容易栽的三个坑
      h("div", { style: { marginTop: 15 } },
        eyebrow("最容易栽的坑"),
        d.pits.length ? d.pits.map(function (x, i) {
          return h("button", { key: x.pointId, onClick: props.onPits, className: "w-full flex items-center active:opacity-70",
            style: { minHeight: 36, gap: 9, padding: "4px 0", borderTop: i ? "1px dashed " + STUDY_SKIN.line : "none", textAlign: "left" } },
            h("span", { style: { width: 18, fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, i + 1),
            h("span", { className: "flex-1 min-w-0 truncate", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, x.label),
            x.cause ? h("span", { className: "shrink-0", style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.paper, background: MISTAKE_CAUSE[x.cause].tone, borderRadius: 999, padding: "1px 7px" } }, "多半是" + MISTAKE_CAUSE[x.cause].zh) : null,
            h("span", { className: "shrink-0", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "栽过 " + x.count + " 次 ›"));
        }) : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "还没有错过——或者还没做过题")),
      // 今天到期
      h("button", { onClick: props.onDue, className: "w-full flex items-center active:opacity-70",
        style: { marginTop: 13, minHeight: 42, padding: "8px 12px", gap: 8, borderRadius: "4px 10px 10px 4px", textAlign: "left",
          // 浅底：下面紧挨着那条实心的「该复习了」，两条实心绿叠在一起太重
          background: STUDY_SKIN.paper2 } },
        h("span", { style: { flex: 1, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: d.dueToday ? accent : STUDY_SKIN.sub, fontWeight: d.dueToday ? 600 : 400 } },
          d.dueToday ? "今天到期 " + d.dueToday + " 道" + (d.dueNow && d.dueNow < d.dueToday ? "（现在就能做 " + d.dueNow + " 道）" : "") : "今天没有到期的复习"),
        h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: d.dueToday ? accent : STUDY_SKIN.fog } }, "›")));
  }
  // 错因四颗小签：错题本、快刷、单元测成绩单三处共用这一个（她点哪颗就记哪颗，再点一下取消）
  function CauseChips(props) {
    const [cur, setCur] = useState(props.value || null);
    return h("div", { className: "flex flex-wrap items-center", style: { gap: 5, marginTop: 8 } },
      h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginRight: 2 } }, "这道是"),
      Object.keys(MISTAKE_CAUSE).map(function (k) {
        const on = cur === k, c = MISTAKE_CAUSE[k];
        return h("button", { key: k, className: "active:opacity-70", onClick: function () {
            const next = on ? null : k;
            setCur(next); setMistakeCause(props.curId, props.itemKey, next); props.onChange && props.onChange(next);
          },
          style: { minHeight: 28, padding: "2px 9px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))",
            border: "1px solid " + (on ? c.tone : STUDY_SKIN.line), background: on ? c.tone : "transparent", color: on ? STUDY_SKIN.paper : STUDY_SKIN.sub } }, c.zh);
      }));
  }

  // ── 快刷（她 2026-09-28）：不开课页，把到点的复习卡和闪卡混成一摞，一张张刷完 ─────
  // 一次一张、刷完就走；老师只在最后说一两句（她点了才叫，不点就不花这一次）。
  // ⚠️判卷、翻卡走的是 answerReviewItem / rateReviewCard，跟「该复习了」那页同一份。
  function QuickDrill(props) {
    const cur0 = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur0.mode).accent;
    const [deck] = useState(function () { return dueReviewItems(cur0).slice(0, 30).map(function (x) { return x.key; }); });
    const [idx, setIdx] = useState(0);
    const [flipped, setFlipped] = useState(false);
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState(false);
    const [last, setLast] = useState(null);      // 刚交的这一张：{ key, result, answer }
    const [log, setLog] = useState([]);
    const [word, setWord] = useState("");
    const [wordBusy, setWordBusy] = useState(false);
    // 老师那一两句挂在后台生成上：走开再回来照样接得住（一门课一条）
    const BG = window.BackgroundGeneration;
    const drillWordKey = "study:drillword:" + cur0.id;
    const drillTask = BG ? BG.useTask(drillWordKey,
      w => { setWord(w); setWordBusy(false); },
      () => { setWordBusy(false); props.toast && props.toast("老师这回没接上，稍后再试"); }) : null;
    useEffect(function () { if (drillTask && drillTask.busy) setWordBusy(true); }, [drillTask && drillTask.busy]);
    const fresh = findCurriculum(cur0.id) || cur0;
    const items = (fresh.memory && fresh.memory.review_items) || [];
    const x = deck[idx] != null ? items.find(function (y) { return y.key === deck[idx]; }) : null;
    const teacherId = cur0.teacher_id || (cur0.character_ids || [])[0];
    const teacher = (props.characters || []).find(function (c) { return c.id === teacherId; }) || null;
    const paper = { padding: "15px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow };
    const btn = function (primary) { return { flex: 1, width: "100%", minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", borderRadius: "4px 12px 4px 4px",
      background: primary ? accent : STUDY_SKIN.paper, color: primary ? STUDY_SKIN.paper : STUDY_SKIN.ink, border: "1px solid " + (primary ? accent : STUDY_SKIN.line) }; };
    const next = function () { setLast(null); setFlipped(false); setDraft(""); setIdx(idx + 1); };
    async function answer(v) {
      if (busy || !x) return;
      if (!String(v == null ? "" : v).trim()) { props.toast && props.toast("先作答"); return; }
      setBusy(true);
      try {
        const r = await answerReviewItem(props.bgActive || props.active, cur0.id, x, v, "quick-drill");
        if (r.reviewFailed) { props.toast && props.toast("这次没判出来，什么都没改；可以换个写法再交"); return; }
        setLast({ key: x.key, result: r.result, answer: v, when: r.when });
        setLog(log.concat([{ key: x.key, ok: r.result === "correct" }]));
        props.onRefresh && props.onRefresh();
      } finally { setBusy(false); }
    }
    function rate(r) {
      rateReviewCard(cur0.id, x, r);
      setLog(log.concat([{ key: x.key, ok: r === "good" }]));
      props.onRefresh && props.onRefresh();
      next();
    }
    async function askWord() {
      if (wordBusy) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setWordBusy(true);
      try {
        const ok = log.filter(function (l) { return l.ok; }).length;
        const missed = log.filter(function (l) { return !l.ok; }).map(function (l) { const it = items.find(function (y) { return y.key === l.key; }); return it ? String(it.prompt || "").slice(0, 40) : ""; }).filter(Boolean);
        const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur0.subject + "』。\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
          "\n\n她刚自己刷完一摞到点的复习：" + log.length + " 张，记住了 " + ok + " 张。" + (missed.length ? "\n没过的：\n" + missed.map(function (m) { return "· " + m; }).join("\n") : "") +
          "\n\n用你自己说话的样子跟她说一两句，只输出这一两句。";
        const api = props.bgActive || props.active;
        // 交给后台生成跑（2026-10-01「离开这页就白跑」）：走开再回来，老师那句话还在
        if (BG) { BG.start(drillWordKey, { label: "老师在想…" }, async () => String((await callAI(api, sys, [{ role: "user", content: "开始。" }], {})) || "").trim().slice(0, 300)).catch(() => {}); return; }
        const raw = await callAI(api, sys, [{ role: "user", content: "开始。" }], {});
        setWord(String(raw || "").trim().slice(0, 300));
      } catch (e) { props.toast && props.toast("老师这回没接上，稍后再试"); }
      finally { if (!BG) setWordBusy(false); }
    }
    const head = h(StudyHead, { zh: "快刷", en: cur0.subject, mode: cur0.mode, onBack: props.onBack });
    // 刷完了
    if (!x) {
      const ok = log.filter(function (l) { return l.ok; }).length;
      return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } }, head,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
          h("section", { style: Object.assign({ marginTop: 14, textAlign: "center" }, paper) },
            deck.length ? h(React.Fragment, null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "这一摞刷完了"),
              h("div", { style: { marginTop: 6 } },
                h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(36px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, ok),
                h("span", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, " / " + log.length + " 记住了")),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 6 } }, "没过的几小时后会再来；记住的按曲线往后排了。"))
              : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.9 } }, "现在没有到点的卡。\n等到点了再来刷，或者先去翻翻闪卡。")),
          deck.length && log.length ? (word
            ? h("div", { style: Object.assign({ marginTop: 10 }, paper) },
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, marginBottom: 5 } }, (teacher ? teacher.name : "老师") + " 说"),
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.75, whiteSpace: "pre-wrap" } }, word))
            : h("button", { onClick: askWord, disabled: wordBusy, className: "active:opacity-70", style: Object.assign({ marginTop: 10 }, btn(false)) },
                wordBusy ? "老师在看…" : "让" + (teacher ? teacher.name : "老师") + "说一句")) : null),
        h(StudyFooter, null, h("button", { onClick: props.onBack, className: "active:opacity-70", style: btn(true) }, "回到课程")));
    }
    const isCard = x.type === "flashcard";
    const optLabel = function (v) { const o = (x.options || []).find(function (y) { return y.id === v; }); return o ? v + ". " + o.label : v === "true" ? "对" : v === "false" ? "错" : v; };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } }, head,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { className: "flex items-center", style: { gap: 8, margin: "12px 2px 10px" } },
          h("div", { className: "flex-1", style: { height: 4, borderRadius: 2, background: STUDY_SKIN.line, overflow: "hidden" } },
            h("div", { style: { width: Math.round(idx / deck.length * 100) + "%", height: "100%", background: accent } })),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, (idx + 1) + " / " + deck.length)),
        h("section", { "data-wk": "studycard", style: paper },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, letterSpacing: ".04em" } }, isCard ? "闪卡" : x.type === "choice" ? "选择" : x.type === "true_false" ? "判断" : "填空"),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16.5px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.ink, marginTop: 8, whiteSpace: "pre-wrap" } }, x.prompt),
          (isCard && flipped) || last ? h("div", { style: { marginTop: 10, paddingTop: 10, borderTop: "1px dashed " + STUDY_SKIN.line } },
            last ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: 600, color: last.result === "correct" ? accent : STUDY_SKIN.red } },
              last.result === "correct" ? "对了 · " + String(last.when || "").replace("复习", "再见") : (last.result === "partial" ? "半对" : "不对") + " · 你写的：" + optLabel(last.answer)) : null,
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: last ? 4 : 0 } }, (isCard ? "" : "答案：") + (isCard ? x.answer : optLabel(x.answer))),
            x.explanation ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, marginTop: 4 } }, (typeof transShow === "function" ? transShow(x.explanation) : x.explanation)) : null,
            last && last.result !== "correct" ? h(CauseChips, { curId: cur0.id, itemKey: x.key, value: x.cause }) : null) : null),
        h("div", { style: { marginTop: 12 } },
          last ? h("button", { onClick: next, className: "active:opacity-70", style: btn(true) }, idx + 1 < deck.length ? "下一张" : "刷完了")
          : isCard ? (flipped
            ? h("div", { className: "flex", style: { gap: 8 } }, [["miss", "不记得"], ["fuzzy", "模糊"], ["good", "记得"]].map(function (o) {
                return h("button", { key: o[0], onClick: function () { rate(o[0]); }, className: "active:opacity-70", style: btn(o[0] === "good") }, o[1]);
              }))
            : h("button", { onClick: function () { setFlipped(true); }, className: "active:opacity-70", style: btn(true) }, "翻开"))
          : h(QuizAnswerPad, { x: x, busy: busy, draft: draft, setDraft: setDraft, onAnswer: answer, btn: btn, accent: accent }))));
  }
  // 选择／判断／填空那一块答题区：快刷和剧情闯关共用（one-public-mechanism）
  // 答完以后选项还摆着（她 2026-12-26「选了答案复盘的时候看不到选项了，不能对着看」）：只读，正确那个打 ✓，选错的那个打 ✗
  function QuizReviewOpts(props) {
    const x = props.x, picked = String(props.picked == null ? "" : props.picked), accent = props.accent, right = String(x.answer == null ? "" : x.answer);
    // A（透明度）只在闯关页里定义；这里自己带一份（她 2026-12-26 报错「A is not defined」）
    const A = function (c, a) { return typeof paletteAlpha === "function" ? paletteAlpha(c, a) : c; };
    if (x.type !== "choice" || !(x.options || []).length) return null;
    return h("div", { "data-wk": "questreviewopts", style: { marginTop: 10 } }, x.options.map(function (o) {
      const isR = String(o.id) === right, isP = String(o.id) === picked, bad = isP && !isR;
      return h("div", { key: o.id, "data-part": isR ? "right" : bad ? "picked" : "", className: "flex items-center",
        style: { gap: 10, padding: "8px 12px", marginBottom: 6, borderRadius: 10, border: "1px solid " + (isR ? accent : bad ? STUDY_SKIN.red : STUDY_SKIN.line), background: isR ? A(accent, "14") : bad ? A(STUDY_SKIN.red, "10") : "transparent",
          fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } },
        h("span", { style: { fontFamily: F_DISPLAY, color: isR ? accent : bad ? STUDY_SKIN.red : STUDY_SKIN.fog } }, o.id),
        h("span", { style: { flex: 1 } }, o.label),
        isR ? h("span", { style: { color: accent, fontWeight: 600 } }, "✓") : bad ? h("span", { style: { color: STUDY_SKIN.red, fontWeight: 600 } }, "✗") : null);
    }));
  }
  function QuizAnswerPad(props) {
    const x = props.x, busy = props.busy, btn = props.btn, accent = props.accent, answer = props.onAnswer;
    if (x.type === "choice") return h(React.Fragment, null, (x.options || []).map(function (o) {
      return h("button", { key: o.id, disabled: busy, onClick: function () { answer(o.id); }, className: "w-full flex items-center active:opacity-70",
        style: Object.assign({}, btn(false), { justifyContent: "flex-start", padding: "10px 14px", marginBottom: 8, gap: 10, textAlign: "left" }) },
        h("span", { style: { fontFamily: F_DISPLAY, color: accent } }, o.id), h("span", { style: { flex: 1 } }, o.label));
    }));
    if (x.type === "true_false") return h("div", { className: "flex", style: { gap: 10 } }, [["true", "对"], ["false", "错"]].map(function (o) {
      return h("button", { key: o[0], disabled: busy, onClick: function () { answer(o[0]); }, className: "active:opacity-70", style: btn(false) }, o[1]);
    }));
    return h("div", null,
      h("input", { "data-wk": "studyinput", value: props.draft, onChange: function (e) { props.setDraft(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") answer(props.draft); }, placeholder: "写你的答案", autoFocus: true,
        style: { width: "100%", height: 46, padding: "0 13px", fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, outline: "none" } }),
      h("button", { disabled: busy, onClick: function () { answer(props.draft); }, className: "active:opacity-70", style: Object.assign({ marginTop: 10 }, btn(true)) }, busy ? "判分中…" : "交"));
  }

  // ── 剧情闯关（她 2026-11-28「讲课可以选择进入剧情模式，根据大纲需要学的需要复习的写剧情来闯关巩固」「参考多邻国」）──
  //   题从一起学现成的数据里出：一节课的大纲（每关管一小节、关底混考），或者到点的复习卡＋错题本。
  //   答题走同一个出口：新题过 gradeQuizAnswer → updateCurriculumReview（跟课上小测一样进复习曲线、错了进错题本），
  //   复习卡走 answerReviewItem。闯一局就算复习过一次，不另记一份。存档挂在这门课上（cur.quests），每答一题存一次。
  const QUEST_CAP = 6, QUEST_HEARTS = 5;
  const QUEST_GENRES = ["悬疑破案", "修仙", "末日逃生", "校园", "冒险寻宝", "宫廷", "武侠江湖", "西幻魔法", "赛博朋克", "星际航行", "民国谍战", "密室逃脱", "恐怖怪谈", "恋爱攻略"];
  // 自己写过的题材存成按钮（她 2026-12-26「加个自定义」）：开过一局就记下，所有课共用；默认那几个不重复记
  function questGenresMine() { const v = loadJSON("x_questGenres", []); return Array.isArray(v) ? v.filter(function (g) { return typeof g === "string" && g.trim(); }) : []; }
  function questGenreKeep(g) { g = String(g || "").trim(); if (!g || QUEST_GENRES.indexOf(g) >= 0) return; const l = questGenresMine().filter(function (x) { return x !== g; }); l.push(g); saveJSON("x_questGenres", l.slice(-20)); }
  function questGenreDrop(g) { saveJSON("x_questGenres", questGenresMine().filter(function (x) { return x !== g; })); }
  // 每日任务（她 2026-11-28「每日任务」，跟学习面板那两件每日目标合成一份）：
  //   前两件就是面板原来那两件（今天学过、到点的复习清零），日历那格打勾仍只看这两件；
  //   后三件是闯关的，记在课程上 questDaily（只记今天，换一天自己清零）
  function questDailyOf(cur) { const d = cur && cur.questDaily; return d && d.day === studyDayKey(Date.now()) ? d : { day: studyDayKey(Date.now()), cleared: 0, combo: 0, healed: 0 }; }
  function bumpQuestDaily(curId, fn) { const f = findCurriculum(curId); if (!f) return; const d = Object.assign({}, questDailyOf(f)); fn(d); saveCurriculum(Object.assign({}, f, { questDaily: d })); }
  function dailyTasks(cur, goal) {
    const qd = questDailyOf(cur);
    return [{ k: "studied", zh: "今天学过一会儿", done: !!(goal && goal.studied) }, { k: "reviews", zh: "到点的复习清零", done: !!(goal && goal.reviewsClear) },
      { k: "clear", zh: "闯过一关", done: qd.cleared >= 1, quest: true }, { k: "combo", zh: "连对 5 道", done: qd.combo >= 5, quest: true }, { k: "heal", zh: "练一道错题", done: qd.healed >= 1, quest: true }];
  }
  // 奖杯墙：通关一局留一枚章（存档最多 6 局会挤掉，章单独存，最多 60 枚）；后来补打的金冠也记到章上
  function stampTrophy(curId, q) {
    const f = findCurriculum(curId); if (!f) return;
    const gold = q.nodes.filter(function (m) { return m.gold; }).length;
    const list = (Array.isArray(f.questTrophies) ? f.questTrophies : []).filter(function (t) { return t.id !== q.id; });
    const old = (f.questTrophies || []).find(function (t) { return t.id === q.id; });
    saveCurriculum(Object.assign({}, f, { questTrophies: list.concat([{ id: q.id, title: q.title, genre: q.genre || "", ts: old ? old.ts : Date.now(), nodes: q.nodes.length, gold: gold }]).slice(-60) }));
  }
  function questsOf(cur) { return Array.isArray(cur && cur.quests) ? cur.quests : []; }
  function saveQuest(curId, q) {
    const f = findCurriculum(curId); if (!f) return;
    const list = questsOf(f).filter(function (x) { return x.id !== q.id; }).concat([Object.assign({}, q, { ts: Date.now() })]).slice(-QUEST_CAP);
    saveCurriculum(Object.assign({}, f, { quests: list, updated_at: Date.now() }));
  }
  function dropQuest(curId, id) {
    const f = findCurriculum(curId); if (!f) return;
    saveCurriculum(Object.assign({}, f, { quests: questsOf(f).filter(function (x) { return x.id !== id; }), updated_at: Date.now() }));
  }
  function questTeacher(cur, characters) {
    const id = cur.teacher_id || (cur.character_ids || [])[0];
    return (characters || []).find(function (c) { return c.id === id; }) || null;
  }
  // 闯关这几枪的开头：跟课上同一套「这个人是谁」（studyPersonLayers），再说一句在教她哪门课
  function questSelf(cur, teacher, pctx) {
    const lay = teacher && pctx ? studyPersonLayers(teacher, pctx).join("\n\n") + "\n\n" : CB();
    return lay + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』。" + (pctx ? "" : "\n【角色人设】\n" + (teacher && teacher.persona || "（暂无）") + (typeof charLangLine === "function" ? charLangLine(teacher) : ""));
  }
  function unitLines(u) {
    return "[" + u.id + "] " + (u.title || "") + (u.grammar && u.grammar.length ? "\n  要点（方括号里是 point_id，原样用）：" + u.grammar.map(function (g) { return "[" + g.id + "] " + g.label + (g.note ? "（" + g.note + "）" : ""); }).join("；") : "")
      + (u.vocab && u.vocab.length ? "\n  词：" + u.vocab.join("、") : "") + (u.objectives && u.objectives.length ? "\n  目标：" + u.objectives.join("；") : "");
  }
  function itemLine(x, i) { return (i + 1) + ". " + String(x.prompt || "").replace(/\s+/g, " ").slice(0, 140) + "（答案：" + quizAnswerText(x, x.answer) + "）"; }
  // 到点复习＋错题本里的那几张，去重，最多 24 张
  function questReviewPool(cur) {
    const seen = {}, out = [];
    dueReviewItems(cur).concat(mistakeBookItems(cur)).forEach(function (x) { if (x && x.type !== "flashcard" && !seen[x.key]) { seen[x.key] = 1; out.push(x); } });
    return out.slice(0, 24);
  }
  async function buildQuest(api, cur, teacher, opt) {
    const sess = opt.sessionId ? loadSessions().find(function (s) { return s.id === opt.sessionId; }) : null;
    let units = sess && sess.outline && Array.isArray(sess.outline.units) ? sess.outline.units : [];
    // 从课页进来的：从眼下这一小节往后打
    if (opt.fromUnit) { const at = units.findIndex(function (u) { return u.id === opt.fromUnit; }); if (at > 0) units = units.slice(at); }
    const pool = sess ? [] : questReviewPool(cur);
    if (sess && !units.length) throw new Error("这节课还没有大纲");
    if (!sess && !pool.length) throw new Error("现在没有到点的复习题，也没有错题");
    const material = sess ? "这节课的大纲：\n" + units.map(unitLines).join("\n") : "到点该复习的题和错题：\n" + pool.map(itemLine).join("\n");
    const peer = opt.peer || null;
    const sys = questSelf(cur, teacher, opt.pctx) + (peer ? "\n\n【一起闯的同学】「" + peer.name + "」\n" + (peer.persona || "") + "\n这一局他跟她一起闯、跟她比谁答对得多。" : "") + "\n\n她想用一段剧情来闯关，把下面这些巩固一遍。剧情题材：" + (opt.genre ? opt.genre : "你按你俩的关系和这门课自己定") + "。\n\n【要巩固的东西】\n" + material
      + "\n\n把它编成一条闯关路线：一关管一块内容，往后越来越难，最后一关是关底，把前面的东西混在一起考。关数按内容多少定，4 到 8 关。你在剧情里是谁，按你这个人来定。"
      + (sess ? "每关的 unit_id 从大纲方括号里原样抄；关底那一关 unit_id 写 \"boss\"。" : "")
      + "\n开场写足：她身在什么地方、为什么非闯不可、输了会怎样；再定两三个会在这一路反复出现的配角（名字、身份、跟她和你是什么关系）。"
      + "\n只输出 JSON：{\"title\":\"剧情名\",\"premise\":\"开场\",\"stakes\":\"输了会怎样\",\"cast\":[{\"name\":\"…\",\"who\":\"身份和关系\"}],\"you\":\"你在剧情里的身份\",\"nodes\":[{\"title\":\"关名\",\"beat\":\"这一关剧情上发生什么，一句\"" + (sess ? ",\"unit_id\":\"…\"" : "") + "}]}";
    const raw = await callAI(api, sys, [{ role: "user", content: "开始。" }], { logLabel: "一起学·剧情闯关·地图" });
    const d = extractJSON(raw) || {};
    let nodes = (Array.isArray(d.nodes) ? d.nodes : []).filter(function (n) { return n && n.title; }).slice(0, 8);
    if (nodes.length < 2) throw new Error("这回没编出路线，再试一次");
    nodes = nodes.map(function (n, i) {
      const boss = i === nodes.length - 1;
      const u = sess ? units.find(function (x) { return String(x.id) === String(n.unit_id); }) : null;
      return { id: "n" + i, title: String(n.title).slice(0, 30), beat: String(n.beat || "").slice(0, 200), boss: boss, unitId: u ? u.id : (sess && !boss ? (units[Math.min(i, units.length - 1)] || {}).id : null), keys: [] };
    });
    // 复习那一路：题按顺序分进前几关，关底再把错得多的几张混回来
    if (!sess) { const per = Math.max(1, Math.ceil(pool.length / Math.max(1, nodes.length - 1)));
      nodes.forEach(function (n, i) { n.keys = n.boss ? pool.slice().sort(function (a, b) { return (b.wrongCount || 0) - (a.wrongCount || 0); }).slice(0, 5).map(function (x) { return x.key; }) : pool.slice(i * per, (i + 1) * per).map(function (x) { return x.key; }); });
      nodes = nodes.filter(function (n) { return n.keys.length; }); nodes[nodes.length - 1].boss = true; }
    // 错题回来复仇（她 2026-11-28）：以前闯关里栽过、到现在还在错题本里的那几道，关底前插一关，让当初那个对手再找上门
    const book = {}; mistakeBookItems(cur).forEach(function (x) { book[x.key] = 1; });
    const revenge = [].concat.apply([], questsOf(cur).map(function (oq) { return [].concat.apply([], (oq.nodes || []).map(function (m) { return (m.res || []).filter(function (r) { return !r.ok && r.k && book[r.k]; }).map(function (r) { return r.k; }); })); }))
      .filter(function (k, i, a) { return a.indexOf(k) === i && !nodes.some(function (n) { return n.keys.indexOf(k) >= 0; }); }).slice(0, 4);
    if (revenge.length) nodes.splice(nodes.length - 1, 0, { id: "nr", title: "旧账", beat: "以前栽过的那几道，当初那个对手又找上门了", boss: false, unitId: null, keys: revenge, revenge: true });
    nodes.forEach(function (n, i) { n.id = "n" + i; });
    return { id: "q" + Date.now().toString(36), src: sess ? "lesson" : "review", sessionId: sess ? sess.id : null, genre: opt.genre || "", peerId: peer ? peer.id : null, score: { me: 0, peer: 0 }, img: !!opt.img, heartsOn: opt.hearts !== false,
      hearts: QUEST_HEARTS, title: String(d.title || "剧情闯关").slice(0, 30), premise: String(d.premise || "").slice(0, 900), you: String(d.you || "").slice(0, 80),
      stakes: String(d.stakes || "").slice(0, 200), cast: (Array.isArray(d.cast) ? d.cast : []).map(function (c) { return { name: String(c && c.name || "").slice(0, 20), who: String(c && c.who || "").slice(0, 80) }; }).filter(function (c) { return c.name; }).slice(0, 4),
      nodes: nodes.map(function (n, i) { return Object.assign(n, { state: i === 0 ? "open" : "locked", intro: "", qs: [], qi: 0, res: [] }); }), at: 0, status: "playing", rescue: null, ending: "" };
  }
  function questHeader(q) {
    return q.premise + (q.stakes ? "\n输了会怎样：" + q.stakes : "") + (q.you ? "\n你在剧情里是：" + q.you : "")
      + ((q.cast || []).length ? "\n这一路的配角：" + q.cast.map(function (c) { return c.name + "（" + c.who + "）"; }).join("；") : "");
  }
  function questSoFar(q, k) {
    // 前情：每一关怎么收的尾、她选了哪条路都带上；最近两关多给一点，更早的只留收尾
    return q.nodes.slice(0, k).map(function (n, i) {
      const ok = n.res.filter(function (r) { return r.ok; }).length, near = i >= k - 2;
      return "第" + (i + 1) + "关「" + n.title + "」：" + (near ? String(n.intro || "").replace(/\s+/g, " ").slice(0, 400) + " …… " : "") + String(n.outro || "").replace(/\s+/g, " ").slice(0, near ? 300 : 160) + (n.pick ? "（她选了：" + n.pick + "）" : "") + "（她答对 " + ok + "/" + n.res.length + (n.res.some(function (r) { return !r.ok; }) ? "，错在：" + n.res.filter(function (r) { return !r.ok; }).map(function (r) { return r.p; }).join("／") : "") + "）";
    }).join("\n");
  }
  async function buildQuestNode(api, cur, teacher, q, k, gold, peer, pctx) {
    const n = q.nodes[k], sess = q.sessionId ? loadSessions().find(function (s) { return s.id === q.sessionId; }) : null;
    const units = sess && sess.outline && sess.outline.units || [];
    const items = (cur.memory && cur.memory.review_items) || [];
    let material, task;
    const fixed = q.src !== "lesson" || (n.keys && n.keys.length);   // 题是现成的复习卡（复习那一路、复仇关）
    if (!fixed) {
      const us = n.boss ? units : units.filter(function (u) { return u.id === n.unitId; });
      material = (n.boss ? "关底：前面这几小节混在一起考\n" : "") + us.map(unitLines).join("\n");
      task = "出 " + (n.boss ? 5 : 3) + " 道题，每道题放进剧情里问出来，题干就是剧情里那一问。题型只用 choice / true_false / fill_blank；point_id 原样用上面方括号里的。" + QUIZ_FILL_RULE
        + (gold ? "\n这是金冠关：她这一关已经过了一遍，这回出得更难——换说法、换角度、把几个点绕在一起用。上一遍问过的：" + (n.res || []).map(function (r) { return r.p; }).join("／") + "。" : "");
    } else {
      material = n.keys.map(function (key) { return items.find(function (x) { return x.key === key; }); }).filter(Boolean).map(itemLine).join("\n");
      task = (n.revenge ? "这一关是旧账：这几道她以前在闯关里栽过，当初难住她的那个对手又找上门了。" : "") + "这一关考的就是上面这几道，题目原样不改；你只写剧情，把它们引出来。" + (gold ? "这是金冠关：她已经过了这一关一遍，这回剧情更紧、对手更难缠。" : "");
    }
    const sys = questSelf(cur, teacher, pctx) + "\n\n【这段剧情】「" + q.title + "」" + (q.genre ? "（" + q.genre + "）" : "") + "\n" + questHeader(q)
      + (k ? "\n\n【前面几关】\n" + questSoFar(q, k) : "")
      + "\n\n【这一关】第 " + (k + 1) + " 关「" + n.title + "」" + (n.boss ? "（关底）" : "") + (gold ? "（金冠，再闯一遍）" : "") + "：" + n.beat + "\n要考的：\n" + material
      + (k && q.nodes[k - 1].pick ? "\n她在上一关结尾选了：「" + q.nodes[k - 1].pick + "」——这一关照她的选择往下走。" : "")
      + "\n\n写这一关，第二人称对她说，你这个人在场。题和剧情是缠在一起的，不是剧情讲完再考卷子：\n"
      + "· intro：这一关开头写足一场戏——在哪、谁在场、出了什么事、你怎么说怎么做，配角该出场就出场。" + (k ? "开头先照你这个人的样子，对她上一关答得怎么样说一两句（错在哪就冲着哪说），再接住上一关的收尾和她选的那条路。" : "") + "\n"
      + "· 每道题前面一段 lead：剧情走到这一问的那一下；答对了 right、答错了 wrong，各写一小段剧情怎么接着走（答错那段里顺手把这一点为什么错说清楚）。\n"
      + "· outro：答完以后这一关怎么收尾，留个钩子给下一关。\n" + task
      + (n.boss ? "" : "\n这一关结束时剧情走到一个岔口：给她两三个往下走的选项，每个一句话，选哪个都说得通。")
      + (peer ? "\n\n【一起闯的同学】「" + peer.name + "」\n" + (peer.persona || "") + "\n他也在剧情里，跟她一起答每一道题、比谁答对得多（现在 她 " + ((q.score || {}).me || 0) + " : " + ((q.score || {}).peer || 0) + " 他）。他每道题会怎么答，照他这个人的水平和性子来：会的答对，不会的、粗心的、想歪了的就答错。"
        + (fixed ? "按上面题目的顺序，把他的答案写进 peer 数组。" : "把他的答案写进每道题的 peer_answer。") + "选择题写选项 id，判断题写 true 或 false，填空写他填的字。" : "")
      + "\n只输出 JSON：{\"intro\":\"剧情\",\"outro\":\"收尾\"" + (n.boss ? "" : ",\"choices\":[\"选项\",\"选项\"]") + (peer && fixed ? ",\"peer\":[\"他的答案\"]" : "") + (fixed ? ",\"beats\":[{\"lead\":\"…\",\"right\":\"…\",\"wrong\":\"…\"}]" : "") + (!fixed ? ",\"quizzes\":[{\"type\":\"choice\",\"prompt\":\"题干\",\"point_id\":\"…\",\"options\":[{\"id\":\"A\",\"label\":\"…\"}],\"answer\":\"A\",\"explanation\":\"为什么\",\"lead\":\"…\",\"right\":\"…\",\"wrong\":\"…\"" + (peer ? ",\"peer_answer\":\"他的答案\"" : "") + "}]" : "") + "}";
    const raw = await callAI(api, sys, [{ role: "user", content: "开始。" }], { logLabel: "一起学·剧情闯关·关卡" });
    const d = extractJSON(raw) || {};
    const intro = String(d.intro || "").trim();
    if (!intro) throw new Error("这一关没写出来，再试一次");
    let qs;
    if (!fixed) {
      qs = (Array.isArray(d.quizzes) ? d.quizzes : []).map(function (x) { const z = parseQuiz(JSON.stringify({ quiz: x })); if (z && peer && x && x.peer_answer != null) z.peerAns = String(x.peer_answer).slice(0, 80); if (z) Object.assign(z, beatOf(x)); return z; }).filter(Boolean).slice(0, 6);
      if (!qs.length) throw new Error("这一关的题没出好，再试一次");
    } else qs = n.keys.map(function (key, i) { return Object.assign({ reviewKey: key, peerAns: peer && Array.isArray(d.peer) && d.peer[i] != null ? String(d.peer[i]).slice(0, 80) : undefined }, beatOf(Array.isArray(d.beats) ? d.beats[i] : null)); });
    const choices = (Array.isArray(d.choices) ? d.choices : []).map(function (c) { return String(c || "").trim().slice(0, 40); }).filter(Boolean).slice(0, 3);
    return { intro: intro.slice(0, 4000), outro: String(d.outro || "").trim().slice(0, 1500), qs: qs, choices: choices };
  }
  function beatOf(x) { const t = function (v) { return String(v || "").trim().slice(0, 800); }; return x ? { lead: t(x.lead), right: t(x.right), wrong: t(x.wrong) } : {}; }
  async function questStory(api, cur, teacher, q, what, pctx) {
    const sys = questSelf(cur, teacher, pctx) + "\n\n【这段剧情】「" + q.title + "」\n" + questHeader(q) + "\n\n【到现在】\n" + questSoFar(q, q.nodes.length) + "\n\n" + what + "\n只输出 JSON：{\"text\":\"…\"}";
    const d = extractJSON(await callAI(api, sys, [{ role: "user", content: "开始。" }], { logLabel: "一起学·剧情闯关" })) || {};
    const t = String(d.text || "").trim();
    if (!t) throw new Error("这回没接上，再试一次");
    return t.slice(0, 3000);
  }
  function QuestImg(props) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(props.k) : null;
    if (!url) return props.pending ? h("div", { style: { height: 120, marginTop: 10, borderRadius: 10, background: STUDY_SKIN.line, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "在画这一关…") : null;
    return h("img", { "data-wk": "questimg", src: url, alt: "", style: { width: "100%", marginTop: 10, borderRadius: 10, display: "block" } });
  }
  function QuestPage(props) {
    const cur = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur.mode).accent;
    const teacher = questTeacher(cur, props.characters);
    const pctx = props.charCtxFor && teacher ? props.charCtxFor(teacher, cur.subject) : null;   // 课上同一套「这个人是谁」
    const peerOf = function (qq) { return qq && qq.peerId ? (props.characters || []).find(function (c) { return c.id === qq.peerId; }) || null : null; };
    const api = props.active || props.bgActive;
    const [, setTick] = useState(0);
    const refresh = function () { setTick(function (t) { return t + 1; }); props.onRefresh && props.onRefresh(); };
    const [openId, setOpenId] = useState(null);
    const [node, setNode] = useState(null);           // 正在打的那一关的下标
    const [busy, setBusy] = useState("");
    const [draft, setDraft] = useState("");
    const [last, setLast] = useState(null);
    const [imgBusy, setImgBusy] = useState(false);
    const [heal, setHeal] = useState(null);
    const [clear, setClear] = useState(null);         // 刚过的那一关：结算页           // 练错题回血：正在答的那张复习卡的 key
    const [setup, setSetup] = useState(function () { return { sessionId: props.sessionId || "", fromUnit: props.fromUnit || "", genre: "", hearts: true, img: false, peerId: "" }; });
    const quests = questsOf(cur).slice().reverse();
    const q = openId ? questsOf(cur).find(function (x) { return x.id === openId; }) : null;
    const put = function (nq) { saveQuest(cur.id, nq); refresh(); };
    const paper = { padding: "15px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow };
    const btn = function (primary) { return { flex: 1, width: "100%", minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", borderRadius: "4px 12px 4px 4px",
      background: primary ? accent : STUDY_SKIN.paper, color: primary ? STUDY_SKIN.paper : STUDY_SKIN.ink, border: "1px solid " + (primary ? accent : STUDY_SKIN.line) }; };
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog };
    const body = { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.85, whiteSpace: "pre-wrap" };
    const A = function (c, a) { return typeof paletteAlpha === "function" ? paletteAlpha(c, a) : c; };
    const GOLD = "#c9a24a";
    const kf = h("style", null, "@keyframes qPulse{0%{box-shadow:0 0 0 0 " + A(accent, "55") + "}70%{box-shadow:0 0 0 14px " + A(accent, "00") + "}100%{box-shadow:0 0 0 0 " + A(accent, "00") + "}}@keyframes qBob{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,-4px)}}@keyframes qPop{0%{transform:scale(.6);opacity:0}100%{transform:scale(1);opacity:1}}");
    const heartsTag = q && q.heartsOn ? h("span", { "data-wk": "questhearts", style: { display: "inline-flex", alignItems: "center", gap: 2, padding: "3px 9px", borderRadius: 999, background: A(STUDY_SKIN.red, "1c"), fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.red, letterSpacing: "-.5px" } },
      Array.from({ length: QUEST_HEARTS }).map(function (_, i) { return h("span", { key: i, style: { opacity: i < q.hearts ? 1 : .22 } }, "♥"); })) : null;
    const streak = studyStreak(cur, props.sessions);
    const tasks = dailyTasks(cur, studyDashboard(cur, props.sessions).goal);
    const dailyRow = h("section", { "data-wk": "questdaily", style: { marginTop: 12, padding: "10px 12px", borderRadius: 14, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line } },
      h("div", { className: "flex items-center", style: { gap: 6 } },
        h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "今日任务"),
        h("span", { style: small }, tasks.filter(function (t) { return t.done; }).length + " / " + tasks.length),
        streak ? h("span", { "data-wk": "queststreak", style: Object.assign({ marginLeft: "auto", color: "#d9705f" }, small) }, "🔥 连着学了 " + streak + " 天") : null),
      h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 8 } }, tasks.map(function (t) {
        return h("span", { key: t.k, "data-done": t.done ? "1" : "0", style: { display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 9px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))",
          background: t.done ? A(accent, "1f") : "transparent", border: "1px solid " + (t.done ? A(accent, "66") : STUDY_SKIN.line), color: t.done ? accent : STUDY_SKIN.sub } }, (t.done ? "✓ " : "") + t.zh);
      })));
    const page = function (title, kids, foot) {
      return h("div", { "data-wk": "studypage", "data-part": "quest", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
        h(StudyHead, { zh: title, en: cur.subject, mode: cur.mode, onBack: function () { if (clear != null) { setClear(null); } else if (heal) { setHeal(null); setLast(null); } else if (node != null) { setNode(null); setLast(null); } else if (openId) setOpenId(null); else props.onBack(); }, right: heartsTag || undefined }),
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" }, kf, kids), foot ? h(StudyFooter, null, foot) : null);
    };
    function needApi() { if (!api) { props.toast && props.toast("请先到设置配置 API"); return true; } return false; }
    async function drawNode(nq, k) {
      if (!nq.img || typeof imgApiReady !== "function" || !imgApiReady() || typeof generateSelfieImage !== "function") return;
      setImgBusy(true);
      try {
        const n = nq.nodes[k];
        const scene = (nq.genre ? nq.genre + "。" : "") + n.title + "：" + n.beat;
        let blob = null;
        // 关底画他：他在这段剧情里是谁、穿那一身；画不了人（没有这条口子）就照旧画场景
        if (n.boss && props.drawRole && teacher) { try { blob = await props.drawRole(teacher.id, scene + "。画面里是" + teacher.name + (nq.you ? "，在这段剧情里是" + nq.you : "") + "，作为关底的对手站在她面前"); } catch (e) { blob = null; } }
        if (!blob) { const out = await generateSelfieImage(buildScenePrompt(teacher, scene, { forText: false }), null, {}); blob = out && out.blob; }
        if (blob) { const key = "img_quest_" + nq.id + "_" + k; await idbImgPut(key, blob);
          const fresh = questsOf(findCurriculum(cur.id)).find(function (x) { return x.id === nq.id; }); if (fresh) { fresh.nodes[k].img = key; put(fresh); } }
      } catch (e) { props.toast && props.toast("这一关的图没画出来"); }
      finally { setImgBusy(false); }
    }
    async function start() {
      if (busy || needApi()) return;
      setBusy("在编剧情…");
      try { const nq = await buildQuest(api, cur, teacher, Object.assign({}, setup, { pctx: pctx, peer: setup.peerId ? (props.characters || []).find(function (c) { return c.id === setup.peerId; }) : null })); saveQuest(cur.id, nq); questGenreKeep(setup.genre); setOpenId(nq.id); refresh(); }
      catch (e) { props.toast && props.toast(e.message || "没编出来，再试一次"); }
      finally { setBusy(""); }
    }
    async function enter(k, gold) {
      if (!q || q.nodes[k].state === "locked") return;
      setLast(null); setDraft("");
      if (q.nodes[k].intro && !gold) { setNode(k); return; }
      if (busy || needApi()) return;
      setBusy("在写这一关…");
      try {
        const r = await buildQuestNode(api, cur, teacher, q, k, gold, peerOf(q), pctx);
        const nq = JSON.parse(JSON.stringify(q)); Object.assign(nq.nodes[k], { intro: r.intro, outro: r.outro, qs: r.qs, choices: r.choices, qi: 0, res: [], goldRun: !!gold, best: 0 }); if (!gold) nq.at = k;
        put(nq); setNode(k); drawNode(nq, k);
      } catch (e) { props.toast && props.toast(e.message || "没接上，再试一次"); }
      finally { setBusy(""); }
    }
    // 当前这一题：新题就是题本身；复习卡每次从课程里现取（复习曲线随时在变）
    const n = q && node != null ? q.nodes[node] : null;
    const items = (cur.memory && cur.memory.review_items) || [];
    const slot = heal ? { reviewKey: heal } : n && n.qs[n.qi];
    const x = slot ? (slot.reviewKey ? items.find(function (y) { return y.key === slot.reviewKey; }) : slot) : null;
    async function answer(v) {
      if (busy || !x || !q) return;
      if (!String(v == null ? "" : v).trim()) { props.toast && props.toast("先作答"); return; }
      setBusy("判分中…");
      try {
        let result, key;
        if (slot.reviewKey) { const r = await answerReviewItem(props.bgActive || api, cur.id, x, v, "quest"); if (r.reviewFailed) { props.toast && props.toast("这次没判出来，什么都没改；换个写法再交"); return; } result = r.result; key = x.key; }
        else { const g = await gradeQuizAnswer(props.bgActive || api, x, v); if (g.reviewFailed) { props.toast && props.toast("这次没判出来，什么都没改；换个写法再交"); return; }
          result = g.result; const it = updateCurriculumReview(cur.id, { id: "quest" }, x, { result: g.result, support: "none", confidence: "sure", ts: Date.now(), answer: quizAnswerText(x, v) }); key = it ? it.key : x.pointId; }
        const nq = JSON.parse(JSON.stringify(questsOf(findCurriculum(cur.id)).find(function (y) { return y.id === q.id; }) || q));
        const ok = result === "correct";
        // 练错题回血（多邻国的「练习补心」）：答对回一颗，答错不扣
        if (heal) { if (ok) nq.hearts = Math.min(QUEST_HEARTS, nq.hearts + 1); put(nq); bumpQuestDaily(cur.id, function (d) { d.healed += 1; }); setLast({ ok: ok, partial: result === "partial", answer: v, key: key, heal: true }); return; }
        // 双人：他的答案在出题时就定了，这里只比对
        const pa = slot.peerAns, peerOk = pa != null && pa !== "" ? [x.answer].concat(x.aliases || []).map(normalizeQuizAnswer).indexOf(normalizeQuizAnswer(x.multi ? quizMultiKey(String(pa).split(/[,，、\s]+/)) : pa)) >= 0 : null;
        if (nq.peerId) { nq.score = nq.score || { me: 0, peer: 0 }; if (ok) nq.score.me += 1; if (peerOk) nq.score.peer += 1; }
        nq.nodes[node].res.push({ ok: ok, peerOk: peerOk, k: key, p: String(x.prompt || "").replace(/\s+/g, " ").slice(0, 60), a: quizAnswerText(x, x.answer), e: String(x.explanation || "").slice(0, 200) });
        if (!ok && nq.heartsOn) nq.hearts = Math.max(0, nq.hearts - 1);
        // 连对（多邻国的连击）：每连对 5 道回一颗心；错一道清零
        nq.combo = ok ? (nq.combo || 0) + 1 : 0;
        nq.nodes[node].best = Math.max(nq.nodes[node].best || 0, nq.combo);
        let bonus = "";
        if (ok && nq.combo % 5 === 0) { if (nq.heartsOn && nq.hearts < QUEST_HEARTS) { nq.hearts += 1; bonus = "连对 " + nq.combo + " 道 · ♥ +1"; } else bonus = "连对 " + nq.combo + " 道"; }
        else if (ok && nq.combo >= 3) bonus = "连对 " + nq.combo;
        put(nq); setLast({ ok: ok, partial: result === "partial", answer: v, key: key, bonus: bonus, peerAns: pa, peerOk: peerOk });
        if (nq.combo >= 5) bumpQuestDaily(cur.id, function (d) { d.combo = Math.max(d.combo, nq.combo); });
      } finally { setBusy(""); }
    }
    async function next() {
      const nq = JSON.parse(JSON.stringify(q)), cn = nq.nodes[node];
      setLast(null); setDraft("");
      cn.qi += 1;
      const cleared = cn.qi >= cn.qs.length;
      if (cleared) {
        const wasGold = cn.goldRun;
        if (cn.goldRun) { cn.gold = true; cn.goldRun = false; }
        cn.state = "done";
        if (wasGold) {} else if (nq.nodes[node + 1]) { if (nq.nodes[node + 1].state === "locked") nq.nodes[node + 1].state = "open"; nq.at = node + 1; } else nq.status = "done";
      }
      // 心扣完了：先被救回来，回满血再接着这一关（这一关刚好打完的，救完回地图）
      if (nq.heartsOn && nq.hearts <= 0) nq.rescue = { node: node, text: "" };
      put(nq);
      if (cleared) bumpQuestDaily(cur.id, function (d) { d.cleared += 1; });
      if (cleared && nq.status === "done") stampTrophy(cur.id, nq);
      if (cleared) refresh();
      if (cleared && !nq.rescue) setClear(node);
      if (cleared || nq.rescue) setNode(null);
    }
    async function writeRescue() {
      if (busy || needApi()) return;
      setBusy("……");
      try {
        const wrong = [].concat.apply([], q.nodes.map(function (m) { return m.res.filter(function (r) { return !r.ok; }); })).slice(-6);
        const t = await questStory(api, cur, teacher, q, "她在第 " + (q.rescue.node + 1) + " 关「" + q.nodes[q.rescue.node].title + "」把血量用完了。她错的这几道：\n" + wrong.map(function (r) { return "· " + r.p + "（正确：" + r.a + "）" + (r.e ? " " + r.e : ""); }).join("\n")
          + "\n写一段：剧情里你把她救回来，按你这个人和这段剧情来；借着这一段，把她错的那几个点重新讲清楚。", pctx);
        const nq = JSON.parse(JSON.stringify(q)); nq.rescue.text = t; put(nq);
      } catch (e) { props.toast && props.toast(e.message || "没接上，再试一次"); }
      finally { setBusy(""); }
    }
    function revive() { const nq = JSON.parse(JSON.stringify(q)), k = nq.rescue.node; nq.hearts = QUEST_HEARTS; nq.rescue = null; put(nq); if (nq.nodes[k].qi < nq.nodes[k].qs.length) { setNode(k); } }
    async function writeEnding() {
      if (busy || needApi()) return;
      setBusy("……");
      try { const t = await questStory(api, cur, teacher, q, "她把最后一关也过了。" + (peerOf(q) ? "跟她一起闯的「" + peerOf(q).name + "」，比分 她 " + ((q.score || {}).me || 0) + " : " + ((q.score || {}).peer || 0) + " 他。" : "") + "写结局：这段剧情怎么收尾，按你这个人来；顺手说一句她这一路哪块最稳、哪块还要再看。", pctx);
        const nq = JSON.parse(JSON.stringify(q)); nq.ending = t; put(nq); }
      catch (e) { props.toast && props.toast(e.message || "没接上，再试一次"); }
      finally { setBusy(""); }
    }

    // ── 开局：选从哪儿出题、题材、血量、配图 ──
    if (!q) {
      const sessOpts = (props.sessions || []).filter(function (s) { return s.curriculum_id === cur.id && s.outline && (s.outline.units || []).length; })
        .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
      const poolN = questReviewPool(cur).length;
      const pick = function (on, label, sub, onClick, key) {
        return h("button", { key: key, onClick: onClick, className: "w-full text-left active:opacity-70",
          style: { minHeight: 50, marginTop: 8, padding: "9px 13px", background: on ? STUDY_SKIN.paper : "transparent", border: "1px solid " + (on ? accent : STUDY_SKIN.line), borderLeft: "3px solid " + (on ? accent : STUDY_SKIN.line), borderRadius: "4px 12px 12px 4px" } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, label), sub ? h("div", { style: small }, sub) : null);
      };
      const tog = function (k, label, sub, disabled) {
        return h("button", { "data-wk": "questtoggle", "data-k": k, disabled: disabled, onClick: function () { setSetup(Object.assign({}, setup, { [k]: !setup[k] })); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "8px 13px", gap: 10, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, textAlign: "left", opacity: disabled ? .5 : 1 } },
          h("div", { className: "flex-1" }, h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, label), h("div", { style: small }, sub)),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: setup[k] ? accent : STUDY_SKIN.fog } }, setup[k] ? "开" : "关"));
      };
      const canImg = typeof imgApiReady === "function" && imgApiReady();
      return page("剧情闯关", h(React.Fragment, null,
        dailyRow,
        // 奖杯墙：通关一局一枚章
        (cur.questTrophies || []).length ? h("section", { "data-wk": "questtrophies", style: { marginTop: 14 } },
          h("div", { style: small }, "通关章 · " + cur.questTrophies.length + " 枚"),
          h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 8, paddingBottom: 4, marginRight: -16, paddingRight: 16 } }, cur.questTrophies.slice().reverse().map(function (t) {
            const full = t.gold && t.gold >= t.nodes, tone = full ? GOLD : accent;
            return h("div", { key: t.id, "data-wk": "questtrophy", className: "shrink-0 flex flex-col items-center", style: { width: 84 } },
              h("div", { style: { width: 64, height: 64, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "radial-gradient(circle at 35% 30%," + A(tone, "cc") + "," + tone + ")",
                border: "3px solid " + STUDY_SKIN.paper, boxShadow: "0 4px 0 " + A(tone, "77"), color: STUDY_SKIN.paper, fontFamily: F_DISPLAY, fontSize: "calc(20px * var(--app-fs, 1))" } }, full ? "♛" : "✦"),
              h("div", { className: "truncate", style: { width: "100%", textAlign: "center", marginTop: 6, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(t.title) : t.title)),
              h("div", { style: Object.assign({ fontSize: "calc(10px * var(--app-fs, 1))" }, small) }, (function (d) { return (d.getMonth() + 1) + "." + d.getDate(); })(new Date(t.ts)) + (t.gold ? " · ♛" + t.gold : "")));
          }))) : null,
        quests.length ? h("section", { style: { marginTop: 12 } },
          h("div", { style: small }, "接着闯"),
          quests.map(function (x) {
            const done = x.nodes.filter(function (m) { return m.state === "done"; }).length;
            return h("div", { key: x.id, className: "flex items-center", style: { marginTop: 8, gap: 8 } },
              h("button", { "data-wk": "questsave", onClick: function () { setOpenId(x.id); }, className: "flex-1 text-left active:opacity-70",
                style: Object.assign({}, paper, { padding: "10px 13px" }) },
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(x.title) : x.title)),
                h("div", { style: small }, (x.status === "done" ? "通关了" : "第 " + (x.at + 1) + " / " + x.nodes.length + " 关") + " · " + (x.src === "lesson" ? "课程大纲" : "复习和错题") + (x.heartsOn ? " · ♥ " + x.hearts : "") + " · 过了 " + done + " 关")),
              h("button", { onClick: function () { requestAppConfirm("删掉这局存档？", "已经答过的题照样记在复习和错题本里，只是这段剧情没了。", function () { dropQuest(cur.id, x.id); refresh(); }, "删掉"); },
                style: Object.assign({}, small, { padding: "10px 4px" }) }, "删"));
          })) : null,
        h("section", { style: { marginTop: 16 } },
          h("div", { style: small }, "题从哪儿出"),
          pick(!setup.sessionId, "到点的复习和错题", poolN ? "现在有 " + poolN + " 道" : "现在一道都没有", function () { setSetup(Object.assign({}, setup, { sessionId: "" })); }, "rv"),
          sessOpts.map(function (s) { const u = s.outline.units; return pick(setup.sessionId === s.id, "这节课的大纲：" + (u[0].title || "") + (u.length > 1 ? " 等 " + u.length + " 小节" : ""), timeShort(s.updated_at), function () { setSetup(Object.assign({}, setup, { sessionId: s.id })); }, s.id); })),
        h("section", { style: { marginTop: 16 } },
          h("div", { style: small }, "剧情题材（不填就让" + (teacher ? teacher.name : "老师") + "自己定）"),
          h("input", { "data-wk": "questgenre", value: setup.genre, onChange: function (e) { setSetup(Object.assign({}, setup, { genre: e.target.value.slice(0, 40) })); }, placeholder: "想闯什么样的剧情",
            style: { width: "100%", height: 44, marginTop: 8, padding: "0 12px", fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, outline: "none" } }),
          h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 8 } }, QUEST_GENRES.concat(questGenresMine()).map(function (g) {
            const mine = QUEST_GENRES.indexOf(g) < 0;
            let lpT = null; const lpStart = function () { if (!mine) return; lpT = setTimeout(function () { lpT = "fired"; requestAppConfirm("删掉这个题材？", "「" + g + "」会从题材里拿掉。", function () { questGenreDrop(g); if (setup.genre === g) setSetup(Object.assign({}, setup, { genre: "" })); else setSetup(Object.assign({}, setup)); }, "删掉"); }, 550); };
            const lpEnd = function () { if (lpT && lpT !== "fired") clearTimeout(lpT); };
            return h("button", { key: g, "data-wk": mine ? "questgenremine" : undefined, onClick: function () { if (lpT === "fired") { lpT = null; return; } setSetup(Object.assign({}, setup, { genre: g })); }, onTouchStart: lpStart, onTouchEnd: lpEnd, onMouseDown: lpStart, onMouseUp: lpEnd, onMouseLeave: lpEnd, onContextMenu: function (e) { if (mine) e.preventDefault(); }, className: "active:opacity-70",
              style: { minHeight: 30, padding: "3px 11px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", border: "1px " + (mine ? "dashed " : "solid ") + (setup.genre === g ? accent : STUDY_SKIN.line), color: setup.genre === g ? accent : STUDY_SKIN.sub, background: "transparent" } }, g);
          })),
          h("div", { style: Object.assign({ marginTop: 6 }, small) }, "框里写的题材开过一局就存成一颗虚线按钮，下次直接点；长按虚线那颗删掉")),
        // 双人闯关：这门课里另外几位（同学）里挑一个一起闯、比谁答对得多
        (function () { const mates = (cur.character_ids || []).filter(function (id) { return !teacher || id !== teacher.id; }).map(function (id) { return (props.characters || []).find(function (c) { return c.id === id; }); }).filter(Boolean);
          return mates.length ? h("section", { "data-wk": "questpeerpick", style: { marginTop: 16 } },
            h("div", { style: small }, "带上同学一起闯（他跟你一起答，比谁答对得多）"),
            h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 8 } }, [{ id: "", name: "我自己闯" }].concat(mates).map(function (c) { const on = setup.peerId === c.id;
              return h("button", { key: c.id || "solo", onClick: function () { setSetup(Object.assign({}, setup, { peerId: c.id })); }, className: "active:opacity-70",
                style: { minHeight: 32, padding: "3px 12px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : "transparent", color: on ? STUDY_SKIN.paper : STUDY_SKIN.sub } }, c.name);
            }))) : null; })(),
        h("section", { style: { marginTop: 16 } },
          tog("hearts", "血量", "一局 5 颗心，答错扣一颗；扣完了" + (teacher ? teacher.name : "老师") + "在剧情里把你救回来、把错的重讲一遍再接着打。关了就随便错"),
          tog("img", "每关配一张图", canImg ? "进一关画一张这一关的场景，会花生图的次数" : "还没配生图 API，配好了才能开", !canImg))),
        h("button", { "data-wk": "queststart", disabled: !!busy, onClick: start, className: "active:opacity-70", style: btn(true) }, busy || "开始编剧情"));
    }

    // ── 过关结算（多邻国那一页）：对了几道、用了几颗心、最长连对、错在哪几类、记进了哪儿 ──
    if (clear != null && !q.rescue) {
      const m = q.nodes[clear], okN = m.res.filter(function (r) { return r.ok; }).length, wrongs = m.res.filter(function (r) { return !r.ok; });
      const causes = {}; wrongs.forEach(function (r) { const it = items.find(function (y) { return y.key === r.k; }); const c = it && it.cause; if (c && MISTAKE_CAUSE[c]) causes[MISTAKE_CAUSE[c].zh] = (causes[MISTAKE_CAUSE[c].zh] || 0) + 1; });
      const tone = m.gold ? GOLD : accent;
      const stat = function (big, label, c) { return h("div", { className: "flex-1", style: { textAlign: "center", padding: "10px 4px 9px", borderRadius: 12, border: "2px solid " + A(c, "55"), background: A(c, "12") } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: c, fontWeight: 600 } }, label),
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(24px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: 2 } }, big)); };
      return page("过关", h("section", { "data-wk": "questclear", style: { marginTop: 18, textAlign: "center" } },
          h("div", { style: { width: 112, height: 112, margin: "0 auto", borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column",
            background: "radial-gradient(circle at 35% 30%," + A(tone, "cc") + "," + tone + ")", color: STUDY_SKIN.paper, border: "4px solid " + STUDY_SKIN.paper, boxShadow: "0 8px 0 " + A(tone, "77") + ", 0 14px 30px " + A(tone, "33"), animation: "qPop .35s ease-out" } },
            h("div", { style: { fontSize: "calc(34px * var(--app-fs, 1))", lineHeight: 1 } }, m.gold ? "♛" : "✓"),
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", marginTop: 4 } }, "过关")),
          h("div", { style: { marginTop: 18, fontFamily: F_DISPLAY, fontSize: "calc(18px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(m.title) : m.title)),
          h("div", { style: Object.assign({ marginTop: 3 }, small) }, "第 " + (clear + 1) + " 关" + (m.gold ? " · 金冠" : "") + (m.boss ? " · 关底" : "")),
          m.outro ? h("div", { "data-wk": "questoutro", style: Object.assign({}, paper, body, { marginTop: 14, textAlign: "left", borderLeft: "4px solid " + tone, borderRadius: "6px 16px 16px 6px" }) }, (typeof transShow === "function" ? transShow(m.outro) : m.outro)) : null,
          h("div", { className: "flex", style: { gap: 8, marginTop: 18 } }, stat(okN + "/" + m.res.length, "答对", accent), q.heartsOn ? stat(String(wrongs.length), "用掉的心", STUDY_SKIN.red) : null, stat(String(m.best || 0), "最长连对", GOLD)),
          peerOf(q) ? h("div", { "data-wk": "questscore", style: Object.assign({ marginTop: 12 }, small) }, "这关 " + peerOf(q).name + " 答对 " + m.res.filter(function (r) { return r.peerOk; }).length + " 道 · 总比分 你 " + ((q.score || {}).me || 0) + " : " + ((q.score || {}).peer || 0) + " " + peerOf(q).name) : null,
          wrongs.length ? h("div", { style: Object.assign({ marginTop: 14, textAlign: "left", padding: "10px 12px", borderRadius: 12, background: STUDY_SKIN.paper }, small) },
            "错在：" + (Object.keys(causes).length ? Object.keys(causes).map(function (c) { return c + " " + causes[c]; }).join("、") : "还没标原因（错题本里能标）")) : null,
          h("div", { style: Object.assign({ marginTop: 8 }, small) }, "这关 " + m.res.length + " 道都记进了复习时间表" + (wrongs.length ? "，错的 " + wrongs.length + " 道进了错题本" : "") + "。")),
        // 岔口：这一关结尾给的那两三条路，选了下一关就照着走（她 2026-11-28「剧情里能选」）
        (m.choices || []).length && !m.pick && q.nodes[clear + 1]
          ? h("div", { "data-wk": "questchoices" },
              h("div", { style: Object.assign({ textAlign: "center", marginBottom: 8 }, small) }, "接下来怎么走"),
              m.choices.map(function (c, ci) {
                return h("button", { key: ci, "data-wk": "questchoice", onClick: function () { const nq = JSON.parse(JSON.stringify(q)); nq.nodes[clear].pick = c; put(nq); setClear(null); }, className: "w-full active:translate-y-0.5",
                  style: Object.assign({}, btn(ci === 0), { marginBottom: 8, padding: "10px 14px", textAlign: "left", boxShadow: "0 4px 0 " + A(accent, "55") }) }, c);
              }))
          : h("button", { "data-wk": "questcleardone", onClick: function () { setClear(null); }, className: "active:opacity-70", style: btn(true) }, q.status === "done" && clear === q.nodes.length - 1 ? "看看结局" : "回地图"));
    }
    // ── 练一道错题回一颗心 ──
    if (heal && x) {
      return page("练错题回血", h(React.Fragment, null,
        h("section", { "data-wk": "studycard", style: Object.assign({ marginTop: 14 }, paper) },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent } }, "错题本里的一道 · 答对回一颗心"),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.ink, marginTop: 6, whiteSpace: "pre-wrap" } }, x.prompt),
          last ? h(QuizReviewOpts, { x: x, picked: last.answer, accent: accent }) : null,
          last ? h("div", { "data-wk": "questfeedback", "data-ok": last.ok ? "1" : "0", style: { marginTop: 12, padding: "11px 13px", borderRadius: 12, background: A(last.ok ? accent : STUDY_SKIN.red, "1a"), border: "1px solid " + A(last.ok ? accent : STUDY_SKIN.red, "44"), animation: "qPop .22s ease-out" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: 600, color: last.ok ? accent : STUDY_SKIN.red } }, last.ok ? "对了 · ♥ +1" : "还不对，心不扣"),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: 4 } }, "答案：" + quizAnswerText(x, x.answer)),
            x.explanation ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, marginTop: 4 } }, (typeof transShow === "function" ? transShow(x.explanation) : x.explanation)) : null) : null),
        last ? h("button", { "data-wk": "questhealdone", onClick: function () { setHeal(null); setLast(null); setDraft(""); }, className: "active:opacity-70", style: btn(true) }, "回地图")
          : h(QuizAnswerPad, { x: x, busy: !!busy, draft: draft, setDraft: setDraft, onAnswer: answer, btn: btn, accent: accent })));
    }
    // ── 血量用完：被救回来 ──
    if (q.rescue && node == null) {
      return page(q.title, h("section", { style: Object.assign({ marginTop: 14 }, paper) },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "♥ 用完了 · 第 " + (q.rescue.node + 1) + " 关"),
          q.rescue.text ? h("div", { style: Object.assign({ marginTop: 8 }, body) }, (typeof transShow === "function" ? transShow(q.rescue.text) : q.rescue.text))
            : h("div", { style: Object.assign({ marginTop: 8 }, small) }, (teacher ? teacher.name : "老师") + "会在剧情里把你捞回来，顺便把刚才错的重讲一遍。")),
        q.rescue.text ? h("button", { "data-wk": "questrevive", onClick: revive, className: "active:opacity-70", style: btn(true) }, "回满血，接着打")
          : h("button", { "data-wk": "questrescue", disabled: !!busy, onClick: writeRescue, className: "active:opacity-70", style: btn(true) }, busy || "看看接下来发生什么"));
    }

    // ── 一关里：剧情＋一道道题 ──
    if (n) {
      const ok = n.res.filter(function (r) { return r.ok; }).length;
      return page("第 " + (node + 1) + " 关 · " + n.title, h(React.Fragment, null,
        // 这一关走到哪儿：一条进度
        h("div", { className: "flex items-center", style: { gap: 8, marginTop: 12 } },
          h("div", { className: "flex-1", style: { height: 10, borderRadius: 99, background: A(accent, "22"), overflow: "hidden" } },
            h("div", { style: { width: Math.round(Math.min(n.qi, n.qs.length) / Math.max(1, n.qs.length) * 100) + "%", height: "100%", borderRadius: 99, background: n.goldRun ? GOLD : accent, transition: "width .35s" } })),
          h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(12px * var(--app-fs, 1))", color: n.goldRun ? GOLD : accent } }, n.goldRun ? "♛ 金冠" : n.boss ? "关底" : "第 " + (node + 1) + " 关")),
        h("section", { "data-wk": "questintro", style: Object.assign({}, paper, { marginTop: 12, borderLeft: "4px solid " + (n.goldRun ? GOLD : accent), borderRadius: "6px 16px 16px 6px" }) },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginBottom: 6 } }, (typeof transShow === "function" ? transShow(n.title) : n.title)),
          h("div", { style: body }, (typeof transShow === "function" ? transShow(n.intro) : n.intro)),
          q.img ? h(QuestImg, { k: n.img || null, pending: imgBusy && !n.img }) : null),
        x ? h("section", { "data-wk": "studycard", style: Object.assign({ marginTop: 10 }, paper) },
          h("span", { style: { display: "inline-block", padding: "2px 9px", borderRadius: 999, background: A(accent, "1c"), fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: accent } }, "第 " + (n.qi + 1) + " 问 · 共 " + n.qs.length),
          slot && slot.lead ? h("div", { "data-wk": "questlead", style: Object.assign({ marginTop: 8 }, body, { fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub }) }, (typeof transShow === "function" ? transShow(slot.lead) : slot.lead)) : null,
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.ink, marginTop: 6, whiteSpace: "pre-wrap" } }, x.prompt),
          last ? h(QuizReviewOpts, { x: x, picked: last.answer, accent: accent }) : null,
          last ? h("div", { "data-wk": "questfeedback", "data-ok": last.ok ? "1" : "0", style: { marginTop: 12, padding: "11px 13px", borderRadius: 12, background: A(last.ok ? accent : STUDY_SKIN.red, "1a"), border: "1px solid " + A(last.ok ? accent : STUDY_SKIN.red, "44"), animation: "qPop .22s ease-out" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", fontWeight: 600, color: last.ok ? accent : STUDY_SKIN.red } }, last.ok ? "对了" + (last.bonus ? " · " + last.bonus : "") : (last.partial ? "半对" : "不对") + (q.heartsOn ? " · ♥ -1" : "")),
            slot && (last.ok ? slot.right : slot.wrong) ? h("div", { "data-wk": "queststory", style: Object.assign({ marginTop: 6 }, body, { fontSize: "calc(13.5px * var(--app-fs, 1))" }) }, (function () { const v = last.ok ? slot.right : slot.wrong; return typeof transShow === "function" ? transShow(v) : v; })()) : null,
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginTop: 4 } }, "答案：" + quizAnswerText(x, x.answer)),
            last.peerAns != null && peerOf(q) ? h("div", { "data-wk": "questpeer", style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: last.peerOk ? accent : STUDY_SKIN.red, marginTop: 4 } }, peerOf(q).name + " 答的：" + quizAnswerText(x, last.peerAns) + (last.peerOk ? " · 对" : " · 错")) : null,
            x.explanation ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, marginTop: 4 } }, (typeof transShow === "function" ? transShow(x.explanation) : x.explanation)) : null,
            !last.ok && last.key ? h(CauseChips, { curId: cur.id, itemKey: last.key, value: null }) : null) : null)
          : h("section", { style: Object.assign({ marginTop: 10 }, paper) }, h("div", { style: small }, "这一关的题都答完了：对了 " + ok + " / " + n.res.length))),
        x ? (last ? h("button", { "data-wk": "questnext", onClick: next, className: "active:opacity-70", style: btn(true) }, q.heartsOn && q.hearts <= 0 ? "心用完了……" : n.qi + 1 < n.qs.length ? "下一题" : "过关")
          : h(QuizAnswerPad, { x: x, busy: !!busy, draft: draft, setDraft: setDraft, onAnswer: answer, btn: btn, accent: accent }))
          : h("div", { className: "flex", style: { gap: 8 } },
              h("button", { onClick: function () { setNode(null); }, className: "active:opacity-70", style: btn(false) }, "回地图"),
              h("button", { "data-wk": "questgold", disabled: !!busy, onClick: function () { const k = node; setNode(null); enter(k, true); }, className: "active:opacity-70", style: btn(true) }, busy || (n.gold ? "再打一遍金冠" : "打金冠 · 更难一档"))));
    }

    // ── 地图：一条往上走的路，一关一个点 ──
    const doneAll = q.status === "done";
    const nDone = q.nodes.filter(function (m) { return m.state === "done"; }).length;
    const GAP = 128, W = 300, cx = function (i) { return W / 2 + [0, 52, 74, 52, 0, -52, -74, -52][i % 8]; }, cy = function (i) { return 48 + i * GAP; };
    const H = cy(q.nodes.length - 1) + 110;
    const seg = function (i) { const x0 = cx(i), y0 = cy(i), x1 = cx(i + 1), y1 = cy(i + 1); return "M" + x0 + " " + y0 + " C" + x0 + " " + (y0 + GAP / 2) + " " + x1 + " " + (y1 - GAP / 2) + " " + x1 + " " + y1; };
    return page(q.title, h(React.Fragment, null,
      // 开场那张：题材签、剧情名、开场、走到第几关
      h("section", { "data-wk": "questbanner", style: { marginTop: 14, padding: "16px 16px 14px", borderRadius: 16, background: "linear-gradient(150deg," + A(accent, "2e") + "," + A(accent, "0c") + ")", border: "1px solid " + A(accent, "40"), position: "relative", overflow: "hidden" } },
        h("div", { className: "flex items-center", style: { gap: 6 } },
          q.genre ? h("span", { style: { padding: "2px 9px", borderRadius: 999, background: accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))" } }, q.genre) : null,
          h("span", { style: small }, q.src === "lesson" ? "按这节课的大纲" : "到点的复习和错题")),
        h("div", { style: { marginTop: 8, fontFamily: F_DISPLAY, fontSize: "calc(20px * var(--app-fs, 1))", color: STUDY_SKIN.ink, letterSpacing: ".02em" } }, (typeof transShow === "function" ? transShow(q.title) : q.title)),
        h("div", { style: Object.assign({ marginTop: 6 }, body, { fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub }) }, (typeof transShow === "function" ? transShow(q.premise) : q.premise)),
        q.stakes ? h("div", { style: Object.assign({ marginTop: 6 }, small, { color: STUDY_SKIN.red }) }, "输了：" + q.stakes) : null,
        q.you || (q.cast || []).length ? h("div", { className: "flex flex-wrap", style: { gap: 5, marginTop: 8 } },
          (q.you ? [{ name: teacher ? teacher.name : "TA", who: q.you }] : []).concat(q.cast || []).map(function (c, ci) {
            return h("span", { key: ci, style: { padding: "2px 8px", borderRadius: 999, background: STUDY_SKIN.paper, border: "1px solid " + A(accent, "33"), fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, c.name + " · " + c.who);
          })) : null,
        peerOf(q) ? h("div", { "data-wk": "questscore", className: "flex items-center", style: { gap: 8, marginTop: 10, fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } },
          h("span", null, "你 " + ((q.score || {}).me || 0)), h("span", { style: small }, ":"), h("span", null, ((q.score || {}).peer || 0) + " " + peerOf(q).name)) : null,
        h("div", { className: "flex items-center", style: { gap: 8, marginTop: 12 } },
          h("div", { className: "flex-1", style: { height: 8, borderRadius: 99, background: A(accent, "22"), overflow: "hidden" } },
            h("div", { style: { width: Math.round(nDone / q.nodes.length * 100) + "%", height: "100%", borderRadius: 99, background: accent, transition: "width .4s" } })),
          h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(12px * var(--app-fs, 1))", color: accent } }, nDone + " / " + q.nodes.length))),
      dailyRow,
      // 地图：一条弯着往下走的路，走过的那段实线、没走的虚线；一关一个按得下去的圆钮
      h("div", { "data-wk": "questmap", style: { position: "relative", width: W, height: H, margin: "44px auto 6px" } },
        h("svg", { width: W, height: H, style: { position: "absolute", left: 0, top: 0, overflow: "visible" }, "aria-hidden": "true" },
          q.nodes.slice(0, -1).map(function (m, i) { const walked = m.state === "done";
            return h("path", { key: i, d: seg(i), fill: "none", stroke: walked ? A(accent, "aa") : A(accent, "40"), strokeWidth: 7, strokeLinecap: "round", strokeDasharray: walked ? "none" : "0.1 14" }); })),
        q.nodes.map(function (m, i) {
          const st = m.state, here = st === "open", size = m.boss ? 78 : 64;
          const face = st === "done" ? (m.gold ? GOLD : accent) : here ? accent : STUDY_SKIN.paper2;
          // 钉在圆钮的圆心上（她 2026-12-26 截图：关名带了翻译、折成好几行，整列往上顶，关底那颗压住上一关的名字）：名字只往下挂，不再把钮往上推
          return h("div", { key: m.id, style: { position: "absolute", left: cx(i), top: cy(i) - size / 2, transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center" } },
            here && !busy ? h("div", { style: { position: "absolute", left: "50%", top: -40, transform: "translateX(-50%)", whiteSpace: "nowrap", padding: "4px 10px", borderRadius: 9, background: STUDY_SKIN.paper, border: "2px solid " + accent, color: accent, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", fontWeight: 600, animation: "qBob 1.6s ease-in-out infinite" } }, m.intro ? "接着打" : "从这里开始") : null,
            h("button", { "data-wk": "questnode", "data-state": st, disabled: st === "locked" || !!busy, onClick: function () { enter(i); }, className: "active:translate-y-1",
              style: { width: size, height: size, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", position: "relative",
                fontFamily: F_DISPLAY, fontSize: m.boss ? "calc(15px * var(--app-fs, 1))" : "calc(20px * var(--app-fs, 1))", fontWeight: 600,
                background: st === "locked" ? STUDY_SKIN.paper2 : "radial-gradient(circle at 35% 30%," + A(face, "cc") + "," + face + ")",
                color: st === "locked" ? STUDY_SKIN.fog : STUDY_SKIN.paper,
                border: "3px solid " + (st === "locked" ? STUDY_SKIN.line : STUDY_SKIN.paper),
                boxShadow: (st === "locked" ? "0 5px 0 " + STUDY_SKIN.line : "0 6px 0 " + A(face === GOLD ? GOLD : accent, "88")) + (here ? ", 0 0 0 0 " + A(accent, "55") : ""),
                animation: here ? "qPulse 1.8s ease-out infinite" : "none" } },
              st === "done" ? (m.gold ? "♛" : "✓") : st === "locked" ? (m.boss ? "关底" : "🔒") : m.boss ? "关底" : String(i + 1)),
            h("div", { style: { marginTop: 9, maxWidth: 150, textAlign: "center", padding: "1px 8px", borderRadius: 8, background: A(STUDY_SKIN.paper, "d9"), position: "relative", zIndex: 1, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.35, color: st === "locked" ? STUDY_SKIN.fog : STUDY_SKIN.ink, fontWeight: here ? 600 : 400 } }, (typeof transShow === "function" ? transShow(m.title) : m.title)));
        })),
      doneAll ? h("section", { "data-wk": "questend", style: Object.assign({ marginTop: 14 }, paper) },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: accent } }, "通关"),
        q.ending ? h("div", { style: Object.assign({ marginTop: 6 }, body) }, (typeof transShow === "function" ? transShow(q.ending) : q.ending))
          : h("button", { disabled: !!busy, onClick: writeEnding, className: "active:opacity-70", style: Object.assign({ marginTop: 8 }, btn(false)) }, busy || "看结局")) : null),
      busy ? h("div", { style: Object.assign({ textAlign: "center" }, small) }, busy)
        : h(React.Fragment, null,
          (function () { const book = q.heartsOn && q.hearts < QUEST_HEARTS && !doneAll ? mistakeBookItems(cur).filter(function (y) { return y.type !== "flashcard"; }) : [];
            return book.length ? h("button", { "data-wk": "questheal", onClick: function () { setLast(null); setDraft(""); setHeal(book[Math.floor(Math.random() * book.length)].key); }, className: "active:opacity-70", style: Object.assign({ marginBottom: 8 }, btn(false)) }, "练一道错题，回一颗心") : null; })(),
          h("button", { onClick: function () { setOpenId(null); }, className: "active:opacity-70", style: btn(false) }, "回存档列表")));
  }

  // ── 周报页 ───────────────────────────────────────────────
  function WeeklyPage(props) {
    const cur0 = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur0.mode).accent;
    const [, bump] = useState(0);
    const [busy, setBusy] = useState(false);
    const r = weeklyReport(findCurriculum(cur0.id) || cur0, props.sessions);
    const teacherId = cur0.teacher_id || (cur0.character_ids || [])[0];
    const teacher = (props.characters || []).find(function (c) { return c.id === teacherId; }) || null;
    const fmt = function (ts) { const d = new Date(ts); return (d.getMonth() + 1) + "月" + d.getDate() + "日"; };
    const paper = { marginTop: 10, padding: "14px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px" };
    const eyebrow = function (t) { return h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, marginBottom: 7 } }, t); };
    const chips = function (list, tone) {
      return list.length ? h("div", { className: "flex flex-wrap", style: { gap: 6 } }, list.map(function (x) {
        return h("span", { key: x, style: { padding: "3px 9px", borderRadius: 7, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", background: tone, color: STUDY_SKIN.paper } }, x);
      })) : null;
    };
    async function ask() {
      if (busy) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try {
        const wb = props.worldbookFor && teacherId ? props.worldbookFor(teacherId, cur0.subject) : props.worldbook;
        const text = await genWeeklyNote(props.bgActive || props.active, cur0, r, teacher, wb);
        saveWeeklyNote(cur0.id, r.weekKey, text);
        bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
      } catch (e) { props.toast && props.toast(String(e && e.message || "没写成，再试一次").split("\n")[0]); }
      finally { setBusy(false); }
    }
    const causeKeys = Object.keys(r.causes);
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "这周", en: fmt(r.from) + " – " + fmt(r.to - 1), mode: cur0.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("section", { "data-wk": "studycard", style: Object.assign({}, paper, { marginTop: 12 }) },
          h("div", { className: "flex", style: { gap: 10 } },
            [[r.days, "天学过"], [r.minutes >= 60 ? Math.round(r.minutes / 6) / 10 : r.minutes, r.minutes >= 60 ? "小时" : "分钟"], [r.reviewed, "次复习"], [r.tests.length, "场单元测"]].map(function (x) {
              return h("div", { key: x[1], className: "flex-1", style: { textAlign: "center" } },
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(26px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.1 } }, x[0]),
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, x[1]));
            }))),
        h("section", { "data-wk": "studycard", style: paper }, eyebrow("新会了"),
          chips(r.learned, accent) || h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "这周还没有新升到「基本会」的点")),
        h("section", { "data-wk": "studycard", style: paper }, eyebrow("掉回去了"),
          chips(r.slipped, STUDY_SKIN.red) || h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "没有——会了的都还稳着")),
        r.tests.length ? h("section", { "data-wk": "studycard", style: paper }, eyebrow("单元测"), r.tests.map(function (x, k) {
          return h("div", { key: k, className: "flex", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, padding: "3px 0" } },
            h("span", { className: "flex-1" }, (typeof transShow === "function" ? transShow(x.title) : x.title)), h("span", { style: { color: x.score === x.total ? accent : STUDY_SKIN.sub } }, x.score + "/" + x.total));
        })) : null,
        causeKeys.length ? h("section", { "data-wk": "studycard", style: paper }, eyebrow("这周的错多半是"),
          h("div", { className: "flex flex-wrap", style: { gap: "4px 14px" } }, causeKeys.sort(function (a, b) { return r.causes[b] - r.causes[a]; }).map(function (k) {
            return h("span", { key: k, className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub } },
              h("span", { style: { width: 8, height: 8, borderRadius: 999, background: MISTAKE_CAUSE[k].tone } }), MISTAKE_CAUSE[k].zh + " " + r.causes[k]);
          }))) : null,
        h("section", { "data-wk": "studycard", style: paper }, eyebrow("下周"),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, r.nextWeek ? "大约要复习 " + r.nextWeek + " 道（含现在已经到点的）" : "下周没有排到期的复习")),
        // 老师的评语：她点了才写，写完存着，这周再进来还是这一句
        h("section", { "data-wk": "studycard", style: Object.assign({}, paper, { borderLeft: "3px solid " + accent }) }, eyebrow(teacher ? teacher.name + " 的评语" : "老师的评语"),
          r.note ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.8, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(r.note.text) : r.note.text)) : null,
          h("button", { onClick: ask, disabled: busy, className: "active:opacity-70", style: { marginTop: r.note ? 10 : 0, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent } },
            busy ? "在写…" : r.note ? "重写一句 ›" : "请" + (teacher ? teacher.name : "老师") + "写一句 ›"))));
  }

  // ── 知识地图页 ───────────────────────────────────────────────
  // 一个单元一张纸，要点排成一格格，按四档掌握度上色（跟概况那条彩带同一套颜色）；
  // 点一格，就地展开这个点留下的东西：答过的题、错因、复习卡排到哪天。
  const LEVEL_NAME = ["新学", "待复习", "基本会", "稳"];
  function levelTone(accent, lv) {
    return lv === 3 ? accent : lv === 2 ? accent + "8c" : lv === 1 ? DASH_TONES.review : lv === 0 ? DASH_TONES.fresh : "transparent";
  }
  // 学习计划页：没排过是一张表（要学多少／死线／哪几天不排），排过是一列日子，今天那格能打卡、能跟老师说怎么改
  function StudyPlanPage(props) {
    const cur0 = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur0.mode).accent;
    const plan = cur0.plan || null;
    const ex = examCountdown(cur0);
    const teacherId = cur0.teacher_id || (cur0.character_ids || [])[0];
    const teacher = (props.characters || []).find(function (c) { return c.id === teacherId; }) || null;
    const tn = teacher ? (teacher.remark || teacher.name) : "老师";
    const [, bump] = useState(0);
    const [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState(!plan);
    const [amount, setAmount] = useState(plan ? plan.amount : "");
    const [deadline, setDeadline] = useState(plan ? plan.deadline : (ex && ex.days >= 0 ? ex.date : ""));
    const [off, setOff] = useState(plan ? plan.offDays || [] : []);
    const [note, setNote] = useState("");
    const todayK = planDayKey(Date.now());
    const paper = { marginTop: 10, padding: "14px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px" };
    const inp = { width: "100%", borderRadius: 8, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper2, padding: "8px 10px", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, outline: "none" };
    const eyebrow = function (t) { return h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, marginBottom: 7 } }, t); };
    const btn = function (label, onClick, primary, dis) {
      return h("button", { onClick: onClick, disabled: !!dis, className: "active:opacity-70 disabled:opacity-40",
        style: { padding: "8px 14px", borderRadius: "4px 10px 4px 4px", background: primary ? accent : "transparent", color: primary ? STUDY_SKIN.paper : STUDY_SKIN.sub, border: primary ? "none" : "1px solid " + STUDY_SKIN.line, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, label);
    };
    async function run(withNote) {
      if (busy) return;
      if (!String(amount).trim()) { props.toast && props.toast("先写要学完多少"); return; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) { props.toast && props.toast("先选个死线"); return; }
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try {
        const wb = props.worldbookFor && teacherId ? props.worldbookFor(teacherId, cur0.subject) : props.worldbook;
        const next = await genStudyPlan(props.active || props.bgActive, cur0, teacher, wb, { amount: amount, deadline: deadline, offDays: off, note: withNote ? note : "", prev: plan });
        savePlan(cur0.id, next); setNote(""); setEditing(false);
        bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
        props.toast && props.toast("排好了，也写进了你的日历");
      } catch (e) { props.toast && props.toast(String(e && e.message || "没排成，再试一次").split("\n")[0]); }
      finally { setBusy(false); }
    }
    function mark(date, v) {
      const fresh = findCurriculum(cur0.id); if (!fresh || !fresh.plan) return;
      savePlan(cur0.id, Object.assign({}, fresh.plan, { days: fresh.plan.days.map(function (x) { return x.date === date ? Object.assign({}, x, { done: x.done === v ? null : v }) : x; }) }));
      bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh();
    }
    const doneN = plan ? plan.days.filter(function (x) { return x.done === 1; }).length : 0;
    const lagN = plan ? plan.days.filter(function (x) { return x.date < todayK && x.done !== 1 && !/休息/.test(x.task); }).length : 0;
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "学习计划", en: cur0.subject || cur0.title || "", mode: cur0.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        editing || !plan ? h("section", { "data-wk": "studyplanform", style: Object.assign({}, paper, { marginTop: 12 }) },
          eyebrow("要学完多少"),
          h("textarea", { "data-wk": "textarea", value: amount, onChange: function (e) { setAmount(e.target.value); }, rows: 3, maxLength: 400, placeholder: "比如：课本 12 章 + 两套真题；写得越具体，排出来越能照着学", style: Object.assign({ resize: "none", lineHeight: 1.6 }, inp) }),
          h("div", { style: { marginTop: 12 } }, eyebrow("死线")),
          h("input", { "data-wk": "studyinput", type: "date", value: deadline, onChange: function (e) { setDeadline(e.target.value); }, style: Object.assign({ height: 38 }, inp) }),
          h("div", { style: { marginTop: 12 } }, eyebrow("哪几天不排")),
          h("div", { className: "flex flex-wrap", style: { gap: 6 } }, [1, 2, 3, 4, 5, 6, 0].map(function (w) {
            const on = off.indexOf(w) >= 0;
            return h("button", { key: w, "data-wk": "studyplanoff", "data-on": on ? "1" : "0", onClick: function () { setOff(on ? off.filter(function (x) { return x !== w; }) : off.concat([w])); }, className: "active:opacity-70",
              style: { width: 40, height: 34, borderRadius: 8, border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : "transparent", color: on ? STUDY_SKIN.paper : STUDY_SKIN.sub, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))" } }, "周" + PLAN_WEEK[w]);
          })),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 10, lineHeight: 1.6 } },
            tn + " 照这门课的难度排出每天学哪儿，排好会写进你日历里（每天一条）。每排一次算一次调用。"),
          h("div", { className: "flex", style: { gap: 8, marginTop: 12 } },
            btn(busy ? "在排…" : (plan ? "照这个重排" : "让 " + tn + " 排"), function () { run(false); }, true, busy),
            plan ? btn("算了", function () { setEditing(false); }, false, busy) : null))
        : h(React.Fragment, null,
          h("section", { "data-wk": "studyplanhead", style: Object.assign({}, paper, { marginTop: 12 }) },
            h("div", { className: "flex items-baseline", style: { gap: 6 } },
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "到 " + plan.deadline + " · 完成"),
              h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, doneN),
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "/ " + plan.days.length + " 天"),
              h("span", { className: "flex-1" }),
              lagN ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "落下 " + lagN + " 天") : null),
            plan.say ? h("div", { style: { marginTop: 10, padding: "9px 12px", borderRadius: 10, background: STUDY_SKIN.paper2, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.65, color: STUDY_SKIN.ink } }, tn + "：" + plan.say) : null,
            h("div", { className: "flex items-center", style: { gap: 8, marginTop: 10 } },
              h(Toggle, { on: plan.remind !== false, onChange: function () { savePlan(cur0.id, Object.assign({}, findCurriculum(cur0.id).plan, { remind: plan.remind === false })); bump(function (n) { return n + 1; }); }, color: accent, offColor: STUDY_SKIN.line, size: "s", label: "到点问我" }),
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.5 } }, "当天没打卡，傍晚以后 " + tn + " 来聊天里问一句（一天一次）"))),
          h("section", { "data-wk": "studyplanask", style: paper },
            eyebrow("跟 " + tn + " 说怎么改"),
            h("textarea", { "data-wk": "textarea", value: note, onChange: function (e) { setNote(e.target.value); }, rows: 2, maxLength: 300, placeholder: "比如：周末别排太满／前面多排点／我落下了，帮我摊一摊", style: Object.assign({ resize: "none", lineHeight: 1.6 }, inp) }),
            h("div", { className: "flex flex-wrap", style: { gap: 8, marginTop: 8 } },
              btn(busy ? "在排…" : "照这句重排", function () { run(true); }, true, busy || !note.trim()),
              btn("改死线／学习量", function () { setEditing(true); }, false, busy),
              btn("不要了", function () { savePlan(cur0.id, null); setEditing(true); bump(function (n) { return n + 1; }); props.onRefresh && props.onRefresh(); }, false, busy))),
          h("section", { "data-wk": "studyplandays", style: paper },
            plan.days.map(function (x) {
              const isToday = x.date === todayK, past = x.date < todayK;
              const d = new Date(x.date.replace(/-/g, "/"));
              return h("div", { key: x.date, "data-wk": "studyplanday", "data-on": isToday ? "1" : "0",
                style: { padding: "9px 0", borderTop: "1px dashed " + STUDY_SKIN.line, opacity: past && x.done === 1 ? 0.55 : 1 } },
                h("div", { className: "flex items-baseline", style: { gap: 8 } },
                  h("span", { style: { width: 64, flexShrink: 0, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: isToday ? accent : STUDY_SKIN.fog, fontWeight: isToday ? 700 : 400 } },
                    isToday ? "今天" : (d.getMonth() + 1) + "/" + d.getDate() + " 周" + PLAN_WEEK[d.getDay()]),
                  h("span", { className: "flex-1", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.55 } }, x.task),
                  x.done != null ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: x.done === 1 ? accent : x.done === 0.5 ? STUDY_SKIN.sub : STUDY_SKIN.red } }, x.done === 1 ? "✓ 学完" : x.done === 0.5 ? "一半" : "没学") : null),
                (isToday || past) ? h("div", { className: "flex", style: { gap: 6, marginTop: 6, paddingLeft: 72 } }, [[1, "学完了"], [0.5, "学了一半"], [0, "没学"]].map(function (o) {
                  const on = x.done === o[0];
                  return h("button", { key: o[1], "data-wk": "studyplanmark", onClick: function () { mark(x.date, o[0]); }, className: "active:opacity-70",
                    style: { padding: "3px 10px", borderRadius: 999, border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : "transparent", color: on ? STUDY_SKIN.paper : STUDY_SKIN.sub, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))" } }, o[1]);
                })) : null);
            }),
            lagN ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginTop: 10, lineHeight: 1.6 } }, characterText(teacher, "落下的不会自己挪：在上面跟 " + tn + " 说一句「帮我摊一摊」，他照你打的卡把剩下的重新排。")) : null))));
  }
  function KnowledgeMap(props) {
    const cur = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur.mode).accent;
    const units = knowledgeMap(cur, props.sessions);
    const [open, setOpen] = useState(null);
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7 };
    const resultWord = function (r) { return r === "correct" ? "对" : r === "partial" ? "半对" : "错"; };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "知识地图", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        // 图例
        h("div", { className: "flex flex-wrap", style: { gap: "4px 12px", margin: "12px 2px 4px" } },
          [3, 2, 1, 0, null].map(function (lv) {
            return h("span", { key: String(lv), className: "flex items-center", style: { gap: 5, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.sub } },
              h("span", { style: { width: 9, height: 9, borderRadius: 2, background: levelTone(accent, lv), border: lv == null ? "1px dashed " + STUDY_SKIN.fog : "none" } }),
              lv == null ? "还没测过" : LEVEL_NAME[lv]);
          })),
        units.length === 0 ? h("div", { style: { marginTop: 40, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.9 } }, "还没上过课。\n开一张课页，老师排出的小节和要点会长在这里。")
        : units.map(function (u) {
          const tested = u.points.filter(function (p) { return p.level != null; }).length;
          return h("section", { "data-wk": "block", key: u.key, style: { marginTop: 12, padding: "13px 14px 12px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px" } },
            h("div", { className: "flex items-baseline", style: { gap: 8 } },
              h("span", { className: "flex-1 min-w-0", style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(u.title) : u.title)),
              h("span", { className: "shrink-0", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "测过 " + tested + "/" + u.points.length)),
            h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 9 } },
              u.points.map(function (pt) {
                const on = open === pt.id, bg = levelTone(accent, pt.level), dark = pt.level === 3 || pt.level === 2;
                return h("button", { key: pt.id, onClick: function () { setOpen(on ? null : pt.id); }, className: "active:opacity-70",
                  style: { minHeight: 34, padding: "5px 10px", borderRadius: 8, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))",
                    background: bg, color: dark ? STUDY_SKIN.paper : STUDY_SKIN.ink,
                    border: pt.level == null ? "1px dashed " + STUDY_SKIN.fog : "1px solid transparent",
                    boxShadow: on ? "0 0 0 2px " + STUDY_SKIN.ink : "none" } }, pt.label);
              })),
            // 点开的那一格
            u.points.filter(function (pt) { return pt.id === open; }).map(function (pt) {
              const it = pt.item;
              return h("div", { key: "d" + pt.id, style: { marginTop: 10, paddingTop: 10, borderTop: "1px dashed " + STUDY_SKIN.line } },
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, fontWeight: 600 } }, pt.label + " · " + (pt.level == null ? "还没测过" : LEVEL_NAME[pt.level])),
                pt.note ? h("div", { style: small }, transShow(pt.note)) : null,
                it ? h("div", { style: small }, (it.wrongCount ? "错过 " + it.wrongCount + " 次 · " : "") + (it.hintedCount ? "靠提示 " + it.hintedCount + " 次 · " : "") + (function () { const r = reviewStageText(it); return "复习曲线走到 " + r.filled + "/" + r.total + " · " + r.when; })()) : null,
                pt.mistakes.filter(function (m) { return !m.resolved; }).slice(-3).map(function (m, k) {
                  return h("div", { key: "m" + k, style: Object.assign({}, small, { color: STUDY_SKIN.red }) }, "错因：" + (m.note || "需要再练"));
                }),
                pt.evidence.length ? h("div", { style: Object.assign({}, small, { marginTop: 4 }) }, "答过：" + pt.evidence.slice(0, 8).map(function (e) {
                  return resultWord(e.result) + (e.support && e.support !== "none" ? "（有提示）" : "");
                }).join(" · ")) : h("div", { style: small }, "还没在课上答过这个点"),
                (it && it.inBook) ? h("button", { onClick: props.onBook, className: "active:opacity-70", style: { marginTop: 6, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.red } }, "在错题本里 ›") : null);
            }));
        })));
  }

  // ── 技能树（她 2026-12-17）：老师照这门课排一条路线，点亮一个点才解锁下一个；也可以跳着挑 ──
  //   cur.skillTree = { made, nodes:[{ id, label, note, after:[id] }], lit:{ id:ts } }
  //   点亮：她自己点「我已经会了」，或者从这个点开的课页里要点掌握度平均到「基本会」
  function treeNodeLit(cur, sessions, id) {
    const t = cur && cur.skillTree; if (!t) return false;
    if ((t.lit || {})[id]) return true;
    return (sessions || []).some(function (s) {
      if (!s || s.curriculum_id !== cur.id || s.tree_node !== id) return false;
      const m = (s.progress && s.progress.mastery) || {}, v = Object.keys(m).map(function (k) { return Number(m[k]); }).filter(Number.isFinite);
      return v.length > 0 && v.reduce(function (a, b) { return a + b; }, 0) / v.length >= 2;
    });
  }
  function treeState(cur, sessions) {
    const nodes = (cur && cur.skillTree && cur.skillTree.nodes) || [];
    const lit = {}; nodes.forEach(function (n) { lit[n.id] = treeNodeLit(cur, sessions, n.id); });
    return nodes.map(function (n) {
      const open = (n.after || []).every(function (a) { return lit[a] || !nodes.some(function (x) { return x.id === a; }); });
      return Object.assign({}, n, { lit: lit[n.id], open: open });
    });
  }
  function parseSkillTree(raw) {
    const d = extractJSON(raw) || {};
    const list = Array.isArray(d.nodes) ? d.nodes : [];
    const ids = new Set();
    const nodes = list.map(function (n, i) {
      const label = String(n && n.label || "").trim().slice(0, 40); if (!label) return null;
      let id = String(n.id || "n" + (i + 1)).trim().slice(0, 24); if (ids.has(id)) id = id + "_" + i; ids.add(id);
      return { id: id, label: label, note: String(n.note || "").trim().slice(0, 120), after: Array.isArray(n.after) ? n.after.map(String) : [], known: n.known === true };
    }).filter(Boolean);
    nodes.forEach(function (n) { n.after = n.after.filter(function (a) { return ids.has(a) && a !== n.id; }); });
    return nodes.slice(0, 40);
  }
  async function genSkillTree(active, cur, sessions, teacher) {
    const taught = knowledgeMap(cur, sessions).map(function (u) { return "· " + u.title + "：" + u.points.map(function (p) { return p.label; }).join("、"); }).join("\n");
    const sys = CB() + "你是「" + (teacher && teacher.name || "老师") + "」，在教她『" + cur.subject + "』" + (cur.level ? "（目标：" + cur.level + "）" : "") + "。给这门课排一条从现在到目标的学习路线，画成一棵技能树。" +
      (typeof charLangLine === "function" ? charLangLine(teacher) : "") +
      (taught ? "\n\n【已经上过的】\n" + taught : "") +
      (cur.placement ? "\n\n【开课摸底】" + placementText(cur.placement) + "摸底里已经会的那些点，known 写 true。" : "") +
      (materialText(cur, cur.subject) ? "\n\n" + materialText(cur, cur.subject) : "") +
      "\n\n排 12 到 30 个点，每个点是一节课能学完的一块；after 写学它之前要先会的点的 id，开头的点 after 留空。已经上过的也排进去，放在前面。" +
      "\n只输出 JSON：{\"nodes\":[{\"id\":\"n1\",\"label\":\"点的名字\",\"note\":\"一句说学什么\",\"after\":[\"前置点 id\"],\"known\":false}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "开始。" }], {});
    const nodes = parseSkillTree(raw);
    if (nodes.length < 4) throw new Error("没排出能用的路线，再试一次");
    const fresh = findCurriculum(cur.id) || cur;
    const lit = {}; nodes.forEach(function (n) { if (n.known) lit[n.id] = Date.now(); delete n.known; });
    saveCurriculum(Object.assign({}, fresh, { skillTree: { made: Date.now(), nodes: nodes, lit: lit }, updated_at: Date.now() }));
    return nodes.length;
  }
  function SkillTree(props) {
    const cur = findCurriculum(props.curriculum.id) || props.curriculum, accent = studyModeSkin(cur.mode).accent;
    const [, bump] = useState(0), [busy, setBusy] = useState(false), [pick, setPick] = useState("");
    const teacher = (props.characters || []).find(function (c) { return c && c.id === (cur.teacher_id || (cur.character_ids || [])[0]); }) || null;
    const nodes = treeState(cur, props.sessions);
    const litN = nodes.filter(function (n) { return n.lit; }).length;
    async function make() {
      if (busy) return; if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try { await loadMaterials(cur); const n = await genSkillTree(props.bgActive || props.active, cur, props.sessions, teacher); props.toast && props.toast("排好了，" + n + " 个点"); bump(function (k) { return k + 1; }); props.onRefresh && props.onRefresh(); }
      catch (e) { props.toast && props.toast(String((e && e.message) || "没排成").split("\n")[0]); }
      finally { setBusy(false); }
    }
    function setLit(id, on) {
      const f = findCurriculum(cur.id) || cur, lit = Object.assign({}, (f.skillTree && f.skillTree.lit) || {});
      if (on) lit[id] = Date.now(); else delete lit[id];
      saveCurriculum(Object.assign({}, f, { skillTree: Object.assign({}, f.skillTree, { lit: lit }), updated_at: Date.now() }));
      bump(function (k) { return k + 1; }); props.onRefresh && props.onRefresh();
    }
    // 一层一层排：前置都在上面几层的，放到它们下一层
    const depth = {}; const dOf = function (n, seen) { if (depth[n.id] != null) return depth[n.id]; if (seen[n.id]) return 0; seen[n.id] = 1;
      const ps = (n.after || []).map(function (a) { return nodes.find(function (x) { return x.id === a; }); }).filter(Boolean);
      return (depth[n.id] = ps.length ? 1 + Math.max.apply(null, ps.map(function (p) { return dOf(p, seen); })) : 0); };
    nodes.forEach(function (n) { dOf(n, {}); });
    const layers = []; nodes.forEach(function (n) { (layers[depth[n.id]] = layers[depth[n.id]] || []).push(n); });
    const small = { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 };
    const sel = nodes.find(function (n) { return n.id === pick; });
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "技能树", en: cur.subject, mode: cur.mode, onBack: props.onBack,
        right: nodes.length ? h("button", { onClick: function () { requestAppConfirm("重排路线？", "老师照现在学到的重新排一棵；你手动点亮的会清掉，从课上学会的照样亮。", make, "重排"); }, disabled: busy, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, minWidth: 36 } }, busy ? "排…" : "重排") : null }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: Object.assign({}, small, { margin: "12px 2px" }) }, nodes.length ? "亮了 " + litN + "/" + nodes.length + "。亮着的是学会了的，实线框的是现在能学的，虚线的还要先学上面的；想跳着学也可以点开硬学。" : "还没有路线。让" + (teacher ? teacher.name : "老师") + "照这门课的目标排一棵。"),
        !nodes.length ? h("button", { "data-wk": "studytreemake", onClick: make, disabled: busy, className: "w-full active:opacity-70", style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: busy ? STUDY_SKIN.fog : accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px" } }, busy ? "在排…" : "排一棵技能树") : null,
        layers.map(function (row, i) {
          return h("div", { key: i, className: "flex flex-wrap justify-center", style: { gap: 8, marginTop: i ? 6 : 4, paddingTop: i ? 10 : 0, borderTop: i ? "1px dashed " + STUDY_SKIN.line : "none" } },
            row.map(function (n) {
              return h("button", { key: n.id, "data-wk": "studytreenode", "data-lit": n.lit ? "1" : "0", "data-open": n.open ? "1" : "0", onClick: function () { setPick(pick === n.id ? "" : n.id); }, className: "active:opacity-70",
                style: { minHeight: 38, padding: "6px 12px", borderRadius: 10, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))",
                  background: n.lit ? accent : STUDY_SKIN.paper, color: n.lit ? STUDY_SKIN.paper : n.open ? STUDY_SKIN.ink : STUDY_SKIN.fog,
                  border: n.lit ? "1px solid " + accent : n.open ? "1.5px solid " + accent : "1px dashed " + STUDY_SKIN.fog, boxShadow: pick === n.id ? "0 0 0 2px " + STUDY_SKIN.ink : "none" } }, typeof transShow === "function" ? transShow(n.label) : n.label);
            }));
        }),
        sel ? h("div", { "data-wk": "studycard", style: { marginTop: 14, padding: "13px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px" } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, typeof transShow === "function" ? transShow(sel.label) : sel.label),
          sel.note ? h("div", { style: small }, typeof transShow === "function" ? transShow(sel.note) : sel.note) : null,
          !sel.open && !sel.lit ? h("div", { style: Object.assign({}, small, { color: "#9a7745" }) }, "还要先学：" + sel.after.map(function (a) { const x = nodes.find(function (y) { return y.id === a; }); return x ? x.label : a; }).join("、")) : null,
          h("div", { className: "flex", style: { gap: 8, marginTop: 10 } },
            h("button", { onClick: function () { props.onLearn(sel); }, className: "flex-1 active:opacity-70", style: { minHeight: 40, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", background: accent, color: STUDY_SKIN.paper, borderRadius: "4px 10px 4px 4px" } }, sel.lit ? "再上一节" : "学这个"),
            h("button", { onClick: function () { setLit(sel.id, !((cur.skillTree.lit || {})[sel.id])); }, className: "flex-1 active:opacity-70", style: { minHeight: 40, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", border: "1px solid " + STUDY_SKIN.line, color: STUDY_SKIN.ink, borderRadius: "4px 10px 4px 4px" } }, (cur.skillTree.lit || {})[sel.id] ? "取消点亮" : "我已经会了"))) : null));
  }

  // ── 单元测页 ───────────────────────────────────────────────
  // 三步：挑单元 → 一道道闭卷做 → 成绩单（跟上次比）。做的时候不叫老师、没有提示。
  function UnitTest(props) {
    const cur0 = findCurriculum(props.curriculum.id) || props.curriculum;
    const accent = studyModeSkin(cur0.mode).accent;
    const units = knowledgeMap(cur0, props.sessions);
    const [unit, setUnit] = useState(null);
    const [quizzes, setQuizzes] = useState(null);
    const [idx, setIdx] = useState(0);
    const [draft, setDraft] = useState("");
    const [answers, setAnswers] = useState([]);
    const [busy, setBusy] = useState(false);
    const [report, setReport] = useState(null);
    const [mockOpen, setMockOpen] = useState(null);   // 模拟卷：null＝没展开；字符串＝贴的样卷
    // 考场（她 2026-12-17）：可以限时；到点没做的算没做，直接交卷
    const [limit, setLimit] = useState(function () { return Number(loadJSON("x_studyExamLimit", 0)) || 0; });
    const [deadline, setDeadline] = useState(0), [, tickNow] = useState(0);
    const ansRef = useRef([]); ansRef.current = answers;
    useEffect(function () {
      if (!deadline || report) return;
      const iv = setInterval(function () {
        tickNow(Date.now());
        if (Date.now() >= deadline) { clearInterval(iv); timeUp(); }
      }, 1000);
      return function () { clearInterval(iv); };
    }, [deadline, report]);
    function timeUp() {
      const done = ansRef.current; if (!quizzes) return;
      const rest = quizzes.slice(done.length).map(function (q) { return { quiz: q, answer: "（没来得及做）", result: "incorrect" }; });
      const all = done.concat(rest);
      const rec = unit.key === "__placement" ? recordPlacement(cur0.id, all) : Object.assign(recordUnitTest(cur0.id, unit, all) || {}, unit.key === "__mock" ? { mock: mockScore(all) } : {});
      setDeadline(0); setReport(rec); props.onRefresh && props.onRefresh();
      props.toast && props.toast("时间到，交卷了");
    }
    // 出题挂在后台生成上（一门课一套）：走开再回来，出好的题直接接着做
    const BG = window.BackgroundGeneration;
    const testKey = "study:unittest:" + cur0.id;
    const testTask = BG ? BG.useTask(testKey,
      r => { setUnit(r.u); setQuizzes(r.qs); setIdx(0); setAnswers([]); setDraft(""); setReport(null); setBusy(false); setDeadline(limit ? Date.now() + limit * 60000 : 0); },
      err => { props.toast && props.toast(String(err || "没出成，再试一次").split("\n")[0]); setUnit(null); setBusy(false); }) : null;
    useEffect(function () { if (testTask && testTask.busy) setBusy(true); }, [testTask && testTask.busy]);
    const teacherId = cur0.teacher_id || (cur0.character_ids || [])[0];
    const teacher = (props.characters || []).find(function (c) { return c.id === teacherId; }) || null;
    const btn = function (primary) { return { width: "100%", minHeight: 46, fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", borderRadius: "4px 12px 4px 4px",
      background: primary ? accent : STUDY_SKIN.paper, color: primary ? STUDY_SKIN.paper : STUDY_SKIN.ink, border: "1px solid " + (primary ? accent : STUDY_SKIN.line) }; };
    const paper = { padding: "15px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 14px 14px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow };
    async function start(u) {
      if (busy) return;
      if (!props.active && !props.bgActive) { props.toast && props.toast("请先到设置配置 API"); return; }
      setBusy(true); setUnit(u);
      const wb = props.worldbookFor && teacherId ? props.worldbookFor(teacherId, cur0.subject) : props.worldbook;
      const api = props.bgActive || props.active;
      // 出题交给后台生成跑（2026-10-01「离开这页就白跑」）：走开再回来，出好的这一套还在
      const gen = function () { return u.key === "__placement" ? genPlacement(api, cur0, teacher) : u.key === "__mock" ? genMockExam(api, cur0, props.sessions, teacher, u.sample) : genUnitTest(api, cur0, u, teacher, wb); };
      if (BG) { BG.start(testKey, { label: "正在出题…" }, async () => ({ u: u, qs: await gen() })).catch(() => {}); return; }
      try {
        const qs = await gen();
        setQuizzes(qs); setIdx(0); setAnswers([]); setDraft(""); setReport(null); setDeadline(limit ? Date.now() + limit * 60000 : 0);
      } catch (e) { props.toast && props.toast(String(e && e.message || "没出成，再试一次").split("\n")[0]); setUnit(null); }
      finally { setBusy(false); }
    }
    async function answer(value) {
      if (busy || !quizzes) return;
      const q = quizzes[idx];
      if (String(value == null ? "" : value).trim() === "") { props.toast && props.toast("先作答再交这一道"); return; }
      setBusy(true);
      const g = await gradeQuizAnswer(props.bgActive || props.active, q, value);
      const next = answers.concat([{ quiz: q, answer: value, result: g.result }]);
      setAnswers(next); setDraft(""); setBusy(false);
      if (idx + 1 < quizzes.length) { setIdx(idx + 1); return; }
      const rec = unit.key === "__placement" ? recordPlacement(cur0.id, next) : Object.assign(recordUnitTest(cur0.id, unit, next) || {}, unit.key === "__mock" ? { mock: mockScore(next) } : {});
      setDeadline(0); setReport(rec);
      props.onRefresh && props.onRefresh();
    }
    const leave = function () {
      if (quizzes && !report && answers.length) {
        requestAppConfirm("这套还没做完", "现在退出，这一套不记成绩，做过的也不算。", function () { props.onBack(); }, "退出");
      } else props.onBack();
    };
    const left = deadline ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000)) : 0;
    const head = h(StudyHead, { zh: report ? "成绩单" : "考场", en: unit ? unit.title : cur0.subject, mode: cur0.mode, onBack: leave,
      right: deadline && quizzes && !report ? h("span", { "data-wk": "studyexamclock", style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: left <= 60 ? STUDY_SKIN.red : accent, minWidth: 44, textAlign: "right" } }, Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")) : null });
    // 整门课一张卷：所有要点混着出（多的挑最近、最弱的那些）
    const allUnit = units.length > 1 ? { key: "__all", title: "整门课", points: [].concat.apply([], units.map(function (u) { return u.points; }))
      .sort(function (a, b) { return (a.level == null ? -1 : a.level) - (b.level == null ? -1 : b.level); }).slice(0, 24) } : null;

    // 成绩单
    if (report) {
      const prev = lastUnitTest(findCurriculum(cur0.id) || cur0, report.unitKey, report.id);
      const now = testByPoint(report), before = prev ? testByPoint(prev) : {};
      const label = {};
      ((unit && unit.points) || []).forEach(function (p) { label[p.id] = p.label; });
      const optLabel = function (it, v) { const o = (it.options || []).find(function (x) { return x.id === v; }); return o ? v + ". " + o.label : v === "true" ? "对" : v === "false" ? "错" : v; };
      return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } }, head,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
          h("section", { style: Object.assign({ marginTop: 12 }, paper) },
            h("div", { className: "flex items-baseline", style: { gap: 6 } },
              h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(36px * var(--app-fs, 1))", lineHeight: 1, color: STUDY_SKIN.ink } }, report.score),
              h("span", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "/ " + report.total),
              h("span", { className: "flex-1" }),
              prev ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: report.score / report.total >= prev.score / prev.total ? accent : STUDY_SKIN.red } },
                "上次 " + prev.score + "/" + prev.total) : h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "第一次测这个单元")),
            report.mock ? h("div", { "data-wk": "studymockscore", style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: accent, marginTop: 6 } }, "折算 " + report.mock.got + " / " + report.mock.full + " 分") : null,
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 6 } }, report.unitKey === "__placement" ? "摸底不进错题本。结果已经记进这门课，老师排课、排技能树都会照这个来。" : "错的已经进了错题本，复习曲线也跟着排好了。"),
            // 按要点：这次 vs 上次
            h("div", { style: { marginTop: 12 } }, Object.keys(now).map(function (pid) {
              const a = now[pid], b = before[pid];
              const up = b && a.right / a.total > b.right / b.total, down = b && a.right / a.total < b.right / b.total;
              return h("div", { key: pid, className: "flex items-center", style: { gap: 8, padding: "6px 0", borderTop: "1px dashed " + STUDY_SKIN.line } },
                h("span", { className: "flex-1 min-w-0 truncate", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, label[pid] || pid),
                h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: a.right === a.total ? accent : STUDY_SKIN.red } }, a.right + "/" + a.total),
                b ? h("span", { style: { width: 58, textAlign: "right", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: up ? accent : down ? STUDY_SKIN.red : STUDY_SKIN.fog } },
                  up ? "进步了" : down ? "掉回去了" : "跟上次一样") : null);
            }))),
          // 每一道
          report.items.map(function (it, k) {
            const ok = it.result === "correct";
            return h("div", { "data-wk": "block", key: k, style: { marginTop: 9, padding: "12px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + (ok ? accent : STUDY_SKIN.red), borderRadius: "4px 12px 12px 4px" } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.65, whiteSpace: "pre-wrap" } }, (k + 1) + ". " + it.prompt),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: ok ? accent : STUDY_SKIN.red, marginTop: 5 } }, (ok ? "对 · " : it.result === "partial" ? "半对 · " : "错 · ") + "你写的：" + (optLabel(it, it.given) || "（空）")),
              ok ? null : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginTop: 2 } }, "答案：" + optLabel(it, it.answer)),
              it.explanation ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginTop: 4, lineHeight: 1.65 } }, (typeof transShow === "function" ? transShow(it.explanation) : it.explanation)) : null,
              // 单元测的题卡按要点 id 记（recordUnitTest 没带 reviewKey），错因也落在那一张上
              ok || report.unitKey === "__placement" ? null : h(CauseChips, { curId: cur0.id, itemKey: String(it.pointId), value: null }));
          })),
        h(StudyFooter, null, h("button", { onClick: props.onBack, className: "active:opacity-70", style: btn(true) }, "回到课程")));
    }

    // 做题
    if (quizzes) {
      const q = quizzes[idx];
      return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } }, head,
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
          // 进度：一格一道
          h("div", { className: "flex", style: { gap: 3, margin: "12px 0 10px" } }, quizzes.map(function (_, k) {
            return h("span", { key: k, style: { flex: 1, height: 4, borderRadius: 2, background: k < idx ? accent : k === idx ? STUDY_SKIN.ink : STUDY_SKIN.line } });
          })),
          h("section", { "data-wk": "studycard", style: paper },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, letterSpacing: ".04em" } }, "第 " + (idx + 1) + " / " + quizzes.length + " 道 · " + (q.type === "choice" ? (q.multi ? "多选" : "选择") : q.type === "true_false" ? "判断" : "填空")),
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16.5px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.ink, marginTop: 8, whiteSpace: "pre-wrap" } }, q.prompt)),
          h("div", { style: { marginTop: 12 } },
            q.type === "choice" && q.multi ? h("div", null, q.options.map(function (o) {
              const on = String(draft).split(",").includes(o.id);
              return h("button", { key: o.id, disabled: busy, onClick: function () { setDraft(quizMultiToggle(draft, o.id)); }, className: "w-full flex items-center active:opacity-70",
                style: Object.assign({}, btn(on), { justifyContent: "flex-start", padding: "10px 14px", marginBottom: 8, gap: 10, textAlign: "left", height: "auto" }) },
                h("span", { style: { fontFamily: F_DISPLAY, color: on ? undefined : accent } }, (on ? "✓ " : "") + o.id), h("span", { style: { flex: 1 } }, o.label));
            }), h("button", { disabled: busy || !draft, onClick: function () { answer(draft); setDraft(""); }, className: "w-full active:opacity-70 disabled:opacity-40", style: Object.assign({}, btn(true), { marginTop: 2 }) }, "选好了"))
            : q.type === "choice" ? q.options.map(function (o) {
              return h("button", { key: o.id, disabled: busy, onClick: function () { answer(o.id); }, className: "w-full flex items-center active:opacity-70",
                style: Object.assign({}, btn(false), { justifyContent: "flex-start", padding: "10px 14px", marginBottom: 8, gap: 10, textAlign: "left", height: "auto" }) },
                h("span", { style: { fontFamily: F_DISPLAY, color: accent } }, o.id), h("span", { style: { flex: 1 } }, o.label));
            })
            : q.type === "true_false" ? h("div", { className: "flex", style: { gap: 10 } },
              [["true", "对"], ["false", "错"]].map(function (x) {
                return h("button", { key: x[0], disabled: busy, onClick: function () { answer(x[0]); }, className: "active:opacity-70", style: btn(false) }, x[1]);
              }))
            : h("div", null,
              h("input", { "data-wk": "studyinput", value: draft, onChange: function (e) { setDraft(e.target.value); }, onKeyDown: function (e) { if (e.key === "Enter") answer(draft); },
                placeholder: "写你的答案", autoFocus: true,
                style: { width: "100%", height: 46, padding: "0 13px", fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, outline: "none" } }),
              h("button", { disabled: busy, onClick: function () { answer(draft); }, className: "active:opacity-70", style: Object.assign({ marginTop: 10 }, btn(true)) }, busy ? "判分中…" : idx + 1 < quizzes.length ? "交这一道" : "交卷")),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 10, textAlign: "center" } }, "闭卷，没有提示；做完一起看对错"))));
    }

    // 挑单元
    const curNow = findCurriculum(cur0.id) || cur0;
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } }, head,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, margin: "12px 2px 4px" } },
          (teacher ? teacher.name : "老师") + "按挑的范围出一套题，每个点至少一道。不聊天、没有提示，一口气做完再看成绩；错的自动进错题本、排进复习。"),
        h("div", { className: "flex flex-wrap items-center", style: { gap: 6, margin: "8px 2px 2px" } },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "限时"),
          [[0, "不限"], [10, "10 分钟"], [20, "20 分钟"], [30, "30 分钟"], [60, "1 小时"]].map(function (o) {
            const on = limit === o[0];
            return h("button", { key: o[0], "data-wk": "studyexamlimit", "data-on": on ? "1" : "0", onClick: function () { setLimit(o[0]); saveJSON("x_studyExamLimit", o[0]); }, className: "active:opacity-70",
              style: { minHeight: 32, padding: "3px 10px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", borderRadius: 999, border: "1px solid " + (on ? accent : STUDY_SKIN.line), background: on ? accent : STUDY_SKIN.paper, color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink } }, o[1]);
          })),
        busy ? null : h("div", null,
          h("button", { "data-wk": "studyplacement", onClick: function () { start({ key: "__placement", title: "摸底", points: [] }); }, className: "w-full flex items-center active:opacity-70",
            style: { minHeight: 58, marginTop: 9, padding: "10px 14px", gap: 10, textAlign: "left", background: STUDY_SKIN.paper, border: "1px dashed " + accent, borderRadius: "4px 12px 12px 4px" } },
            h("div", { className: "flex-1 min-w-0" },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "摸底"),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, curNow.placement ? "上次 " + curNow.placement.score + "/" + curNow.placement.total + " · 再测一次" : "从易到难测一下现在到哪了，不进错题本")),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent } }, "开始 ›")),
          mockOpen == null ? h("button", { "data-wk": "studymock", onClick: function () { setMockOpen(""); }, className: "w-full flex items-center active:opacity-70",
            style: { minHeight: 58, marginTop: 9, padding: "10px 14px", gap: 10, textAlign: "left", background: STUDY_SKIN.paper, border: "1px dashed " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px" } },
            h("div", { className: "flex-1 min-w-0" },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "模拟卷"),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, "贴一份真题或往年卷当样子，照着出一套新的")),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent } }, "›"))
          : h("div", { "data-wk": "studycard", style: { marginTop: 9, padding: "12px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 12px 12px 4px" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7 } }, "把样卷的文字贴进来，或者选一个 txt 文件。题型、分值、难度照它来，题是新出的；做完按分值折算总分。记得上面选好限时。"),
            h("textarea", { "data-wk": "studyinput", value: mockOpen, onChange: function (e) { setMockOpen(e.target.value); }, rows: 7, style: { width: "100%", marginTop: 8, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, padding: 10 } }),
            h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
              h("label", { className: "flex-1 flex items-center justify-center active:opacity-70", style: btn(false) }, "选文件",
                h("input", { type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: function (e) { const f = e.target.files && e.target.files[0]; if (f) f.text().then(function (t) { setMockOpen(String(t || "")); }); e.target.value = ""; } })),
              h("button", { onClick: function () { setMockOpen(null); }, className: "flex-1 active:opacity-70", style: btn(false) }, "收起"),
              h("button", { onClick: function () { if (String(mockOpen).trim().length < 30) { props.toast && props.toast("样卷太短了，多贴一点"); return; } start({ key: "__mock", title: "模拟卷", points: [], sample: mockOpen }); }, className: "flex-1 active:opacity-70", style: btn(true) }, "出卷")))),
        busy ? h("div", { style: { marginTop: 40, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "正在出卷…") :
        units.length === 0 ? h("div", { style: { marginTop: 40, textAlign: "center", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.9 } }, "还没上过课。先开一张课页，学完一个单元再来测。")
        : (allUnit ? [allUnit] : []).concat(units).map(function (u) {
          const last = lastUnitTest(curNow, u.key);
          return h("button", { key: u.key, onClick: function () { start(u); }, className: "w-full flex items-center active:opacity-70",
            style: { minHeight: 58, marginTop: 9, padding: "10px 14px", gap: 10, textAlign: "left", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px" } },
            h("div", { className: "flex-1 min-w-0" },
              h("div", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(u.title) : u.title)),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, u.points.length + " 个要点" + (last ? " · 上次 " + last.score + "/" + last.total + " · " + timeShort(last.ts) : " · 还没测过"))),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent } }, "开始 ›"));
        })));
  }

  function CurriculumConsole(props) {
    const cur = props.curriculum;
    const skin = studyModeSkin(cur.mode), accent = skin.accent;
    const summaries = (cur.memory && cur.memory.summaries) || [];
    const [bookOpen, setBookOpen] = useState(props.questFrom ? "quest" : (props.openTool || false));
    useEffect(function () { if (props.openTool && props.onToolTaken) props.onToolTaken(); }, []);
    const [questSess, setQuestSess] = useState(props.questFrom ? props.questFrom.sessionId : "");
    const [questUnit] = useState(props.questFrom ? props.questFrom.fromUnit || "" : "");
    useEffect(function () { if (props.questFrom && props.onQuestTaken) props.onQuestTaken(); }, []);   // 从某节课页那一行点「闯关」进来的：开局默认用这节的大纲   // false | "book" | "due" | "flash" | "mats"
    const bookCount = mistakeBookItems(cur).length;
    const dueNow = dueReviewItems(cur).length;
    const flashTotal = (cur.flashcards || []).length, flashDue = flashTotal ? flashQueue(cur).length : 0;
    // 言秋的投递箱：打开控制台时取一次未认领投递（零 API；云不在就静默为空）
    const [drops, setDrops] = useState(null);
    useEffect(function () {
      let on = true;
      const c = window.Cloud;
      if (c && c.yanqiuStudyDropsTake) {
        c.yanqiuStudyDropsTake(cur.subject).then(
          function (list) { if (on) setDrops(list || []); },
          function () { if (on) setDrops([]); });
      } else setDrops([]);
      return function () { on = false; };
    }, [cur.id]);
    function dropParas(payload) {
      let src = payload;
      if (typeof src === "string") { try { src = JSON.parse(src); } catch (_) { src = { content: src }; } }
      if (!src || typeof src !== "object") return [];
      let paras = Array.isArray(src.paras) ? src.paras : null;
      if (!paras) {
        const body = src.content != null ? src.content : src.text;
        if (body != null) paras = String(body).split(/\n\s*\n|\n/);
      }
      return (paras || []).map(function (p) {
        return String(p && typeof p === "object" ? (p.text != null ? p.text : "") : p).trim();
      }).filter(Boolean);
    }
    function takeDrop(d) {
      const c = window.Cloud;
      if (c && c.yanqiuStudyDropAck) c.yanqiuStudyDropAck(d.id);
      const fresh = findCurriculum(cur.id) || cur;
      const mem = fresh.memory || {};
      const kept = (mem.yanqiuDrops || []).filter(function (x) { return x.id !== d.id; })
        .concat([{ id: d.id, kind: d.kind, title: d.title, paras: dropParas(d.payload), at: Date.now() }]);
      saveCurriculum({ ...fresh, memory: { ...mem, yanqiuDrops: kept } });
      setDrops((drops || []).filter(function (x) { return x.id !== d.id; }));
      props.onRefresh && props.onRefresh();
    }
    const keptDrops = ((cur.memory && cur.memory.yanqiuDrops) || []).slice().reverse();
    // 作业草稿按投递 id 存进 state：挂在对象临时字段上会在重渲染时丢掉，存出一张白卷（v72.11 血案）
    const [answerDrafts, setAnswerDrafts] = useState({});
    const dueCount = ((cur.memory && cur.memory.review_items) || []).filter(function (x) { return Number(x.nextReviewAt) <= Date.now(); }).length;
    const sess = (props.sessions || []).filter(function (s) { return s.curriculum_id === cur.id; })
      .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
    const chars = avatarsFor(cur.character_ids, props.characters);
    function sessLabel(s) {
      const u = s.outline && s.outline.units && s.outline.units[0];
      return u ? u.title + ((s.outline.units.length > 1) ? " 等 " + s.outline.units.length + " 小节" : "") : "自由练习";
    }
    if (bookOpen === "quest") return h(QuestPage, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast,
      sessionId: questSess, fromUnit: questUnit, drawRole: props.drawRole, charCtxFor: props.charCtxFor, onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); setQuestSess(""); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "drill") return h(QuickDrill, { curriculum: cur, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "week") return h(WeeklyPage, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive,
      worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "plan") return h(StudyPlanPage, { curriculum: cur, characters: props.characters, active: props.active, bgActive: props.bgActive,
      worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "map") return h(KnowledgeMap, { curriculum: cur, sessions: props.sessions,
      onBook: function () { setBookOpen("book"); }, onBack: function () { setBookOpen(false); } });
    if (bookOpen === "test") return h(UnitTest, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive,
      worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "rules") return h(StudyRulesPage, { chars: chars, studyRulesFor: props.studyRulesFor, onSave: props.onSaveStudyRules, toast: props.toast, mode: cur.mode,
      onBack: function () { setBookOpen(false); } });
    if (bookOpen === "mats") return h(MaterialShelf, { curriculum: cur, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "shadow") return h(ShadowDrill, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast, onBack: function () { setBookOpen(null); } });
    if (bookOpen === "month") return h(MonthlyPage, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast, onBack: function () { setBookOpen(false); } });
    if (bookOpen === "recite") return h(ReciteDrill, { curriculum: cur, characters: props.characters, toast: props.toast, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "tree") return h(SkillTree, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast,
      onRefresh: props.onRefresh, onLearn: function (n) { props.onNewSession(cur, n); }, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "textbook") return h(TextbookPage, { curriculum: cur, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast,
      onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen === "flash") return h(FlashDeck, { curriculum: cur, sessions: props.sessions, characters: props.characters, active: props.active, bgActive: props.bgActive,
      worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    if (bookOpen) return h(MistakeBook, { mode: bookOpen, curriculum: cur, sessions: sess, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast,
      onRefresh: props.onRefresh, onBack: function () { setBookOpen(false); props.onRefresh && props.onRefresh(); } });
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: cur.subject, en: modeTag(cur.mode), mode: cur.mode, onBack: props.onBack,
        right: props.studyRulesFor && chars.length ? h("button", { "data-wk": "studyrulesbtn", onClick: function () { setBookOpen("rules"); }, className: "active:opacity-60",
          style: { minWidth: 44, minHeight: 40, padding: "0 6px", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: studyModeSkin(cur.mode).accent } }, "规矩") : null }),
      h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("section", { "data-wk": "studycard", style: { position: "relative", overflow: "hidden", marginTop: 11, padding: "18px 16px 16px 27px", borderRadius: "5px 20px 20px 5px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "5px solid " + accent, boxShadow: "0 10px 24px " + STUDY_SKIN.shadow } },
          h(StudyHoles),
          h("div", { style: { fontFamily: "'Archivo',sans-serif", fontSize: "calc(8.5px * var(--app-fs, 1))", letterSpacing: ".18em", color: accent } }, "这门课 · " + skin.code),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(24px * var(--app-fs, 1))", lineHeight: 1.25, color: STUDY_SKIN.ink, marginTop: 5 } }, (typeof transShow === "function" ? transShow(cur.subject) : cur.subject)),
        h("div", { className: "flex items-center gap-2 flex-wrap", style: { marginTop: 9 } },
          cur.level ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: accent, border: "1px solid " + accent, borderRadius: 4, padding: "0px 6px" } }, cur.level) : null,
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, chars.map(function (ch) { return ch.name; }).join("、") + " · 已上 " + sess.length + " 节" + (dueCount ? " · " + dueCount + " 个待复习" : "")))),
        h(StudyDash, { dash: studyDashboard(cur, props.sessions), accent: accent, cur: cur, onRefresh: props.onRefresh,
          active: props.bgActive || props.active, sessions: props.sessions, toast: props.toast, teacher: (props.characters || []).find(function (c) { return c && c.id === cur.teacher_id; }) || null,
          time: studyTime(cur, props.sessions, loadJSON("x_pomodoro_saves", [])),
          onPits: function () { setBookOpen("book"); }, onDue: function () { setBookOpen("due"); } }),
        // 言秋的投递箱（新到的备课，收下后存进课程自己的存档）
        (drops && drops.length) ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, margin: "19px 2px 8px" } }, "言秋的投递 · " + drops.length) : null,
        (drops && drops.length) ? drops.map(function (d) {
          const paras = dropParas(d.payload);
          return h("div", { "data-wk": "block", key: d.id, className: "mb-2", style: { padding: "12px 14px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
            h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(d.title || "未署名投递") : d.title || "未署名投递")),
            paras.map(function (t, i) {
              return h("div", { key: i, style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.75, marginTop: i === 0 ? 7 : 5, whiteSpace: "pre-wrap" } }, t);
            }),
            h("button", { onClick: function () { return takeDrop(d); }, className: "active:opacity-70", style: { marginTop: 10, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.paper, background: accent, border: "none", borderRadius: "4px 10px 4px 4px", padding: "6px 14px" } }, "收进课程"));
        }) : null,
        keptDrops.length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, margin: "19px 2px 8px" } }, "已收的投递 " + keptDrops.length) : null,
        keptDrops.slice(0, 6).map(function (d) {
          return h("details", { key: d.id, className: "mb-2", style: { padding: "9px 14px", background: STUDY_SKIN.paper, border: "1px dashed " + STUDY_SKIN.line, borderRadius: 10 } },
            h("summary", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, listStyle: "none" } }, "📮 " + (d.title || "投递") + " · " + timeShort(d.at) + (d.answer ? " · 已作答" : "")),
            (d.paras || []).map(function (t, i) {
              return h("div", { key: i, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, marginTop: 6, whiteSpace: "pre-wrap" } }, t);
            }),
            // 作业纸：答案就写在投递卡上，不用开课页排大纲；存进课程存档随云走，言秋夜里来收
            h("textarea", { "data-wk": "studyinput", value: answerDrafts[d.id] != null ? answerDrafts[d.id] : (d.answer || ""), placeholder: "作业写这里，写完点存",
              onChange: function (e) { const v = e.target.value; setAnswerDrafts(function (m) { const n = { ...m }; n[d.id] = v; return n; }); },
              style: { width: "100%", minHeight: 72, marginTop: 9, padding: "8px 10px", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.7, background: "rgba(92,112,126,.06)", border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, resize: "vertical" } }),
            h("button", { className: "active:opacity-70", onClick: function () {
                const fresh = findCurriculum(cur.id) || cur;
                const mem = fresh.memory || {};
                const next = (mem.yanqiuDrops || []).map(function (x) {
                  return x.id === d.id ? { ...x, answer: String(answerDrafts[d.id] != null ? answerDrafts[d.id] : (d.answer || "")), answeredAt: Date.now() } : x;
                });
                saveCurriculum({ ...fresh, memory: { ...mem, yanqiuDrops: next } });
                props.onRefresh && props.onRefresh();
                props.toast && props.toast("作业已存，言秋夜里来收");
              },
              style: { marginTop: 7, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.paper, background: STUDY_SKIN.red, border: "none", borderRadius: "4px 10px 4px 4px", padding: "6px 14px" } }, "存作业"));
        }),
        // 该复习了（艾宾浩斯那条线上到点的）：有到点的才亮成强调色
        h("button", { onClick: function () { setBookOpen("due"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 14, padding: "10px 14px", gap: 8, background: dueNow ? accent : STUDY_SKIN.paper, border: "1px solid " + (dueNow ? accent : STUDY_SKIN.line), borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: dueNow ? STUDY_SKIN.paper : STUDY_SKIN.ink } }, "该复习了"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: dueNow ? STUDY_SKIN.paper : STUDY_SKIN.fog } }, dueNow ? dueNow + " 道到点了 ›" : "现在没有到点的 ›")),
        // 到点让老师来聊天里催（群里 2026-10-17：「能不能加一个 char 提醒我学习」——说的就是这儿的该复习了）：
        //   默认关，她打开才会催；一门课一天最多一次，App 那头的主动巡检照这一格判断（remindReview）
        (function () {
          const tid = cur.teacher_id || (cur.character_ids || [])[0];
          const tc = (props.characters || []).find(function (c) { return c.id === tid; });
          if (!tc) return null;
          const on = cur.remindReview === true;
          const flip = function () { saveCurriculum(Object.assign({}, cur, { remindReview: !on, updated_at: Date.now() })); props.onRefresh && props.onRefresh(); props.toast && props.toast(on ? "不催了" : "到点了 TA 会来聊天里催你"); };
          return h("div", { role: "button", tabIndex: 0, onClick: flip,
            className: "w-full flex items-center active:opacity-70", style: { marginTop: 6, padding: "6px 4px", gap: 8, background: "transparent", border: "none", textAlign: "left" } },
            h("span", { onClick: function (e) { e.stopPropagation(); }, style: { flexShrink: 0, display: "inline-flex" } }, h(Toggle, { on: on, onChange: flip, color: accent, offColor: STUDY_SKIN.line, size: "s", label: "到点催我复习" })),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.5 } }, "到点了让 " + (tc.remark || tc.name) + " 在聊天里催我复习（一天最多一次）"));
        })(),
        // 知识地图 / 单元测（她 2026-09-28）：并排两格，跟下面那几条入口同一种纸
        (function () {
          const nTests = ((cur.memory && cur.memory.tests) || []).length;
          const cell = function (key, title, sub) {
            return h("button", { key: key, onClick: function () { setBookOpen(key); }, className: "flex-1 active:opacity-70",
              style: { minHeight: 56, padding: "9px 12px", textAlign: "left", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "3px solid " + accent, borderRadius: "4px 4px 12px 12px" } },
              h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, title),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, sub));
          };
          const wk = weeklyReport(cur, props.sessions);
          return h("div", null,
            h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
              cell("map", "知识地图", "每个要点会到哪一步 ›"),
              cell("test", "考场", nTests ? "考过 " + nTests + " 次 ›" : "闭卷做一套 ›")),
            h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
              cell("drill", "快刷", dueNow ? dueNow + " 张到点了，刷一摞 ›" : "现在没有到点的 ›"),
              cell("week", "这周", "学了 " + wk.days + " 天" + (studyStreak(cur, props.sessions) > 1 ? " · 🔥" + studyStreak(cur, props.sessions) : "") + (wk.learned.length ? " · 新会 " + wk.learned.length + " 个" : "") + " ›")),
            h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
              cell("month", "月度回顾", (function () { const m = monthReport(cur, props.sessions); return "这个月学了 " + m.days + " 天 ›"; })())),
            // 学习计划（群里 2026-10-22）：今天那格写在入口上，点进去看整份
            (function () { const td = planToday(cur);
              return h("div", { className: "flex", style: { gap: 8, marginTop: 8 } },
                cell("plan", "学习计划", cur.plan ? (td ? "今天：" + String(td.task).slice(0, 18) + (td.done === 1 ? " ✓" : "") + " ›" : "到 " + cur.plan.deadline + " ›") : "按死线和学习量排每天学多少 ›")); })());
        })(),
        // 剧情闯关入口（她 2026-11-28）：一整条，有存档就写着闯到哪儿
        (function () { const qs = questsOf(cur).filter(function (x) { return x.status !== "done"; });
          return h("button", { "data-wk": "questentry", onClick: function () { setQuestSess(""); setBookOpen("quest"); }, className: "w-full flex items-center active:opacity-70",
            style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
            h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "剧情闯关"),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, qs.length ? qs.length + " 局在打 ›" : "把课编成一段剧情来闯 ›")); })(),
        // 错题本入口（她 2026-09-23）：一整条，写着还剩几道
        h("button", { onClick: function () { setBookOpen("book"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "错题本"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: bookCount ? STUDY_SKIN.red : STUDY_SKIN.fog } }, bookCount ? "还有 " + bookCount + " 道 ›" : "空的 ›")),
        // 资料（她 2026-09-24）：她传上来的课本、讲义、笔记
        h("button", { onClick: function () { setBookOpen("mats"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "资料"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, (cur.materials || []).length ? (cur.materials || []).length + " 份 ›" : "还没传 ›")),
        // 还没开过课、也没摸过底：先提一句摸底（她 2026-12-17）
        !sess.length && !cur.placement ? h("button", { "data-wk": "studyplacementhint", onClick: function () { setBookOpen("test"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px dashed " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "开课前先摸个底"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "十来道题，老师照结果定从哪讲 ›")) : null,
        // 技能树（她 2026-12-17）：一条路线，点亮一个解锁下一个
        h("button", { "data-wk": "studytree", onClick: function () { setBookOpen("tree"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "技能树"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, (function () { const ns = treeState(cur, props.sessions); return ns.length ? "亮了 " + ns.filter(function (n) { return n.lit; }).length + "/" + ns.length + " ›" : "排一条路线 ›"; })())),
        // 背诵（她 2026-12-17）：要一字不差的那些
        h("button", { "data-wk": "studyrecite", onClick: function () { setBookOpen("recite"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "背诵"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, (cur.recites || []).length ? (cur.recites || []).length + " 段 ›" : "遮着背、整段默写 ›")),
        // 课本（她 2026-12-17）：一节课一页，汇成一本
        h("button", { "data-wk": "studytextbook", onClick: function () { setBookOpen("textbook"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "课本"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, (function () { const n = (props.sessions || []).filter(function (x) { return x.curriculum_id === cur.id && x.textbook; }).length; return n ? n + " 页 ›" : "一节课一页 ›"; })())),
        // 闪卡（她 2026-09-23）：老师照着上过的课做一摞，自己翻着背
        h("button", { onClick: function () { setBookOpen("flash"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "闪卡"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: flashDue ? accent : STUDY_SKIN.fog } }, flashTotal ? (flashDue ? flashDue + " 张该翻了 ›" : flashTotal + " 张 ›") : "还没有 ›")),
        // 跟读（她 2026-12-14）：老师写几句，先听再念，手机听写下来比对
        h("button", { "data-wk": "studyshadow", onClick: function () { setBookOpen("shadow"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "跟读"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, cur.shadow ? cur.shadow.lines.length + " 句 ›" : "听一句、念一句 ›")),
        // 出一期听力（她 2026-12-07）：去电台开（或找到）这门课的听力台直接录一期——该复习的先上、题能点着答、答完写回这门课
        typeof window.radioListenFor === "function" ? h("button", { "data-wk": "studyradio", onClick: function () { window.radioListenFor(cur.id); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "出一期听力"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "去电台录一期，花一次调用 ›")) : null,
        // 错题广播（她 2026-12-17）：这一期整期讲错题本里还没过的题，通勤时听
        typeof window.radioListenFor === "function" && bookCount ? h("button", { "data-wk": "studyradiomiss", onClick: function () { window.radioListenFor(cur.id, "mistakes"); }, className: "w-full flex items-center active:opacity-70",
          style: { minHeight: 48, marginTop: 8, padding: "10px 14px", gap: 8, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px", textAlign: "left" } },
          h("span", { style: { flex: 1, fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "错题广播"),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "把 " + bookCount + " 道错题讲成一期 ›")) : null,
        // 跨-session 记忆（学到哪了）
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, margin: "19px 2px 8px" } }, "学到哪了"),
        summaries.length === 0
          ? h("div", { "data-wk": "studycard", style: { padding: "13px 14px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, background: STUDY_SKIN.paper, border: "1px dashed " + STUDY_SKIN.line, borderRadius: 10 } }, "还没有记录。开一节课，聊完它会自动记住进度，下一节接着走。")
          : h("div", { "data-wk": "block", className: "mb-2", style: { padding: "10px 14px 11px", background: "repeating-linear-gradient(to bottom," + STUDY_SKIN.paper + " 0," + STUDY_SKIN.paper + " 27px,rgba(92,112,126,.12) 28px)", border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + STUDY_SKIN.red, borderRadius: "4px 12px 12px 4px" } },
              summaries.slice().reverse().slice(0, 8).map(function (sm, i) {
                return h("div", { key: sm.sessionId || i, style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: "28px" } }, "· ", (typeof transShow === "function" ? transShow(sm.text) : sm.text));
              })),
        // 历次 session
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: accent, margin: "19px 2px 8px" } }, "历次课 " + sess.length),
        sess.map(function (s) {
          const p = s.progress || {}, total = (s.outline && s.outline.units || []).length, done = (p.completed || []).length;
          return h("button", { key: s.id, onClick: function () { return props.onOpenSession(s.id); },
            className: "w-full flex items-center gap-3 py-2.5 px-3 mb-2 active:opacity-70",
            style: { minHeight: 58, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + accent, borderRadius: "4px 12px 12px 4px", textAlign: "left", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
            h("div", { className: "flex-1 min-w-0" },
              h("div", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, sessLabel(s)),
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 2 } }, (total ? "进度 " + done + "/" + total + " · " : "") + (s.transcript || []).length + " 条 · " + timeShort(s.updated_at))),
            total ? h("span", { "data-wk": "sessquest", onClick: function (e) { e.stopPropagation(); setQuestSess(s.id); setBookOpen("quest"); },
              style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: accent, padding: "10px 5px" } }, "闯关") : null,
            props.onDelSession ? h("span", { onClick: function (e) { e.stopPropagation(); props.onDelSession(s.id); },
              style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "10px 5px" } }, "移除") : null);
        })),
      h(StudyFooter, null,
        h("button", { onClick: function () { return props.onNewSession(cur); }, className: "w-full py-3 active:opacity-70",
          style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px" } }, "开一张新课页 · 自动接上次进度"),
        props.onSelfStudy ? h("button", { "data-wk": "curselfstudy", onClick: function () { props.onSelfStudy(cur); }, className: "w-full active:opacity-70",
          style: { minHeight: 40, marginTop: 8, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", background: "transparent", color: accent, border: "1px solid " + accent, borderRadius: "5px 14px 5px 5px" } }, "去自习室 · 时长和进度记到这门课") : null));
  }

  // ---- 新建课程 = 定个大目标容器（teach / nv1）：不预生成大纲，进控制台再开小节 ----
  function NewCurriculum(props) {
    const mode = props.mode; // 'teach' | 'nv1'
    const skin = studyModeSkin(mode);
    const want = mode === "nv1" ? 2 : 1;
    const [subject, setSubject] = useState(String(props.initialSubject || ""));
    const [level, setLevel] = useState("");
    const [picked, setPicked] = useState(props.initialCharacterId ? [String(props.initialCharacterId)] : []);
    const [busy, setBusy] = useState(false);
    const [confirmUnfit, setConfirmUnfit] = useState(null); // 认真教判定不够格时的弹窗 {ability, teacher}
    const field = { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "transparent", border: "none", borderBottom: "1px solid " + skin.accent, borderRadius: 0, padding: "10px 2px 8px", outline: "none", width: "100%" };

    function toggle(id) {
      setPicked(function (p) {
        if (p.includes(id)) return p.filter(function (x) { return x !== id; });
        if (p.length >= want) return want === 1 ? [id] : [p[1], id];
        return p.concat([id]);
      });
    }

    function createCur(teacherId) {
      const cur = {
        id: "cur_" + Date.now(), subject: subject.trim(), level: level.trim(), mode: mode,
        character_ids: picked.slice(), teacher_id: teacherId, memory: { summaries: [], review_items: [] },
        // 从哪间房里被邀请出来的。房间的写回边界要认这一戳，
        // 否则「不带出门」那间房里上的课会从主线的TA嘴里说出来（chat-rooms.js studySessionsFor）。
        roomId: String(props.initialRoomId || "") || null,
        created_at: Date.now(), updated_at: Date.now()
      };
      saveCurriculum(cur);
      props.onCreated(cur); // 上层落到控制台，让用户自己开第一节
    }

    async function begin() {
      if (!subject.trim()) { props.toast("先填个大目标"); return; }
      if (picked.length < want) { props.toast(want === 2 ? "挑 2 个角色" : "挑 1 个角色"); return; }
      try {
        const chars = picked.map(function (id) { return props.characters.find(function (c) { return c.id === id; }); });
        if (mode === "nv1") {
          if (!props.active) { props.toast("请先到设置配置 API"); return; }
          setBusy(true);
          const abil = [];
          for (let i = 0; i < chars.length; i++) {
            const lore = props.worldbookFor ? props.worldbookFor(chars[i].id, subject.trim()) : props.worldbook;
            abil.push(await inferAbility(props.active, chars[i], subject.trim(), lore));
          }
          const idx = abil.findIndex(function (a) { return a.canTeach; });
          setBusy(false);
          if (idx < 0) { props.toast("这俩谁都不太教得了「" + subject.trim() + "」——换个会的角色，或去『一起研究』一起摸索"); return; }
          createCur(chars[idx].id);
          return;
        }
        // 认真教：先判定 TA 会不会（仅在配了 API 时判）。不够格→弹窗让用户定夺，防系统误判；判定失败/无 API 直接放行
        const teacher = chars[0];
        if (props.active) {
          setBusy(true);
          let ab;
          try { ab = await inferAbility(props.active, teacher, subject.trim(), props.worldbookFor ? props.worldbookFor(teacher.id, subject.trim()) : props.worldbook); }
          catch (e) { ab = { canTeach: true }; }
          setBusy(false);
          if (ab && !ab.canTeach) { setConfirmUnfit({ ability: ab, teacher: teacher }); return; }
        }
        createCur(teacher.id);
      } catch (e) { props.toast("出错了：" + (e.message || "重试")); setBusy(false); }
    }

    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: mode === "nv1" ? "新建三人课程" : "新建认真教课程", mode: mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("section", { "data-wk": "studycard", style: { position: "relative", marginTop: 11, padding: "18px 16px 18px 27px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "4px solid " + skin.accent, borderRadius: "5px 18px 18px 5px", boxShadow: "0 10px 24px " + STUDY_SKIN.shadow } }, h(StudyHoles),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, marginBottom: 8 } }, "大目标"),
        h("input", { "data-wk": "studyinput", value: subject, onChange: function (e) { return setSubject(e.target.value); }, placeholder: "例：日语 N4 / 吉他弹唱 / 微积分…", style: field }),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 7, lineHeight: 1.65 } }, "这是一门课的大方向。建好后可以开很多张小课页，每次都接着上次。"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, margin: "20px 0 5px" } }, "我的基础（可选）"),
        h("input", { "data-wk": "studyinput", value: level, onChange: function (e) { return setLevel(e.target.value); }, placeholder: "不填=零基础。如：已过 N5 想冲 N4 / 会弹几个和弦", style: field }),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, margin: "21px 0 8px" } }, mode === "nv1" ? "老师 + 同学（选 2 个）" : "找谁教（选 1 个）"),
        h("div", { className: "flex flex-col gap-2" }, (props.characters || []).map(function (c) {
          const on = picked.includes(c.id);
          return h("button", { key: c.id, onClick: function () { return toggle(c.id); }, className: "flex items-center gap-3 p-2 active:opacity-70",
            style: { minHeight: 58, background: on ? skin.soft : STUDY_SKIN.paper2, border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), borderLeft: "3px solid " + (on ? skin.accent : "transparent"), borderRadius: "4px 12px 12px 4px", textAlign: "left", transform: on ? "translateX(3px)" : "none" } },
            h(Avatar, { character: c, size: 40, radius: 999 }),
            h("span", { className: "flex-1", style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, c.name),
            on ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: skin.accent } }, mode === "nv1" ? (picked.indexOf(c.id) === 0 ? "座位 1" : "座位 2") : "老师位") : null);
        })),
        mode === "nv1" ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 10, lineHeight: 1.7 } }, "会自动判断两位谁更适合站讲台，另一位坐同学位。") : null)),
      h(StudyFooter, null,
        h("button", { "data-wk": "block", onClick: begin, disabled: busy, className: "w-full py-3", style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px", opacity: busy ? 0.6 : 1 } },
          busy ? "判定角色能力中…" : "建课程")),
      confirmUnfit ? h("div", { className: "fixed inset-0 z-50 flex items-center justify-center", style: { background: "rgba(20,19,15,0.55)" }, onClick: function () { setConfirmUnfit(null); } },
        h("div", { onClick: function (e) { e.stopPropagation(); }, style: { width: "84%", maxWidth: 340, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "5px solid " + skin.accent, borderRadius: "5px 18px 18px 5px", padding: "20px 20px 16px", boxShadow: "0 20px 50px rgba(25,30,24,.24)" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, marginBottom: 7 } }, "能力判定"),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(17px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginBottom: 8 } }, confirmUnfit.teacher.name + " 可能教不了这个"),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, marginBottom: 16, whiteSpace: "pre-line" } },
            "系统判定 " + confirmUnfit.teacher.name + " 的人设跟『" + subject.trim() + "』不太搭" + (confirmUnfit.ability.posture ? "——" + confirmUnfit.ability.posture : "。") + "\n可能是误判。你可以坚持让 TA 认真教，或改成不设老师的「一起研究」，你俩一起摸索。"),
          h("button", { onClick: function () { var tch = confirmUnfit.teacher; setConfirmUnfit(null); createCur(tch.id); }, className: "w-full py-2.5 mb-2 active:opacity-80", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "5px 12px 5px 5px" } }, "坚持让 TA 认真教"),
          h("button", { onClick: function () { var tch = confirmUnfit.teacher; setConfirmUnfit(null); props.onCostudyInstead && props.onCostudyInstead(subject.trim(), tch.id); }, className: "w-full py-2.5 mb-2 active:opacity-80", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: STUDY_MODE_SKIN.costudy.accent, color: STUDY_SKIN.paper, borderRadius: "12px 5px 12px 5px" } }, "改为「一起研究」"),
          h("button", { onClick: function () { setConfirmUnfit(null); }, className: "w-full py-2 active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, "取消"))) : null);
  }

  // ---- 开一节课：为本节生成小大纲（承接往期 session 摘要+进度）→ 审核 → 落地 ----
  function NewSession(props) {
    const cur = props.curriculum;
    const skin = studyModeSkin(cur.mode);
    const [focus, setFocus] = useState(props.presetFocus || "");
    const [busy, setBusy] = useState("");   // '' | 'sum' | 'draft'
    const [draft, setDraft] = useState(null);
    const [editIdx, setEditIdx] = useState(-1);   // 正在改的是第几小节（-1＝没在改）
    // 起草大纲挂在后台生成上（一门课一份）：走开再回来，起草好的那份大纲还在，接着确认就行
    const BG = window.BackgroundGeneration;
    const outlineKey = "study:outline:" + props.curriculum.id;
    const outlineTask = BG ? BG.useTask(outlineKey,
      outline => { setDraft(outline); setBusy(""); },
      err => { props.toast("出错了：" + (err || "重试")); setBusy(""); }) : null;
    useEffect(function () { if (outlineTask && outlineTask.busy) setBusy(outlineTask.label || "draft"); }, [outlineTask && outlineTask.busy, outlineTask && outlineTask.label]);
    const field = { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + skin.accent, borderRadius: "4px 12px 12px 4px", padding: "12px 13px", outline: "none", width: "100%" };

    // 惰性总结：开新节前，把这门课里"有内容但还没最新摘要"的旧 session 各总结一句，落进课程记忆
    async function summarizePriors() {
      // 懒总结：开一节课最多补最近一份陈旧会话。其余留到下次打开再补，
      // 避免一次进入页面就循环发 N 次主池调用；课程连续性只需要最近一节优先。
      const list = loadSessions().filter(function (s) { return s.curriculum_id === cur.id && s.mode !== "costudy"; })
        .sort(function (a, b) { return Number(b.updated_at || 0) - Number(a.updated_at || 0); });
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        const hasContent = (s.transcript || []).filter(function (m) { return m.role !== "system"; }).length >= 2;
        const stale = !s.summary || (s.summaryTs || 0) < (s.updated_at || 0);
        if (!hasContent || !stale) continue;
        const text = await summarizeStudySession(props.active, s, { profile: props.profile });
        if (text) {
          const all = loadSessions().map(function (x) { return x.id === s.id ? Object.assign({}, x, { summary: text, summaryTs: Date.now() }) : x; });
          saveSessions(all);
          pushCurriculumSummary(cur.id, s.id, text);
        }
        break;
      }
    }

    function buildPriorCtx() {
      const fresh = findCurriculum(cur.id) || cur;
      const sums = ((fresh.memory && fresh.memory.summaries) || []).slice(-8).map(function (sm) { return "· " + sm.text; });
      const prior = loadSessions().filter(function (s) { return s.curriculum_id === cur.id && s.outline; })
        .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
      const last = prior[0];
      const lines = sums.slice();
      if (last && last.outline) {
        lines.push("上一节安排的小节：" + (last.outline.units || []).map(function (u) { return u.title; }).join("、"));
        const lp = last.progress || {};
        const done = (lp.completed || []).length, tot = (last.outline.units || []).length;
        lines.push("上一节完成到 " + done + "/" + tot + " 小节" + (lp.notes ? "；上次提醒：" + lp.notes : ""));
      }
      return lines.join("\n");
    }

    async function generate() {
      if (!props.active) { props.toast("请先到设置配置 API"); return; }
      // 整条（先总结往期、再起草大纲）交给后台生成跑（2026-10-01「离开这页就白跑」）：
      //   往期总结本来就落盘；起草好的那份大纲原来只在这一页，走开就没了。
      const run = async update => {
        update(null, "sum");
        await summarizePriors();
        update(null, "draft");
        const fresh = findCurriculum(cur.id) || cur;
        await loadMaterials(fresh);
        const mats = materialText(fresh, [cur.subject, focus.trim(), buildPriorCtx()].join(" "));
        const priorCtx = [buildPriorCtx(), mats].filter(Boolean).join("\n\n");
        const teacherId = cur.teacher_id || (cur.character_ids || [])[0];
        const loreText = [cur.subject, focus.trim(), priorCtx].filter(Boolean).join("\n");
        const worldbook = props.worldbookFor && teacherId ? props.worldbookFor(teacherId, loreText) : props.worldbook;
        // 她点了「留着」的那几小节（群友 2026-10-06：「第二次生成之前感觉可以的又没有了」）：
        //   告诉起草的人这几节定了、别再排一遍；回来以后原样插回原来的位置，其余用新排的
        const keepFocus = kept.length ? "已定下、要原样保留的小节：" + kept.map(function (x) { return "「" + x.u.title + "」"; }).join("、") + "——别再排一遍，排其余的。" : "";
        const fresh2 = await draftSessionOutline(props.active, cur.subject, worldbook, cur.level, priorCtx, [focus.trim(), keepFocus].filter(Boolean).join("\n"));
        return mergeKeptUnits(fresh2, kept);
      };
      const kept = ((draft && draft.units) || []).map(function (u, i) { return { u: u, i: i }; }).filter(function (x) { return x.u._keep; });
      if (BG) { setBusy("sum"); BG.start(outlineKey, { label: "sum" }, run).catch(() => {}); return; }
      try { setBusy("sum"); const outline = await run((_, lab) => setBusy(lab)); setDraft(outline); setBusy(""); }
      catch (e) { props.toast("出错了：" + (e.message || "重试")); setBusy(""); }
    }

    // 改大纲（群友 2026-10-06：「第一次生成可以在已经生成好的地方加编辑吗」）
    const setUnit = function (i, patch) {
      // 自己动过字的那一节自动算「留着」：换一版不该把她刚改的冲掉
      if ("title" in patch || "objectives" in patch || "grammar" in patch) patch = Object.assign({ _keep: true }, patch);
      setDraft(function (d) { return Object.assign({}, d, { units: d.units.map(function (u, k) { return k === i ? Object.assign({}, u, patch) : u; }) }); });
    };
    const dropUnit = function (i) { setEditIdx(-1); setDraft(function (d) { return Object.assign({}, d, { units: d.units.filter(function (_, k) { return k !== i; }) }); }); };
    const addUnit = function () {
      setDraft(function (d) {
        const id = "unit_mine_" + Date.now().toString(36);
        const units = (d.units || []).concat([{ id: id, title: "新的一小节", objectives: [], grammar: [{ id: id + "__core", label: "新的一小节", note: "本小节的核心能力" }], _keep: true }]);
        setEditIdx(units.length - 1);
        return Object.assign({}, d, { units: units });
      });
    };
    function confirm(outline0) {
      // 装订前把编辑用的小记号去掉；要点空了补一个核心点（没有可追踪要点的小节出不了题卡）
      const outline = Object.assign({}, outline0, { units: (outline0.units || []).filter(function (u) { return String(u.title || "").trim(); }).map(function (u) {
        const v = Object.assign({}, u); delete v._keep;
        if (!(v.grammar || []).length) v.grammar = [{ id: v.id + "__core", label: (v.objectives && v.objectives[0]) || v.title, note: "本小节的核心能力" }];
        return v;
      }) });
      if (!outline.units.length) { props.toast("至少留一小节"); return; }
      const chars = avatarsFor(cur.character_ids, props.characters);
      const progress = initSessionProgress(outline);
      progress.warmup_queue = dueReviewCards(findCurriculum(cur.id) || cur, Date.now());
      const sess = {
        id: "st_" + Date.now(), curriculum_id: cur.id, mode: cur.mode, tree_node: props.treeNode || null,
        character_ids: (cur.character_ids || []).slice(), teacher_id: cur.teacher_id || null,
        subject: cur.subject, title: cur.subject + " · " + chars.map(function (c) { return c.name; }).join("&"),
        roomId: cur.roomId || null,
        outline: outline, progress: progress,
        created_at: Date.now(), updated_at: Date.now(), transcript: []
      };
      saveSessions(loadSessions().concat([sess]));
      props.onCreated(sess);
    }

    if (draft) {
      return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
        h(StudyHead, { zh: "本节大纲", en: cur.subject, mode: cur.mode, onBack: function () { setDraft(null); } }),
        h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
          h("div", { style: { margin: "11px 2px 12px", fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7 } },
            "这是为这一节课起的小大纲（已参考之前几节的进度）。确认后就按它上课；不满意可重来。"),
          (draft.units || []).map(function (u, i) {
            const editing = editIdx === i;
            const ed = { width: "100%", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.desk, border: "1px solid " + STUDY_SKIN.line, borderRadius: 8, padding: "7px 9px", marginTop: 6, lineHeight: 1.6, resize: "vertical" };
            const tool = function (label, on, fn, extra) { return h("button", Object.assign({ onClick: fn, className: "active:opacity-60",
              style: { minHeight: 32, padding: "0 10px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), background: on ? skin.soft : "transparent", color: on ? skin.accent : STUDY_SKIN.sub } }, extra || {}), label); };
            return h("div", { "data-wk": "block", key: u.id, "data-wk": "studyunit", "data-keep": u._keep ? "1" : "0", className: "mb-3", style: { position: "relative", padding: "14px 14px 12px 49px", background: STUDY_SKIN.paper, border: "1px solid " + (u._keep ? skin.accent : STUDY_SKIN.line), borderRadius: "5px 14px 14px 5px", boxShadow: "0 6px 16px " + STUDY_SKIN.shadow } },
              h("span", { style: { position: "absolute", left: 12, top: 12, width: 25, height: 28, display: "flex", alignItems: "center", justifyContent: "center", background: skin.soft, borderBottom: "3px solid " + skin.accent, fontFamily: F_DISPLAY, fontSize: "calc(14px * var(--app-fs, 1))", color: skin.accent } }, i + 1),
              editing
                ? h("div", null,
                    h("input", { "data-wk": "studyinput", value: u.title || "", onChange: function (e) { setUnit(i, { title: e.target.value }); }, placeholder: "这一小节叫什么", style: Object.assign({}, ed, { marginTop: 0, fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))" }) }),
                    h("textarea", { "data-wk": "studyinput", value: (u.objectives || []).join("\n"), rows: 2, placeholder: "目标，一行一条",
                      onChange: function (e) { setUnit(i, { objectives: e.target.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean) }); }, style: ed }),
                    h("textarea", { "data-wk": "studyinput", value: (u.grammar || []).map(function (g) { return g.label; }).join("\n"), rows: 3, placeholder: "要点，一行一个",
                      onChange: function (e) {
                        const old = u.grammar || [];
                        const labels = e.target.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
                        // 原来就有的要点按名字认回来（id 和说明不变），新写的补一个 id
                        setUnit(i, { grammar: labels.map(function (lb, gi) { return old.find(function (g) { return g.label === lb; }) || { id: u.id + "__e" + gi + "_" + Date.now().toString(36), label: lb, note: "" }; }) });
                      }, style: ed }))
                : h("div", null,
                    h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(u.title) : u.title)),
                    (u.objectives || []).length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginTop: 5, lineHeight: 1.7 } }, "目标：" + u.objectives.join("；")) : null,
                    (u.grammar || []).length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 3, lineHeight: 1.7 } }, "要点：" + u.grammar.map(function (g) { return g.label; }).join("、")) : null),
              h("div", { className: "flex flex-wrap", style: { gap: 6, marginTop: 9 } },
                tool(editing ? "改好了" : "改一改", editing, function () { setEditIdx(editing ? -1 : i); }),
                tool(u._keep ? "📌 留着" : "留着", !!u._keep, function () { setUnit(i, { _keep: !u._keep }); }, { "aria-pressed": u._keep ? "true" : "false" }),
                tool("删掉", false, function () { dropUnit(i); })));
          }),
          h("button", { onClick: addUnit, className: "w-full active:opacity-60", style: { padding: "11px 0", marginBottom: 6, borderRadius: "5px 12px 12px 5px", border: "1px dashed " + STUDY_SKIN.line, background: "transparent", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, "＋ 自己加一小节"),
          h("div", { style: { margin: "4px 2px 0", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.6 } },
            "点「留着」的小节，换一版时原样留下，只重排其余的；自己改过、自己加的都算留着。")),
        h(StudyFooter, null, h("div", { className: "flex gap-3" },
          h("button", { onClick: generate, disabled: !!busy, className: "flex-1 py-3", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", border: "1px solid " + STUDY_SKIN.line, color: STUDY_SKIN.ink, borderRadius: "5px 12px 5px 5px" } }, busy ? "重排中…" : "换一张大纲"),
          h("button", { onClick: function () { confirm(draft); }, disabled: !!busy, className: "flex-1 py-3", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "5px 12px 5px 5px" } }, "装订并上课"))));
    }

    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "开一节课", en: cur.subject, mode: cur.mode, onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("section", { "data-wk": "studycard", style: { marginTop: 12, padding: "17px 16px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "4px solid " + skin.accent, borderRadius: "5px 16px 16px 5px", boxShadow: "0 9px 22px " + STUDY_SKIN.shadow } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, marginBottom: 8 } }, "下一节 · " + cur.subject),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.75, marginBottom: 18 } },
          "这门课：" + cur.subject + (cur.level ? "（" + cur.level + "）" : "") + "。点下面生成本节小大纲——会自动参考你之前几节学到哪、卡在哪，接着往下排。"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginBottom: 7 } }, "这节想侧重什么（可选）"),
        h("input", { "data-wk": "studyinput", value: focus, onChange: function (e) { return setFocus(e.target.value); }, placeholder: "留空=接着上次；或写：想多练听力", style: field }))),
      h(StudyFooter, null,
        h("button", { "data-wk": "block", onClick: generate, disabled: !!busy, className: "w-full py-3", style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px", opacity: busy ? 0.6 : 1 } },
          busy === "sum" ? "翻阅之前几节…" : busy === "draft" ? "正在排这张课页…" : "排本节大纲")));
  }

  // ---- 新建研究（costudy）：挑 1 角色 + 题目，直接开聊，无大纲无判定 ----
  function NewCostudy(props) {
    const [subject, setSubject] = useState("");
    const [pick, setPick] = useState(null);
    const skin = STUDY_MODE_SKIN.costudy;
    const field = { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "transparent", border: "none", borderBottom: "1px solid " + skin.accent, borderRadius: 0, padding: "10px 2px 8px", outline: "none", width: "100%" };
    function begin() {
      if (!subject.trim()) { props.toast("先填个题目"); return; }
      if (!pick) { props.toast("挑 1 个角色"); return; }
      props.onCreated({ subject: subject.trim(), charId: pick });
    }
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "铺一张研究纸", mode: "costudy", onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4 pb-6" },
        h("section", { "data-wk": "studycard", style: { marginTop: 12, padding: "18px 16px", background: STUDY_SKIN.paper, border: "1px dashed " + skin.accent + "88", borderRadius: "16px 5px 16px 5px", boxShadow: "0 9px 22px " + STUDY_SKIN.shadow } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, marginBottom: 7 } }, "研究什么"),
        h("input", { "data-wk": "studyinput", value: subject, onChange: function (e) { return setSubject(e.target.value); }, placeholder: "例：黑洞怎么蒸发 / 某本书的读法 / 一道难题…", style: field }),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 7, lineHeight: 1.65 } }, "不设大纲：你俩谁也不比谁更懂，边聊边攒线索、一起试错。"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, margin: "21px 0 8px" } }, "找谁一起"),
        h("div", { className: "flex flex-col gap-2" }, (props.characters || []).map(function (c) {
          const on = pick === c.id;
          return h("button", { key: c.id, onClick: function () { return setPick(on ? null : c.id); }, className: "flex items-center gap-3 p-2 active:opacity-70",
            style: { minHeight: 58, background: on ? skin.soft : STUDY_SKIN.paper2, border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), borderLeft: "3px solid " + (on ? skin.accent : "transparent"), borderRadius: "4px 12px 12px 4px", textAlign: "left", transform: on ? "translateX(3px)" : "none" } },
            h(Avatar, { character: c, size: 40, radius: 999 }),
            h("span", { className: "flex-1", style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, c.name),
            on ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: skin.accent } }, "同桌") : null);
        })))),
      h(StudyFooter, null,
        h("button", { "data-wk": "block", onClick: begin, className: "w-full py-3", style: { minHeight: 46, fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "12px 5px 12px 5px" } }, "把研究纸摊开")));
  }

  // 聊天主体
  function StudyThread(props) {
    const [sess, setSess] = useState(props.session);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [expand, setExpand] = useState(false);
    const [quizDrafts, setQuizDrafts] = useState({});
    const [quizConfidence, setQuizConfidence] = useState({});
    const scrollRef = useRef(null);
    const sessRef = useRef(props.session);
    // 重说（群里 2026-10-18「一起学能不能搞重roll」）：每轮让老师开口之前，把整本课页（对话、进度、大纲）照原样存一份；
    //   点「重说」就退回那一份再说一遍——这一轮出的题卡、讲义、记下的进度、换掉的材料一起退，不会记两次
    const rerollSnap = useRef(null);
    const [canReroll, setCanReroll] = useState(false);
    const tp = typeof useTtsPlayer === "function" ? useTtsPlayer() : null; // 台词朗读（懒合成，重听免费）
    useEffect(function () { sessRef.current = sess; }, [sess]);
    const [hoView, setHoView] = useState("");   // 正在看老师递来的哪一份
    // 这门课她传过的资料先读进来：拼提示词那一步是同步的，得在她开口之前就备好
    useEffect(function () { const c = sess.curriculum_id ? findCurriculum(sess.curriculum_id) : null; if (c) loadMaterials(c); }, [sess.id]);
    useEffect(function () {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, [sess.transcript.length, busy]);

    // 本节自足：outline+progress 都挂在 session 上（costudy 的 progress 是 running_summary）
    const outline = sess.outline || null;
    const units = (outline && outline.units) || [];
    const prog = sess.progress || {};
    const chars = (sess.character_ids || []).map(function (id) { return (props.characters || []).find(function (c) { return c.id === id; }); }).filter(Boolean);
    const teacher = sess.teacher_id ? chars.find(function (c) { return c.id === sess.teacher_id; }) : chars[0];
    const myFace = (props.profileFor && teacher ? props.profileFor(teacher.id) : null) || props.profile;   // 跟这位绑的那张面具
    const userName = (myFace && myFace.name) || "我";
    const ctx = { worldbook: props.worldbook, profile: myFace, characters: props.characters };
    function contextFor(char) {
      const recent = (sessRef.current.transcript || []).slice(-16).map(function (m) { return String(m.content || ""); }).join("\n");
      return Object.assign({}, ctx, studyCharCtx(props, char, [sessRef.current.subject, recent].filter(Boolean).join("\n")));
    }

    // 持久化：改 transcript / progress 后存库并回写列表
    function commit(next) {
      next = compactStudyTranscript(next, 80);
      next.updated_at = Date.now();
      setSess(next);
      sessRef.current = next;
      const all = loadSessions().map(function (s) { return s.id === next.id ? next : s; });
      saveSessions(all);
      props.onUpdated && props.onUpdated(next);
    }

    function pushEntry(entry) {
      const s = sessRef.current;
      const next = Object.assign({}, s, { transcript: s.transcript.concat([entry]) });
      commit(next);
      return next;
    }
    function patchHandout(id, patch) {
      const s = sessRef.current;
      commit(Object.assign({}, s, { transcript: s.transcript.map(function (m) { return m.id === id && m.handout ? Object.assign({}, m, { handout: Object.assign({}, m.handout, patch) }) : m; }) }));
    }
    // 老师说要给的那份东西：卡先落下（写着「正在写」），正文另一枪写完再填进去
    async function writeHandout(id, char, role) {
      const m = (sessRef.current.transcript || []).find(function (x) { return x.id === id; });
      if (!m || !m.handout) return;
      patchHandout(id, { status: "writing", err: "" });
      try {
        const body = await genHandout(props.active, sessRef.current, char, contextFor(char), role, m.handout);
        patchHandout(id, { status: "done", body: body, chars: body.length });
      } catch (e) {
        patchHandout(id, { status: "failed", err: String((e && e.message) || "没写成").slice(0, 200) });
      }
    }

    async function refreshCostudySummary() {
      const snapshot = sessRef.current;
      const buffer = snapshot.progress && snapshot.progress.summary_buffer;
      if (snapshot.mode !== "costudy" || !Array.isArray(buffer) || !buffer.length) return;
      const used = new Set(buffer.map(function (m) { return String(m.id || ""); }));
      try {
        const summary = await summarizeCostudyContext(props.bgActive || props.active, snapshot, ctx);
        const latest = sessRef.current;
        const progress = Object.assign({}, latest.progress || {});
        progress.running_summary = summary;
        progress.summary_buffer = (progress.summary_buffer || []).filter(function (m) { return !used.has(String(m.id || "")); });
        commit(Object.assign({}, latest, { progress: progress }));
      } catch (e) {
        // 摘要失败时缓冲原样保留并继续注入 prompt；宁可稍长，也绝不静默丢研究上下文。
      }
    }

    function lastUserEntry() {
      const before = sessRef.current;
      return (before.transcript || []).length && before.transcript[before.transcript.length - 1].role === "user"
        ? before.transcript[before.transcript.length - 1] : null;
    }
    async function pushSays(char, says) {
      for (let i = 0; i < says.length; i++) {
        if (i > 0) await new Promise(function (r) { return setTimeout(r, 400); });
        pushEntry({ id: "c_" + Date.now() + "_" + i, role: "char", speakerId: char.id, name: char.name, content: says[i], ts: Date.now() });
        playVoice(char, says[i]);
      }
    }
    // 三人课堂：一次生成写两个人，按先后落泡；题卡/证据只挂老师名下
    async function runNv1(teacher, peer, teacherRole, focusChar) {
      const answerEntry = lastUserEntry();
      const res = await genNv1Turn(props.active, sessRef.current, teacher, peer, contextFor(teacher), contextFor(peer), teacherRole, focusChar ? focusChar.name : "");
      for (let k = 0; k < res.turns.length; k++) {
        if (k > 0) await new Promise(function (r) { return setTimeout(r, 400); });
        await pushSays(res.turns[k].char, res.turns[k].says);
      }
      await applyTeacherExtras(teacher, teacherRole, res, answerEntry);
    }
    async function runChar(char, role) {
      const answerEntry = lastUserEntry();
      const res = await genTurn(props.active, sessRef.current, char, contextFor(char), role);
      const says = (res && res.says) || [];
      if (res && res.board) {
        const cur = sessRef.current;
        commit(Object.assign({}, cur, { progress: Object.assign({}, cur.progress || {}, { board: res.board }) }));
      }
      await pushSays(char, says);
      await applyTeacherExtras(char, role, res, answerEntry);
    }
    async function applyTeacherExtras(char, role, res, answerEntry) {
      if (res && res.quiz) {
        const current = sessRef.current;
        const pendingExit = current.progress && current.progress.exit_ticket;
        const bindingExit = pendingExit && pendingExit.status === "awaiting_answer" && !pendingExit.quizId;
        const allowed = allowedQuizPointIds(units, current.progress, bindingExit);
        if (allowed.includes(res.quiz.pointId)) {
          const quizId = "q_" + Date.now();
          const nextProgress = Object.assign({}, current.progress || {});
          if (bindingExit) nextProgress.exit_ticket = Object.assign({}, pendingExit, { quizId: quizId, pointId: res.quiz.pointId });
          commit(Object.assign({}, current, {
            transcript: (current.transcript || []).concat([{ id: quizId, role: "char", speakerId: char.id, name: char.name,
              content: res.quiz.prompt, quiz: res.quiz, ts: Date.now() }]),
            progress: nextProgress
          }));
        } else {
          // 真越界也不许无声吞卡——老师嘴上说了「做做这道题」，屏幕上必须有东西；降级成普通文字，不带 quiz 结构不记证据
          pushEntry({ id: "q_" + Date.now(), role: "char", speakerId: char.id, name: char.name,
            content: res.quiz.prompt, ts: Date.now() });
        }
      }
      if (res && res.handout && role !== "nv1-peer") {
        const hoId = "ho_" + Date.now();
        pushEntry({ id: hoId, role: "char", speakerId: char.id, name: char.name, ts: Date.now(),
          content: "（递给你一份" + res.handout.kind + "《" + res.handout.title + "》）", handout: Object.assign({ status: "writing" }, res.handout) });
        writeHandout(hoId, char, role);   // 不等它：这一轮的话先说完，讲义写好了自己填进卡里
      }
      // 老师只能把用户刚刚真实作答的表现记成证据；任何模型信号都不能自动推进小节。
      if (units.length && (role === "teach" || role === "nv1-teacher")) recordEvidence(res && res.evidence, answerEntry);
      if (units.length && (role === "teach" || role === "nv1-teacher") && res && res.unitSwap) swapUnitMaterial(res.unitSwap);
      if (sessRef.current.mode === "costudy") await refreshCostudySummary();
    }

    function swapUnitMaterial(sw) {
      const s = sessRef.current, ol = s.outline;
      if (!ol || !Array.isArray(ol.units)) return;
      const cur = (s.progress || {}).current_unit || (ol.units[0] && ol.units[0].id);
      const next = ol.units.map(function (u) {
        if (u.id !== cur) return u;
        return Object.assign({}, u, sw.material ? { material: sw.material } : {}, sw.vocab.length ? { vocab: sw.vocab } : {});
      });
      commit(Object.assign({}, s, { outline: Object.assign({}, ol, { units: next }) }));
    }
    function recordEvidence(raw, answerEntry) {
      if (!raw || !answerEntry || answerEntry.studyAction) return;
      const s = sessRef.current;
      const cp = Object.assign({ completed: [], mastery: {}, evidence: [], mistakes: [] }, s.progress);
      const cu = units.find(function (u) { return u.id === cp.current_unit; });
      const pointIds = (cu && cu.grammar || []).map(function (g) { return String(g.id); });
      const pointId = String(raw.point_id || raw.pointId || "");
      const result = ["correct", "partial", "incorrect"].includes(raw.result) ? raw.result : "";
      const support = ["none", "hinted", "guided"].includes(raw.support) ? raw.support : "";
      if (!pointId || !pointIds.includes(pointId) || !result || !support) return;
      const key = answerEntry.id + ":" + pointId;
      if ((cp.evidence || []).some(function (e) { return e.key === key; })) return;
      const level = result === "correct" ? (support === "none" ? 2 : 1) : (result === "partial" ? 1 : 0);
      // 掌握度以最近一次真实表现为准；答错可以降级，不能被历史高分永久遮住。
      cp.mastery = Object.assign({}, cp.mastery, { [pointId]: level });
      cp.evidence = (cp.evidence || []).concat([{
        key: key, pointId: pointId, userEntryId: answerEntry.id,
        result: result, support: support, level: level,
        note: String(raw.note || "").slice(0, 180), ts: Date.now()
      }]).slice(-80);
      if (level <= 1) {
        cp.mistakes = (cp.mistakes || []).concat([{
          id: "mist_" + Date.now(), pointId: pointId, userEntryId: answerEntry.id,
          note: String(raw.note || "还需要再练").slice(0, 180), resolved: false, ts: Date.now()
        }]).slice(-50);
      } else {
        cp.mistakes = (cp.mistakes || []).map(function (m) {
          return m.pointId === pointId && !m.resolved ? Object.assign({}, m, { resolved: true, resolvedTs: Date.now() }) : m;
        });
      }
      cp.review_queue = Object.keys(cp.mastery).filter(function (k) { return cp.mastery[k] <= 1; });
      commit(Object.assign({}, s, { progress: cp }));
    }

    // 发图：跟文字一样只入对话、不自动叫人——她可以先发图再补一句「这道哪里错了」，再点让老师回复。
    // 像素进图库（imgToVault），课页上只存 iv_ 引用；输入框里写着的那句顺手当图说明一起发。
    const photoRef = useRef(null);
    async function sendPhoto(file) {
      if (!file) return;
      if (!isImgFile(file)) {
        try { const txt = input.trim(); const e = await studyDocEntry(file, txt, sess.curriculum_id && findCurriculum(sess.curriculum_id) ? sess.curriculum_id : null);
          setInput(""); pushEntry(Object.assign({ id: "u_" + Date.now(), role: "user", ts: Date.now() }, e)); }
        catch (err) { props.toast(String(err && err.message || "这份文件没读成")); }
        return;
      }
      try {
        const data = await resizeImageFile(file, 1600, 0.86);
        const ref = typeof imgToVault === "function" ? await imgToVault(data) : data;
        if (!ref) throw new Error("empty");
        const txt = input.trim();
        setInput("");
        pushEntry({ id: "u_" + Date.now(), role: "user", content: txt, imageRef: ref, ts: Date.now() });
      } catch (e) { props.toast("这张图没能放上去，换一张试试"); }
    }
    // 发送只入对话、不触发角色：用户可以连续补充几条，再手动让老师统一回复。
    function send() {
      const txt = input.trim();
      if (!txt) return;
      setInput("");
      pushEntry({ id: "u_" + Date.now(), role: "user", content: txt, ts: Date.now() });
    }

    async function submitQuiz(entry, value, confidence) {
      if (busy || !entry || !entry.quiz || entry.quiz.status === "correct") return;
      const answer = String(value == null ? "" : value).trim();
      if (!answer) { props.toast("先填答案"); return; }
      if (!["sure", "unsure", "guess"].includes(confidence)) { props.toast("提交前选一下你有多确定"); return; }
      setBusy(true);
      try {
        const grade = await gradeQuizAnswer(props.bgActive || props.active, entry.quiz, answer);
        if (grade.reviewFailed) {
          props.toast("这次没能完成语义复核，没有判错也没有改掌握度；稍后再试");
          return;
        }
        const now = Date.now();
        const s = sessRef.current;
        const attempts = entry.quiz.attempts || [];
        const hintsUsed = Number(entry.quiz.hintsUsed) || 0;
        const support = hintsUsed >= 3 ? "guided" : ((hintsUsed > 0 || attempts.length > 0) ? "hinted" : "none");
        const level = quizMasteryLevel(entry.quiz, grade.result, support, confidence, s.progress && s.progress.evidence);
        const attempt = { answer: answer, result: grade.result, feedback: grade.feedback, support: support, confidence: confidence, ts: now };
        const answerId = "u_qa_" + now;
        const nextTranscript = (s.transcript || []).map(function (m) {
          if (m.id !== entry.id) return m;
          return Object.assign({}, m, { quiz: Object.assign({}, m.quiz, {
            attempts: attempts.concat([attempt]), status: grade.result === "correct" ? "correct" : "open"
          }) });
        });
        const selected = entry.quiz.type === "choice"
          ? (entry.quiz.multi ? quizAnswerText(entry.quiz, answer) : ((entry.quiz.options || []).find(function (o) { return o.id === answer; }) || {}).label || answer)
          : (entry.quiz.type === "true_false" ? (answer === "true" ? "正确" : "错误") : answer);
        nextTranscript.push({ id: answerId, role: "user", studyAction: "quiz_answer", hidden: true,
          quizId: entry.id, quizPointId: entry.quiz.pointId, quizResult: grade.result,
          quizSupport: support, quizConfidence: confidence, quizLevel: level,
          content: "（答题卡作答｜题目：" + entry.quiz.prompt + "｜我的答案：" + selected + "｜自信：" + confidence + "｜判定：" + grade.result + "）", ts: now });

        const cp = Object.assign({ completed: [], mastery: {}, review_queue: [], evidence: [], mistakes: [] }, s.progress);
        const pointId = entry.quiz.pointId;
        cp.mastery = Object.assign({}, cp.mastery, { [pointId]: level });
        cp.evidence = (cp.evidence || []).concat([{
          key: entry.id + ":" + (attempts.length + 1), pointId: pointId, userEntryId: answerId,
          quizId: entry.id, quizType: entry.quiz.type, result: grade.result, support: support, confidence: confidence, level: level,
          note: grade.feedback, ts: now
        }]).slice(-80);
        if (level <= 1) {
          cp.mistakes = (cp.mistakes || []).concat([{
            id: "mist_" + now, pointId: pointId, userEntryId: answerId, quizId: entry.id,
            note: (grade.result === "incorrect" && confidence === "sure" ? "高置信误解：" : "") + (grade.feedback || "需要再练"), resolved: false, ts: now
          }]).slice(-50);
        } else {
          cp.mistakes = (cp.mistakes || []).map(function (m) {
            return m.pointId === pointId && !m.resolved ? Object.assign({}, m, { resolved: true, resolvedTs: now }) : m;
          });
        }
        cp.review_queue = Object.keys(cp.mastery).filter(function (k) { return cp.mastery[k] <= 1; });
        commit(Object.assign({}, s, { transcript: nextTranscript, progress: cp }));
        updateCurriculumReview(s.curriculum_id, s, entry.quiz, { result: grade.result, support: support, confidence: confidence, ts: now, answer: selected });
        setQuizDrafts(function (old) { return Object.assign({}, old, { [entry.id]: "" }); });
        setQuizConfidence(function (old) { return Object.assign({}, old, { [entry.id]: "" }); });
        props.toast(grade.result === "correct" ? "答对了，已记成学习证据" : (grade.result === "partial" ? "基本方向对，再修一下" : "这题还不对，已经放进薄弱点"));
      } finally { setBusy(false); }
    }

    function revealQuizHint(entry) {
      if (busy || !entry || !entry.quiz || entry.quiz.status === "correct") return;
      const hints = entry.quiz.hints || [];
      const used = Number(entry.quiz.hintsUsed) || 0;
      if (!hints.length) { props.toast("这道题没有额外提示，先按自己的理解试试"); return; }
      if (used >= hints.length) { props.toast("提示已经全部给你啦"); return; }
      const s = sessRef.current;
      const nextTranscript = (s.transcript || []).map(function (m) {
        return m.id === entry.id ? Object.assign({}, m, { quiz: Object.assign({}, m.quiz, { hintsUsed: used + 1 }) }) : m;
      });
      commit(Object.assign({}, s, { transcript: nextTranscript }));
      props.toast("打开第 " + (used + 1) + " 级提示");
    }

    function startWarmup() {
      if (busy) return;
      const s = sessRef.current;
      const cp = Object.assign({ warmup_queue: [], warmup_started: false }, s.progress);
      const queue = (cp.warmup_queue || []).slice(0, 2);
      if (!queue.length || cp.warmup_started) return;
      const now = Date.now();
      const cards = queue.map(function (q, i) {
        return { id: "q_review_" + now + "_" + i, role: "char", speakerId: teacher && teacher.id,
          name: teacher && teacher.name || "老师", content: q.prompt,
          quiz: Object.assign({}, q, { attempts: [], hintsUsed: 0, status: "open", isReview: true }), ts: now + i };
      });
      cp.warmup_started = true;
      commit(Object.assign({}, s, { transcript: (s.transcript || []).concat(cards), progress: cp }));
      props.toast("先用 " + cards.length + " 道到期题热热身，再开始新内容");
    }

    // 抽一张题卡：一次只建立一张可追踪的题，答完想继续再抽，避免“三题计划”没有状态机却假装会续上。
    function quizMe() {
      if (busy) return;
      pushEntry({ id: "u_" + Date.now(), role: "user", content: "（抽一张可交互题卡考考我：只出 1 题，考当前小节已经讲过的内容，优先选我还不稳的要点。可以用单选、判断或填空；适合拼句时给可点选词块。先别公布答案。）", ts: Date.now() });
      setTimeout(function () { replyNow(); }, 60);
    }

    function reteach() {
      if (busy) return;
      pushEntry({ id: "u_" + Date.now(), role: "user", studyAction: "reteach",
        content: "这样我没听懂，换一种讲法。别只是换几个词：请换成例子、类比、图像化步骤或带我一起做，从你判断我真正卡住的地方重新来。", ts: Date.now() });
      setTimeout(function () { replyNow(); }, 60);
    }

    // 让角色回复（手动触发）：teach/costudy 单角色回复；nv1 走导演
    async function replyNow() {
      if (busy) return;
      if (!props.active) { props.toast("请先到设置配置 API"); return; }
      setBusy(true);
      try { rerollSnap.current = JSON.parse(JSON.stringify(sessRef.current)); } catch (e) { rerollSnap.current = null; }
      setCanReroll(false);
      try {
        if (sess.mode === "nv1") {
          const peer = chars.find(function (c) { return c.id !== (teacher && teacher.id); });
          const teacherRole = sess.teacher_id ? "nv1-teacher" : "costudy";
          if (teacher && peer) {
            // 模型导演：决定这一轮谁开口、什么顺序，再逐个 fire
            const dir = directNv1(props.active, sessRef.current, teacher, peer, ctx);
            await runNv1(teacher, peer, teacherRole, dir.named ? (dir.lead === "peer" ? peer : teacher) : null);
          } else if (teacher) {
            await runChar(teacher, teacherRole);
          }
        } else {
          await runChar(chars[0], sess.mode);
        }
        // 记下说完时有几条：她之后又发了话、点了别的，条数一变这颗就收起来，免得把她后来那句一起退掉
        setCanReroll(rerollSnap.current ? (sessRef.current.transcript || []).length : false);
      } catch (e) {
        props.toast("生成失败：" + (e.message || "重试"));
      } finally { setBusy(false); }
    }
    function rerollLast() {
      const snap = rerollSnap.current;
      if (busy || !snap || canReroll !== (sessRef.current.transcript || []).length) return;
      commit(snap);
      setCanReroll(false);
      setTimeout(function () { replyNow(); }, 60);
    }

    function hasExitAnswer(s, ticket) {
      return !!exitAnswerEntry(s, ticket);
    }

    async function startExitTicket() {
      const s = sessRef.current;
      const cp = Object.assign({ completed: [], mastery: {}, evidence: [], mistakes: [] }, s.progress);
      const cu = units.find(function (u) { return u.id === cp.current_unit; });
      if (!cu) return;
      const askedAt = Date.now();
      cp.exit_ticket = { status: "awaiting_answer", unitId: cu.id, askedAt: askedAt };
      commit(Object.assign({}, s, { progress: cp }));
      pushEntry({
        id: "u_" + Date.now(), role: "user", studyAction: "exit_request",
        content: "（【结课小测】请针对当前小节最核心、最好也是我还不稳的点，只发 1 张 fill_blank 主动回忆题卡，让我自己写出/拼出答案；不要用单选或判断。先不要公布答案，也不要替我回答。）", ts: askedAt
      });
      await replyNow();
      props.toast("先答完这道小测，再点“提交结课”");
    }

    async function checkpoint() {
      if (busy || !props.active) return;
      if (sess.mode === "costudy" || !units.length) return;
      const initial = sessRef.current;
      const initialTicket = initial.progress && initial.progress.exit_ticket;
      if (!initialTicket || initialTicket.status !== "awaiting_answer") {
        await startExitTicket();
        return;
      }
      if (!initialTicket.quizId) {
        props.toast("刚才没生成出合法题卡，正在重新出题");
        await startExitTicket();
        return;
      }
      if (!hasExitAnswer(initial, initialTicket)) {
        props.toast("先亲自回答老师刚出的结课小测");
        return;
      }
      setBusy(true);
      try {
        const s = sessRef.current;
        // 本节自足：结算写进本 session 的进度（跨 session 靠开新节时的摘要衔接，不写这里）
        const cp = Object.assign({ completed: [], mastery: {} }, s.progress);
        const cu = units.find(function (u) { return u.id === cp.current_unit; });
        const gate = unitCompletionGate(cu, cp, initialTicket, s.transcript);
        // 结课题已经独立答对、只是还有几个要点没单独练到：不再卡死（群里 2026-10-11：「答了 n 道题，老师都说亮绿灯了，系统卡着不让过」）——
        //   照样进下一节，没练到的那几个标进待复习，下次开课先复习它们
        if (!gate.passed && gate.exitPassed && gate.missing.length) {
          cp.review_queue = Array.from(new Set((cp.review_queue || []).concat(gate.missing)));
          gate.passed = true;
        }
        if (!gate.passed) {
          cp.exit_ticket = { status: "needs_retry", unitId: cp.current_unit, checkedAt: Date.now() };
          cp.notes = !gate.exitPassed ? "结课题还没有独立答对" : "仍有要点需要独立完成";
          commit(Object.assign({}, sessRef.current, { progress: cp }));
          props.toast(!gate.exitPassed
            ? "这张结课题还不能算独立掌握，练一下再测"
            : "还有 " + gate.missing.length + " 个要点缺少独立作答证据，先各练一题");
          return;
        }
        cp.exit_ticket = { status: "passed", unitId: cp.current_unit, checkedAt: Date.now() };
        const idx = units.findIndex(function (u) { return u.id === cp.current_unit; });
        if (!cp.completed.includes(cp.current_unit)) cp.completed = cp.completed.concat([cp.current_unit]);
        const nextU = units[idx + 1];
        if (nextU) {
          cp.current_unit = nextU.id;
          cp.exit_ticket = null;
          const weak = (cp.review_queue || []).length;
          props.toast("进入下一小节：" + nextU.title + (weak ? "（有 " + weak + " 个点标了待复习）" : ""));
        } else {
          props.toast("本节都学完啦 🎉 回课程可以开下一节");
        }
        const completedSession = Object.assign({}, sessRef.current, { progress: cp });
        commit(completedSession);
        if (!nextU && !cp.closing_note) {
          try {
            const note = await generateStudyNote(props.bgActive || props.active, completedSession, teacher, ctx);
            const latest = sessRef.current;
            const nextProgress = Object.assign({}, latest.progress, { closing_note: note });
            const summary = "本节做到：" + note.achieved + "；还需：" + note.weak + "；下次：" + note.next;
            const noteEntry = { id: "study_note_" + note.ts, role: "system", studyNote: note,
              content: summary, ts: note.ts };
            commit(Object.assign({}, latest, { progress: nextProgress,
              transcript: (latest.transcript || []).concat([noteEntry]), summary: summary, summaryTs: Date.now() }));
            if (latest.curriculum_id) pushCurriculumSummary(latest.curriculum_id, latest.id, summary);
            props.toast((teacher && teacher.name || "老师") + " 给你留了一张课后小纸条");
          } catch (e) {
            props.toast("本节已完成；课后小纸条这次没写出来，不影响进度");
          }
        }
      } catch (e) {
        props.toast("出错了：" + (e.message || "重试"));
      } finally { setBusy(false); }
    }

    // 退回上一小节：current_unit 回上一小节，并从「已完成」移除（重新学）
    function prevUnit() {
      if (busy || !units.length) return;
      const s = sessRef.current;
      const cp = Object.assign({ completed: [] }, s.progress);
      const idx = units.findIndex(function (u) { return u.id === cp.current_unit; });
      if (idx <= 0) { props.toast("已经是第一小节了"); return; }
      const prev = units[idx - 1];
      cp.current_unit = prev.id;
      cp.completed = (cp.completed || []).filter(function (x) { return x !== prev.id; });
      commit(Object.assign({}, s, { progress: cp }));
      props.toast("退回上一小节：" + prev.title);
    }

    // 顶栏
    const accent = modeColor(sess.mode);
    const unit = units.length ? units.find(function (u) { return u.id === prog.current_unit; }) : null;
    const topBar = sess.mode === "costudy"
      ? h("div", { "data-wk": "studycard", className: "shrink-0 px-4 py-2", style: { background: STUDY_SKIN.paper, borderBottom: "1px dashed " + accent + "66" } },
          // 研究笔记板：收着只露「现在在研究什么」，点开看猜测／已确认／还没解决
          h("button", { onClick: function () { return setExpand(!expand); }, className: "w-full text-left active:opacity-70", style: { minHeight: 40, display: "block" } },
            h("div", { style: { paddingLeft: 10, borderLeft: "3px solid " + accent, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.6 } },
              "研究笔记 · " + ((sess.progress && sess.progress.board && sess.progress.board.question)
                || (sess.progress && sess.progress.running_summary ? sess.progress.running_summary.slice(0, 60) : "还在起步，边聊边攒线索"))
              + (sess.progress && sess.progress.board ? (expand ? "  ▴" : "  ▾") : ""))),
          expand && sess.progress && sess.progress.board ? h("div", { style: { padding: "6px 0 4px 13px", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.7, whiteSpace: "pre-wrap", maxHeight: "40vh", overflowY: "auto" } },
            boardText(sess.progress.board)) : null)
      : h("div", { "data-wk": "studycard", className: "shrink-0 px-4 py-2", style: { background: STUDY_SKIN.paper, borderBottom: "1px solid " + STUDY_SKIN.line } },
          h("button", { onClick: function () { return setExpand(!expand); }, className: "w-full flex items-center gap-2 active:opacity-70", style: { minHeight: 32 } },
            h("div", { "data-wk": "studycard", className: "flex-1", style: { height: 7, padding: 1, background: STUDY_SKIN.paper2, border: "1px solid " + STUDY_SKIN.line, borderRadius: 2, overflow: "hidden" } },
              h("div", { "data-wk": "block", style: { height: "100%", width: (studyProgressRatio(units, prog) * 100) + "%", background: accent, borderRadius: 1 } })),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog } },
              (unit ? unit.title : "本节") + " " + ((prog.completed || []).length) + "/" + (units.length || "?"))),
          expand && unit ? h("div", { className: "mt-2 flex flex-wrap gap-1.5" }, (unit.grammar || []).map(function (g) {
            const lv = (prog.mastery || {})[g.id];
            const col = lv >= 2 ? "#4a9e5c" : lv === 1 ? "#d6a53a" : "#cf5b4e";
            return h("span", { key: g.id, style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.paper, background: col, borderRadius: 3, padding: "2px 7px" } }, g.label);
          })) : null);

    const lessonTools = sess.mode === "costudy" ? null : h("div", { className: "shrink-0 grid grid-cols-3 gap-2 px-4 py-2", style: { background: studyPaperA(.9), borderBottom: "1px solid " + STUDY_SKIN.line } },
      h("button", { onClick: prevUnit, disabled: busy || !units.length || (units.findIndex(function (u) { return u.id === prog.current_unit; }) <= 0), className: "active:opacity-60 disabled:opacity-30", style: { minHeight: 42, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.sub, background: STUDY_SKIN.paper2, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 4px 4px" } }, "← 上一小节"),
      h("button", { "data-wk": "block", onClick: quizMe, disabled: busy, className: "active:opacity-60 disabled:opacity-30", style: { minHeight: 42, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderTop: "3px solid " + accent, borderRadius: "4px 10px 4px 4px" } }, "抽一张题卡"),
      h("button", { "data-wk": "block", onClick: checkpoint, disabled: busy, className: "active:opacity-60", style: { minHeight: 42, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: accent, background: studyModeSkin(sess.mode).soft, border: "1px solid " + accent + "66", borderRadius: "4px 10px 4px 4px" } },
        prog.exit_ticket && prog.exit_ticket.status === "awaiting_answer"
          ? (hasExitAnswer(sess, prog.exit_ticket) ? "提交结课" : "先答小测")
          : (prog.exit_ticket && prog.exit_ticket.status === "needs_retry" ? "再测一次" : "结课小测")));

    function handoutCard(m) {
      const ho = m.handout, done = ho.status === "done", failed = ho.status === "failed";
      const who = (props.characters || []).find(function (c) { return c.id === m.speakerId; }) || { id: m.speakerId, name: m.name };
      const role = sess.mode === "costudy" ? "costudy" : sess.mode === "nv1" ? "nv1-teacher" : "teach";
      return h("button", { onClick: function () { if (done) setHoView(m.id); else if (failed) writeHandout(m.id, who, role); },
        className: "flex items-center active:opacity-80", style: { gap: 11, width: 260, maxWidth: "100%", textAlign: "left", padding: "12px 13px", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 13px 13px 4px", borderLeft: "3px solid " + accent, boxShadow: "0 4px 12px " + STUDY_SKIN.shadow } },
        h("span", { style: { width: 34, height: 42, flexShrink: 0, borderRadius: "3px 10px 3px 3px", background: accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", display: "flex", alignItems: "center", justifyContent: "center" } }, ho.kind),
        h("span", { style: { flex: 1, minWidth: 0 } },
          h("span", { style: { display: "block", fontFamily: F_DISPLAY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (typeof transShow === "function" ? transShow(ho.title) : ho.title)),
          h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: failed ? STUDY_SKIN.red : STUDY_SKIN.fog, marginTop: 3 } },
            done ? (ho.chars || (ho.body || "").length) + " 字 · 点开看" : failed ? "没写成，点一下再写" : "正在写…")));
    }
    function quizCard(m) {
      const q = m.quiz;
      const attempts = q.attempts || [];
      const last = attempts[attempts.length - 1];
      const solved = q.status === "correct";
      const draft = quizDrafts[m.id] || "";
      const confidence = quizConfidence[m.id] || "";
      const hints = q.hints || [];
      const hintsUsed = Math.min(Number(q.hintsUsed) || 0, hints.length);
      const baseButton = { minHeight: 42, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper2,
        border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 10px 4px", padding: "9px 10px", textAlign: "left" };
      let answerUI;
      if (q.type === "choice") {
        answerUI = h("div", { className: "flex flex-col gap-2" }, (q.options || []).map(function (o) {
          const on = q.multi ? String(draft).split(",").includes(o.id) : draft === o.id;
          return h("button", { key: o.id, disabled: busy || solved, onClick: function () { setQuizDrafts(function (old) { return Object.assign({}, old, { [m.id]: q.multi ? quizMultiToggle(old[m.id], o.id) : o.id }); }); },
            className: "active:opacity-70 disabled:opacity-60", style: Object.assign({}, baseButton, on ? { borderColor: accent, background: accent + "12" } : {}) },
            h("span", { style: { color: accent, marginRight: 7 } }, o.id), o.label);
        }));
      } else if (q.type === "true_false") {
        answerUI = h("div", { className: "grid grid-cols-2 gap-2" },
          h("button", { disabled: busy || solved, onClick: function () { setQuizDrafts(function (old) { return Object.assign({}, old, { [m.id]: "true" }); }); }, className: "active:opacity-70 disabled:opacity-60", style: Object.assign({}, baseButton, { textAlign: "center" }, draft === "true" ? { borderColor: accent, background: accent + "12" } : {}) }, "正确"),
          h("button", { disabled: busy || solved, onClick: function () { setQuizDrafts(function (old) { return Object.assign({}, old, { [m.id]: "false" }); }); }, className: "active:opacity-70 disabled:opacity-60", style: Object.assign({}, baseButton, { textAlign: "center" }, draft === "false" ? { borderColor: accent, background: accent + "12" } : {}) }, "错误"));
      } else {
        const bank = q.wordBank || [];
        answerUI = h("div", null,
          h("input", { "data-wk": "studyinput", value: draft, disabled: busy || solved, onChange: function (e) { setQuizDrafts(function (old) { return Object.assign({}, old, { [m.id]: e.target.value }); }); },
            placeholder: bank.length ? "点词块拼答案，也可以直接输入…" : "填入答案…", style: { width: "100%", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper2, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 10px 4px", padding: "9px 10px" } }),
          bank.length ? h("div", { className: "flex flex-wrap gap-1.5", style: { marginTop: 8 } },
            bank.map(function (token, i) {
              return h("button", { key: i + ":" + token, disabled: busy || solved, onClick: function () {
                setQuizDrafts(function (old) {
                  const before = String(old[m.id] || "").trim();
                  return Object.assign({}, old, { [m.id]: before ? before + " " + token : token });
                });
              }, className: "active:opacity-65 disabled:opacity-45", style: { minHeight: 36, padding: "6px 10px", fontFamily: F_BODY,
                fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent, background: STUDY_SKIN.paper, border: "1px solid " + accent + "66", borderRadius: "4px 10px 4px 4px" } }, token);
            }),
            draft ? h("button", { onClick: function () { setQuizDrafts(function (old) { return Object.assign({}, old, { [m.id]: "" }); }); },
              className: "active:opacity-65", style: { minHeight: 36, padding: "6px 9px", fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))",
                color: STUDY_SKIN.fog, border: "1px dashed " + STUDY_SKIN.line, borderRadius: 8 } }, "重新拼") : null) : null);
      }
      return h("div", { "data-wk": "block", style: { position: "relative", width: "min(100%, 430px)", background: "repeating-linear-gradient(to bottom," + STUDY_SKIN.paper + " 0," + STUDY_SKIN.paper + " 27px,rgba(92,112,126,.10) 28px)", border: "1px solid " + accent + "66", borderTop: "4px solid " + accent, borderRadius: "4px 14px 14px 4px", padding: "13px 13px 14px", boxShadow: "0 7px 18px " + STUDY_SKIN.shadow } },
        h("div", { className: "flex items-center justify-between", style: { marginBottom: 8 } },
          h("span", { style: { fontFamily: "'Archivo',sans-serif", fontSize: "calc(9px * var(--app-fs, 1))", letterSpacing: ".15em", color: accent } }, "小测 · " + (q.type === "choice" ? (q.multi ? "多选" : "单选") : q.type === "true_false" ? "判断" : "填空")),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, attempts.length ? "已答 " + attempts.length + " 次" : "未作答")),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.7, color: STUDY_SKIN.ink, marginBottom: 11, whiteSpace: "pre-wrap" } }, q.prompt),
        answerUI,
        !solved ? h("div", { style: { marginTop: 9 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginBottom: 5 } }, "提交前，在卷角上标一下把握："),
          h("div", { className: "grid grid-cols-3 gap-1.5" }, [["sure", "很确定"], ["unsure", "有点犹豫"], ["guess", "我在猜"]].map(function (x) {
            const on = confidence === x[0];
            return h("button", { key: x[0], disabled: busy, onClick: function () { setQuizConfidence(function (old) { return Object.assign({}, old, { [m.id]: x[0] }); }); },
              className: "active:opacity-70 disabled:opacity-50", style: { minHeight: 40, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: on ? STUDY_SKIN.paper : STUDY_SKIN.fog,
                background: on ? accent : STUDY_SKIN.paper2, border: "1px solid " + (on ? accent : STUDY_SKIN.line), borderRadius: "4px 9px 4px 4px", padding: "6px 3px", transform: on ? "translateY(-2px)" : "none" } }, x[1]);
          })),
          h("button", { disabled: busy || !String(draft).trim() || !confidence, onClick: function () { submitQuiz(m, draft, confidence); },
            className: "w-full active:opacity-70 disabled:opacity-40", style: { marginTop: 7, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))",
              color: STUDY_SKIN.paper, background: accent, borderRadius: "4px 10px 4px 4px", padding: "9px 0" } }, busy ? "判定中…" : "交这张题卡")) : null,
        hintsUsed ? h("div", { "data-wk": "block", style: { marginTop: 9, padding: "8px 9px", background: accent + "0d", borderRadius: 8 } },
          hints.slice(0, hintsUsed).map(function (hint, i) {
            return h("div", { key: i, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.fog,
              marginTop: i ? 5 : 0 } }, "提示 " + (i + 1) + "：" + hint);
          })) : null,
        !solved && hints.length ? h("button", { disabled: busy || hintsUsed >= hints.length, onClick: function () { revealQuizHint(m); },
          className: "active:opacity-70 disabled:opacity-40", style: { marginTop: 8, fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))",
            color: accent, border: "1px solid " + accent + "66", borderRadius: 8, padding: "5px 9px" } },
          hintsUsed >= hints.length ? "提示已全部展开" : "给我一点提示 · " + hintsUsed + "/" + hints.length) : null,
        last ? h("div", { style: { marginTop: 9, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", lineHeight: 1.6,
          color: last.result === "correct" ? "#4a9e5c" : last.result === "partial" ? "#b18428" : "#c45353" } },
          (last.result === "correct" ? "✓ " : last.result === "partial" ? "△ " : "× ") + last.feedback) : null,
        solved && q.explanation ? h("div", { style: { marginTop: 7, paddingTop: 7, borderTop: "1px solid " + STUDY_SKIN.line,
          fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", lineHeight: 1.6, color: STUDY_SKIN.fog } }, (typeof transShow === "function" ? transShow(q.explanation) : q.explanation)) : null);
    }

    // 气泡渲染
    const bubbles = sess.transcript.map(function (m) {
      if (m.hidden) return null;
      if (m.studyNote) {
        const n = m.studyNote;
        return h("div", { "data-wk": "block", key: m.id, className: "my-4", style: { position: "relative", background: STUDY_SKIN.paper, border: "1px solid " + accent + "66", borderTop: "4px solid " + accent, borderRadius: "4px 14px 14px 4px", padding: 14, boxShadow: "0 7px 18px " + STUDY_SKIN.shadow, transform: "rotate(-.2deg)" } },
          h("div", { className: "flex items-center justify-between", style: { marginBottom: 9 } },
            h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, "课后批注页"),
            h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, n.authorName || "老师")),
          [["今天做到", n.achieved], ["做得好的", n.strength], ["还没稳的", n.weak], ["下次先做", n.next]].map(function (x) {
            return h("div", { key: x[0], style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.65, marginTop: 4 } },
              h("span", { style: { color: STUDY_SKIN.fog } }, x[0] + "："), x[1]);
          }),
          h("div", { style: { marginTop: 10, paddingTop: 9, borderTop: "1px solid " + STUDY_SKIN.line,
            fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: accent, lineHeight: 1.7, whiteSpace: "pre-wrap" } }, transShow(n.note)));
      }
      if (m.role === "user") {
        return h("div", { key: m.id, className: "flex justify-end mb-2" },
          h("div", { style: { maxWidth: "78%", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 } },
            m.imageRef ? h("img", { src: typeof resolveImg === "function" ? resolveImg(m.imageRef) : m.imageRef, alt: "你发的图", style: { display: "block", maxWidth: "100%", maxHeight: 260, borderRadius: 10, border: "1px solid " + STUDY_SKIN.line, objectFit: "contain", background: STUDY_SKIN.paper } }) : null,
            (m.content || !m.imageRef) ? h("div", { "data-wk": "block", style: { background: accent, color: STUDY_SKIN.paper, borderRadius: "12px 12px 3px 12px", padding: "9px 12px", boxShadow: "0 4px 10px " + accent + "24", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6, whiteSpace: "pre-wrap" } }, docShow(m, "content")) : null));
      }
      const isTeacher = !teacher || m.speakerId === teacher.id;
      const char = chars.find(function (c) { return c.id === m.speakerId; });
      const indent = sess.mode === "nv1" && !isTeacher;
      return h("div", { key: m.id, className: "flex items-start gap-2 mb-2", style: indent ? { paddingLeft: 22 } : null },
        h(Avatar, { character: char, size: 30, radius: 999 }),
        h("div", { className: "min-w-0" },
          (sess.mode === "nv1" || (char && char.voiceId && typeof ttsReady === "function" && ttsReady())) ? h("div", { className: "flex items-center gap-1", style: { marginBottom: 2 } },
            sess.mode === "nv1" ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog } }, m.name + (isTeacher ? "（老师）" : "（同学）")) : null,
            (tp && typeof TtsDot === "function") ? h(TtsDot, { k: "st" + m.id, text: isVoice(m.content) ? m.content.slice(VOICE_PRE.length) : (function (x) { const b = typeof splitBilingual === "function" ? splitBilingual(x, false) : null; return b ? b.text : x; })(m.content), spk: char, tp: tp }) : null) : null,
          m.handout ? handoutCard(m) : m.quiz ? quizCard(m) : h("div", { "data-wk": "block", style: { display: "inline-block", maxWidth: "100%", background: indent ? STUDY_MODE_SKIN.costudy.soft : STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderLeft: "3px solid " + (indent ? STUDY_MODE_SKIN.costudy.accent : accent), color: STUDY_SKIN.ink, borderRadius: "4px 13px 13px 4px", padding: "9px 12px", boxShadow: "0 4px 12px " + STUDY_SKIN.shadow, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6, whiteSpace: "pre-wrap", cursor: isVoice(m.content) ? "pointer" : undefined },
            onClick: isVoice(m.content) ? function () { playVoice(char, m.content); } : undefined },
            // 外语那几泡也给「译」，带了「原文 | 中文」的直接挂上中文（跟聊天同一个 TransText）
            (!isVoice(m.content) && typeof TransText === "function") ? h(TransText, { text: m.content, ink: STUDY_SKIN.ink }) : voiceShow(m.content))));
    });

    const hoEntry = hoView ? (sess.transcript || []).find(function (m) { return m.id === hoView && m.handout && m.handout.status === "done"; }) : null;
    if (hoEntry) return h(HandoutPage, { entry: hoEntry, mode: sess.mode, curId: sess.curriculum_id || null, toast: props.toast, active: props.bgActive || props.active, teacher: teacher,
      onKept: function (id) { patchHandout(id, { kept: true }); }, onBack: function () { setHoView(""); } });
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: sess.subject, en: modeTag(sess.mode), mode: sess.mode, onBack: props.onBack,
        // 从课上直接进剧情闯关（她 2026-11-28）：从眼下这一小节开打
        right: props.onQuest && sess.curriculum_id && ((sess.outline && sess.outline.units) || []).length ? h("button", { "data-wk": "threadquest", onClick: function () { props.onQuest(sess); }, className: "active:opacity-70",
          style: { padding: "4px 10px", borderRadius: 999, border: "1px solid " + accent, color: accent, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))" } }, "闯关") : undefined }),
      topBar,
      lessonTools,
      h("div", { ref: scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 py-3", style: { background: "repeating-linear-gradient(to bottom," + studyPaperA(.72) + " 0," + studyPaperA(.72) + " 31px,rgba(92,112,126,.10) 32px)" } },
        bubbles.length === 0
          ? h("div", { className: "flex flex-col items-center gap-3", style: { marginTop: 30 } },
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, textAlign: "center", lineHeight: 1.8 } },
                (prog.warmup_queue || []).length && !prog.warmup_started
                  ? "有 " + (prog.warmup_queue || []).length + " 个知识点到复习时间了。先看看今天还记不记得。"
                  : "开始吧——先说几句，或直接让 " + (teacher ? teacher.name : "对方") + " 开个头"),
              (prog.warmup_queue || []).length && !prog.warmup_started
                ? h("button", { onClick: startWarmup, disabled: busy, className: "px-4 py-2 active:opacity-70",
                    style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", background: accent, color: STUDY_SKIN.paper, borderRadius: "4px 10px 4px 4px" } }, "先做课前热身")
                : h("button", { "data-wk": "block", onClick: replyNow, disabled: busy, className: "px-4 py-2 active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", background: accent, color: STUDY_SKIN.paper, borderRadius: "4px 10px 4px 4px" } }, busy ? "…" : "请 " + (teacher ? teacher.name : "对方") + " 写下开场"))
          : bubbles,
        busy ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "4px 2px" } }, "正在翻课页…") : null),
      h("div", { className: "shrink-0", style: { borderTop: "1px solid " + STUDY_SKIN.line, background: studyPaperA(.97) } },
        bubbles.length ? h("div", { className: "px-4 pt-2 flex gap-2" },
          canReroll && !busy && canReroll === (sess.transcript || []).length ? h("button", { "data-wk": "studyreroll", onClick: rerollLast, className: "active:opacity-70",
            style: { flex: "0 0 auto", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, border: "1px solid " + STUDY_SKIN.line, borderRadius: "4px 10px 4px 4px", padding: "8px 11px" } }, "↻ 重说") : null,
          sess.mode !== "costudy" ? h("button", { onClick: reteach, disabled: busy, className: "active:opacity-70 disabled:opacity-40",
            style: { flex: "0 0 auto", fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: accent, border: "1px solid " + accent, borderRadius: "4px 10px 4px 4px", padding: "8px 11px" } }, "换种讲法") : null,
          h("button", { "data-wk": "block", onClick: replyNow, disabled: busy, className: "flex-1 active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", background: busy ? STUDY_SKIN.line : accent, color: STUDY_SKIN.paper, borderRadius: "4px 10px 4px 4px", padding: "8px 0", opacity: busy ? 0.8 : 1 } },
            busy ? "生成中…" : (sess.mode === "nv1" ? "让 " + (teacher ? teacher.name : "老师") + " / 同学接话" : "让 " + (chars[0] ? chars[0].name : "对方") + " 回复"))) : null,
        h("div", { className: "px-4 pt-3 flex items-end gap-2", style: { paddingBottom: COMPOSER_PAD_BOTTOM } },
          h("button", { onClick: function () { photoRef.current && photoRef.current.click(); }, "aria-label": "发图片或文件", className: "shrink-0 active:opacity-70",
            style: { width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid " + STUDY_SKIN.line, borderRadius: "5px 12px 5px 5px", background: STUDY_SKIN.paper } },
            h(ICamera, { size: 18, color: accent })),
          h("input", { "data-wk": "studyinput", ref: photoRef, type: "file", accept: "image/*," + ANY_FILE, style: { display: "none" }, onChange: function (e) { const f = e.target.files && e.target.files[0]; e.target.value = ""; sendPhoto(f); } }),
          h("textarea", { "data-wk": "studyinput", value: input, onChange: function (e) { return setInput(e.target.value); }, rows: 1, placeholder: "写在这张课页上…", style: { flex: 1, resize: "none", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper2, border: "1px solid " + STUDY_SKIN.line, borderRadius: "5px 16px 16px 5px", padding: "9px 13px", maxHeight: 100 },
            onKeyDown: function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } } }),
          h("button", { "data-wk": "block", onClick: send, disabled: !input.trim(), className: "shrink-0 active:opacity-70", style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: accent, color: STUDY_SKIN.paper, borderRadius: "5px 14px 5px 5px", padding: "9px 16px", opacity: !input.trim() ? 0.5 : 1 } }, "写下"))));
  }

  // 顶层：三板分区 + 三级导航
  //  home(tab: teach/costudy/nv1) → console(课程) / newCourse / newCostudy → thread
  function StudyApp(props) {
    const [view, setView] = useState("home");
    const [tab, setTab] = useState(() => (typeof takeOpenSub === "function" && takeOpenSub("study", ["today", "teach", "costudy", "nv1", "tb", "self"])) || "today");
    const [openTool, setOpenTool] = useState(null);
    const [treePick, setTreePick] = useState(null);   // 从技能树「学这个」过来的那个点   // 从「今天」点进来的：落到课程页直接开这一样（due/flash/book）
    const [tick, setTick] = useState(0); // 强制从库重读
    const [openId, setOpenId] = useState(null);   // session id（thread）
    const [curId, setCurId] = useState(null);      // curriculum id（console）
    const [questFrom, setQuestFrom] = useState(null); // 从课页点「闯关」过来的：落到课程页就直接开剧情闯关
    const entryHandledRef = useRef("");
    const [roomPickOpen, setRoomPickOpen] = useState(false);
    const [selfLink, setSelfLink] = useState("");   // 从课程里点「去自习室」时带上的那门课
    // 首页各分栏、课程控制台点进去再回来停在原处：滚动框挂公共的 keepScroll（core.js），不再自己记数
    const homeScrollRef = useRef(null), consoleScrollRef = useRef(null);
    function refresh() { setTick(function (x) { return x + 1; }); }

    useEffect(function () {
      const e = props.entry;
      if (!e || !e.key || entryHandledRef.current === e.key) return;
      entryHandledRef.current = e.key;
      if (e.mode === "resume" && e.sessionId && loadSessions().some(function (s) { return String(s.id) === String(e.sessionId); })) {
        setOpenId(String(e.sessionId)); setView("thread"); return;
      }
      if (e.mode === "propose") { setTab("teach"); setView("newCurriculum"); }
      // 从房间那条「在学」横幅点进来：直接落到那门课
      if (e.mode === "course") {
        if (e.kind === "cur" && findCurriculum(e.id)) { const c = findCurriculum(e.id); setTab(c.mode || "teach"); setCurId(c.id); setView("console"); }
        else if (e.kind === "paper" && loadSessions().some(function (s) { return s.id === e.id; })) { setTab("costudy"); setOpenId(e.id); setView("thread"); }
      }
    }, [props.entry && props.entry.key]);

    function fromRoomAt(id) { const e = props.entry; return !!(e && e.mode === "course" && e.back === "thread" && String(e.id) === String(id)); }
    const sessions = loadSessions();
    const curricula = loadCurricula();

    if (view === "newCurriculum") {
      return h(NewCurriculum, {
        mode: tab, active: props.active, bgActive: props.bgActive, characters: props.characters, worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
        initialSubject: props.entry && props.entry.mode === "propose" ? props.entry.subject : "",
        initialCharacterId: props.entry && props.entry.mode === "propose" ? props.entry.characterId : "",
        initialRoomId: props.entry && props.entry.mode === "propose" ? (props.entry.roomId || "") : "",
        onBack: function () { setView("home"); },
        onCreated: function (cur) { setCurId(cur.id); setView("console"); }, // 落到控制台，自己开第一节
        // 认真教判定不够格→用户选「改为一起研究」：建 costudy session 直接进聊天
        onCostudyInstead: function (subject, charId) {
          const chars = avatarsFor([charId], props.characters);
          const sess = {
            id: "st_" + Date.now(), curriculum_id: null, mode: "costudy",
            roomId: (props.entry && props.entry.roomId) || null,
            character_ids: [charId], teacher_id: null, subject: subject,
            title: subject + " · " + chars.map(function (c) { return c.name; }).join("&"),
            updated_at: Date.now(), progress: newProgress("costudy"), transcript: []
          };
          saveSessions(loadSessions().concat([sess]));
          setOpenId(sess.id); setView("thread");
        }
      });
    }
    if (view === "newSession") {
      const cur = curricula.find(function (c) { return c.id === curId; });
      if (!cur) { setView("home"); return null; }
      return h(NewSession, {
        presetFocus: treePick ? treePick.label + (treePick.note ? "：" + treePick.note : "") : "", treeNode: treePick ? treePick.id : null,
        curriculum: cur, active: props.active, bgActive: props.bgActive, characters: props.characters, worldbook: props.worldbook, worldbookFor: props.worldbookFor, profile: props.profile, toast: props.toast,
        onBack: function () { setView("console"); },
        onCreated: function (sess) { setOpenId(sess.id); setView("thread"); }
      });
    }
    // 我来教：她当老师，角色当学生
    const tbCtx = { worldbookFor: props.worldbookFor, relFor: props.relFor, directivesFor: props.directivesFor, studyRulesFor: props.studyRulesFor, profileFor: props.profileFor, besideFor: props.besideFor, uName: (props.profile && props.profile.name) || "老师" };
    if (view === "tbNew") return h(TbNew, { characters: props.characters, active: props.active, toast: props.toast, ctx: tbCtx,
      onBack: function () { setView("home"); }, onCreated: function (id) { setOpenId(id); setView("tbThread"); } });
    if (view === "tbThread") return h(TbThread, { id: openId, characters: props.characters, active: props.active, bgActive: props.bgActive, toast: props.toast, ctx: tbCtx,
      onBack: function () { refresh(); setView("home"); } });
    // 自习室（群友 2026-10-23）
    if (view === "newSelf") return h(NewSelfStudy, { characters: props.characters, toast: props.toast, initialLink: selfLink, roomId: (props.entry && props.entry.roomId) || null,
      onBack: function () { if (selfLink.indexOf("cur:") === 0) { setView("console"); } else { setView("home"); } },
      onCreated: function (sess) { setOpenId(sess.id); setView("selfRoom"); } });
    if (view === "selfRoom") {
      const sess = loadSessions().find(function (s) { return s.id === openId; });
      if (!sess) { setView("home"); return null; }
      return h(SelfStudyRoom, { session: sess, active: props.active, characters: props.characters, relFor: props.relFor, profile: props.profile, profileFor: props.profileFor, selfFor: props.selfFor, besideFor: props.besideFor,
        directivesFor: props.directivesFor, studyRulesFor: props.studyRulesFor, worldbook: props.worldbook, worldbookFor: props.worldbookFor, toast: props.toast,
        onBack: function () { refresh(); setTab("self"); setView("home"); } });
    }
    if (view === "newCostudy") {
      return h(NewCostudy, {
        characters: props.characters, toast: props.toast,
        onBack: function () { setView("home"); },
        onCreated: function (d) {
          const chars = avatarsFor([d.charId], props.characters);
          const sess = {
            id: "st_" + Date.now(), curriculum_id: null, mode: "costudy",
            roomId: (props.entry && props.entry.roomId) || null,
            character_ids: [d.charId], teacher_id: null, subject: d.subject,
            title: d.subject + " · " + chars.map(function (c) { return c.name; }).join("&"),
            updated_at: Date.now(), progress: newProgress("costudy"), transcript: []
          };
          saveSessions(loadSessions().concat([sess]));
          setOpenId(sess.id); setView("thread");
        }
      });
    }
    if (view === "console") {
      const cur = curricula.find(function (c) { return c.id === curId; });
      if (!cur) { setView("home"); return null; }
      return h(CurriculumConsole, {
        curriculum: cur, sessions: sessions, characters: props.characters,
        studyRulesFor: props.studyRulesFor, onSaveStudyRules: props.onSaveStudyRules,
        active: props.active, bgActive: props.bgActive, worldbook: props.worldbook, worldbookFor: props.worldbookFor,
        scrollRef: keepScroll("study:console:" + (cur && cur.id), consoleScrollRef),
        onRefresh: refresh, toast: props.toast,
        questFrom: questFrom, onQuestTaken: function () { setQuestFrom(null); }, drawRole: props.drawRole,
        openTool: openTool, onToolTaken: function () { setOpenTool(null); },
        charCtxFor: function (c, text) { return studyCharCtx(props, c, text); },
        // 从房里那条「在学」横幅直接落到这门课的：返回一下就回那间房，不先绕一趟一起学首页
        onBack: function () { refresh(); if (fromRoomAt(cur.id)) return props.onBack(); setView("home"); },
        onOpenSession: function (id) { setOpenId(id); setView("thread"); },
        onNewSession: function (c, node) { setCurId(c.id); setTreePick(node || null); setView("newSession"); },
        onSelfStudy: function (c) { setCurId(c.id); setSelfLink("cur:" + c.id); setView("newSelf"); },
        onDelSession: function (id) {
          requestAppConfirm("移除这张课页？", "这张课页里的对话、题卡与学习证据会一起删除，无法恢复。", function () {
            saveSessions(loadSessions().filter(function (s) { return s.id !== id; }));
            refresh(); props.toast && props.toast("已删除课页");
          }, "移除课页");
        }
      });
    }
    if (view === "thread") {
      const sess = loadSessions().find(function (s) { return s.id === openId; });
      if (!sess) { setView("home"); return null; }
      return h(StudyThread, {
        session: sess, active: props.active, bgActive: props.bgActive, characters: props.characters, profile: props.profile, worldbook: props.worldbook, worldbookFor: props.worldbookFor, selfFor: props.selfFor, profileFor: props.profileFor, besideFor: props.besideFor, relFor: props.relFor, directivesFor: props.directivesFor, studyRulesFor: props.studyRulesFor, toast: props.toast,
        onBack: function () { refresh(); if (!sess.curriculum_id && fromRoomAt(sess.id)) return props.onBack(); setView(sess.curriculum_id ? "console" : "home"); if (sess.curriculum_id) { setCurId(sess.curriculum_id); } },
        onQuest: function (s0) { refresh(); setQuestFrom({ sessionId: s0.id, fromUnit: (s0.progress || {}).current_unit || "" }); setCurId(s0.curriculum_id); setView("console"); },
        onUpdated: function () { }
      });
    }

    // home：顶部三板 tab
    const tabs = [["today", "今天"], ["teach", "认真教"], ["costudy", "一起研究"], ["nv1", "一教一学"], ["tb", "我来教"], ["self", "自习室"]];
    let panel;
    if (tab === "today") {
      panel = h(TodayPanel, { curricula: curricula, sessions: sessions, scrollRef: keepScroll("study:home:" + tab, homeScrollRef),
        onOpen: function (id, tool) { setOpenTool(tool || null); setCurId(id); setView("console"); },
        onSession: function (id) { setOpenId(id); setView("thread"); } });
    } else if (tab === "tb") {
      panel = h(TbList, { characters: props.characters, scrollRef: keepScroll("study:home:" + tab, homeScrollRef),
        onNew: function () { setView("tbNew"); },
        onOpen: function (id) { setOpenId(id); setView("tbThread"); },
        onDel: function (id) { requestAppConfirm("移除这节课？", "这节课的对话、笔记和小测都会一起删除，无法恢复。", function () { saveTb(loadTb().filter(function (x) { return x.id !== id; })); refresh(); }, "移除"); } });
    } else if (tab === "self") {
      panel = h(SelfStudyList, { sessions: sessions.filter(function (s) { return s.mode === "selfstudy"; }).sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); }),
        characters: props.characters, scrollRef: keepScroll("study:home:" + tab, homeScrollRef),
        onNew: function () { setSelfLink(""); setView("newSelf"); },
        onOpen: function (id) { setOpenId(id); setView("selfRoom"); },
        onDel: function (id) { requestAppConfirm("移除这条自习记录？", "这间自习室里的对话会删掉；已经挂到课上的自习小结和学习时长不受影响。", function () { saveSessions(loadSessions().filter(function (s) { return s.id !== id; })); refresh(); }, "移除"); } });
    } else if (tab === "costudy") {
      const cs = sessions.filter(function (s) { return !s.curriculum_id && s.mode !== "selfstudy"; })
        .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
      panel = h(CostudyList, {
        sessions: cs, characters: props.characters, scrollRef: keepScroll("study:home:" + tab, homeScrollRef),
        onNew: function () { setView("newCostudy"); },
        onOpen: function (id) { setOpenId(id); setView("thread"); },
        onDel: function (id) {
          requestAppConfirm("删除这张研究纸？", "共同研究的全部记录会一起删除，无法恢复。", function () {
            saveSessions(loadSessions().filter(function (s) { return s.id !== id; }));
            refresh(); props.toast && props.toast("已删除研究纸");
          }, "删除研究纸");
        }
      });
    } else {
      const cs = curricula.filter(function (c) { return c.mode === tab; })
        .sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
      panel = h(CurriculumList, {
        mode: tab, curricula: cs, sessions: sessions, characters: props.characters, scrollRef: keepScroll("study:home:" + tab, homeScrollRef),
        onNew: function () { setView("newCurriculum"); },
        onOpen: function (id) { setCurId(id); setView("console"); },
        onDel: function (id) {
          const target = loadCurricula().find(function (c) { return c.id === id; });
          const count = loadSessions().filter(function (s) { return s.curriculum_id === id; }).length;
          requestAppConfirm("删除整门课程？", "「" + ((target && target.subject) || "这门课程") + "」和其中 " + count + " 张课页、复习记录都会一起删除，无法恢复。", function () {
            saveCurricula(loadCurricula().filter(function (c) { return c.id !== id; }));
            saveSessions(loadSessions().filter(function (s) { return s.curriculum_id !== id; }));
            refresh(); props.toast && props.toast("已删除课程");
          }, "删除整门课");
        }
      });
    }

    const roomPick = roomPickOpen && props.onNewRoom ? h(CenterCard, { onClose: function () { setRoomPickOpen(false); } }, h("div", { style: { padding: "18px 18px 12px" } },
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginBottom: 4 } }, "和谁开一间房"),
      h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginBottom: 10 } }, "一起学默认开着，别的在下一页自己拨；建好就进那间房的聊天。"),
      h("div", { style: { maxHeight: "50vh", overflowY: "auto" } }, (props.characters || []).map(function (c) {
        return h("button", { key: c.id, onClick: function () { setRoomPickOpen(false); props.onNewRoom(c.id); }, className: "w-full flex items-center gap-3 p-2 active:opacity-70", style: { textAlign: "left" } },
          h(Avatar, { character: c, size: 36, radius: 999 }),
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, c.remark || c.name));
      })))) : null;
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "一起学", mode: tab, onBack: props.onBack,
        right: props.onNewRoom ? h("button", { onClick: function () { setRoomPickOpen(true); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: studyModeSkin(tab).accent, padding: "4px 2px" } }, "开间房") : null }),
      roomPick,
      // 三种模式是活页夹里三张分隔页：选中那张长高并直接接进下面的纸页，不是普通药丸。
      //   六张都只占一行（她 2026-12-21「这个高度都不一样」：四个字的挤成两行，那两张就高出一截）：
      //   宽度按字数分，字号大到放不下就跟着这一排的宽缩，不折行
      h("div", { className: "flex px-4 shrink-0", style: { containerType: "inline-size", gap: 5, alignItems: "flex-end", paddingTop: 7, borderBottom: "1px solid " + STUDY_SKIN.line } }, tabs.map(function (tb) {
        const on = tab === tb[0];
        const skin = studyModeSkin(tb[0]);
        return h("button", { key: tb[0], "data-wk": "studytab", "data-on": on ? "1" : "0", "data-mode": tb[0], onClick: function () { setTab(tb[0]); }, className: "outline-none active:opacity-70",
          style: { flex: "1 1 auto", whiteSpace: "nowrap", minWidth: 0, minHeight: on ? 58 : 49, position: "relative", bottom: -1, marginTop: on ? 0 : 9, padding: "7px 3px 6px", fontFamily: F_BODY, fontSize: "min(calc(12.5px * var(--app-fs, 1)), 3.4" + STUDY_TAB_UNIT + ")", borderRadius: "12px 12px 0 0", background: on ? STUDY_SKIN.paper : skin.soft, color: on ? STUDY_SKIN.ink : STUDY_SKIN.sub, border: "1px solid " + (on ? STUDY_SKIN.line : skin.accent + "44"), borderTop: "4px solid " + skin.accent, borderBottomColor: on ? STUDY_SKIN.paper : skin.accent + "44", boxShadow: on ? "0 -5px 12px " + STUDY_SKIN.shadow : "none", opacity: on ? 1 : .84, transform: on ? "none" : "translateY(1px)", zIndex: on ? 2 : 1 } },
          h("span", { style: { display: "block", fontFamily: "'Archivo',sans-serif", fontSize: "calc(8px * var(--app-fs, 1))", letterSpacing: ".12em", color: skin.accent, marginBottom: 2 } }, skin.code), tb[1]);
      })),
      panel);
  }

  // ================================================================
  // 自习室（群友 2026-10-23「好想在群聊里面自习，会有学习小组的氛围」；她：「放进一起学里」「能联动其他模式，这样可以保存进度」）
  //   几个人各学各的：开场各报一句在干嘛；自习中安静为主，她发进度、发图有人回；走到一半各冒一句进度；到点各说一句收尾。
  //   可以挂一门已有的课（认真教／一教一学）或一张研究纸：时长记到那门课上，收尾写一条自习小结——
  //     课程挂进它的往期总结（下一节排大纲会读到），研究纸挂进它自己的对话（下回一起研究接得上）。
  //   存在一起学会话那一份里（mode: "selfstudy"），不另开存储；列表、研究纸、房间的「在学」都把它挑出去。
  // ================================================================
  const SELF_DURS = [[25, "25 分钟"], [45, "45 分钟"], [60, "1 小时"], [90, "1.5 小时"], [0, "不设时长"]];
  function selfLinkOf(sess) {
    if (sess && sess.link_cur) { const c = findCurriculum(sess.link_cur); return c ? { kind: "cur", id: c.id, name: c.subject, cur: c } : null; }
    if (sess && sess.link_paper) { const p = loadSessions().find(function (x) { return x.id === sess.link_paper; }); return p ? { kind: "paper", id: p.id, name: p.subject, paper: p } : null; }
    return null;
  }
  // 这一轮已经学了多久（暂停不另算；结束了就按结束那一刻）
  function selfElapsedMin(sess, now) { if (!sess || !sess.startTs) return 0; return Math.max(0, Math.round(((sess.endTs || now || Date.now()) - sess.startTs) / 60000)); }

  // 一起开口：开场、半程、她说话、收尾都走这一处。各人按各自的人设和她给的学习准则，想说几句说几句
  async function selfStudyTalk(active, sess, chars, ctxFor, why, opts) {
    const o = opts || {};
    const link = selfLinkOf(sess);
    const uName = (ctxFor(chars[0]).profile && ctxFor(chars[0]).profile.name) || "我";
    // 跟群聊同一摞规矩（她 2026-10-23「接上群聊那种保存全部人人设防止 ooc」）：
    //   groupBans 里有人设优先、各说各的不串人、她也在场、那几族反八股；人设按在场人数分额度，跟群聊同一把尺子。
    //   一个人的时候就是一对一，照旧用一起学单人那套开头。
    const parts = chars.length > 1 && typeof groupBans === "function" ? [groupBans({ worldbook: true })] : [ANTI_CLICHE];
    if (chars.length < 2 && typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt) parts.push(ContentBoundaries.prompt);
    parts.push(chars.length > 1 ? USER_SLOT_PROTECT : CHARCARD_RULE + "\n\n" + USER_SLOT_PROTECT);
    if (chars.length < 2 && typeof PERSONA_REGISTER_ANCHOR !== "undefined") parts.push(PERSONA_REGISTER_ANCHOR);
    const budget = typeof groupPersonaBudget === "function" ? groupPersonaBudget(chars.length) : 3000;
    chars.forEach(function (c) {
      const cx = ctxFor(c);
      parts.push("【" + c.name + "】" + (typeof groupPersonaText === "function" ? groupPersonaText(c.persona, budget) : String(c.persona || "（暂无设定）"))
        + (typeof grownSelfBlock === "function" && cx.grown ? "\n" + grownSelfBlock(cx.grown, cx.grownEvolve) : ""));
      voiceGuards([cx.directives], [{ sr: cx.studyRules, name: chars.length > 1 ? c.name : "" }], chars.length > 1).forEach(function (x) { parts.push(x); });
    });
    if (chars.length > 1) {
      if (typeof sameNameNote === "function") { const sn = sameNameNote(chars); if (sn) parts.push(sn); }
      // 彼此是什么关系（群聊有，自习室原来没有）：没设定过的就照不熟的人来
      const rf = ctxFor(chars[0]).relFor, rels = [];
      if (rf) chars.forEach(function (a, i) { chars.slice(i + 1).forEach(function (b) { const r = rf(a.id, b.id); if (r && (r.mine || r.theirs)) rels.push("· " + a.name + " 眼里 " + b.name + "：" + (r.mine || "（没说）") + "；" + b.name + " 眼里 " + a.name + "：" + (r.theirs || "（没说）")); }); });
      parts.push("【在场的人彼此之间】" + (rels.length ? "\n" + rels.join("\n") : "没设定过关系的，就照不熟的人相处：客气、各学各的，别凭空熟络。"));
    }
    if (VOICE()) parts.push(VOICE());
    const cx0 = ctxFor(chars[0]);
    if (cx0.beside) parts.push(cx0.beside + BESIDE_TAIL);
    else if (cx0.profile && (cx0.profile.name || cx0.profile.persona)) parts.push("【一起自习的人 · " + uName + "】\n" + (cx0.profile.persona || "（未填写）"));
    if (cx0.worldbook && String(cx0.worldbook).trim()) parts.push((chars.length > 1 ? "" : WORLDBOOK_RULE + "\n") + "【世界书】\n" + String(cx0.worldbook).trim());
    const names = chars.map(function (c) { return c.name; }).join("、");
    parts.push("【场面】" + uName + " 和 " + names + " 在一间自习室里" + (chars.length > 1 ? "各学各的" : "一人一张桌子各学各的") + "。这是自习，不是上课：不讲课、不出题、不考 " + uName + "，各自忙自己的事，安静为主。"
      + "每个人这会儿在学什么、做什么，照各自的人设和身份来，不用硬跟 " + uName + " 学一样的。");
    if (sess.task) parts.push("【" + uName + " 这轮要做的】" + sess.task);
    if (link && link.kind === "cur") { const mem = curriculumMemoryText(link.cur); parts.push("【" + uName + " 这轮学的是课程『" + link.name + "』】" + (mem ? "\n" + mem : "")); }
    if (link && link.kind === "paper") parts.push("【" + uName + " 这轮接着研究『" + link.name + "』】" + ((link.paper.progress && link.paper.progress.running_summary) ? "\n之前研究到：" + link.paper.progress.running_summary : ""));
    const mins = selfElapsedMin(sess), dur = Number(sess.durationMin) || 0;
    parts.push("【时间】已经学了 " + mins + " 分钟" + (dur ? "，这轮定的是 " + dur + " 分钟" : "，没定时长") + "。");
    const said = (sess.transcript || []).slice(-14).map(function (m) { return (m.role === "user" ? uName : m.name || "") + "：" + (m.imageRef ? "［发了一张图］" : "") + String(m.content || ""); });
    if (said.length) parts.push("【自习室里刚才说过的】\n" + said.join("\n") + "\n说过的意思别换个说法再说一遍。");
    // 各人桌上的进度条（群友 2026-10-25「有个进度条更真实，有种他们真的在干活的感觉」）：跟着这一次开口一起报，不另花调用
    const desks = sess.desks || {};
    const deskLines = chars.map(function (c) { const d = desks[c.id]; return d && d.doing ? "· " + c.name + "：" + d.doing + "，做到 " + (Number(d.pct) || 0) + "%" : null; }).filter(Boolean);
    if (sess.link_book) { const _bk = (loadJSON("x_read_books", []) || []).find(function (b) { return b && b.id === sess.link_book; }); if (_bk) deskLines.push("· " + uName + "：在读《" + (_bk.title || "") + "》，从第 " + ((sess.bookStartPage || 0) + 1) + " 页读起，现在翻到第 " + ((Number(_bk.page) || 0) + 1) + " 页"); }
    if (sess.myPct != null) deskLines.push("· " + uName + "：" + (sess.task || "自习") + "，她自己标的是 " + sess.myPct + "%");
    if (deskLines.length) parts.push("【各自桌上的进度】\n" + deskLines.join("\n"));
    parts.push("【这一下】" + why);
    parts.push("照各自平时说话的样子，想说几句就几句，一句一条；没什么想说的人可以不说。" + (o.summary ? "\n另外写一段 summary：第三人称、几句话，记下 " + uName + " 这轮实际做了什么、发过的进度、卡在哪里，给下次接着学的时候看；没什么可记就留空。" : "")
      + (chars.length > 1 ? "\nname 必须逐字等于上面在场的人名之一（" + chars.map(function (c) { return c.name; }).join("、") + "），每个人只说自己的话，不替别人开口，也不替 " + uName + " 说话。" : "")
      + "\n每个在场的人再交一格 desks：doing 是这一轮自己手上那件具体的事（头一回定下，之后照抄，不换）；pct 是此刻做到几成（0–100），照已经过去的时间、这件事的分量和这个人的效率、状态来估——有人快有人慢，会卡住，到点没做完也正常，没说话的人也照样往前走。"
      + "\n只输出 JSON：{\"says\":[{\"name\":\"说话的人\",\"text\":\"一句\"}],\"desks\":[{\"name\":\"在场的人\",\"doing\":\"在做的事\",\"pct\":0}]" + (o.summary ? ",\"summary\":\"……\"" : "") + "}");
    const lastImg = (sess.transcript || []).slice().reverse().find(function (m) { return m.role === "user" && m.imageRef; });
    const msgs = [Object.assign({ role: "user", content: o.userLine || "开口吧。" }, o.withImage && lastImg ? { _imageRefs: [lastImg.imageRef] } : {})];
    const raw = await callAI(active, parts.join("\n\n"), await withImages(msgs), { tag: "一起学·自习室" });
    const d = extractJSON(raw) || {};
    const says = (Array.isArray(d.says) ? d.says : []).map(function (x) {
      const c = chars.find(function (q) { return x && (x.name === q.name || x.name === (q.remark || q.name)); }) || (chars.length === 1 ? chars[0] : null);
      const t = String((x && x.text) || "").trim();
      return c && t ? { id: "s_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), role: "char", speakerId: c.id, name: c.name, content: t, ts: Date.now() } : null;
    }).filter(Boolean);
    const nextDesks = Object.assign({}, desks);
    (Array.isArray(d.desks) ? d.desks : []).forEach(function (x) {
      const c = chars.find(function (q) { return x && (x.name === q.name || x.name === (q.remark || q.name)); }) || (chars.length === 1 ? chars[0] : null);
      if (!c) return;
      const old = desks[c.id] || {}, doing = String(old.doing || (x && x.doing) || "").trim().slice(0, 40);
      let pct = Math.round(Number(x && x.pct)); if (!isFinite(pct)) pct = Number(old.pct) || 0;
      pct = Math.max(Number(old.pct) || 0, Math.min(100, Math.max(0, pct)));   // 只往前走，不倒退
      if (doing) nextDesks[c.id] = { doing: doing, pct: pct };
    });
    return { says: says, summary: String(d.summary || "").trim(), desks: nextDesks };
  }

  function SelfStudyList(props) {
    const skin = studyModeSkin("self");
    const list = props.sessions;
    return h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
      h("button", { "data-wk": "selfnew", onClick: props.onNew, className: "w-full active:opacity-70 flex items-center justify-between",
        style: { minHeight: 50, margin: "4px 0 13px", padding: "0 15px 0 17px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "16px 5px 16px 5px" } },
        h("span", null, "开一间自习室"), h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))" } }, "+")),
      list.length === 0
        ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, textAlign: "center", marginTop: 54, lineHeight: 1.9, whiteSpace: "pre-line" } },
            "还没有自习记录。\n挑几个人进来各学各的，可以挂上一门课，时长和进度记到那门课上。")
        : list.map(function (s) {
            const chars = avatarsFor(s.character_ids, props.characters), link = selfLinkOf(s);
            return h("button", { key: s.id, "data-wk": "selfrow", onClick: function () { props.onOpen(s.id); }, className: "w-full flex items-center gap-3 active:opacity-70",
              style: { minHeight: 72, marginBottom: 11, padding: "12px 13px 12px 16px", background: STUDY_SKIN.paper, border: "1px solid " + skin.accent + "55", borderRadius: "16px 5px 16px 5px", textAlign: "left" } },
              h("div", { className: "flex -space-x-2 shrink-0" }, chars.slice(0, 4).map(function (ch) { return h(Avatar, { key: ch.id, character: ch, size: 34, radius: 999 }); })),
              h("div", { className: "flex-1 min-w-0" },
                h("div", { className: "truncate", style: { fontFamily: F_DISPLAY, fontSize: "calc(15.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, s.task || (link ? link.name : "自习")),
                h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 3 } },
                  (s.endTs ? "学了 " + minutesText(selfElapsedMin(s)) : "还在自习") + (link ? " · 记到「" + link.name + "」" : "") + " · " + timeShort(s.updated_at))),
              props.onDel && h("span", { onClick: function (e) { e.stopPropagation(); props.onDel(s.id); }, style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "12px 6px" } }, "移除"));
          }));
  }

  function NewSelfStudy(props) {
    const skin = studyModeSkin("self");
    const chars = props.characters || [];
    const [picked, setPicked] = useState([]);
    const [task, setTask] = useState("");
    const [dur, setDur] = useState(45);
    const [link, setLink] = useState(props.initialLink || "");   // "cur:<id>" / "paper:<id>" / ""
    // 这轮在读哪本书（她 2026-12-14 一起读 × 一起学）：读了几页记下来，那本书开成了课就记到那门课上
    const [bookId, setBookId] = useState("");
    const books = (typeof loadJSON === "function" ? loadJSON("x_read_books", []) || [] : []).slice().sort(function (a, b) { return (b.lastReadTs || 0) - (a.lastReadTs || 0); }).slice(0, 12);
    const curs = loadCurricula().slice().sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
    const papers = loadSessions().filter(function (s) { return s && !s.curriculum_id && s.mode === "costudy"; }).sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
    const toggle = function (id) { setPicked(function (p) { return p.indexOf(id) >= 0 ? p.filter(function (x) { return x !== id; }) : p.concat([id]); }); };
    const label = function (txt) { return h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: ".04em", color: skin.accent, margin: "20px 0 8px" } }, txt); };
    const chip = function (key, txt, on, onClick) { return h("button", { key: key, "data-wk": "selfchip", "data-on": on ? "1" : "0", onClick: onClick, className: "active:opacity-70",
      style: { padding: "8px 12px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: on ? STUDY_SKIN.paper : STUDY_SKIN.ink, background: on ? skin.accent : STUDY_SKIN.paper, border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), margin: "0 7px 7px 0" } }, txt); };
    const ok = picked.length > 0;
    const create = function () {
      if (!ok) return;
      const sess = { id: "st_" + Date.now(), mode: "selfstudy", curriculum_id: null, character_ids: picked.slice(), teacher_id: null,
        link_cur: link.indexOf("cur:") === 0 ? link.slice(4) : null, link_paper: link.indexOf("paper:") === 0 ? link.slice(6) : null,
        link_book: bookId || null, bookStartPage: bookId ? Number((books.find(function (b) { return b.id === bookId; }) || {}).page) || 0 : 0,
        subject: task.trim() || (function () { const c = link.indexOf("cur:") === 0 ? findCurriculum(link.slice(4)) : null; return c ? c.subject : "自习"; })(),
        task: task.trim(), durationMin: dur, startTs: Date.now(), endTs: 0, halfSaid: false, opened: false,
        roomId: props.roomId || null, created_at: Date.now(), updated_at: Date.now(), progress: {}, transcript: [] };
      saveSessions(loadSessions().concat([sess]));
      props.onCreated(sess);
    };
    return h("div", { "data-wk": "studypage", "data-part": "selfnew", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "开一间自习室", mode: "self", onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-28" },
        label("谁一起（几个都行）"),
        h("div", { style: { display: "flex", flexWrap: "wrap" } }, chars.map(function (c) { return chip(c.id, c.remark || c.name, picked.indexOf(c.id) >= 0, function () { toggle(c.id); }); })),
        label("这轮做什么（可以不写）"),
        h("input", { "data-wk": "selftask", value: task, maxLength: 60, onChange: function (e) { setTask(e.target.value); }, placeholder: "比如：背 50 个单词、刷完第三章的题",
          style: { width: "100%", minHeight: 44, padding: "0 13px", borderRadius: 12, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, outline: "none" } }),
        label("学多久"),
        h("div", { style: { display: "flex", flexWrap: "wrap" } }, SELF_DURS.map(function (d) { return chip("d" + d[0], d[1], dur === d[0], function () { setDur(d[0]); }); })),
        label("记到哪门课上（可以不选）"),
        h("div", { style: { display: "flex", flexWrap: "wrap" } },
          chip("none", "不挂", !link, function () { setLink(""); }),
          curs.map(function (c) { return chip("c" + c.id, c.subject, link === "cur:" + c.id, function () { setLink("cur:" + c.id); }); }),
          papers.map(function (p) { return chip("p" + p.id, "研究纸 · " + p.subject, link === "paper:" + p.id, function () { setLink("paper:" + p.id); }); })),
        books.length ? label("这轮读哪本书（可以不选）") : null,
        books.length ? h("div", { "data-wk": "selfbook", style: { display: "flex", flexWrap: "wrap" } },
          chip("nb", "不读书", !bookId, function () { setBookId(""); }),
          books.map(function (b) { return chip("b" + b.id, "《" + String(b.title || "").slice(0, 14) + "》", bookId === b.id, function () { setBookId(b.id); }); })) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, lineHeight: 1.7, marginTop: 4 } }, "挂了课：这轮的时长算进那门课，收尾写一条自习小结挂在那门课里，下一节课老师看得到你自习时做到哪。")),
      h(StudyFooter, null,
        h("button", { "data-wk": "selfstart", onClick: create, disabled: !ok, className: "w-full active:opacity-80", style: { fontFamily: F_BODY, fontSize: "calc(15px * var(--app-fs, 1))", fontWeight: 700, color: STUDY_SKIN.paper, background: ok ? skin.accent : STUDY_SKIN.line, borderRadius: 13, padding: "13px" } }, ok ? "开始自习" : "先挑至少一个人")));
  }

  function SelfStudyRoom(props) {
    const skin = studyModeSkin("self");
    const [sess, setSess] = useState(props.session);
    const sessRef = useRef(props.session);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [now, setNow] = useState(Date.now());
    const scrollRef = useRef(null), photoRef = useRef(null), replyTimer = useRef(null), busyRef = useRef(false);
    const chars = (sess.character_ids || []).map(function (id) { return (props.characters || []).find(function (c) { return c.id === id; }); }).filter(Boolean);
    const myFace = (props.profileFor && chars[0] ? props.profileFor(chars[0].id) : null) || props.profile;
    const uName = (myFace && myFace.name) || "我";
    const link = selfLinkOf(sess);
    const ctxFor = function (char) {
      const me = props.selfFor && char ? props.selfFor(char) : null;
      return { profile: (props.profileFor && char ? props.profileFor(char.id) : null) || props.profile, beside: props.besideFor && char ? props.besideFor(char) : "",
        grown: me && me.grown || "", grownEvolve: !!(me && me.evolve), directives: props.directivesFor && char ? props.directivesFor(char) : [],
        studyRules: props.studyRulesFor && char ? props.studyRulesFor(char) : null, relFor: props.relFor,
        worldbook: props.worldbookFor && char ? props.worldbookFor(char.id, [sessRef.current.subject, sessRef.current.task].filter(Boolean).join("\n")) : props.worldbook };
    };
    const commit = function (next) {
      next = Object.assign({}, next, { updated_at: Date.now() });
      sessRef.current = next; setSess(next);
      saveSessions(loadSessions().map(function (s) { return s.id === next.id ? next : s; }));
    };
    const push = function (entries) { commit(Object.assign({}, sessRef.current, { transcript: (sessRef.current.transcript || []).concat(entries) })); };
    const talk = async function (why, opts) {
      if (busyRef.current || !props.active || !chars.length) return null;
      busyRef.current = true; setBusy(true);
      try {
        const r = await selfStudyTalk(props.active, sessRef.current, chars, ctxFor, why, opts);
        if (r.says.length) push(r.says);
        if (r.desks && Object.keys(r.desks).length) commit(Object.assign({}, sessRef.current, { desks: r.desks }));
        return r;
      } catch (e) { props.toast && props.toast("没接上：" + String((e && e.message) || e).slice(0, 60)); return null; }
      finally { busyRef.current = false; setBusy(false); }
    };
    const dur = Number(sess.durationMin) || 0;
    const endAt = dur ? sess.startTs + dur * 60000 : 0;
    const over = !!sess.endTs;
    // 收桌：各说一句收尾，写自习小结挂到那门课（或研究纸）上
    const finish = async function () {
      if (sessRef.current.endTs) return;
      commit(Object.assign({}, sessRef.current, { endTs: Date.now() }));
      const r = await talk("这轮自习到点了（" + uName + " 一共学了 " + selfElapsedMin(sessRef.current) + " 分钟）。各说一句收尾，照各自的性子。", { summary: !!(sessRef.current.link_cur || sessRef.current.link_paper || sessRef.current.link_book) });
      const sum = r && r.summary;
      // 读了哪本、从第几页读到第几页：照一起读存着的进度现算
      const _bk = sessRef.current.link_book ? (loadJSON("x_read_books", []) || []).find(function (b) { return b && b.id === sessRef.current.link_book; }) : null;
      const readLine = _bk ? "读《" + (_bk.title || "") + "》第 " + ((sessRef.current.bookStartPage || 0) + 1) + "–" + ((Number(_bk.page) || 0) + 1) + " 页" : "";
      if (sum || readLine) {
        const s = sessRef.current, text = "〔自习 " + selfElapsedMin(s) + " 分钟" + (s.task ? "：" + s.task : "") + (readLine ? "；" + readLine : "") + "〕" + (sum || "");
        if (_bk && SC.bookCourseFor) { const bc = SC.bookCourseFor(_bk, null, false); if (bc && bc.id !== s.link_cur && typeof pushCurriculumSummary === "function") pushCurriculumSummary(bc.id, s.id, text); }
        commit(Object.assign({}, s, { summary: text }));
        if (s.link_cur && typeof pushCurriculumSummary === "function") pushCurriculumSummary(s.link_cur, s.id, text);
        if (s.link_paper) saveSessions(loadSessions().map(function (x) { return x.id === s.link_paper ? Object.assign({}, x, { updated_at: Date.now(), transcript: (x.transcript || []).concat([{ id: "n_" + Date.now(), role: "note", name: "自习记录", content: text, ts: Date.now() }]) }) : x; }));
      }
    };
    // 开场：各报一句这轮在干嘛（只在头一回进来时）
    useEffect(function () { if (!sessRef.current.opened && !over) { commit(Object.assign({}, sessRef.current, { opened: true })); talk("刚坐下，开始自习。每个人报一句自己这轮在干嘛；" + uName + " 要做什么上面写着，有话可以顺口接。"); } }, []);
    // 计时：每秒走一下；到半程各冒一句进度（整轮唯一一次主动开口）；到点自动收桌
    useEffect(function () {
      if (over) return;
      const tm = setInterval(function () {
        const t = Date.now(); setNow(t);
        const s = sessRef.current;
        if (s.endTs) return;
        if (endAt && !s.halfSaid && t >= s.startTs + dur * 30000 && !busyRef.current) { commit(Object.assign({}, s, { halfSaid: true })); talk("走到一半了。每个人随口冒一句自己学到哪了，" + uName + " 发过进度的可以顺口接一下。"); }
        if (endAt && t >= endAt && !busyRef.current) finish();
      }, 1000);
      return function () { clearInterval(tm); };
    }, [over]);
    useEffect(function () { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight; }, [sess.transcript.length, busy]);
    // 她说话、发图：攒一下再一起回（她可能先发图再补一句）
    const queueReply = function (withImage) {
      clearTimeout(replyTimer.current);
      replyTimer.current = setTimeout(function () {
        const recent = (sessRef.current.transcript || []).slice(-3).filter(function (m) { return m.role === "user"; }).map(function (m) { return (m.imageRef ? "［一张图］" : "") + (m.content || ""); }).join(" ");
        talk(uName + " 在自习室里说了：「" + recent.slice(0, 200) + "」。谁有话就回，照各自的性子；发的是进度或者图，就当真看了一眼再说。", { withImage: withImage, userLine: recent || "（发了一张图）" });
      }, 1500);
    };
    const send = function () { const t = input.trim(); if (!t || over) return; setInput(""); push([{ id: "u_" + Date.now(), role: "user", content: t, ts: Date.now() }]); queueReply(false); };
    const sendPhoto = async function (file) {
      if (!file || over) return;
      if (!isImgFile(file)) {
        try { const t = input.trim(); const e = await studyDocEntry(file, t, null); setInput("");
          push([Object.assign({ id: "u_" + Date.now(), role: "user", ts: Date.now() }, e)]); queueReply(true); }
        catch (err) { props.toast && props.toast(String(err && err.message || "这份文件没读成")); }
        return;
      }
      try {
        const data = await resizeImageFile(file, 1600, 0.86);
        const ref = typeof imgToVault === "function" ? await imgToVault(data) : data;
        if (!ref) throw new Error("empty");
        const t = input.trim(); setInput("");
        push([{ id: "u_" + Date.now(), role: "user", content: t, imageRef: ref, ts: Date.now() }]);
        queueReply(true);
      } catch (e) { props.toast && props.toast("这张图没能放上去，换一张试试"); }
    };
    const leftSec = endAt ? Math.max(0, Math.round((endAt - now) / 1000)) : 0;
    const clock = over ? "这轮学了 " + minutesText(selfElapsedMin(sess)) : endAt ? "还剩 " + Math.floor(leftSec / 60) + ":" + String(leftSec % 60).padStart(2, "0") : "已经学了 " + selfElapsedMin(sess, now) + " 分钟";
    const pct = endAt ? Math.min(1, (now - sess.startTs) / (dur * 60000)) : 0;
    return h("div", { "data-wk": "studypage", "data-part": "selfroom", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "自习室", mode: "self", onBack: props.onBack }),
      h("div", { "data-wk": "selfbar", className: "shrink-0 px-4", style: { padding: "9px 16px 10px", background: STUDY_SKIN.paper, borderBottom: "1px solid " + STUDY_SKIN.line } },
        h("div", { className: "flex items-center", style: { gap: 10 } },
          h("div", { className: "flex -space-x-2 shrink-0" }, chars.slice(0, 4).map(function (c) { return h(Avatar, { key: c.id, character: c, size: 28, radius: 999 }); })),
          h("div", { className: "flex-1 min-w-0" },
            h("div", { "data-wk": "selfclock", style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, clock),
            h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 1 } }, (sess.task || "自习") + (link ? " · 记到「" + link.name + "」" : ""))),
          !over ? h("button", { "data-wk": "selfend", onClick: function () { requestAppConfirm("现在收桌？", "这轮就学到这儿，大家各说一句收尾" + (link ? "，自习小结挂到「" + link.name + "」上" : "") + "。", finish, "收桌"); }, disabled: busy, className: "active:opacity-70",
            style: { flexShrink: 0, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: skin.accent, border: "1px solid " + skin.accent, borderRadius: 999, padding: "6px 12px", background: "transparent" } }, "收桌") : null),
        endAt && !over ? h("div", { style: { height: 3, borderRadius: 3, background: STUDY_SKIN.line, marginTop: 8, overflow: "hidden" } }, h("div", { style: { width: Math.round(pct * 100) + "%", height: "100%", background: skin.accent } })) : null,
        // 每人一条进度：TA 们的跟着开口一起报；她自己那条点一下往前推一格（25%）
        h("div", { "data-wk": "selfdesks", style: { marginTop: 8, display: "flex", flexDirection: "column", gap: 2 } },
          [{ me: true }].concat(chars.map(function (c) { return { c: c, d: (sess.desks || {})[c.id] }; })).map(function (row) {
            const me = !!row.me, p = me ? Number(sess.myPct) || 0 : Number(row.d && row.d.pct) || 0;
            const label = me ? (sess.task || "我的这一轮") : (row.d && row.d.doing) || "还没说在干嘛";
            return h(me && !over ? "button" : "div", { key: me ? "me" : row.c.id, "data-wk": "selfdesk", "data-me": me ? "1" : "0", "data-done": p >= 100 ? "1" : "0",
              onClick: me && !over ? function () { commit(Object.assign({}, sessRef.current, { myPct: ((Number(sessRef.current.myPct) || 0) + 25) % 125 })); } : undefined,
              "aria-label": me ? "我的进度 " + p + "%，点一下往前推" : undefined,
              style: { display: "flex", alignItems: "center", gap: 8, minHeight: me ? 40 : 30, width: "100%", padding: 0, border: "none", background: "transparent", textAlign: "left" } },
              h("span", { style: { width: 44, flexShrink: 0, fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: me ? skin.accent : STUDY_SKIN.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, me ? "我" : (row.c.remark || row.c.name)),
              h("span", { style: { flex: 1, minWidth: 0 } },
                h("span", { style: { display: "block", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, label),
                h("span", { style: { display: "block", height: 4, borderRadius: 4, background: STUDY_SKIN.line, marginTop: 2, overflow: "hidden" } },
                  h("span", { style: { display: "block", width: p + "%", height: "100%", background: p >= 100 ? skin.accent : STUDY_SKIN.sub, transition: "width .6s" } }))),
              h("span", { style: { width: 34, flexShrink: 0, textAlign: "right", fontFamily: "monospace", fontSize: "calc(10.5px * var(--app-fs, 1))", color: p >= 100 ? skin.accent : STUDY_SKIN.fog } }, p >= 100 ? "✓" : p + "%"));
          }))),
      h("div", { ref: scrollRef, "data-wk": "selflog", className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 14px 16px" } },
        (sess.transcript || []).map(function (m) {
          const mine = m.role === "user", c = !mine ? chars.find(function (x) { return x.id === m.speakerId; }) : null;
          return h("div", { key: m.id, "data-wk": "selfmsg", "data-me": mine ? "1" : "0", style: { display: "flex", gap: 8, justifyContent: mine ? "flex-end" : "flex-start", marginBottom: 10 } },
            !mine ? h(Avatar, { character: c || { name: m.name }, size: 30, radius: 999 }) : null,
            h("div", { style: { maxWidth: "76%", display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start" } },
              !mine && chars.length > 1 ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, margin: "0 0 2px 3px" } }, m.name) : null,
              m.imageRef ? h("img", { src: typeof resolveImg === "function" ? resolveImg(m.imageRef) : m.imageRef, alt: mine ? "你发的图" : "", style: { display: "block", maxWidth: 200, maxHeight: 240, borderRadius: 10, marginBottom: m.content ? 4 : 0, objectFit: "cover" } }) : null,
              m.content ? h("div", { style: { padding: "8px 12px", borderRadius: mine ? "14px 4px 14px 14px" : "4px 14px 14px 14px", background: mine ? skin.accent : STUDY_SKIN.paper, color: mine ? STUDY_SKIN.paper : STUDY_SKIN.ink,
                border: mine ? "none" : "1px solid " + STUDY_SKIN.line, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word" } }, docShow(m, "content")) : null));
        }),
        busy ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, paddingLeft: 40 } }, "…") : null,
        over && sess.summary ? h("div", { "data-wk": "selfsummary", style: { marginTop: 8, padding: "10px 12px", borderRadius: 10, background: skin.soft, fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.6 } }, "自习小结：", (typeof transShow === "function" ? transShow(sess.summary) : sess.summary)) : null),
      !over ? h("div", { className: "shrink-0 flex items-end", style: { gap: 8, padding: "9px 12px 0", paddingBottom: COMPOSER_PAD_BOTTOM, borderTop: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper } },
        h("input", { ref: photoRef, type: "file", accept: "image/*," + ANY_FILE, style: { display: "none" }, onChange: function (e) { const f = e.target.files && e.target.files[0]; e.target.value = ""; sendPhoto(f); } }),
        h("button", { "data-wk": "selfphoto", onClick: function () { photoRef.current && photoRef.current.click(); }, className: "active:opacity-70", style: { flexShrink: 0, width: 40, height: 40, borderRadius: 999, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper, color: STUDY_SKIN.sub, fontSize: 18 } }, "＋"),
        h("textarea", { "data-wk": "selfinput", value: input, rows: 1, onChange: function (e) { setInput(e.target.value); if (typeof fitTextarea === "function") fitTextarea(e.target, 120); },
          placeholder: "发进度、说一句…（安静也行）", style: { flex: 1, minWidth: 0, resize: "none", padding: "9px 12px", borderRadius: 12, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.desk, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", color: STUDY_SKIN.ink, outline: "none" } }),
        h("button", { "data-wk": "selfsend", onMouseDown: function (e) { e.preventDefault(); }, onClick: send, className: "active:opacity-80", style: { flexShrink: 0, height: 40, padding: "0 15px", borderRadius: 12, background: skin.accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", fontWeight: 700 } }, "发")) : null);
  }

  // ================================================================
  // 我来教（她 2026-10-03：「一起学里开第四种，让角色做学生，我当老师」；当天又要「继续一对二」）
  // 费曼那一套：讲得给别人听懂才算自己懂。玩法四件：
  //   ① 开课时给每个学生偷偷安排几个这门课上常见的误解——她挖出一个就当场亮一个（她定：边挖边亮）；
  //   ② 每人一本课堂笔记：用自己的话记下听懂了什么，记歪了她一眼看得见（跟回话同一枪，不多花）；
  //   ③ 照各自的性子当学生：会举手、会追问、会走神；两个人时会抢答、拌嘴、互相抄；
  //   ④ 下课：她出题或让系统按这节课讲过的出题（她定：两种都要），各自答，她判；最后各写一张评教卡。
  // 一个学生和两个学生走同一套代码（施工规则/one-public-mechanism.md），老的单人课页原样能打开。
  // 存在 x_studyTeachBack，跟其余三种的课页分开（这一种没有大纲、没有错题本，是她的课不是 TA 的课）。
  // ================================================================
  const K_TB = "x_studyTeachBack";
  function loadTb() { return loadJSON(K_TB, []) || []; }
  function saveTb(list) { saveJSON(K_TB, list); }
  function patchTb(id, fn) { const list = loadTb().map(function (x) { return x.id === id ? Object.assign({}, x, fn(x), { updated_at: Date.now() }) : x; }); saveTb(list); return list.find(function (x) { return x.id === id; }); }
  // 老课页只有 char_id／note／quiz[].a／review；新的统一成 char_ids／notes／quiz[].ans／reviews
  function tbIds(s) { return (s.char_ids && s.char_ids.length) ? s.char_ids : [s.char_id].filter(Boolean); }
  function tbNote(s, id) { const n = (s.notes || {})[id]; return n != null ? n : (tbIds(s)[0] === id ? (s.note || "") : ""); }
  function tbAns(x, id, s) { return (x.ans && x.ans[id]) || (tbIds(s)[0] === id && x.a != null ? { a: x.a, ok: x.ok } : null); }
  function tbReviewOf(s, id) { return (s.reviews || {})[id] || (tbIds(s)[0] === id ? s.review : null) || null; }
  function tbMisOf(s, id) { const ids = tbIds(s); return (s.misconceptions || []).filter(function (m) { return (m.who || ids[0]) === id; }); }
  // 跟单聊同一份的两块（群里 2026-10-18：「一起学里开始油腻了」）：
  //   「别拿现成的说法替你开口」——一起学原来没有，一对一辅导＋恋人就掉进「男友家教」那套现成腔；
  //   她在聊天里出戏立的长期准则——原来也没带，所以在聊天里说了「别油腻」到这儿不管用。
  function voiceGuards(dirLists, studyList, have) {
    const out = [];
    // 那一摞从 engine 那张唯一的清单取（原来只带了「现成说法」一条）；群辅导那条路 groupBans 已经带了，调用处传 have 跳过
    if (typeof talkBans === "function" && !have) talkBans().forEach(function (x) { out.push(x); });
    const dirs = [].concat.apply([], (dirLists || []).map(function (l) { return Array.isArray(l) ? l : []; }))
      .map(function (d) { return (typeof d === "string" ? d : d && d.text) || ""; }).filter(function (x) { return x.trim(); });
    if (dirs.length && typeof directivesBlock === "function") out.push(directivesBlock(dirs));
    // 学习准则：她专门给一起学立的，聊天里不带。教学风格＋几条规矩，跟长期准则同一个分量
    (studyList || []).forEach(function (x) {
      if (!x || !x.sr) return;
      const st = String(x.sr.style || "").trim(), rs = (x.sr.rules || []).map(function (r) { return (typeof r === "string" ? r : r && r.text) || ""; }).filter(function (t) { return t.trim(); });
      if (!st && !rs.length) return;
      out.push("【" + (x.name ? x.name + " 的" : "") + "学习准则·她专门给一起学立的，压过上面的一般写法】"
        + (st ? "\n教学风格：" + st : "") + (rs.length ? "\n" + rs.map(function (t, i) { return (i + 1) + ". " + t; }).join("\n") : "")
        + "\n这些只管上课这件事；你还是你，照这几条的意思来讲、来学。");
    });
    return out;
  }
  function tbPersonas(stus, ctx) {
    const parts = [];
    if (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt) parts.push(ContentBoundaries.prompt);
    stus.forEach(function (c) { parts.push("【" + c.name + " 的人设】\n" + String(c.persona || "（暂无设定）").slice(0, stus.length > 1 ? 3500 : 6000)); });
    if (stus.length > 1 && ctx.relFor) {
      const r = ctx.relFor(stus[0].id, stus[1].id);
      parts.push("【" + stus[0].name + " 和 " + stus[1].name + "】" + (r && (r.mine || r.theirs) ? [r.mine ? stus[0].name + " 眼里对方是：" + r.mine : "", r.theirs ? stus[1].name + " 眼里对方是：" + r.theirs : ""].filter(Boolean).join("；") : "之前没设定过关系：照不太熟的同学来"));
    }
    if (typeof PERSONA_REGISTER_ANCHOR !== "undefined") parts.push(PERSONA_REGISTER_ANCHOR);
    voiceGuards(stus.map(function (c) { return ctx.directivesFor ? ctx.directivesFor(c) : []; }),
      stus.map(function (c) { return { name: stus.length > 1 ? c.name : "", sr: ctx.studyRulesFor ? ctx.studyRulesFor(c) : null }; })).forEach(function (x) { parts.push(x); });
    if (VOICE()) parts.push(VOICE());
    if (ctx.besideFor) stus.forEach(function (c) {
      const b = ctx.besideFor(c);
      if (b) parts.push((stus.length > 1 ? "〔以下是 " + c.name + " 和她〕\n" : "") + b);
    });
    const wb = ctx.worldbookFor ? ctx.worldbookFor(stus[0].id, ctx.subject || "") : "";
    if (wb && String(wb).trim()) parts.push("【世界书】\n" + String(wb).trim());
    return parts.join("\n\n");
  }
  // 她在这节课上用的是哪张面具：跟第一个学生绑的那张（面具按角色绑定）
  function tbU(stus, ctx) {
    const p = ctx.profileFor && stus && stus[0] ? ctx.profileFor(stus[0].id) : null;
    return (p && p.name) || ctx.uName;
  }
  function tbScene(s, stus, uName) {
    const two = stus.length > 1, names = stus.map(function (c) { return c.name; }).join("、");
    return "【当前场景：一起学 · 我来教】" + uName + " 当老师，" + (two ? names + " 两个人一起当学生" : "你当学生") + "，这节课教『" + s.subject + "』。\n"
      + "学生是真的在学：照各自的性子听课——会的会抢答、不会的会懵、坐不住的会走神，人设里是古人就按古人的见识去理解新东西。"
      + "老师讲清楚了才懂；讲得含糊、跳步了，就接不住，会追问或者理解歪——这正是这节课对老师有用的地方，别为了配合假装听懂。\n"
      + (two ? "两个学生是两个人：说话的口气、懂得快慢、在意的点都不一样；可以抢答、拌嘴、偷看对方的笔记、一个懂了给另一个讲（还可能讲错）。老师点了谁的名就主要是谁答；没点名就看谁想说，不必每轮两个人都开口。\n" : "")
      + "【学生心里本来就这么以为的几件事】（是真信的，不是剧本；别自己说破「我有个误解」，在相关的地方自然露出来就好。只有老师讲到点上、那个人真被说服了，才算改过来）\n"
      + stus.map(function (c) { return tbMisOf(s, c.id).map(function (m) { return m.id + ".（" + c.name + "）" + m.text + (m.found ? "（已经被老师纠正过了，现在知道正确的了）" : ""); }).join("\n"); }).join("\n")
      + (s.material && s.material.text ? "\n【老师手上的教案（学生没看过，只是让你们知道老师大概要讲什么；别照着它背）】\n" + String(s.material.text).slice(0, 6000) : "");
  }
  function tbFmt(stus) {
    const two = stus.length > 1;
    return "【输出】只输出 JSON：{\"turns\":[{\"who\":\"" + (two ? stus[0].name + "或" + stus[1].name : stus[0].name) + "\",\"say\":\"一句话，一个气泡\"}],"
      + "\"notes\":{" + stus.map(function (c) { return "\"" + c.name + "\":\"" + c.name + " 此刻的课堂笔记全文，用自己的话分条记（每条一行，以「· 」开头），理解歪了就照歪的记\""; }).join(",") + "},"
      + "\"fixed\":[\"这一轮被老师纠正过来的那几条的编号，没有就空数组\"],\"hand\":null}"
      + (stus.some(voiceOk) ? "\n哪个学生哪一句想直接开口说（用声音），就把那一项的 say 写成 {\"voice\":\"要说的话\"}。" + (typeof VOICE_PAUSE_MARK === "string" ? VOICE_PAUSE_MARK : "") : "")
      // 举手（她 2026-10-05：「每轮消息后面都跟着举手是啥」）：原来格式里摆着一个填好的 hand 槽，模型就每轮都填，
      //   而且多半是把 turns 里刚问过的那句再抄一遍。现在默认 null，只说它是什么。
      + "\nhand 默认就是 null。只有某个学生憋着一个【这一轮没说出口】的问题、想等老师讲完再问时，才写成 {\"who\":\"谁\",\"q\":\"那个问题\"}；已经在 turns 里问出来的，别再举一次手。";
  }
  function tbWho(stus, name) { const n = String(name || "").trim(); return stus.find(function (c) { return c.name === n || (c.remark && c.remark === n); }) || stus.find(function (c) { return n && (n.indexOf(c.name) >= 0 || c.name.indexOf(n) >= 0); }) || stus[0]; }
  // 连着同一边的合成一条、开头补一句老师的——有的接口不许 assistant 打头、不许同一边连发
  function tbTail(s, stus) {
    const out = [], two = stus.length > 1;
    (s.transcript || []).slice(-30).forEach(function (m) {
      const role = m.role === "user" ? "user" : "assistant";
      const who = two && role === "assistant" ? (stus.find(function (c) { return c.id === m.who; }) || stus[0]).name + "：" : "";
      const last = out[out.length - 1];
      if (last && last.role === role) last.content += "\n" + who + m.text; else out.push({ role: role, content: who + m.text });
    });
    if (!out.length || out[0].role !== "user") out.unshift({ role: "user", content: "（上课了）" });
    return out;
  }
  const tbJSON = raw => (typeof extractJSON === "function" ? extractJSON(raw) : null) || {};
  async function tbStart(active, stus, subject, material, ctx) {
    const two = stus.length > 1;
    const sys = tbPersonas(stus, Object.assign({}, ctx, { subject: subject }))
      + "\n\n【这一步】" + tbU(stus, ctx) + " 要给" + (two ? stus.map(function (c) { return c.name; }).join("和") + "两个人" : "你") + "上一节『" + subject + "』。"
      + "为每个学生设想 " + (two ? 2 : 3) + " 个初学这门课的人【最常见、最真实】的误解（要具体到一句话能判对错，别是「不太懂」这种空话；跟各自的人设和见识对得上" + (two ? "；两个人的别重样" : "") + "），"
      + "再写开课前" + (two ? "两人" : "你") + "会说的一两句（照性子：期待、紧张、嘴硬、走神都行）。"
      + (material && material.text ? "\n老师给的教案（误解要贴着这里面的内容设）：\n" + String(material.text).slice(0, 6000) : "")
      + "\n【输出】只输出 JSON：{\"students\":[" + stus.map(function (c) { return "{\"who\":\"" + c.name + "\",\"misconceptions\":[\"误解\"]}"; }).join(",") + "],\"turns\":[{\"who\":\"名字\",\"say\":\"开课前说的一句\"}]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "请按上面的要求开始生成，直接给出结果。" }], {});
    const d = tbJSON(raw);
    const mis = [];
    (Array.isArray(d.students) ? d.students : []).forEach(function (x, si) {
      const c = tbWho(stus, x && x.who) || stus[si];
      (Array.isArray(x && x.misconceptions) ? x.misconceptions : []).map(function (t) { return String(t || "").trim(); }).filter(Boolean).slice(0, two ? 2 : 3)
        .forEach(function (t) { mis.push({ id: String(mis.length + 1), text: t, found: false, who: c.id }); });
    });
    // 老格式（单人时模型可能直接给 misconceptions 数组）也认
    if (!mis.length && Array.isArray(d.misconceptions)) d.misconceptions.slice(0, 3).forEach(function (t) { if (t) mis.push({ id: String(mis.length + 1), text: String(t), found: false, who: stus[0].id }); });
    if (!mis.length) throw new Error("没能设好这节课（模型没按格式回）：" + String(raw || "").slice(0, 80));
    const turns = (Array.isArray(d.turns) ? d.turns : (d.say ? [].concat(d.say).map(function (t) { return { who: stus[0].name, say: t }; }) : []))
      .filter(function (t) { return t && t.say; }).map(function (t) { return { role: "char", who: tbWho(stus, t.who).id, text: sayStr(t.say), ts: Date.now() }; });
    return { misconceptions: mis, transcript: turns };
  }
  async function tbTurn(active, s, stus, ctx) {
    const sys = tbPersonas(stus, Object.assign({}, ctx, { subject: s.subject })) + "\n\n" + tbScene(s, stus, tbU(stus, ctx))
      + "\n【现在的笔记】\n" + stus.map(function (c) { return "〔" + c.name + "〕\n" + (tbNote(s, c.id) || "（还没记）"); }).join("\n") + "\n\n" + tbFmt(stus);
    const raw = await callAI(active, sys, tbTail(s, stus), {});
    const d = tbJSON(raw);
    let turns = (Array.isArray(d.turns) ? d.turns : []).filter(function (t) { return t && t.say; }).map(function (t) { return { who: tbWho(stus, t.who).id, text: sayStr(t.say) }; });
    if (!turns.length && d.say) turns = [].concat(d.say).map(function (t) { return { who: stus[0].id, text: sayStr(t) }; });
    if (!turns.length) turns = [{ who: stus[0].id, text: String(raw || "").replace(/[{}"]/g, "").slice(0, 200) }];
    const notes = {};
    if (d.notes && typeof d.notes === "object") Object.keys(d.notes).forEach(function (k) { notes[tbWho(stus, k).id] = String(d.notes[k] || "").trim(); });
    else if (typeof d.note === "string") notes[stus[0].id] = d.note.trim();
    let hd = d.hand && typeof d.hand === "object" ? d.hand : (d.hand ? { who: stus[0].name, q: d.hand } : null);
    // 跟刚说过的那句重了就不举：去掉标点空白后互相包含即算同一句
    const bare = function (x) { return String(x || "").replace(/[\s（）()，。？！?!、,.…「」“”"'：:；;]/g, ""); };
    const hq = hd && bare(hd.q);
    if (!hq || turns.some(function (t) { const b = bare(t.text); return b && (b.indexOf(hq) >= 0 || hq.indexOf(b) >= 0); })) hd = null;
    return { turns: turns, notes: notes, fixed: (Array.isArray(d.fixed) ? d.fixed : []).map(String), hand: hd ? { who: tbWho(stus, hd.who).id, q: String(hd.q).trim() } : null };
  }
  async function tbAutoQuiz(active, s, stus) {
    const conv = (s.transcript || []).map(function (m) { return (m.role === "user" ? "老师" : "学生" + (stus.length > 1 ? "（" + (stus.find(function (c) { return c.id === m.who; }) || stus[0]).name + "）" : "")) + "：" + m.text; }).join("\n").slice(-8000);
    const sys = "下面是一节课的对话（老师在教『" + s.subject + "』）。只按【老师这节课真讲过的内容】出 3 道小测题，能用一两句话作答，别出没讲过的。\n【输出】只输出 JSON：{\"questions\":[\"题1\",\"题2\",\"题3\"]}";
    const raw = await callAI(active, sys, [{ role: "user", content: conv || "（这节课还没讲什么）" }], {});
    const d = tbJSON(raw);
    return (Array.isArray(d.questions) ? d.questions : []).map(String).filter(Boolean).slice(0, 5);
  }
  async function tbAnswer(active, s, stus, ctx, qs) {
    const sys = tbPersonas(stus, Object.assign({}, ctx, { subject: s.subject })) + "\n\n" + tbScene(s, stus, tbU(stus, ctx))
      + "\n【笔记】\n" + stus.map(function (c) { return "〔" + c.name + "〕\n" + (tbNote(s, c.id) || "（没记什么）"); }).join("\n")
      + "\n\n【这一步】下课了，老师出了小测，" + (stus.length > 1 ? "两个人各自答（别抄对方的，要抄也只能抄得半对）" : "你来答") + "。照【这节课真学到的】来答：笔记里有、听懂了的就答对；没讲过的、还误解着的，就照自己以为的答（会答错就答错，别硬凑正确答案）。用自己的口气，一题一两句。"
      + "\n【输出】只输出 JSON：{\"answers\":{" + stus.map(function (c) { return "\"" + c.name + "\":[\"第1题\",\"第2题\"]"; }).join(",") + "}}";
    const raw = await callAI(active, sys, [{ role: "user", content: qs.map(function (q, i) { return (i + 1) + ". " + q; }).join("\n") }], {});
    const d = tbJSON(raw), out = {};
    if (d.answers && !Array.isArray(d.answers)) Object.keys(d.answers).forEach(function (k) { out[tbWho(stus, k).id] = [].concat(d.answers[k] || []).map(String); });
    else if (Array.isArray(d.answers)) out[stus[0].id] = d.answers.map(String);
    return out;
  }
  async function tbReview(active, s, stus, ctx) {
    const sys = tbPersonas(stus, Object.assign({}, ctx, { subject: s.subject }))
      + "\n\n【这一步】刚上完 " + tbU(stus, ctx) + " 教的一节『" + s.subject + "』。\n"
      + stus.map(function (c) {
        const mis = tbMisOf(s, c.id), f = mis.filter(function (m) { return m.found; }).length;
        const q = (s.quiz || []).map(function (x, i) { const a = tbAns(x, c.id, s); return (i + 1) + ". " + x.q + " —— 答：" + ((a && a.a) || "") + (a && a.ok === true ? "（老师判对）" : a && a.ok === false ? "（老师判错）" : ""); }).join("\n");
        return "〔" + c.name + "〕老师帮 TA 纠正了 " + f + "/" + mis.length + " 个原来想错的地方。小测：\n" + (q || "（没考）");
      }).join("\n")
      + "\n\n现在" + (stus.length > 1 ? "两个人各自" : "") + "给老师写一张评教卡：照自己的性子写，几句话就好——哪儿讲得好、哪儿还是没懂、想对老师说点什么，都可以；别写成客套的五星好评。"
      + "\n【输出】只输出 JSON：{\"cards\":[" + stus.map(function (c) { return "{\"who\":\"" + c.name + "\",\"card\":\"评教卡正文\",\"stars\":1到5的整数}"; }).join(",") + "]}";
    const raw = await callAI(active, sys, [{ role: "user", content: "请按上面的要求开始生成，直接给出结果。" }], {});
    const d = tbJSON(raw), out = {};
    const cards = Array.isArray(d.cards) ? d.cards : (d.card ? [{ who: stus[0].name, card: d.card, stars: d.stars }] : []);
    cards.forEach(function (x) { if (x && x.card) out[tbWho(stus, x.who).id] = { card: String(x.card).trim().slice(0, 600), stars: Math.max(1, Math.min(5, Number(x.stars) || 4)) }; });
    if (!Object.keys(out).length) out[stus[0].id] = { card: String(raw || "").trim().slice(0, 600), stars: 4 };
    return out;
  }

  function TbList(props) {
    const skin = studyModeSkin("tb");
    const list = loadTb().slice().sort(function (a, b) { return (b.updated_at || 0) - (a.updated_at || 0); });
    return h("div", { ref: props.scrollRef, className: "flex-1 min-h-0 overflow-y-auto px-4 pb-8" },
      h("button", { onClick: props.onNew, className: "w-full active:opacity-70 flex items-center justify-between",
        style: { minHeight: 50, margin: "4px 0 13px", padding: "0 15px 0 17px", fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", background: skin.accent, color: STUDY_SKIN.paper, borderRadius: "16px 5px 16px 5px" } },
        h("span", null, "开一节课"), h("span", { style: { fontFamily: F_DISPLAY, fontSize: "calc(22px * var(--app-fs, 1))" } }, "+")),
      list.length === 0
        ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.fog, textAlign: "center", marginTop: 54, lineHeight: 1.9, whiteSpace: "pre-line" } },
            "你当老师，挑一两个角色当学生。\nTA 们心里藏着几个想错的地方，挖出来一个亮一个；\n讲得给 TA 们听懂了，才算你自己懂。")
        : list.map(function (s) {
            const stus = avatarsFor(tbIds(s), props.characters);
            const found = (s.misconceptions || []).filter(function (m) { return m.found; }).length;
            return h("button", { key: s.id, onClick: function () { props.onOpen(s.id); }, className: "w-full flex items-center gap-3 active:opacity-70",
              style: { minHeight: 76, marginBottom: 11, padding: "13px 13px 13px 16px", background: STUDY_SKIN.paper, border: "1px solid " + skin.accent + "55", borderRadius: "16px 5px 16px 5px", textAlign: "left" } },
              h("div", { className: "flex -space-x-2 shrink-0" }, stus.map(function (ch) { return h(Avatar, { key: ch.id, character: ch, size: 38, radius: 999 }); })),
              h("div", { className: "flex-1 min-w-0" },
                h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (typeof transShow === "function" ? transShow(s.subject) : s.subject)),
                h("div", { className: "truncate", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, marginTop: 3 } },
                  (stus.length ? stus.map(function (c) { return c.name; }).join("、") + " 当学生 · " : "") + "挖出 " + found + "/" + (s.misconceptions || []).length + ((s.reviews || s.review) ? " · 已下课" : "") + " · " + timeShort(s.updated_at))),
              h("span", { onClick: function (e) { e.stopPropagation(); props.onDel(s.id); }, style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "12px 6px" } }, "移除"));
          }));
  }
  function TbNew(props) {
    const skin = studyModeSkin("tb");
    const [picked, setPicked] = useState([]);
    const [subject, setSubject] = useState("");
    const [mat, setMat] = useState(null);
    const [busy, setBusy] = useState(false);
    const chars = (props.characters || []).filter(function (c) { return c && !c.npc; });
    const toggle = function (id) { setPicked(function (p) { return p.indexOf(id) >= 0 ? p.filter(function (x) { return x !== id; }) : p.concat([id]).slice(-2); }); };
    const go = async function () {
      const stus = picked.map(function (id) { return chars.find(function (c) { return c.id === id; }); }).filter(Boolean);
      if (!stus.length || !subject.trim() || busy) return;
      if (!props.active) { props.toast && props.toast("先去 设置·API 配一条线路"); return; }
      setBusy(true);
      try {
        const r = await tbStart(props.active, stus, subject.trim(), mat, props.ctx);
        const s = { id: "tb_" + Date.now(), char_ids: stus.map(function (c) { return c.id; }), char_id: stus[0].id, subject: subject.trim(), material: mat,
          misconceptions: r.misconceptions, notes: {}, transcript: r.transcript, created_at: Date.now(), updated_at: Date.now() };
        saveTb([s].concat(loadTb()));
        props.onCreated(s.id);
      } catch (e) { props.toast && props.toast("开课失败：" + ((e && e.message) || e)); } finally { setBusy(false); }
    };
    return h("div", { "data-wk": "studypage", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk } },
      h(StudyHead, { zh: "开一节课", mode: "tb", onBack: props.onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-5 pb-10" },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: skin.accent, margin: "18px 0 8px" } }, "教什么"),
        h("input", { "data-wk": "studyinput", value: subject, onChange: function (e) { setSubject(e.target.value.slice(0, 40)); }, placeholder: "光合作用 / 五十音 / 我的专业课第三章",
          className: "w-full outline-none", style: { fontFamily: F_DISPLAY, fontSize: "calc(18px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: "transparent", borderBottom: "1px solid " + STUDY_SKIN.line, paddingBottom: 6 } }),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: skin.accent, margin: "20px 0 8px" } }, "教案（可选）"),
        h("button", { onClick: function () { if (typeof pickTextFile === "function") pickTextFile(function (m) { setMat({ name: m.name, text: m.text }); }); },
          className: "w-full active:opacity-70", style: { textAlign: "left", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: mat ? STUDY_SKIN.ink : STUDY_SKIN.sub, border: "1px dashed " + STUDY_SKIN.line, borderRadius: 10, padding: "11px 12px", background: STUDY_SKIN.paper } },
          mat ? "📄 " + mat.name + "（点这里换一份）" : "上传你的笔记 / 课件（txt、md、PDF、Word）——误解会贴着它来设"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: skin.accent, margin: "20px 0 8px" } }, "谁来当学生（最多两个）"),
        h("div", { className: "grid grid-cols-2 gap-2" }, chars.map(function (c) {
          const at = picked.indexOf(c.id), on = at >= 0;
          return h("button", { key: c.id, onClick: function () { toggle(c.id); }, className: "flex items-center gap-2 active:opacity-70",
            style: { padding: "9px 10px", borderRadius: 12, background: on ? skin.soft : STUDY_SKIN.paper, border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), textAlign: "left" } },
            h(Avatar, { character: c, size: 30, radius: 999 }), h("span", { className: "truncate flex-1", style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, c.remark || c.name),
            on && picked.length > 1 ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: skin.accent } }, "座位 " + (at + 1)) : null);
        })),
        h("button", { onClick: go, disabled: busy, className: "w-full active:opacity-80 disabled:opacity-60",
          style: { marginTop: 24, padding: "13px 0", borderRadius: 12, background: skin.accent, color: STUDY_SKIN.paper, fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", opacity: picked.length && subject.trim() ? 1 : .45 } },
          busy ? "学生正在进教室…" : "上课")));
  }
  function TbThread(props) {
    const skin = studyModeSkin("tb");
    const [s, setS] = useState(function () { return loadTb().find(function (x) { return x.id === props.id; }); });
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState("");
    const [noteOpen, setNoteOpen] = useState(false);
    const [quizText, setQuizText] = useState("");
    const [stage, setStage] = useState(s && s.quiz ? "quiz" : "class");
    const [flash, setFlash] = useState(null);
    const endRef = React.useRef(null);
    React.useEffect(function () { endRef.current && endRef.current.scrollIntoView({ block: "end" }); }, [s && (s.transcript || []).length, stage]);
    if (!s) return null;
    const stus = tbIds(s).map(function (id) { return (props.characters || []).find(function (c) { return c.id === id; }) || { id: id, name: "学生", persona: "" }; });
    const two = stus.length > 1;
    const nameOf = function (id) { return (stus.find(function (c) { return c.id === id; }) || stus[0]).name; };
    const save = function (fn) { const n = patchTb(s.id, fn); setS(n); return n; };
    const run = async function (label, fn) { if (busy) return; if (!props.active) { props.toast && props.toast("先去 设置·API 配一条线路"); return; } setBusy(label); try { await fn(); } catch (e) { props.toast && props.toast("出错了：" + ((e && e.message) || e)); } finally { setBusy(""); } };
    // 你来教时发一份课件：正文收进这一条，学生下一轮照着读（不自动开口，等你讲）
    const tbFileRef = useRef(null);
    const sendTbFile = async function (file) {
      if (!file || busy) return;
      try { const e = await studyDocEntry(file, "", null);
        save(function (x) { return { transcript: (x.transcript || []).concat([{ role: "user", text: e.content, doc: e.doc, docChars: e.docChars, typed: "", ts: Date.now() }]) }; }); }
      catch (err) { props.toast && props.toast(String(err && err.message || "这份文件没读成")); }
    };
    const send = function () {
      const v = draft.trim(); if (!v) return;
      setDraft("");
      const cur = save(function (x) { return { transcript: (x.transcript || []).concat([{ role: "user", text: v, ts: Date.now() }]) }; });
      run("学生在想…", async function () {
        const r = await tbTurn(props.active, cur, stus, props.ctx);
        const hit = [];
        save(function (x) {
          const mis = (x.misconceptions || []).map(function (m) { if (!m.found && r.fixed.indexOf(m.id) >= 0) { hit.push(m); return Object.assign({}, m, { found: true, foundAt: Date.now() }); } return m; });
          const add = r.turns.map(function (t) { return { role: "char", who: t.who, text: t.text, ts: Date.now() }; });
          r.turns.forEach(function (t) { playVoice(stus.find(function (c) { return c.id === t.who; }), t.text); });
          if (r.hand) add.push({ role: "char", who: r.hand.who, text: "（举手）" + r.hand.q, hand: true, ts: Date.now() });
          const notes = Object.assign({}, x.notes || (x.note ? { [tbIds(x)[0]]: x.note } : {}), r.notes);
          return { misconceptions: mis, notes: notes, transcript: (x.transcript || []).concat(add) };
        });
        if (hit.length) { setFlash(hit); setTimeout(function () { setFlash(null); }, 4200); }
      });
    };
    const found = (s.misconceptions || []).filter(function (m) { return m.found; }).length, total = (s.misconceptions || []).length;
    const bubble = function (m, i) {
      const me = m.role === "user";
      const who = !me ? (stus.find(function (c) { return c.id === m.who; }) || stus[0]) : null;
      return h("div", { key: i, className: "flex py-1 " + (me ? "justify-end" : "items-start gap-2") },
        !me ? h(Avatar, { character: who, size: 32, radius: 999 }) : null,
        h("div", { style: { maxWidth: "78%", minWidth: 0 } },
          !me && two ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: STUDY_SKIN.fog, margin: "0 4px 2px" } }, who.name) : null,
          h("div", { "data-wk": "tbmsg", "data-me": me ? "1" : "0", style: { padding: "8px 12px", borderRadius: me ? "14px 4px 14px 14px" : "4px 14px 14px 14px",
            background: me ? skin.accent : STUDY_SKIN.paper, color: me ? STUDY_SKIN.paper : STUDY_SKIN.ink, border: me ? "none" : "1px solid " + (m.hand ? skin.accent : STUDY_SKIN.line),
            fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere", cursor: isVoice(m.text) ? "pointer" : undefined },
            onClick: isVoice(m.text) ? function () { playVoice(who, m.text); } : undefined }, m.doc ? docShow(m, "text") : voiceShow(m.text))));
    };
    const startQuiz = function (qs) { save(function () { return { quiz: qs.map(function (q) { return { q: q, ans: {} }; }) }; }); setStage("quiz"); };
    const answered = (s.quiz || []).some(function (x) { return stus.some(function (c) { return tbAns(x, c.id, s); }); });
    const reviewed = stus.some(function (c) { return tbReviewOf(s, c.id); });
    const grade = function (qi, id, ok) { save(function (y) { return { quiz: y.quiz.map(function (z, j) { if (j !== qi) return z; const prev = tbAns(z, id, y) || {}; return Object.assign({}, z, { ans: Object.assign({}, z.ans || {}, { [id]: Object.assign({}, prev, { ok: ok }) }) }); }) }; }); };
    const quizUi = stage === "quiz" ? h("div", { "data-wk": "tbquiz", style: { margin: "14px 0", padding: "14px", background: STUDY_SKIN.paper, border: "1px solid " + skin.accent + "66", borderRadius: 14 } },
      h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(16px * var(--app-fs, 1))", color: STUDY_SKIN.ink, marginBottom: 8 } }, "随堂小测"),
      !(s.quiz || []).length ? h("div", null,
        h("textarea", { "data-wk": "studyinput", value: quizText, onChange: function (e) { setQuizText(e.target.value); }, rows: 4, placeholder: "你来出题：一行一道",
          className: "w-full outline-none", style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.desk, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, padding: "9px 11px", resize: "none" } }),
        h("div", { className: "flex gap-2", style: { marginTop: 8 } },
          h("button", { onClick: function () { const qs = quizText.split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 8); if (qs.length) startQuiz(qs); }, className: "flex-1 active:opacity-70",
            style: { padding: "9px 0", borderRadius: 10, background: skin.accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", opacity: quizText.trim() ? 1 : .45 } }, "用我出的题"),
          h("button", { onClick: function () { run("正在按这节课出题…", async function () { const qs = await tbAutoQuiz(props.bgActive || props.active, s, stus); if (!qs.length) throw new Error("没出出题来"); startQuiz(qs); }); }, className: "flex-1 active:opacity-70",
            style: { padding: "9px 0", borderRadius: 10, border: "1px solid " + skin.accent, color: skin.accent, fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))" } }, "让系统出题")))
      : h("div", null,
        (s.quiz || []).map(function (x, i) {
          return h("div", { key: i, style: { padding: "9px 0", borderTop: i ? "1px dashed " + STUDY_SKIN.line : "none" } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink } }, (i + 1) + ". " + x.q),
            stus.map(function (c) {
              const a = tbAns(x, c.id, s); if (!a) return null;
              return h("div", { key: c.id, style: { marginTop: 6 } },
                h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: STUDY_SKIN.sub, lineHeight: 1.6 } }, c.name + "：" + a.a),
                h("div", { className: "flex gap-2", style: { marginTop: 4 } }, [[true, "✓ 对"], [false, "✗ 错"]].map(function (b) {
                  const on = a.ok === b[0];
                  return h("button", { key: String(b[0]), onClick: function () { grade(i, c.id, b[0]); },
                    style: { padding: "3px 12px", borderRadius: 999, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", border: "1px solid " + (on ? skin.accent : STUDY_SKIN.line), background: on ? skin.soft : "transparent", color: on ? skin.accent : STUDY_SKIN.sub } }, b[1]);
                })));
            }));
        }),
        !answered
          ? h("button", { onClick: function () { run((two ? "两个人" : stus[0].name) + "在答题…", async function () {
              const ans = await tbAnswer(props.active, s, stus, props.ctx, s.quiz.map(function (x) { return x.q; }));
              save(function (y) { return { quiz: y.quiz.map(function (z, j) { const o = {}; stus.forEach(function (c) { o[c.id] = { a: ((ans[c.id] || [])[j]) || "（这题空着没写）" }; }); return Object.assign({}, z, { ans: o }); }) }; }); }); },
              className: "w-full active:opacity-70", style: { marginTop: 10, padding: "10px 0", borderRadius: 10, background: skin.accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))" } }, "收卷，让" + (two ? "他们" : " " + stus[0].name + " ") + "答")
          : !reviewed ? h("button", { onClick: function () { run("在写评教卡…", async function () { const r = await tbReview(props.active, loadTb().find(function (y) { return y.id === s.id; }), stus, props.ctx); save(function () { return { reviews: r }; }); }); },
              className: "w-full active:opacity-70", style: { marginTop: 10, padding: "10px 0", borderRadius: 10, border: "1px solid " + skin.accent, color: skin.accent, fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))" } }, "判完了，让" + (two ? "他们" : " TA ") + "写评教卡") : null)) : null;
    const reviewUi = reviewed ? stus.map(function (c) {
      const rv = tbReviewOf(s, c.id); if (!rv) return null;
      const left = tbMisOf(s, c.id).filter(function (m) { return !m.found; });
      return h("div", { "data-wk": "block", key: c.id, "data-wk": "tbreview", style: { margin: "4px 0 14px", padding: "16px", background: skin.soft, borderRadius: 14, border: "1px solid " + skin.accent + "55" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", letterSpacing: ".14em", color: skin.accent } }, "评教卡 · " + c.name),
        h("div", { style: { fontSize: "calc(15px * var(--app-fs, 1))", color: skin.accent, margin: "4px 0 6px", letterSpacing: 2 } }, "★★★★★".slice(0, rv.stars) + "☆☆☆☆☆".slice(0, 5 - rv.stars)),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))", lineHeight: 1.75, color: STUDY_SKIN.ink, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(rv.card) : rv.card)),
        // 下课才揭晓：没挖出来的那几条（下次可以专门冲着它讲）
        left.length ? h("div", { "data-wk": "tbleft", style: { marginTop: 12, paddingTop: 10, borderTop: "1px dashed " + skin.accent + "66" } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: skin.accent, marginBottom: 4 } }, "还没挖出来的——" + c.name + " 到现在都以为："),
          left.map(function (m) { return h("div", { key: m.id, style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, lineHeight: 1.6 } }, "「", (typeof transShow === "function" ? transShow(m.text) : m.text), "」"); })) : null);
    }) : null;
    return h("div", { "data-wk": "studypage", "data-part": "tbthread", className: "h-full flex flex-col", style: { background: STUDY_SKIN.desk, position: "relative" } },
      h(StudyHead, { zh: s.subject, en: stus.map(function (c) { return c.name; }).join("、") + " 当学生", mode: "tb", onBack: props.onBack,
        right: stage === "class" && !s.quiz ? h("button", { onClick: function () { setStage("quiz"); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: skin.accent } }, "下课") : null }),
      // 误解进度：挖出来的亮出原文，没挖出来的是问号；两个人时按人分两行
      h("div", { "data-wk": "tbmis", className: "shrink-0", style: { padding: "9px 16px", borderBottom: "1px solid " + STUDY_SKIN.line, background: studyPaperA(.7) } },
        h("div", { className: "flex items-center justify-between" },
          h("span", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: skin.accent } }, (two ? "他们" : "TA ") + "心里想错的地方 · 挖出 " + found + "/" + total),
          h("button", { onClick: function () { setNoteOpen(function (v) { return !v; }); }, style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.sub } }, noteOpen ? "收起笔记" : "看笔记")),
        stus.map(function (c) {
          return h("div", { key: c.id, className: "flex flex-wrap items-center gap-1.5", style: { marginTop: 6 } },
            two ? h("span", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: STUDY_SKIN.sub, marginRight: 2 } }, c.name) : null,
            tbMisOf(s, c.id).map(function (m) {
              return h("span", { key: m.id, "data-found": m.found ? "1" : "0", style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", lineHeight: 1.45, padding: "3px 9px", borderRadius: 999,
                background: m.found ? skin.soft : "transparent", border: "1px " + (m.found ? "solid " + skin.accent : "dashed " + STUDY_SKIN.line), color: m.found ? STUDY_SKIN.ink : STUDY_SKIN.fog } }, m.found ? "✓ " + m.text : "？？？");
            }));
        }),
        noteOpen ? h("div", { "data-wk": "tbnote", style: { marginTop: 8, maxHeight: 200, overflowY: "auto", fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", lineHeight: 1.7, color: STUDY_SKIN.ink, whiteSpace: "pre-wrap", background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 10, padding: "8px 11px" } },
          stus.map(function (c) { return (two ? "〔" + c.name + " 的笔记〕\n" : "") + (tbNote(s, c.id) || "（还没记什么）"); }).join("\n\n")) : null),
      flash ? h("div", { "data-wk": "tbflash", style: { position: "absolute", left: 16, right: 16, top: 120, zIndex: 5, padding: "14px 16px", borderRadius: 14, background: skin.accent, color: STUDY_SKIN.paper, boxShadow: "0 10px 30px rgba(0,0,0,.18)" } },
        flash.map(function (m) { return h("div", { key: m.id, style: { marginTop: 4 } },
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", letterSpacing: ".12em", opacity: .85 } }, "挖出来了！" + nameOf(m.who || stus[0].id) + " 原来一直以为——"),
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: "calc(15.5px * var(--app-fs, 1))", marginTop: 4, lineHeight: 1.5 } }, "「", (typeof transShow === "function" ? transShow(m.text) : m.text), "」")); })) : null,
      h("div", { className: "flex-1 min-h-0 overflow-y-auto px-4", style: { paddingTop: 8, paddingBottom: 10 } },
        (s.transcript || []).map(bubble), quizUi, reviewUi,
        busy ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: STUDY_SKIN.fog, padding: "6px 4px" } }, busy) : null,
        h("div", { ref: endRef })),
      stage === "class" ? h("div", { className: "shrink-0 flex items-end gap-2 px-3", style: { paddingTop: 8, paddingBottom: "calc(env(safe-area-inset-bottom) * 0.6 + 10px)", borderTop: "1px solid " + STUDY_SKIN.line, background: studyPaperA(.92) } },
        h("input", { ref: tbFileRef, type: "file", accept: ANY_FILE, style: { display: "none" }, onChange: function (e) { const f = e.target.files && e.target.files[0]; e.target.value = ""; sendTbFile(f); } }),
        h("button", { "data-wk": "tbfile", "aria-label": "发一份课件", onClick: function () { tbFileRef.current && tbFileRef.current.click(); }, disabled: !!busy, className: "shrink-0 active:opacity-70 disabled:opacity-50",
          style: { width: 40, height: 40, borderRadius: 999, border: "1px solid " + STUDY_SKIN.line, background: STUDY_SKIN.paper, color: skin.accent, fontFamily: F_BODY, fontSize: "calc(16px * var(--app-fs, 1))" } }, "📄"),
        h("textarea", { "data-wk": "studyinput", value: draft, onChange: function (e) { setDraft(e.target.value); }, rows: 1, placeholder: two ? "讲课、提问、点名「" + stus[1].name + "你来说」…" : "讲课、提问、点名让 TA 复述…",
          className: "flex-1 outline-none", style: { fontFamily: F_BODY, fontSize: "calc(14.5px * var(--app-fs, 1))", color: STUDY_SKIN.ink, background: STUDY_SKIN.paper, border: "1px solid " + STUDY_SKIN.line, borderRadius: 14, padding: "9px 12px", resize: "none", maxHeight: 120 } }),
        h("button", { onClick: send, disabled: !!busy, className: "active:opacity-70 disabled:opacity-50", style: { padding: "9px 14px", borderRadius: 14, background: skin.accent, color: STUDY_SKIN.paper, fontFamily: F_BODY, fontSize: "calc(14px * var(--app-fs, 1))" } }, "讲")) : null);
  }

  window.StudyApp = StudyApp;
})();
