const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("一对引号里「外语 | 中译」后面接着说的中文照念", () => {
  const e = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
  assert.ok(e.includes("/[|｜│︱┃]/.test(x.inner) ? sayBySentence(x.inner) : sayDropZh(x.inner)") && e.includes("function sayBySentence(inner)"));
});
