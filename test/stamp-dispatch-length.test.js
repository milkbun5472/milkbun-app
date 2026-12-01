// 她 2026-12-01「为啥派遣见闻那么短」：篇幅跟着待了多久走，不再三层往短了要
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("派遣见闻篇幅跟着时长走", () => {
  const a = app.indexOf('if (d.mode === "dispatch") {'), blk = app.slice(a, app.indexOf("schemaHint:", a));
  assert.match(blk, /篇幅照这一趟有多长来：/);
  assert.match(blk, /写几百字/); assert.match(blk, /一千字左右/); assert.match(blk, /一两千字/);
  assert.ok(!/别的一笔带过；一段别太长，别写成总结/.test(blk), "那句往短了要的话还在");
});
