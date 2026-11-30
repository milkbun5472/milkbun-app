const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("SR 正文一千到一千二百字（她 2026-11-29）", () => {
  const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  assert.match(s, /SR: "SR 卡＝短篇：一件有前因后果的小事，正文（open 加 rest）一千到一千二百字/);
  assert.match(s, /前因、事情怎么变、怎么收尾，各写出场景来，不是一句带过/);
});
