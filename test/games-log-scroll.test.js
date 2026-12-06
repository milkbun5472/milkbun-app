// 她 2026-12-05「政变玩着再前一点的聊天记录就没了，翻都翻不到」：牌桌记录栏往上翻得到整局，不是只摆最近 12 行
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const g = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
test("CardLog 摆整局（最多 400 行），能往上翻", () => {
  const i = g.indexOf("function CardLog("), b = g.slice(i, g.indexOf("\n  }", i));
  assert.match(b, /props\.log\.slice\(-400\)/);
  assert.doesNotMatch(b, /slice\(-12\)/);
  assert.match(b, /overflowY: "auto"/);
});
