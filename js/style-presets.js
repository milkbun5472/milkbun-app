// ============================================================
// 文风预设台 · 数据层（style presets）
//
// 一处生产、三处消费：预设在这里搭好，线下 / 小剧场 / 同人文各自决定「吃不吃」。
// 不吃＝三处的行为和以前一模一样，一个字都不变（consumer 里全部走 presetOn 开关）。
//
// 为什么会有这个东西（Lisa 2026-08-23）：她发现小剧场的正文反而比线下干净。
// 查下来原因不是「小剧场没规矩」，恰恰相反——小剧场比单人线下【多】吃了五条：
// NARRATIVE_ANTI_CLICHE、INTIMATE_ANTI_CLICHE、镜头不随人物收缩、成段不要一句一行、
// 一次只演一拍。而线下一条都没有，还额外背着记忆库/行程/前情/霜骨一大堆事实块跟它抢权重。
// 所以这里做的第一件事，就是把那几条从小剧场里【原样】抽出来当模块，让线下也吃得到。
// 抽出来的是同一份字符串（下面三个常量），theater.js 直接引用，不留第二份会飘的副本。
// ============================================================
(function () {
  const KEY = "x_stylePresets";
  const MKEY = "x_styleModules";
  const OKEY = "x_styleModEdits";  // 她改过的内置模块（群友 2026-10-10 许愿：「内置的那些内容加上可以自定义」）：{ id: {name, hint, text} }   // 她自己导入的模块（别处的预设 json 拆出来的那种）
  const RUNS = "x_styleLabRuns";

  // ---- 从 theater.js 原样抽出来的三条（它现在引用这里，字面量只此一份）----
  const SM_BEAT = uName => "【节拍】一次回复只演【一拍】:你的一个反应、至多一次行动和随之的话;演到需要 " + uName + " 回应、选择或行动的位置就自然停下。不把几个情绪阶段压进同一拍(震惊、想通、劝阻、逼问要分几个来回演),不替 Ta 说出 Ta 没说出口的意图,也不自问自答替 Ta 推进。一拍限制的是【剧情推进量】,不是篇幅——同一拍之内照样要写足。";
  const SM_CAMERA = "【镜头不随人物收缩】角色的克制是【台词】的克制,不是【镜头】的克制。TA话少、冷淡、不外露,恰恰意味着叙述要接住更多:说这句话之前先做完的那个动作、停顿的那一下、手上正在做的事、TA注意到却没提起的东西、身体先于话给出的反应。绝不能因为TA是个冷淡的人就把段落缩成「我看着你。」——那不是克制,那是没写;TA不说的部分必须在纸面上有分量。每句台词旁边至少要有一处具体的、看得见的动作或环境细节;但也不许拿华丽形容词和情绪副词充数,要的是具体物件与动作,不是修饰。";
  const SM_PARAGRAPH = "【成段,不要一句一行】把动作、感觉、台词织进【连续的段落】里,一段通常三五句连着写;绝不要每写一句就换行空一段——一句一段会让整场戏看起来支离破碎、像剧本提纲而不是小说。「我看着你。」「我停了一下。」这种单句尤其不许独立成段,要么并进前后的叙述里,要么就删掉。只有真正需要一个停顿感的关键处,才允许一句独立成段,一整拍里至多用一次。\n【别学历史的排版】前文里如果全是短句短段,那是旧毛病,不是范例:照上面的要求写,不要模仿它。";

  // ---- 模块库 ----
  // text 可以是字符串，也可以是 ctx => 字符串（需要用户名/角色名时）。
  // builtinIn 列出「这个消费方本来就已经无条件塞过了」的场合——在那儿会被自动跳过，
  // 免得同一条规矩在一个 prompt 里出现两遍（重复的规矩不会更管用，只会挤掉别的）。
  const CATS = [
    {
      id: "camera", zh: "镜头", hint: "写的时候镜头往哪儿放、看多近",
      mods: [
        { id: "cam_no_shrink", name: "镜头不随人物收缩", hint: "冷淡的人不等于短段落——TA不说的部分要在纸面上有分量", text: SM_CAMERA, builtinIn: ["theater"] },
        { id: "cam_hands", name: "近景在手上", hint: "优先写手正在摆弄的具体物件，而不是脸上的表情", text: "【近景在手上】每一段里至少有一次把镜头落到【手正在做的事】上:拿着什么、怎么拿的、放下时碰到了什么、指腹蹭到的是哪种材质。人物的状态先从手上泄出来,再轮到脸和话。不要连着写两段「TA看着我」「我看着TA」——视线不是动作,手才是。" },
        { id: "cam_offstage", name: "画外", hint: "让不在场的东西通过声音和痕迹存在", text: "【画外】这个场景不止有你们两个人份的空气:隔壁的动静、外面的车、锅里还在响的东西、没关的窗、上一个人留下的痕迹——每一拍允许有一到两处来自画外的信息进来,它们不需要被解释,出现过就行。但不要为了有氛围而持续往里加新的声音光影,画外是偶尔漏进来的,不是背景音轨。" }
      ]
    },
    {
      id: "layout", zh: "排版", hint: "段落长什么样、标点怎么用",
      mods: [
        { id: "lay_paragraph", name: "成段，不要一句一行", hint: "一段三五句连着写，别写成剧本提纲", text: SM_PARAGRAPH, builtinIn: ["theater"] },
        { id: "lay_no_markdown", name: "不用 markdown", hint: "禁止 *动作* 星号、井号标题、分隔线", text: "【纯散文格式】正文里不许出现任何标记语言:不用星号包动作(*TA笑了*)、不用井号标题、不用分隔线、不用列表符号、不用粗体斜体。动作和心理直接写进句子里,靠语言本身区分,不靠符号。" },
        { id: "lay_dialogue_quote", name: "对话用引号", hint: "台词一律「」或“”，不用破折号引导", text: "【对话格式】所有说出口的话一律用引号包起来;没说出口的想法不加引号、也不用括号标注。不要用破折号引导台词,不要把台词单独顶格排成剧本。" },
        { id: "lay_no_period", name: "句尾不硬凑句号", hint: "该断就断，不为整齐而补标点", text: "【标点跟着语气走】不要为了整齐给每句都补上句号:话说到一半被打断就断在那里,气没喘匀就用逗号连下去,一个词能成一句就让它成一句。省略号和破折号有实际用处时才用,不要拿来充节奏。" }
      ]
    },
    {
      id: "beat", zh: "节拍", hint: "一次推进多少、在哪儿停",
      mods: [
        { id: "beat_one", name: "一次只演一拍", hint: "演到需要对方行动的位置就停", text: ctx => SM_BEAT((ctx && ctx.uName) || "对方"), builtinIn: ["theater"] },
        { id: "beat_no_closer", name: "不写收尾句", hint: "最后一句不许是总结、感慨或情绪定调", text: "【不写收尾句】一段的最后一句不许是总结、不许是感慨、不许给这一拍下情绪定语(「那一刻我忽然明白…」「空气里只剩下…」「有些东西已经不一样了」这类一概不要)。就停在最后一个真实发生的动作或一句话上,哪怕看起来没收住——没收住是对的,生活本来就不给收尾句。" },
        { id: "beat_uneven", name: "节奏不匀", hint: "允许一段很长一段很短，不平均分配", text: "【节奏不匀】不要每段都写成差不多的长度。真正在发生事的地方可以写很长,过场的地方两句就够。不许按「环境一句→动作一句→心理一句→台词一句」的固定配比轮流交作业;这一刻值得停留在哪儿就停留在哪儿,别的部分允许一笔带过。" }
      ]
    },
    {
      id: "anticliche", zh: "去八股", hint: "把最常见的几套模板明确点名禁掉",
      mods: [
        { id: "ac_no_ceo", name: "别滑进霸总腔", hint: "点名禁掉攥手腕/往怀里带/冷笑/挑眉那一整套", text: "【别滑进霸总腔】下面这些是网文霸总的【现成模板】,一律不许用:\n· 动作模板:攥住/扣住手腕、捏下巴抬起脸、往怀里带/揽进怀里、拦在身前、抵在墙上、拇指碾过腕骨或唇角、手指收紧。\n· 表情模板:冷笑、嗤笑、挑眉、勾唇、眯起眼、没什么温度的笑、眼底暗了暗。\n· 句式模板:「TA没说话,只是……」「空气瞬间凝固」「TA的声音低了下来」「不容拒绝地」「不由分说」。\n· 旁白模板:替人物盖章定性(「这个男人向来说一不二」「TA从不解释」)。\n禁的是【模板】,不是强势的人物:TA照样可以强硬、可以动手、可以不讲道理——但要用这个人自己会做的具体动作去写,不许套上面这几张现成的皮。" },
        { id: "ac_no_label", name: "不给情绪贴标签", hint: "写征兆，不写结论", text: "【不给情绪贴标签】不许直接写出情绪的名字(愤怒、失落、慌乱、心疼、委屈、释然…),也不许用「TA感到…」「她意识到…」这种句式把结论端出来。只写征兆:动作变了、说话的速度变了、手上的事停了、注意力跑到别处去了。读者自己会读出来;你一说出名字,那份情绪就死了。" },
        { id: "ac_no_organ", name: "器官式反应", hint: "心脏漏拍/喉结滚动/瞳孔骤缩，全禁", text: "【器官式反应一概不要】心脏漏了一拍、心跳骤停、喉结滚动、瞳孔骤缩、呼吸一滞、血液冲上头顶、耳根发烫、后背发凉、指尖发麻——这一整类拿器官当情绪计量表的写法全部禁用。身体反应要写就写具体的、有来由的:手上的东西没拿稳、往后退了半步、把话咽回去改了个说法。" },
        { id: "ac_metaphor_quota", name: "比喻限量", hint: "一段最多一个，且必须来自这个人真的见过的东西", text: "【比喻限量】一整段最多一个明喻或暗喻,超了就删。用的喻体必须是【这个人物在TA的生活里真的见过的东西】——TA没进过实验室就别用显微镜作比,没见过海就别写像潮水。宁可不打比方,直接把那个东西本身写清楚。" },
        { id: "ac_no_echo", name: "不重说一遍", hint: "同一个意思不许换个说法再写一次", text: "【不重说一遍】一个意思写过一次就不要再换个说法写第二次。写了动作就不要再用旁白解释这个动作说明了什么;写了台词就不要再补一句它其实是什么意思。段落里每出现一句「也就是说/换句话说/仿佛在说」性质的句子,就删掉它。" }
      ]
    },
    {
      id: "craft", zh: "笔法", hint: "具体怎么下笔的技法",
      mods: [
        { id: "craft_object", name: "具体名词优先", hint: "能用名词就不用形容词", text: "【具体名词优先】能用一个具体的名词说清的,就不要用形容词堆:不写「昂贵的香水味」写它是什么味道,不写「破旧的房间」写墙上那块起皮的地方。每段里形容词的总数应该少于名词和动词;删掉一个形容词句子还成立,那它就该删。" },
        { id: "craft_subtext", name: "台词带潜台词", hint: "人说的从来不是TA真正想说的", text: "【台词带潜台词】人在意的事很少直接说出口。台词优先写成【绕开真正想说的那句】:问一件不相干的小事、挑一个无关紧要的毛病、答非所问、忽然说起别的。真正的意思由这个绕法本身透出来。整场里至多允许一句人物真的把心里话直说,而且要留到值得的位置。" },
        { id: "craft_env_actor", name: "环境参与", hint: "环境不是布景板，要真的干扰到人", text: "【环境参与】环境不是描写完就撂在一边的布景:它要在这一拍里真的干扰到人——东西倒了得去扶、水开了得去关、有人经过就得压低声音、光太暗就得凑近才看得清。每次写环境都要问一句「它让谁改变了动作」,答不上来就别写。" },
        { id: "craft_body_first", name: "身体先于话", hint: "先有反应，后有决定说什么", text: "【身体先于话】人先有身体反应,再决定说什么。写一句台词之前,先给出说这句话之前那半秒身体做了什么:停下手里的事、换了个站姿、把视线移开、咽了一下才开口。顺序不许倒过来——不要先说完话再补一个动作当装饰。" },
        { id: "craft_time_texture", name: "时间有质感", hint: "等待和间隔要真的被写出来", text: "【时间有质感】等待、沉默和间隔要占真实的篇幅,不许用「过了一会儿」「许久」一笔带过。这几秒里有东西在继续走:锅还在响、雨还在下、TA手上的活没停。让读者跟着一起等完那段时间,而不是被通知时间过去了。" },
        { id: "craft_withhold", name: "有意不写", hint: "最重的那句留白，让读者自己补", text: "【有意不写】整场里最重的那个意思,不要写出来。铺到它明明白白摆在那儿的时候就停手——换个动作、岔开话题、让人物去做点别的。留白不是省略信息,是把已经足够清楚的东西交给读者自己完成;每场至少要有一处这样的地方。" }
      ]
    },
    {
      id: "voice", zh: "声音", hint: "叙述者是谁、TA怎么称呼人",
      mods: [
        { id: "voice_register", name: "称谓锚", hint: "不用「这女人/那家伙/这丫头」这类类型化叫法", text: "【称谓锚】心里想到对方时,用这个人物【自己真的会用】的称呼——名字、小名、或者TA习惯的那个叫法。「这女人」「那女人」「这丫头」「这小东西」「那家伙」这类类型化的叫法一律不许出现,除非人设里写明了TA就是这么叫她的。这一条在内心独白和心声里尤其要守,那正是网文腔最容易钻进来的地方。" },
        { id: "voice_no_narrator", name: "叙述者不评价", hint: "叙述者只呈现，不给人物盖章", text: "【叙述者不评价】叙述的那个声音只负责呈现,不负责评判:不许出现「TA这个人向来…」「她大概是这世上最…」这种替人物盖章的句子,也不许由叙述来夸自己笔下的人好看、厉害、危险。人物是什么样,让TA做的事说明。" }
      ]
    },
    {
      id: "intimacy", zh: "亲密戏", hint: "尺度上去之后最容易垮的几处",
      mods: [
        { id: "int_no_purple", name: "不写紫色散文", hint: "尺度上来了，形容词反而要更少", text: "【不写紫色散文】亲密段落里形容词和比喻要比平时【更少】,不是更多。禁止用「灭顶」「席卷」「支离破碎」「化成一滩水」这类夸张动词和整段的抽象排比。越到这种时候越写具体:谁在哪儿、手放在什么位置、衣服卡在哪里、谁先停下来的。" },
        { id: "int_concrete", name: "靠动作推进", hint: "亲密戏也是有先后顺序的具体事件", text: "【亲密戏也靠动作推进】它和别的场景一样是一连串有先后、有因果的具体动作,不是一团情绪。每一步都要能说清是谁做的、下一步为什么是这一步。中间照样可以有笨拙、有打断、有说错话、有停下来问一句——那些才是让它像真的发生过的东西。" },
        { id: "int_after", name: "留出之后", hint: "别在高点收尾，写完之后那几分钟", text: "【留出之后】不要停在最高的那一下。写完之后那几分钟:谁先起来的、谁去关的灯、话是怎么重新接上的、有没有人假装刚才没发生。收在这里比收在高点更有余味。" }
      ]
    }
  ];

  const MODULES = {};
  CATS.forEach(c => c.mods.forEach(m => { MODULES[m.id] = Object.assign({ cat: c.id }, m); }));

  // ---- 存取 ----
  const loadJ = (k, d) => { try { return typeof loadJSON === "function" ? loadJSON(k, d) : JSON.parse(localStorage.getItem(k) || JSON.stringify(d)); } catch (e) { return d; } };
  const saveJ = (k, v) => { try { if (typeof saveJSON === "function") saveJSON(k, v); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { throw new Error("存不下了，可能是本地存储满了"); } };

  // ---- 她自己导入的模块 ----
  // 内置模块是我写的，改不了；导入的模块跟它们平级：一样能勾、能排序、能删。
  // 单独存一个键，这样内置那份以后我改版不会把她导的东西冲掉。
  function userModules() {
    const a = loadJ(MKEY, []);
    return (Array.isArray(a) ? a : []).filter(m => m && m.id && String(m.text || "").trim());
  }
  function saveUserModules(next) { saveJ(MKEY, next || []); return next || []; }
  function removeUserModule(id) { return saveUserModules(userModules().filter(m => m.id !== id)); }
  // 整组删（群友 2026-10-25：同一份预设导了好几次，只能一条条删）：这一组的模块全删，
  //   预设里勾着的这几条一并拿掉；导入时顺手建的那份预设（sp_ + 组名）删空了、又没有手写段，就一起删
  function removeUserCat(cat) {
    const gone = new Set(userModules().filter(m => (m.cat || "imported") === cat).map(m => m.id));
    if (!gone.size) return 0;
    saveUserModules(userModules().filter(m => !gone.has(m.id)));
    const twin = "sp_" + cat;
    save(list().map(p => p && Array.isArray(p.mods) ? Object.assign({}, p, { mods: p.mods.filter(id => !gone.has(id)) }) : p)
      .filter(p => !(p && p.id === twin && !(p.mods || []).length && !String(p.free || "").trim())));
    return gone.size;
  }
  // 内置模块改过的话，读到的就是改后的那一份；内置原文一个字不动，「恢复原样」就是删掉这一条改动。
  //   text 是函数的那几条（按字数／场景现算的）不让改——改成死字就把那份「现算」弄没了。
  function modEdits() { const o = loadJ(OKEY, {}); return o && typeof o === "object" ? o : {}; }
  function withEdit(m, edits) {
    const e = (edits || modEdits())[m.id];
    if (!e || typeof m.text === "function") return m;
    return Object.assign({}, m, { name: e.name || m.name, hint: e.hint != null ? e.hint : m.hint, text: e.text || m.text, edited: true });
  }
  function moduleById(id) {
    if (MODULES[id]) return withEdit(MODULES[id]);
    return userModules().find(m => m.id === id) || null;
  }
  function canEditModule(id) { return !!(MODULES[id] ? typeof MODULES[id].text !== "function" : userModules().some(m => m.id === id)); }
  // 改一条：内置的存成改动，自己写的／导入的原地改
  function saveModuleEdit(id, patch) {
    const name = String((patch && patch.name) || "").trim(), text = String((patch && patch.text) || "").trim();
    if (!name || !text) throw new Error("名字和内容都要有");
    const hint = String((patch && patch.hint) || "").trim();
    if (MODULES[id]) {
      if (typeof MODULES[id].text === "function") throw new Error("这一条是按场景现算的，不能改");
      const o = modEdits(); o[id] = { name, hint, text }; saveJ(OKEY, o); return;
    }
    const cur = userModules();
    if (!cur.some(m => m.id === id)) throw new Error("找不到这一条了");
    saveUserModules(cur.map(m => m.id === id ? Object.assign({}, m, { name, hint: hint || m.hint, text }) : m));
  }
  function resetModule(id) { const o = modEdits(); if (o[id]) { delete o[id]; saveJ(OKEY, o); } }
  // 自己从头写一条：跟导入的模块住在一起，单独一格「我写的」
  function addUserModule(patch) {
    const name = String((patch && patch.name) || "").trim(), text = String((patch && patch.text) || "").trim();
    if (!name || !text) throw new Error("名字和内容都要有");
    const m = { id: "um_" + Date.now(), cat: "mine", catZh: "我写的", catHint: "你自己写的模块", name, hint: String((patch && patch.hint) || "").trim() || "我写的", text, user: true };
    saveUserModules(userModules().concat([m]));
    return m;
  }
  // 内置分类 + 导入分类（按 cat 归堆，顺序按第一次出现）
  function allCats() {
    const edits = modEdits();
    const out = CATS.map(c => Object.assign({}, c, { mods: c.mods.map(m => withEdit(Object.assign({ cat: c.id }, m), edits)) }));
    const seen = {};
    userModules().forEach(m => {
      const id = m.cat || "imported";
      if (!seen[id]) { seen[id] = { id: id, zh: m.catZh || "我导入的", hint: m.catHint || "", mods: [], user: true }; out.push(seen[id]); }
      seen[id].mods.push(m);
    });
    return out;
  }
  // 导入一整包：{ modules:[{id?,cat?,catZh?,name,hint?,text}], presets:[{id?,name,mods?,free?,freePos?}] }
  // id 相同就原地覆盖，同一包导两次不会变出两份。
  function importBundle(data) {
    const d = data || {};
    if (!Array.isArray(d.modules) && !Array.isArray(d.presets)) throw new Error("这个 json 里没有 modules 也没有 presets");
    let mN = 0, pN = 0;
    if (Array.isArray(d.modules) && d.modules.length) {
      const cur = userModules();
      const map = {};
      cur.forEach(m => { map[m.id] = m; });
      d.modules.forEach(function (m, i) {
        const text = String((m && m.text) || "").trim();
        const name = String((m && m.name) || "").trim();
        if (!text || !name) return;
        const id = String((m && m.id) || "").trim() || ("um_" + i + "_" + name.replace(/\s+/g, "").slice(0, 12));
        if (MODULES[id]) return;                    // 不许顶掉内置模块
        map[id] = { id: id, cat: String((m && m.cat) || "imported"), catZh: String((m && m.catZh) || "我导入的"),
          catHint: String((m && m.catHint) || ""), name: name, hint: String((m && m.hint) || "").trim() || "导入的模块", text: text, user: true };
        mN++;
      });
      saveUserModules(Object.keys(map).map(k => map[k]));
    }
    if (Array.isArray(d.presets) && d.presets.length) {
      const cur = list();
      const map = {};
      cur.forEach(p => { map[p.id] = p; });
      d.presets.forEach(function (p, i) {
        const name = String((p && p.name) || "").trim();
        if (!name) return;
        const id = String((p && p.id) || "").trim() || ("sp_imp_" + i + "_" + name.replace(/\s+/g, "").slice(0, 10));
        map[id] = { id: id, name: name, mods: Array.isArray(p.mods) ? p.mods.slice() : [],
          free: String((p && p.free) || ""), freePos: p && p.freePos === "before" ? "before" : "after", ts: 0 };
        pN++;
      });
      save(Object.keys(map).map(k => map[k]));
    }
    return { modules: mN, presets: pN };
  }

  // 一条一条写好的那种预设 json（群友 2026-10-16 截图：导进来报「没有 modules／presets」）：
  //   { prompts:[{identifier,name,content,enabled,marker}], prompt_order:[{order:[{identifier,enabled}]}] } → 一条 prompt 一个模块、整份一条预设。
  //   marker（聊天记录、人设这些占位）和空内容的跳过；开关照原样：关着的进模块库，但不勾进这份预设。
  function fromPromptList(d, fallbackName) {
    // 认得的形状不止 prompts 一种（她 2026-10-25 截到导入失败）：世界书那种 entries（对象或数组）、别的叫法的一串块也认——
    //   判据只看「是不是一串带正文的块」：每块有 content／text／prompt／value 其一是字符串
    const bodyOf = x => x && typeof x === "object" ? [x.content, x.text, x.prompt, x.value].find(v => typeof v === "string") : undefined;
    const looksList = a => Array.isArray(a) && a.some(x => typeof bodyOf(x) === "string");
    const asArr = v => Array.isArray(v) ? v : v && typeof v === "object" ? Object.keys(v).map(k => v[k]) : null;
    let ps = d && Array.isArray(d.prompts) ? d.prompts : looksList(d) ? d : null;
    if (!ps && d && typeof d === "object") {
      for (const k of ["entries", "items", "blocks", "modules_list", "data", "list"]) { const a = asArr(d[k]); if (looksList(a)) { ps = a; break; } }
      if (!ps) for (const k of Object.keys(d)) { const a = asArr(d[k]); if (looksList(a)) { ps = a; break; } }
    }
    if (!ps) return null;
    ps = ps.map(x => x && typeof x === "object" ? Object.assign({}, x, {
      content: bodyOf(x),
      name: x.name || x.comment || x.title || x.identifier,
      enabled: x.enabled === false || x.disable === true || x.disabled === true ? false : x.enabled
    }) : x);
    if (Array.isArray(ps) && ps.some(x => x && typeof x.order === "number")) ps = ps.slice().sort((a, b) => ((a && a.order) || 0) - ((b && b.order) || 0));
    const byIdt = {}; ps.forEach(x => { if (x && x.identifier) byIdt[x.identifier] = x; });
    const po = Array.isArray(d.prompt_order) ? d.prompt_order : [];
    const ord = (po.find(x => x && String(x.character_id) === "100001") || po[po.length - 1] || {}).order;
    const seq = Array.isArray(ord) && ord.length ? ord.map(o => ({ p: byIdt[o.identifier], on: o.enabled !== false })).filter(x => x.p) : ps.map(p => ({ p, on: p.enabled !== false }));
    const tag = Date.now().toString(36), cat = "pl_" + tag, catZh = "导入的预设 · " + (String(fallbackName || "").trim() || "预设").slice(0, 16);
    const modules = [], on = [];
    seq.forEach((x, i) => {
      const c = x.p; if (!c || c.marker) return;
      const text = String(c.content || c.text || "").trim(); if (!text) return;
      const id = "um_pl_" + tag + "_" + i;
      modules.push({ id, cat, catZh, catHint: "从导入的预设里拆出来的，每条原样", name: String(c.name || c.identifier || ("第" + (i + 1) + "条")).trim().slice(0, 30), hint: "导入的", text });
      if (x.on) on.push(id);
    });
    if (!modules.length) return null;
    return { modules, presets: [{ id: "sp_pl_" + tag, srcCat: cat, name: (String(fallbackName || "").trim() || "导入的预设").slice(0, 24), mods: on }] };   // srcCat：复制一份以后还认得是哪一格
  }
  // preset: { id, name, mods:[moduleId...]（数组顺序就是喂进去的顺序）, free:"手写/导入的整段", freePos:"before"|"after", ts }
  // 线下老的那排文风搬进来（她 2026-12-12「这俩是不是一样的，收一下」）：内置五种和她以前自定义、导入的（x_offlineStyles），
  //   各变成一份只有手写段的预设，id 固定是 sp_old_<原来的 key>，以前选了它的那一局照这个 id 接上；x_offlineStyles 原样留着不删。
  //   只补没有的：她删掉某一份以后不会再冒出来（记在 x_spOldDone 里）
  const OLD_ID = key => "sp_old_" + String(key || "");
  function migrateOld(cur) {
    const done = loadJ("x_spOldDone", []), seen = Array.isArray(done) ? done : [];
    let builtin = [];
    try { builtin = (typeof OFFLINE_STYLES !== "undefined" ? OFFLINE_STYLES : []).filter(x => x && x.key !== "default" && String(x.prompt || "").trim()); } catch (e) {}
    const custom = (loadJ("x_offlineStyles", []) || []).filter(x => x && x.key && String(x.prompt || "").trim());
    const add = builtin.concat(custom).filter(x => seen.indexOf(x.key) < 0 && !cur.some(p => p && p.id === OLD_ID(x.key)))
      .map((x, i) => ({ id: OLD_ID(x.key), name: String(x.name || "文风").slice(0, 24), mods: [], free: String(x.prompt), freePos: "after", ts: Date.now() + i, fromOld: x.key }));
    const all = builtin.concat(custom).map(x => x.key);
    if (!add.length && all.every(k => seen.indexOf(k) >= 0)) return cur;
    const next = cur.concat(add);
    if (add.length) saveJ(KEY, next);
    saveJ("x_spOldDone", Array.from(new Set(seen.concat(all))));
    return next;
  }
  // 每次都看一眼：秋秋那张 style 卡还是往 x_offlineStyles 写，写进来的下一次打开文风就出现在这一排
  function list() { let a = loadJ(KEY, []); a = Array.isArray(a) ? a : []; try { a = migrateOld(a); } catch (e) {} return a; }
  function save(next) { saveJ(KEY, next || []); return next || []; }
  function byId(id) { return list().find(p => p && p.id === id) || null; }
  function upsert(p) {
    const cur = list();
    const i = cur.findIndex(x => x && x.id === p.id);
    const next = i >= 0 ? cur.map(x => x.id === p.id ? Object.assign({}, x, p) : x) : cur.concat([p]);
    save(next); return next;
  }
  function remove(id) { const next = list().filter(p => p && p.id !== id); save(next); return next; }

  // 新开一条预设：一条预设长什么样（id 怎么起、哪几格有默认值）只写在这一处。
  //   文风台的「＋新建」「做个副本」和小窝导入的文风都从这儿拿，不许各自再抄一遍那串字面量。
  //   id 和 ts 一律重新给：拿一条现成的当种子（做副本）时，不会跟原来那条撞上。
  function newPreset(seed) {
    const p = Object.assign({ name: "新预设", mods: [], free: "", freePos: "after" }, seed || {});
    p.id = "sp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    p.ts = Date.now();
    upsert(p); return p;
  }

  // ---- 组装 ----
  // surface: "offline" | "theater" | "fanfic"。builtinIn 命中的模块在那个 surface 会被跳过。
  function textFor(preset, surface, ctx) {
    const p = typeof preset === "string" ? byId(preset) : preset;
    if (!p) return "";
    const rows = (p.mods || [])
      .map(moduleById)
      .filter(m => m && !(surface && m.builtinIn && m.builtinIn.indexOf(surface) >= 0))
      .filter(m => !(surface === "online" && typeof m.text === "function"))   // 按场景现算的（字数、镜头这类）是写叙述用的，线上不带
      .map(m => typeof m.text === "function" ? m.text(ctx || {}) : m.text)
      .filter(x => String(x || "").trim());
    const free = String(p.free || "").trim();
    const parts = free && p.freePos === "before" ? [free].concat(rows) : rows.concat(free ? [free] : []);
    return parts.join("\n\n");
  }

  // 三处消费方共用的外壳。以前这段话在 engine.js 里抄了两份（单人线下 + 群线下），
  // 现在只此一份；末尾那句关于【本场口味】的说明是新加的：口味块挪到文风之后了，
  // 得说清它只调这一场的节奏，不许翻掉文风本身的句式规矩。
  function wrap(styleText) {
    const s = String(styleText || "").trim();
    if (!s) return "";
    return "【文风要求 · 文体层最高优先】以下这份文风由用户亲自设定，在【句式、意象、比喻、格式、节奏、禁用词、段落安排】这些【怎么写】的事情上，它高于上文任何通用叙事准则——两边冲突时一律以它为准（例如它若禁止一切明喻，那就一个「像／似的／仿佛」都不许有，上文的「每段最多一次」不作数）。\n但它管的只是文体：人称、视角归属、场景与事实的连续性、不替用户做决定这些硬规矩不受它影响。下文若还有【本场口味】，那只调这一场的节奏与关注点，不改这份文风的句式与用词规矩。\n\n" + s;
  }

  // 消费方的统一入口：开关关着就返回空串，调用处照旧走它原来的那条路。
  function blockFor(holder, surface, ctx) {
    if (!holder || !holder.presetOn || !holder.presetId) return "";
    return textFor(holder.presetId, surface, ctx);
  }

  // ---- 测试台的固定剧本 ----
  // 必须固定：换了场景就没法比较两份预设谁写得好。四个场景覆盖不同的失败模式。
  const TEST_SCENES = [
    { id: "quiet", name: "安静的一场", setting: "深夜的厨房，只开了抽油烟机上那盏灯。TA在洗今天最后一只碗，水声不大。你刚从外面回来，还没换鞋。", user: "我把钥匙丢在台面上，没说话。" },
    { id: "friction", name: "有摩擦的一场", setting: "傍晚的客厅。一件说好了要办的事TA没办，你今天才知道。电视开着但没人在看。", user: "「你什么时候打算告诉我？」" },
    { id: "close", name: "靠得很近的一场", setting: "散场后的车里，还没发动。外面在下小雨，雨刷没开，玻璃上全是水。", user: "我伸手把TA领口那颗歪掉的扣子扶正了。" },
    { id: "walk", name: "在外面走的一场", setting: "冬天的傍晚，你们沿着一条商铺快关门的街往回走，谁都没提刚才那件事。", user: "我走慢了一点，等TA跟上来。" }
  ];

  function loadRuns() { const a = loadJ(RUNS, []); return Array.isArray(a) ? a : []; }
  function pushRun(r) { const next = [r].concat(loadRuns()).slice(0, 12); saveJ(RUNS, next); return next; }
  function clearRuns() { saveJ(RUNS, []); return []; }

  // 试写一段。走和线下同一套叙事底座，但不带记忆库/行程/前情——测试台要的是
  // 干净对照：同一个人设、同一个场景、只有预设不同，输出的差别才算得上是预设的差别。
  //
  // ⚠️最低字数必须真的兑现。第一版这里是裸调一次就完，她设 1500 结果吐了 200
  // （2026-08-23）——线下有 ensureOfflineMinimumScene 兜底补写，测试台没有，
  // 于是同一个模型在两边表现完全不同，那对照就白比了。这里补一套同样的补写循环。

  function visibleCount(t) {
    return typeof offlineVisibleCharCount === "function"
      ? offlineVisibleCharCount(t)
      : String(t == null ? "" : t).replace(/\s/g, "").length;
  }

  // ⭐一次调用写够，别拿多次调用去补（她 2026-08-24：「别处用差不多的站子，
  // 一次调用就能生成那么多不被截断，我只要一次调用」）。
  // 翻了她那份 Ako 1.91 预设，配方就三样，我三样都做错了：
  //   ① openai_max_tokens: 65535   —— 它是【天花板】不是预付款，给大了不多花钱，
  //      给小了才要命：思考模型的推理 token 也算在里面，我给 7900，推理吃掉一大半，
  //      剩下的额度只够两百来字。上下文 100w 是输入侧，跟这个无关。
  //   ② content_minimal_words: 1500 / content_max_words: 2000 —— 下限【和上限】一起给。
  //      只给下限，模型没有目标区间，写到哪算哪。
  //   ③ 字数锁 —— 明确让它自己数着写：没到下限就继续，不提示不收尾；到了就停。
  // 三样齐了就是一次调用的事，不需要补写阶梯。
  const OUT_CEILING = 65000;    // 中转会自行 clamp 到模型上限
  const tokensFor = chars => Math.min(OUT_CEILING, Math.max(16000, Math.ceil(Math.max(200, chars) * 3) + 8000));

  // 有的线路会因为 max_tokens 超过模型上限直接报错（多数中转是 clamp，少数不是）。
  // 只为这一种错退一档重试，别为它平白给所有人降配。
  const tooBig = e => /max_tokens|max output|maximum.*token|too large|invalid.*token/i.test(String((e && e.message) || e || ""));

  // 这条线路到底能不能流式，以及为什么——失败时要能一眼看出来，别再靠猜。
  // 三次试写全在 60 秒整挂掉（她 2026-08-24 的截图）就是个死信号：60s 是 nginx
  // proxy_read_timeout 和 WKWebView 请求超时的共同默认值。非流式请求只要生成超过
  // 60 秒就必被掐，而 1500 字本来就要一两分钟。别处能行是因为它【真的在流式】——
  // 字节一直在流，读超时永远不触发。所以这里的关键不是额度，是能不能流。
  // 失败时把「这条线路能不能流 + 等了多久 + 该怎么办」一次说清。
  // 60 秒整挂掉是最典型的一种，单独点名——那不是模型慢，是读超时到点了。
  function explainFail(p, secs) {
    const r = routeInfo(p);
    const timeoutish = secs >= 45 && secs <= 130;
    let out = "（等了 " + secs + " 秒";
    out += r.canStream ? "，这条线路本该能流式" : "，这条线路发不出流式：" + r.why;
    out += "）";
    if (!timeoutish) return out;
    out += "\n60 秒上下挂掉基本就是读超时到点了（nginx 和 iOS 的默认值都是 60 秒），"
      + "跟 max_tokens、上下文长度都没关系：非流式请求只要生成超过这个时间就会被掐，而 1500 字本来就要一两分钟。"
      + (r.canStream
        ? "这条线路方言上支持流式，那多半是中转收下了 stream 却缓冲发回——换一家真推 SSE 的站子就好了。"
        : "根治办法：换一条 openai 方言的线路，就能走流式。")
      + "\n将就办法：把最低字数调低到 800 上下，一次调用能在 60 秒内写完。";
    return out;
  }

  function routeInfo(p) {
    const canStream = typeof routeCanStream === "function" ? routeCanStream(p) : false;
    let why = "";
    if (!canStream) {
      if (typeof detectFormat === "function" && detectFormat(p) !== "openai") why = "这条线路是 " + detectFormat(p) + " 方言，我们这边只给 openai 方言实现了 SSE";
      else why = "线路判定发不出流式";
    }
    return { canStream: canStream, why: why };
  }

  // ── 「最少写多少字」这件事只有这一份（她 2026-09-28：「统一一下公共设置字数拉条，
  //    不要一样一处」）。原来同人文自己另写了一套 clampMinChars/minCharsFor/countChars，
  //    小剧场一份都没有——三处各写各的，改措辞就只会改到一处。
  // ⚠️API 上没有 min_tokens（max_tokens 是天花板、没有地板），所以这个数只能落成两件事：
  //    发进提示词 + 写完自己数一遍。数出来短了只提示，不自动补写。
  const WORD_FLOOR_MAX = 20000;
  function clampWordFloor(v) {
    const n = Math.round(Number(v));
    if (!isFinite(n) || n <= 0) return 0;          // 0＝没设，各处自己决定拿什么兜底
    return Math.max(200, Math.min(WORD_FLOOR_MAX, n));
  }
  // 数字数：空白不算（和界面上提示的、提示词里发的是同一个数）
  function countWords(text) { return String(text == null ? "" : text).replace(/\s/g, "").length; }
  function shortBy(text, minW) { const need = clampWordFloor(minW); if (!need) return 0; return Math.max(0, need - countWords(text)); }
  // ⚠️cap: false ＝不给上限。同人文一章本来就没有上限（它那句是「至少 N 字，别写个开头就交」），
  //    搬过来时不许顺手把它压成 1.35 倍——公共那一层要能表达各处自己的分寸。
  function wordRule(minW, opts) {
    if (!minW) return "";
    const noCap = !!(opts && opts.cap === false);
    const maxW = Math.round(minW * 1.35);   // 用 round 不用 ceil：1500*1.35 浮点是 2025.0000000000002
    return "【字数】正文用简体中文写，不少于 " + minW + " 字" + (noCap ? "（按中文字符算）。\n" : "、不超过 " + maxW + " 字（按中文字符算）。\n")
      + "· 字数用【真实发生的互动、对白和心理活动】填满；不用场景铺陈、外貌描写、环境渲染或多余细节凑数。\n"
      + "· 自己数着写：没到下限就继续往下写，不要提前收尾、不要提示字数、不要问要不要继续；到了下限并且这一拍也写完了，就停。\n"
      + "· 下限是硬要求，不是建议。";
  }

  async function runTest(active, opts) {
    const o = opts || {};
    const char = o.char || {};
    const scene = o.scene || TEST_SCENES[0];
    const uName = o.uName || "你";
    const styleText = o.preset ? textFor(o.preset, "offline", { uName: uName, charName: char.name }) : "";
    const minW = Math.max(0, Number(o.minWords) || 0);
    const notes = [];
    // routeCanStream 判的是【方言】：走云端密钥代理的线路天生发不出流式
    //（llmProxyFetch 把响应整个缓冲），便宜中转还常常收下 stream:true 却缓冲发回。
    // 流式只影响会不会被网关掐断，不影响能写多长——能写多长看的是上面那三样。
    const route = routeInfo(active);
    const canStream = route.canStream;

    const sys = [
      typeof narrativeCore === "function" ? narrativeCore({ intimate: true }) : "",
      "【文风测试台】这是一次离线试写，不属于任何真实剧情，写完就丢。别提到测试这件事。",
      // 文风放在人设【前面】（群里 2026-10-10：吃了预设就把她的过敏写成爱吃的）：
      //   几千字的预设压在人设后面，离输出最近的是笔法、人设里的事实反倒被挤远了——
      //   先讲怎么写，再给是谁、在哪，事实离落笔最近。
      wrap(styleText),
      // 名字放在这儿而不是只写在【输出】里，任何一段提示词都能知道自己是谁
      "【角色人设 · " + (char.name || "TA") + "（性格与声纹的根基）】\n" + (char.persona || char.name || "（未设定）"),
      char.appearance ? "【外貌】" + char.appearance : "",
      "【场景】" + scene.setting,
      // 「写到需要对方行动就停」和一个很高的下限是直接打架的：不说清优先级，
      // 模型会挑省事的那条听，写两百字就交卷。
      "【对方主权】" + uName + " 的行动和台词只由 Ta 本人给出，你只写「我」的言行心理与环境，不替 Ta 做动作、说台词、下决定。"
        + (minW >= 800 ? "这一条管的是【不许替对方做主】，不是让你早点收笔——本轮要一直写到下限为止，中间该有的过程一个都别略过。" : "这一段写到需要 Ta 回应的位置就自然停下。"),
      "【输出】用第一人称『我』完全代入「" + (char.name || "TA") + "」，称对方为『你』，对话用引号，写成连续的场景正文。只输出正文，不要 JSON、不要标题、不要任何解释、不要报告字数。",
      wordRule(minW)
    ].filter(x => String(x || "").trim()).join("\n\n");

    let want = tokensFor(minW || 600);
    let text = "";
    const t0 = Date.now();
    try {
      text = String(await callAI(active, sys, [{ role: "user", content: scene.user }], {
        maxTokens: want, stream: canStream, timeout: 300000
      }) || "").trim();
    } catch (e) {
      const secs = Math.round((Date.now() - t0) / 1000);
      if (!tooBig(e)) { e.message = String(e.message || e) + explainFail(active, secs); throw e; }
      // 这条线路不肯 clamp，退一档再试一次——只为这一种错多花这一次
      want = 8192;
      notes.push("这条线路不接受 " + tokensFor(minW || 600) + " 的 max_tokens，退到 " + want + " 重试");
      text = String(await callAI(active, sys, [{ role: "user", content: scene.user }], {
        maxTokens: want, stream: canStream, timeout: 300000
      }) || "").trim();
    }

    const final = visibleCount(text);
    if (minW && final < minW) {
      // 就这一次调用，不偷偷补写。写不够就照实说，怎么办由她定。
      notes.push("⚠️模型只写了 " + final + "/" + minW + " 字，就这一次调用没再补。"
        + "再点一次试写多半就够了；老是不够就换个模型，或者把人设写细一点——模型没东西可写时就会早早收尾。");
    }
    return { text: text, chars: final, notes: notes };
  }

  window.StylePresets = { oldId: OLD_ID,
    CATS: CATS, MODULES: MODULES, TEST_SCENES: TEST_SCENES,
    allCats: allCats, moduleById: moduleById, userModules: userModules,
    canEditModule: canEditModule, saveModuleEdit: saveModuleEdit, resetModule: resetModule, addUserModule: addUserModule,
    removeUserModule: removeUserModule, removeUserCat: removeUserCat, importBundle: importBundle, fromPromptList: fromPromptList,
    list: list, save: save, byId: byId, upsert: upsert, remove: remove, newPreset: newPreset,
    textFor: textFor, blockFor: blockFor, wrap: wrap,
    loadRuns: loadRuns, pushRun: pushRun, clearRuns: clearRuns, runTest: runTest,
    wordRule: wordRule, clampWordFloor: clampWordFloor, countWords: countWords, shortBy: shortBy, WORD_FLOOR_MAX: WORD_FLOOR_MAX,
    outTokens: tokensFor, OUT_CEILING: OUT_CEILING, routeInfo: routeInfo,
    SM_BEAT: SM_BEAT, SM_CAMERA: SM_CAMERA, SM_PARAGRAPH: SM_PARAGRAPH
  };
})();
