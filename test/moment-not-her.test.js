// 群友 2026-12-05「朋友圈会串号」：评论里顶着她任何一个名字（主名、面具名、这一刻的名字）的那条一律不落
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("朋友圈评论：她的名字一个都不许被模型拿去说话", () => {
  assert.match(app, /const herNames = new Set\(\[meName, momentMeName\(mom\), profile && profile\.name, \.\.\.\(masks \|\| \[\]\)\.map/);
  assert.match(app, /!isHer\(r\.author\)/);
});
