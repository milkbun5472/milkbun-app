const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("主动消息只往回推一小时以内（群里 2026-12-04）", () => {
  assert.match(s, /const _back = _cross && Date\.now\(\) - _cross <= 3600000 \?/);
});
