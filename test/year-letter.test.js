// 年末的信（她 2026-12-24）：跨年后投封着的信，拆的那一下才写；主屏信箱＋私聊信封同一封；设置里能先拆一封
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const comp = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
const ui = fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
test("投递：只在一月、一年一次、只投聊过天的正式角色；投的时候不调模型，封着的不进上下文", () => {
  const i = app.indexOf("  const ylDeliver = (at) => {"), j = app.indexOf("  // 卡准零点", i);
  assert.ok(i > 0 && j > i);
  const seg = app.slice(i, j);
  // 跟着各人的钟走（2026-12-24）：看 TA 那只钟是不是一月、刚过完哪一年；一人一年一封
  assert.ok(seg.includes("const v = ylDate(now, c.id); if (v.getMonth() !== 0) return;") && seg.includes("if (y.items[c.id]) return;"));
  assert.ok(app.includes("const ylDate = (ts, cid) => new Date(typeof vclockMap === \"function\" ? vclockMap(ts, cid) : ts);"));
  assert.ok(!/runProbe|callAI/.test(seg), "投的时候不许花钱");
  assert.ok(seg.includes('kind: "yearletter", year, content: "[年末的信] 还封着", contextExcluded: true'));
  assert.ok(app.includes("const ylChatted = c => !!(c && !c.npc && ((chatsRef.current[c.id] || []).some(m => m && m.role === \"user\") || ylGroupsOf(c.id).some("));   // 2026-12-31 群里聊过也算
});
test("拆开：写好的落回私聊那张、进上下文；聊天历史认得这一封", () => {
  assert.ok(app.includes('pChat(c.id, l => l.map(m => m && m.kind === "yearletter" && m.year === year ? { ...m, title: r.title, content: r.body, font: r.font, paper: r.paper, sheet: r.sheet, opened: true, contextExcluded: false } : m));'));
  // 写法照情书（2026-12-25「好流水账啊」）：素材不按时间排，挑一两件写透；纸和字体跟情侣空间写信同一套
  assert.ok(app.includes("是在跟 Ta 说话") && app.includes("\"去年刚过去，\" + nL + \"刚开头，你给 \"") && app.includes("至少写\" + minLen + \"字") && app.includes("< 30 * 86400000 ? \"四百\" : \"八百\"") && app.includes("coupleStart((couplesRef.current || {})[c.id], c.id)") && app.includes("都是你自己的性子决定的"));
  assert.ok(app.includes('const st = typeof letterStyleFor === "function" ? letterStyleFor(c) : {};'));
  assert.ok(app.includes(': m.kind === "yearletter" ? "【你在 " + (m.year || "") + " 年底写给 " + uName'));
  assert.ok(app.includes('logFrom: "年末的信"'));
});
test("画面：主屏信箱、私聊信封；设置里不再有；外语挂译", () => {
  assert.ok(app.includes('screen === "home" && typeof YearLetterBox === "function" ? h(YearLetterBox,'));
  assert.ok(comp.includes('if (m.kind === "yearletter") return h(YearLetterCard,'));
  // 设置里那一块撤了（2026-12-26）：默认都收
  assert.ok(!ui.includes("YearLetterSetting") && !comp.includes("function YearLetterSetting") && !app.includes("yearLetterOff"));
  assert.ok(comp.includes("transShow(txt, txtZh || undefined)") && comp.includes("transShow(ttl, ttlZh || undefined)"));
});
test("信纸：用情侣空间那套纸和字体，不用只拉了几个字的手写体；信里落了款不再补", () => {
  const i = comp.indexOf("function YearLetterSheet("), j = comp.indexOf("// 一个信封：封着的点了才写", i);
  const seg = comp.slice(i, j);
  assert.ok(seg.includes("letterPaper(paper)") && seg.includes("letterFontCss(font)") && !seg.includes("F_HAND"));
  assert.ok(seg.includes("signed ? null :"));
});

test("年末的信：落款被拆开的短行接回去；末段全是短行就不再补名字；头像不再套红蜡", () => {
  const fs = require("fs"), path = require("path");
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("function YearLetterSheet"), seg = comp.slice(i, comp.indexOf("\nfunction ", i + 10));
  assert.ok(seg.includes("t.length <= 6") && seg.includes("lastPara.every"));
  assert.ok(!seg.includes("#a3242a 55%"));
});

test("年末的信：双语「原文 | 中文」拆开交给 transShow 带翻译键", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("function YearLetterSheet"), seg = comp.slice(i, comp.indexOf("\nfunction ", i + 10));
  assert.ok(seg.includes("biSplit") && seg.includes("transShow(txt, txtZh || undefined)") && seg.includes("transShow(ttl, ttlZh || undefined)"));
});

test("年末的信：左边一个词、右边一大段中文的竖线不当译文拆", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("const biPair"), src = comp.slice(i, comp.indexOf("const biSplit", i));
  const biPair = new Function(src + "; return biPair;")();
  assert.equal(biPair("marry", "哎呀 这个月真的是忙得脚不沾地，连饭都顾不上吃"), false);
  assert.equal(biPair("我说", "你好"), false);
  assert.equal(biPair("今、こたつで飲んどるとこや。", "现在正缩在暖炉桌里喝酒。"), true);
  assert.equal(biPair("I miss you so much tonight.", "今晚好想你。"), true);
});

test("年末的信：一段里好几句各带竖线，一截一截配回去", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("const biPair"), src = comp.slice(i, comp.indexOf("  return biSplit;\n})();", i));
  const biSplit = new Function(src + "; return biSplit;")();
  const r = biSplit("hey lisa, | 嗨 Lisa，\n\nbiscuit is snoring on my foot, so i'm writing this. | Biscuit正趴在脚背上打呼，干脆给你写封信。weird to think it's over already. | 想想挺神奇的，这就过去了。\n\nRiley | Riley");
  assert.equal(r.o, "hey lisa,\n\nbiscuit is snoring on my foot, so i'm writing this. weird to think it's over already.\n\nRiley");
  assert.equal(r.z, "嗨 Lisa，\n\nBiscuit正趴在脚背上打呼，干脆给你写封信。想想挺神奇的，这就过去了。\n\nRiley");
});

test("年末的信：情侣空间情书页读同一份，不另存", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  const i = comp.indexOf("function YearLetterShelf"), seg = comp.slice(i, i + 2500);
  assert.ok(i > 0 && seg.includes("YL.load()") && !/saveJSON|x_coupleLetters/.test(seg));
  assert.ok(ui.includes("h(YearLetterShelf, { c: partner })"));
});

test("年末的信：主屏小信封能 ❌ 掉，这一年不再挂", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("quiet: year =>") && comp.includes("YL.quiet(g.v.year)") && comp.includes("filter(g => !g.v.quiet).reduce"));
});

test("年末的信：中文信里外文口头禅挂的竖线让给右边的中文", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("const biPair"), src = comp.slice(i, comp.indexOf("  return biSplit;\n})();", i));
  const biSplit = new Function(src + "; return biSplit;")();
  const r = biSplit("Methinks | 我琢磨着，时间过得还真快。十二月初你来找我算第一卦。\n\n小满老说我像在搞赛博迷信，Nay | 不然，我只是习惯了等你的消息。");
  assert.equal(r.o, "我琢磨着，时间过得还真快。十二月初你来找我算第一卦。\n\n小满老说我像在搞赛博迷信，不然，我只是习惯了等你的消息。");
  assert.equal(r.z, "");
  const e = biSplit("hey lisa, | 嗨 Lisa，");
  assert.equal(e.o, "hey lisa,");
});

test("年末的信：在一起那天不再单列进提示词，只拿来判断认识多久", () => {
  const n = app.indexOf("const ylWrite"), seg = app.slice(n, app.indexOf("const ylOpen", n));
  assert.ok(!seg.includes("你们在一起是") && seg.includes("const knownFrom = sD ?"));
});

test("年末的信：信纸能存图（同一套 loadShotLib），按钮不画进去；边框跟着整封高度", () => {
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("function YearLetterSheet"), seg = comp.slice(i, comp.indexOf("\nfunction ", i + 10));
  assert.ok(seg.includes("loadShotLib()") && seg.includes("data-yl-noshot") && seg.includes('"data-wk": "yearlettershot"') && seg.includes('position: "relative", paddingBottom: 78'));
});

test("年末的信夹着的几样：同一次调用交 keepsake/plans/word/fortune；拆开后合照/小报/歌各一次；明年的事点好呀存成约定", () => {
  const n = app.indexOf("const ylWrite"), seg = app.slice(n, app.indexOf("const ylOpen", n));
  assert.ok(seg.includes('\\"keepsake\\"') && seg.includes('\\"plans\\"') && seg.includes('\\"word\\"') && seg.includes('\\"fortune\\"'));
  assert.ok(app.includes("const ylPlan = (year, cid, i)") && app.includes('addPact(cid, "明年想一起做的：" + t)'));
  assert.ok(app.includes('kind === "photo"') && app.includes('kind === "zine"') && app.includes('kind === "song"') && app.includes("studioShoot(c, {"));
  const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = comp.indexOf("function YearLetterExtras"), cseg = comp.slice(i, comp.indexOf("\nfunction ", i + 10));
  assert.ok(cseg.includes("it.zine") && !cseg.includes("it.paper ?") && cseg.includes("YL.plan(") && cseg.includes("YL.extra("));
});

test("夹着的漏了能补（只补缺的）；年末的信也出现在时刻里（读同一份，没拆的不摆）", () => {
  assert.ok(app.includes("const ylMissing = it =>") && app.includes("const ylFill = async (year, cid)") && app.includes("fill: ylFill, missing: ylMissing"));
  const core = fs.readFileSync(path.join(__dirname, "..", "js", "shike-core.js"), "utf8");
  assert.ok(core.includes('it.status !== "done"') && core.includes('kind: "letter"') && core.includes("window.__yearLetter"));
  const sk = fs.readFileSync(path.join(__dirname, "..", "js", "shike.js"), "utf8");
  assert.ok(sk.includes('"data-wk": "shikeyl"') && sk.includes("h(YearLetterSheet, { yid: ylRead"));
});

test("编曲：composeScore 出谱、本机合成、年末的信和设置里的试听都接上", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("window.__composeScore") && app.includes("scoreNormalize"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function scorePlay") && cp.includes("function MusicScorePlayer") && cp.includes('"data-wk": "yearletterscore"'));

});

test("唱出来：MiniMax 写歌接口、复用已有密钥、年末的信和试听里都有", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("/v1/music_generation") && app.includes("window.__singSong") && app.includes('kind === "sing"'));
  assert.ok(app.includes("loadTtsApi()") && app.includes('"x_videoApi"'));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function SungAudio") && cp.includes('"data-wk": "singgo"') && cp.includes('"data-part": "sing"'));
});

test("编曲先离线渲染成 wav，用 <audio> 放（跟语音消息同一条路），点按那一下先放静音解锁", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = cp.indexOf("function MusicScorePlayer"); const seg = cp.slice(i, i + 4000);
  assert.ok(cp.includes("async function scoreRender(sc, opts)") && seg.includes("el.src = SCORE_SILENT") && seg.includes("el.src = got.url") && seg.includes("el.currentTime - r.t0"));
});

test("唱出来按写歌那个人的性别选男女声，曲风写明了就听曲风", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('"女声" : /男|male|man|boy/i.test(gd) ? "男声"') && app.includes("gender: c.gender"));
});

test("唱出来的歌进一起听「TA 写的歌」、跟照片同一条上云、存到手机走分享", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('"pl_tasongs"') && app.includes('mediaQueueAdd("songs", key)') && app.includes('remoteMediaGet("songs", k1)'));
  const en = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
  assert.ok(en.includes('bucket === "songs"'));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("navigator.share({ files: [f]") && cp.includes('"data-wk": "sungsave"'));
});

test("信封里那几样不给模板：签不定格式、小报不给版式、明年的事从真聊过的来、歌不定分段", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  ["上上签", "四句签文", "几个小栏目", "分主歌副歌"].forEach(w => assert.ok(!app.includes(w), w));
  assert.ok(app.includes("是你新想的，照你们这一年") && app.includes("签长什么样、写几句、吉不吉利，都照你这个人来"));
});

test("编曲试听：歌名、歌词空着他来写，写好填回；唱之前歌词空着先写词", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("window.__writeSongText") && app.includes("sc.lyrics = String((o && o.lyrics) || (d && d.lyrics)"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("if (!lyrics.trim() && r.lyrics) setLyrics(r.lyrics)") && cp.includes("await window.__writeSongText(c && c.id, o)"));
});

test("唱出来没成的原因写在唱出来那颗键底下", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('"data-wk": "singerr"') && cp.includes("setSingErr(String((e && e.message) || e)"));
});

test("编曲：伴奏和鼓按段由他挑，不再所有歌同一种弹法；速度不给样例数字", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('const SCORE_PLAY = ["arp", "strum", "block", "ballad", "pulse", "sparse", "waltz"]') && cp.includes("sec.play || sc.play"));
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(!app.includes('\\"bpm\\":84') && app.includes("每一段伴奏怎么弹和鼓怎么打"));
});

test("唱出来先藏起来：SING_ON 关着，年末的信和试听都不出那颗键", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("const SING_ON = false;") && app.includes("SING_ON && !!mmMusicCred()"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('window.__singReady() ? h("div", { style: { marginTop: 14'));
});

test("写歌词照歌的写法：意象、留白，真事当底子不逐件交代（信里、编曲、单独写词三处同一句）", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.strictEqual(app.split("歌词要像一首歌：用意象、比喻和留白来写").length - 1, 3);
  assert.ok(!app.includes("照你这个人会写的样子写，只写真发生过的。"));
});

test("信封里那几样各长各的样子：小卡片能翻、清单打勾、竖签、剪报不挂工具条、编曲默认收起", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('ylFlipIn') && cp.includes('writingMode: "vertical-rl"') && cp.includes("h(HtmlCardBox, { html: ylCssWrap(it.zine), bare: true, ls: it.zineLs") && cp.includes('frame("yearletterreport", "年度小报"') && cp.includes('compact: true'));
  assert.ok(cp.includes('"《", T(it.song.title || "无题"), "》"'));
});

test("新年合照：他先写画面和两个人的新年衣服，存在信上重拍沿用，衣服走挑好的那一格", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('logFrom: "年末的信·新年合照"') && app.includes("ylPut(year, cid, { photoPlan: shot })") && app.includes("theirs: shot.his, mine: shot.mine"));
  assert.ok(!app.includes("照这封信里写到的来：\" + clipAtSentence"));
});

test("编曲按句写谱：每句词带自己的旋律，播放时亮到哪句", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const sn = new Function("SCORE_INST", "SCORE_DRUMS", "SCORE_PLAY", "scoreChord", "scoreMidi", cp.slice(cp.indexOf("function scoreNormalize"), cp.indexOf("// 一个音：")) + "; return scoreNormalize;");
  assert.ok(cp.includes('lineMarks.push({ t: st - t0 + ln.at * beat, si, li })') && cp.includes('"data-wk": "scorelyrics"'));
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("每一句的旋律照字来写，原则上一个字一个音") && app.includes('\\"lines\\":[{\\"lyric\\"'));
  assert.strictEqual(typeof sn, "function");
});

test("编曲乐器十七种：中文名齐全，持续音的风琴手风琴弹和弦按长和弦", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const insts = JSON.parse(cp.match(/const SCORE_INST = (\[[^\]]+\]);/)[1]);
  assert.strictEqual(insts.length, 17);
  const zh = cp.match(/const SCORE_INST_ZH = \{([^}]+)\}/)[1];
  insts.forEach(k => assert.ok(new RegExp("\\b" + k + ":").test(zh), k));
  assert.ok(cp.includes('["strings", "pad", "organ", "accordion"].indexOf(cInst) >= 0'));
});

test("试写一封年末的信：存在另一格、不占真信、好呀不记真约定，设置·动 里挂着", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('"x_yearLetterTry"') && app.includes('if (year !== "try") addPact(') && app.includes("tryWrite: async cid =>"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function YearLetterTrySetting()") && cp.includes('yid: { year: "try", cid: c.id }'));

});


test("新年合照：认真拍、不自拍、两身都郑重，拍法跟卡池同一句；照片下看得到想法，能换个想法重拍；歌词里的 \\n 还原成换行", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('if (kind === "photoNew")') && app.includes("stampFrameLine(null)") && app.includes("你自己那身也一样用心"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('"data-wk": "yearletterphotoplan"') && cp.includes('["photoNew", "换个想法重拍"]') && cp.includes('String(it.song.lyrics || "").replace(/\\\\n/g'));
});

test("老信上已经做好的小东西还照样显示（贴成剪报、走造物集小窗）", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("h(HtmlCardBox, { html: ylCssWrap(it.zine), bare: true, ls: it.zineLs") && cp.includes('frame("yearletterreport", "年度小报"'));
});

test("合照底下他的想法默认收着，点「他是怎么想这张的」才展开", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('[planOpen, setPlanOpen] = useState(false)') && cp.includes('it.photoPlan.scene && planOpen ?'));
});

test("新年合照不一定冲着镜头：互动照两个人平时的样子来", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("认真拍不等于两个人摆好姿势看镜头") && app.includes("不一定看镜头："));
});

test("小东西走造物集同一个小窗、同一套好看的写法：点得动、localStorage 不报错", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("GF.appDoc(String(html), { theme: {}, ls: lsAt.current }, 2)") && cp.includes('"data-wk": "htmlcardbareframe"'));
  const gf = fs.readFileSync(path.join(__dirname, "..", "js", "gen-frame.js"), "utf8");
  assert.ok(gf.includes("const design = {") && gf.includes('"好看": "\\n【好看】'));
  const mk = fs.readFileSync(path.join(__dirname, "..", "js", "maker.js"), "utf8");
  assert.ok(mk.includes('g.GenFrame.design["好看"]') && !mk.includes('+ "\\n【好看】'));
});

test("新年合照拍法跟着想法存、重拍沿用；写明不是对镜自拍；距离以拍法为准不跟衣服走", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("if (!shot.frame) { shot = { ...shot, frame: stampFrameLine(null) }") && app.includes("也不是对着镜子的自拍") && app.includes("拍多远以这一句为准"));
});

test("给我造个 app：他先想造什么，走造物集写法写出来挂进造物集，信上留卡片能打开", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('if (kind === "zine" || kind === "app")') && app.includes("M.buildInstruction(") && app.includes("M.newApp(") && app.includes("ylPut(year, cid, { gift: {"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('["app", "给我造个 app", it.gift]') && cp.includes('window.__openSub = { screen: "maker", sub: it.gift.appId }'));
  const mk = fs.readFileSync(path.join(__dirname, "..", "js", "maker.js"), "utf8");
  assert.ok(/g\.Maker = \{[^}]*\bpatchApp\b/.test(mk));
});



test("信上那个 app 的「打开」：看造物集单子认在不在，没载就先载，不把没载当删了", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('(loadJSON("x_makerApps", []) || []).some(x => x && x.id === it.gift.appId)') && cp.includes('if (window.LazyMods && !window.Maker) await window.LazyMods.load("maker")'));
});

test("年度小报坏了：小窗报的错显示在底下，点「让他修一下」只修坏的地方", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('d.fn === "__error" && mine(e.source)') && cp.includes('YL.extra(yid.year, yid.cid, "reportFix", repErr)'));
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('if (kind === "reportFix")') && app.includes("const ylExtra = async (year, cid, kind, note)"));
});

test("小报能存成 .html 文件：手机弹分享面板，不支持的下载", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('"data-part": "file"') && cp.includes('new File([blob], name, { type: "text/html" })') && cp.includes('fileName: "年度小报"'));
});

test("被折成两行的结尾标签（</scrip 换行 t>）放进小窗前接回去", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = cp.indexOf("const htmlTagMend"); const f = new Function(cp.slice(i, cp.indexOf("\n", i)) + ";return htmlTagMend")();
  assert.strictEqual(f("<script>x()</scrip\nt></body>"), "<script>x()</script></body>");
  assert.strictEqual(f("<p>a\nb</p>"), "<p>a\nb</p>");
  assert.ok(cp.includes("const html = htmlTagMend(rawHtml);"));
});

test("年度小报底下能「重做一张」，只重做小报不重写信", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes(`yid.year !== "try" || yid.cid === "__yldemo" ? null : h("button", { type: "button", "data-wk": "yearletterreportredo"`) && cp.includes('onClick: () => { setRepErr(""); go("report"); }'));
});

test("明年想做的事是新想的、不抄未了约定；小报拿信纸颜色当线索、照他的审美挑配色", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.strictEqual(app.split("是你新想的，照你们这一年和 Ta 这个人来想；已经说好还没做的那些 Ta 都知道，不用再列").length - 1, 2);
  assert.ok(!app.includes("从你们真聊到过、真提过、还没做成的事里来"));
  assert.ok(app.includes("小报跟这封信是一套") && app.includes("配色、字体和整页的质感照你自己的审美"));
});

test("年度小报：云上归档的旧聊天拉来一起数；不再给它说好还没做的", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("older = await window.Cloud.chatArchiveGet(c.id)") && app.includes("(older || []).concat(chatsRef.current[c.id] || [])"));
  const i = app.indexOf("const ylStats = (c, year, older) =>"); const seg = app.slice(i, i + 3000);
  assert.ok(!seg.includes("约定\") && e.open"));
});



test("年度小报（他自己写的年终总结）：不给数字，给每个月的事；他的口气、小报版面；试写按真年份；颜色从信纸取；不提秋秋机", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const i = app.indexOf('if (kind === "report")'); const seg = app.slice(i, app.indexOf('if (kind === "zine" || kind === "app")', i));
  assert.ok(seg.includes('year === "try" ? (it.yr') && !seg.includes("gist") && !/instruction:[^\n]*秋秋机/.test(seg));
  assert.ok(seg.includes("写它的人从头到尾是你") && seg.includes("不写条数、天数这类统计") && seg.includes("letterPaper(it.paper || \"cream\")") && seg.includes("GF.design"));
  const j = app.indexOf("const ylStats = (c, year, older) =>"); const st = app.slice(j, app.indexOf("\n  };", j));
  assert.ok(!st.includes("一共聊了") && st.includes(".slice(0, 4)") && st.includes("月：\\n"));
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('["report", "做一张年度小报", it.report]'));
});

test("小报／小东西里记下的东西存在信上：关了再开还在，存的时候不整页重载", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('d.fn !== "save"') && cp.includes('d.args[0] !== "__ls"') && cp.includes("ls: lsAt.current }, 2)") && cp.includes('"reportLs", v)'));
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('keepLs: (year, cid, key, v) =>'));
});

test("年度小报里配他亲手用 SVG 画的小画（至少一张），画风跟情侣空间抽屉同一句", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("const HAND_DRAW_STYLE =") && app.includes("至少一张，画几张你自己定") && app.includes('白底，" + HAND_DRAW_STYLE + "）。'));
});

test("小报里每张画底下一行小字写画的是什么", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("像你随手写在画旁边的一句话，直接写画上的东西，不加编号"));
});

test("年度小报的回忆不复述事情，篇幅花在他自己这边，长短不限", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("不用把事情再讲一遍，一两句点到是哪件就够，篇幅花在你自己这边") && app.includes("想写多长写多长"));
});

test("那个字盖在随信小卡片的角上，没有小卡片才单独盖", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("it.word && !it.keepsake ?") && cp.includes('it.word ? h("div", { "data-wk": "yearletterword", style: { position: "absolute"'));
});

test("年度小报多挑几件、这一年不同时候都要有", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("多挑几件，这一年不同时候的都要有"));
});

test("年度小报：每块有标题不写第几版；做成能左右翻页的", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("不写「第几版」这种编号") && app.includes("一块一页，左右划或者点着翻页"));
});

test("那个字的印章是圆形朱文印：两道圈、年份沿上沿", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('h("path", { id: "ylsealarc-" + yid.cid') && cp.includes("String(it.word).slice(0, 2)"));
});

test("新年动画：零点倒数只放一次、拆封点引线（仪式自己调 open）、信纸展开收起、减弱动态全跳过、设置里能看假信", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function YlMidnight(") && cp.includes("function YlOpening(") && cp.includes("function ylFx(canvas)"));
  assert.ok(cp.includes('saveJSON("x_ylMidnight", n)') && cp.includes("start: openWith || (() => YL.open(c.id, year))"));
  assert.ok(cp.includes('animation: folding ? "ylfold .45s ease-in both" : "ylunfold') && cp.includes("prefers-reduced-motion: reduce"));
  assert.ok(cp.includes("function YlDemoSetting()") && cp.includes('yid.cid !== "__yldemo"'));

});

test("新年动画：信纸夹在封盖和口袋之间；收起落回信封；烟花声能关、点按那一下先认领声音", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function ylEnvArt(o)") && cp.includes("function YlClosing(") && cp.includes("closing ? h(YlClosing"));
  assert.ok(cp.includes("function ylBoom(vol)") && cp.includes('saveJSON("x_ylSound", v)') && cp.includes("function ylAudioUnlock()"));
});

test("烟花声：低闷响拖长、炸开声慢慢暗下去、长混响、噼啪越落越稀", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("ac.createConvolver()") && cp.includes("dur = 4.6") && cp.includes("for (let k = 0; k < 70; k++)"));
});

test("新年动画：没拆封时信纸整张藏在信封里；零点火星落完，信箱里的信封接着从上面落进来", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes('transform: o.letter || "translateY(24px)"') && cp.includes("top: 10, height: 134, zIndex: 1"));
  assert.ok(cp.includes("@keyframes yldrop{") && cp.includes("onLand: () => setLanded(true)") && cp.includes('onLand: () => setStage("box")'));
});

test("设置·动：编曲试听、试写一封撤了；看新年动画接回来", () => {
  const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok(!ui.includes("h(ComposeTrySetting)") && !ui.includes("h(YearLetterTrySetting)") && !ui.includes("h(YlDemoSetting)"));   // 2026-12-30 看新年动画又撤了
});

test("信封换成雪夜深蓝：图都在 assets/yearletter，信封和拆信那只都用", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  for (const f of ["snow.png", "corner-l.png", "stamp.png", "postmark.png", "corner-r.png"]) assert.ok(fs.existsSync(path.join(__dirname, "..", "assets", "yearletter", f)), f);
  const env = cp.slice(cp.indexOf("function YearLetterEnvelope("), cp.indexOf("function YearLetterExtras("));
  assert.ok(env.includes('"assets/yearletter/"') && !env.includes("zodiac"));
  const art = cp.slice(cp.indexOf("function ylEnvArt("), cp.indexOf("function YlClosing("));
  assert.ok(art.includes("assets/yearletter/snow.png"));
});

test("那一年里没聊过的人（一月才新建的）不寄去年的信", () => {
  const app = require("node:fs").readFileSync(require("node:path").resolve(__dirname, "..", "js/app.js"), "utf8");
  const i = app.indexOf("const ylDeliver = (at) => {"), body = app.slice(i, app.indexOf("\n  };", i));
  assert.match(body, /if \(!archived && \(!isFinite\(firstUser\) \|\| ylDate\(firstUser, c\.id\)\.getFullYear\(\) > year\)\) return;/);
  assert.ok(body.indexOf("firstUser") < body.indexOf("changed = true"));
});

test("信纸几款他自己挑：提示词列出 YL_SHEETS、存下 sheet、信纸照 sheet 画", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(/const YL_SHEETS = \[/.test(cp) && cp.includes("const ylSheet = id =>"));
  const w = app.slice(app.indexOf("const ylWrite = async"), app.indexOf("const ylOpen = async"));
  assert.ok(w.includes("YL_SHEETS.map(") && w.includes('\\"sheet\\"') && w.includes("sheet: sheetOk"));
  assert.ok(app.includes("paper: r.paper, sheet: r.sheet,"));
  const sheet = cp.slice(cp.indexOf("function YearLetterSheet("), cp.indexOf("function YearLetterEnvelope("));
  assert.ok(sheet.includes("ylSheet(sheet)") && sheet.includes("backgroundImage: ruleImg"));
  assert.ok(!/h\(YearLetterSheet, \{[^\n]*paper:(?![^\n]*sheet:)/.test(cp));
});

test("零点落下来的小信封也是深蓝金线", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(!cp.includes('ctx.fillStyle = "#f7efe0"') && cp.includes('ctx.fillStyle = "#1d2a4a"'));
});

test("零点那一层：星空和楼顶剪影、烟花双层带金粉、配色不用大红", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const mid = cp.slice(cp.indexOf("function YlMidnight("), cp.indexOf("function ylEnvArt("));
  assert.ok(mid.includes("h(YlStarsSkyline)") && cp.includes("function YlStarsSkyline(") && cp.includes("@keyframes yltwinkle"));
  const fx = cp.slice(cp.indexOf("function ylFx("), cp.indexOf("function YlFxLayer("));
  assert.ok(fx.includes('k: "gl"') && fx.includes('"lighter"') && !fx.includes("#c8424a") && !fx.includes("#f08a7e"));
});

test("开着跨年卡准零点：最后一分半另定钟，零点前 2.4 秒按零点那一刻寄", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const d = app.slice(app.indexOf("const ylDeliver = (at) => {"), app.indexOf("const ylWrite = async"));
  assert.ok(d.includes("const now = Number(at) || Date.now();") && d.includes("ylDate(now, c.id)"));
  assert.ok(d.includes("const ylArmMidnight = () => {") && d.includes("ylDeliver(mid); }, left - 2400);"));
});

test("随信夹着做成吊牌、新年签做成签纸，跟雪夜信封一套", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const ex = cp.slice(cp.indexOf("function YearLetterExtras("), cp.indexOf("function YearLetterBox("));
  assert.ok(ex.includes("clipPath: \"polygon(15px 0") && ex.includes('"新年签"') && ex.includes("assets/yearletter/snow.png"));
});

test("小报、小东西、app 共用一只雪夜框；印章烫金；示例里有小报和 app", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const ex = cp.slice(cp.indexOf("function YearLetterExtras("), cp.indexOf("function YearLetterBox("));
  assert.ok(ex.includes('frame("yearletterreport", "年度小报"') && ex.includes('frame("yearlettergift", "给你造的 app"') && ex.includes('frame("yearletterzine"'));
  assert.ok(ex.includes('"ylsealg-" + yid.cid') && !ex.includes('"#a8323a"'));
  const demo = cp.slice(cp.indexOf("function ylDemoItem("), cp.indexOf("function YlDemoSetting("));
  assert.ok(demo.includes("report:") && demo.includes('appId: "__yldemo_app"'));
});

test("回信：她挑信纸写一封（寄出不改、一封一次），点了才收他的长回信；聊天上下文带上两封", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(app.includes("const ylReply = (year, cid, body, sheet) => {") && app.includes('if (it.herReply) throw new Error("这封已经回过了");'));
  const hr = app.slice(app.indexOf("const ylHisReply = async"), app.indexOf("// 夹着的四样漏了"));
  assert.ok(hr.includes("YL_SHEETS.map(") && hr.includes("hisReply: { title:") && !/maxTokens/.test(hr));
  assert.ok(app.includes("reply: ylReply, hisReply: ylHisReply,") && app.includes("给你回了信】"));
  const ex = cp.slice(cp.indexOf("function YearLetterExtras("), cp.indexOf("function YearLetterBox("));
  assert.ok(ex.includes("h(YlFoldedReply,") && ex.includes("h(YlReplyView, { mine: true") && ex.includes("h(YlReplyComposer,") && ex.includes("YL.hisReply(yid.year, yid.cid)"));
  const rl = cp.slice(cp.indexOf("function YlReplyLetter("), cp.indexOf("function YlReplyComposer("));
  assert.ok(rl.includes("transShow("));
});

test("聊天上下文里年末的信带上夹着的和后来做的：小东西、字、明年的事、签、合照、歌、小报、app", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const i = app.indexOf('m.kind === "yearletter" ? "【你在 '), seg = app.slice(i, i + 4000);
  for (const k of ["yi.keepsake", "yi.word", "yi.plans", "yi.fortune", "yi.photoPlan", "yi.song", "yi.report", "yi.gift", "【这封信里还有】"]) assert.ok(seg.includes(k), k);
});

test("他的回信寄到放纸飞机，不跟收信那套一样", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function YlPlaneArrive(") && cp.includes("@keyframes ylplane{") && cp.includes("setPlane(true)"));
  const pl = cp.slice(cp.indexOf("function YlPlaneArrive("), cp.indexOf("function YlReplyComposer("));
  assert.ok(!pl.includes("ylBoom(") && !pl.includes("YlFxLayer"));
});

test("存图先收起跳过的几块再量高；纸飞机用 rAF 沿曲线飞、不带投影滤镜", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const sv = cp.slice(cp.indexOf("const saveShot = async () => {"), cp.indexOf("const saveShot = async () => {") + 1600);
  assert.ok(sv.includes('querySelectorAll("[data-yl-noshot]")') && sv.includes("height: H0,") && sv.includes("hid.forEach(f => f())"));
  const pl = cp.slice(cp.indexOf("function YlPlaneArrive("), cp.indexOf("function YlReplyComposer("));
  assert.ok(pl.includes("requestAnimationFrame(step)") && !pl.includes("drop-shadow"));
});

test("回信单独一张展开、收好折回原信里变成折好的小信，随时再点开；纸飞机落下直接展开他那张", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function YlReplyView(") && cp.includes("function YlFoldedReply(") && cp.includes('"收好"'));
  assert.ok(cp.includes('onDone: () => { setPlane(false); setView("his"); }'));
});

test("单独展开的回信能存图", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const v = cp.slice(cp.indexOf("function YlReplyView("), cp.indexOf("function YlFoldedReply("));
  assert.ok(v.includes("loadShotLib()") && v.includes("saveImgOriginal") && v.includes('"yearletterreplyshot"'));
});

test("他写回信时也看得到原信里夹的和后来做的", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const hr = app.slice(app.indexOf("const ylHisReply = async"), app.indexOf("// 夹着的四样漏了"));
  assert.ok(hr.includes("【这封信里还有】") && hr.includes("it.keepsake") && hr.includes("it.gift"));
});

test("最后一分半里才打开也能卡准：一打开就看，之后两秒看一回", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("const iv2 = setInterval(ylArmMidnight, 2000); ylArmMidnight();"));
});

test("年末信合照底下能「存这张」，走 saveImgOriginal 存原图", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = cp.indexOf('"yearletterphotosave"'); assert.ok(i > 0 && cp.slice(i, i + 500).includes("saveImgOriginal(ref"));
});

test("年末的信里「他是怎么想这张的」这类按钮字跟着性别走", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const ex = cp.slice(cp.indexOf("function YearLetterExtras("), cp.indexOf("function YearLetterBox("));
  assert.ok(ex.includes("characterText(character, t)"));
  for (const t of ["他是怎么想这张的", "让他编个曲", "让他唱出来", "他唱给你听"]) assert.ok(ex.includes('P("' + t + '")'), t);
  assert.ok(cp.includes('h(YearLetterExtras, { yid, pp, fc, who: who || "TA", character })'));
});

test("烟花不堆成一团：看不见或火花太多时不放新的", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const fx = cp.slice(cp.indexOf("function ylFx("), cp.indexOf("function YlFxLayer("));
  assert.ok(fx.includes("document.hidden) || P.length > 900") && fx.includes("burst(x, y, o) { if (busy()) return;") && fx.includes("rocket(x0, y1, o) { if (busy()) return;"));
});

test("双语的明年想做的事、小东西、签、标题不再被截掉中文那半", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const seg = app.slice(app.indexOf("const ylWrite = async"), app.indexOf("try { window.__yearLetter = {"));
  assert.ok(!/map\(x => String\(x \|\| ""\)\.trim\(\)\.slice\(0, 60\)/.test(seg) && !seg.includes(".trim().slice(0, 30)") && !seg.includes(".trim().slice(0, 12)"));
});

test("写到一半 App 被划掉：重开把「正在落笔」放回封着，点一下重新写", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes('const ylSess = useRef(') && app.includes('items[k].status === "writing") { items[k] = { ...items[k], status: "sealed" }'));
  assert.ok(app.includes('(it.status === "writing" && it.wSess === ylSess.current)) return it;'));
});

test("信只翻了前几段：不交残缺的译文，整封交给翻译键", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = cp.indexOf("const biSplit = x => {"), seg = cp.slice(i, i + 700);
  assert.ok(seg.includes("miss = true") && seg.includes("hit && !miss ?"));
});

test("他的回信也走年末信那套「原文 | 中文」拆法", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("const ylBiSplit = (() => {") && cp.includes("const biSplit = ylBiSplit;"));
  const rl = cp.slice(cp.indexOf("function YlReplyLetter("), cp.indexOf("function YlReplyView("));
  assert.ok(rl.includes("ylBiSplit(v)"));
});

test("群里聊过也寄，写信时带上群里那一年的话", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("const ylGroupsOf = cid =>") && app.includes("ylGroupsOf(c.id).some(g =>"));
  const w = app.slice(app.indexOf("const ylWrite = async"), app.indexOf("const ylOpen = async"));
  assert.ok(w.includes("【这一年你们在群里说过的话（节选）】") && w.includes("(gBlock ? gBlock.trim()"));
});

test("小报的样式漏了 <style> 外壳时包回去", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const i = cp.indexOf("function ylCssWrap"), src = cp.slice(i, cp.indexOf("if (typeof window", i));
  const f = new Function(src + "; return ylCssWrap;")();
  assert.ok(f("<html><head>.a { color: red; }</head><body><div>x</div></body></html>").includes("<style>.a { color: red; }</style>"));
  assert.equal(f("<style>a{}</style><div>x</div>"), "<style>a{}</style><div>x</div>");
  assert.ok(cp.includes("html: ylCssWrap(it.report)"));
});

test("修小报也管显示不对：样式写在 <style> 里、不露代码", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  const i = app.indexOf('if (kind === "reportFix") {'), seg = app.slice(i, i + 1200);
  assert.ok(seg.includes("样式写在 <style> 里，页面上不露出代码和标签") && seg.includes("显示不对"));
});

test("时刻里年末的信能「回放那一晚」：零点、信封、拆封再演一遍，不调用，拆完打开信", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const sk = fs.readFileSync(path.join(__dirname, "..", "js", "shike.js"), "utf8");
  const rp = cp.slice(cp.indexOf("function YlReplay("), cp.indexOf("window.YlReplay = YlReplay"));
  assert.ok(rp.includes("h(YlMidnight,") && rp.includes("openWith: () => new Promise(r => setTimeout(r, 1600))") && !/runProbe|callAI/.test(rp));
  assert.ok(sk.includes('"回放那一晚"') && sk.includes("h(YlReplay, { year: ylPlay.year"));
});

test("新年签：签名长了换成椭圆签牌；签文「原文 | 中文」拆开，竖排只摆原文，中文走翻译键", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  const ex = cp.slice(cp.indexOf("function YearLetterExtras("), cp.indexOf("function YearLetterBox("));
  assert.ok(ex.includes("String(it.fortune.level).length > 3 ?") && ex.includes("ylBiSplit(it.fortune.poem)") && !ex.includes("maxHeight: 300, letterSpacing") && ex.includes("vert ? { fontFamily: fc") && ex.includes('width: "fit-content", minWidth: 168'));
});
