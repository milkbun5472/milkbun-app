// 两张面具变成一模一样（群友 2026-12-02：「我有两个人设，突然之间两个人设变成一样的了
// （第二个人设的名称、内容、头像、全被第一个面具抹掉了）」）。
//
// 库里「哪一张是主面具」只有一份 state，没有 ref。saveMainProfile 拿它去库里挑一张覆盖：
// 「设为主面具」那一下 setMaskPrimary 之后、重渲染之前再存一次，读到的还是【上一张】的 id，
// 于是新主面具那份内容被原样写进旧那张里——两张脸从此一样，旧的那份没了。
// 另一条路在面板里：cur 找不到那张时退回 profile，formOf 以它打底，等于把主面具抄进这张 id。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const noComment = s => s.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
const app = noComment(R("app.js")), comp = noComment(R("components.js"));

test("库里挑哪一张来覆盖，读的是 ref 不是 state", () => {
  const fn = app.slice(app.indexOf("const saveMainProfile"), app.indexOf("const saveOneMask"));
  assert.ok(/maskPrimaryRef\.current/.test(fn), "saveMainProfile 要读 maskPrimaryRef");
  assert.ok(!/\bmaskPrimary\b(?!Ref)/.test(fn), "saveMainProfile 里不许再读 maskPrimary 这个 state");
});

test("设为主面具：先把 ref 改掉，再 setState", () => {
  const i = app.indexOf('saveJSON("x_maskPrimary", id)');
  assert.ok(i > 0);
  const line = app.slice(app.lastIndexOf("\n", i), i);
  assert.ok(/maskPrimaryRef\.current = id/.test(line), "setMaskPrimary 同一行要先写 ref");
});

test("开机读存档时 ref 也要装上", () => {
  assert.ok(/maskPrimaryRef\.current = mp;\s*setMaskPrimary\(mp\)/.test(app));
});

test("面板里找不到那张面具时，不许退回主面具那一份", () => {
  const i = comp.indexOf("const cur = editId ?");
  assert.ok(i > 0);
  const line = comp.slice(i, comp.indexOf("\n", i));
  assert.ok(!/\|\|\s*profile\b/.test(line), "cur 不许 || profile：formOf 会拿它打底，把主面具抄进这张 id");
});

test("存的是当主的那一张：x_profile 这面镜子跟着改", () => {
  const fn = app.slice(app.indexOf("const saveOneMask"), app.indexOf("const settingsFor"));
  assert.ok(/m\.id === \(maskPrimaryRef\.current \|\| ""\)/.test(fn), "没认出存的就是主面具那一张");
  assert.ok(/saveJSON\("x_profile", next\)/.test(fn), "镜子没跟着改");
});

test("记着是主的那一张不在库里：补回去，别什么都不写", () => {
  const fn = app.slice(app.indexOf("const saveMainProfile"), app.indexOf("const saveOneMask"));
  assert.ok(/lib\.concat\(\[one\]\)/.test(fn), "库里缺那一张时要补回去");
});

test("那一张不在库里时，面板上得有「主面具」那一格", () => {
  assert.ok(/const primLost = /.test(comp));
  assert.ok(/\(\(!primaryId \|\| primLost\) \? \[chip\(""/.test(comp), "按钮那一排没把主面具露出来");
});
