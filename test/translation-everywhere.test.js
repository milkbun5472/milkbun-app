// 以后新功能都要记得带上翻译（她 2026-11-29 又问「我们说好的那里也有译文吗」：约定那一句 .about 漏了，字段名单补上 about/quote/said/words/answer/plea/comment）
// 以后新功能都要记得带上翻译（她 2026-11-29：「我已经来来回回无数次让你把所有翻译都接上了 但是每次都会有漏」「加个测试」）
//
// 守两头：
//   ① 写字那头：角色亲口写的推演（runProbe 的 voice 系列）自动加「原文 | 中文」那条（probeBiLine），规矩按「写给她看的」判、不点名字段
//   ② 出屏那头：卡片里把一段「像是人写的字」（.text/.note/.say/.letter/.reply/.content/.caption/.message/.summary/.why/.line……）
//      直接塞进 h("div"…) 当孩子的，一律要套公共出口 transShow（外语带译文、中文原样、老数据挂「译」）。
//   新加一处没套的，这条就红：是角色／别人写给她看的字 → 套 transShow；真不是（数字、id、系统自己的标签）→ 写进下面 ALLOW 并写清为什么。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "js");
// 她 2026-11-29「怎么又漏」：按字段名点名的办法永远点不全，改成反过来——凡是直接塞进卡片的 x.字段 一律要过 transShow，
//   只有下面 SYS 里这些「系统字段」（名字、标签、数字、时间、id、图标……）放行。新字段默认就得带翻译。
const SYS = new Set("name label zh _zh en id emoji icon time t n g s k l r v a length duration price kcal score number date eta unit code symbol glyph rarity model kind category badge mark level days progress value children error err saveError voteError charName authorName who from by artist genre style pos day dow avatar avatarEmoji chIcon seal face sign state meta slug tag cardTag affinityLabel backLabel goLabel eyebrow species terrain location place where when with for char his full raw origText current board sales shop meal item task prompt winner keyword topic tone ambient cond CLOUD_SETUP_SQL".split(" "));
const RE = /\}\s*\}\s*,\s*((?:[a-zA-Z_$][\w$]*\.)+([a-zA-Z_$][\w$]*))(?:\s*\|\|\s*"[^"]*")?\s*\)/g;
// 不走 transShow 的几处（给自定义组件当参数、不是直接出屏的那几格）：文件 + 表达式
const ALLOW = new Set([
  // 云端超时那条给她整段复制的 SQL
  "screens-ui.js window.CLOUD_TIMEOUT_SQL",
  // 秋秋试穿那条上的改动标题：秋秋自己起的中文标签，不是角色写给她看的话（2026-12-24）
  "assistant.js tr.title",
  // 别册「只用我挑的」那张单子里的世界书条目名：她自己起的名字，不是谁写给她看的字（2026-12-23）
  "biece.js e.title",
  // 月度回顾考场柱上的百分数（2026-12-17）
  "study.js x.pct",
  // 查词结果里的读音（音标、假名、拼音）：照原样念的，不该翻（2026-12-17）
  "study.js look.r.reading",
  // 花札卡的日文月名（如「睦月」）：游戏自带的固定资料，不是谁写给她看的字，旁边已有中文月名（2026-12-09）
  "games.js mo.jp",
  // 衣柜平铺排序时那一组的组名：只会是「最近挂的在前／最常穿的在前」两个系统标签（2026-12-07）
  "screens-ui.js g.occasion",
  // 歌名：歌本身的名字，不是谁写给她看的字；英文歌名旁边冒一颗「译」反倒奇怪（2026-12-02）
  "components.js song.title",    // 迷你播放器上正在放的那首
  "components.js music.title",   // 聊天里那张歌曲卡
  // 进画／入书共用一页，页面上的固定说法放进了配置（PAINT_CFG / BOOK_CFG）：是界面自己的标签，不是谁写给她看的字（2026-12-04）
  "camera-story.js C.outTab", "camera-story.js C.wrapT", "camera-story.js C.heroK", "camera-story.js C.heroT", "camera-story.js C.cost", "camera-story.js C.doneT",
  // 一张接一张那几个玩法共用一页，固定说法放在 SERIES_UI 里：界面自己的标签（2026-12-04）
  "camera-story.js U.listT", "camera-story.js U.sideZh", "camera-story.js U.wrapT", "camera-story.js U.heroK", "camera-story.js U.heroT",
  // 例："xxx.js item.text" —— 写清为什么不是写给她看的字
  // 桌面装饰上的照片说明是她自己写的，原样摆、不挂翻译（她 2026-12-01「我自己写的英文为啥也有译文 去掉吧」）
  "components.js caption",
]);
test("出屏：像是人写的字一律过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE.exec(s))) { if (SYS.has(m[2])) continue; const k = f + " " + m[1]; if (!ALLOW.has(k)) raw.push(k + "（第 " + s.slice(0, m.index).split("\n").length + " 行）"); }
  }
  assert.deepStrictEqual(raw, [], "这几处直接把字塞进卡片、没过翻译出口：是写给她看的就套 transShow，不是就加进 ALLOW 写清为什么");
});
// 另一种写法也要拦（她 2026-12-16「为什么说了几百次要全部挂上翻译还是能漏」）：上面那条只认 `} }, x.字段)`，
//   `{ key: k }, x.字段)`、`...}) },\n x.字段 || "—")` 这种一个花括号的写法扫不到——周刊回答、吵架立场牌就是这么漏的。
//   合并样式的 Object.assign({…}, sk.shell) 不是出屏的字，自动跳过；剩下真不是写给她看的，写进 ALLOW2 并写清为什么
const ALLOW2 = new Set([
  "screens-ui.js window.CLOUD_TIMEOUT_SQL",   // 给她整段复制的 SQL
  "nest.js r.note",             // 小窝上传时系统报的「几张、几个字」
  "assistant.js tr.title",      // 秋秋试穿那条上的改动标题（秋秋自己起的中文标签）
  "study.js x.pct",            // 月度回顾的百分数
  "study.js look.r.reading",    // 查词的读音：音标/假名/拼音，原样
  "components.js m.replyTo",     // 引用条：被引用的那条原话自己有译文，引用条只摆原样
  "components.js m.senderName",  // 群里发言人的名字
  "nest.js d.link",              // 小窝里的链接地址
  "read.js x.a.quote",           // 书里划的那一句：书的原文，翻译走书自己那套
  "char-day.js stage.title",     // <option> 里放不了按钮，下拉框选项只能是字
  "netroom.js gp.body",          // 整块界面元素，不是字
  "style-lab.js c.hint", "style-lab.js m.hint",   // 文风台自己写的提示语
  "biece.js t.ink",              // 样式里的颜色，不是字
  "netroom.js part.before",      // 传给写记忆那个函数的参数，不出屏
  "fanfic.js r.author",          // 同人文作者名
  "ledger.js props.submitLabel", // 记账提交键自己的字
  "components.js document.body", // 新年动画把烟花那层挂到 body 上（createPortal 的第二个参数），不是字
]);
const RE3 = /\}\s*\)?\s*,\s*((?:[a-zA-Z_$][\w$]*\.)+([a-zA-Z_$][\w$]*))(?:\s*\|\|\s*"[^"]*")?\s*\)/g;
test("出屏：一个花括号那种写法（{ key }, x.字段）也要过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE3.exec(s))) {
      if (SYS.has(m[2]) || ALLOW.has(f + " " + m[1]) || ALLOW2.has(f + " " + m[1])) continue;
      const pre = s.slice(Math.max(0, m.index - 1000), m.index);   // 样式那一大串可能很长，往回看远一点才看得到 h("
      if (pre.indexOf('h("') < 0 && pre.indexOf("createElement(") < 0) continue;            // 不在画界面
      { const k = pre.lastIndexOf("Object.assign("), seg = k < 0 ? "" : pre.slice(k);       // 还在 Object.assign( … 的括号里＝在合并样式，不是出屏的字
        if (k >= 0 && (seg.split("(").length - seg.split(")").length) > 0) continue; }
      raw.push(f + " " + m[1] + "（第 " + s.slice(0, m.index).split("\n").length + " 行）");
    }
  }
  assert.deepStrictEqual(raw, [], "这几处直接把字塞进卡片、没过翻译出口：是写给她看的就套 transShow，不是就加进 ALLOW2 写清为什么");
});
// 前面挂一截标签再拼上去的（「批：」+ x.text、「「」+ x.note + 「」」）也算：标签照写，那一截过 transShow
const RE2 = /\} \}, "[^"]{0,12}" \+ ((?:[\w$]+\.)+(?:text|note|say|letter|reply|content|caption|message|summary|why|line|ask|wager|reason|what|secret|story|body|about|quote|said|words|answer|plea|comment))\b(?![.\w(])/g;
test("出屏：「标签 + 人写的字」那种拼法也要过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE2.exec(s))) if (!ALLOW.has(f + " " + m[1])) raw.push(f + " " + m[1] + "（第 " + s.slice(0, m.index).split("\n").length + " 行）");
  }
  assert.deepStrictEqual(raw, [], "改成 \"标签\", transShow(那一截)");
});
test("写字：角色亲口写的推演自动带双语规矩；规矩按「写给她看的」判", () => {
  const eng = fs.readFileSync(path.join(dir, "engine.js"), "utf8");
  assert.match(eng, /function probeBiLine\(char, probe\)/);
  assert.match(eng, /probeBiLine\(ctx\.char, probe\)/);   // 推演那一类也接（她 2026-11-30 钱包流水），不是角色的（notRoleplay）不接
  assert.match(eng, /凡是 TA 亲手写、会摆到她眼前的文字】都算/);
});
// 她 2026-11-29「你去全部看一遍收成公共的」：自己劈、自己挂「译」、自己调翻译的那几份（邮票剧情、今天的信、星座签）都收进 transShow 了。
//   以后也只许这一条路：界面文件里不许再自己调 translateToZh、不许再自己画一颗「译」
test("翻译只有一条出屏的路：transShow／TransText", () => {
  const OK = new Set(["engine.js", "components.js", "app.js", "read.js", "gen-frame.js"]);   // gen-frame：造物集的小窗隔离着，用不了 transShow，自己画那颗「译」；挂不挂、译文从哪来仍走公共那份（maker-zh.js）。 engine：翻译本体；components：TransText 本体；app：发消息那一刻补粤语译文（写进数据，不出屏）；read：划线收成闪卡时把中文意思写进卡背面（写进数据，不出屏）
  const own = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    if (OK.has(f)) continue;
    const s = fs.readFileSync(path.join(dir, f), "utf8");
    if (/translateToZh\(/.test(s)) own.push(f + " 自己调 translateToZh");
    if (/["'>]译["'<]/.test(s)) own.push(f + " 自己画「译」");
  }
  assert.deepStrictEqual(own, [], "改成 transShow(文字)，别另写一份翻译显示");
});
test("推演那一类（钱包、网购单）也带双语规矩；钱包页出屏走 transShow", () => {
  const eng = fs.readFileSync(path.join(dir, "engine.js"), "utf8");
  const i = eng.indexOf("function probeBiLine("), b = eng.slice(i, i + 1500);
  assert.doesNotMatch(b, /if \(!\(probe\.voice \|\| probe\.voiceThought \|\| probe\.voiceScene\)\) return ""/);
  assert.match(eng, /ctx\.notRoleplay \? "" : probeBiLine\(ctx\.char, probe\)/);
  const ui = fs.readFileSync(path.join(dir, "screens-ui.js"), "utf8"), j = ui.indexOf("function CharWallet("), w = ui.slice(j, ui.indexOf("\nfunction ", j + 10));
  assert.ok((w.match(/transShow\(/g) || []).length >= 7);
});
// 第三种漏法（2026-12-23 一轮扫出 17 处）：「「」+ x.字段 + 「」」拼成一串字塞进去，字段整个没过 transShow。
//   字段名像是人写的话（下面这串）就要拆开写成 "「", transShow(x.字段), "」"
const CAT_RE = /\}\s*\}\s*,\s*"[^"]{0,30}"\s*\+\s*((?:[a-zA-Z_$][\w$]*\.)+(tagline|wrongText|sign|wakeLine|editorNote|action|act|react|desc|note|remark|reason|say|thought|said|plea|quote|caption|comment|summary|gist)\b)/g;
const CAT_ALLOW = new Set([
  "screens-ui.js c.remark",   // 她给角色起的备注名，不是谁写给她看的话
]);
test("出屏：「」拼字段的写法也要过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js") && x !== "assistant-manual.js")) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = CAT_RE.exec(s))) { const k = f + " " + m[1]; if (!CAT_ALLOW.has(k)) raw.push(k + "（第 " + s.slice(0, m.index).split("\n").length + " 行）"); }
  }
  assert.deepStrictEqual(raw, [], "拆开写成 \"「\", transShow(x.字段), \"」\"；真不是人写的话就加进 CAT_ALLOW 写清为什么");
});
