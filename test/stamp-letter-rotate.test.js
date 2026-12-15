const test = require("node:test"), assert = require("node:assert");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("今天的信按最久没寄的轮", () => {
  const i = src.indexOf("const stampLetterSweep");
  const body = src.slice(i, i + 2500);
  assert.ok(/letterSentAt/.test(body));
  assert.ok(!/pool\[Math\.floor\(Math\.random\(\) \* pool\.length\)\]/.test(body));
});
