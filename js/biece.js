// 别册（她 2026-12-05：「想要一个单独番外功能」）
//
// 一个单独的 app：她给一个梗（可以很长，几千字的设定都行），挑一个角色来执笔，
// 写一篇番外。不连载，一篇写完。写出来默认不进角色记忆；她可以在写之前、或者读完以后打开「记进 TA 的记忆」。
//
// 跟别处的分别：文章 app 是「刷」（一群陌生作者写一堆）；卡池番外挂在卡上要券；小剧场是一拍一拍演。
// 这里是【她点的、角色自己写的、她收着的】。
//
// 第二版（她 2026-12-05「再有设计感一点，可以选纸和字体；读的是全屏不要有框；越来越长往后很难翻；能设置文风和预设」）：
//   · 架子：一本本小册子封面，两列，按月分组（最近那个月摊开，往前的折着），顶上能搜。
//   · 读：整页就是那张纸，没有卡片框；右上「Aa」换纸、换字体、调字号，记在 x_bieceCfg。
//   · 文风：文风预设台（StylePresets）里搭好的直接勾；也能在这里自己写几段文风存着。
//   · 预设：写一篇那页整套选项（谁写、谁出场、梗、背景、视角、字数、文风……）存成一套，下次一点就填好。
//
// 存档：x_biece（一篇篇）、x_bieceCfg（纸、字体、字号、自己的文风、预设）、x_bieceDraft（没写完的那页，失焦/离开时存）。
// 模型调用在 app.js（props.gen），这里只管料、页面和存档。
(function () {
  const h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  const KEY = "x_biece", DRAFT = "x_bieceDraft", CFG = "x_bieceCfg";
  const PROMPT_MAX = 20000;   // 梗本身要能放几千字的设定（她 2026-12-05）
  const LEN_MIN = 300, LEN_MAX = 20000;
  const clampLen = n => Math.max(LEN_MIN, Math.min(LEN_MAX, Math.round(Number(n) || 4000)));
  const LENS = [{ k: 2000, zh: "两千" }, { k: 4000, zh: "四千" }, { k: 8000, zh: "八千" }];
  // 纸：底色、字色、淡字色、纹理（读的那一页整页铺满；架子上的封面标签也用它）
  // 仿真纸（她 2026-12-06 贴了一排「仿真书页背景」：旧书页、灰纸、泛黄、活页本）：纸纹是一张现画的 SVG 噪点，不带图片文件；
  //   存图走 modern-screenshot，背景图一起画进去
  const grain = (rgb, a, f, oct) => "url(\"data:image/svg+xml;utf8," + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='" + f + "' numOctaves='" + (oct || 2) + "' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 " + rgb[0] + " 0 0 0 0 " + rgb[1] + " 0 0 0 0 " + rgb[2] + " 0 0 0 " + a + " 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>") + "\")";
  const EDGE = "radial-gradient(ellipse at 50% 40%, transparent 55%, rgba(110,85,50,.16) 100%)";
  const PAPERS = [
    { k: "cream", zh: "米白", bg: "#fbf7ef", ink: "#3f352d", fog: "#a3958a", tex: "" },
    { k: "lined", zh: "横格", bg: "#fdfbf6", ink: "#39332c", fog: "#a39a8c", tex: "repeating-linear-gradient(180deg, transparent 0 calc(2em - 1px), rgba(150,170,190,.28) calc(2em - 1px) 2em)" },
    { k: "grid", zh: "稿纸", bg: "#fffdf6", ink: "#3b3229", fog: "#b19a86", tex: "linear-gradient(90deg, rgba(200,120,100,.13) 1px, transparent 1px) 0 0 / 1.4em 1.4em, linear-gradient(180deg, rgba(200,120,100,.13) 1px, transparent 1px) 0 0 / 1.4em 1.4em" },
    { k: "kraft", zh: "牛皮", bg: "#e7d8bd", ink: "#45351f", fog: "#8f7a5c", tex: "radial-gradient(rgba(120,90,50,.10) 1px, transparent 1.4px) 0 0 / 7px 7px" },
    { k: "rose", zh: "樱色信笺", bg: "#fbefee", ink: "#57393e", fog: "#b48f95", tex: "" },
    { k: "sage", zh: "竹青", bg: "#edf1e8", ink: "#33402e", fog: "#8a9a84", tex: "" },
    { k: "oldbook", zh: "旧书页", real: true, bg: "#efe8d9", ink: "#2e2924", fog: "#9a8e7e", tex: grain([.42, .36, .28], .16, .85) + ", " + grain([.5, .42, .3], .07, .04, 3) },
    { k: "graybook", zh: "灰书页", real: true, bg: "#e3e0d9", ink: "#272624", fog: "#8f8b84", tex: grain([.3, .3, .3], .15, .9) + ", " + grain([.35, .34, .32], .06, .05, 3) },
    { k: "yellowed", zh: "泛黄", real: true, bg: "#e8d8b8", ink: "#3a2d1c", fog: "#94805f", tex: EDGE + ", " + grain([.45, .33, .18], .18, .8) + ", " + grain([.55, .4, .2], .1, .03, 3) },
    { k: "binder", zh: "活页本", real: true, pad: 44, bg: "#efe2c6", ink: "#3b2f22", fog: "#977f61",
      tex: "radial-gradient(circle at 15px 50%, #6d5a44 0 4.5px, rgba(0,0,0,.18) 5.5px, transparent 6.5px) 0 0 / 100% 3.2em repeat-y, linear-gradient(90deg, transparent 33px, rgba(190,90,80,.35) 33px 34px, transparent 34px), repeating-linear-gradient(180deg, transparent 0 calc(2em - 1px), rgba(120,100,70,.2) calc(2em - 1px) 2em), " + grain([.45, .35, .22], .12, .8) },
    { k: "night", zh: "夜读", bg: "#1f1e1b", ink: "#ddd5c6", fog: "#8a8274", tex: "" }
  ];
  const paperOf = k => PAPERS.find(p => p.k === k) || PAPERS[0];
  const SIZES = [14, 15, 16, 17, 18, 20];
  // 排版（她 2026-12-06）：居中的「小册子」，或者像一页印出来的书——顶上一行书眉、标题靠左、by 谁、一道短线、两端对齐、末尾署名
  const LAYOUTS = [{ k: "plain", zh: "小册子" }, { k: "book", zh: "书页" }];
  const S = v => String(v == null ? "" : v).trim();
  // 换行被写成了字面的「\n」（她 2026-12-06 贴的顾朝那篇：段与段之间是一串「\n\n」）：模型把 JSON 转义多转了一层。
  //   存之前还原成真换行；已经存下的老篇读的时候也还原
  const unesc = v => String(v || "").replace(/\\r\\n|\\n/g, "\n").replace(/\\t/g, " ");
  // 正文里带整页网页的：脚本里的 \n 是代码，换成真换行整页脚本就坏了（她 2027-01-02 别册截图）。本来就有真换行的那种原样留着
  const bodyOf = v => { const t = String(v || ""); return /<script|<!doctype|<html/i.test(t) && t.indexOf("\n") >= 0 ? t : unesc(t); };
  // 给人数字数、给下一段当前情用的字：网页只留看得见的字
  const plainOf = v => { const t = bodyOf(v); return /<[a-z!][^>]*>/i.test(t) ? t.replace(/<(script|style|head)\b[\s\S]*?(<\/\1\s*>|$)/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim() : t; };
  // 梗里要的是网页，模型就直接交了一整页 HTML、没装进 JSON（她 2027-01-02：「没写成：解析失败：```html <!DOCTYPE html>…」）：
  //   写全了的当场收成一篇；写到一半断的交回 { half }，由 gen 那头从断的地方接着写，不从头再来
  function pageOf(raw) {
    const t = String(raw || ""), at = t.search(/<!doctype\s+html|<html\b/i);
    if (at < 0 || /^\s*(?:```(?:json)?\s*)?\{/.test(t.slice(0, at))) return null;
    const end = t.search(/<\/html\s*>/i), html = end < 0 ? t.slice(at) : t.slice(at, end) + "</html>";
    if (end < 0) return { half: html };
    const tm = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    const dm = /<meta[^>]+name=["']description["'][^>]*content="([^"]*)"/i.exec(html);
    const before = t.slice(0, at).replace(/```[ \t]*html?\s*$/i, "").trim();
    return { title: tm ? S(tm[1].replace(/<[^>]*>/g, "")).slice(0, 40) : "", body: (before ? before + "\n\n" : "") + html, gist: dm ? S(dm[1]).slice(0, 80) : "" };
  }
  // 断了的那页接着写：more(写好的这一截) 交回后面的。两次还没完（或不许再试）就把前面写好的收个尾：半截脚本去掉，看得见的字够多才算一篇
  async function finishPage(half, more, max) {
    let all = String(half || "").replace(/\n?```\s*$/, "");
    for (let k = 0; k < max && !/<\/html\s*>/i.test(all); k++) {
      let b = ""; try { b = String(await more(all) || ""); } catch (e) { b = String((e && e.partial) || ""); if (!b) break; }
      b = b.replace(/^\s*```(?:html)?[ \t]*\n/i, "").replace(/\n?```\s*$/, ""); if (!b.trim()) break;
      if (/^\s*<!doctype\s+html/i.test(b)) { all = b.trim(); continue; }   // 没接着写、从头重写了一份：用新的
      let n = Math.min(600, all.length, b.length); while (n >= 12 && all.slice(-n) !== b.slice(0, n)) n--;
      all += n >= 12 ? b.slice(n) : b;
    }
    const got = pageOf(all); if (got && !got.half) return got;
    const lo = all.toLowerCase(); let t = all;
    for (const g of ["script", "style"]) { const o = lo.lastIndexOf("<" + g); if (o >= 0 && lo.indexOf("</" + g, o) < 0) t = t.slice(0, Math.min(t.length, o)); }
    t = t.replace(/<[^>]*$/, "") + "\n</body></html>";
    if (plainOf(t).replace(/\s/g, "").length < 300) throw new Error("这篇是一整页网页，写到一半断了（写出了 " + all.length + " 个字）。点「重写」再来一次，或者换个写得长的模型、篇幅挑短一点");
    return Object.assign(pageOf(t), { cut: true });
  }
  // 人称：TA 和你各是第几人称（1 我／2 你／3 他她）。旧稿只有 pov，照它折算
  const personsOf = st => {
    let ta = Number(st && st.taP), me = Number(st && st.meP);
    if (!(ta >= 1 && ta <= 3) || !(me >= 1 && me <= 3)) { const pv = st && st.pov; ta = pv === "me" ? 2 : pv === "third" ? 3 : 1; me = pv === "me" ? 1 : pv === "third" ? 3 : 2; }
    if (ta === 1 && me === 1) me = 2;
    return { ta, me };
  };
  const uid = p => (p || "bc_") + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
  const tx = v => (typeof transShow === "function" ? transShow(v) : v);
  const fs = n => "calc(" + n + "px * var(--app-fs, 1))";
  const lj = (k, fb) => (typeof loadJSON === "function" ? loadJSON(k, fb) : fb);
  const load = () => { const v = lj(KEY, []); return Array.isArray(v) ? v : []; };
  const ping = () => { try { window.dispatchEvent(new CustomEvent("biece-changed")); } catch (e) {} };
  const save = list => { try { saveJSON(KEY, list); } catch (e) {} ping(); };
  const patchOne = (id, fn) => save(load().map(x => x.id === id ? Object.assign({}, x, fn(x) || {}) : x));
  // 续写／接力（群友许愿 2026-12-08，她：「照你说的」）：一串接着写的叫一个系列——第一段的 id 就是 seriesId，seq 从 1 数。
  //   没接过的单篇没有这两格，照旧是单独一本
  const seriesKey = x => (x && (x.seriesId || x.id)) || "";
  const seriesOf = (st, list) => { const k = seriesKey(st); return (list || load()).filter(x => seriesKey(x) === k).sort((a, b) => (a.seq || 1) - (b.seq || 1)); };
  const CN_NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
  const segName = n => "之" + (CN_NUM[n] || n);
  const cfgOf = () => Object.assign({ paper: "cream", layout: "plain", font: "", size: 16, styles: [], presets: [] }, lj(CFG, null) || {});
  const setCfg = p => { try { saveJSON(CFG, Object.assign(cfgOf(), p)); } catch (e) {} ping(); };
  const dayOf = ts => { const d = new Date(ts || 0); return (d.getMonth() + 1) + "." + d.getDate(); };
  const monthOf = ts => { const d = new Date(ts || 0); return d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月"; };

  // ── 字体：名单只问 FontChoice 要（one-public-mechanism）；要下载的那几支挑到了才去拉 ──
  const faces = () => ((window.FontChoice && window.FontChoice.FACES) || []).filter(f => f.key);
  const fontStack = k => { const f = faces().find(x => x.key === k); return f ? f.stack : ""; };
  const pulled = {};
  function ensureFont(k) {
    const f = faces().find(x => x.key === k);
    if (!f || !f.google || pulled[k] || typeof document === "undefined") return;
    pulled[k] = 1;
    try { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=" + f.google + "&display=swap"; document.head.appendChild(l); } catch (e) {}
  }

  // ── 文风：文风预设台里搭好的 + 这里自己写的 ──
  // 内置几种文风（她 2026-12-05「还有文风风格」）：一进来就有得挑，不用先去文风台搭。只说怎么写，不给范文
  const BUILTIN_STYLES = [
    { id: "b:plain", name: "白描", text: "白描：少形容、少比喻，靠动作、物件和对白推进；句子干净，情绪藏在细节里不点破。" },
    { id: "b:tender", name: "细腻", text: "细腻：慢下来写感官和心里那一点一点的变化；段落可以长，留足停顿和回味。" },
    { id: "b:cold", name: "冷峻克制", text: "冷峻克制：短句多，语气冷静，越是情绪重的地方写得越平；不煽情，不替人物把话说满。" },
    { id: "b:light", name: "轻快好笑", text: "轻快好笑：节奏快，对白占多数，有拌嘴和反差带来的笑点；收尾可以暖，但别突然变沉重。" },
    { id: "b:sweet", name: "甜", text: "甜：日常的亲密和小心思为主，冲突小、来得快去得快；甜在具体的小事里，不靠堆砌情话。" },
    { id: "b:angst", name: "虐", text: "虐：有真实的阻碍和遗憾，让人物为选择付代价；痛在克制和错过里，不靠哭喊和大段独白。" },
    { id: "b:classic", name: "古典雅致", text: "古典雅致：用词偏书面，带古意但不堆辞藻；对白合乎人物所在的时代和身份。" },
    { id: "b:film", name: "电影感", text: "电影感：按镜头写，有景别和转场；多写光线、声音、空间里的位置，少写心理活动。" }
  ];
  function styleChoices() {
    const SP = window.StylePresets;
    const lab = SP && SP.list ? (SP.list() || []).map(p => { const text = SP.textFor(p, "fanfic", {}); return text ? { id: "preset:" + p.id, name: p.name || "预设", text, lab: true } : null; }).filter(Boolean) : [];
    return (cfgOf().styles || []).map(s => ({ id: s.id, name: s.name, text: s.text })).concat(lab).concat(BUILTIN_STYLES.map(b => Object.assign({ builtin: true }, b)));
  }
  function styleText(ids) {
    const all = styleChoices(), txt = (ids || []).map(id => (all.find(s => s.id === id) || {}).text).filter(Boolean).join("\n\n");
    if (!txt) return "";
    return window.StylePresets && window.StylePresets.wrap ? window.StylePresets.wrap(txt) : "【文风】\n" + txt;
  }

  // ── 给执笔的那位的任务说明（人设、心情、反八股由 runProbe 那边整份带上；这里只说这一次写什么）──
  // 续写那一段要知道的前情：更早的几段只带一句话梗概，紧挨着的上一段带正文（太长只带后半）。
  //   接力（换了执笔人）：人物、事实、称呼照前面的，叙述腔调换成自己的；故事里不提换了人
  function contBlock(st, ctx) {
    if (!st || (st.seq || 1) <= 1 || !st.seriesId) return "";
    const prior = load().filter(x => x.seriesId === st.seriesId || x.id === st.seriesId).filter(x => (x.seq || 1) < st.seq && x.body).sort((a, b) => (a.seq || 1) - (b.seq || 1));
    if (!prior.length) return "";
    const last = prior[prior.length - 1], nameOf = id => { const x = prior.find(y => y.writerId === id && y.writerName); return (x && x.writerName) || (ctx.namesById && ctx.namesById[id]) || "别人"; };
    const lastBody = plainOf(last.body), cut = lastBody.length > 8000 ? "（前面略）……" + lastBody.slice(-8000) : lastBody;
    const relay = last.writerId && last.writerId !== st.writerId;
    return "【这是一个接着写的故事，你写的是第 " + st.seq + " 段】下面是前面写过的。照着接：人物、已经发生的事、称呼、定下的设定都不改，不把前情重讲一遍，也不推翻前面写过的。\n" +
      prior.slice(0, -1).map(x => "· 第 " + (x.seq || 1) + " 段《" + S(x.title) + "》（" + nameOf(x.writerId) + "写）：" + S(x.gist)).join("\n") + (prior.length > 1 ? "\n" : "") +
      "· 紧挨着的上一段《" + S(last.title) + "》（" + nameOf(last.writerId) + "写）全文：\n" + cut +
      (relay ? "\n\n【你是接着" + nameOf(last.writerId) + "往下写的】故事和人物照前面的，叙述腔调换成你自己的——这一段读起来就该是另一个人的手笔；故事里不提执笔换了人。" : "");
  }
  // 番外不带近况（群友 2026-12-25「每次都会提及一样的购物车、随身物、论坛取关、朋友圈、许愿……想面面俱到提及他读到的所有东西」；
  //   她同一天：「其实别册根本用不到这些东西吧毕竟是番外」）：原来执笔的人拿到的是聊天那一整包。
  //   人设、关系、世界书一直带；NEVER 这几格一律清空；记忆（MEM）她自己开关，默认带。想写到最近的事，在梗里提。
  //   ctxFor 以后加了新的近况，要归进 NEVER
  const MEM = ["memory", "extMem", "memLib", "diaryRecall"];
  const NEVER = [
    "groupEcho", "groupOfflineEcho", "roomEcho", "pastOffline", "schedNow", "offlineNow", "blockLine", "moodLabel", "moodNote", "aMood", "sleepTone", "dreamEcho", "shikeNote", "zyNote", "watchedNote", "geo", "periodNote", "healthNote", "dateNote", "memoNote", "makerNote", "financeNote", "moneyWithHer", "ownWalletNote", "nowPlaying", "listenLog",
    "dreamKeep", "capsuleWait", "onMe", "usedLog", "giftLog", "wishLog", "carryLog", "spaceDoor",
    "storyLine", "momentLog", "forumPmLog", "forumEcho", "forumFollowNote", "shuaTaste"
  ];
  const memOn = st => !(st && st.useMem === false);
  function pickCtx(ctx, st) {
    const out = Object.assign({}, ctx);
    NEVER.concat(memOn(st) ? [] : MEM).forEach(k => { out[k] = k === "memLib" ? [] : k === "geo" ? null : ""; });
    // 记忆上的日期照带（她 2027-01-02「别册记忆库带着日期的了吧」）：哪件事先、哪件事后、隔了多久，写旧事才不乱。TA 自己关了时间感知的还是不带
    out.memDates = out.timeAware !== false;
    out.timeAware = false;   // 此刻几点几号也不带：不然每篇都落在写的这一天
    // 愿望板接在「你俩的档案」后面同一格里：称呼、梗、约定留着，只摘掉愿望那一段
    if (out.coupleArchive) out.coupleArchive = String(out.coupleArchive).split(/\n*【你俩的愿望板/)[0];
    return out;
  }
  // 这个人最近写过的几篇（不算同一个故事接着写的）：给 TA 看一眼，这篇别又写回去
  const recentOf = st => load().filter(x => x && x.id !== st.id && x.status === "done" && x.gist && x.writerId === st.writerId && !(st.seriesId && x.seriesId === st.seriesId) && x.id !== st.prevId)
    .sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 5);
  // 互动网页（她 2027-01-02「我们能支持 js css 的格式番外吗」→「做吧」）：同一篇番外，交出来的是一页能点的网页
  const isPage = st => !!(st && st.fmt === "page");
  const PAGE_RULE = "【这一篇做成一页能点的网页】故事照上面写，文字还是主角；翻页、点开、选哪条路、拖一拖这些动作，都跟故事里正在发生的事对得上，读的人的手参与进去。样子从这个故事里长出来：这个年代、这个地方、这个人会留下的是什么东西，页面就像什么东西。\n"
    + "· HTML、CSS、JS 都写在这一份里，图形用 CSS、SVG、canvas 现画，字体用系统自带的，整页不连网也完整。\n"
    + "· 在手机竖屏上看，宽度从 320 到 430 都合适，正文字号 16px 以上，能点的地方至少 44px 高、看得出能点；长的内容在页面里往下滑。\n"
    + "· 读到哪一页、选过什么用 localStorage 记着，再打开接着看；也留一个从头再看的地方。\n"
    + "· 每条路都走得到头，走完能回去换一条；故事的字先写在页面里，脚本只管显示和动。代码写得紧凑，篇幅留给故事。";
  function instruction(st, ctx) {
    const me = ctx.userName || "她", w = ctx.writerName || "你";
    const cast = (ctx.cast || []).map(c => "〔" + c.name + "的人设〕\n" + (c.brief || "（没写）") + (c.mem ? "\n〔" + c.name + "记得的事（番外不必照搬，拿来把人写准）〕\n" + c.mem : "")).join("\n\n");
    const pr = personsOf(st);
    const who = (p, name, isHer) => p === 1 ? "「我」" : p === 2 ? "「你」" : "「" + (isHer ? "她" : "他／她") + "」或名字" + name;
    // 她不在故事里时（她 2026-12-05「我选的我是第三人称、不在故事里，还是写『你』」）：她那一行人称不作数，叙述里也没有她
    const herIn = st.withMe !== false, herP = herIn ? pr.me : 0;
    // 执笔的人不在故事里（接力时只执笔，2026-12-08）：TA 那一行人称不作数，叙述里也没有 TA
    const wIn = st.writerIn !== false, taP = !wIn ? 0 : !herIn && pr.ta === 2 ? 3 : pr.ta;
    const pov = (taP === 1 ? "用你自己（" + w + "）的第一人称" : herP === 1 ? "用" + me + "的第一人称" : "用旁观的叙述")
      + "：文里" + [wIn ? w + "写作" + who(taP, w, false) : "", herIn ? me + "写作" + who(herP, me, true) : ""].filter(Boolean).join("，") + "；人称从头到尾不换"
      // 「你」只在真选了第二人称的那一边出现。别的情况整篇叙述里没有「你」（人物台词里互相说「你」不算）
      + (taP !== 2 && herP !== 2 ? "。叙述里不用第二人称：不拿「你」去指" + me + "、指读者或任何人，只有人物台词里当面说话才有「你」" : "")
      + (herIn ? "" : "。" + me + "不在这个故事里，一次都不出场、不被提起；她只是读这篇的人")
      + (wIn ? "" : "。你（" + w + "）这一段只执笔，不在故事里：一次都不出场、不被提起，故事里的人是下面「出场的人」那几位");
    return [
      "【这是一篇番外】你亲手给" + me + "写一篇番外：不是真发生过的事，是另一种可能里的故事" + (st.writerIn === false ? (st.withMe !== false ? "，里面有她，没有你" : "，里面没有她，也没有你：你是写的人，她是读的人") : st.withMe !== false ? "，里面有你们俩" : "，这一篇里没有她，她是读者") + "。由你执笔，文字是你的手笔、你的偏好。",
      // 站位（她 2026-12-05「番外对话说出来的话有点奇怪」）：runProbe 的 voice 开场白是「你正拿着手机打字、该回两个字就两个字」，
      //   那是聊天的站位；写小说时台词会被带成发消息的腔调。这里把站位说清楚（梗和口头禅她要带：「聊天里的梗口头禅那些可以带」）
      "【这一次是写小说，不是发消息】上面「拿着手机打字」那层是你平时聊天的样子，这一次不适用：你是坐下来写一篇故事的人。故事里的台词，是那个场景里的人当面说出口的话——" +
        "按小说对白写：放在当时的处境、身份和时代里，有来有回，带着动作和停顿；别写成手机消息那种短促的腔调。你们平时聊天里的梗、口头禅、称呼可以带进来，那是你们俩的东西——放进这个故事的处境里用。人还是那个人，说话的底子照人设。",
      // 叙述的腔调是执笔人自己的（她 2026-12-06 看了八个人写的番外：沈屿白、陆衍、裴照川、顾暮、齐周、顾朝、周树生、V、贺星阑，
      //   只有台词各像各的，叙述全是同一个「小说腔」——同样的长句、每一步配气味声音、同样的比喻密度和收尾）
      "【叙述的腔调是你自己的】这篇不光台词是你的，叙述也是你在讲：照你这个人来——你平时说话句子多长、用什么样的词、注意力落在哪儿、哪些东西你根本懒得写、你会在哪儿多停一下。" +
        "话少的人写出来也省，话多的人写得絮叨；冷淡的人不会去描三段屋子，爱闹的人叙述里也带着玩笑；讲究的人会在意那些别人不在意的细处。别换成一个谁都能用的小说腔——读的人看一段就该认得出是你写的。" +
        "下面要是挑了文风，是在你自己的声音上照那个文风调，不是换掉你。",
      // 她 2026-12-05 贴来一整篇：她在聊天里说过的原话被搬进别人嘴里；她的口味喜好被一条条念成台词；
      //   每件衣服、每样东西挂三四个定语；旁白跳出来解释「这是他上个月最大的黑历史」。这几样都是「料怎么用」的问题，不是缺料
      "【手上的料怎么用】你记得的事、你们聊过的话，是让你把人写准的底子，不是拿来抄的：" +
        "她说过的原话（尤其她怎么评价你、评价别人的那些话）别原样搬进任何人的台词或旁白，换成这个故事里的人此刻会说的话；" +
        // 她 2026-12-06 换了模型以后那篇：叫「宝宝」、哼哼哼、好耶、泰餐冬阴功、明天坐公交上班，几百字里全上了——像在对着人设打勾。
        //   人设里写的是她平时的样子，不是这一篇的清单；一篇里用上一两样就够
        "她的口味、习惯、口头禅、你们的旧梗，人设里写了很多，那是她平时的样子，不是这一篇要逐条兑现的清单：一篇里挑一两样跟这个故事真有关系的，放进动作里让读的人自己看出来；其余的这篇就不出现，别借谁的嘴一条条报出来，也别让她把自己的口头禅轮着说一遍；" +
        "上面给你看的记忆也是一样：只用这个故事真需要的，用不上的一个字都不提，不用每样都照顾到；篇幅留给这个故事自己的事。" +
        "旁白不替读者解释前情和用意，前情要用的话，让它从场面里露出来。" +
        "东西写一个最准的特征就够，别给每件衣服、每样物件挂一串颜色款式材质。",
      // 整篇才看得出来的那几样（她 2026-12-06 贴了两篇，又说「只是基于这一个来改不行吧」）：
      //   线下、人设那几份底座管的是「这一拍」，一篇几千字的东西还有几样只在通读时才露出来——同一个标签反复用、一件事几个原因、
      //   每场一个开法。这里只写这几条的道理，不点名任何职业、任何一句套话（点了名＝提醒他这么写，见 engine.js 那份点名清单的教训）
      "【整篇读下来】下面几样，一拍一拍看不出来，通读才露馅：" +
        "人物身上任何一个标签（职业、爱好、口头禅、一种说话的路数、一个梗）全篇反复拿出来用，就成了复读——同一种比方、同一类行话，旁白和台词加起来一两次就够，斗嘴调侃也从眼前的事里来；" +
        "一件事只给一个真正的原因：人物可以先猜错，但猜错的要被明确推翻，别让几种解释并排摆着；" +
        "每一场的开法别一样：进一个新地方给一两笔让人知道在哪儿就够，别每场都先描一遍环境、报一遍时间天气再开始；" +
        "地名、店名、品牌、气温只在故事里用得上时出现，别一路点名当背景；" +
        "情绪的反应写这个人这一刻才会有的那个，凡是换一个人、换一个故事也能原样搬过去的说法，就是套话；" +
        // 她 2026-12-06 看完五篇：重话落地后那一拍「屋里静下来＋空调声/风声」五篇都有；照顾她的动作永远落在手上、她永远冻着
        "一句重话、一个转折落地以后，写人当场怎么反应，别接一拍「屋里静下来」再报一遍屋里的声响；" +
        "亲近、照顾对方的动作别总是同一种，照这一场的事来；" +
        "结尾停在一个具体的动作或一句话上，不收成一句总结。",
      contBlock(st, ctx),
      (() => { const r = recentOf(st); return r.length ? "【你最近写过的几篇】\n" + r.map(x => "· 《" + S(x.title) + "》：" + S(x.gist)).join("\n") + "\n这一篇是新的故事：去的地方、起头的由头、拿来推动故事的东西都换新的（她给的梗里点名要的照梗来）。" : ""; })(),
      "【她给的梗和设定（照这个写，设定里写明的规则一律守住）】\n" + S(st.prompt || ((st.seq || 1) > 1 ? "她这一段没给新的梗：顺着前面的故事，自然往下写下一段。" : "没有指定，你自己挑一个你想写给她看的。")),
      st.setting ? "【世界／背景】" + S(st.setting) : "",
      "【出场的人】" + [st.withMe ? me + "（就是她本人）" : "", wIn ? w : ""].filter(Boolean).join("、") + (cast ? (st.withMe || wIn ? "，还有" : "") + "下面这几位（人设整份照着写，别写走样）：\n\n" + cast : ""),
      // 她的样子这一块撤掉了（她 2026-12-06「会不会就是因为强调外貌所以更加这样了」）：专门开一格写她长什么样、穿什么、
      //   别借衣着写她，等于每篇都把「她的外貌和衣服」摆到最显眼的地方——加了以后宽大衣服反而一篇不落。外貌只在人设、记忆里自然带着
      ctx.relLines ? "【他们之间是什么关系（关系网里写好的，照这个写）】\n" + ctx.relLines : "",
      "【写法】" + pov + "叙述；" + ((st.seq || 1) > 1 ? "这一段接着前面写：要有自己的起伏和落点，故事可以留着往下走的口子，但别停在半句上" : "一篇写完、有头有尾，不要写成连载开头") + "；约 " + clampLen(st.len) + " 字，宁可写足也别草草收尾。" + (isPage(st) ? "字数算的是读的人看得到的字，代码不算。" : "分段写，段与段之间空一行。"),
      // 节奏：线下那份「本场口味」原样拿来（没挑就是三样都「自然」，那一份本身也压着「环境→动作→心理→台词→收尾」的固定顺序）；
      //   那份是按「这一拍」写的，这里说明一句：放在整篇上就是每一场
      typeof offlineTasteBlock === "function" ? "【节奏和写法】（下面说的「这一拍」，在这篇里指每一场）" + offlineTasteBlock(st.taste || {}) : "",
      styleText(st.styleIds),
      // 创作小稿（她 2026-12-05「搞那种创作小稿让他先想好要注意什么」）：动笔前先想清楚，再写正文。
      //   没用线下那套「首稿→自修」：那要把整篇写两遍，几千字的番外两遍写下来会撞输出上限；小稿只有几行
      isPage(st) ? PAGE_RULE : "",
      isPage(st) ? "" : "【先打小稿，再动笔】正文之前先写 plan：这篇的创作小稿，几行就够——" +
        "① 这篇最要紧的那一刻是什么；② 这一回里人物真正做的选择是什么（不是性格标签，是这次具体做了什么）；" +
        "③ 照你自己的写法，这篇最容易滑进哪几处现成写法（身体反应、比喻、装扮、旁白替人物下结论……挑这篇真会碰上的），各自打算怎么写；" +
        "④ 是什么让局面变了——得是人物自己做了什么、或者本来就该发生的事，不靠刚好撞上的巧合（刚好有召回、刚好有人路过、刚好收到消息）；" +
        // 她 2026-12-06 截了齐周那篇的小稿：⑤ 里把两个人穿什么、发型、妆、耳环全列成了「硬事实」，正文就照单从头描到脚；
        //   ⑥ 每场都写成「从冷风、氯水味、脚步声进」——换成感官开头，还是同一种开法。所以：穿着样貌不算硬事实；样子单列一项、限两处；开场从人进
        "⑤ 这篇要用到的硬事实先定死：几个人各多大、在哪儿、什么时候、钱是多少用什么币、谁手里拿着什么、有没有这个年代不该有的东西。正文照这几条写，前后不许打架。穿着、发型、长相不算硬事实，不在这里列；" +
        "⑥ 每一场从哪儿进、最后一句落在哪儿，几场排在一起看一眼：进场从人正在做的事、正在说的话进，不从环境、天气、时间，也不从气味、声音、温度这些感官进；要是几场收尾都一个样，换掉几场。" +
        "然后照小稿写正文，写的时候对着它。",
      // 最后一眼（她 2026-12-06 看完 v90.953 那篇：换料的几条起效了，夹在中间的字词习惯照样被冲掉）：离输出最近的几句模型最听，
      //   这几条在叙事反八股里都有，这里只用一句话再说一遍；不点名任何画面
      "【交稿前最后看一眼】① 全篇一个加程度的「极」都不许有（极其、极度、极为、极了、至极、极＋形容词），要加程度用「很」「特别」；② 一句话、一件事落地后，不接「屋里静了／只剩某某声」那一拍，直接写人怎么反应；③ 段落开头别一连串都是「我」「你」；④ 最后一句停在人的动作或话上，不拿窗外、天气、屋里的声音收。",
      isPage(st) ? "【交出来的东西】只交这一整份 HTML：从 <!DOCTYPE html> 开始，到 </html> 结束。<title> 写这篇的题目（自己起）；<head> 里放一句 <meta name=\"description\" content=\"一句话说这篇写了什么，不超过 60 字\">。"
        : "【交出来的东西】plan：上面那份创作小稿（⑥ 写了就照着写，正文里冒出来的感官开场都算没照小稿）；title：这篇的题目（自己起）；body：正文全文；gist：一句话说这篇写了什么（不超过 60 字，给以后的你自己看）。"
    ].filter(Boolean).join("\n\n");
  }
  const SCHEMA = "{\"plan\":\"动笔前的创作小稿，几行\",\"title\":\"题目\",\"body\":\"正文全文，段与段之间空一行\",\"gist\":\"一句话写了什么\"}";

  // 写一篇：先落一张「正在写」的稿子，写完回填。离开页面也照样写完存下（不挂在组件上）
  async function write(st, gen, onDone) {
    const id = st.id || uid();
    const base = Object.assign({}, st, { id, ts: st.ts || Date.now(), status: "writing", err: "" });
    const list = load(); save(list.some(x => x.id === id) ? list.map(x => x.id === id ? base : x) : [base].concat(list));
    try {
      const d = await gen(base, instruction);
      const body = bodyOf(S(d && d.body));
      if (!body) throw new Error("这次没写出东西来，再试一次");
      patchOne(id, () => ({ status: "done", cut: !!d.cut, title: S(d.title).slice(0, 40) || "无题", body, gist: S(d.gist).slice(0, 80), plan: unesc(S(d.plan)).slice(0, 1500), doneTs: Date.now() }));
      if (onDone) onDone(Object.assign({}, base, load().find(x => x.id === id) || {}));
      return true;
    } catch (e) {
      // 写到一半被线路拦下、前面已经写了一大截（她 2026-12-29「加吧」）：捡回来存成一篇「没写完」的，重复打转的尾巴剪掉
      const got = salvageCut(e);
      if (got) {
        patchOne(id, () => ({ status: "done", cut: true, title: got.title || "无题", body: got.body, gist: got.gist, doneTs: Date.now(), err: "写到一半被线路拦下了，这是前面写成的部分" }));
        if (onDone) onDone(Object.assign({}, base, load().find(x => x.id === id) || {}));
        return true;
      }
      patchOne(id, () => ({ status: "fail", err: String((e && e.message) || e).slice(0, 120) }));
      return false;
    }
  }
  // 被拦下的那一截：先当 JSON 能读多少读多少，读不出就当正文；同一段、同一句来回出现的地方往后全剪掉；剩下不到三百字的不算
  function salvageCut(e) {
    let raw = e && e.partial;
    if (!raw) { const lb = typeof window !== "undefined" && window.__lastBlockedPartial; if (lb && Date.now() - lb.ts < 120000) raw = lb.t; }
    raw = S(raw); if (raw.length < 300) return null;
    let o = null; try { o = typeof window !== "undefined" && window.looseJSONWalk ? window.looseJSONWalk(raw) : null; } catch (x) {}
    let body = o && typeof o.body === "string" ? o.body : (/^\s*[{\[]/.test(raw) ? "" : raw);
    if (!body) { const m = /"body"\s*:\s*"([\s\S]*)/.exec(raw); body = m ? m[1].replace(/\\n/g, "\n").replace(/\\"/g, "\"") : ""; }
    body = unesc(S(body));
    const paras = body.split(/\n\s*\n|\n/), keep = [], seenP = new Set(), seenS = new Map();
    outer: for (const p0 of paras) {
      const p = S(p0); if (!p) continue;
      const pk = p.replace(/\s+/g, ""); if (pk.length > 12 && seenP.has(pk)) break; seenP.add(pk);
      const sents = p.match(/[^。！？!?…]+[。！？!?…」』”]*/g) || [p]; let line = "";
      for (const st of sents) { const sk = st.replace(/\s+/g, ""); if (sk.length > 3) { const n = (seenS.get(sk) || 0) + 1; seenS.set(sk, n); if (n >= 3) { if (line) keep.push(line); break outer; } } line += st; }
      keep.push(line);
    }
    const out = keep.join("\n\n").trim();
    if (out.replace(/\s/g, "").length < 300) return null;
    const tm = /"title"\s*:\s*"([^"]{1,60})"/.exec(raw);
    return { body: out, title: (o && S(o.title).slice(0, 40)) || (tm ? tm[1].slice(0, 40) : ""), gist: (o && S(o.gist).slice(0, 80)) || "" };
  }

  // 画封面（她 2026-12-05「封面图可以」）：点了才画、一次生图；存进本机图库 img_biece_…，读的时候走 useIdbImgUrl。
  //   人可以露正脸（她 2026-12-11「为啥不做正脸照」→「改吧」）：参考照已经带上了，露脸就照参考照锁
  async function drawCover(id, lookOf) {
    if (typeof imgApiReady !== "function" || !imgApiReady()) throw new Error("先去 设置·图像API 配一下");
    const st = load().find(x => x.id === id); if (!st || !st.body) throw new Error("这篇还没写好");
    const prompt = "一本短篇小说的封面插画，竖版。小说题目「" + (st.title || "") + "」，写的是：" + (st.gist || "") + (st.setting ? "。世界／背景：" + st.setting : "")
      + "。画这篇故事里最有气氛的一个场景，色调和光线照故事的情绪来。人物正面、侧面、背影都行，照这一幕最好看的构图挑；露脸的人，脸要照参考照画，认得出是同一个人。画面里不要任何文字、标题、字母、水印。";
    // 锁人（群友 2026-12-06「番外封面不锁脸，明明是浅金色头发，一直给生成黑色的，相机自拍都没问题」）：原来一个字没给出场的人长什么样、也不带参考照，
    //   画出来的人是模型随手编的。现在跟相机一样：出场那几位的外貌原文＋参考照一起给，背影侧影的发色发型也照着画
    const look = typeof lookOf === "function" ? (lookOf(st) || {}) : {};
    const refs = (look.refs || []).filter(Boolean);
    const out = await generateSelfieImage(prompt + (look.text ? "\n" + look.text : ""), refs.length ? refs : null, { size: "1024x1536" });
    const blob = typeof imgOutBlob === "function" ? await imgOutBlob(out) : null;
    if (!blob) throw new Error("没拿到图");
    const key = "img_biece_" + id + "_" + Date.now().toString(36);
    await idbImgPut(key, blob);
    patchOne(id, () => ({ cover: key }));
    return key;
  }
  function CoverImg({ k, style }) {
    const url = typeof useIdbImgUrl === "function" ? useIdbImgUrl(k || null) : null;
    return url ? h("img", { src: url, alt: "", style: Object.assign({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }, style) }) : null;
  }

  // 封面的颜色：一组压低了的色，按篇轮着来
  const COVERS = [["#b77a74", "#f6e9e3"], ["#7d9579", "#eef2ea"], ["#b8955a", "#f7eedd"], ["#7a8bae", "#ebeff7"], ["#a284a7", "#f3ecf4"], ["#6f9895", "#e8f1f0"], ["#8b7769", "#f2ece6"]];

  // 书架翻到哪儿、哪几个月展开着（群友 2026-12-19「每次退出来可以停留在当前列表的位置」）：放在模块里，读完一篇回来、整个退出再进都还在；重开 App 才回顶上
  let shelfY = 0, shelfOpenM = {};
  function Biece(props) {
    const t = useTheme();
    const chars = (props.characters || []).filter(c => c && !c.npc);
    const [, tick] = useState(0);
    useEffect(() => { const on = () => tick(x => x + 1); window.addEventListener("biece-changed", on); return () => window.removeEventListener("biece-changed", on); }, []);
    const [view, setView] = useState("shelf");   // shelf | new | read
    const [openId, setOpenId] = useState("");
    const [contId, setContId] = useState("");   // 正在接着哪一段写（续写／接力）
    const [who, setWho] = useState("");
    const [q, setQ] = useState("");
    const [openM, setOpenM0] = useState(() => shelfOpenM);
    const setOpenM = f => setOpenM0(v => { const n = typeof f === "function" ? f(v) : f; shelfOpenM = n; return n; });
    const shelfRef = useRef(null);
    React.useLayoutEffect(() => { if (view === "shelf" && shelfRef.current) shelfRef.current.scrollTop = shelfY; }, [view]);
    const [sel, setSel] = useState(null);   // 多选删：null＝没在选
    const [selSure, setSelSure] = useState(false);
    const list = load();
    const charOf = id => chars.find(c => c.id === id);
    const back = () => { if (view === "new" && contId) { setView("read"); setOpenId(contId); setContId(""); return; } if (view !== "shelf") { setView("shelf"); setOpenId(""); } else props.onBack && props.onBack(); };
    if (view === "new") return h("div", { "data-wk": "biecepage", "data-part": "new", className: "h-full flex flex-col", style: { background: "transparent" } },
      h(Head, { zh: contId ? "接着写" : "写一篇", onBack: back }), h("div", { className: "flex-1 overflow-y-auto px-5 pb-12" }, h(Compose, { key: contId || "new", t, chars, props, cont: contId ? list.find(x => x.id === contId) || null : null, onDone: id => { setContId(""); setOpenId(id); setView("read"); } })));
    if (view === "read") { const st = list.find(x => x.id === openId); if (st) return h(Reader, { key: st.id, t, st, writer: charOf(st.writerId), props, onBack: back, onGone: () => setView("shelf"), onOpen: id => setOpenId(id), onCont: () => { const ser = seriesOf(st); setContId(ser[ser.length - 1].id); setView("new"); } }); }

    const qq = S(q).toLowerCase();
    // 一个系列叠成一本（她 2026-12-08「照你说的」）：架上摆系列的第一段（删过的话就是现存最早那段），筛人、搜字看的是整串
    const groups = {}; list.forEach(x => { const k = seriesKey(x); (groups[k] = groups[k] || []).push(x); });
    Object.keys(groups).forEach(k => groups[k].sort((a, b) => (a.seq || 1) - (b.seq || 1)));
    const segsOf = x => groups[seriesKey(x)] || [x];
    const heads = list.filter(x => segsOf(x)[0] === x);
    const shown = heads.filter(h0 => { const ss = segsOf(h0); return (!who || ss.some(x => x.writerId === who)) && (!qq || ss.some(x => [x.title, x.gist, x.prompt, x.setting].some(v => String(v || "").toLowerCase().indexOf(qq) >= 0))); });
    const writers = chars.filter(c => list.some(x => x.writerId === c.id));
    const months = []; shown.forEach(x => { const k = monthOf(x.ts); const g = months[months.length - 1]; if (g && g.k === k) g.list.push(x); else months.push({ k, list: [x] }); });
    const isOpen = (k, i) => qq || who ? true : (k in openM ? openM[k] : i === 0);
    const cover = (st, i) => { const c = charOf(st.writerId), [band, label] = COVERS[(st.ts || i) % COVERS.length];
      return h("button", { key: st.id, "data-wk": "biecesheet", "data-status": st.status || "done", "data-on": sel && sel.includes(st.id) ? "1" : "0", onClick: () => { if (sel) { setSelSure(false); setSel(v => v.includes(st.id) ? v.filter(x => x !== st.id) : v.concat(st.id)); return; } setOpenId(st.id); setView("read"); }, className: "active:opacity-80",
        style: { position: "relative", aspectRatio: "3 / 4", borderRadius: "3px 8px 8px 3px", background: band, overflow: "hidden", textAlign: "left", padding: "13% 9% 7% 16%", display: "flex", flexDirection: "column", gap: 8,
          boxShadow: "inset 7px 0 0 rgba(0,0,0,.10), inset 8px 0 0 rgba(255,255,255,.18), 0 10px 16px -10px rgba(40,30,20,.55)" } },
        st.cover ? h(CoverImg, { k: st.cover }) : null,
        sel ? h("div", { "aria-hidden": "true", style: { position: "absolute", top: 7, right: 7, zIndex: 2, width: 22, height: 22, borderRadius: 999, border: "1.5px solid #fff", background: sel.includes(st.id) ? "#b0503f" : "rgba(0,0,0,.18)", color: "#fff", fontSize: 13, lineHeight: "19px", textAlign: "center" } }, sel.includes(st.id) ? "✓" : "") : null,
        st.cover ? h("div", { "aria-hidden": "true", style: { position: "absolute", inset: 0, background: "linear-gradient(180deg, transparent 45%, rgba(0,0,0,.45))", boxShadow: "inset 7px 0 0 rgba(0,0,0,.12)" } }) : null,
        // 有封面图时签挪到下面、只写题目；没有图还是原来那张签
        st.cover ? h("div", { style: { flex: "1 1 auto" } }) : null,
        // 封面上贴的那张小签：题目、一句话
        h("div", { style: { position: "relative", flex: st.cover ? "0 0 auto" : "1 1 auto", minHeight: 0, overflow: "hidden", padding: "10px 9px 9px", background: label, borderRadius: 2, boxShadow: "0 1px 2px rgba(0,0,0,.12)" } },
          h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(14), color: "#3b3129", lineHeight: 1.4, wordBreak: "break-all", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } },
            st.status === "writing" ? "正在写…" : st.status === "fail" ? "没写成" : tx(st.title || "无题")),
          st.gist && !st.cover ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: "#7a6b5e", lineHeight: 1.55, marginTop: 5, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } }, tx(st.gist)) : null),
        h("div", { className: "flex items-center", style: { position: "relative", flexShrink: 0, gap: 6 } },
          c ? h(Avatar, { character: c, size: 20, radius: 999 }) : null,
          h("span", { style: { flex: 1, minWidth: 0, fontFamily: F_BODY, fontSize: fs(10.5), color: "rgba(255,255,255,.92)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, (() => { const ss = segsOf(st), ws = []; ss.forEach(x => { const n = (charOf(x.writerId) || {}).name || x.writerName; if (n && ws.indexOf(n) < 0) ws.push(n); });
            return (ws.join("、") || (c ? c.name : "")) + (ss.length > 1 ? " · " + ss.length + " 段" : "") + " · " + dayOf(ss[ss.length - 1].ts); })()),
          st.memId ? h("span", { title: "记在 TA 的记忆里", style: { width: 6, height: 6, borderRadius: 999, background: "#fff", opacity: .85 } }) : null)); };
    return h("div", { "data-wk": "biecepage", "data-part": "shelf", className: "h-full flex flex-col", style: { background: "transparent" } },
      h(Head, { zh: "别册", onBack: back }),
      h("div", { ref: shelfRef, onScroll: e => { shelfY = e.currentTarget.scrollTop; }, className: "flex-1 overflow-y-auto px-5 pb-12" },
        h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(13), color: t.sub, marginTop: 6, letterSpacing: ".08em" } }, "正文之外的另一种你们"),
        // 写一篇 + 搜
        h("div", { className: "flex items-center", style: { gap: 10, marginTop: 14 } },
          h("button", { "data-wk": "biecenew", onClick: () => setView("new"), className: "active:opacity-70", style: { flexShrink: 0, minHeight: 40, padding: "0 18px", borderRadius: 999, background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: fs(14) } }, "＋ 写一篇"),
          list.length > 3 ? h("input", { "data-wk": "biecesearch", value: q, onChange: e => setQ(e.target.value.slice(0, 40)), placeholder: "找题目、梗里的字", className: "flex-1 outline-none",
            style: { minWidth: 0, minHeight: 40, border: 0, borderBottom: "1px solid " + t.line, background: "transparent", color: t.ink, fontFamily: F_BODY, fontSize: fs(13.5) } }) : null,
          list.length ? h("button", { "data-wk": "biecesel", onClick: () => { setSelSure(false); setSel(v => v ? null : []); }, className: "active:opacity-60", style: { flexShrink: 0, minHeight: 40, padding: "0 4px", fontFamily: F_BODY, fontSize: fs(13), color: sel ? t.ink : t.sub } }, sel ? "完成" : "多选") : null),
        writers.length > 1 ? h("div", { className: "flex overflow-x-auto", style: { gap: 12, marginTop: 16, paddingBottom: 2 } },
          writers.map(c => h("button", { key: c.id, "data-wk": "biecewho", "data-on": who === c.id ? "1" : "0", onClick: () => setWho(w => w === c.id ? "" : c.id), className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 50, opacity: !who || who === c.id ? 1 : .4 } },
            h(Avatar, { character: c, size: 38, radius: 999 }),
            h("span", { style: { marginTop: 4, maxWidth: 50, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(10.5), color: who === c.id ? t.ink : t.sub } }, c.name)))) : null,
        !list.length ? h("div", { style: { padding: "70px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog, lineHeight: 2 } }, "还没有番外。", h("br"), "给一个梗，让 TA 写一篇。")
          : !shown.length ? h("div", { style: { padding: "50px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(12.5), color: t.fog } }, "没找到。") : null,
        // 按月分组：最近那个月摊开，往前的折着（她：「越来越长往后很难翻」）
        months.map((g, i) => h("div", { key: g.k, "data-wk": "biecemonth", style: { marginTop: 22 } },
          h("button", { onClick: () => setOpenM(o => Object.assign({}, o, { [g.k]: !isOpen(g.k, i) })), className: "w-full flex items-baseline active:opacity-60", style: { gap: 8, paddingBottom: 6, borderBottom: "1px solid " + t.line } },
            h("span", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, g.k),
            h("span", { className: "flex-1", style: { textAlign: "left", fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog } }, g.list.length + " 篇"),
            h("span", { style: { color: t.fog, fontSize: fs(11), transform: isOpen(g.k, i) ? "none" : "rotate(-90deg)", transition: "transform .2s" } }, "▾")),
          isOpen(g.k, i) ? h("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px 14px", marginTop: 14 } }, g.list.map(cover)) : null))),
      sel ? h("div", { "data-wk": "biecesel", "data-part": "bar", className: "flex items-center", style: { flexShrink: 0, gap: 12, padding: "10px 20px calc(10px + env(safe-area-inset-bottom))", borderTop: "1px solid " + t.line, background: t.bg } },
        h("button", { "data-wk": "biecesel", "data-part": "all", onClick: () => { setSelSure(false); setSel(v => v.length === shown.length ? [] : shown.map(x => x.id)); }, className: "active:opacity-60", style: { minHeight: 40, fontFamily: F_BODY, fontSize: fs(13), color: t.sub } }, sel.length === shown.length && shown.length ? "全不选" : "全选"),
        h("span", { className: "flex-1", style: { fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, "已选 " + sel.length + " 篇"),
        h("button", { "data-wk": "biecedelsel", disabled: !sel.length, onClick: () => { if (!selSure) { setSelSure(true); return; }
            const gone = x => sel.some(id => id === x.id || id === seriesKey(x) || segsOf(list.find(y => y.id === id) || {}).some(y => y.id === x.id));
            load().forEach(x => { if (gone(x) && x.memId && props.onForget) props.onForget(x); }); save(load().filter(x => !gone(x))); setSel(null); setSelSure(false); },
          className: "active:opacity-70", style: { minHeight: 40, padding: "0 16px", borderRadius: 999, background: sel.length ? "#b0503f" : t.line, color: "#fff", fontFamily: F_BODY, fontSize: fs(13) } }, selSure ? "真的删掉 " + sel.length + " 篇" : "删掉 " + sel.length + " 篇")) : null);
  }

  // ── 写一篇：预设、执笔的人、谁出场、梗、背景、视角、长短、文风、进不进记忆 ──
  // 线下「本场口味」那三样（engine.js offlineTasteBlock 的键）
  const TASTE_ROWS = [
    { k: "pace", zh: "节奏", opts: [{ k: "", zh: "自然" }, { k: "slow", zh: "慢一点" }, { k: "forward", zh: "往前推" }] },
    { k: "focus", zh: "看什么", opts: [{ k: "", zh: "自然" }, { k: "dialogue", zh: "对话" }, { k: "action", zh: "行动" }, { k: "atmosphere", zh: "氛围" }] },
    { k: "density", zh: "疏密", opts: [{ k: "", zh: "自然" }, { k: "airy", zh: "留白" }, { k: "rich", zh: "丰富" }] }
  ];
  const BLANK = { writerId: "", castIds: [], withMe: true, prompt: "", setting: "", taP: 1, meP: 2, len: 4000, remember: false, styleIds: [], loreMode: "auto", loreIds: [], useMem: true, fmt: "text" };
  // cont：接着哪一段写（续写／接力）。这时候不读也不存草稿：人、背景、人称、长短、文风先照上一段摆好，梗空着，执笔人可以换
  function Compose({ t, chars, props, onDone, cont }) {
    const d0 = cont ? {} : (lj(DRAFT, null) || {});
    const contSeq = cont ? Math.max.apply(null, seriesOf(cont).map(x => x.seq || 1)) + 1 : 1;
    // 这个故事里一直有谁（她 2026-12-08「别的角色写，他应该出场还是不出场还是可以选」）：每段出场的人＋真在故事里的执笔人。
    //   换人接力时这串人都留着（原来前一棒的执笔人会从故事里消失）；接手的人本来就在故事里才出场，不在就只执笔——开关可以改
    const storyPeople = cont ? (() => { const ids = []; seriesOf(cont).forEach(x => [x.writerIn !== false ? x.writerId : ""].concat(x.castIds || []).forEach(id => { if (id && ids.indexOf(id) < 0) ids.push(id); })); return ids; })() : [];
    const [f, setF] = useState(() => cont
      ? Object.assign({}, BLANK, { writerId: cont.writerId, writerIn: cont.writerIn !== false, castIds: storyPeople.filter(id => id !== cont.writerId), withMe: cont.withMe !== false, prompt: "", setting: cont.setting || "", taP: cont.taP || 1, meP: cont.meP || 2, len: cont.len || 4000, remember: false, styleIds: (cont.styleIds || []).slice(), taste: cont.taste, loreMode: cont.loreMode || "auto", loreIds: (cont.loreIds || []).slice(), useMem: memOn(cont), fmt: isPage(cont) ? "page" : "text" })
      : Object.assign({}, BLANK, { writerId: (chars[0] || {}).id || "" }, d0));
    const [busy, setBusy] = useState(false);
    const [presetName, setPresetName] = useState(null);   // null＝没在存；字符串＝正在起名
    const [newStyle, setNewStyle] = useState(null);       // { name, text } 正在写一段自己的文风
    const fRef = useRef(f); fRef.current = f;
    const cfg = cfgOf();
    // 草稿：不在每个字上存（typing-hot-path），离开这页和失焦时存一次
    const keep = () => { if (cont) return; try { saveJSON(DRAFT, fRef.current); } catch (e) {} };
    useEffect(() => keep, []);
    const set = p => setF(o => Object.assign({}, o, p));
    const label = (zh, sub) => h("div", { style: { marginTop: 26 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, zh),
      sub ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, sub) : null);
    const face = (c, on, onClick, wkp) => h("button", Object.assign({ key: c.id, onClick, className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 56 } }, wkp),
      h("span", { style: { borderRadius: 999, padding: 2, border: "2px solid " + (on ? t.ink : "transparent"), opacity: on ? 1 : .55 } }, h(Avatar, { character: c, size: 40, radius: 999 })),
      h("span", { style: { marginTop: 4, maxWidth: 56, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontFamily: F_BODY, fontSize: fs(11), color: on ? t.ink : t.fog } }, c.name));
    const dot = on => h("span", { style: { flexShrink: 0, width: 14, height: 14, borderRadius: 999, border: "1.5px solid " + (on ? t.ink : t.line), background: on ? "radial-gradient(" + t.ink + " 45%, transparent 50%)" : "transparent" } });
    const tick2 = on => h("span", { style: { flexShrink: 0, width: 16, height: 16, borderRadius: 4, border: "1.5px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: t.bg2, fontSize: 11, lineHeight: "13px", textAlign: "center" } }, on ? "✓" : "");
    const pick = (opts, cur, onPick, wk) => h("div", { className: "flex flex-wrap", style: { gap: "4px 18px", marginTop: 8 } },
      opts.map(o => h("button", { key: o.k, "data-wk": wk, "data-on": cur === o.k ? "1" : "0", onClick: () => onPick(o.k), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: cur === o.k ? t.ink : t.sub } }, dot(cur === o.k), o.zh)));
    const writer = chars.find(c => c.id === f.writerId);
    const field = { width: "100%", border: 0, borderBottom: "1px solid " + t.line, background: "transparent", color: t.ink, fontFamily: F_BODY, fontSize: fs(14), padding: "8px 0", outline: "none", borderRadius: 0 };
    const link = (lb, onClick, wkp, col) => h("button", Object.assign({ onClick, className: "active:opacity-50", style: { minHeight: 32, fontFamily: F_BODY, fontSize: fs(12.5), color: col || t.sub, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: t.line } }, wkp), lb);
    const styles = styleChoices();
    const go = async () => {
      if (!writer || busy) return; setBusy(true); keep();
      const st = { id: uid(), ts: Date.now(), writerId: writer.id, castIds: f.castIds.filter(id => id !== writer.id), withMe: !!f.withMe, prompt: S(f.prompt).slice(0, PROMPT_MAX), setting: S(f.setting).slice(0, 600), taP: personsOf(f).ta, meP: personsOf(f).me, len: clampLen(f.len), remember: !!f.remember, styleIds: (f.styleIds || []).slice(), taste: Object.assign({}, f.taste || {}), writerName: writer.name, writerIn: cont ? f.writerIn !== false : true, loreMode: ["pick", "none"].indexOf(f.loreMode) >= 0 ? f.loreMode : "auto", loreIds: f.loreMode === "pick" ? (f.loreIds || []).slice() : [], useMem: memOn(f), fmt: isPage(f) ? "page" : "text" };
      if (cont) { // 接上那个系列：第一段补上自己的 seriesId／seq，新这段排在最后
        const sid = seriesKey(cont); if (!cont.seriesId) patchOne(cont.id, () => ({ seriesId: sid, seq: 1 }));
        Object.assign(st, { seriesId: sid, seq: contSeq, prevId: cont.id }); }
      onDone(st.id);   // 先翻到那一页看着它写
      const ok = await write(st, props.gen, done => { if (done.remember && props.onRemember) props.onRemember(done); });
      if (!ok) { if (props.toast) props.toast("没写成，稿子里点「重写」再试"); }
      else if (!cont) { try { saveJSON(DRAFT, null); } catch (e) {} }
    };
    if (!chars.length) return h("div", { style: { padding: 40, textAlign: "center", fontFamily: F_BODY, color: t.fog } }, "先去建一个角色");
    return h("div", { "data-wk": "biececompose", "data-cont": cont ? "1" : "0" },
      cont ? h("div", { "data-wk": "biececonthead", style: { marginTop: 14, padding: "10px 12px", borderLeft: "3px solid " + t.ink, background: t.bg2, fontFamily: F_BODY, fontSize: fs(12.5), color: t.sub, lineHeight: 1.7 } },
        "接着《", tx(cont.title || "无题"), "》写" + segName(contSeq) + "。前面的正文会带给执笔的人；梗可以空着，让 TA 顺着往下写。换一个人执笔就是接力，TA 用自己的腔调接。") : null,
      // 预设：整页选项存成一套（她 2026-12-05「能不能设置文风和预设」）
      cfg.presets.length ? h("div", { "data-wk": "biecepresets", style: { marginTop: 14 } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, letterSpacing: ".08em" } }, "用一套预设"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 8, paddingBottom: 4 } },
          cfg.presets.map(p => h("div", { key: p.id, className: "flex items-center", style: { flexShrink: 0, gap: 2, padding: "8px 6px 8px 12px", borderRadius: 10, background: t.bg2, border: "1px solid " + t.line } },
            h("button", { "data-wk": "biecepreset", onClick: () => setF(Object.assign({}, BLANK, p.f)), className: "active:opacity-60", style: { fontFamily: F_DISPLAY, fontSize: fs(13.5), color: t.ink } }, p.name),
            h("button", { onClick: () => setCfg({ presets: cfgOf().presets.filter(x => x.id !== p.id) }), "aria-label": "删掉这套", className: "active:opacity-50", style: { width: 24, height: 24, color: t.fog, fontSize: fs(12) } }, "×"))))) : null,
      label("谁来写", "这篇由 TA 执笔，用 TA 的口气和偏好写"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.map(c => face(c, f.writerId === c.id, () => set(cont ? { writerId: c.id, writerIn: storyPeople.indexOf(c.id) >= 0, castIds: storyPeople.filter(id => id !== c.id) } : { writerId: c.id }), { "data-wk": "biecewriter" }))),
      cont ? h("div", { "data-wk": "biecewriterin", "data-on": f.writerIn !== false ? "1" : "0", className: "flex items-center justify-between", style: { marginTop: 10, gap: 12 } },
        h("div", { style: { minWidth: 0 } }, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, (writer ? writer.name : "TA") + " 自己也出场"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, f.writerIn !== false
            ? (storyPeople.indexOf(f.writerId) >= 0 ? "TA 本来就在这个故事里，接着演自己" : "TA 会走进这个故事里，成为里面的一个人")
            : "TA 只执笔，故事里的人还是前面那几位，TA 不出场、不被提起")),
        h(Toggle, { on: f.writerIn !== false, onChange: v => set({ writerIn: !!v }) })) : null,
      label("还有谁出场", "可以不选；点头像加进来"),
      h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 10, paddingBottom: 2 } }, chars.filter(c => c.id !== f.writerId).map(c => face(c, f.castIds.indexOf(c.id) >= 0, () => set({ castIds: f.castIds.indexOf(c.id) >= 0 ? f.castIds.filter(x => x !== c.id) : f.castIds.concat([c.id]) }), { "data-wk": "biececast" }))),
      h("div", { "data-wk": "biecewithme", className: "flex items-center justify-between", style: { marginTop: 12, minHeight: 40 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "你也在故事里"), h(Toggle, { on: f.withMe, onChange: v => set({ withMe: !!v }) })),
      label("梗", "想看什么就写什么，设定、人物关系、规则写多长都行；空着就让 TA 自己挑"),
      h("textarea", { "data-wk": "biecepromptbox", value: f.prompt, rows: 5, onBlur: keep, placeholder: "比如：如果我们是……",
        onChange: e => { set({ prompt: e.target.value.slice(0, PROMPT_MAX) }); if (typeof fitTextarea === "function") fitTextarea(e.target, 420); },
        style: Object.assign({}, field, { marginTop: 8, padding: "10px 12px", border: "1px solid " + t.line, borderRadius: 12, lineHeight: 1.7, resize: "none", minHeight: 120 }) }),
      h("div", { style: { textAlign: "right", fontFamily: F_BODY, fontSize: fs(10.5), color: t.fog, marginTop: 4 } }, f.prompt.length + " / " + PROMPT_MAX),
      label("格式", isPage(f) ? "一页能点的网页：翻页、选分支、拆信封，想怎么玩写在梗里。页面长，写断了会接着写，最多多花两次调用" : "一篇文章，从头读到尾"),
      pick([{ k: "text", zh: "普通文字" }, { k: "page", zh: "互动网页" }], isPage(f) ? "page" : "text", k => { set({ fmt: k }); }, "biecefmt"),
      label("世界／背景", "可空：古风、校园、末世、换了身份……"),
      h("input", { "data-wk": "biecesetting", value: f.setting, onChange: e => set({ setting: e.target.value.slice(0, 600) }), onBlur: keep, placeholder: "不写就照梗里的来", style: field }),
      // 这篇读哪些世界书（群友 2026-12-23）：照平常／只用我挑的／都不读；续写照上一段的选
      label("这篇读哪些世界书", f.loreMode === "pick" ? "只读下面勾上的，原来的设定一条都不带" : f.loreMode === "none" ? "一条世界书都不带" : "照平常：盖了「故事创作」的，执笔的和出场的人身上的都读"),
      h("div", { "data-wk": "biecelore", className: "flex flex-wrap", style: { gap: 6, marginTop: 8 } },
        [["auto", "照平常"], ["pick", "只用我挑的"], ["none", "都不读"]].map(([k, zh]) => { const on = (f.loreMode || "auto") === k;
          return h("button", { key: k, "data-wk": "biecelorebtn", "data-part": k, "data-on": on ? "1" : "0", onClick: () => set({ loreMode: k }), className: "active:opacity-70",
            style: { minHeight: 32, padding: "0 12px", borderRadius: 999, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent", color: on ? t.bg2 : t.sub, fontFamily: F_BODY, fontSize: fs(12) } }, zh); })),
      f.loreMode === "pick" ? h("div", { "data-wk": "biecelorelist", style: { marginTop: 8, maxHeight: 220, overflowY: "auto", border: "1px solid " + t.line, borderRadius: 12, padding: "4px 10px" } },
        (props.loreEntries || []).length ? (props.loreEntries || []).map(e => { const on = (f.loreIds || []).indexOf(e.id) >= 0;
          return h("button", { key: e.id, "data-wk": "biecelorepick", "data-on": on ? "1" : "0", onClick: () => set({ loreIds: on ? (f.loreIds || []).filter(x => x !== e.id) : (f.loreIds || []).concat([e.id]) }), className: "w-full flex items-center active:opacity-70",
            style: { gap: 8, padding: "8px 0", borderBottom: "1px solid " + t.line, textAlign: "left", fontFamily: F_BODY, fontSize: fs(13), color: t.ink } },
            h("span", { style: { width: 16, height: 16, flexShrink: 0, borderRadius: 4, border: "1px solid " + (on ? t.ink : t.line), background: on ? t.ink : "transparent" } }),
            h("span", { className: "flex-1 min-w-0", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, e.title),
            e.category ? h("span", { style: { flexShrink: 0, fontSize: fs(10.5), color: t.fog } }, e.category) : null); })
          : h("div", { style: { padding: "10px 0", fontFamily: F_BODY, fontSize: fs(12), color: t.fog } }, "世界书里还没有条目")) : null,
      // 记忆带不带：默认带；近况、礼物、朋友圈那些一律不带（见 NEVER）
      h("div", { "data-wk": "biecemem", "data-on": memOn(f) ? "1" : "0", className: "flex items-center justify-between", style: { marginTop: 26, gap: 12 } },
        h("div", { style: { minWidth: 0 } }, h("div", { style: { fontFamily: F_DISPLAY, fontSize: fs(15), color: t.ink } }, "带上你们的记忆"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, memOn(f) ? "TA 记得你们经历过什么，写出来更像你们俩" : "只照人设、关系和你写的梗来，适合完全架空的故事")),
        h(Toggle, { on: memOn(f), onChange: v => set({ useMem: !!v }) })),
      label("人称", f.withMe ? "TA 和你在文里各自怎么称呼；只能有一个人是「我」" : "TA 在文里怎么称呼"),
      (() => { const pr = personsOf(f), tn = writer ? writer.name : "TA";
        // 她不在故事里时，TA 也没有「你」可对着说：只剩我、他／她
        const opts = (forTa) => [{ k: 1, zh: "我（第一人称）" }].concat(forTa && !f.withMe ? [] : [{ k: 2, zh: "你（第二人称）" }]).concat([{ k: 3, zh: (forTa ? "他／她" : "她") + "（第三人称）" }]);
        // 一边选了「我」，另一边原来也是「我」的话让到「你」
        const setTa = k => set({ taP: k, meP: k === 1 && pr.me === 1 ? 2 : pr.me, pov: "" });
        const setMe = k => set({ meP: k, taP: k === 1 && pr.ta === 1 ? 2 : pr.ta, pov: "" });
        return h("div", { "data-wk": "biecepov" },
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 10 } }, tn),
          pick(opts(true), pr.ta, setTa, "biecepovta"),
          // 她不在故事里，就没有她这一行（她 2026-12-05「我不在故事里应该直接不给我人称选项」）
          f.withMe ? h("div", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, marginTop: 8 } }, "你") : null,
          f.withMe ? pick(opts(false), pr.me, setMe, "biecepovme") : null); })(),
      label("写多长", "点一个，或者自己填（" + LEN_MIN + "～" + LEN_MAX + " 字）"),
      // 自己填（她 2026-12-05「字数能不能自由一点自己填」）：打字时只记数字，失焦再夹进范围
      h("div", { className: "flex items-center flex-wrap", style: { gap: "4px 18px", marginTop: 8 } },
        LENS.map(o => h("button", { key: o.k, "data-wk": "biecelen", "data-on": f.len === o.k ? "1" : "0", onClick: () => set({ len: o.k }), className: "flex items-center active:opacity-60", style: { minHeight: 34, gap: 7, fontFamily: F_BODY, fontSize: fs(13.5), color: f.len === o.k ? t.ink : t.sub } }, dot(f.len === o.k), o.zh)),
        h("span", { className: "flex items-center", style: { gap: 6 } },
          h("input", { "data-wk": "biecelennum", type: "text", inputMode: "numeric", value: String(f.len || ""), onChange: e => set({ len: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) || 0 }),
            onBlur: () => { set({ len: clampLen(fRef.current.len) }); keep(); }, style: Object.assign({}, field, { width: 70, textAlign: "center", padding: "4px 0" }) }),
          h("span", { style: { fontFamily: F_BODY, fontSize: fs(13), color: t.sub } }, "字"))),
      // 节奏（她 2026-12-06「我们线下不是有写节奏怎么弄的吗」）：跟线下「本场口味」同一份——节奏、关注、疏密三样，默认都是「自然」
      label("节奏", "跟线下「本场口味」同一套；不挑就是自然，跟着故事走"),
      TASTE_ROWS.map(row => h("div", { key: row.k, className: "flex items-center flex-wrap", style: { gap: "2px 16px", marginTop: 6 } },
        h("span", { style: { fontFamily: F_BODY, fontSize: fs(12), color: t.sub, width: 30 } }, row.zh),
        row.opts.map(o => { const on = ((f.taste || {})[row.k] || "") === o.k;
          return h("button", { key: o.k || "auto", "data-wk": "biecetaste", "data-on": on ? "1" : "0", onClick: () => set({ taste: Object.assign({}, f.taste || {}, { [row.k]: o.k }) }), className: "active:opacity-60",
            style: { minHeight: 32, padding: "0 2px", fontFamily: F_BODY, fontSize: fs(13), color: on ? t.ink : t.sub, borderBottom: "1.5px solid " + (on ? t.ink : "transparent") } }, o.zh); }))),
      // 文风：预设台里的直接勾；自己写的存在这里
      label("文风", styles.length ? "可以勾几样一起用；文风预设台里搭好的也在这儿" : "还没有。自己写一段，或者去「文风台」搭一套"),
      styles.length ? h("div", { "data-wk": "biecestyles", style: { marginTop: 6 } }, styles.map(s => { const on = (f.styleIds || []).indexOf(s.id) >= 0;
        return h("div", { key: s.id, className: "flex items-center", style: { gap: 8, minHeight: 40, borderBottom: "1px dashed " + t.line } },
          h("button", { "data-wk": "biecestyle", "data-on": on ? "1" : "0", onClick: () => set({ styleIds: on ? f.styleIds.filter(x => x !== s.id) : (f.styleIds || []).concat([s.id]) }), className: "flex-1 flex items-center active:opacity-60", style: { gap: 9, minWidth: 0, textAlign: "left" } },
            tick2(on), h("span", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: on ? t.ink : t.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, s.name),
            s.lab ? h("span", { style: { flexShrink: 0, fontFamily: F_BODY, fontSize: fs(10.5), color: t.fog } }, "文风台") : null),
          s.lab || s.builtin ? null : h("button", { onClick: () => setCfg({ styles: cfgOf().styles.filter(x => x.id !== s.id) }), "aria-label": "删掉这段文风", className: "active:opacity-50", style: { width: 26, height: 26, color: t.fog, fontSize: fs(12) } }, "×")); })) : null,
      newStyle ? h("div", { style: { marginTop: 10 } },
        h("input", { value: newStyle.name, onChange: e => setNewStyle(Object.assign({}, newStyle, { name: e.target.value.slice(0, 20) })), placeholder: "给这段文风起个名", style: field }),
        h("textarea", { value: newStyle.text, rows: 3, onChange: e => { setNewStyle(Object.assign({}, newStyle, { text: e.target.value.slice(0, 4000) })); if (typeof fitTextarea === "function") fitTextarea(e.target, 260); }, placeholder: "怎么写：句子长短、用什么样的比喻、不要什么……",
          style: Object.assign({}, field, { marginTop: 8, padding: "8px 10px", border: "1px solid " + t.line, borderRadius: 10, lineHeight: 1.7, resize: "none" }) }),
        h("div", { className: "flex", style: { gap: 18, marginTop: 4 } },
          link("存下", () => { if (!S(newStyle.text)) return; const s = { id: uid("bs_"), name: S(newStyle.name) || "我的文风", text: S(newStyle.text) }; setCfg({ styles: cfgOf().styles.concat([s]) }); set({ styleIds: (fRef.current.styleIds || []).concat([s.id]) }); setNewStyle(null); }, { "data-wk": "biecestylesave" }, t.ink),
          link("算了", () => setNewStyle(null))))
        : h("div", { style: { marginTop: 6 } }, link("＋ 自己写一段文风", () => setNewStyle({ name: "", text: "" }), { "data-wk": "biecestyleadd" })),
      h("div", { "data-wk": "bieceremember", className: "flex items-center justify-between", style: { marginTop: 26, minHeight: 44 } },
        h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: t.ink } }, "写完记进 TA 的记忆"),
          h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: t.fog, marginTop: 2, lineHeight: 1.6 } }, "记成「给你写过这样一篇番外」，不会当成真发生过的事。读完也能再开再关")),
        h(Toggle, { on: f.remember, onChange: v => set({ remember: !!v }) })),
      h("button", { "data-wk": "biecego", onClick: go, disabled: busy || !writer, className: "w-full active:opacity-70 disabled:opacity-40",
        style: { marginTop: 26, minHeight: 46, borderRadius: 999, background: t.ink, color: t.bg2, fontFamily: F_DISPLAY, fontSize: fs(15) } }, busy ? "交给 TA 了…" : "让 " + (writer ? writer.name : "TA") + " 写"),
      h("div", { style: { textAlign: "center", fontFamily: F_BODY, fontSize: fs(11), color: t.fog, marginTop: 8 } }, "花一次调用。写长一点要等一会儿，离开这页也会写完。"),
      // 把这一整页存成预设
      presetName == null ? h("div", { style: { textAlign: "center", marginTop: 14 } }, link("把这页的选项存成一套预设", () => setPresetName(""), { "data-wk": "biecepresetadd" }))
        : h("div", { className: "flex items-end", style: { gap: 12, marginTop: 14 } },
          h("input", { value: presetName, onChange: e => setPresetName(e.target.value.slice(0, 16)), placeholder: "这套叫什么", className: "flex-1", style: Object.assign({}, field, { minWidth: 0 }) }),
          link("存", () => { const p = { id: uid("bp_"), name: S(presetName) || "预设 " + (cfgOf().presets.length + 1), f: Object.assign({}, fRef.current, { len: clampLen(fRef.current.len) }) }; setCfg({ presets: cfgOf().presets.concat([p]) }); setPresetName(null); props.toast && props.toast("存好了，下次在最上面点它"); }, { "data-wk": "biecepresetsave" }, t.ink),
          link("算了", () => setPresetName(null))));
  }

  // ── 读一篇：整页就是那张纸，没有卡片框；右上「Aa」换纸、字体、字号 ──
  function Reader({ t, st, writer, props, onBack, onGone, onOpen, onCont }) {
    const [sure, setSure] = useState(false);
    const [aa, setAa] = useState(false), [drawing, setDrawing] = useState(false);
    const cfg = cfgOf(), stack = fontStack(cfg.font) || "", lay = cfg.layout === "book" ? "book" : "plain";
    // 自己的图当纸（她 2026-12-14「别册能不能自定义壁纸」）：图铺满、上面蒙一层纱好读字；纱的浓淡、字深字浅她自己挑。图存本机图库 img_biecewall_
    const wallUrl = typeof useIdbImgUrl === "function" ? useIdbImgUrl(cfg.wall || null) : null;
    const wallOn = cfg.paper === "custom" && !!wallUrl, veil = cfg.wallVeil == null ? .45 : Number(cfg.wallVeil);
    const P = wallOn ? (cfg.wallLight
        ? { k: "custom", zh: "自己的图", bg: "#1f1e1b", ink: "#f4efe6", fog: "#cfc6b8", tex: "linear-gradient(rgba(20,18,16," + veil + "), rgba(20,18,16," + veil + ")), url(" + wallUrl + ") center / cover no-repeat", fixed: true }
        : { k: "custom", zh: "自己的图", bg: "#efe8d9", ink: "#2b2622", fog: "#6d6458", tex: "linear-gradient(rgba(255,252,246," + veil + "), rgba(255,252,246," + veil + ")), url(" + wallUrl + ") center / cover no-repeat", fixed: true })
      : paperOf(cfg.paper);
    const wallRef = useRef(null);
    const pickWall = async e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
      try { const k = "img_biecewall_" + Date.now().toString(36); await idbImgPut(k, f); const old = cfg.wall; setCfg({ wall: k, paper: "custom" }); if (old && typeof idbImgDel === "function") idbImgDel(old).catch(() => {}); }
      catch (err) { if (props.toast) props.toast("这张图没存上，换一张试试"); } };
    useEffect(() => { ensureFont(cfg.font); }, [cfg.font]);
    const nm = writer ? writer.name : "TA";
    const redo = () => write(Object.assign({}, st, { title: "", body: "", gist: "", plan: "", ls: null }), props.gen, done => { if (done.memId && props.onRemember) props.onRemember(done); });
    // 番外正文里夹着一块 HTML（她 2026-12-29「做吧」）：正文照旧一段段排，那块 HTML 画成卡片接在正文后面，不再整串代码露出来
    const _bh = typeof proseHtmlSplit === "function" ? proseHtmlSplit(bodyOf(st.body)) : null;
    const paras = (_bh ? _bh.rest : bodyOf(st.body)).split(/\n\s*\n|\n/).map(S).filter(Boolean);
    // 被线路拦下、捡回来的那一篇：正文后面说一声没写完
    const cutEl = st.cut ? h("div", { "data-wk": "biececut", style: { margin: "18px 0 6px", textAlign: "center", fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, lineHeight: 1.7 } }, "（写到这里断了，后面没写完；想要完整的就重写一篇）") : null;
    const htmlEl = _bh && typeof HtmlCardBox === "function" ? h("div", { "data-wk": "biecehtml", style: { margin: "14px 0 18px" } }, /<!doctype|<html|<script/i.test(_bh.html)
      // 整页的、带脚本的走造物集同一个小窗：看到哪、选过什么记在这一篇上（st.ls）；光是一张小卡片的照旧按内容高
      ? h(HtmlCardBox, { html: _bh.html, bare: true, boxH: "min(72vh, 640px)", fileName: st.title || "番外", ls: st.ls, onLs: v => patchOne(st.id, () => ({ ls: v })) })
      : h(HtmlCardBox, { html: _bh.html })) : null;
    const link = (lb, onClick, wkp, col) => h("button", Object.assign({ onClick, className: "active:opacity-50", style: { minHeight: 36, fontFamily: F_BODY, fontSize: fs(13), color: col || P.ink, textDecoration: "underline", textUnderlineOffset: 4, textDecorationColor: P.fog } }, wkp), lb);
    const chip = (on, lb, onClick, wkp, st2) => h("button", Object.assign({ onClick, className: "active:opacity-60", style: Object.assign({ flexShrink: 0, minHeight: 34, padding: "0 4px", fontSize: fs(13), color: on ? P.ink : P.fog, borderBottom: "2px solid " + (on ? P.ink : "transparent") }, st2) }, wkp), lb);
    // 正文能长按选字复制（她 2026-12-14「是开放可以复制正文」）：全 app 默认不让选字，这一页的题目和正文单独放开
    const body = Object.assign(stack ? { fontFamily: stack } : { fontFamily: F_BODY }, { WebkitUserSelect: "text", userSelect: "text", WebkitTouchCallout: "default" });
    // 系列：这是第几段、前后两段（续写／接力，2026-12-08）。顶上、底下各一条，点了直接翻过去
    const ser = seriesOf(st), si = ser.findIndex(x => x.id === st.id), prevSeg = si > 0 ? ser[si - 1] : null, nextSeg = si >= 0 && si < ser.length - 1 ? ser[si + 1] : null;
    const serBar = (pos) => ser.length > 1 ? h("div", { "data-wk": "bieceseries", "data-pos": pos, className: "flex items-center", style: { gap: 10, margin: pos === "top" ? "0 0 14px" : "22px 0 0", fontFamily: F_BODY, fontSize: fs(12), color: P.fog } },
      prevSeg ? h("button", { onClick: () => onOpen && onOpen(prevSeg.id), className: "active:opacity-50", style: { minHeight: 32, color: P.ink, textAlign: "left", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, "‹ ", segName(si), "《", tx(prevSeg.title || "无题"), "》") : h("span", { style: { flex: 1 } }),
      h("span", { style: { flexShrink: 0, letterSpacing: ".1em" } }, segName(si + 1) + " · 共 " + ser.length + " 段"),
      nextSeg ? h("button", { onClick: () => onOpen && onOpen(nextSeg.id), className: "active:opacity-50", style: { minHeight: 32, color: P.ink, textAlign: "right", flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, segName(si + 2), "《", tx(nextSeg.title || (nextSeg.status === "writing" ? "正在写" : "无题")), "》 ›") : h("span", { style: { flex: 1 } })) : null;
    return h("div", { "data-wk": "biecereader", "data-paper": P.k, className: "h-full flex flex-col", style: { background: P.bg, color: P.ink } },
      h(Head, { zh: "", onBack, bg: P.bg, ink: P.ink, right: h("span", { className: "flex items-center" },
        // 存图走公共那一颗（日记、情书、查手机同一个）：整篇连纸一起画成一张长图进相册
        st.body && typeof PhoneShotBtn === "function" ? h(PhoneShotBtn, { color: P.ink, name: (st.title || "别册") + "·" + nm }) : null,
        st.body && typeof saveTextFile === "function" ? h("button", { "data-wk": "biecetxt", onClick: () => saveTextFile((st.title || "别册") + ".txt", (st.title || "") + "\n" + nm + " 写\n\n" + paras.join("\n\n") + (_bh ? "\n\n" + plainOf(_bh.html) : ""), "text/plain;charset=utf-8"), className: "active:opacity-50", style: { minWidth: 36, height: 36, fontFamily: F_BODY, fontSize: fs(12), color: P.ink } }, "导出") : null,
        h("button", { "data-wk": "bieceaa", onClick: () => setAa(v => !v), className: "active:opacity-50", style: { minWidth: 40, height: 34, fontFamily: "Georgia,serif", fontSize: fs(16), color: P.ink } }, "Aa")) }),
      // 换纸、字体、字号（展开在顶上，不是半窗）
      aa ? h("div", { "data-wk": "biecestyleset", style: { padding: "4px 20px 12px", borderBottom: "1px solid " + P.fog + "55" } },
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 4 } }, "纸"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 10, marginTop: 6, paddingBottom: 2 } }, PAPERS.map(p => h("button", { key: p.k, "data-wk": "biecepaper", "data-on": P.k === p.k ? "1" : "0", onClick: () => setCfg({ paper: p.k }), className: "flex flex-col items-center active:opacity-60", style: { flexShrink: 0, width: 50 } },
          h("span", { style: { width: 34, height: 42, borderRadius: 3, background: (p.tex ? p.tex + ", " : "") + p.bg, border: "1.5px solid " + (P.k === p.k ? P.ink : "rgba(128,128,128,.3)"), boxShadow: "0 2px 4px rgba(0,0,0,.12)" } }),
          h("span", { style: { marginTop: 4, fontFamily: F_BODY, fontSize: fs(10.5), color: P.k === p.k ? P.ink : P.fog, whiteSpace: "nowrap" } }, p.zh))),
          h("input", { ref: wallRef, type: "file", accept: "image/*", style: { display: "none" }, onChange: pickWall }),
          h("button", { key: "custom", "data-wk": "biecepaper", "data-part": "custom", "data-on": P.k === "custom" ? "1" : "0", onClick: () => { if (cfg.wall && P.k !== "custom") setCfg({ paper: "custom" }); else if (wallRef.current) wallRef.current.click(); }, className: "flex flex-col items-center shrink-0 active:opacity-70" },
            h("span", { style: { width: 34, height: 42, borderRadius: 3, background: wallUrl ? "url(" + wallUrl + ") center / cover" : "repeating-linear-gradient(45deg, rgba(128,128,128,.15) 0 4px, transparent 4px 8px)", border: "1.5px " + (wallUrl ? "solid " : "dashed ") + (P.k === "custom" ? P.ink : "rgba(128,128,128,.45)"), boxShadow: "0 2px 4px rgba(0,0,0,.12)", display: "flex", alignItems: "center", justifyContent: "center", color: P.fog, fontSize: fs(16) } }, wallUrl ? null : "＋"),
            h("span", { style: { marginTop: 4, fontFamily: F_BODY, fontSize: fs(10.5), color: P.k === "custom" ? P.ink : P.fog, whiteSpace: "nowrap" } }, "自己的图"))),
        // 「换一张」只看她选没选「自己的图」，不看图读没读出来（群友 2026-12-20「加了一张之后就不能换新的了」：图读不出来时整排藏起来，换不了）
        (P.k === "custom" || (cfg.paper === "custom" && cfg.wall)) ? h("div", { "data-wk": "biecewallset", className: "flex flex-wrap items-center", style: { gap: 12, marginTop: 8 } },
          chip(false, "换一张", () => wallRef.current && wallRef.current.click(), { "data-wk": "biecewallpick" }),
          [[.25, "纱淡"], [.45, "纱中"], [.65, "纱浓"]].map(([v, zh]) => chip(Math.abs(veil - v) < .01, zh, () => setCfg({ wallVeil: v }), { key: zh, "data-wk": "biecewallveil" })),
          chip(!!cfg.wallLight, cfg.wallLight ? "浅色字" : "深色字", () => setCfg({ wallLight: !cfg.wallLight }), { "data-wk": "biecewallink" })) : null,
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 10 } }, "排版"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 14, marginTop: 2 } }, LAYOUTS.map(l => chip(lay === l.k, l.zh, () => setCfg({ layout: l.k }), { key: l.k, "data-wk": "biecelayout" }))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 10 } }, "字体"),
        h("div", { className: "flex overflow-x-auto", style: { gap: 14, marginTop: 2 } },
          chip(!cfg.font, "跟 App 一样", () => setCfg({ font: "" }), { "data-wk": "biecefont" }, { fontFamily: F_BODY }),
          faces().map(f => chip(cfg.font === f.key, f.zh, () => { ensureFont(f.key); setCfg({ font: f.key }); }, { key: f.key, "data-wk": "biecefont" }, { fontFamily: f.stack || F_BODY }))),
        h("div", { style: { fontFamily: F_BODY, fontSize: fs(11), color: P.fog, marginTop: 10 } }, "字号"),
        h("div", { className: "flex", style: { gap: 14, marginTop: 2 } }, SIZES.map(n => chip(cfg.size === n, String(n), () => setCfg({ size: n }), { key: n, "data-wk": "biecesize" })))) : null,
      h("div", { "data-layout": lay, className: "flex-1 overflow-y-auto", style: { background: (P.tex ? P.tex + ", " : "") + P.bg, backgroundAttachment: P.fixed ? "scroll" : "local" } },
        h("div", { style: { maxWidth: 640, margin: "0 auto", padding: "18px 26px 60px " + (P.pad || 26) + "px" } },
          serBar("top"),
          st.status === "writing" ? h("div", { style: { padding: "80px 0", textAlign: "center", fontFamily: F_BODY, fontSize: fs(13), color: P.fog, lineHeight: 2 } }, nm + " 正在写。", h("br"), "可以先去别处，写完会在架子上。") : null,
          st.status === "fail" ? h("div", { style: { marginTop: 18, fontFamily: F_BODY, fontSize: fs(12.5), color: "#b0503f", lineHeight: 1.7 } }, "没写成：" + (st.err || "")) : null,
          st.body && lay === "book" ? h("div", { "data-wk": "biecebook" },
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog, textAlign: "center", letterSpacing: ".08em", paddingBottom: 6, borderBottom: "1px solid " + P.fog + "66" } }, "《", tx(st.title || "无题"), "》 · " + nm),
            // 封面整张露出来（她 2026-12-16「我的封面截断了」）：原来框死 3:2、cover 裁掉了上下
            st.cover ? h("div", { "data-wk": "biecereadcover", style: { width: "100%", marginTop: 22, filter: "sepia(.15)" } }, h(CoverImg, { k: st.cover, style: { position: "static", height: "auto", objectFit: "contain", display: "block" } })) : null,
            h("div", { style: Object.assign({}, body, { fontSize: fs(cfg.size + 10), color: P.ink, lineHeight: 1.3, marginTop: 30, fontWeight: 700, wordBreak: "break-all" }) }, tx(st.title || "无题")),
            h("div", { style: Object.assign({}, body, { fontSize: fs(12.5), color: P.ink, marginTop: 12, opacity: .8 }) }, "by: " + nm),
            h("div", { "aria-hidden": "true", style: { width: 36, height: 1.5, background: P.ink, opacity: .7, margin: "22px 0 24px" } }),
            paras.map((p, i) => h("p", { key: i, style: Object.assign({}, body, { fontSize: fs(cfg.size), color: P.ink, lineHeight: 1.95, textIndent: "2em", margin: "0 0 .7em", textAlign: "justify", wordBreak: "break-word" }) }, tx(p))), htmlEl, cutEl,
            h("div", { style: Object.assign({}, body, { fontSize: fs(13), color: P.ink, textAlign: "right", marginTop: 26, opacity: .85 }) }, "—— " + nm),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(10.5), color: P.fog, textAlign: "center", marginTop: 34, letterSpacing: ".1em" } }, dayOf(st.ts) + " · " + plainOf(st.body).replace(/\s/g, "").length + " 字")) : null,
          st.body && lay !== "book" ? h(React.Fragment, null,
            st.cover ? h("div", { "data-wk": "biececover", style: { position: "relative", width: "62%", maxWidth: 300, aspectRatio: "2 / 3", margin: "10px auto 6px", borderRadius: "3px 8px 8px 3px", overflow: "hidden", boxShadow: "inset 7px 0 0 rgba(0,0,0,.12), 0 14px 24px -14px rgba(0,0,0,.55)" } }, h(CoverImg, { k: st.cover })) : null,
            h("div", { style: Object.assign({}, body, { fontSize: fs(cfg.size + 7), color: P.ink, lineHeight: 1.4, textAlign: "center", marginTop: 18, wordBreak: "break-all" }) }, tx(st.title || "无题")),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, textAlign: "center", marginTop: 8, letterSpacing: ".1em" } }, nm + " 写 · " + dayOf(st.ts)),
            h("div", { "aria-hidden": "true", style: { textAlign: "center", color: P.fog, margin: "22px 0 24px", letterSpacing: ".6em", fontSize: fs(11) } }, "· · ·"),
            paras.map((p, i) => h("p", { key: i, style: Object.assign({}, body, { fontSize: fs(cfg.size), color: P.ink, lineHeight: 2, textIndent: "2em", margin: "0 0 1em", wordBreak: "break-word" }) }, tx(p))), htmlEl, cutEl,
            h("div", { "aria-hidden": "true", style: { textAlign: "center", color: P.fog, margin: "34px 0 6px", fontSize: fs(11), letterSpacing: ".3em" } }, nextSeg ? "—— 未完 ——" : "—— 完 ——")) : null,
          st.body ? serBar("bottom") : null,
          st.plan ? h("details", { "data-wk": "bieceplan", style: { marginTop: 30 } }, h("summary", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, nm + " 动笔前的小稿"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, lineHeight: 1.8, whiteSpace: "pre-wrap", marginTop: 6 } }, tx(st.plan))) : null,
          st.prompt ? h("details", { style: { marginTop: st.plan ? 10 : 30 } }, h("summary", { style: { fontFamily: F_BODY, fontSize: fs(12), color: P.fog } }, "当时给的梗"),
            h("div", { style: { fontFamily: F_BODY, fontSize: fs(12.5), color: P.fog, lineHeight: 1.8, whiteSpace: "pre-wrap", marginTop: 6 } }, st.prompt)) : null,
          st.body ? h("div", { "data-wk": "biecemem", "data-on": st.memId ? "1" : "0", className: "flex items-center justify-between", style: { marginTop: 20, minHeight: 44, borderTop: "1px solid " + P.fog + "55", paddingTop: 12 } },
            h("div", null, h("div", { style: { fontFamily: F_BODY, fontSize: fs(13.5), color: P.ink } }, "记进 " + nm + " 的记忆"),
              h("div", { style: { fontFamily: F_BODY, fontSize: fs(11.5), color: P.fog, marginTop: 2 } }, st.memId ? "TA 记得给你写过这篇" : "现在 TA 不记得这篇")),
            h(Toggle, { on: !!st.memId, onChange: v => { if (v) props.onRemember && props.onRemember(st); else props.onForget && props.onForget(st); } })) : null,
          st.status !== "writing" ? h("div", { className: "flex flex-wrap", style: { gap: 18, marginTop: 10 } },
            // 写续集（2026-12-08）：接着整串的最后一段往下写，可以换人执笔＝接力（在中间那段点也是接在最后）
            st.body && onCont ? link("写续集", onCont, { "data-wk": "biececont" }) : null,
            link("重写", redo, { "data-wk": "biecereroll" }),
            st.body ? link(drawing ? "在画…" : (st.cover ? "重画封面" : "画一张封面"), () => { if (drawing) return; setDrawing(true); drawCover(st.id, props.coverLook).catch(e => props.toast && props.toast(String((e && e.message) || e).slice(0, 60))).finally(() => setDrawing(false)); }, { "data-wk": "biecedraw" }) : null,
            // 封面单独存一张（群友 2026-12-13「别册的封面能单独存，不和文字放一起」）：存的是画出来的那张原图，不带标题和字
            st.cover ? link("存封面", async () => { let ok = false; try { ok = typeof saveImgOriginal === "function" && await saveImgOriginal(st.cover, "别册-" + String(st.title || "封面").slice(0, 16)); } catch (e) {} if (!ok && props.toast) props.toast("没存成，图可能已经不在了"); }, { "data-wk": "biececoversave" }) : null,
            link(sure ? "真的删掉" : "删掉", () => { if (!sure) { setSure(true); return; } if (st.memId && props.onForget) props.onForget(st); save(load().filter(x => x.id !== st.id)); onGone(); }, { "data-wk": "biecedel" }, sure ? "#b0503f" : P.fog)) : null)));
  }

  window.BieceKit = { isPage, pageOf, finishPage, MEM, NEVER, memOn, pickCtx, recentOf, unesc, drawCover, personsOf, clampLen, KEY, CFG, load, save, patchOne, cfgOf, setCfg, styleText, instruction, write, SCHEMA, PROMPT_MAX, PAPERS };
  window.BieceApp = Biece;
})();
