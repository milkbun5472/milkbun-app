const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const map = R("map.js"), app = R("app.js"), trpg = (R("trpg-core.js") + "\n" + R("trpg.js"));
const grab = (src, a, b, cap) => {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  assert.ok(i > 0 && j > i && (!cap || j - i < cap), "抠不出：" + a);
  return src.slice(i, j);
};
const nocomment = s => s.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
const gen = grab(app, "  const genWorld = async (id, name, brief, charIds, done) => {", "  const saveWorld = (");
const wm = grab(map, "  function WorldMap({", "  // 开世界：整页表单");

// ── 地图引擎只有一份 ───────────────────────────────────────────────────────
test("架空地图借跑团那份引擎，不另写一份", () => {
  assert.match(trpg, /window\.TrpgMap = \{ normRegions, mapBuild, mapAdjacent, findNode(, TERRAINS: MAP_TERRAINS, KINDS: MAP_KINDS)? \}/, "跑团那边没把引擎导出来");
  assert.match(wm, /K\.mapBuild\(world\.id, world\.regions/, "架空地图没用共享引擎");
  assert.match(map, /window\.TrpgMap\.mapAdjacent\(built\.edges/, "「从这里可以去」没用共享的连通图");
  // 自己抄一份力导向/团块就是「一层写在两处，第二处没跟上」
  assert.ok(!/forceLayout|chaikinClosed|regionBlob/.test(map), "map.js 自己抄了一份布局算法");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(html.indexOf("js/trpg.js") < html.indexOf("js/map.js"), "trpg.js 必须先于 map.js 加载，否则 TrpgMap 还不存在");
});

// ── 造世界喂什么、不喂什么 ─────────────────────────────────────────────────
// v58.70 这里写的是「一个角色都不喂」。她 2026-08-31 要「导入已有角色喂他们行程
// 人设之类的来生成地图」——所以人设和行程现在是【该喂】的。
// 但当初那条禁令背后的道理没变，只是缩窄了：架空世界是平行时空（同小剧场/同人文/
// 跑团那一档的合法差异），主线那几层——记忆、好感、心情、用户身份——一个字都不喂。
test("造世界只喂人设和行程，主线那几层一个字不喂", () => {
  assert.ok(!/runProbe|ctxFor|buildBundle/.test(nocomment(gen)), "混进了主线上下文（记忆/好感/心情/用户身份都装在那里面）");
  assert.match(gen, /await callAI\(active, sys/, "没有走裸调用");
  assert.match(gen, /^(?![\s\S]*maxTokens:\s*\d)/, "天花板没给满");
  assert.match(gen, /【TA写的设定】/, "没把她写的那段递进去");
  assert.match(gen, /String\(c\.persona \|\| c\.prompt \|\| ""\)\.slice\(0, 2500\)/, "没喂人设");
  assert.match(gen, /worldDayOf\(c\)/, "没喂行程——他每天走过哪几段路,比「他是个什么人」更能决定该长出哪些地方");
  // 一个人都没选的时候，一个字都不该多喂
  assert.match(gen, /cast\.length \? "\\n【要住进这个世界的人】/, "没选人时也会往里塞东西");
});

test("带进来的人要落在图上，名字编错了就不落", () => {
  assert.match(gen, /const c = cast\.find\(y => y\.name === String\(\(x && x\.name\) \|\| ""\)\.trim\(\)\);/, "模型说的人对不回真角色");
  // 图上没有的地点名，永远不许变成一个钉子
  assert.match(gen, /if \(names\[nd\]\) \{ pins\[c\.id\] = nd;/, "地点名编错了还照钉——那就钉在一个不存在的地方上了");
  assert.match(gen, /if \(x\.why\) why\[c\.id\] = String\(x\.why\)\.slice\(0, 60\)/, "没记下他为什么在那儿");
  assert.match(map, /\(world\.why \|\| \{\}\)\[c\.id\] \|\| "就在这儿"/, "地点页上看不见他为什么在这儿");
  assert.match(map, /const \[picked, setPicked\] = useState/, "开世界那一页没法选人");
  assert.match(map, /p\.length >= 8 \? p : \[\.\.\.p, id\]/, "选人没有上限——人设是按 2500 字一份喂的,选二十个就撑爆了");
  assert.match(map, /onGen\(name\.trim\(\), brief\.trim\(\), picked[,)]/, "选了人没递出去");
});

// 她 2026-08-31 点名：跑团不要连上来
// 2026-10-30 v77.015：地形表、地点类型表（TERRAINS / KINDS）也从那边取，是画图用的数据表，不是玩法
test("只借跑团画图那套纯函数，不碰它的玩法", () => {
  const trpgRefs = (map.match(/window\.TrpgMap\.[A-Za-z]+/g) || []).concat(map.match(/K\.[a-zA-Z]+\(/g) || []);
  trpgRefs.forEach(r => assert.ok(/mapBuild|mapAdjacent|normRegions|findNode|TERRAINS|KINDS/.test(r), "从跑团那边借了画图以外的东西：" + r));
  assert.ok(!/window\.TrpgApp|x_trpg|camp\b|stageIdx/.test(map), "架空地图里出现了跑团的玩法/存档");
  assert.ok(!/x_trpg|TrpgApp/.test(gen), "造世界那一枪碰了跑团的东西");
});

test("模型只宣告骨架，坐标一概不存——地图每次现算", () => {
  assert.match(gen, /const regions = K \? K\.normRegions\(d\.regions[,)]/, "骨架没过 normRegions 这道校验");
  assert.match(gen, /if \(!regions\) throw/, "骨架不合格还照写进去");
  const saved = grab(gen, "const next = {", "saveWorlds(", 400);
  // ⚠️别用裸子串查坐标：why: 里就含有 "y:"，会假红
  [/\bx:/, /\by:/, /blob/, /svg/, /dataURL/, /image/].forEach(re =>
    assert.ok(!re.test(saved), "把画出来的东西存盘了：" + re));
  assert.match(saved, /regions/, "没存骨架");
  assert.match(saved, /prompt: brief/, "没留下她写的原文，改一改重画就没了底稿");
});

test("重画：站在没了的地点上的人掉下来，还在的照旧", () => {
  assert.match(gen, /Object\.keys\(\(old && old\.pins\) \|\| \{\}\)\.forEach\(k => \{ if \(names\[old\.pins\[k\]\]\) pins\[k\] = old\.pins\[k\]; \}\)/,
    "重画后旧的钉子没按「这个地点还在不在」筛一遍");
  assert.match(gen, /const wid = id \|\| \("w_" \+ Date\.now\(\)\);/, "重画没沿用同一个世界 id——换 id 等于换一张图");
});

// ── 界面铁律 ──────────────────────────────────────────────────────────────
test("地点页是整页，不是半窗", () => {
  const np = grab(map, "    const nodePage = sel ?", "    return h(\"div\", { className: \"flex-1 flex flex-col\"");
  assert.ok(!/h\(Sheet/.test(np), "地点页用了半窗——见 施工规则/no-half-sheet.md");
  // ⚠️口径改了（v64.03）：整页那几项搬进了共用的 mapSubSkin（三层子页共用一份底，
  //   本来是三行一模一样的平色）。钉的意图没变，只是问它有没有用那一份。
  assert.match(np, /style: mapSubSkin\(t\)/, "没走那份共用的整页底");
  assert.match(map, /position: "fixed", inset: 0, zIndex: 140/, "mapSubSkin 里的整页定位丢了");
  assert.match(np, /flex-1 min-h-0 overflow-y-auto/, "正文不是那一个主滚动容器");
});

test("好友地图这一页用紧凑标题栏，不用 40px 大标题", () => {
  const cm = grab(map, "  function CharMap({", "    const t = useTheme();", 400) + grab(map, "    return h(\"div\", { className: \"h-full flex flex-col\"", "      (mode || \"real\") === \"story\"", 2000);
  // ⚠️原来这一条写的是「不许用 Head」——那是 v61.27 之前的 Head（30px 大标题）。
  //   它早就是紧凑栏了，理由过期，删掉重写：v65.14 起这一页【就该用】共用 Head，
  //   顶栏那几个挂点跟着白得（原来这一页的主题 CSS 抓不到顶栏）。
  assert.match(cm, /h\(Head, \{ zh: "好友地图", onBack: onBack, noLine: true/, "好友地图没走共用顶栏");
  // 安全区归 Head 自己吃了（组件里那一处 safeTop(8)），这一页不再另写一份
  // 字号也归 Head 那一处管（15.5）——各页各写一份的话，改标尺就得改九十遍
});

// ── 画出来的东西读得清 ────────────────────────────────────────────────────
test("区域名挂在团块上边缘，不压在中心那个节点上", () => {
  const lbl = grab(map, "          built.regions.map(function (r) {\n            // 区域名", "          built.roads.map", 1200);
  assert.match(lbl, /Math\.min\.apply\(null, ys\)/, "没从团块路径里抠出上边缘，又会压在首府节点上");
  assert.match(lbl, /paintOrder: "stroke"/, "没描边，压在色块上读不清");
});

test("视口按画出来的内容收紧，不按 360×620 的画布收", () => {
  const fit = grab(map, "    const fit = (function () {", "    const V = vb || fit;", 1600);
  assert.match(fit, /built\.regions\.forEach/, "没量区域");
  assert.match(fit, /built\.nodes\.forEach/, "没量节点——名字会被切掉");
  assert.match(wm, /const V = vb \|\| fit;/, "默认视口不是内容框");
  assert.match(wm, /Math\.max\(fit\.w \/ 6, Math\.min\(fit\.w, v\.w\)\)/, "缩放没夹住,能拖出画外");
});

test("钉人：存的是地点名，谁在哪儿画在那个点旁边", () => {
  const pin = grab(app, "  const pinWorld = (wid, charId, node) =>", "  const genAnonMe", 700);
  assert.match(pin, /if \(node\) pins\[charId\] = node; else delete pins\[charId\];/, "取消钉住没把这一栏删掉");
  // v58.78 起画的是【此刻】的位置（行程指到哪儿就在哪儿），不是那颗死钉子
  assert.match(wm, /const n = where\[c\.id\] && where\[c\.id\]\.node; if \(n\) \(atNode\[n\] = atNode\[n\] \|\| \[\]\)\.push\(c\)/, "没把人归到各自的地点上");
  // 按钮改的是【落脚点】，不是此刻位置——所以判据要看那颗钉子，不看人此刻在哪儿。
  // 照 here 判的话，一个只是路过这儿的人会显示成「挪走」，按下去却什么也没挪掉。
  assert.match(wm, /\(pins\[c\.id\] === sel\.name\) \? "挪走" : "钉过来"/, "地点页上不能把人挪走,或者按的是此刻位置");
});
