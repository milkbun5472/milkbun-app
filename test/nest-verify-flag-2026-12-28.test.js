// 留底那张的「原图」黄标显在名单上（她 2026-12-28：「年龄留底那块能不能做一个可以 detect 图痕迹的东西」）。
//   真扫是在小窝那个 worker 里（qiuqiu-nest/verify-head.test.mjs 验的是扫得准不准）；
//   这儿只盯界面这一头：那一行要显出来、「改过」要是红的、说明里要讲清它是单向判据。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const src = fs.readFileSync(new URL("../js/nest.js", "file://" + __filename).pathname, "utf8");

test("名单每一行把 flag 显出来", () => {
  assert.ok(/r\.flag \? h\("div"/.test(src), "没有渲染 r.flag 那一行");
  assert.ok(src.includes('"原图：" + r.flag'), "没把扫出来那一句显出来");
});

test("写着「改过」的那行要标红，别混在灰字里", () => {
  const i = src.indexOf('"原图：" + r.flag');
  const seg = src.slice(Math.max(0, i - 600), i);
  assert.ok(seg.includes('r.flag.indexOf("改过") >= 0'), "没按「改过」分色");
  assert.ok(seg.includes("#c0392b"), "没用红色");
});

test("说明里要讲清它是单向判据：没写不代表没改", () => {
  const i = src.indexOf("天自动删。");
  const seg = src.slice(i, i + 400);
  assert.ok(seg.includes("改过"), "说明里没讲黄标是什么");
  assert.ok(seg.includes("没写不代表没改"), "没说清它只在抓到时有意义——不写这句她会拿它当放行证据");
});
