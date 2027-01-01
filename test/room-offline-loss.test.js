// 她 2027-01-01：小房间里的线下总是丢
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("线下经过卡放回往期／重新总结，存进小房间那一份", () => {
  assert.match(app, /loadJSON\("x_offline:" \+ \(threadKey \|\| ownerId\), \[\]\)/);
  assert.match(app, /else pOffline\(threadKey \|\| ownerId, l => put\(l\)\)/);
});
test("文字库没读完前不拿旧的当底写线下", () => {
  assert.match(app, /const pOffline = \(scopeKey, updater\) => \{ if \(offVaultWait\(\(\) => pOffline\(scopeKey, updater\)\)\) return;/);
});
