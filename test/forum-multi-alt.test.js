const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const ui = fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
test("小号列表：没开过列表的老存档，原来那个小号就是第一个 a0；没记 altId 的帖算 a0", () => {
  const i = eng.indexOf("function forumAltsOf("), j = eng.indexOf("function onlineRerollHint(", i);
  assert.ok(i > 0 && j > i);
  const ctx = {}; vm.createContext(ctx); vm.runInContext(eng.slice(i, j), ctx);
  const alts = JSON.parse(JSON.stringify(ctx.forumAltsOf({ altName: "一条鱼", altFollowers: 5 })));
  assert.deepStrictEqual(alts.map(a => [a.id, a.name, a.followers]), [["a0", "一条鱼", 5]]);
  assert.strictEqual(ctx.forumAltCur({}), "a0");
  assert.strictEqual(ctx.forumAltKey({ alt: true }), "a0");
  assert.strictEqual(ctx.forumAltKey({ alt: true, altId: "ax" }), "ax");
  assert.strictEqual(ctx.forumAltKey({}), "");
});
test("帖、楼、楼中楼、私信线都记是哪个小号；私信和「我的」按小号分开", () => {
  assert.ok(app.includes("...(altB ? { alt: true, altId: altPick.id } : {})"));
  assert.strictEqual((app.match(/\{ alt: true, altId: forumAltCur\(forumMe\) \}/g) || []).length, 2);
  assert.ok(app.includes('const pmAcctOf = t => t && t.alt ? "alt:" + forumAltKey(t)'));
  assert.ok(app.includes('const pmAcctNow = () => forumMe.using === "alt" ? "alt:" + forumAltCur(forumMe)'));
  assert.ok(!/pmAcctOf\(t\) === \(alt \? "alt" :/.test(app));
  assert.ok(ui.includes("onAltNow ? forumAltKey(x) === forumAltCur(forumMe)") && ui.includes("onAlt ? forumAltKey(p) === forumAltCur(forumMe)"));
});
test("切号、新开、删、认面具都走 editForumMe 那一处；镜像改了同步回列表", () => {
  const i = app.indexOf("  const editForumMe = patch => setForumMe(prev => {"); assert.ok(i > 0);
  const seg = app.slice(i, i + 2200);
  ["op.use", "op.add", "op.del", "op.mask", '"maskUse" in rest', "ALT_MIRROR"].forEach(k => assert.ok(seg.includes(k), k));
  assert.ok(ui.includes('onEditMe({ altOp: { use: a.id } })') && ui.includes("onEditMe({ altOp: { add: nm } })"));
  assert.ok(ui.includes('setCbAs("alt:" + a.id)'));
});
