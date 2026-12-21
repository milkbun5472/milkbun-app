const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
test("角色出题可挑 8/20/40，多的分组换方向", () => {
  assert.match(comp, /\[8, 20, 40\]\.map\(n => h\("button", \{ key: n, "data-wk": "anoncharaskcount"/);
  assert.match(comp, /onCharAsk\(c, askN\)/);
  assert.match(app, /const brewCharAnonQs = async \(char, nAsk\) =>/);
  assert.match(app, /_askGroups = Math\.ceil\(_askN \/ 10\)/);
  assert.match(app, /\.slice\(0, _askN \+ 4\)/);
});
