// 她 2026-12-01「心声群聊也在最前面吗」→「做吧」：群聊、群线下（一人一拍）也先写心声
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("群聊：thought 紧跟 name，先写；说明里带 THOUGHT_FIRST", () => {
  assert.match(app, /通发言 \{\\"name\\":\\"成员名\\"" \+ thoughtFirstField \+ ",\\"text\\":/);
  assert.match(app, /_gThoughtIs \+ \(typeof THOUGHT_FIRST === "string" \? THOUGHT_FIRST : ""\)/);
  const a = app.indexOf("const thoughtField = gs.memoryInterop"), b = app.indexOf("const ", a + 40);
  assert.ok(!/\\"thought\\":/.test(app.slice(a, b)), "后面那一格不再重复要 thought");
});
test("群线下一人一拍：thought 排在 scene 前面", () => {
  assert.match(eng, /\{\\"beats\\":\[\{\\"name\\":[^\n]*?\\"thought\\":[^\n]*?\\"scene\\":/);
  assert.match(eng, /THOUGHT_ORIGIN \+ \(novel \? "" : THOUGHT_FIRST\)/);
});
test("心声是 TA 自己心里的声音，回几条、写多长是写字的人的事（她 2026-12-01 心声里冒出「控频，1-2条短气泡」）", () => {
  assert.match(eng, /const THOUGHT_FIRST = "[^"]*thought 是 TA 这个人自己心里的声音[^"]*回几条、写多长、用什么语气，是写字的人安排的事/);
});
