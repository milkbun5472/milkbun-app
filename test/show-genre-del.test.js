const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("真人秀想出来的题材能删、题材是一类节目（她 2026-12-04）", () => {
  assert.match(s, /"data-part": "delgenre"/);
  assert.match(app, /name 是节目的类型，跟「恋爱真人秀」「荒野求生」「旅行综艺」同一个层级/);
});
