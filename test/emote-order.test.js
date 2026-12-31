// 她 2026-12-31 群友：AI 老挑靠前那几版——每轮打乱 + 每个角色能排先后
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), cmp = R("js/components.js");
test("排过的在前、没排的打乱跟后", () => {
  const i = app.indexOf("const emoteShuffle"), j = app.indexOf("const emotesForPrompt");
  const store = { x_emoteOrder: { c: ["p3"] } };
  const f = new Function("loadJSON", app.slice(i, j) + "; return emotePacksForPrompt;")(k => store[k]);
  const packs = [{ id: "p1", emotes: [1] }, { id: "p2", emotes: [2] }, { id: "p3", emotes: [3, 4] }];
  const out = f("c", packs);
  assert.equal(out[0].id, "p3"); assert.equal(out.length, 3);
  assert.deepEqual(out.slice(1).map(x => x.id), ["p1", "p2"]);   // 打乱默认关：没排的照表情库顺序
});
test("单聊、群聊都按给模型看的顺序列；设置里有排列页", () => {
  assert.match(app, /const gEmoteRows = members\.map\(c => \{ const l = emotesForPrompt\(c\.id\)/);
  assert.match(app, /const _pPacks = emotePacksForPrompt\(charId/);
  assert.match(cmp, /h\(EmoteOrderPicker, \{ charId: character\.id \}\)/);
});

test("打乱有开关：关着照表情库顺序", () => {
  assert.match(app, /const emoteShuffle = a => \{ \/\* 默认关（她 2026-12-31「默认关着吧」） \*\/ if \(!loadJSON\("x_emoteShuffleOn", false\)\) return a\.slice\(\);/);
  assert.match(R("js/screens-ui.js"), /"data-wk": "emoshufrow"/);
});
