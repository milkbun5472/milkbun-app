const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("盲盒能一键勾满眼下这一夹，全勾了再点全不勾", () => {
  const cm = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = cm.slice(cm.indexOf("function StateTplBoxPick("), cm.indexOf("function StateTplEditor("));
  assert.ok(/"data-wk": "statetplboxall"/.test(b));
  assert.ok(b.includes("Array.from(new Set(box.concat(shelf.map(x => x.id))))"));
  assert.ok(b.includes("box.filter(id => !shelf.some(x => x.id === id))"));
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "js/theme-studio.js"), "utf8").includes('"statetplboxall"'));
});
