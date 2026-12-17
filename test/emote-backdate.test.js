const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
test("补发那一轮的表情跟着那一轮的时间，不记成现在", () => {
  const i = src.indexOf("const sendEmoteKw = async kw =>"), b = src.slice(i, i + 1500);
  assert.ok(/const bd = Number\(opts\.backdateTs\) \|\| 0;/.test(b) && /m\.turnId === turnId \? Math\.max/.test(b) && /last \? last \+ 1000 : bd/.test(b));
});
