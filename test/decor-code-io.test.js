// 桌面组件「自己写」导入导出（她 2026-12-15「桌面组件也支持导入导出文档」「要可以替换自己的图」）
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const a = comp.indexOf("const DECOR_IMG_BLOCK_RE"), b = comp.indexOf("// 「自己写」里用到的图", a);
const api = new Function(comp.slice(a, b) + "; return { splitDecorImport, DECOR_IMG_BLOCK_RE };")();

test("导出留着 {{图N}}，图装在末尾那段；导进来拆回原位、代码里不留那段", () => {
  const txt = '<img src="{{图1}}"><img src="{{图2}}">\n<!--组件图\n{{图1}} data:image/png;base64,AAA\n{{图2}} data:image/jpeg;base64,BBB\n-->\n';
  const got = api.splitDecorImport(txt);
  assert.equal(got.code, '<img src="{{图1}}"><img src="{{图2}}">');
  assert.deepEqual(got.imgs, ["data:image/png;base64,AAA", "data:image/jpeg;base64,BBB"]);
  assert.deepEqual(api.splitDecorImport("<b>没图</b>"), { code: "<b>没图</b>", imgs: [] });
});

test("编辑页：导入走公共读文件、图进图库放回那一排；导出不把图塞进代码", () => {
  const i = comp.indexOf('"data-wk": "decorcodeio"');
  assert.ok(i > 0, "编辑页没有导入导出那一排");
  const row = comp.slice(i, i + 2500);
  assert.match(row, /readTextFileGuarded\(f, /);
  assert.match(row, /var got = splitDecorImport\(txt\)/);
  assert.match(row, /await imgToVault\(got\.imgs\[k\]\)/);
  assert.match(row, /A\.setPhotos\(refs\.map/);
  const fn = comp.slice(a, b);
  assert.ok(!/txt\.split\(key\)\.join\(data\)/.test(fn), "导出又把图塞回代码里了");
  assert.match(fn, /lines\.push\("\{\{图" \+ \(i \+ 1\) \+ "\}\} " \+ data\)/);
});
