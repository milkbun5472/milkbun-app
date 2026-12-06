// 小游戏里开口的生成要贴人设、说人话（她 2026-10-11：擂台、一起学修过，小游戏也看看）：
// 原来只递「真实水平」不递人设，全桌一个腔；还有一条写死的口气例句（违反不放内容样本）。
const test = require("node:test");
const assert = require("node:assert/strict");
const g = require("node:fs").readFileSync(require.resolve("../js/games.js"), "utf8");

test("共用一条 VOICE_RULE 和 voiceBrief，开口的那几处都接上了", () => {
  assert.match(g, /const VOICE_RULE = "【是这个人在说话 · 说人话】/);
  assert.match(g, /function voiceBrief\(p(, q)?\)/);
  // 2026-10-22 抽成公共的：开口那几处都走 gameVoiceRules()（里面就是 AC + VOICE_RULE + SKILL_RULE + 语域那几条）
  assert.match(g, /return AC \+ VOICE_RULE \+ SKILL_RULE \+/);
  assert.ok((g.match(/gameVoiceRules\(\)/g) || []).length >= 25);
  assert.match(g, /const sys = gameVoiceRules\(\) \+ "「" \+ gameZh/);
  assert.ok((g.match(/voiceBrief\((s|v|d|p|out)(, \w+)?\)/g) || []).length >= 12);
  assert.doesNotMatch(g, /好的口气示例/);
});
test("狼人杀拼座位时把人设带上，不然 voiceBrief 拿不到", () => {
  assert.match(g, /priv: privateFor\(p, list\), persona: p\.persona, char: p\.char/);
  assert.match(g, /skill: d\.skill, persona: d\.persona, char: d\.char, priv: privateFor\(d, list\)/);
  assert.match(g, /priv: privateFor\(p, players\), persona: p\.persona, char: p\.char/);
});
