const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const src = (fs.readFileSync(path.join(__dirname, "..", "js", "phone.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js", "phone-ui.js"), "utf8"));

test("查手机桌面是全屏双页、可横滑并保留底部 Dock", () => {
  assert.match(src, /const PHONE_DESKTOP_LAYOUTS = \[/);
  assert.match(src, /scrollSnapType: "x mandatory"/);
  assert.match(src, /scrollSnapAlign: "start"/);
  assert.match(src, /desk\.dock\.map/);   // 底栏照桌面排法（phoneDeskArrange）出
  assert.match(src, /deskRef\.current\.scrollTo/);
});

test("20 个 App 一个都没在桌面上丢入口", () => {
  // v57.60 设置删了（她：「设置感觉没啥用了可以删了」）
  // v57.56 录音并进便签（本来就是同一件事的两种载体）
  // v57.47 加了阅读/赞过/订单/健康/剪贴板/日历六个；
  // v57.50 订单并进购物（参考稿本来就是一整个购物 app，两个并存必然复读）；
  // v57.52 加了外卖（吃什么、几点吃、送到谁那儿，和网购不重叠）
  // v57.64 加了时间线：它不推演任何东西，只把上面这些已经翻出来的碎片按时间串起来
  // v57.73 加了账本：他心里给这段关系记的那本账（不记钱，钱在钱包）
  // v57.77 加了邮件：他对外那一面（正式腔和私下说话的落差）
  // 匿名信箱接回主 App 的 x_anon 真数据，不另造一份问答。
  const { loadPhone } = require("./helpers/phone-render.js");
  const P = loadPhone();
  const declared = P.PHONE_APPS.map(app => app.key);
  assert.deepEqual(declared.sort(), ["album", "browser", "calendar", "calls", "clipboard", "forum", "health",
    "liked", "music", "notes", "reading", "shopping", "takeout", "wechat"]
    .concat(["bili", "latenight", "timeline", "tally", "mail", "anon", "astro", "shua"]).sort());

  for (const layout of P.PHONE_DESKTOP_LAYOUTS) {
    const keys = layout.dock.concat(...layout.pages, ...layout.widgets.map(page => page.map(w => w.key)));
    declared.forEach(key => assert.ok(keys.includes(key), layout.id + " 中 " + key + " 没有桌面入口"));
  }
});

test("桌面组件复用现有数据，不新增模型生成项目", () => {
  assert.match(src, /const widgetData = key/);
  assert.match(src, /return latestLine\(widgetData\(key\)/);
  // v57.60 删了设置那个 app，「屏幕使用」这个小组件特例也跟着删掉
});

test("角色会稳定选中不同桌面性格，而不是每次随机换位", () => {
  assert.match(src, /const PHONE_DESKTOP_LAYOUTS = \[/);
  assert.match(src, /id: "social"/);
  assert.match(src, /id: "archive"/);
  assert.match(src, /id: "media"/);
  assert.match(src, /id: "wander"/);
  assert.match(src, /const phoneStableHash =/);
  assert.match(src, /const phoneDesktopLayout = char/);
  assert.doesNotMatch(src, /Math\.random\(\).*PHONE_DESKTOP_LAYOUTS/);
});

test("不同布局可改变 Dock、分页和组件尺寸，但都保留全部 App", () => {
  const block = src.match(/const PHONE_DESKTOP_LAYOUTS = \[([\s\S]*?)\n}\];/)[1];
  for (const key of ["wechat", "notes", "calls", "browser", "shopping", "album", "forum", "music", "bili", "latenight"]) {
    assert.ok(block.includes('"' + key + '"'), key + " 没有出现在角色布局池");
  }
  assert.match(block, /size: "hero"/);
  assert.match(block, /size: "wide"/);
  assert.match(src, /desk\.dock\.map/);
  assert.match(src, /layout\.pages\.map/);   // 没排过的时候照布局池分页（phoneDeskArrange 里）
  assert.match(src, /layout\.widgets\[pageIndex\]/);
});
