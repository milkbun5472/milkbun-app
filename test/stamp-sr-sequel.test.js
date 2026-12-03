// 她 2026-12-01「这个后来也太敷衍了」：SR 的 sequel 说清是隔了些日子的另一场戏、四五百字、那件事留下了什么
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("SR 后来：隔了些日子的另一场戏，四五百字", () => {
  assert.match(app, /sequel 是「后来」：隔了些日子[^"]*四五百字[^"]*那件事在后来留下了什么/);
  assert.ok(!/sequel 是过了一阵以后的一小段后续/.test(app));
});
