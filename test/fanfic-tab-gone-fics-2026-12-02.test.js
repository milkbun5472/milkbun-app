// 撤一个版块不是删她的文（群友 2026-12-02：「之前挥金如土的让 4a 给我写了三十多篇同人文，
// 还没看就没了」，同一台手机上聊天一条没少）。
//
// feed 按 tabId 配版块，书架只收 ★ 收藏的：一个版块从名单上消失，底下那几十篇哪一页都进不去。
// 东西还在存储里，人看见的就是「没了」。原来这条「底下还有文章就继续露面」只罩着退役的那两版。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const core = fs.readFileSync(__dirname + "/../js/fanfic-core.js", "utf8");
const ui = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");
const seg = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b));

test("底下还有文章：预设那几版不许被记成拿掉", () => {
  const f = seg(core, "function saveTabs(", "function loadFics(");
  assert.match(f, /if \(!tabHasFics\(s\.id\)\) ed\[s\.id\] = \{ gone: true \}/);
});

test("底下还有文章：自己建的那几版留在存储里，名字也留着", () => {
  const f = seg(core, "function saveTabs(", "function loadFics(");
  assert.match(f, /tabHasFics\(t\.id\)/, "被拿掉的自定义版块没按「还有没有文章」过一遍");
  assert.match(f, /saveJSON\(K_TABS, kept\.concat\(orphans\)\)/);
});

test("老存档里已经被关在门外的：读的时候接回来", () => {
  assert.match(core, /\|\| tabHasFics\(s\.id\)/, "seedTabs 没给「记成拿掉、底下还有文」留门");
  const lt = seg(core, "function loadTabs(", "function withOrphanTab(");
  assert.equal((lt.match(/withOrphanTab\(/g) || []).length, 2, "loadTabs 两个出口都要经过 withOrphanTab");
  assert.match(core, /name: "没处放的"/);
});

test("版块删不掉时界面要说清为什么", () => {
  const d = seg(ui, "function delTab(", "function addCP(");
  assert.match(d, /先给你留着/);
});
