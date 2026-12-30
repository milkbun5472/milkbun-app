// 她 2026-12-29：主动消息条条都在点她安静、最后「算了我接着去干嘛」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("隔一阵主动开口：她没出声这件事放在一边，说完就停", () => {
  assert.match(app, /Ta 这一阵没出声，这件事放在一边，不当成这次开口的话题/);
  assert.match(app, /说完你想说的就停在那儿，不用另外加一句替自己收场的话/);
});
