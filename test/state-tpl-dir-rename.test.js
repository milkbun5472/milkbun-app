const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("心声卡夹子能改名，改成已有名字就并夹", () => {
  const cm = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = cm.slice(cm.indexOf("function StateTplShelf("), cm.indexOf("function StateTplShelf(") + 9000);
  assert.ok(/"data-wk": "statetpldirrename"/.test(b) && /edit && dir \?/.test(b));
  assert.ok(b.includes('String(x.folder || "").trim() === dir ? Object.assign({}, x, { folder: to })'));
});
