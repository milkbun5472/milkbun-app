// 群友 2026-12-18（iOS 26 Safari 网页版）右边露一条：别让 Safari 为了装超出的东西把整页缩小
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
test("viewport 带 shrink-to-fit=no；html/body/#root 横向裁掉", () => {
  assert.match(html, /<meta name="viewport" content="[^"]*shrink-to-fit=no/);
  assert.match(html, /html, body, #root \{ overflow-x: clip; \}/); assert.doesNotMatch(html, /#root \{ max-width: 100vw/);
});
