// 她 2026-12-29：主动消息条条都在点她安静、最后「算了我接着去干嘛」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("隔一阵主动开口：她没出声这件事放在一边，说完就停", () => {
  assert.match(app, /隔得久了，就直接开个新话头/);
  assert.match(app, /想 Ta 的话可以说一句，不过不是每回来都要提/);
  assert.match(app, /说完你想说的就停在那儿，不用另外加一句替自己收场的话/);
});

test("接旧话头照那时候的事来说，不当刚刚", () => {
  assert.match(app, /不当成刚刚还在说的话直接往下接/);
});
