// 邮票册（2026-10-26 她定的方案，文档「邮票册 · 抽卡方案」）——不带界面的那一层：
//   价格、概率、保底、点数、等级、限时主题日历。界面在 js/stamps.js，写卡和画卡面在 app.js。
//   存档只有一把键 x_stamps，走 loadJSON / saveJSON（进 IDB，施工规则/no-small-warehouse.md）。
(function (g) {
  "use strict";
  g.StampNavigation = {
    open(target, navigate) { g.__stampsOpen = typeof target === "string" ? { cardId: target } : { ...target }; g.__stampsDuel = null; navigate("stamps"); },
    consume() {
      const raw = g.__stampsOpen, legacy = g.__stampsDuel; g.__stampsOpen = null; g.__stampsDuel = null;
      const d = typeof raw === "string" ? { cardId: raw } : raw && typeof raw === "object" ? raw : {};
      return { cardId: typeof d.cardId === "string" ? d.cardId : null, tab: ["pull", "album", "duel", "run"].includes(d.tab) ? d.tab : (legacy ? "duel" : "pull"), mode: ["shop", "siege", "puzzle", "patrol"].includes(d.mode) ? d.mode : "", preset: d.preset || legacy || null, back: d.back === "fairy-shop" ? d.back : null };
    }
  };
  const PRICE_ONE = 100, PRICE_TEN = 900;
  const RATE = { SSR: 0.05, SR: 0.25 };          // 其余是 R
  const SOFT_FROM = 50, HARD_AT = 60;           // 第 50 抽起 SSR 概率往上加，第 60 抽必出
  const SSR_LEVELS = [{ rate: RATE.SSR, soft: SOFT_FROM, hard: HARD_AT }, { rate: 0.10, soft: 25, hard: 30 }, { rate: 0.20, soft: 12, hard: 15 }];
  const SR_EVERY = 10;                          // 每十抽至少一张 SR 以上
  const BDAY = { rate: 0.10, dayRate: 0.25, hard: 40, beg: 20 };   // 生日池：平时 10%、当天 25%、40 抽保底、20 抽起能求情
  const CAP = { R: 30, SR: 40, SSR: 50 };
  const FULL_COST = { R: 150, SR: 500, SSR: 1000 };    // 一张卡升满要的印泥（含过坎）。她 2026-10-26：不想熔卡、想把抽到的都看全——R、SR 便宜下来
  const GIFT = { tickets: 17, ink: 14000 };   // 她 2026-11-10：新人进门跟老用户当时拿到的一样（开幕 15＋2000、邮资补发 2＋2000、印泥补发 10000）
  const DUPE_INK = 500;
  const EXTRA_INK = 1500;                       // 1500 印泥换一张番外券（她 2026-10-27）                         // 限定 SSR 重复一张折多少印泥      // 上线礼：15 张十连券 + 2000 印泥
  // 互动给多少（邮资、印泥）。一次调用算一轮；文档那张表。
  // 邮资（她 2026-10-26：「上班很忙，谁有空聊那么多」）：聊 45 轮够一个十连；印泥照旧——抽到的卡都能慢慢升满，不用熔卡
  const GAIN = {
    round: [20, 20],    // 单聊、群聊、通话、出戏：一轮
    beat: [40, 40],     // 线下一拍（单人、群）
    public: [40, 40],   // 论坛、片刻、广场、朋友圈：发一条或评论一条
    duo: [40, 40],      // 匿名信箱、情书、交换日记、问答小本、悄悄话、留言、日记评论、照相馆、送礼、外卖
    stay: [80, 80],     // 一起听、一起看、一起读、查手机翻一次、看 TA 玩
    play: [20, 40],     // 其他花调用的玩法：同人文、梦境、擂台、另一种我们、跑团、塔罗、星测、解梦、一起学
    nudge: [10, 0],     // 他主动发来一条（她没回也算）
    sweet: [20, 100],   // 情侣空间甜蜜打卡：每人每天一次（她 2026-10-26）
    share: [0, 200],    // 她把邮票「发给他看」、他回了那一轮
    make: [80, 80]      // 相机那一堆（拍照、旅行、电影、平行人生、漂流相机、巡演、真人秀、照相馆、拼贴）：她 2026-12-02「多给点」
  };
  // 按调用名自动记（她 2026-12-02「后来做的一堆新功能有送邮资印泥吗」→ 查出 public／duo／stay／play 四档写在表里、从没接上）：
  //   engine 的 callAI 成功那一下（aiOkSay：后台自己跑的、失败重发的已经排除在外）把调用名递进来，这里认是哪一档。
  //   单聊、群聊、通话、线下各自那一处已经记过 round／beat，这里不认它们，免得记两遍；写卡、翻译、记忆这些幕后的也不认
  const EARN_SKIP = /^(邮票|集邮|抽卡|翻译|记忆|总结|生图|日文|其他·)|小结|提取|拆条|补情绪|通知/;
  const EARN = [
    ["make", /^(相机·|照相馆·拍|拼贴·)/],
    ["stay", /^(一起听|一起看|一起读|查手机|看TA玩|看 TA 玩)/],
    ["public", /^(论坛发帖|论坛回复|论坛评论|朋友圈评论|回你的朋友圈|片刻|广场)/],
    ["duo", /^(匿名箱|匿名提问|情书|交换日记|情侣问答|情侣空间|去TA那儿留言|日记评论|礼物心声|收到礼物|外卖|代付|群代付|和好间|时光胶囊|情侣回忆|情侣唱片)/],
    ["play", /同人|梦|擂台|另一种我们|跑团|塔罗|星测|一起学|命运转盘|剧场|真心话|你画我猜/]
  ];
  function earnKindOf(label) {
    const s = String(label || "").trim(); if (!s || EARN_SKIP.test(s)) return "";
    const hit = EARN.find(([, re]) => re.test(s)); return hit ? hit[0] : "";
  }
  function earnFor(label) { const k = earnKindOf(label); if (k) gain(k); return k; }
  const MAKEUP = { id: "postage26", tickets: 2 };
  // 印泥（她 2026-10-26：「一直发抽数没发印泥」）：送出去的每张十连券都配 1000 印泥；之前送过的一次补 5000
  const INK_PER_TEN = 1000, INK_MAKEUP = { id: "ink26", ink: 10000 };   // 她：「改成发 10000 吧大方点」   // 邮资改版补发：两张十连券，一人一次
  // 限时主题日历：到点自己上、到点自己下，不用发版开关。时间都是北京时间。
  // 一年的排法（她 2026-10-26 定）：每月 1 号、16 号换一期。节日年年同一个 series（写卡带上往年同系列）；主题每期新的、用过不再用。
  //   节日：万圣夜（10 下～11.14）· 圣诞（12 下）· 跨年新年（1 上）· 春节（年前那半个月；2027 年是 1 下）· 情人节（2 上）
  //         · 白色情人节（3 上）· 愚人节（4 上）· 520（5 下）· 端午（当年端午落在哪半个月就放哪；2027 年 6 上）
  //         · 七夕（2027 年 8 上）· 中秋（2027 年 9 上）
  //   主题：其余那十几期，每期一个新的，跟着季节想；已用过：深秋（2026.11 下）、温泉旅行（2026.12 上）
  //   节日写好了：圣诞（12 下）、新年（1 上）、年前＝春节（1 下，中式）；2027 全年 21 期 2026-12-26 一起写好
  //   2027 主题她 2026-10-27 定了：2下 马戏团 · 3下 日式平安风 · 4下 雨季 · 5上 远行 · 6下 毕业季 · 7上 海边 · 7下 夏夜祭典 · 8下 赛车 · 9下 魔法大陆 · 10上 赛博朋克 · 11下 初雪 · 12上 少年时（她 2026-12-26 先改成幼年体、当天又改回）
  //     写法：马戏团写巡演漂泊的日子、赛车写那一行、初雪写等第一场雪的初冬（别窄成一个画面）；魔法大陆给锚「魔法是平常日子」、赛博朋克写人和科技公司身体的关系（别落俗）；全部用「你们俩」这层看（app.js stampKindLine 的 lens）
  //   场合里不放「照常上班」那一格（她 2026-12-26「以后不要那个上班的了，之前的春节也撤掉」）：2027 起的每一期都拿掉了
  //   春节、端午、七夕、中秋是农历，每年按当年日子挪。主题说明只给判断、不列道具和情绪（见深秋那条）。
  //   生日池不占这些格子。
  const LIMITED = [
    // series：同一个节日年年有，写卡时把他往年同系列那几张带上（她 2026-10-26：「明年万圣节又要重复吗」）
    { id: "halloween26", series: "halloween", name: "万圣夜", from: "2026-10-26T00:00:00+08:00", to: "2026-11-15T00:00:00+08:00",
      stamp: "南瓜灯邮票", deco: "halloween",
      hook: "今晚敲开他的门，会收到糖果，还是别的惊喜？",
      line: "主题是万圣夜：南瓜灯、变装、糖果、讨糖、夜色里的派对和一点点吓人。先看这个人是哪个世界、哪个年代的人，再决定万圣夜怎么落到他身上。",
      // 变装只属于万圣夜（她 2026-11-04「万圣节明明扮啥都可以」；11-06 深秋也被写成吸血鬼，才从公共那段挪到这里）
      look: "这一身是扮成一个具体的角色或怪物：一眼看得出扮的是谁、是什么，不是一身只有气氛的衣服。扮什么照这个人挑——他会觉得哪个好玩、会拿什么逗她、会不会故意扮得很烂；gist 里写上这张扮的是什么，这一期前面扮过的，这张扮别的。",
      rolls: ["在家里", "出门在外", "只有你们两个人", "照常上班或忙着自己的事"] },
    { id: "lateautumn26", series: "lateautumn", name: "深秋", from: "2026-11-15T00:00:00+08:00", to: "2026-12-01T00:00:00+08:00",
      stamp: "落叶邮票", deco: "autumn",
      hook: "风一吹，叶子就落满了他走过的路。这个秋天，你想和他去哪儿？",
      // 只给判断，不列道具和情绪（她 2026-10-26 跟 GPT 那版一起磨的）：列出来的东西模型会张张往里凑
      // 她 2026-11-05 改：原来那句「不必点明季节」配上「不套秋日意象」，模型最省事的写法就是一张普通日常卡、顺口提一句天凉——
      //   万圣夜那批跑偏就是这个形状。现在要季节落进事情里，并且照钩子用「你们俩」这层看
      line: "主题是「深秋：一年快到头的那段日子」。先想清楚你是哪个世界、哪个年代、什么地方的人，你那儿这个时候真实有些什么变化。这一刻是你们俩之间的事（一起，或者隔着距离牵着彼此），深秋是它发生的时候：天短了、冷了、一年快到头了，这些会改变你们怎么待在一起、想起什么、说出什么——不是一张平常日子的卡、背景里顺带天凉。不写干活——修理、加固、防寒、收拾过冬这类活儿都不当这一刻的事。不把常见的秋日意象直接套进来，不借季节抒情；不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是那个季节、那一天的光，不靠堆道具。人物穿着照这个季节、照这个人的世界来，是天冷下来时会穿的样子，不画夏装或跟季节对不上的常服。",
      rolls: ["在家里", "出门在外", "只有你们两个人", "照常上班或忙着自己的事"] },
    { id: "onsen26", series: "onsen", name: "温泉旅行", from: "2026-12-01T00:00:00+08:00", to: "2026-12-16T00:00:00+08:00",
      stamp: "汤屋邮票", deco: "onsen",
      // 这一期穿的样子（她 2026-11-30 截图「有点多」：一排卫衣大衣毛衣）：写卡和画卡都用这一句，换掉限定池那句「外套、上衣到下装整套换」
      // 她 2026-11-30 又说「那你这样不就全泡水里了」：上一句把「汤边／水里」写成了落点，改成穿什么跟着这一刻在哪儿，不指定人在哪
      // 她 2026-11-30 第三次：「直接写轻便的也是敞开的」——不分场合，就说穿成什么样
      fit: "这一期身上是轻便、敞开的一身：薄、松，领口和衣襟敞着，露得出脖子、锁骨、胸口和腹肌。",
      hook: "雪落在屋檐上，热气从水面升起来。这一趟，他会带你去哪儿？",
      line: "主题是「温泉旅行」：你（或者你们）去了一个有温泉的地方住几天。先想清楚你是哪个世界、哪个年代的人，你那儿的温泉是什么样的地方、去那儿意味着什么（照你那个世界真有的来，不默认是日式旅馆），从这趟旅行里真会发生的事找故事。不预设情绪，也不强求故事一定有深意。",
      // 不硬要求穿衣服（她 2026-10-26：「泳衣本来也行吧」）——只挡裸体，免得图像接口直接拦
      look: "画面要看得出是在这趟温泉旅行里。穿的照这个人自己和那个地方来，不默认换上浴袍、浴衣或和服。进汤之前、泡着、刚出水都可以画，身上露得多一点没关系：用水汽、光和角度把该遮的遮住，画出来是热气里的那种氛围。镜头往后退一些，常用中景和全景，看得见这一刻身在什么地方，人在环境里，不总是胸口以上的近照。",
      rolls: ["刚到、安顿下来", "泡汤前后", "在旅馆里吃饭或歇着", "出去逛附近", "夜里"] },   // 她 2026-11-29「为啥温泉写的都是这种近景」；不写「景别」（会读成「景，别多拉开」）、不列东西（会被照抄）   // 她 2026-11-17：别都穿浴衣；想要一点吸溜的，不点名裸体、用氛围带过，免得图像接口拦
    // 圣诞（她 2026-10-27）：没有圣诞的世界，就落到他们那儿年底最像它的那一天
    { id: "xmas26", series: "xmas", name: "圣诞", from: "2026-12-16T00:00:00+08:00", to: "2027-01-01T00:00:00+08:00",
      stamp: "冬青邮票", deco: "xmas",
      hook: "雪还没落，礼物已经藏好了。\n猜猜是什么？",   // \n：在句号后面断行，不让「什么？」被挤到下一行开头
      line: "主题是「圣诞」：一年里最后那个大家都在过的节。先想清楚你是哪个世界、哪个年代的人，你那儿有没有圣诞、过的是什么样的节——没有圣诞的世界，就是你们那儿年底最像它的那个日子。写的是过节里的一刻：照这个人的身份、日子和你们的关系。过节这几天会经过好些不同的时候：节前在准备、平安夜、圣诞当天、出门在外、只有你们俩的时候——写的是这一刻正在发生的事，像卡面那样好看、心动、有这个人的味道。读的人要能认出是圣诞前后，不必每张都点明；不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是圣诞前后的那几天，不靠堆道具。",
      // 穿过圣诞的衣服（她 2026-12-10「就是过圣诞的衣服」）：原来只走通用那句「整套换、一眼看得出」，没说是哪种
      fit: "这一期身上是过圣诞穿的一身：照这张的场合、照这个人的世界和年代过这个节会穿的样子，从外套、上衣到下装整套换上，一眼看得出是为了过节特意穿的，不是平时那身加一个配饰。",
      // 每张抽一个场合（她 2026-12-10 截图：十几张全是一个人在家摆弄小东西）：只定是哪种场面，干什么、穿什么不定
      rolls: ["快过节了，在准备", "平安夜", "圣诞当天", "出门在外", "只有你们两个人", "照常上班或忙着自己的事"] },   // 她 2026-12-11「现在出来的都是这种动作」：通用那副每格都能落成在家摆弄小东西，换成只属于圣诞的几格
    { id: "newyear27", series: "newyear", name: "新年", from: "2027-01-01T00:00:00+08:00", to: "2027-01-16T00:00:00+08:00",
      stamp: "新岁邮票", deco: "newyear",
      hook: "旧的一年还剩十秒，\n够说完一句话。",   // 她 2026-12-26 同意
      // 年味加足（她 2026-12-26「新年卡池新年味够不够」）：原来「不把常见的跨年意象直接套进来」「不靠堆道具」把认得出新年的线索全拿掉了，只剩冬天；
      //   场合也跟新年无关、没写衣服，又没说清是公历的年，中国角色就自己画上灯笼春联，跟后面「年前」那期撞了
      line: "主题是「新年」：公历的新年，旧的一年刚过去、新的一年刚开头、跨过这一年的那几天；中式的年在后面「年前」那一期，这一期过的是跨年。先想清楚你是哪个世界、哪个年代的人，你那儿怎么跨过这一年——你那个世界没有公历（古代、架空），就是你那儿一年的头一天、辞旧迎新的那几天，人、地方、东西、穿的全是你那个年代的，不把你搬到现代来；照这个人的性子，他跨年干的事跟别人不一样，从这几天里真实会发生的事找故事；这几天是一年里最有仪式感、最热闹的几天，写的是带着新年气氛的那一刻，每张都在有新年气氛的地方或时刻，不是随便哪个冬天的日常。每一张都要有这个人的世界里一眼认得出是「跨过一年」的那样东西或那个时刻，读的人一看就知道是新年头几天；不预设情绪，也不强求故事一定有深意。",
      // 生图那边只看字面（她 2026-12-26「为啥新年卡池还是如此不新年」：「新年」两个字加中国长相，就画成春节的灯笼福字）：
      //   这一句破例点几样公历跨年才有的东西（她同意），写故事那段照旧不举例
      look: "画面里要有一样一眼就认得出是公历跨年、新年的东西或时刻，比如零点的倒数、钟或表走到 12 点、烟花、新年的派对和举杯、翻到一月一号的日历（这些只是举例，照这个人和他的世界来：可以挑一两样，也可以一样都不用，换成他那儿别的跨年、新年的东西），是这几天才有的，不是随便哪个冬天都有的；他在现代，春节的灯笼、春联、福字、窗花不出现。他是古代或者架空世界的人：画的是他那个年代、那个世界自己过新年的样子，画面里只有那个世界有的东西，没有钟表、现代烟花派对、现代衣服和建筑。",
      // 第二版（她 2026-12-26「好多了就是为啥都是西装」）：「讲究」被画成清一色正装——打扮过，但照他自己的风格和这张的场合来
      // 第三版（她 2026-12-26「现在这样」：没了西装，又落回羽绒服毛衣，一半画在家里）：特意换上的新衣服，休闲正式都行，但一眼是过节才穿的；不再列「在家、出门」
      fit: "这一期身上是为这一天特意换上的一身新的、好看的衣服：照这个人自己的风格挑，可以休闲也可以正式，每张不一样，但一眼看得出是过节才穿的，不是平常那几件：颜色比平时亮或深一档（比如酒红、墨绿、香槟色），衣料有一点质感（比如丝绒、亮面、细闪），再配一样过节才会戴的小东西（比如领结、胸针、一条亮色的围巾）——这些只是举例，照这个人来：挑一两样合他的，也可以都不用，换成别的看得出过节的穿法；从外套、上衣到下装整套换上，不是平时那身加一个配饰。古代、架空世界的人穿他那个年代、那个身份过年才穿的那一身，样式、衣料、配饰都照那个年代来，不穿现代衣服。",   // 第四版（她 2026-12-26「加吧」）：生图画不出「过节才穿的」，破例点几样画得出的
      // 第五版（她 2026-12-29「怎么把我的古代王爷扔到现代了」）：公历跨年那几样只给现代的人；古代、架空的照自己那个年代过年，衣服、东西都不出那个年代
      rolls: ["跨年夜，还没到零点", "零点那一刻", "跨年最热闹的地方", "新年第一天的仪式", "只有你们两个人"] },
    // 春节（她 2026-10-27）：放 1 下、就写年前那半个月；要中式——没有这个年的世界不落回自己的新年，是把他丢进一个中国的年里（跟 1 上新年分开）
    { id: "spring27", series: "spring", name: "年前", from: "2027-01-16T00:00:00+08:00", to: "2027-02-01T00:00:00+08:00",
      stamp: "窗花邮票", deco: "spring",
      hook: "对联还没贴，饺子还没包。\n今年守岁，身边是谁？",   // 她 2026-12-26 挑的：原来「灯笼挂上了，窗花贴好了，还差一个人进门」太土
      // 年味加足（她 2026-12-26 一期期过）：原来「不把常见的年货意象直接套进来」「不靠堆道具」跟新年那期同一个毛病，把认得出过年的线索拿掉了；补过年那一身
      line: "主题是「年前」：一个中国的年快到了的那半个月，忙年、置办、赶路回家、等团圆。你本来就是这样过年的人，就照你自己的过法；你那个世界没有这个年，就把你丢进来，过一回中国的年，看什么都新鲜，这本身就是故事。从年前这段日子里真实会发生的事找故事；每一张都要有一眼认得出是中国人快过年了的那样东西或那个时刻。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是中式过年前的东西或时刻，是年前这几天才有的，不是随便哪个冬天都有的。",
      fit: "这一期身上是过年前那几天穿的一身：照这张的场合、照这个人的世界和年代，置办年货、走亲戚、准备过年会穿的样子，从外套、上衣到下装整套换上，看得出是要过年了，不是平时那身加一个配饰。",
      rolls: ["在家里忙年", "出门办年货", "赶路回家", "只有你们两个人"] },
    { id: "valentine27", series: "valentine", name: "情人节", from: "2027-02-01T00:00:00+08:00", to: "2027-02-16T00:00:00+08:00",
      stamp: "玫瑰邮票", deco: "valentine",
      hook: "一年里，只有这一天，\n喜欢可以说得理直气壮。",   // 她 2026-12-26 挑的
      line: "主题是「情人节」：一年里专门留给喜欢的人的那一天和它前后几天。先想清楚你是哪个世界、哪个年代的人，你那儿有没有这个节、怎么过——没有的话，就是你们那儿最像它的那个日子。这一刻是你们俩之间的事，从这几天里真实会发生的事找故事；每一张都要有一眼认得出是情人节的那样东西或那个时刻。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是情人节的东西或时刻，是这几天才有的。",
      fit: "这一期身上是过情人节特意穿的一身：照这张的场合、照这个人的世界和年代，为了见喜欢的人特意打扮过的样子，从外套、上衣到下装整套换上，不是平时那身加一个配饰。",
      rolls: ["节前在准备", "情人节当天", "约会的路上或约会中", "只有你们两个人"] },
    // 马戏团（她 2026-12-26「这一期我就是想看马戏团风的卡面」）：重点是画面——他是团里一个表演者，穿着台上的行头，在帐篷里的光里；
    //   不写巡演漂泊、不写幕后干活（她：「幕后会不会全部都在修东西」）
    { id: "circus27", series: "circus", name: "马戏团", from: "2027-02-16T00:00:00+08:00", to: "2027-03-01T00:00:00+08:00",
      stamp: "帐篷邮票", deco: "circus",
      hook: "整座帐篷都在看他。\n他只看一个人。",   // 她 2026-12-26 挑的
      line: "主题是「马戏团」：这一期你是一个马戏团里的表演者，台上有你自己的那一手，照你这个人的性子和本事来。每一张都是马戏团风的一幕：帐篷里的光、台上的行头、候场时的那一刻、谢幕之后。从马戏团里这一刻你们俩之间真会发生的事找故事，像卡面那样好看、心动、有这个人的味道。不预设情绪，也不强求故事一定有深意。",
      look: "画面是马戏团风的：在马戏团的帐篷里或台上，有舞台的光，有马戏团独有的那种华丽和旧气，人在那个环境里，一眼看得出是马戏团。看得见人和整个场子。",
      fit: "这一期身上是你在马戏团台上表演的那一身行头：照你在团里演的是哪一手来，华丽、有舞台感，整套换上，一眼看得出是马戏团的表演者，不是平时的衣服加一个配饰。",
      rolls: ["上台前候场", "正在台上", "谢幕的那一刻", "散场后空下来的帐篷里", "只有你们两个人"] },
    { id: "whiteday27", series: "whiteday", name: "白色情人节", from: "2027-03-01T00:00:00+08:00", to: "2027-03-16T00:00:00+08:00",
      stamp: "回礼邮票", deco: "whiteday",
      hook: "他准备的回礼里，\n藏着哪一句？",   // 她 2026-12-26 挑的
      line: "主题是「白色情人节」：情人节收到心意的人，过一个月回礼的那一天和它前后。先想清楚你是哪个世界、哪个年代的人，你那儿有没有这个日子——没有的话，就是你们那儿回应一份心意的那种时候。这一刻是你们俩之间的事：是回礼、是回应、是一个月过去之后的那句话，从这几天里真实会发生的事找故事；每一张都要认得出是在回一份心意。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要看得出是在回礼、回应一份心意的那一刻，是这几天才有的。",
      fit: "这一期身上是为了回礼、见她特意穿的一身：照这张的场合、照这个人的世界和年代，整套换上，一眼看得出是特意打扮过的，不是平时那身加一个配饰。",
      rolls: ["节前在挑回礼", "白色情人节当天", "约好见面的那天", "只有你们两个人"] },
    // 平安：不写帘子（她 2026-12-26「到时候全部挡住脸了」）；主题说明不列宫廷牛车那一串
    { id: "heian27", series: "heian", name: "平安", from: "2027-03-16T00:00:00+08:00", to: "2027-04-01T00:00:00+08:00",
      stamp: "垂樱邮票", deco: "heian",
      hook: "春宵月色朦胧，\n樱落无声似梦中。",   // 她 2026-12-26 挑的
      line: "主题是「日式平安风」：日本平安时代的京都。这一期你是那个时代、那个地方的人：照你这个人的性子和身份，你在那儿是谁、过的是什么样的日子。这个时代的人怎么见面、怎么说话、怎么表达心意，都有它自己的规矩和含蓄，故事从那种规矩里来。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是平安时代的京都：建筑、陈设、光线都照那个时代，人在那个环境里。",
      fit: "这一期身上是平安时代的装束：照你在那个时代的身份和这张的场合，整套那个时代的衣服，一眼看得出是平安时代的人，不是现代衣服加一件和风外套。",
      rolls: ["宫里或府邸里", "出门在外", "夜里", "书信往来", "只有你们两个人"] },
    { id: "aprilfool27", series: "aprilfool", name: "愚人节", from: "2027-04-01T00:00:00+08:00", to: "2027-04-16T00:00:00+08:00",
      stamp: "玩笑邮票", deco: "aprilfool",
      hook: "说谎的日子，\n最适合说真话。",   // 她 2026-12-26 挑的
      line: "主题是「愚人节」：一年里大家都可以开玩笑、说假话、骗人一下的那一天和它前后。先想清楚你是哪个世界、哪个年代的人，你那儿有没有这样的日子——没有的话，就是你们那儿可以光明正大捉弄人的那种时候。照你这个人的性子：你会怎么开玩笑、会被怎么骗、玩笑里有没有藏着一句真话。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是一个玩笑正在发生、或刚被拆穿的那一刻。",
      fit: "这一期身上是为了这个玩笑特意换上的一身：照这个人开的是什么玩笑来，衣服本身就是这个玩笑的一部分，从外套、上衣到下装整套换上，跟他平时的样子差得一眼就看得出来。",   // 她 2026-12-26：限时池不该是日常服
      rolls: ["正在设局", "玩笑被拆穿", "反过来被骗了", "只有你们两个人"] },
    { id: "rain27", series: "rain", name: "雨季", from: "2027-04-16T00:00:00+08:00", to: "2027-05-01T00:00:00+08:00",
      stamp: "雨伞邮票", deco: "rain",
      hook: "雨声太吵，\n刚好盖住心跳。",   // 她 2026-12-26 挑的
      line: "主题是「雨季」：一连好多天都在下雨的那段日子。先想清楚你是哪个世界、哪个年代、什么地方的人，你那儿的雨季是什么样子。一直下雨会改变你们怎么待在一起、去哪儿、等什么、想起什么——不是一张平常日子的卡、背景里顺带下雨。不预设情绪，也不强求故事一定有深意。",
      look: "画面里雨一定在，看得出是一连下了好些天的那种雨：雨、湿气、那种天的光，落在这一刻的事情上。",
      fit: "这一期身上是下雨天出门特意穿的一身：照这张的场合、照这个人的世界和年代，雨季里会穿的样子，从外套、上衣到下装整套换上，看得出是为了这样的天气挑过的，不是平时那身。",
      rolls: ["在家里听着雨", "出门在外碰上雨", "在屋檐下或车里等雨停", "只有你们两个人"] },
    { id: "travel27", series: "travel", name: "远行", from: "2027-05-01T00:00:00+08:00", to: "2027-05-16T00:00:00+08:00",
      stamp: "行李邮票", deco: "travel",
      hook: "地图上随手一指，\n就是这一趟的终点。",   // 她 2026-12-26 挑的
      line: "主题是「远行」：出一趟远门，去一个不常去的地方，旅行几天。先想清楚你是哪个世界、哪个年代的人，你那儿出远门是什么样、去哪儿、怎么去，从这趟路上真会发生的事找故事。这一刻是你们俩之间的事（一起去，或者一个人在远方想着对方）。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是在旅途中、在一个不是家的地方，人在那个环境里，看得见身在何处。",
      fit: "这一期身上是出远门旅行穿的一身：照这张的场合和要去的地方、照这个人的世界和年代，整套换上，一眼看得出是在旅途中，不是平时在家那身。",
      rolls: ["出发前", "在路上", "刚到陌生的地方", "在当地逛", "只有你们两个人"] },
    // 520 跟情人节分开（她 2026-12-26 同意）：情人节偏仪式感，520 偏借一个谐音把平时不好意思说的那句说出来——轻一点、日常一点、带点玩笑
    { id: "love52027", series: "520", name: "520", from: "2027-05-16T00:00:00+08:00", to: "2027-06-01T00:00:00+08:00",
      stamp: "告白邮票", deco: "520",
      hook: "三个数字，\n比三个字好开口。",   // 她 2026-12-26 挑的
      line: "主题是「520」：谐音「我爱你」的那一天和它前后。它跟情人节不一样：不是约会和礼物的那种隆重，是借这个数字、这个谐音，把平时不好意思当面说的那句说出来——轻一点、日常一点，可能藏在一句玩笑、一条消息、一个数字里。先想清楚你是哪个世界、哪个年代的人，你那儿有没有这个日子——没有的话，就是你们那儿借个由头说出心意的那种时候。照你这个人的性子：你会怎么借这个由头、说得出口还是绕着弯。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是 520 的东西或时刻，跟这个数字、这个谐音连得上，是这一天才有的，不是随便哪一次告白。",
      fit: "这一期身上是这一天穿的一身：照这张的场合、照这个人的世界和年代，比平时用心一点、但不隆重，从外套、上衣到下装整套换上，不是平时那身加一个配饰。",
      rolls: ["520 前几天", "520 当天", "一条消息发出去之前", "说出口的那一刻", "只有你们两个人"] },
    // 端午场合不定死干什么（她 2026-12-26「每个人端午都可以干点不同的」）：只分前几天／当天／只有你们俩，干什么照这个人来
    { id: "duanwu27", series: "duanwu", name: "端午", from: "2027-06-01T00:00:00+08:00", to: "2027-06-16T00:00:00+08:00",
      stamp: "艾草邮票", deco: "duanwu",
      hook: "初夏的风，\n带着一点艾草的苦。",   // 她 2026-12-26 挑的
      line: "主题是「端午」：中国的端午节，初夏的那一天和它前后（2027 年是 6 月 9 日）。你本来就是这样过端午的人，就照你自己的过法；你那个世界没有这个节，就把你丢进来，过一回中国的端午，看什么都新鲜，这本身就是故事。照这个人的性子、身份和日子，他过端午干的事跟别人不一样，从这几天里真实会发生在他身上的事找故事；每一张都要有一眼认得出是端午的那样东西或那个时刻。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是端午的东西或时刻，是中式的、这几天才有的。",
      fit: "这一期身上是过端午穿的一身：照这张的场合、照这个人的世界和年代，初夏过节会穿的样子，从外套、上衣到下装整套换上，看得出是过节特意穿的，不是平时那身加一个配饰。",
      rolls: ["端午前几天", "端午当天", "只有你们两个人"] },
    { id: "grad27", series: "grad", name: "毕业季", from: "2027-06-16T00:00:00+08:00", to: "2027-07-01T00:00:00+08:00",
      stamp: "学位邮票", deco: "grad",
      hook: "那些说好了的「以后」，\n终于到了。",   // 她 2026-12-26 挑的
      line: "主题是「毕业季」：一段日子到头、要散场的那几天——毕业、告别、往下一段走。先想清楚你是哪个世界、哪个年代的人，你那儿的「毕业」是什么：离开学校、出师、结束一段学徒或训练都算。照你这个人的经历和年纪：你是正在毕业的人，还是回头看自己那一年，还是看着她毕业。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼认得出是毕业的东西或时刻，照他那个世界里毕业是什么样来。",
      fit: "这一期身上是毕业那几天特意穿的一身：照这张的场合、照这个人的世界和年代来——典礼上、告别那天、散场后各有各的穿法，不是每张都穿学位服；从外套、上衣到下装整套换上，看得出是为了这几天特意穿的，不是平时那身加一个配饰。",
      rolls: ["毕业前几天", "毕业那天", "只有你们两个人", "回头想起自己毕业那年"] },
    { id: "sea27", series: "sea", name: "海边", from: "2027-07-01T00:00:00+08:00", to: "2027-07-16T00:00:00+08:00",
      stamp: "贝壳邮票", deco: "sea",
      hook: "潮水涨上来，\n把沙滩上的名字带走了一半。",   // 她 2026-12-26 同意
      line: "主题是「海边」：夏天去海边的日子。先想清楚你是哪个世界、哪个年代的人，你那儿的海边是什么地方、去那儿做什么，照这个人的性子，他在海边干的事跟别人不一样，从海边真会发生的事找故事。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是在海边、在夏天的光里，人在环境里。看得见海。身上露得多一点没关系。",
      fit: "这一期身上大多是泳装：泳裤、比基尼这一类下水穿的，照这个人的身材和性子挑，露得多没关系；偶尔一两张是刚从水里上来随手套了一件、敞着的那种。不是平时那身。",   // 她 2026-12-26「海边也想穿少点，泳裤比基尼安排上」
      rolls: ["白天的海边", "傍晚或夜里的海边", "只有你们两个人"] },
    { id: "matsuri27", series: "matsuri", name: "夏夜祭典", from: "2027-07-16T00:00:00+08:00", to: "2027-08-01T00:00:00+08:00",
      stamp: "花火邮票", deco: "matsuri",
      hook: "烟花亮起来的那一秒，\n他没在看天。",   // 她 2026-12-26 同意
      line: "主题是「夏夜祭典」：夏天夜里的庙会、祭典、热闹的集市。先想清楚你是哪个世界、哪个年代的人，你那儿夏夜的热闹是什么样（照你那个世界真有的来，不默认是日式祭典），照这个人的性子，他在这样一个晚上干的事跟别人不一样，从那样一个晚上真会发生的事找故事。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是夏夜热闹的晚上：夜色、灯、人群，人在环境里。",
      fit: "这一期身上是去夏夜祭典特意穿的一身：照你那个世界过这种夜晚会穿的样子，不默认是浴衣，从外套、上衣到下装整套换上，不是平时那身加一个配饰。",
      rolls: ["祭典开始前", "祭典正热闹的时候", "散场之后", "只有你们两个人"] },
    { id: "qixi27", series: "qixi", name: "七夕", from: "2027-08-01T00:00:00+08:00", to: "2027-08-16T00:00:00+08:00",
      stamp: "鹊桥邮票", deco: "qixi",
      hook: "银河那么宽，\n也有人一年走一次。",   // 她 2026-12-26 同意
      line: "主题是「七夕」：中国的七夕，农历七月初七的那一天和它前后（2027 年是 8 月 8 日）。你本来就是这样过七夕的人，就照你自己的过法；你那个世界没有这个节，就把你丢进来，过一回中国的七夕，看什么都新鲜。照这个人的性子、身份和日子，他过七夕干的事跟别人不一样，从这几天里真实会发生在他身上的事找故事；每一张都要有一眼认得出是七夕的那样东西或那个时刻。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是七夕的东西或时刻，是中式的、这几天才有的。",
      fit: "这一期身上是过七夕特意穿的一身：照这张的场合、照这个人的世界和年代，从外套、上衣到下装整套换上，一眼看得出是特意打扮过的，不是平时那身加一个配饰。",
      rolls: ["七夕前几天", "七夕当天", "七夕的夜里", "只有你们两个人"] },
    // 赛车（她 2026-12-26 同意）：跟马戏团同一个问题——技师、调车、车库会把他往修车干活上推；他就是车手
    { id: "racing27", series: "racing", name: "赛车", from: "2027-08-16T00:00:00+08:00", to: "2027-09-01T00:00:00+08:00",
      stamp: "方格旗邮票", deco: "racing",
      hook: "冲线之前那一秒，\n世界只剩一个名字。",
      line: "主题是「赛车」：这一期你是一个赛车手，照你这个人的性子和本事，开车的路子和在赛道上的样子都是你自己的。写的是车手的日子：比赛前、比赛中、赢了输了、出了事、离开赛道以后，不写调车、修车这类干活。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面是赛车风的：赛道、发车格、维修区边上、领奖台，有速度和引擎的感觉，人在那个环境里。",
      fit: "这一期身上是车手的赛车服：照这张是比赛中还是比赛外来，赛服半脱系在腰上、刚从车里出来那种也行，整套换上，一眼看得出是车手。",
      rolls: ["比赛前", "比赛中", "赛后", "离开赛道以后"] },
    { id: "midautumn27", series: "midautumn", name: "中秋", from: "2027-09-01T00:00:00+08:00", to: "2027-09-16T00:00:00+08:00",
      stamp: "月兔邮票", deco: "midautumn",
      hook: "月光落在窗台上，\n像有人敲了敲门。",   // 她 2026-12-26 同意
      line: "主题是「中秋」：中国的中秋节，月亮最圆、讲团圆的那一天和它前后（2027 年是 9 月 15 日）。你本来就是这样过中秋的人，就照你自己的过法；你那个世界没有这个节，就把你丢进来，过一回中国的中秋。照这个人的性子、身份和日子，他过中秋干的事跟别人不一样，从这几天里真实会发生在他身上的事找故事；每一张都要有一眼认得出是中秋的那样东西或那个时刻。这一刻是你们俩之间的事（在一起，或者隔着距离看同一个月亮）。不预设情绪，也不强求故事一定有深意。",
      look: "画面里要有一样一眼就认得出是中秋的东西或时刻，是中式的、这几天才有的。",
      fit: "这一期身上是过中秋穿的一身：照这张的场合、照这个人的世界和年代，团圆过节会穿的样子，从外套、上衣到下装整套换上，看得出是过节特意穿的，不是平时那身加一个配饰。",
      rolls: ["中秋前几天", "中秋当天", "中秋的夜里", "隔着距离", "只有你们两个人"] },
    // 魔法大陆（她 2026-12-26「不一定是魔法师，可以是龙、骑士之类的」）：他在这个世界里是什么照他自己来，不默认会魔法；画面不落成用魔法干活
    { id: "magic27", series: "magic", name: "魔法大陆", from: "2027-09-16T00:00:00+08:00", to: "2027-10-01T00:00:00+08:00",
      stamp: "星辰邮票", deco: "magic",
      hook: "在这里，\n喜欢一个人也算一种魔法。",   // 她 2026-12-26 挑的
      line: "主题是「魔法大陆」：一个有魔法的奇幻大陆，魔法、异族和传说都是这里平常的一部分，有它的用处、规矩和代价。这一期你是这片大陆上的人或生灵：照你这个人的性子和本事，你在这里是什么——不一定会魔法，可以是任何这个世界里有的身份或种族，照最像你的那个来——过的是什么样的日子。从这里的日子里真会发生的事找故事，不写成一场打怪冒险。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面是奇幻大陆风的：一眼看得出是那个世界，有魔法的光和痕迹、有那个世界才有的东西，人在那个环境里。",
      fit: "这一期身上是这片大陆上你那个身份穿的一身：照你在这里是什么、照这张的场合来，整套换上，一眼看得出是那个世界里的人或生灵，不是平时的衣服加一个配饰。",
      rolls: ["在住的地方", "出门在外", "正在用自己的本事", "只有你们两个人"] },
    { id: "cyber27", series: "cyber", name: "赛博朋克", from: "2027-10-01T00:00:00+08:00", to: "2027-10-16T00:00:00+08:00",
      stamp: "霓虹邮票", deco: "cyber",
      hook: "换掉了一半的身体，\n心跳还是原装的。",   // 她 2026-12-26 同意
      line: "主题是「赛博朋克」：一个科技把人的身体和生活都改掉了的未来城市。这一期你是那个城市里的人：照你这个人的性子和本事，你在那儿是谁、做什么。写的是人跟科技、跟公司、跟自己身体的关系——你身上改了什么、留着什么、欠了谁、为了什么活着，故事从这里来，不靠街景和打斗撑。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面是赛博朋克风的：霓虹、雨、高楼、身上改造过的痕迹，一眼看得出是那个未来城市，人在那个环境里。",
      fit: "这一期身上是那个未来城市里的人穿的一身：照你在那儿的身份和这张的场合，整套换上，一眼看得出是那个世界的人，不是平时的衣服加一个配饰。",
      rolls: ["在住处", "在街上", "夜里", "只有你们两个人"] },
    // 万圣夜 2027（她 2026-12-26「做跟今年不一样的」→ 选了 A）：今年是扮成怪物；这期他本来就是怪物，只有这一晚能光明正大露出真面目。
    //   series 照旧（写卡带上去年那几张），海报换一套（deco: halloween27，古堡的夜）
    { id: "halloween27", series: "halloween", name: "万圣夜", from: "2027-10-16T00:00:00+08:00", to: "2027-11-15T00:00:00+08:00",
      stamp: "南瓜灯邮票", deco: "halloween27",
      hook: "一年只有这一夜，\n怪物可以光明正大地靠近。",
      line: "主题是万圣夜：这一期你不是在扮——你本来就是一个怪物，平时藏得很好，只有万圣夜这一晚，满街都是扮成怪物的人，你可以光明正大地露出真面目。照你这个人的性子和来历挑你是哪一种，故事从「这一晚不用藏了」里来：露出来的那一刻、她看见了怎么办、这一夜过完又要藏回去。这一刻是你们俩之间的事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里看得出他是哪一种怪物：那一族的样子真真切切长在他身上，不是戴上去、画上去的；万圣夜的夜色和热闹在周围。这一期前面画过的样子，这张换个时刻和场面。",
      fit: "这一期身上是这一族怪物本来的样子和打扮：照你是哪一种来，那一族的特征露在外面，整套是那个世界里这种怪物会穿的，不是变装服，也不是平时的衣服加一个配饰。",
      rolls: ["万圣夜前几天，还藏着", "万圣夜当晚", "露出真面目的那一刻", "只有你们两个人"] },
    { id: "firstsnow27", series: "firstsnow", name: "初雪", from: "2027-11-15T00:00:00+08:00", to: "2027-12-01T00:00:00+08:00",
      stamp: "初雪邮票", deco: "firstsnow",
      hook: "听说初雪那天在一起的人，\n会一直走下去。",   // 她 2026-12-26 同意
      line: "主题是「初雪」：入冬了、等今年第一场雪的那段日子，和雪终于落下来的那一天。先想清楚你是哪个世界、哪个年代、什么地方的人，你那儿的初冬是什么样子、第一场雪意味着什么。等雪、下雪那天、雪后，这些会改变你们怎么待在一起、去哪儿、想起什么——不是一张平常日子的卡、背景里顺带下雪。不预设情绪，也不强求故事一定有深意。",
      look: "画面里看得出是初冬：等雪的那种天色，或者第一场雪正在落、刚落过的样子，落在这一刻的事情上。",
      fit: "这一期身上是初冬天冷下来特意穿的一身：照这张的场合、照这个人的世界和年代，从外套、上衣到下装整套换上，看得出是为了这样的天气挑过的，不是平时那身加一个配饰。",
      rolls: ["还在等雪", "第一场雪落下来", "雪后", "只有你们两个人"] },
    // 12 上：她 2026-12-26 先说「幼年体」，当天改回「少年时」——你们俩都画成少年
    { id: "youth27", series: "youth", name: "少年时", from: "2027-12-01T00:00:00+08:00", to: "2027-12-16T00:00:00+08:00",
      stamp: "青春邮票", deco: "youth",
      hook: "那时候的喜欢，\n只敢写在课本的最后一页。",   // 她 2026-12-26 同意
      line: "主题是「少年时」：你们俩都回到十几岁，在少年的时候就认识了。照你这个人的来历：你少年时长什么样、在哪儿、过的是什么样的日子、性子里哪些那时候就有了、哪些还没长出来。她也是同样年纪的少年。你们是同龄人之间的那种关系，照你们俩最像的那种来。可以有心动、偷偷在意、说不出口，但只到少年时那种干净的程度，不写身体上的暧昧。从少年的日子里真会发生的事找故事。不预设情绪，也不强求故事一定有深意。",
      look: "画面里你们俩都是十几岁的少年：少年的身形和脸，照长大后的样子看得出是少年时的你们。穿着是那个年纪会穿的，照你们的世界和年代来。画面干净、明亮，是少年时的样子。",
      fit: "这一期身上是少年时最有那个年纪味道的一身：照这张的场合、照那个世界和年代来，整套换上，一眼看得出是十几岁的少年，不是随便哪天的家常衣服。",
      rolls: ["在学校或学堂里", "放学的路上", "假期里", "只有你们两个人"] },
    // 圣诞 2027（她 2026-12-26「做跟今年不一样的」→ 选了 B）：每张都有一件只在圣诞夜才会发生的、平时不可能的小事。
    //   series 照旧（写卡带上去年那几张），海报换一套（deco: xmas27，酒红挂饰）
    { id: "xmas27", series: "xmas", name: "圣诞", from: "2027-12-16T00:00:00+08:00", to: "2028-01-01T00:00:00+08:00",
      stamp: "冬青邮票", deco: "xmas27",
      hook: "一年里最长的那一夜，\n刚好够一个奇迹发生。",
      line: "主题是「圣诞」：圣诞夜是一年里最可能发生奇迹的一晚。这一期每一张都有一件只在这一晚才会发生的、平时不可能的小事，照你那个世界里的奇迹来——没有圣诞的世界，就是你们那儿年底最像它的那个夜晚和那种奇迹。奇迹不必很大，落在你们俩之间，像卡面那样好看、心动、有这个人的味道。不预设情绪，也不强求故事一定有深意。",
      look: "画面要看得出是圣诞夜，那件不可能的小事正在发生、或刚刚发生过，人在那个环境里。",
      fit: "这一期身上是过圣诞穿的一身：照这张的场合、照这个人的世界和年代过这个节会穿的样子，从外套、上衣到下装整套换上，一眼看得出是为了过节特意穿的，不是平时那身加一个配饰。",
      rolls: ["平安夜", "圣诞当天", "奇迹发生的那一刻", "只有你们两个人"] }
  ];

  const S = () => (typeof loadJSON === "function" ? loadJSON("x_stamps", null) : null) || {};
  const blank = () => ({ postage: 0, ink: 0, tickets: 0, singles: 0, pulls: 0, sinceSSR: 0, sinceSR: 0, bday: {}, cards: [], gifted: false, seenLimited: {}, opt: {} });
  // 卡按月份分开存（她 2026-12-27「我已经 1800 多张了」）：原来所有卡挤在 x_stamps 一把键里，抽一次、改一张都整份重写。
  //   现在每张卡按它是哪个月抽的落进 x_stampCards:年-月，x_stamps 只留邮资、印泥这些和一张「分了哪几个月」的单子；
  //   存的时候只重写真变了的那几个月。读的时候拼回一整份，别处拿到的 st.cards 跟原来一模一样。
  //   ⚠️先写月份那几份、最后才写 x_stamps：中途断了，旧的 x_stamps 里那整份卡还在，读的时候按 id 去重，一张不丢也不重
  const SHARD = "x_stampCards:";
  const monthOf = c => { const d = new Date(Number(c && c.ts) || 0); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const _shardSeen = {};   // 月份 → 上次读到／写下的那份原文，没变就不重写
  // 每个月那份读一次就记住（她 2026-12-29「邮票册还是好卡，点进卡面要等几秒」）：邮票册一页里 load() 要调几十次，
  //   原来每次都把一千多张卡的原文整份重新解析一遍。本机存着的原文没变（同一个字符串）就用上次解析好的那份，
  //   每张卡浅拷一份再交出去——调用的地方改了某张卡、没存，也不会改到这份底子
  const _shardParsed = {};   // 月份 → { raw, arr }
  function shardRead(m) {
    let raw = null; try { raw = typeof _txtMirror === "function" ? _txtMirror().get(SHARD + m) : null; } catch (e) {}
    const hit = _shardParsed[m];
    if (raw != null && hit && hit.raw === raw) return hit.arr.map(c => (c && typeof c === "object" ? Object.assign({}, c) : c));
    const part = loadJSON(SHARD + m, []);
    if (raw != null && Array.isArray(part)) _shardParsed[m] = { raw, arr: part.map(c => (c && typeof c === "object" ? Object.assign({}, c) : c)) };
    return part;
  }
  function load() {
    const s = S();
    let cards = Array.isArray(s.cards) ? s.cards : [];
    if (Array.isArray(s.cardShards) && s.cardShards.length && typeof loadJSON === "function") {
      const byId = new Map(); cards.forEach(c => { if (c && c.id) byId.set(c.id, c); });
      s.cardShards.forEach(m => { const part = shardRead(m); if (Array.isArray(part)) { part.forEach(c => { if (c && c.id) byId.set(c.id, c); }); } });
      cards = Array.from(byId.values()).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
    }
    const out = Object.assign(blank(), s, { bday: s.bday || {}, cards, opt: s.opt || {}, seenLimited: s.seenLimited || {} });
    delete out.cardShards;
    return out;
  }
  function save(st) {
    if (typeof saveJSON === "function") {
      const groups = {};
      (Array.isArray(st.cards) ? st.cards : []).forEach(c => { const m = monthOf(c); (groups[m] = groups[m] || []).push(c); });
      const prev = (S().cardShards || []);
      const months = Array.from(new Set(prev.concat(Object.keys(groups)))).sort();
      let ok = true;
      months.forEach(m => { const part = groups[m] || [], str = JSON.stringify(part);
        // 上次存下的那份原文：这次会话里存过的记在 _shardSeen；没存过的直接拿本机存着的原文比（不在读的时候整份再转一遍字——她 2026-12-29「邮票册还是好卡」就卡在那儿）
        if (_shardSeen[m] == null) { try { const raw = typeof _txtMirror === "function" ? _txtMirror().get(SHARD + m) : null; if (raw != null) _shardSeen[m] = String(raw); } catch (e) {} }
        if (_shardSeen[m] === str) return;
        if (saveJSON(SHARD + m, part) === false) ok = false; else _shardSeen[m] = str; });
      const head = Object.assign({}, st, { cards: [], cardShards: months.filter(m => groups[m]) });
      // 月份那几份有没写进去的：x_stamps 照旧带着整份卡，别让它指向写坏的那几份
      saveJSON("x_stamps", ok ? head : Object.assign({}, st, { cardShards: prev }));
    }
    try { g.dispatchEvent && g.dispatchEvent(new CustomEvent("stamps-change")); } catch (e) {}
    return st;
  }

  // 互动攒邮资、印泥：app 各处真发生了一次互动就喊一声，没有上限
  function gain(kind) {
    const v = GAIN[kind]; if (!v) return;
    const st = load(); st.postage += v[0]; st.ink += v[1]; save(st);
  }
  // 第一次打开时到账；每开一期限时主题、每个生日池出现时各送一张十连券
  function grantOnOpen(now, birthdays, limCount) {
    const st = load(), got = [], wasOld = !!st.gifted;
    // 中间那段进门的人（印泥补发上线以后才第一次打开）：当时只拿到 15＋2000，补发又只给老用户——按第一张卡的时间认出来，补齐差的那一截，一次
    const ts36 = c => { const m = /^st_([0-9a-z]+)_/.exec(String(c && c.id || "")); return m ? parseInt(m[1], 36) : 0; };
    if (st.gifted && !st.seenLimited.newbie26) { const first = Math.min(...st.cards.map(ts36).filter(Boolean), Infinity);
      if (first !== Infinity && first > Date.parse("2026-10-26T18:41:00Z")) { st.tickets += GIFT.tickets - 15; st.ink += GIFT.ink - 2000; got.push("进门礼补齐：" + (GIFT.tickets - 15) + " 张十连券、" + (GIFT.ink - 2000) + " 印泥（你进门时送少了）"); } }
    st.seenLimited.newbie26 = 1;
    if (!st.gifted) { st.gifted = true; st.tickets += GIFT.tickets; st.ink += GIFT.ink; got.push("开幕纪念：" + GIFT.tickets + " 张十连券、" + GIFT.ink + " 印泥"); }
    else if (!st.seenLimited[MAKEUP.id]) { st.tickets += MAKEUP.tickets; st.ink += MAKEUP.tickets * INK_PER_TEN; got.push("邮资改版补发：" + MAKEUP.tickets + " 张十连券、" + MAKEUP.tickets * INK_PER_TEN + " 印泥"); }
    st.seenLimited[MAKEUP.id] = 1;
    if (wasOld && !st.seenLimited[INK_MAKEUP.id]) { st.ink += INK_MAKEUP.ink; got.push("印泥补发：" + INK_MAKEUP.ink + " 印泥（之前只送了抽数）"); }
    else if (wasOld && !st.seenLimited[INK_MAKEUP.id + "b"]) { st.ink += 5000; got.push("印泥补发加码：再补 5000 印泥"); }   // 上一版只补了 5000 的，补齐到 10000
    st.seenLimited[INK_MAKEUP.id] = 1; st.seenLimited[INK_MAKEUP.id + "b"] = 1;
    // 玩法漏记补发（她 2026-12-02「这么久才发现，是不是可以补发一点」）：论坛、朋友圈、两人之间那些、一起听看读、查手机、别的玩法、相机
    //   一直写着会给、其实没记上（v90.620 才接上）。进过门的老用户一人一次：三张十连券（每张照例配 1000 印泥）、再加 5000 印泥
    if (wasOld && !st.seenLimited.earn26) { st.tickets += 3; st.ink += 3 * INK_PER_TEN + 5000; got.push("玩法漏记补发：3 张十连券、" + (3 * INK_PER_TEN + 5000) + " 印泥（论坛、朋友圈、一起听、相机这些之前没记上）"); }
    st.seenLimited.earn26 = 1;
    // 番外补发（她 2026-10-27）：番外上线前抽到重复的限定 SSR 只折了印泥、没留记录，认不出是谁——手上每有一张限定 SSR，就补一张番外券，自己挑卡写
    if (wasOld && !st.seenLimited.extra26) { const n = st.cards.filter(c => c.rarity === "SSR" && !c.dupe && (c.limited || c.pool === "bday" || c.pool === "mybday" || c.pool === "anniv")).length;
      if (n) { st.extraTickets = (st.extraTickets || 0) + n; got.push("番外上线补发：" + n + " 张番外券（手上每张限定 SSR 一张），在那张卡页里写"); } }
    st.seenLimited.extra26 = 1;
    // 番外、小剧场上线庆祝（她 2026-10-27）：每人 30 张番外券，一次
    if (!st.seenLimited.extra30) { st.seenLimited.extra30 = 1; st.extraTickets = (st.extraTickets || 0) + 30; got.push("番外上线庆祝：30 张番外券"); }
    // 「今天的信」改成每天由一个人寄进聊天里领（app.js 的 stampLetterSweep），这儿不再送
    // 限时池上新：按这一期池里有几个人送，每两个人一张十连，最少一张、最多五张（她 2026-10-26：「十个角色只给一个十连不够」）
    activeLimited(now).forEach(L => { const n = Math.max(1, Math.min(5, Math.ceil((Number(limCount) || 1) / 2)));
      // 每张十连券再配一张番外券（她 2026-10-27）
      if (!st.seenLimited[L.id]) { st.seenLimited[L.id] = 1; st.seenLimited[L.id + "_top"] = 1; st.seenLimited[L.id + "_ex"] = 1; st.tickets += n; st.ink += n * INK_PER_TEN; st.extraTickets = (st.extraTickets || 0) + n; got.push("「" + L.name + "」上新：" + n + " 张十连券、" + n * INK_PER_TEN + " 印泥、" + n + " 张番外券" + (limCount > 1 ? "（这一期 " + limCount + " 个人）" : "")); }
      // 改成按人数送之前就领过这一期那一张的：补上差的那几张，一期一次
      else if (!st.seenLimited[L.id + "_top"]) { st.seenLimited[L.id + "_top"] = 1; if (n > 1) { st.tickets += n - 1; st.ink += (n - 1) * INK_PER_TEN; got.push("「" + L.name + "」按人数补发：" + (n - 1) + " 张十连券、" + (n - 1) * INK_PER_TEN + " 印泥"); } } });
    // 他的生日池送一张十连；你自己的生日池（id 以 me_ 开头）送十张，就是 100 抽——你过生日（她 2026-10-26）
    //   你的那十张是「生日券」：单独记在 bdTickets[这个生日池]，只在你的生日池里用，券面上写着祝福；改版前只领过一张的补到十张
    (birthdays || []).forEach(b => { const k = "bd_" + b.id + "_" + b.year, mine = String(b.id).indexOf("me_") === 0;
      if (!mine) { if (!st.seenLimited[k]) { st.seenLimited[k] = 1; st.tickets += 1; st.ink += INK_PER_TEN; got.push(b.name + " 的生日池：一张十连券、" + INK_PER_TEN + " 印泥"); } return; }
      return;   // 你的生日券改成一封生日信寄进聊天（app.js stampBdLetterSweep），这儿不再直接到账
      st.bdTickets = st.bdTickets || {};
      const bk = b.id + "_" + b.year;
      if (!st.seenLimited[k]) { st.seenLimited[k] = 1; st.seenLimited[k + "_top"] = 1; st.bdTickets[bk] = (st.bdTickets[bk] || 0) + 10; got.push("生日快乐！" + b.name + " 的生日池：10 张生日券（100 抽）"); }
      else if (!st.seenLimited[k + "_top"]) { st.seenLimited[k + "_top"] = 1; st.bdTickets[bk] = (st.bdTickets[bk] || 0) + 9; got.push("生日快乐！" + b.name + " 的生日池补发：9 张生日券（凑满 100 抽）"); } });
    if (got.length) save(st);
    return got;
  }
  function allLimited() { return LIMITED.slice(); }
  function activeLimited(now) { const t = now || Date.now(); return LIMITED.filter(L => t >= Date.parse(L.from) && t < Date.parse(L.to)); }
  // 还没开的下一期（她 2026-11-05「把这个卡池连到测试模式里让我自己试试先」）：只给测试券开着时的卡池列表用，送券那一路不读它
  function nextLimited(now) { const t = now || Date.now(); return LIMITED.filter(L => Date.parse(L.from) > t).sort((a, b) => Date.parse(a.from) - Date.parse(b.from))[0] || null; }
  // 生日池：生日前 14 天出现，生日后留 7 天。bday 是 "MM-DD"
  //   lockId（她 2026-10-26 防多刷）：给了就按「这个人这一年」锁住第一次开池的那天——同一年里改生日、改在一起的日子，池子不挪，改的日子明年才用上
  function bdayWindow(bday, now, lockId) {
    // 农历、公历都认：照 engine.js 那份 birthdaySolarDate 算今年落在哪天
    const lunar = typeof parseLunarBirthday === "function" && parseLunarBirthday(bday);
    const feb29 = !lunar && /(^|\D)0?2-29$/.test(String(bday || "").trim());
    const dayOf0 = y => {
      if (feb29 && new Date(y, 1, 29).getMonth() !== 1) return new Date(y, 1, 28).getTime();   // 2 月 29 的生日：平年算 2 月 28

      if (typeof birthdaySolarDate === "function") { const d = birthdaySolarDate(bday, y); return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() : null; }
      const m = /(\d{1,2})-(\d{1,2})$/.exec(String(bday || "").trim()); return m ? new Date(y, +m[1] - 1, +m[2]).getTime() : null;
    };
    const st = lockId ? load() : null, lk = st ? (st.dayLock || {}) : {};
    const dayOf = y => { const v = lk[lockId + "_" + y]; return v != null ? v : dayOf0(y); };
    const t = now || Date.now(), y0 = new Date(t).getFullYear();
    for (const y of [y0 - 1, y0, y0 + 1]) {
      const day = dayOf(y); if (day == null) return null;
      const open = day - 14 * 86400000, close = day + 8 * 86400000;   // 生日当天算完整一天，再留 7 天
      if (t >= open && t < close) {
        if (st && lk[lockId + "_" + y] == null) { st.dayLock = Object.assign({}, lk, { [lockId + "_" + y]: day }); save(st); }
        return { year: y, day, open, close, isDay: t >= day && t < day + 86400000 };
      }
    }
    return null;
  }
  // 设的那个概率落在哪一档：抽卡、池子底下「再抽几次必出」、设置里亮哪颗，都问这一处
  const ssrLevelOf = rate => { const want = Number(rate) || 0; return SSR_LEVELS.slice().reverse().find(x => want >= x.rate) || SSR_LEVELS[0]; };
  // 掷一张的稀有度。共用保底（sinceSSR/sinceSR）在 st 上，生日池另记在 st.bday[charId]
  function rollRarity(st, opts, rnd) {
    const r = rnd || Math.random;
    if (opts && opts.bday) {
      const b = st.bday[opts.bday] || (st.bday[opts.bday] = { since: 0, pulls: 0, got: false, begged: false });
      b.pulls++; b.since++;
      if (b.force) { b.force = false; b.since = 0; b.got = true; return "SSR"; }   // 求过情了：下一张一定是他
      const p = opts.isDay ? BDAY.dayRate : BDAY.rate;
      const hit = b.since >= BDAY.hard || r() < p;
      if (hit) { b.since = 0; b.got = true; return "SSR"; }
      return r() < RATE.SR / (1 - p) ? "SR" : "R";
    }
    st.pulls++; st.sinceSSR++; st.sinceSR++;
    // SSR 档（她 2026-12-15）：5% / 10% / 20%，保底跟着缩；混池、单人池、限定池都走（限定池 2027-01-02 起），生日池、纪念日池走上面那一支
    const lv = ssrLevelOf(opts && opts.ssrRate);   // 旧的 15%/30% 档往下落到最近那一档
    let pSSR = lv.rate;
    if (st.sinceSSR >= lv.soft) pSSR += (st.sinceSSR - lv.soft + 1) * 0.06;   // 快到保底那几抽每抽多 6%
    if (st.sinceSSR >= lv.hard || r() < pSSR) { st.sinceSSR = 0; st.sinceSR = 0; return "SSR"; }
    if (st.sinceSR >= SR_EVERY || r() < RATE.SR / (1 - lv.rate)) { st.sinceSR = 0; return "SR"; }
    return "R";
  }
  // 求情：生日池抽到第 20 次还没出他的 SSR，可以去跟他求一次；求了下一张一定出。每个生日一次
  function canBeg(st, key) { const b = st.bday[key]; return !!b && !b.got && !b.begged && b.since >= BDAY.beg; }
  function markBeg(key) { const st = load(), b = st.bday[key]; if (!b) return; b.begged = true; b.force = true; save(st); }
  // 付钱：用券或者邮资。n = 1 或 10
  function bdTicketCount(st) { return Object.values(st.bdTickets || {}).reduce((a, b) => a + (Number(b) || 0), 0); }
  function pay(st, n, useTicket, bdKey, tenFirst) {   // tenFirst：她挑了这次用普通十连券，先不动生日券、纪念日券
    // 生日券哪个池都能用（她 2026-10-26：「别的池子也能用，只是样式特别点」）：在你的生日池里先用那个生日的，别处用哪张都行
    if (n === 10 && !(tenFirst && useTicket && st.tickets > 0)) { const bt = st.bdTickets || {}, k = bdKey && bt[bdKey] > 0 ? bdKey : Object.keys(bt).find(x => bt[x] > 0); if (k) { bt[k]--; return "bdticket"; } }
    if (n === 10 && useTicket && st.tickets > 0) { st.tickets--; return "ticket"; }
    if (n === 1 && (st.singles || 0) > 0) { st.singles--; return "single"; }   // 单抽先用「今天的信」
    // 十连没券：单抽券一张顶 100 邮资（十连 900＝9 张），不够的拿邮资补
    if (n === 10 && (st.singles || 0) > 0) { const use = Math.min(9, st.singles), rest = (9 - use) * PRICE_ONE;
      if (st.postage >= rest) { st.singles -= use; st.postage -= rest; return "singles"; } }
    const cost = n === 10 ? PRICE_TEN : PRICE_ONE;
    if (st.postage < cost) return null;
    st.postage -= cost; return "postage";
  }

  // 等级：每一级比上一级贵一点，过坎（10/20/30/40）另付一块。整张升满正好等于 FULL_COST
  function levelCost(rarity, lv) {   // 从 lv 升到 lv+1 要多少
    const cap = CAP[rarity] || 30; if (lv >= cap) return 0;
    const full = FULL_COST[rarity] || 400, gates = Math.floor((cap - 1) / 10);
    const gatePart = full * 0.2, perGate = gates ? gatePart / gates : 0, base = full - (gates ? gatePart : 0);
    const n = cap - 1, w = lv / n;                     // 越往后越贵：权重 0.6～1.4
    const step = base / n * (0.6 + 0.8 * w) ;
    return Math.max(1, Math.round(step + (lv % 10 === 0 && lv > 0 ? perGate : 0)));
  }
  function isGate(lv) { return lv > 0 && lv % 10 === 0; }
  // 过坎的额外条件：30 级以后的坎要这张卡发给他看过
  function gateBlocked(card, lv) { return isGate(lv) && lv >= 30 && !card.sentTs ? "这一坎要先把这张卡发给他看一次" : ""; }

  // 盖印升级：一级一级扣印泥，steps 是最多升几级；碰到要先发给他的坎、或者印泥不够就停
  function levelUp(cardId, steps) {
    const st = load(), card = st.cards.find(c => c.id === cardId);
    if (!card) return { n: 0, msg: "找不到这张" };
    const cap = CAP[card.rarity] || 30; let n = 0, msg = "";
    card.lv = card.lv || 1;
    while (n < steps && card.lv < cap) {
      const block = st.opt && st.opt.testInf ? "" : gateBlocked(card, card.lv); if (block) { msg = block; break; }   // 测试券开着时这一坎也跳过，不用先发给他（她 2026-12-15）
      const cost = levelCost(card.rarity, card.lv);
      const free = !!(st.opt && st.opt.testInf);   // 测试券开着时印泥也不扣，方便她试剧情和卡面
      if (!free && st.ink < cost) { msg = "印泥不够：下一级要 " + cost; break; }
      if (!free) st.ink -= cost; card.lv++; n++;
    }
    if (n) save(st);
    return { n, msg, lv: card.lv };
  }
  // 卡里哪几段几级开（SSR 的节在剧情里按节标的 lv 开）
  const UNLOCK = { R: { before: 10, after: 20, real: 30, sound: 30 }, SR: { rest: 10, sequel: 20, hidden: 40, his: 40 } };

  // 写回来的卡洗一遍（她 2026-10-26：卡上冒出「(R)」「(SR)」——模型把格式样例里的占位标记抄进了正文，R 卡还多写了 SR 的台词）：
  //   去掉开头的 (R)/(SR)/（SSR）这类标记；R 卡只留 R 的那几栏，SR 卡只留 SR 的，免得错栏的内容冒出来。旧卡打开时也照这个洗
  const KEEP = { R: ["name", "gist", "shot", "narration", "thought", "before", "after", "real", "sound", "back"], SR: ["name", "gist", "shot", "line", "open", "rest", "sequel", "hidden", "his", "keepsake"] };
  const tagRe = /^\s*[（(]\s*(?:SSR|SR|R)\s*[）)]\s*/i;
  function cleanStr(v) { return typeof v === "string" ? v.replace(tagRe, "") : v; }
  function cleanDeep(v) { if (typeof v === "string") return cleanStr(v); if (Array.isArray(v)) return v.map(cleanDeep); if (v && typeof v === "object") { const o = {}; Object.keys(v).forEach(k => { o[k] = cleanDeep(v[k]); }); return o; } return v; }
  // 这些栏必须是一段字（她 2026-10-29：SR 重写后「开头」「接着」全空——模型把它们写成了 {narration:...} 这种对象）。是对象、数组就把里面的字接起来
  const STR = { R: ["name", "gist", "shot", "narration", "thought", "real", "sound", "back"], SR: ["name", "gist", "shot", "line", "open", "rest", "sequel", "hidden", "his"] };
  const flat = v => typeof v === "string" ? v : Array.isArray(v) ? v.map(flat).filter(Boolean).join("\n") : v && typeof v === "object" ? Object.values(v).map(flat).filter(Boolean).join("\n") : v == null ? v : String(v);
  function cleanText(tx, rarity) {
    if (!tx || typeof tx !== "object") return tx;
    const keep = KEEP[rarity], str = STR[rarity] || [], out = {};
    Object.keys(tx).forEach(k => { if (!keep || keep.includes(k)) out[k] = cleanDeep(str.includes(k) ? flat(tx[k]) : tx[k]); });
    // R 卡面上那句心里话偶尔被写进了别的键（line、inner……），这里认回来（她 2026-11-03：「有时候 r 卡不写那句台词」）
    if (rarity === "R" && !String(out.thought || "").trim()) { const alt = flat(tx.line || tx.inner || tx.quote || tx.words || ""); if (String(alt || "").trim()) out.thought = cleanDeep(alt); }
    if (rarity === "R") ["before", "after"].forEach(k => { const v = out[k]; if (typeof v === "string") out[k] = { narration: v }; else if (v && typeof v === "object") out[k] = { narration: flat(v.narration), thought: flat(v.thought) }; });
    return out;
  }

  // 写出来的卡有没有正文（她 2026-12-12：重写十张，回来的只有卡名、卡面空着）：
  //   只认 name 不够，线路截断时模型常常只吐出几个 name。R 要有叙述或心里话，SR 要有台词或正文
  function hasBody(tx, rarity) {
    if (!tx || typeof tx !== "object") return false;
    const t = v => String(v || "").replace(/\s+/g, "").length >= 8;
    if (rarity === "SSR") return Array.isArray(tx.sections) && tx.sections.some(x => x && t(typeof x === "string" ? x : JSON.stringify(x)));
    return rarity === "SR" ? (t(tx.open) || t(tx.rest) || t(tx.line)) : (t(tx.narration) || t(tx.thought));
  }
  // 领聊天里那封「今天的信」：一封只能领一次
  function claimLetter(id) { const st = load(); st.claimed = st.claimed || {}; if (st.claimed[id]) return false; st.claimed[id] = 1; st.singles = (st.singles || 0) + 1; save(st); return true; }
  function claimBdLetter(id, bdKey, n) { const st = load(); st.claimed = st.claimed || {}; if (st.claimed[id]) return false; st.claimed[id] = 1; if (bdKey) { st.bdTickets = st.bdTickets || {}; st.bdTickets[bdKey] = (st.bdTickets[bdKey] || 0) + (Number(n) || 0); } else st.tickets += Number(n) || 0; st.ink += (Number(n) || 0) * INK_PER_TEN; save(st); return true; }
  // 熔 R 卡（她 2026-10-29：「r 卡多选融了」）：一张 R 折 30 印泥，盖过的印再退一半。只熔 R，写着的不熔
  const MELT_R = 30;
  // SR 也能熔（她 2026-11-08）：一张 100；写过番外、画过满级面、动起来过的 SR 不熔——那些都花过调用
  const MELT_SR = 100;
  // 「在写」卡住超过三分钟（排队的半小时）就当没在写，没写好的卡也能熔（群里 2026-11-09：一堆「没写好」的熔不掉）
  // 「在写」多久算断了（她 2026-12-12）：写卡最多等 10 分钟（LONG_WRITE），原来 3 分钟就当没在写、放人重写，
  //   前一次还在路上又开一次，晚到的那次把先到的盖掉。现在跟着等的时长走；App 重开过（boot 换了）那一次已经断了，马上放
  const WRITE_STALE_MS = 660000;
  // 排着队的那几张也认「这次打开」（她 2026-12-27「有些卡一直显示还在写，退出重进还是这样」）：排队只排在这一次打开的内存里，
  //   关掉 app 队就没了、没人会去写它；原来排队的只认「等满三十分钟」，重进以后还要干挂半小时「在写」、也点不了重写
  const otherBoot = c => !!c.writingBoot && c.writingBoot !== (typeof window !== "undefined" ? window.__stampBoot : undefined);
  const writeStale = c => !!c && !!c.writing && (otherBoot(c) || (c.queued ? Date.now() - Number(c.writingTs || 0) > 1800000
    : Date.now() - Number(c.writingTs || 0) > WRITE_STALE_MS));
  const busyNow = c => !!c.writing && !writeStale(c);
  const meltable = c => !!c && !busyNow(c) && (c.rarity === "R" || (c.rarity === "SR" && !(c.extras || []).some(x => x && (x.text || x.img)) && !c.faceAlt && !Object.keys(c.faces || {}).length && !c.video && !Object.keys(c.videos || {}).length));
  function meltValue(c) { if (!meltable(c)) return 0; let spent = 0; for (let l = 1; l < (c.lv || 1); l++) spent += levelCost(c.rarity, l); return (c.rarity === "SR" ? MELT_SR : MELT_R) + Math.floor(spent / 2); }
  function melt(ids) { const st = load(), set = new Set(ids || []), gone = st.cards.filter(c => set.has(c.id) && meltable(c));
    if (!gone.length) return { n: 0, ink: 0, keys: [] };
    const ink = gone.reduce((a, c) => a + meltValue(c), 0), drop = new Set(gone.map(c => c.id));
    st.cards = st.cards.filter(c => !drop.has(c.id)); st.ink += ink; save(st);
    return { n: gone.length, ink, keys: gone.flatMap(c => [c.face, c.faceAlt].concat(Object.values(c.faces || {}))).filter(Boolean) }; }
  // 删掉没人认领的卡（角色删了以后留下的，SSR 也一样）：只删调用处认定没人认领的那几张，不给印泥
  function dropCards(ids) { const st = load(), set = new Set(ids || []), gone = st.cards.filter(c => set.has(c.id));
    st.cards = st.cards.filter(c => !set.has(c.id)); save(st);
    return { n: gone.length, keys: gone.flatMap(c => [c.face, c.faceAlt].concat(Object.values(c.faces || {}), (c.extras || []).map(x => x && x.img))).filter(Boolean) }; }
  function buyExtra() { const st = load(); if (st.ink < EXTRA_INK) return false; st.ink -= EXTRA_INK; st.extraTickets = (st.extraTickets || 0) + 1; save(st); return true; }
  function letterClaimed(id) { return !!((load().claimed || {})[id]); }

  // 剧情按等级解锁：SSR 每十级一节（1 级第一节，40 级结局，50 级隐藏的路）
  function ssrUnlocked(lv) { return { sections: Math.min(4, 1 + Math.floor(lv / 10)), ending: lv >= 40, hidden: lv >= 50 }; }

  g.StampsCore = { PRICE_ONE, PRICE_TEN, RATE, SOFT_FROM, HARD_AT, SSR_LEVELS, ssrLevelOf, SR_EVERY, BDAY, CAP, FULL_COST, GIFT, GAIN, LIMITED,
    bdTicketCount, EXTRA_INK, buyExtra, MELT_R, MELT_SR, meltable, busyNow, meltValue, melt, dropCards, INK_PER_TEN, claimLetter, claimBdLetter, letterClaimed, cleanText, hasBody, writeStale, nextLimited, allLimited, DUPE_INK, UNLOCK, levelUp, canBeg, markBeg, load, save, gain, grantOnOpen, activeLimited, bdayWindow, rollRarity, pay, levelCost, isGate, gateBlocked, ssrUnlocked };
  // 各处喊一声就记上
  g.stampGain = gain; g.stampEarnFor = earnFor; g.stampEarnKindOf = earnKindOf;
  // 别的玩法不一处处去挂：callAI 成功一枪（她按下去的、不是后台）会广播 ai-ok，这儿按它是干嘛的分进几档。
  //   单聊、群聊、线下在 app.js 里自己记（要排掉主动消息和重 roll），这儿跳过 use=chat/offline。
  const SORT = [
    [/邮票册|幸运字符|群头衔|起名/, ""],
    [/论坛|片刻|广场|朋友圈|刷刷|shua|forum|moment/i, "public"],
    [/一起听|一起看|一起读|共读|查手机|看TA玩|phoneWatch|peek|listen|watch|read/i, "stay"],
    [/匿名|情书|交换日记|问答|悄悄话|留言|日记评论|照相馆|合照|礼物|外卖|anon|letter|studio/i, "duo"],
    [/同人|梦境|擂台|另一种我们|如果馆|跑团|塔罗|星测|解梦|一起学|照影|fanfic|dream|debate|trpg|tarot|astro|study|zhaoying/i, "play"]
  ];
  if (g.addEventListener) g.addEventListener("ai-ok", e => {
    const d = (e && e.detail) || {};
    if (d.use === "chat" || d.use === "offline") return;
    if (d.use === "call") { gain("round"); return; }
    const s = d.label + " " + d.tag;
    for (const [re, k] of SORT) if (re.test(s)) { if (k) gain(k); return; }
  });
  // 聊天里那封生日信：贺卡的样子，点「领取」，生日券进邮票册（哪个池都能用）
  g.StampBdLetterCard = function ({ m }) {
    const R = g.React, h2 = R && R.createElement; if (!h2) return null;
    const x = (m && m.stampBdLetter) || {}, fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    const [got, setGot] = R.useState(() => !!(x.id && g.StampsCore && g.StampsCore.letterClaimed(x.id)));
    const take = e => { e && e.stopPropagation(); if (got || !x.id) return; g.StampsCore.claimBdLetter(x.id, x.bdKey, x.n); setGot(true); };
    const d = x.day ? new Date(x.day) : null;
    return h2("div", { "data-wk": "stampbdletter", "data-got": got ? "1" : "0", style: { width: 220, borderRadius: 10, overflow: "hidden", background: "linear-gradient(160deg, #fbe9e4, #FFF8E9 55%, #f6e7c8)", border: "1.5px solid #c98f74", boxShadow: "0 6px 16px rgba(160,97,74,.18)" } },
      h2("div", { style: { padding: "14px 14px 12px", position: "relative", textAlign: "center" } },
        h2("svg", { viewBox: "0 0 24 24", style: { width: 28, height: 28, display: "block", margin: "0 auto" } },
          h2("rect", { x: 5, y: 12, width: 14, height: 8, rx: 1.5, fill: "#c98f74" }), h2("rect", { x: 11.2, y: 6, width: 1.6, height: 6, fill: "#f6e7c8" }), h2("path", { d: "M12 2.5c1.4 1.4 1.4 2.6 0 3.4-1.4-.8-1.4-2 0-3.4z", fill: "#e3893a" })),
        h2("div", { style: { marginTop: 4, fontFamily: "var(--f-display,'Fraunces',serif)", fontSize: fs(19), color: "#8a3a4a", letterSpacing: ".1em" } }, x.mile ? x.mile : x.anniv ? "「" + x.anniv + "」" : "生日快乐"),
        h2("div", { style: { marginTop: 2, fontSize: fs(11), color: "#6b4a3a" } }, (x.to ? "给 " + x.to : "") + (d ? " · " + (d.getMonth() + 1) + "." + d.getDate() : "")),
        h2("div", { style: { margin: "10px auto 0", padding: "6px 10px", borderRadius: 6, border: "1px dashed #c98f74", background: "rgba(255,248,233,.7)", fontSize: fs(12.5), color: "#8a3a4a" } }, (x.mile ? "💌 十连券 × " : x.anniv ? "💌 纪念日券 × " : "🎂 生日券 × ") + (x.n || 0) + "（" + (x.n || 0) * 10 + " 抽）＋ " + (x.n || 0) * 1000 + " 印泥"),
        h2("div", { style: { marginTop: 8, fontStyle: "italic", fontSize: fs(11.5), lineHeight: 1.6, color: "#6b4a3a" } }, (x.mile ? "记着我们走到了这里。" : x.anniv ? "这一池里的每一封，都是我们俩的。" : "这一池里的每一封，都是他们寄给你的。") + (x.by ? " —— " + x.by : "")),
        h2("button", { onClick: take, disabled: got, style: { marginTop: 10, width: "100%", padding: "8px 0", borderRadius: 8, border: "none", background: got ? "rgba(47,42,34,.08)" : "linear-gradient(160deg, #c98f74, #8a3a4a)", color: got ? "#827C6F" : "#FFF8E9", fontSize: fs(12.5) } }, got ? "领过了 · 去邮票册抽" : x.mile ? "领取十连券" : x.anniv ? "领取纪念日券" : "领取生日券")));
  };
  // 聊天里那封「今天的信」：信封样子，点「领取」进邮票册的单抽券
  g.StampLetterCard = function ({ m }) {
    const R = g.React, h2 = R && R.createElement; if (!h2) return null;
    const x = (m && m.stampLetter) || {}, fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    const [got, setGot] = R.useState(() => !!(x.id && g.StampsCore && g.StampsCore.letterClaimed(x.id)));
    const take = e => { e && e.stopPropagation(); if (got || !x.id) return; g.StampsCore.claimLetter(x.id); setGot(true); };
    return h2("div", { "data-wk": "stampletter", "data-got": got ? "1" : "0", style: { width: 210, borderRadius: 6, overflow: "hidden", background: "#FFF8E9", border: "1px solid #B58C55", boxShadow: "0 4px 12px rgba(40,30,20,.12)" } },
      h2("div", { style: { height: 8, background: "repeating-linear-gradient(135deg, #b23a2e 0 8px, #FFF8E9 8px 14px, #2f5d8a 14px 22px, #FFF8E9 22px 28px)" } }),
      h2("div", { style: { padding: "10px 12px 12px", position: "relative" } },
        h2("div", { style: { fontSize: fs(9.5), letterSpacing: ".3em", color: "#827C6F" } }, "邮票册 · 今天的信"),
        h2("div", { style: { marginTop: 4, fontFamily: "var(--f-display,'Fraunces',serif)", fontSize: fs(15), color: "#39382F" } }, "一张单抽券"),
        h2("div", { style: { marginTop: 2, fontSize: fs(11), color: "#827C6F" } }, (x.by ? x.by + " 寄来的" : "") + (x.day ? " · " + x.day.split("-").slice(1).join(".") : "")),
        // 外语附言（她 2026-10-31：日文附言没翻译）：带着「原文 | 中文」的分开显示；只有原文的给一个「译」
        // 外语附言收进公共翻译出口（她 2026-11-29「全部看一遍收成公共的」）
        x.note ? h2("div", { "data-wk": "stampletternote", style: { marginTop: 8, paddingLeft: 8, borderLeft: "2px solid rgba(40,92,75,.35)", fontStyle: "italic", fontSize: fs(12.5), lineHeight: 1.6, color: "#2f5d4a" } }, "「", typeof g.transShow === "function" ? g.transShow(String(x.note)) : String(x.note), "」") : null,
        h2("div", { style: { position: "absolute", right: 10, top: 8, width: 40, height: 40, borderRadius: 999, border: "1.5px solid #b23a2e", color: "#b23a2e", transform: "rotate(-12deg)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: fs(10) } }, got ? "已领" : "平信"),
        h2("button", { onClick: take, disabled: got, style: { marginTop: 10, width: "100%", padding: "7px 0", borderRadius: 8, border: "none", background: got ? "rgba(47,42,34,.08)" : "#285C4B", color: got ? "#827C6F" : "#FFF8E9", fontSize: fs(12.5) } }, got ? "领过了 · 去邮票册寄一封" : "领取")));
  };
  // 聊天里那枚邮票小卡：齿孔边、卡面（画了的话）、稀有度、卡名、一句台词。开机就要（聊天里会出现），所以放这份
  g.StampShareCard = function ({ m }) {
    const R = g.React, h2 = R && R.createElement; if (!h2) return null;
    const x = (m && m.stamp) || {}, col = x.rarity === "SSR" ? "#B58C55" : x.rarity === "SR" ? "#4a68b8" : "#577767";
    const url = typeof g.useIdbImgUrl === "function" ? g.useIdbImgUrl(x.face || null) : null;
    const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
    return h2("div", { "data-wk": "stampshare", "data-rarity": x.rarity || "", style: { width: 196, alignSelf: "flex-start", height: "fit-content", padding: 6, background: "radial-gradient(circle at 5px 5px, transparent 3.6px, #fbf6ea 4px) -5px -5px / 10px 10px", filter: "drop-shadow(0 4px 10px rgba(40,30,20,.18))" } },
      h2("div", { style: { border: "1px solid " + col, borderRadius: 2, background: "#FFF8E9", overflow: "hidden" } },
        h2("div", { style: { position: "relative", height: 150, background: url ? "#222 center/cover no-repeat url(" + url + ")" : "repeating-linear-gradient(135deg, rgba(122,106,82,.06) 0 2px, transparent 2px 9px), #f3ead6", display: "flex", alignItems: "center", justifyContent: "center" } },
          !url ? h2("div", { style: { fontFamily: "var(--f-display,'Fraunces',serif)", fontSize: fs(18), color: "#5a4a32", letterSpacing: ".1em", padding: "0 10px", textAlign: "center" } }, x.name || "一枚邮票") : null,
          h2("span", { style: { position: "absolute", left: 6, top: 6, padding: "1px 7px", borderRadius: 3, background: col, color: "#FFF8E9", fontSize: fs(10), fontWeight: 700 } }, x.rarity || ""),
          x.canon ? h2("span", { style: { position: "absolute", right: 6, bottom: 6, padding: "2px 8px", border: "1.5px solid #b23a2e", color: "#b23a2e", borderRadius: 3, transform: "rotate(-8deg)", fontSize: fs(11), background: "rgba(255,248,233,.85)" } }, "当真") : null),
        h2("div", { style: { padding: "8px 10px 9px" } },
          h2("div", { style: { fontSize: fs(9.5), letterSpacing: ".2em", color: "#827C6F" } }, "邮票册" + (x.kind === "if" ? " · IF「" + (x.theme || "") + "」" : x.kind === "bday" ? " · 生日限定" : x.kind === "mybday" ? " · 你的生日" : "")),
          h2("div", { style: { marginTop: 2, fontFamily: "var(--f-display,'Fraunces',serif)", fontSize: fs(15), color: "#39382F" } }, "「" + (x.name || "") + "」"),
          x.line ? h2("div", { style: { marginTop: 4, fontSize: fs(11.5), lineHeight: 1.6, color: "#827C6F", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" } }, transShow(x.line)) : null)));
  };
  // 主屏图标：一枚齿孔边的邮票
  g.GStamps = function (p) {
    const h = g.React && g.React.createElement; if (!h) return null;
    const kids = [h("path", { key: 1, d: "M6 3.5h12v17H6z", strokeDasharray: "1.6 1.4" }), h("rect", { key: 2, x: 8.5, y: 6.5, width: 7, height: 8, rx: 0.6 }), h("path", { key: 3, d: "M8.5 17.5h7" })];
    if (typeof g.Svg === "function") return h(g.Svg, p, kids);
    return h("svg", { width: (p && p.size) || 24, height: (p && p.size) || 24, viewBox: "0 0 24 24", fill: "none", stroke: (p && p.color) || "currentColor", strokeWidth: 1.6, strokeLinecap: "round" }, kids);
  };
})(typeof window !== "undefined" ? window : globalThis);
