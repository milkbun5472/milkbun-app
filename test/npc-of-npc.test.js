const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("配角也能生成自己身边的人：详情页一块、关系页能挑配角当主人", () => {
  const cm = rd("js/components.js"), app = rd("js/app.js"), ui = rd("js/screens-ui.js");
  assert.ok(/"data-wk": "npcgenkids"/.test(cm) && /onGenNpcs\(cur\.id,/.test(cm) && /onGenNpcs: onGenNpcs, npcBusy: npcBusy,/.test(cm));
  assert.ok(/onGenNpcs: \(hostId, ask, n\) => createNpc\(hostId, ask, n\),/.test(app));
  assert.ok(/\(npcList \|\| \[\]\)\.map\(ch => pickCard\(ch\.id, c\.meChar === ch\.id/.test(ui));
});
test("一次最多 10 个，两处挑数量都照 NPC_GEN_PICKS", () => {
  const e = rd("js/engine.js"), cm = rd("js/components.js"), ui = rd("js/screens-ui.js");
  assert.ok(/const NPC_GEN_MAX = 10, NPC_GEN_PICKS = \[1, 2, 3, 5, 8, 10\];/.test(e) && /Math\.min\(NPC_GEN_MAX,/.test(e));
  assert.ok(/NPC_GEN_PICKS/.test(cm) && /NPC_GEN_PICKS/.test(ui));
});
