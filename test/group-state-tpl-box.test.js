const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const comp = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
// 桩照写入方：架子 x_stateTplShelf 里一张 { id, name, tpl:{html,fields} }（stateTplShelf 读的就是它）
function load(shelf) {
  const a = comp.indexOf("function stateTplFor("), b = comp.indexOf("function pickStateExtra(", a);
  assert.ok(a > 0 && b > a);
  const ctx = { Math, JSON, loadJSON: (k, d) => d,
    cleanStateTpl: t => t && t.html ? { html: t.html, fields: t.fields || [] } : null,
    stateTplShelf: () => shelf };
  vm.createContext(ctx); vm.runInContext(comp.slice(a, b), ctx);
  return ctx;
}
const shelf = [{ id: "s1", name: "甲", tpl: { html: "<div>甲</div>", fields: [{ name: "脑内" }] } }, { id: "s2", name: "乙", tpl: { html: "<div>乙</div>", fields: [] } }];
test("群开了盲盒：从群的盲盒抽", () => {
  const c = load(shelf);
  const r = c.stateTplPickGroup({ stateTplBox: ["s1"] }, { stateTpl: { html: "<i>私</i>" } }, null);
  assert.strictEqual(r.id, "s1"); assert.strictEqual(r.from, "groupbox");
});
test("群写了一张、没开盲盒：用群那张，没带栏就借他自己那套的栏", () => {
  const c = load(shelf);
  const r = c.stateTplPickGroup({ stateTpl: { html: "<b>群</b>" } }, { stateTpl: { html: "<i>私</i>", fields: [{ name: "私栏" }] } }, null);
  assert.strictEqual(r.tpl.html, "<b>群</b>"); assert.strictEqual(r.tpl.fields[0].name, "私栏"); assert.strictEqual(r.id, null);
});
test("群什么都没设：照他私聊——开了盲盒各抽各的，没开就他那张", () => {
  const c = load(shelf);
  assert.strictEqual(c.stateTplPickGroup({}, { stateTplBox: ["s2"] }, null).id, "s2");
  const own = c.stateTplPickGroup({}, { stateTpl: { html: "<i>私</i>" } }, null);
  assert.strictEqual(own.tpl.html, "<i>私</i>"); assert.strictEqual(own.from, "own");
  assert.strictEqual(c.stateTplPickGroup({ stateTplBox: ["s1"], stateTplBoxOff: true }, { stateTpl: { html: "<i>私</i>" } }, null).from, "own", "群盲盒关着＝不抽");
});
test("群设置里有盲盒、存进群设置；群里每轮按人抽、记 tplId", () => {
  const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.ok(comp.includes("stateTplBox: gStateTplBox, stateTplBoxOff: !!gStateTplBoxOff"));
  assert.ok(comp.includes("    onBox ? h(StateTplBoxPick,"));
  assert.ok(app.includes('if ("tplId" in data && (patch.thought || data.extra)) patch.tplId = data.tplId || null;'));
});
