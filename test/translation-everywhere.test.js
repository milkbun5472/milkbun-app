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
  // 例："xxx.js item.text" —— 写清为什么不是写给她看的字
]);
test("出屏：像是人写的字一律过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE.exec(s))) { if (SYS.has(m[2])) continue; const k = f + " " + m[1]; if (!ALLOW.has(k)) raw.push(k + "（第 " + s.slice(0, m.index).split("\n").length + " 行）"); }
  }
  assert.deepStrictEqual(raw, [], "这几处直接把字塞进卡片、没过翻译出口：是写给她看的就套 transShow，不是就加进 ALLOW 写清为什么");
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
// 她 2026-11-29 留灯截图「这个又漏了」：TA 的话先当参数传进画卡片的小函数（lamp(on, who, L.ta.say)），
//   进去以后叫 sub、text、note……再直接塞进 h()。上面两道只认 x.字段，这一种看不见。函数里那一头也守：这几个名字直接当孩子的，一律过 transShow
const RE3 = /\}\s*\}\s*,\s*(text|note|say|sub|line|body|content|caption|msg|reply|quote|desc|said|words|answer|letter|message|summary|story|comment|why|reason|poem|thought|verdict|review|tip|hint|blurb|excerpt|snippet)\s*\)/g;
test("出屏：传进小函数再画的（sub／text／note……）也要过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE3.exec(s))) raw.push(f + " " + m[1] + "（第 " + s.slice(0, m.index).split("\n").length + " 行）");
  }
  assert.deepStrictEqual(raw, [], "改成 transShow(那个变量)");
});
// 她 2026-11-29「你去全部看一遍收成公共的」：自己劈、自己挂「译」、自己调翻译的那几份（邮票剧情、今天的信、星座签）都收进 transShow 了。
//   以后也只许这一条路：界面文件里不许再自己调 translateToZh、不许再自己画一颗「译」
test("翻译只有一条出屏的路：transShow／TransText", () => {
  const OK = new Set(["engine.js", "components.js", "app.js"]);   // engine：翻译本体；components：TransText 本体；app：发消息那一刻补粤语译文（写进数据，不出屏）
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
