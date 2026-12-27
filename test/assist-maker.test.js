// 秋秋帮着造 app（她 2026-12-24「我想要不用我一直更新新功能满足她们」→「做吧」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function load() {
  const store = { x_makerApps: [{ id: "a1", name: "日记", desc: "记事" }, { id: "a2", name: "衣橱" }], x_mkHtml_a1: "<script>\nlet n = 1;\nlet m = 2;\n</script>", x_mkHtml_a2: "<script>\nlet closet = 1;\n</script>" }, seen = [];
  const w = { dispatchEvent: () => {}, __goScreen: s => seen.push(s) }; w.window = w;
  const sb = vm.createContext(Object.assign(w, { console, CustomEvent: function () {}, loadJSON: (k, d) => k in store ? store[k] : d, saveJSON: (k, v) => { store[k] = v; } }));
  vm.runInContext(R("js/maker-build.js"), sb); vm.runInContext(R("js/assistant-extras.js"), sb);
  w.Maker = { SPEC: "说明书正文", htmlOf: id => store["x_mkHtml_" + id], setHtml: (id, h) => { store["x_mkHtml_" + id] = h; } };
  return { X: w.AssistExtras, store, w, seen };
}
test("平常聊天不带造物集那一大块；聊到了才带，点到名的才给代码", () => {
  const { X } = load();
  assert.equal(X.makerBlock("今天的日记写了吗", { screen: "home" }), "");
  const list = X.makerBlock("我想在造物集造一个新的", { screen: "home" }); assert.match(list, /一次把最要紧的两三样问完/); assert.doesNotMatch(list, /现在的代码】/);
  const b = X.makerBlock("我造的 app「衣橱」点了没反应，日记没事", { screen: "home" }); assert.match(b, /let closet/); assert.doesNotMatch(b, /let n = 1/); assert.match(b, /说明书正文/);
});
test("正开着哪个就看哪个，刚才的报错也带上", () => {
  const { X, w } = load(); w.__makerOpen = "a1"; w.__makerErr = { a1: "x is not defined" };
  const b = X.makerBlock("这里坏了", { screen: "maker" }); assert.match(b, /let n = 1/); assert.match(b, /x is not defined/);
});
test("改代码的卡：几处一起换；对不上、没写完、读不通的一处都不动", () => {
  const { X, store } = load(), T = X.TARGETS.makercode, old = store.x_mkHtml_a1;
  const p = (a, b) => "@@原文\n" + a + "\n@@改成\n" + b + "\n@@完\n";
  assert.throws(() => T.write("a1", { text: p("let n = 1;", "let n = 3;") + p("没有这行", "x") })); assert.equal(store.x_mkHtml_a1, old);
  assert.throws(() => T.write("a1", { text: p("let n = 1;", "let n = 3;") + "@@原文\nlet m = 2;\n@@改成\nlet m" }), /没写完整/); assert.equal(store.x_mkHtml_a1, old);
  assert.throws(() => T.write("a1", { text: p("let n = 1;", "let n = ;") }), /读不通/); assert.equal(store.x_mkHtml_a1, old);
  T.write("a1", { text: (p("let n = 1;", "let n = 3;") + p("let m = 2;", "let m = 4;")).trim() }); assert.match(store.x_mkHtml_a1, /n = 3;\nlet m = 4/);
  T.write("a1", { find: "let n = 3;", text: "let n = 5;" }); assert.match(store.x_mkHtml_a1, /n = 5/);
  assert.throws(() => T.write("zz", { text: "x" }), /找不到/);
});
test("写要求的卡只填过去，不开工", () => {
  const { X, store, w, seen } = load(); X.TARGETS.maker.write("new", { text: "一段要求" });
  assert.equal(store.x_makerDraft, "一段要求"); assert.equal(w.__openSub.want, "一段要求"); assert.deepEqual(seen, ["maker"]);
  X.TARGETS.maker.write("a2", { text: "改这里" }); assert.equal(w.__openSub.fix, "a2"); assert.equal(store.x_makerDraft, "一段要求");
});
test("她自己造的 app 问代码不会被顶回来；造物集里有三处能找秋秋，话只摆进输入框", () => {
  assert.match(R("js/assistant.js"), /if \(!mk && codeQuestion\(text\)\)/); assert.match(R("js/assistant.js"), /window\.__askQiu = ""; return s/);
  assert.equal((R("js/maker.js").match(/"data-part": "askqiu"/g) || []).length, 3);
});
