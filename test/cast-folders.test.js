const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("人格档案馆按文件夹看；排序里能放进夹子、改夹子名", () => {
  const s = rd("js/screens-ui.js"), a = rd("js/app.js");
  const b = s.slice(s.indexOf("function Cast({"), s.indexOf("function CastForm("));
  assert.ok(b.includes('loadJSON("x_castDir", "")') && b.includes("h(StateTplDirTabs, {") && b.includes('"data-wk": "castdirbtn"') && b.includes("onRenameFolder(dir, to)"));
  assert.ok(a.includes("onFolder: (id, f) => pC(") && a.includes("onRenameFolder: (from, to) => pC("));
});
