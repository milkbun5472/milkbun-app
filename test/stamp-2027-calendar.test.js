// 2027 全年限时池（她 2026-10-27 定的表，2026-12-26 一起写）：一期接一期不断档、不重叠；节日放在当年那天落的格子里
const test = require("node:test"), assert = require("node:assert"), path = require("path");
global.window = {}; global.loadJSON = () => null; global.saveJSON = () => {};
require(path.join(__dirname, "..", "js", "stamps-core.js"));
const L = window.StampsCore.LIMITED;
test("2027 一期接一期，每期都写全", () => {
  for (let i = 1; i < L.length; i++) assert.equal(L[i - 1].to, L[i].from, L[i - 1].id + " → " + L[i].id + " 断档或重叠");
  assert.equal(L[L.length - 1].to, "2028-01-01T00:00:00+08:00");
  L.forEach(x => ["line", "look", "hook", "stamp", "rolls"].forEach(k => assert.ok(x[k] && (k !== "rolls" || x.rolls.length), x.id + " 缺 " + k)));
});
test("她那张表的主题都在对的格子里；节日落在当年的日子", () => {
  const at = d => L.find(x => Date.parse(x.from) <= Date.parse(d) && Date.parse(d) < Date.parse(x.to));
  [["2027-02-20", "马戏团"], ["2027-03-20", "平安"], ["2027-04-20", "雨季"], ["2027-05-05", "远行"], ["2027-06-20", "毕业季"], ["2027-07-05", "海边"],
   ["2027-07-20", "夏夜祭典"], ["2027-08-20", "赛车"], ["2027-09-20", "魔法大陆"], ["2027-10-05", "赛博朋克"], ["2027-11-20", "初雪"], ["2027-12-05", "少年时"],
   ["2027-02-14", "情人节"], ["2027-03-14", "白色情人节"], ["2027-04-01", "愚人节"], ["2027-05-20", "520"], ["2027-06-09", "端午"], ["2027-08-08", "七夕"], ["2027-09-15", "中秋"],
   ["2027-10-31", "万圣夜"], ["2027-11-10", "万圣夜"], ["2027-12-25", "圣诞"]].forEach(([d, n]) => assert.equal((at(d + "T12:00:00+08:00") || {}).name, n, d));
});
test("少年时那期：俩人都是少年，只到少年时那种干净的程度", () => { const x = L.find(e => e.id === "youth27"); assert.ok(x.line.includes("你们俩都回到十几岁") && x.line.includes("不写身体上的暧昧") && x.look.includes("你们俩都是十几岁的少年")); });
test("年前：文字补年味和那一身，海报上有灯笼、窗花、福", () => {
  const x = L.find(e => e.id === "spring27");
  assert.ok(!x.line.includes("不把常见的年货意象直接套进来") && !x.look.includes("不靠堆道具") && x.fit && x.rolls.includes("赶路回家"));
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf("cny ? (() => {"), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('lantern("lan1"') && seg.includes('lantern("lan2"') && seg.includes('key: "chuang"') && seg.includes('"福"'));
});
test("情人节海报：飘的心形、缎带结、玫瑰", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "valentine" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('heart("h1"') && seg.includes('key: "letter"') && seg.includes('key: "rose"') && !seg.includes('"#e8607a"'));
});
test("2027 起的场合里没有「照常上班」那一格", () => {
  L.filter(x => x.from >= "2027-01-01").forEach(x => assert.ok(!x.rolls.some(r => r.includes("上班")), x.id));
});
test("马戏团海报：旗子、帐篷、小星", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "circus" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "flags"') && seg.includes('key: "tent"') && seg.includes('"cs" + i'));
});
test("马戏团：重点是马戏团风的画面，不写幕后干活、不写巡演赶路", () => {
  const x = L.find(e => e.id === "circus27");
  assert.ok(!x.line.includes("故事放轻") && x.line.includes("从马戏团里这一刻你们俩之间真会发生的事找故事") && x.fit.includes("台上表演的那一身行头"));
  assert.ok(!/幕后|搭台|赶路/.test(x.line + x.fit + x.rolls.join("")));
});
test("白色情人节海报：实心渐变的白缎带、糖、柔光（不跟情人节同一种细线）", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "whiteday" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "gift"') && !seg.includes('key: "ribbon"') && seg.includes('candy("c1"') && !seg.includes('key: "sprig"'));
});
test("平安海报：右边一列和歌短册、底边青海波、飘的樱瓣；文字里不写帘子", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "heian" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('strip("t1"') && seg.includes('key: "wave"') && seg.includes('petal("s1"'));
  const x = L.find(e => e.id === "heian27"); assert.ok(!/帘/.test(x.line + x.look + x.rolls.join("")));
});
test("愚人节海报：抛起来落下的扑克牌、一个大问号", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "aprilfool" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('card("c1"') && seg.includes('key: "q"'));
});
test("雨季海报：满幅斜雨、积水涟漪、淌下的水珠；补了衣服", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "rain" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('"r" + i') && seg.includes('ripple("p1"') && seg.includes('bead("b1"'));
  assert.ok(L.find(e => e.id === "rain27").fit);
});
test("远行海报：旧地图经纬线、虚线航线上飞的小飞机、两枚出入境章", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "travel" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "map"') && seg.includes('animateMotion') && seg.includes('seal("s1"'));
});
test("限时池每张掷一个距离：大多看得清脸也看得见那一身，偶尔近或远；不贴脸自拍", () => {
  const app = require("fs").readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.ok(app.includes("const stampFrameLine = lim =>") && app.includes("+ (lim.themeLook || \"\") + stampFrameLine(lim)"));
  assert.ok(app.includes("不是贴着脸的自拍，也不是远得看不清脸的全身照"));
});
test("520 海报：心电线跳成一颗心、对话气泡 520、正在输入", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "520" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "pulse"') && seg.includes('key: "bubble"') && seg.includes('key: "typing"'));
});
test("端午海报：江水、划过的龙舟、五彩香囊；补了衣服", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "duanwu" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "river"') && seg.includes('key: "boat"') && seg.includes('key: "sachet"'));
  assert.ok(L.find(e => e.id === "duanwu27").fit);
});
test("毕业季海报：抛起来的学士帽、系丝带的证书、纸屑", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "grad" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('cap("c1"') && seg.includes('key: "diploma"') && seg.includes('"cf" + i'));
});
test("海边海报：三层浪、水面碎光、贝壳和海星", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "sea" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('wave("w1"') && seg.includes('glint("g1"') && seg.includes('key: "shell"') && seg.includes('key: "star"'));
});
test("夏夜祭典海报：上沿一串灯笼、实心彩色烟花、萤火虫", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "matsuri" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('lamp("l1"') && seg.includes('burst("b1"') && seg.includes('fly("f1"'));
});
test("七夕海报：斜铺的银河、两岸两颗亮星、飞过的喜鹊；场合不定死", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "qixi" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "band"') && seg.includes('star("s1"') && seg.includes('bird("m1"'));
  assert.ok(!L.find(e => e.id === "qixi27").rolls.includes("节前在准备"));
});
test("赛车海报：速度线、方格旗、起跑灯、终点格子线", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "racing" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "checker"') && seg.includes('key: "flag"') && seg.includes('key: "lights"') && seg.includes('"sp" + i'));
});
test("中秋海报：大满月、飘过的薄云、升起的孔明灯；场合不定死、补了衣服", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "midautumn" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "moon"') && seg.includes('key: "cloud"') && seg.includes('lantern("l1"'));
  const x = L.find(e => e.id === "midautumn27"); assert.ok(x.fit && !x.rolls.includes("节前在准备"));
});
test("魔法大陆海报：转着的魔法阵、螺旋飘的光团、翻开的书", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "magic" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "circle"') && seg.includes('orb("o1"') && seg.includes('key: "book"'));
});
test("赛博朋克海报：扫描线、霓虹竖招牌、信号故障、城市楼影", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "cyber" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "scan"') && seg.includes('key: "sign"') && seg.includes('key: "glitch"') && seg.includes('key: "sky"'));
});
test("万圣夜 2027 跟今年不一样：同一个 series，海报换成古堡的夜（紫月、古堡、幽灵、蜡烛）", () => {
  const x = L.find(e => e.id === "halloween27"); assert.equal(x.series, "halloween"); assert.equal(x.deco, "halloween27");
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "halloween27" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "castle"') && seg.includes('ghost("g1"') && seg.includes('candle("c1"'));
});

test("万圣夜 2027：他本来就是怪物，这一晚不用藏（不是扮装）", () => {
  const x = L.find(e => e.id === "halloween27");
  assert.ok(x.line.includes("你本来就是一个怪物") && x.fit.includes("不是变装服") && x.hook.includes("光明正大"));
});
test("初雪海报：大的六角雪花、底边薄雪、雾玻璃上画的小心；补了衣服", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "firstsnow" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('flake("f1"') && seg.includes('key: "drift"') && seg.includes('key: "fog"'));
  assert.ok(L.find(e => e.id === "firstsnow27").fit);
});
test("少年时海报：课本横格、页边红线、相合伞、纸飞机、小纸条", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "youth" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('key: "lines"') && seg.includes('key: "umb"') && seg.includes('key: "plane"') && seg.includes('key: "note"'));
});
test("圣诞 2027 跟今年不一样：同 series，海报换成酒红底挂饰、小暖灯、亮片", () => {
  const x = L.find(e => e.id === "xmas27"); assert.equal(x.series, "xmas"); assert.equal(x.deco, "xmas27");
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf('cur.lim.deco === "xmas27" ?'), src.indexOf("fall ? [leaf("));
  assert.ok(seg.includes('bauble("o1"') && seg.includes('"lb" + i') && seg.includes('"sk" + i'));
});

test("圣诞 2027：每张一件只在这一晚才会发生的奇迹", () => {
  const x = L.find(e => e.id === "xmas27");
  assert.ok(x.line.includes("最可能发生奇迹的一晚") && x.hook.includes("奇迹"));
});
test("新年海报：翻页日历 31→1、2026 淡出 2027 亮起、细线金烟火", () => {
  const src = require("fs").readFileSync(path.join(__dirname, "..", "js", "stamps.js"), "utf8");
  const seg = src.slice(src.indexOf("nyr ? (() => {"), src.indexOf("// 年前（她 2026-12-26"));
  assert.ok(seg.includes('key: "cal"') && seg.includes('key: "years"') && seg.includes('fw("f1"'));
});

test("新年海报的翻页日历：31 那页时写 DEC，翻到 1 才是 JAN", () => {
  const s = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "stamps.js"), "utf8");
  assert.ok(s.includes('animation: "stCalA 6s ease-in-out infinite" } }, "DEC")') && s.includes("@keyframes stCalB{"));
});

test("新年池：生图那句点明公历跨年、春节那套不出现；故事有过节气氛；衣服是精心打扮的", () => {
  const C = require("../js/stamps-core.js"); const p = (C.LIMITED || (C.StampsCore || {}).LIMITED || []).find(x => x.id === "newyear27") || null;
  const s = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "stamps-core.js"), "utf8");
  assert.ok(s.includes("春节的灯笼、春联、福字、窗花不出现") && s.includes("写的是带着新年气氛的那一刻") && s.includes("一眼看得出是过节才穿的，不是平常那几件") && s.includes("每张都在有新年气氛的地方或时刻"));
});

test("新年池衣服：给生图几样画得出的过节感（颜色、质感、小配饰）", () => {
  const s = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "stamps-core.js"), "utf8");
  assert.ok(s.includes("颜色比平时亮或深一档") && s.includes("衣料有一点质感") && s.includes("这些只是举例，照这个人来：挑一两样合他的，也可以都不用"));
});
