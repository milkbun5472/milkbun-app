// 线下老的那排文风收进文风台（她 2026-12-12「这俩是不是一样的，收一下」）
const test = require("node:test"); const assert = require("node:assert/strict"); const fs = require("fs"); const vm = require("vm");
const src = fs.readFileSync(__dirname + "/../js/style-presets.js", "utf8");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const builtin = eng.slice(eng.indexOf("const OFFLINE_STYLES = ["), eng.indexOf("];", eng.indexOf("const OFFLINE_STYLES = [")) + 2);
function boot(store) {
  const ctx = { window: {}, loadJSON: (k, d) => k in store ? JSON.parse(store[k]) : d, saveJSON: (k, v) => { store[k] = JSON.stringify(v); }, console };
  vm.createContext(ctx); vm.runInContext(builtin + "\n" + src, ctx);
  return { SP: ctx.window.StylePresets, OFF: vm.runInContext("OFFLINE_STYLES", ctx) };
}
test("内置五种和她自己加的都变成文风台的预设，字一个不差、id 照老 key 接得上", () => {
  const store = { x_offlineStyles: JSON.stringify([{ key: "custom_1", name: "我的四千字", prompt: "很长的一份文风", custom: true }]) };
  const { SP, OFF } = boot(store);
  const list = SP.list();
  OFF.filter(x => x.key !== "default").forEach(x => {
    const p = list.find(y => y.id === SP.oldId(x.key));
    assert.ok(p, "少了 " + x.name); assert.equal(p.name, x.name); assert.equal(SP.textFor(p, "offline", {}), x.prompt);
  });
  const mine = list.find(y => y.id === SP.oldId("custom_1"));
  assert.equal(SP.textFor(mine, "offline", {}), "很长的一份文风");
  assert.ok(store.x_offlineStyles.includes("custom_1"), "老的那份原样留着");
});
test("删掉的不会再冒出来，也不重复加", () => {
  const store = {};
  let { SP } = boot(store);
  const n = SP.list().length;
  SP.remove(SP.oldId("film"));
  ({ SP } = boot(store));
  assert.equal(SP.list().length, n - 1);
  assert.ok(!SP.list().some(p => p.id === SP.oldId("film")));
});
test("线下只摆一个「文风」：默认＋文风台每一份，老 key 打开时接到搬过去那份", () => {
  const comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
  assert.match(comp, /const oldKey = !online && !presetOn && styleKey && styleKey !== "default" && SP && SP\.oldId \? SP\.oldId\(styleKey\) : ""/);
  assert.match(comp, /chip\("__default", "默认", useDefault/);
});
