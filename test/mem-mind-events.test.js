// 她 2026-12-29：新记忆顺手写「他当时心里」、挂到「事」上；记忆本身不改
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const eng = R("js/engine.js"), app = R("js/app.js"), ui = R("js/screens-ui.js");
test("提取那一枪顺带要 mine 和 ev，不另调用", () => {
  assert.match(eng, /· \*\*mine\*\*：这件事发生那一刻，「/);
  assert.match(eng, /"· \*\*ev\*\*：这条是不是一件要过好几天/);
  assert.match(app, /extractMemories\(bgActive, ctxFor\(char\), msgs, \{ existing: existing, openList: openList, events: openEvents, noMind \}\)/);
});
test("另存在 x_memMind / x_memEvents，记忆行不带这两格", () => {
  assert.match(app, /saveJSON\("x_memMind", mind\)/);
  assert.match(app, /saveJSON\("x_memEvents", \{ ev, of \}\)/);
  const i = app.indexOf("const entry = {", app.indexOf("const extractAndAddForChar")), b = app.slice(i, app.indexOf("};", i));
  assert.ok(!/mine|\bev:/.test(b), "记忆本身多了字段");
});
test("给他看的时候带心里那句、事只带一次", () => {
  const i = eng.indexOf("const MEM_EV_ITEMS"), j = eng.indexOf("function formatMemLib");
  const store = { x_memMind: { m1: { t: "其实挺怕她生气", by: "live" } }, x_memEvents: { ev: { e1: { title: "搬家", charId: "c", done: false, ts: 1, items: [{ id: "m0", text: "她说要搬家" }, { id: "m1", text: "吵了一架" }] } }, of: { m1: "e1", m0: "e1" } } };
  const api = new Function("loadJSON", eng.slice(i, j) + "; return { memMindOf, memEventOf, memOpenEvents };")(k => store[k]);
  assert.equal(api.memMindOf("m1").t, "其实挺怕她生气");
  assert.equal(api.memEventOf("m1").title, "搬家");
  assert.equal(api.memOpenEvents("c").length, 1);
  assert.match(eng, /"；你当时心里："/);
  assert.match(ui, /"data-wk": "memmind"/);
});

test("心里那句第二版：照整张人设和他说话的样子，不总结不拔高，概括的习惯不写", () => {
  assert.match(eng, /心里闪过的那一下/);
  assert.match(eng, /不总结这件事对他意味着什么，不解释自己为什么这么做，不往深情上拔/);
  assert.match(eng, /「习惯」「经常」这种概括出来的事实/);
  assert.match(eng, /\[_c\.persona, _c\.personality, _c\.tagline, _c\.background\]/);
  assert.match(eng, /system \+ personaBlock \+ gameChatSummaryContext\(msgs\)/);
});

test("工程师之眼的那位不写心里；编辑页能改能删心里那句", () => {
  assert.match(app, /const noMind = !!\(settingsFor\(charId\) \|\| \{\}\)\.engineerEyes;/);
  assert.match(eng, /\(opts\.noMind \? "" : "· \*\*mine\*\*/);
  assert.match(ui, /"data-wk": "memedmind"/);
  assert.match(ui, /else delete mm\[entry\.id\]; saveJSON\("x_memMind", mm\)/);
});

test("墙上点了哪个人，就能对谁「从最近的聊天抽一次」", () => {
  assert.match(ui, /const pickChar = focusChar \|\| \(filter && filter !== "all"/);
  assert.match(ui, /!inRoom && pickChar && \(onExtractFor \|\| pickImportable\)/);
});
