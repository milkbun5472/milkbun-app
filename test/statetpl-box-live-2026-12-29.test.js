// 盲盒的数要照架子上还在的那几张算（群友 2026-12-29 报：勾进盲盒的心声卡从「我存的心声卡」
//   里删掉以后，盲盒那排不显示它了，可是「N 张轮着出」那个数还把它算在里头）。
//   勾的是 id，删卡只删架子上那张、不回头清各个角色勾的名单，所以数必须每次照架子问一遍。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const src = fs.readFileSync(new URL("../js/components.js", "file://" + __filename).pathname, "utf8");
const slice = (from, to) => { const i = src.indexOf(from); assert.ok(i > 0, "没找到 " + from); const j = src.indexOf(to, i); return src.slice(i, j > 0 ? j : i + 2500); };

test("抽和数问同一个人：stateTplBoxOf 自己不再过一遍架子", () => {
  const seg = slice("function stateTplBoxOf(", "\nfunction stateTplRoll");
  assert.ok(seg.includes("stateTplBoxLive("), "抽卡那头没走公共的那一层");
  assert.ok(!seg.includes("stateTplShelf()"), "抽卡那头又自己翻了一遍架子——数和抽就成了两份");
});

test("公共那一层只留架子上还在、而且解析得出来的", () => {
  const seg = slice("function stateTplBoxLive(", "\nfunction stateTplBoxOf");
  assert.ok(seg.includes("stateTplShelf()"), "没照架子核对");
  assert.ok(seg.includes("filter(Boolean)"), "没把找不到的那几张滤掉");
  assert.ok(seg.includes("cleanStateTpl"), "没滤掉解析不出来的");
});

test("单聊那一格的数不许再用 box.length", () => {
  const seg = slice('function StateTplBoxPick(', '\nfunction ');
  const label = seg.slice(seg.indexOf('"盲盒"') - 400, seg.indexOf("张轮着出") + 20);
  assert.ok(label.includes("stateTplBoxLive(box)"), "盲盒那一行还在用勾的原始条数");
  assert.ok(!/box\.length >= 2/.test(label), "还留着 box.length 的分支");
});

test("群那张卡的角标也一样", () => {
  const i = src.indexOf("心声卡 · 群里点成员头像");
  assert.ok(i > 0);
  const seg = src.slice(i, i + 400);
  assert.ok(seg.includes("stateTplBoxLive(gStateTplBox)"), "群那张卡还在用 gStateTplBox.length");
  assert.ok(!seg.includes("gStateTplBox.length"), "群那张卡还留着原始条数");
});
