// 她 2026-12-05「然后最近聊天带进去了吧？」「还有玩游戏的人之间的关系」：牌桌座位统一带关系网和最近聊天，出牌、接话、吐槽都用这一份
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const g = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
test("座位带关系网和最近聊天；出牌提示、随口接话、吐槽三处都读它", () => {
  assert.match(g, /function seatTies\(c, seated\)/);
  assert.match(g, /ties: seatTies\(c, seated\), recent: cfg\.injectChat && props\.recentChatFor/);
  assert.match(g, /p\.ties \? "\\n【跟桌上这几位的关系】" \+ p\.ties/);          // seatIdentity：出牌
  assert.match(g, /p && p\.ties \? "\\n   跟桌上这几位的关系：" \+ p\.ties/);   // voiceBrief：随口接话
  assert.match(g, /c\.ties \? "\\n【跟桌上这几位的关系】" \+ c\.ties/);          // seatTalk：吐槽
  for (const f of ["loveletter.js", "chuanhua.js"]) assert.doesNotMatch(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), /【你们最近聊的】/, f + " 别再自己另拼一份最近聊天");
});
test("全部小游戏：关系网和最近聊天只走 seatBg 这一份，不再各拼", () => {
  assert.match(g, /function seatBg\(props, c, seated, n\)/);
  assert.doesNotMatch(g, /【最近在聊】|近况参考：|（近况：|【你们最近在聊的】/, "还有地方自己拼最近聊天");
  const dg = fs.readFileSync(path.join(__dirname, "..", "js", "date-game.js"), "utf8");
  assert.match(dg, /GameShared\.seatBg/);
  const rg = fs.readFileSync(path.join(__dirname, "..", "js", "romance-game.js"), "utf8");
  assert.doesNotMatch(rg, /props\.recentChatFor\(char\.id\)/);
});
test("记忆按话题召回：开局背景、随口接话、吐槽都翻记忆库（她 2026-12-05「特别是聊天的时候需要根据话题召回记忆」）", () => {
  assert.match(g, /function memLine\(key, q, n, label\)/);
  assert.match(g, /GAME_MEM = props\.memFor \|\| null;/);
  assert.match(g, /const topic = String\(view \|\| ""\)\.slice\(-500\)/);
  assert.match(g, /voiceBrief\(p, topic\)/);
  assert.match(g, /memLine\(c\.key \|\| c\.id, \[why/);
  const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
  assert.match(app, /memFor: \(charId, q, n\) =>/);
});
