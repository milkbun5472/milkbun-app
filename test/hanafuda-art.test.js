// 花札真牌（她 2026-12-08「做真牌」）：48 张加牌背都在，署名在文件夹里也在牌桌规则里
const fs = require("fs"), path = require("path"), assert = require("assert");
const H = require("../js/hanafuda-core.js"), dir = path.join(__dirname, "..", "assets", "hanafuda");
H.CARDS.map(c => c.id).concat(["back"]).forEach(id => {
  const b = fs.readFileSync(path.join(dir, id + ".png"));
  assert.ok(b.slice(1, 4).toString() === "PNG", id + " 不是 PNG");
});
assert.ok(/Louie Mantia Jr\./.test(fs.readFileSync(path.join(dir, "ATTRIBUTION.md"), "utf8")));
const g = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
assert.ok(/牌面画师 Louie Mantia Jr\.（Wikimedia Commons），按 CC BY-SA 4\.0 授权使用/.test(g));
assert.ok(/"assets\/hanafuda\/" \+ \(props\.back \|\| !c \? "back" : c\.id\) \+ "\.png"/.test(g));
console.log("ok");
