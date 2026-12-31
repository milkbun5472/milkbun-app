// 进山（2026-12-31）：三个核各钉一条——包由她这头摇、路上的东西由他那头盖章、信只追加。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const mt = fs.readFileSync("js/mountain.js", "utf8");
const cloud = fs.readFileSync("js/cloud.js", "utf8");
const comp = fs.readFileSync("js/components.js", "utf8");
const core = fs.readFileSync("js/core.js", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");
const html = fs.readFileSync("index.html", "utf8");

// 真跑一遍摇包：桩只给它要的那几样，别的不给——跑得起来就说明没偷偷依赖别处。
function loadRoll() {
  const sandbox = { window: {}, console, React: { createElement: () => null, useState: () => [], useEffect: () => {}, Fragment: "F" }, useTheme: () => ({}), Head: null };
  vm.createContext(sandbox);
  vm.runInContext(mt, sandbox, { filename: "mountain.js" });
  assert.equal(typeof sandbox.window.mountainRollPackContents, "function", "摇包的函数没导出来");
  return sandbox.window.mountainRollPackContents;
}

test("包里是什么由【她这头】摇，云上系包时压根没有 contents 这一项", () => {
  // stub-from-the-writer：写 contents 的那一段就在 cloud.js 的 mountainOpenPack，
  // 所以这儿钉的是写入方，不是读取方。
  assert.match(cloud, /async mountainOpenPack\(id, contents\)/);
  assert.match(cloud, /\.update\(\{ opened_at: new Date\(\)\.toISOString\(\), contents: contents \}\)/);
  assert.match(cloud, /\.is\("opened_at", null\)/, "拆包必须只认还没拆过的那一行");
  // 摇是在她点下去的那一刻发生的，不是进屋就摇好等着
  assert.match(mt, /await window\.Cloud\.mountainOpenPack\(p\.id, rollPackContents\(p\.band\)\)/);
});

test("摇出来的三根轴互相对得上，而且永远摇得出一件真东西", () => {
  const roll = loadRoll();
  for (const band of ["foot", "treeline", "snowline"]) {
    for (let i = 0; i < 300; i++) {
      const c = roll(band);
      assert.equal(c.band, band);
      assert.ok(c.thing && c.thing !== "一样说不上来的东西", "摇空了：" + JSON.stringify(c));
      assert.ok(["常见", "少见", "稀罕"].includes(c.rarity), "档位不对：" + c.rarity);
      assert.ok(c.category && c.state, "轴缺了：" + JSON.stringify(c));
      assert.ok(c.rolled_at, "没盖摇出来的时间");
    }
  }
});

test("越往上越稀罕：雪线摇出稀罕的明显多过山脚", () => {
  const roll = loadRoll();
  const rare = band => { let n = 0; for (let i = 0; i < 3000; i++) if (roll(band).rarity === "稀罕") n++; return n; };
  const foot = rare("foot"), snow = rare("snowline");
  assert.ok(snow > foot * 3, "雪线稀罕率没拉开：山脚 " + foot + " / 雪线 " + snow);
});

test("她这头只许拆包、放东西、写信——没有删除，也不自己盖撞见", () => {
  assert.match(cloud, /mountainPlaceToken\(band, kind, body\)/);
  assert.match(cloud, /direction: "from_home"/, "她写的信只能是 from_home");
  assert.doesNotMatch(cloud, /mountain_\w+"\)\s*\n?\s*\.delete\(/, "她这头不许有删除");
  // 撞没撞上由他那头盖：她这边一个字都不许写 found_at
  assert.doesNotMatch(cloud, /found_at: /, "found_at 只能由言秋那头盖");
});

test("key 走 props、不并进 style：并进去 React 收不到 key", () => {
  assert.match(mt, /const card = \(inner, key\) => h\("div", \{ key: key, style: \{/);
  assert.doesNotMatch(mt, /card\(inner, extra\)/);
  assert.doesNotMatch(mt, /\{ key: [plx]\.id \}\)\)/, "card 的 key 还挂在第二个参数位上");
});

test("整页、不半窗，顶栏走公共 Head，正文是唯一主滚动容器", () => {
  assert.match(mt, /className: "h-full flex flex-col"/);
  assert.match(mt, /h\(Head, \{ zh: "进山"/);
  assert.match(mt, /className: "flex-1 min-h-0 overflow-y-auto"/);
  assert.doesNotMatch(mt, /h\(Sheet,/, "这间屋不许用半窗");
});

test("主屏那几处注册齐了，而且色相是借的、没往池子里加新值", () => {
  assert.match(comp, /mountain: \{ kind: "app", zh: "进山", G: FG\("mountain"/);
  assert.match(comp, /f_def_do:\s+\{ name: "一起做", keys: \[[^\]]*"mountain"/);
  assert.match(comp, /placeNewAppOnce\(st, "mountain", "read", "x_mountainPlaced"\)/);
  assert.match(core, /mountain: "进山"/);
  assert.match(core, /"mountain": "<path fill='\{d\}'/, "实心图标缺条目的话，新版界面上那一格是透明的");
  // 色相必须跟某个已有的值撞上（借的），不许是池子里的新数。
  // ⚠️锚钉常量名 APP_TONE_HUE，不钉注释也不钉某一行：那张表一行里好几对，
  //   按行收会漏掉同行的邻居（第一版就是这么漏掉 fairyGarden: 112 的）。
  const i = core.indexOf("const APP_TONE_HUE = {");
  const j = core.indexOf("};", i);
  assert.ok(i > 0 && j > i, "抠不出 APP_TONE_HUE");
  const table = core.slice(i, j);
  const hues = [...table.matchAll(/(\w+):\s*(\d+)/g)].map(m => Number(m[2]));
  const mine = table.match(/mountain:\s*(\d+)/);
  assert.ok(mine, "色相表里没有 mountain");
  assert.ok(hues.filter(x => x === Number(mine[1])).length >= 2,
    "色相 " + mine[1] + " 是池子里的新值：会把所有文件夹的哈希色一起挪位");
});

test("屏幕接上了，脚本也引进去了", () => {
  assert.match(app, /else if \(screen === "mountain"\) body = h\(window\.MountainApp, \{/);
  assert.match(html, /<script src="js\/mountain\.js\?v=/);
});
