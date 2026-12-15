const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/phone-ui.js"), "utf8");
const i = src.indexOf("const PHONE_DESK_PER_PAGE"), j = src.indexOf("\n}", src.indexOf("function phoneDeskMove")) + 2;
const K = new Function(src.slice(i, j) + "\nreturn { phoneDeskArrange, phoneDeskMove, PHONE_DESK_PER_PAGE };")();
const L = { dock: ["calls", "wechat", "notes", "browser"], pages: [["a", "b", "w"], ["c", "d"]], widgets: [[{ key: "w" }], [{ key: "x" }]] };
test("没排过：按页去掉有组件的，自己做的接在最后一页；一页最多 24 个，多了开新页", () => {
  const extra = Array.from({ length: 30 }, (_, n) => "c:" + n);
  const r = K.phoneDeskArrange(L, extra, null);
  assert.deepStrictEqual(r.pages[0], ["a", "b"]);
  assert.strictEqual(K.PHONE_DESK_PER_PAGE, 24);
  assert.strictEqual(r.pages[1].length, 24); assert.strictEqual(r.pages[2].length, 8);
});
test("排过：照排的来，删掉的去掉、新做的补到最后", () => {
  const r = K.phoneDeskArrange(L, ["c:1", "c:2"], { pages: [["c:1", "b"], ["a", "gone"]], dock: ["wechat", "calls", "notes", "browser"] });
  assert.deepStrictEqual(r.pages, [["c:1", "b"], ["a", "c", "d", "c:2"]]);
  assert.deepStrictEqual(r.dock, ["wechat", "calls", "notes", "browser"]);
});
test("挪：插到落点；底栏满了就换；外观、数据不进底栏；挪空的没组件的页收掉", () => {
  const arr = { pages: [["a", "b"], [], ["z"]], dock: ["calls", "wechat", "notes", "browser"] };
  assert.deepStrictEqual(K.phoneDeskMove(arr, "b", { area: "page", page: 0, idx: 0 }, 2).pages[0], ["b", "a"]);
  const d = K.phoneDeskMove(arr, "a", { area: "dock", idx: 0 }, 2);
  assert.deepStrictEqual(d.dock, ["a", "wechat", "notes", "browser"]); assert.deepStrictEqual(d.pages[0], ["calls", "b"]);
  assert.strictEqual(K.phoneDeskMove({ pages: [["__look"]], dock: [] }, "__look", { area: "dock" }, 0).dock.length, 0);
  assert.strictEqual(K.phoneDeskMove(arr, "z", { area: "page", page: 0 }, 2).pages.length, 2);
});
test("长按拖：钩子在提前 return 之前；不接 pointercancel；底栏能放；外观里能恢复默认；每周刷新的开关", () => {
  const a = src.indexOf("const [deskEdit, setDeskEdit]"), b = src.indexOf("if (lookOpen) return");
  assert.ok(a > 0 && a < b);
  assert.ok(!/addEventListener\("pointercancel", up\)/.test(src));
  assert.ok(/"data-deskdock": "1"/.test(src) && /phonedeskreset/.test(src));
  assert.ok(/data-wk": "phonestoreauto"/.test(fs.readFileSync(path.join(__dirname, "../js/phone-custom.js"), "utf8")));
  assert.ok(/listFor\(char\.id\)\.filter\(x => x\.auto !== false\)/.test(fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8")));
});
