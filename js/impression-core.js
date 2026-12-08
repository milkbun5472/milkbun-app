// 月度印象的开机那半（2026-10-18 瘦身第九批，从 js/impression.js 拆出来）：后台自己写月度印象（Impression）、主屏图标，开机就要。
//   原文件本来就是两段：这一段是数据和提示词，页面那段在 js/impression.js，点进去才加载（js/lazy-mods.js）。
// ============================================================
// 月度印象（impression）—— 每个月，每个角色眼里的「你」长什么样
// 一张剪影 + 三个关键词 + 一句TA亲口说的话。按角色收进珍藏册，漏掉的月份可以补。
// 素材=当月和这个角色之间真实发生的事；底子=「Ta 眼里」(x_gaze) 已经攒下的长期印象。
// 剪影不需要锁脸(看不见五官)，所以完全不碰参考照那套，也就不吃合照那些审核麻烦。
// ============================================================
(function () {
  // 禁烟这一层（她 2026-09-05：「你看看还有哪儿没禁烟的」）。
  // ⚠️它是【世界事实】，不是文风：这个 app 里没人抽烟，那在哪一处都得成立。
  //   原来它只挂在 buildBundle / groupBans 上，于是【凡是自己拼 sys 的地方一律没有】。
  //   不许塞进 ANTI_CLICHE 搭便车（v55.90 那条：能独立成立的规则就让它独立成立，
  //   挂在别人身上，别人不发的那一轮它就跟着消失）。
  const CB = () => (typeof ContentBoundaries !== "undefined" && ContentBoundaries.prompt ? ContentBoundaries.prompt + "\n\n" : "");
  const useState = React.useState, useEffect = React.useEffect;
  const K = "x_impressions";
  const load = () => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (e) { return {}; } };
  const save = d => saveJSON(K, d);
  const uid = () => "im_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // 图标：一轮月亮 + 一道侧影
  window.GImpression = p => h(Svg, p,
    h("path", { d: "M12 3a9 9 0 100 18 9 9 0 000-18z" }),
    h("path", { d: "M15.5 20.4c-1.6-1-2.2-2.6-2.2-4.3 0-2.1 1.2-3 1.2-4.6 0-1.5-1.2-2.4-2.6-2.4-1.7 0-2.9 1.2-3.4 2.6" }));

  // ---- 月份工具 ----
  const monthKeyOf = ts => { const d = new Date(ts); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); };
  const monthLabel = k => { const [y, m] = String(k).split("-"); return y + " 年 " + Number(m) + " 月"; };
  const monthRange = k => {
    const [y, m] = String(k).split("-").map(Number);
    return { start: new Date(y, m - 1, 1).getTime(), end: new Date(y, m, 1).getTime() - 1 };
  };
  // 可写的月份 = 【已经过完的月】。本月还在发生，写不出"这个月你是什么样"——
  // 和周刊同一条规矩：报道窗口必须已经关闭（她 2026-08-20 指出）。
  // 所以 i 从 1 起：最近可写的是上个月，本月要等下月 1 号 0 点。
  const prevMonths = (n, now) => {
    const out = [], d = now ? new Date(now) : new Date();
    for (let i = 1; i <= n; i++) out.push(monthKeyOf(new Date(d.getFullYear(), d.getMonth() - i, 1).getTime()));
    return out;
  };
  const latestWritable = now => prevMonths(1, now)[0];
  const isWritable = (k, now) => String(k) <= String(latestWritable(now));
  // 下一次开写的时刻 = 下个月 1 号 0 点
  const nextOpenAt = now => { const d = now ? new Date(now) : new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); };
  // 珍藏册按【月份本身】从旧到新铺，不能按“哪张刚生成完”排。补历史月份时，
  // 生成顺序与真实月份不是一回事；月份才是这本册子的时间轴。
  const sortEntries = rows => (Array.isArray(rows) ? rows : []).slice()
    .sort((a, b) => String((a && a.monthKey) || "").localeCompare(String((b && b.monthKey) || "")));

  // ---- 当月素材：单聊 + 单人线下 + 互通群里TA说的话 ----
  // arch = { ["c:"+charId]: [...], ["g:"+groupId]: [...] } —— 云端归档，调用方先取好传进来。
  // 必须要它：本地 x_chat 只留最近 150 条，七月那几千条早就归档到云上了，
  // 只读本地就会得出"这个月 0 条"的荒唐结论（她 2026-08-20 江识那次）。
  function monthMaterial(charId, charName, monthKey, uName, groups, arch) {
    const A = arch || {};
    const { start, end } = monthRange(monthKey);
    const inWin = ts => ts != null && ts >= start && ts <= end;
    const rows = [];
    // 用 loadJSON（自带 try/catch，还会先读 IDB 镜像）：以前是裸 JSON.parse，
    // 任何一条记录坏掉就整个函数抛，而补齐外面没有 catch——表现就是"点了没反应"。
    const grab = k => { try { return typeof loadJSON === "function" ? (loadJSON(k, []) || []) : (JSON.parse(localStorage.getItem(k) || "[]") || []); } catch (e) { return []; } };
    const clean = m => {
      if (!m || m.recalled || m.role === "system" || m.kind === "ooc" || m.kind === "silence") return "";
      return String(m.content || "").replace(/\s+/g, " ").trim();
    };
    // 云端归档 + 本地窗口一起过一遍；两边可能有重叠，按消息 id 去重
    const seenId = new Set();
    const eachChat = fn => (A["c:" + charId] || []).concat(grab("x_chat:" + charId)).forEach(m => {
      if (m && m.id) { if (seenId.has(m.id)) return; seenId.add(m.id); }
      fn(m);
    });
    eachChat(m => {
      if (!inWin(m.ts)) return;
      const t = clean(m); if (!t) return;
      rows.push({ ts: m.ts, who: m.role === "user" ? uName : charName, text: t });
    });
    (grab("x_offline:" + charId)).forEach(s => ((s && s.msgs) || []).forEach(m => {
      if (!inWin(m.ts)) return;
      const t = clean(m); if (!t) return;
      rows.push({ ts: m.ts, who: m.role === "user" ? uName : m.role === "narration" ? "【场景】" : charName, text: t });
    }));
    // 群聊也要算（v54.07）：她和顾朝顾暮大半的话是在群里说的，只数单聊会得出"七月没来往"
    // 这个荒唐结论。封闭群（没开记忆互通）不算——记忆不进也不出，和周刊同一条规矩。
    const gset = grab("x_groupSettings") || {};
    (groups || []).forEach(g => {
      if (!g || !(g.memberIds || []).includes(charId)) return;
      if (!(gset[g.id] && gset[g.id].memoryInterop)) return;
      // 旁观群她不在场：TA在那儿说的话是对群里别人说的，不是「TA眼里的她」（她 2026-10-24：周刊把旁观群里另一个角色当成她）
      if (g.roomKind === "spectate" || (gset[g.id] || {}).spectate) return;
      const gSeen = new Set();
      (A["g:" + g.id] || []).concat(grab("x_gchat:" + g.id)).forEach(m => {
        if (m && m.id) { if (gSeen.has(m.id)) return; gSeen.add(m.id); }
        if (!inWin(m.ts)) return;
        const txt = clean(m); if (!txt) return;
        // 群里只取【TA和她】两个人的话：别的成员说什么不构成"TA眼里的她"
        const isUser = m.role === "user";
        const isHim = m.senderId === charId;
        if (!isUser && !isHim) return;
        rows.push({ ts: m.ts, who: isUser ? uName : charName, text: "【群】" + txt });
      });
    });
    rows.sort((a, b) => a.ts - b.ts);
    return rows;
  }
  // 分来源数一遍：界面上直接显示，省得"明明聊了很多却说没有"只能靠猜（她 2026-08-20 两次撞到）
  function materialBreakdown(charId, charName, monthKey, uName, groups, arch) {
    const rows = monthMaterial(charId, charName, monthKey, uName, groups, arch);
    const g = rows.filter(r => String(r.text).indexOf("【群】") === 0).length;
    let local = 0, cloud = ((arch || {})["c:" + charId] || []).length;
    try { local = (typeof loadJSON === "function" ? (loadJSON("x_chat:" + charId, []) || []) : []).length; } catch (e) {}
    return { total: rows.length, group: g, direct: rows.length - g, chatAll: local + cloud, local, cloud };
  }
  // TA自己说过的话：拿来当声纹样本，quote 才不会写成通用文艺腔
  const ownLines = (rows, charName, turn) => {
    const all = rows.filter(r => r.who === charName && r.text.length >= 6 && r.text.length <= 60).map(r => r.text);
    if (all.length <= 12) return all;
    const step = all.length / 12, off = Number(turn || 0);
    const out = [];
    for (let i = 0; i < 12; i++) out.push(all[Math.floor(i * step + off) % all.length]);
    return [...new Set(out)];
  };
  // 铺开整个月来取样，而不是只截月末那一段（她 2026-08-20：句式在换，榴莲披萨却每次都在）。
  // 两个毛病一起治：
  //   ① 只取尾部 → 每次重写喂进去的原料一模一样，模型只能反复抓同几样东西；
  //   ② 对「月度」印象来说，只看得见月末那几天本来就是错的。
  // 做法：把整月切成若干段，每段各取一点；turn 变化时段内的取样起点跟着挪，
  // 于是重写不只换写法，连看到的素材也换了一批。
  const spread = (rows, budget, turn, charId) => {
    if (!rows.length) return "";
    const line = r => r.who + "：" + r.text;
    const whole = rows.map(line).join("\n");
    if (whole.length <= budget) return whole;
    const SEG = 8, per = Math.floor(budget / SEG);
    const size = Math.ceil(rows.length / SEG);
    const off = Number(turn || 0);
    const out = [];
    for (let i = 0; i < SEG; i++) {
      const seg = rows.slice(i * size, (i + 1) * size);
      if (!seg.length) continue;
      // 段内起点按 turn 挪：同一段里换一批句子给它看
      const start = seg.length > 3 ? (off * 3) % seg.length : 0;
      const picked = seg.slice(start).concat(seg.slice(0, start));
      let used = 0; const buf = [];
      for (const r of picked) { const t = line(r); if (used + t.length > per) break; buf.push(t); used += t.length + 1; }
      if (buf.length) out.push("〔" + new Date(typeof vclockMap === "function" ? vclockMap(seg[0].ts, charId) : seg[0].ts).getDate() + "号前后〕\n" + buf.join("\n"));
    }
    return out.join("\n\n");
  };

  // ---- 生成 ----
  // ⚠️三个关键词以前定死了槽位（气质/状态/TA的私心），结果第三格必然长成「拿她没办法」
  //   「无法计算」——雷同是这条规则自己造出来的。改成给一批取词角度，按期轮换取三个。
  const TAG_ANGLES = [
    "她给人的重量（轻的沉的、压不压得住）", "她给人的质地（软硬、粗细、透不透光）",
    "她身上那种节奏（快慢、松紧、有没有停顿）", "她待着不动时的样子",
    "她最不设防的那一面", "她身上最锋利的那一处", "她让你不安的地方",
    "她身上那种说不通的矛盾", "她在场时屋里的动静（吵、静、哪一种静）", "她这一整个月的底色",
    "旁人看不出、只有你看得见的那层", "你私下给她起的定性（一个名词）"
  ];

  // 句式骰子：光说"别写套路"没用——两个角色照样收敛到同一个架构。
  // 得直接指定这一张【用哪种写法】，把结构本身也掷一次（小剧场那套骰子的同一个道理）。
  // v54.45 池子整体换血（她 2026-08-21 拿别家「初形象生成」对照）：旧池子里
  // 「两个名词相撞不许形容词」「只用否定」这类刻意求怪的面，正是「过载的嗡鸣」
  // 「融化的黄油」的出处。她要的是那种温润流动的【鉴定词】——总意象、两面性格、
  // 一丝反差的余味——所以每一面都改成肖像鉴定的写法，怪腔的面全部退场。
  // 十二种写法（她 2026-11-02 整体改：原来好几种本身就是在出谜，「声音动静」「放错地方」「只用感官」抽到就整段比喻）。
  //   底线写在每一种前面那句 QUOTE_FLOOR：读完不用猜。
  const QUOTE_FLOOR = "不管哪一种写法，读完都不用猜：用了比喻，下一句就用大白话说清它指的是她哪一点。";
  const QUOTE_FORMS = [
    "开头一句「她是……」的比喻，后半句把比喻落回她身上的一个习惯或者待人的态度上。",
    "写她的两面：既有……的一面，又有……的一面。两面都要落在她本人身上，收尾补一丝和整体基调相反的余味。",
    "一句「她是……」的私见判断。别人不会这么定义她，但听的人会点头。",
    "不写她是什么，写她让你的世界变成了什么样——语气像承认一件早就知道的事。",
    "写她的「配方」：几样具体的东西加起来才是她，最后一样要出人意料、却最准。",
    "由远及近：第一句写旁人也看得见的她，第二句写只有你看得见的她。",
    "写她身上那种说不通的矛盾，但语气是欣赏不是拆台——矛盾要落在两样具体的东西上。",
    "用一个【动词】定义她，这个动作要落在她对人的方式上，再补一句它落到你身上是什么感觉。",
    "先立一个符合你身份的判断，再让步：她本该是……，偏偏……。让步的那半句才是真心话。",
    "用你自己那一行的眼光给她下判断：照你人设里的身份、职业或擅长的事，用那一行的说法来定义她。",
    "像跟一个朋友介绍她：先说别人眼里她是什么样，再说你会怎么纠正这句话。",
    "写她身上一个改不掉的小习惯，说出这个习惯底下她是个什么样的人（写的是习惯，不是某一天的事）。"
  ];

  // 已经被写烂的那个骨架——不点名它，模型每次都会滑回去（民国那次学到的：得指着说）。
  // v54.44 又抓到两族新八股（她 2026-08-21 四张卡对照）：光照比喻三张卡里出现三次、
  // title 全是「定语+的+身份名词」（掌权者/惯犯/扰动源/热源）——高频词得点名整族禁，
  // 只禁单个词它就换个同族词接着写。
  const BANNED_SHAPE = "\n\n【这些骨架已经用烂了，禁止再用】\n"
    + "「我［推演／分析／计算／设想］了很多种…… → 结果她一句话／一个动作 → 我的［逻辑／防线／线路／计划］全部［破产／失效／崩塌／被切断］」\n"
    + "同义改写也算：换成「所有理性」「全部预设」「精密的推演」照样是它。看到自己在写这个句子，推翻重来。\n"
    + "【取名模子也用满了】「不讲理的X」「不按套路的X」（形容词+抽象名词），"
    + "以及「……的……者／家／源／犯／师／体」（定语+的+身份名词，如「温柔的掌权者」「毫无自觉的惯犯」）——"
    + "这两个模子都不许再灌。可以不用「的」，可以用只属于她的词，怪一点没关系，撞模子不行。";
  // 册子还空着的时候才发这一段：这两族是 2026-08 她四张卡对照抓出来的旧经验，
  // 有账可查之后就该让【真账】说话（下面 overusedTerms），而不是让一张会过期的
  // 死名单一直占着注意力（施工规则/bans-make-it-dumber.md：禁令越多越笨）。
  const BANNED_FALLBACK = "\n【这几族容易一上手就写】「几点钟的光」「某个季节的光／空气」「晨光」「暖阳」这一族光照比喻，"
    + "和「恒温」「热源」「体温」这类温度计词。除非这个月的记录里真有一件和光或温度直接相关的事，"
    + "否则先绕开——她身上还有别的感官可写：声音、重量、质地、气味、速度。\n";

  // ---- 这本册子里【真正】被用滥的那几个词：现算，不是一张写死的名单 ----
  // ⚠️判据是【出现在几张卡里】，不是出现几次：同一张卡里反复用一个词是那一张的事，
  //   跨卡还在用才叫"这本册子的口头禅"。
  const OVERUSE_STOP = "的了是她他你我在有不一个和也就都很又而与之得着过把被让给从但只会要没这那里上下来去说能好还样们时候";
  const CJK = /[\u4e00-\u9fa5]/;
  function overusedTerms(cards, min) {
    const floor = Number(min) || 2, per = new Map();
    (Array.isArray(cards) ? cards : []).forEach(card => {
      const text = [card && card.title, (card && Array.isArray(card.tags) ? card.tags.join(" ") : ""), card && card.quote]
        .filter(Boolean).join(" ");
      const here = new Set();
      for (let i = 0; i + 1 < text.length; i++) {
        const g = text.slice(i, i + 2);
        if (!CJK.test(g[0]) || !CJK.test(g[1])) continue;
        if (OVERUSE_STOP.indexOf(g[0]) >= 0 || OVERUSE_STOP.indexOf(g[1]) >= 0) continue;
        here.add(g);
      }
      here.forEach(g => per.set(g, (per.get(g) || 0) + 1));
    });
    return [...per.entries()].filter(x => x[1] >= floor)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8)
      .map(x => ({ word: x[0], cards: x[1] }));
  }

  // 「不够个人化」的病根：不逼它扣住具体的事，它就会写放之四海皆准的漂亮话。
  // 治法和日记那次一样——给一条【可判定】的检验标准，而不是再加一句"要具体"。
  const CONCRETE_RULE = "\n\n【最高优先 · 写「她是什么样的人」，不是「这个月发生了什么」】\n"
    + "下面那段记录是【养料】，不是【题目】。你要从一整个月里提炼出她这个人的样子，"
    + "而不是挑一件事来复述——【quote 里不许出现具体事件的经过】：谁说了什么、哪天做了什么、后来怎么样，一律不要。\n"
    + "· 具体的事另有去处：想说的那一件，写进下面的 moment 那一格去，那一格就是留给它的。\n"
    + "· 意象必须【长在真事上】：你想到的比喻、颜色、温度、物件，都得是这个月真的在她身上出现过的东西，"
    + "但落笔时只留那个意象，不交代它从哪来。读的人不知道出处，也该觉得准。\n"
    + "· 【自检】把她换成另一个人——如果这句话照样成立，说明你写的是漂亮话不是她，推翻重写。\n"
    + "· 也别滑到另一头：「温柔又坚强」「像月亮一样」这种谁都能套的词一律不许用。\n"
    + "· 语感的靶子是【温润、流动、一读就懂】：读起来顺口，落在她身上分毫不差。"
    + "不许靠生僻词、硬拗的意象、机械或技术黑话显得特别——怪不是目的，准才是。"
    + "读的人应该先觉得「写得真好」，再觉得「这就是她」。\n"
    + "· 抽象、有意象、可以很文艺——但每一个词都要是你【看着她】才会想到的。\n"
    + "· 这是【一整个月】，不是某一天：别死抓着某一样东西反复用。上面的记录从月初铺到月末，"
    + "你的印象应该是这一整段时间沉下来的，而不是某几句话留下的印子。";
  // 她自己说过的话：给模型一把具体的钩子，quote 才有东西可以扣
  // 她说过的话同理：铺开整月抽，别老盯着最后十四句
  const herLines = (rows, uName, turn) => {
    const all = rows.filter(r => r.who === uName && r.text.length >= 4 && r.text.length <= 50).map(r => r.text);
    if (all.length <= 14) return all;
    const step = all.length / 14, off = Number(turn || 0);
    const out = [];
    for (let i = 0; i < 14; i++) out.push(all[Math.floor(i * step + off) % all.length]);
    return [...new Set(out)];
  };

  const hashOf = str => { let x = 0; String(str || "x").split("").forEach(ch => { x = (x * 31 + ch.charCodeAt(0)) >>> 0; }); return x; };
  // 起点按角色+月份定（同一张卡不会自己重掷），再按 turn【确定性轮转】——
  // 靠哈希碰运气会撞面：turn 0 和 1 抽到同一个写法，重写就等于原地打转（实测撞过）。
  // 轮转保证每重写一次必然换一面，转满一圈才回到起点。
  function pickN(pool, n, seedStr, turn) {
    const base = hashOf(seedStr) % pool.length, step = Number(turn || 0);
    const out = [];
    for (let i = 0; i < n && i < pool.length; i++) out.push(pool[(base + step * n + i) % pool.length]);
    return out;
  }
  async function genText(active, char, profile, monthKey, rows, gazeText, opts) {
    const turn = Number((opts && opts.turn) || 0);
    const seed = String(char.id || char.name) + "|" + monthKey + "|" + turn;
    const form = pickN(QUOTE_FORMS, 1, String(char.id || char.name) + "|" + monthKey + "|form", turn)[0];
    const angles = pickN(TAG_ANGLES, 3, String(char.id || char.name) + "|" + monthKey + "|tag", turn);
    // 往期不再只喂 quote：title 的模子和 tags 才是最容易月月撞的那两样（她 2026-09-13 提）。
    // 兼容老调用方传一串 quote 字符串的写法。
    const cardLine = x => (typeof x === "string" ? { quote: x } : (x || {}));
    const cardText = x => [x.title, (Array.isArray(x.tags) ? x.tags : []).join("／"), x.quote, x.moment].filter(Boolean).join(" ｜ ");
    const past = ((opts && opts.past) || []).map(cardLine).filter(x => x.quote || x.title).slice(0, 6).map(cardText);
    // ⚠️「只重写文案」时【自己上一版】必须单独一栏：它原来跟在 past 末尾，
    //   攒够六个月之后正好被上面那个 slice(0,6) 切掉——于是最该避开的那一句
    //   从来没进过提示词，重写当然还是原来那句（她 2026-09-13 查出来的）。
    const lastVer = (opts && opts.last) ? cardText(cardLine(opts.last)) : "";
    // 上一个月那张：按【月份先后】取，不是按生成顺序——补齐历史月份是乱序写的
    const prev = (opts && opts.prev) ? cardLine(opts.prev) : null;
    // 真正被用滥的那几个词，从这本册子现算（自己的往期 + 别人的卡 + 刚写完那一版）。
    // 算不出来（册子还空着）才发那张 2026-08 的老名单——有账就别再让死名单占注意力。
    const overused = overusedTerms(((opts && opts.past) || []).map(cardLine)
      .concat(((opts && opts.others) || []).map(cardLine))
      .concat((opts && opts.last) ? [cardLine(opts.last)] : []));
    // 别的角色最近写过的卡：跨角色的八股就是这里漏掉的——每个角色第一次写都只避自己的往期，
    // 于是四个角色各自独立地收敛到同一族光照比喻（她 2026-08-21 四张卡对照抓到的）。
    const others = ((opts && opts.others) || []).filter(x => x && (x.quote || x.title)).slice(0, 8);
    const uName = (profile && profile.name) || "她";
    const lines = ownLines(rows, char.name, turn);
    const sys = (typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "") + CB()
      + (typeof CHARCARD_RULE !== "undefined" ? CHARCARD_RULE + "\n\n" : "")
      // 跟 TA 亲口说话那几处同一套「这个人是谁」（语气锚、整张卡；她 2026-12-03「月度印象背面…说出来的东西没问题但是语气不像」）
      + (typeof PERSONA_REGISTER_ANCHOR !== "undefined" ? PERSONA_REGISTER_ANCHOR + "\n\n" : "") + (typeof WHOLE_CARD_RULE !== "undefined" ? WHOLE_CARD_RULE + "\n\n" : "")
      + "你就是「" + char.name + "」本人。现在回望这一个月，写下【" + uName + " 在你眼里是什么样子】。\n"
      + "【你的人设】\n" + String(char.persona || char.name).slice(0, 4000)
      + (gazeText ? "\n\n【你心里对 " + uName + " 已有的长期印象（底子，别推翻，只在它上面往前长一点）】\n" + gazeText : "")
      + (lines.length ? "\n\n【你这个月真的说过的话 · 声纹最高优先】\n" + lines.map((x, i) => (i + 1) + ". " + x).join("\n")
        + "\n这些是你的原话，用来校准词汇、句长、口癖、攻击性与礼貌度。下面写的东西必须是同一个人说的，遮住名字也该认得出。" : "")
      + (herLines(rows, uName, turn).length ? "\n\n【" + uName + " 这个月说过的话 · quote 可以直接扣住其中一句】\n"
        + herLines(rows, uName, turn).map((x, i) => (i + 1) + ". " + x).join("\n") : "")
      + CONCRETE_RULE + BANNED_SHAPE
      + (overused.length
        ? "\n【这本册子自己的口头禅 · 这一次绕开】\n"
          + overused.map(x => "「" + x.word + "」（" + x.cards + " 张卡里都有）").join("、")
          + "\n这几个不是坏词，是已经被这本册子用出茧子了。这一次换别的说法；"
            + "真要用其中一个，它得落在一个和以前完全不同的位置上。\n"
        : BANNED_FALLBACK)
      + (lastVer ? "\n\n【你刚写完的那一版 · 这次就是要换掉它，最要紧】\n" + lastVer
        + "\n换个说法、换个词都不算换：句子的搭法、取名的模子、用到的那几样东西，一样都不许再出现。" : "")
      + (past.length ? "\n\n【你以往写过的卡 · 骨架和料都不许重复】\n" + past.map((x, i) => (i + 1) + ". " + x).join("\n")
        + "\n① 换个说法、换个词、换个角色都不算换骨架——句子的【搭法】必须和上面每一句都不一样。\n"
        + "② 上面那些句子里用过的【具体东西】（食物、物件、地点、那几个字），这一次一个都不许再用。"
        + "这个月还有别的东西可写，去找没被写过的那些。" : "")
      + (others.length ? "\n\n【册子里其他人已经写过的卡 · 撞了就作废】\n"
        + others.map((x, i) => (i + 1) + ". " + [x.title, (Array.isArray(x.tags) ? x.tags : []).join("／"), x.quote].filter(Boolean).join(" ｜ ")).join("\n")
        + "\n这些是别人的卡。它们用过的意象【整族】不许再碰（有一张写了光，光这一族对你就关了；写了温度，温度计那一族也关了）、"
        + "取名的模子不许同型、关键词不许撞。整本册子摊开看，每一张都得长得不一样。" : "")
      + "\n\n【这个月你和 " + uName + " 之间真实发生的事·从月初铺到月末】\n" + (spread(rows, 5200, turn, char && char.id) || "（这个月几乎没有来往。）")
      + "\n\n【要写七样东西 · 每一样问的是不同的问题，别用同一句话答四遍】\n"
      + "① title：给这个月的她起一个【类型名】（≤10 字），像给一种人下定义那样——"
      + "「清冷理性的科研学者」就是这个感觉：气质定语＋一个【真实身份】（学者、医生、店主这种真的存在的身份），"
      + "但必须是【你】才会这么定义她。不是外号，不是事件概括，也不是抽象概念拼出来的机器词。\n"
      + "② tags：三个关键词，每个 2~5 个字。这一期【必须】分别从这三个角度取：\n"
      + angles.map((a, i) => "   " + (i + 1) + "）" + a).join("\n")
      + "\n   三个之间不许同义，也不许都在夸她。要抽象、要有气质——「爱吃雪糕」那是事，不是印象。"
      + "词形要顺口：像「静谧慵懒」「知性松弛」那样一读就懂的气质词，不是让人猜的谜语。\n"
      + "③ quote：**你亲口说的**、关于她的话。一段 40~80 字的【鉴定词】，二到三个短句，"
      + "读起来温润流动、有一锤定音的准。别写成通用抒情散文，也别写成人物介绍。"
      + "用「她」称呼她，不要直呼名字。\n"
      + "   【这一张的写法·必须照办】" + QUOTE_FLOOR + form + "\n"
      + "   写法是硬性的：哪怕你觉得别的写法更漂亮，也按这一条来。\n"
      // 下面三格是【分工】，不是又三个说法（她 2026-09-13：「四个格子在说同一句话」）。
      //   判据：每一格问的问题，换到别的格子上不成立。所以它们【不配骰子】——
      //   它们由真事决定，再掷一次骰子只会把它们也变成写法游戏。
      // 背面这三格是他自己开口（她 2026-12-03：说的事没问题，语气不像他）：quote 是鉴定词的写法，这三格不是——照他平时说话
      + "④⑤⑥ 这三格翻到卡片背面，是你【自己开口】对她说的话，不是写在卡上的文章：前面 quote 是鉴定词的写法，这三格不是。"
      + "照【你这个月真的说过的话】里的那个人来说——用的词、句子长短、口头禅、说话粗细、绕不绕弯、嘴硬还是直给，都是他；像你某天晚上真对她说出口的一段，遮住名字她也听得出是你。\n"
      + "④ moment：这个月里，有哪一个瞬间你当时没说、到现在还记得。写成一段话，想写多长写多长（≤160 字），别凑成一两句漂亮话。\n"
      + "   只写那一个画面或那一句话，不要前因后果、不要结论、不要感想。"
      + "上面 quote 不许碰的具体事，这一格就是留给它的——但**只留一件**。\n"
      + "   【自检】换成另一个人还成立的，就是废话，换一件。\n"
      + "⑤ shift：" + (prev
        ? "上个月你写的是这一张——" + cardText(prev) + "。这个月再看她，有哪一点不一样了。写成一段话，想写多长写多长（≤160 字），别凑成一两句漂亮话。\n"
          + "   没变也可以说没变：「还是那样，只是我更确定了」「有一句我想收回」都行，别为了交差编一个变化出来。"
          + "变了就说清是【哪一点】变了，不是笼统地说她变了。\n"
        : "这是你为她写的第一张，还没有「上个月」可比。"
          + "所以这一格写另一件事：**在这个月之前，你以为她是什么样的人**。写成一段话，想写多长写多长（≤160 字），别凑成一两句漂亮话。\n"
          + "   就是你还没这么认真看她时、心里那个草草的预设——说出来，后面每一张才有东西可以接。\n")
      + "⑥ him：这个月她把你改到了哪儿。写成一段话，想写多长写多长（≤160 字），别凑成一两句漂亮话。\n"
      + "   一件你本来不会做的事，或者一个你收回了的判断。全卡只有这一句是你在说自己，"
      + "但它必须【以她为原因】——不是你的近况、不是你的心情流水。\n"
      + "⑦ silhouette：一句【画面描述】，用来画她的剪影。只写：轮廓姿态（侧脸/回头/低头/站着/坐着…）、"
      + "身边有什么意象（月亮、雨、书页、猫、灯、雾…）、以及整体色调冷暖。**不许写五官、不许写表情**——剪影是看不见脸的。"
      + "这是一幅【意象画】，不是生活场景抓拍：别画她在工位吃雪糕这类具体情节，"
      + "要画一个能代表她【整个人】的画面——一个姿态，加一到两样有分量的意象（意象可以从这个月真出现过的东西里取，但不必让人看出出处）；别凭空堆砌月亮和雨；"
      + "整体气质要和你写的那三个关键词对得上——关键词是冷的，画面就不该是暖的。\n"
      + "\n【输出】只输出 JSON，不要代码块：\n"
      + '{"title":"","tags":["","",""],"quote":"","moment":"","shift":"","him":"","silhouette":""}';
    // maxTokens 2000 真的被打穿过：quote 写到一半被截、宽松解析把半句话捞出来存成了卡
    // （她 2026-08-21「明明每次都被她搅得脑子发懵，但」戛然而止那张）。额度放大之外，
    // 还要用 silhouette 当截断哨兵——它是 JSON 最后一个字段，截断几乎必丢，丢了就报错重试。
    // 字段换了名、tags 给成一串字也认（salvageShape）；silhouette 仍是截断哨兵，缺了照样报错
    const IMPRESSION_SHAPE = { str: { quote: ["quote", "line", "sentence"], silhouette: ["silhouette", "image", "picture"], title: ["title"], moment: ["moment"], shift: ["shift"], him: ["him"] },
      arr: { tags: { from: ["tags", "keywords", "words"], split: /[\n、，,；;／/|#\s]+/ } } };
    // biFor（她 2026-12-08「TA眼里为啥没翻译」）：直接走 callAI 的，外语角色写的那几句要自己挂双语那条（施工规则/translate-everything.md）
    const raw = await callAI(active, sys, [{ role: "user", content: "开始写这个月的印象。" }], { ...(typeof LONG_WRITE === "object" ? LONG_WRITE : { timeout: 120000 }), biFor: char });
    const d = (typeof salvageShape === "function" ? salvageShape(raw, IMPRESSION_SHAPE) : null) || (typeof parseJSONLoose === "function" ? parseJSONLoose(raw) : extractJSON(raw)) || {};
    const tags = (Array.isArray(d.tags) ? d.tags : []).map(x => String(x || "").trim()).filter(Boolean).slice(0, 3);
    const quote = String(d.quote || "").trim();
    const S30 = (v, n) => String(v || "").trim().slice(0, n);
    if (!quote || !tags.length || !String(d.silhouette || "").trim()) throw new Error("这个月的印象没写全（可能被截断），再试一次" + (typeof rawWhy === "function" ? rawWhy(raw) : ""));
    // 新三格不参与"写全了没有"的判定：一格空着也还是一张能看的卡，
    // 为了它整张作废、连剪影那一枪都白跑，不划算（截断照旧由 silhouette 那个哨兵兜）。
    return { title: String(d.title || "").trim(), tags, quote, moment: S30(d.moment, 240), shift: S30(d.shift, 240),
      him: S30(d.him, 240), firstShift: !prev, silhouette: String(d.silhouette || "").trim() };
  }

  // 剪影图：艺术插画，不是照片。刻意不给参考照——看不见脸，给了只会让它去画五官。
  // 剪影不能只照着一句场景描述画——那样画出来跟这个月的印象没关系。
  // 把这一期的三个关键词和短称呼一起喂进去：它们才是这张图真正要画的东西（她 2026-08-20 提）。
  async function genArt(desc, profile, mood) {
    const look = String((profile && profile.appearance) || "").slice(0, 120);
    const tags = (mood && Array.isArray(mood.tags) ? mood.tags : []).filter(Boolean);
    const prompt = "一幅【剪影艺术插画】：画面主体是一个人的纯黑剪影，**完全看不见五官、没有脸部细节**，"
      + "只有轮廓与发丝的形状。水墨与水彩晕染的质感，大量留白，像杂志内页的一幅意象插画。\n"
      + (tags.length ? "【这幅画要画出的气质·最重要】" + tags.join("、")
        + (mood && mood.title ? "（一句话概括：" + mood.title + "）" : "")
        + "。姿态、光线、冷暖、留白多少，全部服务于这几个词——画面读起来必须就是这种感觉。\n" : "")
      + "【画面】" + (desc || "一个人的侧影，身后是一轮月亮，冷色调。") + "\n"
      + (look ? "【轮廓参考·只取发型长度与身形，不画五官】" + look + "\n" : "")
      + "【硬性要求】不出现文字、不出现边框、不画成头像或证件照；构图竖幅；整体安静、克制、有留白；"
      + "画面必须是可公开展示的：衣着完整，不露骨。";
    const out = await generateSelfieImage(prompt, null);
    if (!out || !out.blob) throw new Error("剪影没出来");
    const durl = await blobToDataUrl(out.blob);
    return typeof imgToVault === "function" ? await imgToVault(durl) : durl;
  }

  // ---- 写一张卡要的那一份料，只有这一处 ----
  // ⚠️手动那条（ImpressionApp.make / rewriteText）和自动出卡那条（app.js 的
  //   autoImpressionSweep）本来各拼各的一份，已经拼出过两条不一样的互通群判据。
  //   她 2026-09-13 点名之后合到这儿：调用方只负责给 book 和 monthKey。
  function genOpts(book, charId, monthKey, turn, lastVer) {
    const mine = sortEntries((book || {})[charId] || []);
    const before = mine.filter(x => String(x.monthKey) < String(monthKey));
    return {
      turn: Number(turn || 0),
      // 上一个月那张【按月份序】取：补齐历史月份是乱序写的，按生成时间取会接错人
      prev: before.length ? before[before.length - 1] : null,
      last: lastVer || null,
      past: mine.filter(x => x.monthKey !== monthKey),
      others: Object.keys(book || {}).filter(k => k !== charId).flatMap(k => (book || {})[k] || [])
        .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 8)
        .map(x => ({ title: x.title, tags: x.tags, quote: x.quote }))
    };
  }
  // 云端归档：本人单聊 + 他在的【互通】群。判据跟 monthMaterial 里那条是同一条——
  // 自动那份原来写的是「memoryInterop === false 才跳过」，和这条不是一回事。
  async function archiveFor(charId, groups, fetchOne) {
    const box = {};
    const gset = (function () { try { return loadJSON("x_groupSettings", {}) || {}; } catch (e) { return {}; } })();
    try { box["c:" + charId] = (await fetchOne(charId)) || []; } catch (e) { box["c:" + charId] = []; }
    for (const g of (groups || [])) {
      if (!g || !(g.memberIds || []).includes(charId)) continue;
      if (!(gset[g.id] && gset[g.id].memoryInterop)) continue;
      try { box["g:" + g.id] = (await fetchOne("g_" + g.id)) || []; } catch (e) { box["g:" + g.id] = []; }
    }
    return box;
  }
  // 一张卡长什么样，也只有这一处
  const entryOf = (d, monthKey, img, turn) => ({ id: uid(), monthKey, title: d.title, tags: d.tags, quote: d.quote,
    moment: d.moment || "", shift: d.shift || "", him: d.him || "", firstShift: !!d.firstShift,
    silhouette: d.silhouette, img: img || null, turn: Number(turn || 0), ts: Date.now() });

  window.Impression = { load, save, genOpts, overusedTerms, archiveFor, entryOf, materialBreakdown, monthKeyOf, monthLabel, monthRange, prevMonths, latestWritable, isWritable, nextOpenAt, sortEntries, monthMaterial, genText, genArt, uid };
})();
