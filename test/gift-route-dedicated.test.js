// 她 2026-12-30：收到礼物、礼物心声也认角色专线
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("专线 → 线上", () => {
  assert.match(app, /callAI\(apiFor\(charId\) \|\| active, system, \[\{ role: "user", content: "\[收到礼物："/);
  assert.match(app, /callAI\(apiFor\(charId\) \|\| active, system, \[\{ role: "user", content: "\[礼物："/);
});
