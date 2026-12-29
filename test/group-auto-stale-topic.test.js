// 群友 2026-12-29：群里自己聊老接着已经过去的话头；她回「好的」也被当成要道歉晚回
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.resolve(__dirname, "..", "js/app.js"), "utf8");
test("顺着接要看那件事此刻还在不在发生；她只是收尾不用专门回", () => {
  assert.match(app, /那件事要是已经过去了（那个时段过了、人已经在干别的），就别再接着说它/);
  assert.match(app, /if \(rgOpts\.auto && tail\.length\) userContent \+= "\\n\\n【她上面那几句】/);
});
