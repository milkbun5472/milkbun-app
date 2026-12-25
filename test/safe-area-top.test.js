const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const JSDIR = path.join(__dirname, "..", "js");
const read = f => fs.readFileSync(path.join(JSDIR, f), "utf8");
const app = read("app.js"), comp = read("components.js"), eng = read("engine.js");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const SRC = fs.readdirSync(JSDIR).filter(f => f.endsWith(".js")).map(f => [f, read(f)]);

// v56.58 把这套拆了，主屏当场散架（施工规则/home-screen-layout.md）。这几条是那次的封条。
test("100vh 那一套原封不动——这是底部白边的最终解法", () => {
  assert.match(html, /html, body, #root \{ height: 100vh;/, "壳子的 100vh 没了");
  assert.match(html, /html, body \{ width: 100%; height: 100vh; overflow: hidden;/);
  assert.match(app, /height: "100vh"/, "app 外壳的 100vh 没了");
  assert.match(comp, /height: "100vh", \/\/ 保持 100vh（底部白边最终解法，勿改成 100%\/dvh）/, "Home 的 100vh 没了");
  // 只看真赋值：注释里那句「不用 100dvh」是说明，不是用法
  [app, comp].forEach(s => assert.doesNotMatch(s, /[:=]\s*["']?\d+dvh/, "不许真的用上 dvh"));
  // index.html 里唯一许可的一处 dvh：设置里那个默认关的「跟着地址栏走」，
  // 挂在 html.vp-follow 上、且被 display-mode: standalone 的媒体查询排掉（test/viewport-follow.test.js 守它的细节）。
  // 默认那几行照旧是 100vh——上面四条断言管着，这一条只管「别有第二处 dvh 溜进来」。
  const dvhLines = html.split("\n").filter(l => /[:=]\s*["']?\d+dvh/.test(l));
  assert.equal(dvhLines.length, 1, "index.html 里的 dvh 不止许可的那一处");
  assert.match(dvhLines[0], /html\.vp-follow/, "那处 dvh 没挂在开关的类名上");
});

test("主屏仍旧留着根节点那条空带，壁纸照旧铺在根节点上", () => {
  assert.match(app, /const _safeTop = \{ height: screen === "home" \? "env\(safe-area-inset-top\)" : 0 \};/,
    "主屏那条空带的条件被改了");
  const i = app.indexOf('background: screen === "home"');
  const root = app.slice(i, app.indexOf('height: "100vh"', i));
  assert.ok(i > 0 && root.length < 700, "抠不出根节点那段底");
  assert.match(root, /center\/cover no-repeat url\(/, "主屏壁纸不再铺在根节点上");
  assert.match(root, /HOME_PAPER_BG/, "没壁纸那块底也得画在根节点上——不然刘海那条带子接不上（v58.48）");
  const home = comp.slice(comp.indexOf('className: "flex flex-col relative"'), comp.indexOf("overflow-hidden pt-3"));
  assert.match(home, /background: "transparent"/, "Home 得是透明的，让根节点那层透上来");
  assert.ok(!/gradient/.test(home), "Home 又自己画了一层底");
  assert.doesNotMatch(comp, /overflow-hidden pt-3 flex flex-col".*\n.*paddingTop/, "Home 内容区不许再补 paddingTop");
});

// 白带的成因：空带和顶栏是两个元素、两层 backdrop-filter，交界处必然留一道亮线。
// 做法：压根没有那条空带，顶栏自己吃掉刘海。
test("只留一把尺子 safeTop，别一处一处手写 calc", () => {
  assert.match(eng, /function safeTop\(px\)/, "safeTop 没了");
  assert.match(eng, /env\(safe-area-inset-top, 0px\)/, "要带 0px 兜底：非 PWA 打开时这个变量是空的");
});

// v56.63 的普查只问「这个组件里出现过 Head 没有」，于是漏了一整类：
// 某个分支（列表页／空状态）用 Head，真正显示的那个分支自己写顶栏。
// 查手机、行程、日记、随身全是这个形状，她 2026-08-27 撞到查手机那页顶栏钻进刘海里。
// 改成【逐个顶栏】查：所有 shrink-0 + pt-N 的 className，附近没有 safeTop 的一律报出来；
// 确实不是顶栏的写进 INNER 里，连理由一起。
const INNER = {
  "components.js|shrink-0 flex items-center justify-between px-2 pt-1 pb-1": "日历月视图里的月份切换行，上面还有日历自己的顶栏",
  "components.js|flex justify-center gap-1.5 pt-2 shrink-0": "主屏页码点——主屏不许动",
  // v63.69：左右留白从 tailwind 的 px-4 挪进 style（跟组件那一排共用 HOME_PAD_X），
  // 所以 className 少了 px-4。它还是主屏 dock 区，还是不该动。
  "components.js|relative shrink-0 pt-1": "主屏 dock 区——主屏不许动",
  "components.js|shrink-0 pt-10 pb-3 flex flex-col items-center": "通话浮层内部；外壳自己已经让开了刘海",
  "components.js|shrink-0 px-5 pt-5 pb-3 flex items-center gap-3": "通话记录浮层内部；外壳自己已经让开了刘海",
  "components.js|active:opacity-50 shrink-0 pt-0.5": "记录行里的删除按钮，不是顶栏",
  "components.js|active:opacity-60 shrink-0 pt-0.5": "记录行里的「导出这一场」，跟它旁边那颗删除同一行，不是顶栏",
  "codex.js|px-5 pt-2 pb-3 shrink-0": "搜索框那一行，上面还有 Head",
  "vps-codex.js|px-4 pt-2 shrink-0": "底部输入行，让的是下边",
  "phone-ui.js|shrink-0 flex items-center gap-3 px-5 pt-6 pb-4": "接在 Head 底下的一行，不是顶栏（2026-10-18 起查手机页面那半在 phone-ui.js）",
  "phone.js|shrink-0 px-5 pt-1 pb-2 flex items-end justify-between": "角色手机状态栏下面的桌面标题行，不是顶栏",
  "nest.js|shrink-0 px-4 pt-2 pb-3": "小窝的分类格子柜，接在 Head 底下，不是顶栏",
  "nest.js|shrink-0 flex items-center px-4 pt-2 pb-3": "小窝的搜索那一行（她 2026-11-29 瘦身后单独一行），接在 Head 底下，不是顶栏"
};

test("逐个顶栏查：谁没让开刘海就报谁的名字", () => {
  const bad = [];
  SRC.forEach(([f, src]) => {
    const re = /className: "([^"]*\bshrink-0\b[^"]*\bpt-\d[^"]*|[^"]*\bpt-\d[^"]*\bshrink-0\b[^"]*)"/g;
    let m;
    while ((m = re.exec(src))) {
      const near = src.slice(m.index + m[0].length, m.index + m[0].length + 200);
      if (near.includes("safeTop(") || near.includes("safe-area-inset-top")) continue;
      // 让【下】边安全区的那一条是页脚，不是顶栏——刘海压不到它。
      // ⚠️这是给闸补的一个真判据，不是放行口子：只有明写了底部安全区的才算，
      //   没写的照旧要报出来。不这样的话，每加一条页脚就得往 INNER 里塞一行，
      //   那张名单迟早长到没人看，闸也就废了。
      if (near.includes("COMPOSER_PAD_BOTTOM") || near.includes("safe-area-inset-bottom")) continue;
      const key = f + "|" + m[1];
      if (INNER[key]) continue;
      bad.push(key + "  (第 " + (src.slice(0, m.index).split("\n").length) + " 行)");
    }
  });
  assert.deepEqual(bad, [], "这些顶栏会被刘海压住；确实不是顶栏的写进 INNER 并说明理由：\n  " + bad.join("\n  "));
});

// Head 一个人盖住三十几个界面——它要是掉了，一片一起掉
test("共用顶栏 Head 自己把状态栏那一条涂上", () => {
  const i = comp.indexOf("function Head(");
  const seg = comp.slice(i, comp.indexOf("\n}\n", i));
  // ⚠️钉的是「让开了刘海」，不是「让开 20px」——safeTop(px) 是
  //   calc(env(safe-area-inset-top) + px)，那个 px 只是刘海底下再留多少喘息，
  //   多少都不影响让位。v61.27 Head 从 30px 大标题改成紧凑栏，这个数跟着从 20 变 8，
  //   让位一点没少，这条却红了——那冻的是长相不是行为。
  assert.match(seg, /paddingTop: safeTop\(\d+\)/, "Head 没让开刘海");
  assert.doesNotMatch(seg, /pt-5/, "让开的高度改用 safeTop 算，别再留 tailwind 的 pt-5 双份");
});

test("单聊和群聊顶栏顶到屏幕最上沿，壁纸从它后面透上来", () => {
  // ⚠️中间允许夹别的属性（v61.00 加了主题工作室的 data-wk 挂点）：
  //   这条钉的是「两个顶栏都吃 safeTop(20)」，不是「className 后面紧跟着 style」。
  const hits = (comp.match(/className: "shrink-0 px-4 pb-3 flex items-center gap-3",\n(?:\s*"[^"]+": [^\n]*\n)*\s*style: \{\n\s*paddingTop: (?:halfMode \? 6 : )?safeTop\(20\)/g) || []).length;
  assert.equal(hits, 2, "单聊和群聊两个顶栏都要接，现在只有 " + hits + " 个");
});

test("线下房间把让位从外壳挪进顶栏——外壳画的是壁纸，让在外壳上又是一条带子", () => {
  assert.doesNotMatch(comp, /backgroundRepeat: "no-repeat", paddingTop: "env\(safe-area-inset-top\)"/,
    "线下外壳还在自己垫");
  const hits = (comp.match(/px-4 py-3 shrink-0", style: \{ paddingTop: safeTop\(12\)/g) || []).length;
  assert.equal(hits, 2, "单人线下 + 多人线下两个顶栏都要接，现在只有 " + hits + " 个");
});
