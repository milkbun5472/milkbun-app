// 群友 2026-12-05：旧档的人设也要能从文件导入
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
test("编辑档案的人设框底下有从文件导入，原来有字先问", () => {
  assert.match(ui, /"data-wk": "castfpersonafile"/);
  assert.match(ui, /readOfflineStyleDocument\(f\)/);
  assert.match(ui, /用这份文件换掉现在的人设？/);
});
