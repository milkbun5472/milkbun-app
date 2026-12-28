// 整理的时候末尾永远挂一张空页（她 2026-09-05：「多开几页主页这样以后东西多了也够放」）。
// 在这之前新的一页【只能靠溢出自己长出来】：页面全排满时她想把一个东西挪到新的一页
// 是做不到的——没有那一页，就没有落点。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const grab = (a, b) => { const i = comp.indexOf(a), j = comp.indexOf(b, i); assert.ok(i > 0 && j > i, "抠不出：" + a); return comp.slice(i, j); };

const DEFAULT_FOLDERS = new Function(grab("const DEFAULT_FOLDERS = {", "function Home({") + "\nreturn DEFAULT_FOLDERS;")();
// v74.175（她 2026-09-28「想要开新页再把 app 往那个方向拖再加」）：那张空页不再是整理时一直挂着，
// 而是【拖着东西推过最后一页右边】才现开——extraPage 就是「正往新页上推」这件事。
function makeHome(editMode, folders, extraPage) {
  const src = [
    "const widgetSizes = {};",
    "const editMode = " + (editMode ? "true" : "false") + ";",
    "const extraPageRef = { current: " + (extraPage ? "true" : "false") + " };",
    grab("const HOME_SIZE_PRESETS = [", "function homeWidgetPresetStyle"),
    grab("  const DEFAULT_LAYOUT = [", "  const SP_RE = /^sp_/;"),
    grab("  const SP_RE = /^sp_/;", "  // 存档 + 注册表 → 完整布局"),
    grab("  function buildLayout(saved) {", "  function persistFolders(nf)")
  ].join("\n");
  const regSrc = grab("  const REG = {", "\n  };") + "\n  };";
  const REG = new Function(regSrc.replace(/G: FG\("[^"]*", (?:\(\) => [^)]*|[^)]*)\)/g, "G: null").replace(/G:[^,}]+/g, "G: null") + "\nreturn REG;")();
  const foldersRef = { current: JSON.parse(JSON.stringify(folders || {})) };
  return new Function("REG", "foldersRef", src + "\nreturn { buildLayout, HOME_MAX_PAGES };")(REG, foldersRef);
}
const real = p => (p || []).filter(k => !/^sp_/.test(k));
// 一页 24 格，用 1×1 的 app 铺满
const APPS = ["cast", "ties", "phone", "shop", "memlib", "anon", "yanqiu", "dreamjournal"];
const fullPage = n => Array.from({ length: 24 }, (_, i) => APPS[(n * 7 + i) % APPS.length] + "#" + n + "_" + i);

test("拖着东西推过最后一页时，末尾多一张空页，可以把东西挪过去", () => {
  const api = makeHome(true, undefined, true);
  const L = api.buildLayout({ 0: ["w_card", "cast"], 1: ["ties"] });
  assert.equal(real(L[L.length - 1]).length, 0, "整理态末尾那一页得是空的");
  assert.ok(L.length >= 3, "本来两页，整理时该多出一张空的，实际 " + L.length + " 页");
});

test("没往新页上推就不挂那张空页——整理态平时也不该多一片白页", () => {
  const a = makeHome(false).buildLayout({ 0: ["w_card", "cast"], 1: ["ties"] });
  const b = makeHome(true).buildLayout({ 0: ["w_card", "cast"], 1: ["ties"] });
  const c = makeHome(true, undefined, true).buildLayout({ 0: ["w_card", "cast"], 1: ["ties"] });
  assert.equal(b.length, a.length, "只是进整理，不该多一页");
  assert.equal(c.length, a.length + 1, "推过最后一页才刚好多一页");
});

test("空页能删：整理时空的那一页有「删掉这一页」，推新页的那一下由拖到右边触发", () => {
  assert.match(comp, /function removeEmptyPage\(pi\)/);
  assert.match(comp, /"这一页是空的 · 删掉这一页"/);
  assert.match(comp, /extraPageRef\.current = true; setExtraPage\(true\); goPage\(page \+ 1\)/);
});

test("末尾本来就是空页时不再往上堆——她自己留的空页照旧留着，但不再多挂一张", () => {
  // 用她 2026-09-05 那份真存档的形状：七页，后面三页是空的
  // 用她 2026-09-05 那份真存档的形状：东西都收在文件夹里，后面几页是空的
  const api = makeHome(true, DEFAULT_FOLDERS, true);
  const saved = { 3: [], 4: [], 5: [], 6: [] };
  const L0 = makeHome(false, DEFAULT_FOLDERS).buildLayout({});
  L0.forEach((p, i) => { saved[i] = p.filter(k => !/^sp_/.test(k)); });
  const before = Object.keys(saved).length;
  assert.ok(before >= 5, "样本得真的有几页空的在末尾");
  const L = api.buildLayout(saved);
  assert.equal(L.length, before, "末尾已经是空页了，不该再挂一张：本来 " + before + " 页，现在 " + L.length + " 页");
  assert.equal(real(L[L.length - 1]).length, 0);
});

test("页数封顶，而且封顶那一页不再往下溢——再溢就没有下一页接着，东西会凭空消失", () => {
  const api = makeHome(true, DEFAULT_FOLDERS);
  // REG 里的 key 一共就四十来个，堆不出 12 页真数据；页数封顶按【行为】判，
  // 「溢不出去的怎么办」按【源码】判——这一条只有一条分支，抄回原处比编一份假存档诚实。
  const saved = {};
  for (let i = 0; i < 40; i++) saved[i] = [];
  assert.ok(api.buildLayout(saved).length <= api.HOME_MAX_PAGES,
    "存档里写了 40 页也不许真排出 40 页");
  const seg = comp.slice(comp.indexOf("      var cw = 0, ckeep = [], cspill = [];"), comp.indexOf("      out[ci] = ckeep;\n      if (cspill.length)"));
  assert.match(seg, /ci \+ 1 >= HOME_MAX_PAGES\) \{ out\[ci\] = ckeep\.concat\(cspill\); continue; \}/,
    "封顶那一页必须把溢出的收回自己身上；丢掉＝东西凭空消失");
});

// 她 2026-12-28：「为啥每次放一个新app都会多弄出来一页空的」：整理时补的空格会存进档，新来的排在空格后面，放不下就另开一页
test("新 app 放进最后那张空页，不隔着一页空格再开一页；有东西的末页也接着往后放，中间的洞留着", () => {
  const sp = (p, n) => Array.from({ length: n }, (_, i) => "sp_" + p + "_" + i), base = {};
  makeHome(false, DEFAULT_FOLDERS).buildLayout({}).forEach((p, i) => { base[i] = real(p); });
  const n = Object.keys(base).length;
  // 造一个注册表里才有的新 app（造物集装上来的就是这样）
  const api = (() => { const src = makeHome.toString().replace("const foldersRef =", 'REG.mk_new = { kind: "app", tail: true }; const foldersRef ='); return new Function("grab", "fs", "path", "assert", "return " + src)(grab, fs, path, assert)(false, DEFAULT_FOLDERS); })();
  const put = extra => { const L = api.buildLayout(Object.assign({}, base, extra)); return [L.length, L.findIndex(p => p.includes("mk_new")), L]; };
  assert.deepEqual(put({ [n]: sp(n, 32) }).slice(0, 2), [n + 1, n], "空页上全是空格：就放这一页");
  assert.deepEqual(put({ [n]: sp(n, 24), [n + 1]: sp(n + 1, 32) }).slice(0, 2), [n + 2, n], "连着两张空的：放头一张");
  const keep = put({ [n]: ["sp_hole", "w_wheel"].concat(sp(n, 28)), 2: base[2].filter(k => k !== "w_wheel") }); assert.equal(keep[1], n); assert.equal(keep[2][n][0], "sp_hole"); assert.equal(keep[2][n][2], "mk_new");
});
