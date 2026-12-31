// 她 2026-12-30：记忆库第二套皮肤「深秋夜」，开关切换，不替换原来的便签墙
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ui = fs.readFileSync(path.resolve(__dirname, "..", "js/screens-ui.js"), "utf8");
test("按天分组、每天按心情挑色、节气", () => {
  const i = ui.indexOf("const MEM_DRUM_PAL"), j = ui.indexOf("let memDrumCssOnce");
  const api = new Function(ui.slice(i, j) + "; return { memDrumTone, memDrumTerm };")();
  assert.equal(api.memDrumTone([{ v: 1, a: 3 }, { v: -1, a: 0 }]), "warm");
  assert.equal(api.memDrumTone([{ v: -1, a: 3 }]), "sore");
  assert.equal(api.memDrumTone([{}]), "calm");
  assert.equal(api.memDrumTerm(new Date(2026, 11, 24)), "冬至后");
  assert.equal(api.memDrumTerm(new Date(2026, 11, 22)), "冬至");
});
test("开关：x_memSkin，便签墙原样留着，点一条进原来的编辑页", () => {
  assert.match(ui, /loadJSON\("x_memSkin", "wall"\) === "drum"/);
  assert.match(ui, /skin === "drum" \? h\(MemDrumSkin, \{ list,/);
  assert.match(ui, /onEdit: e => setEditing\(e\)/);
  assert.match(ui, /"data-part": "skin", onClick: \(\) => setSkin\("drum"\)/);
});

test("一天里每一条各用各的心情色，越浓越亮越粗", () => {
  const i = ui.indexOf("const MEM_DRUM_PAL"), j = ui.indexOf("let memDrumCssOnce");
  const api = new Function(ui.slice(i, j) + "; return { memDrumInk };")();
  const weak = api.memDrumInk({ v: -1, a: 0 }), strong = api.memDrumInk({ v: 1, a: 3 });
  assert.notEqual(weak.c, strong.c);
  assert.ok(strong.o > weak.o && strong.w > weak.w);
  assert.match(ui, /"data-wk": "memdrumdot"/);
  assert.match(ui, /"data-wk": "memdrumbar"/);   // 2026-12-30 换成片尾字幕：上下两道黑边
});

test("点开的那一天能退出来：收起压在最上面，点大日期、往下拉也收起", () => {
  assert.match(ui, /"data-wk": "memdrumclose", onClick: e => \{ e\.stopPropagation\(\); setOpen\(-1\); \}/);
  assert.match(ui, /zIndex: 8, minWidth: 96/);
  assert.match(ui, /e\.changedTouches\[0\]\.clientY - y0 > 90\) setOpen\(-1\)/);
});

test("便签墙换成和纸：日子写成十二月廿九，不再贴胶带钉图钉", () => {
  const i = ui.indexOf("const MEM_CN_NUM"), j = ui.indexOf("function MemoryLib({");
  const f = new Function(ui.slice(i, j) + "; return memCnDate;")();
  assert.equal(f(12, 29), "十二月廿九"); assert.equal(f(1, 5), "一月初五"); assert.equal(f(11, 20), "十一月二十"); assert.equal(f(10, 14), "十月十四");
  assert.ok(!/常驻：顶上一条半透明胶带/.test(ui));
  assert.match(ui, /flexDirection: "column", padding: "22px 14px 30px", margin: "0 -6px", background: "#d9d2c5" \} \}, items\.map\(noteOf\)/);
});
