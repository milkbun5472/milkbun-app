// 花札接进小游戏：列表、牌桌、开局页、懒加载都挂上（她 2026-12-08）
const fs = require("fs"); const assert = require("assert");
const g = fs.readFileSync(__dirname + "/../js/games.js", "utf8"), list = fs.readFileSync(__dirname + "/../js/games-list.js", "utf8"), idx = fs.readFileSync(__dirname + "/../index.html", "utf8");
assert.ok(/key: "hanafuda"[^\n]*min: 2, max: 4/.test(list));
assert.ok(g.includes('if (session.game.key === "hanafuda" && window.HanafudaCore) return h(HanafudaGame, engineProps);'));
assert.ok(/function HanafudaGame\(props\)/.test(g) && /function HfCard\(props\)/.test(g));
assert.ok(/hanafuda: "pai"/.test(g), "挂在「牌」那一架");
assert.ok(/data-src="js\/hanafuda-core\.js\?v=/.test(idx));
assert.ok(/hfRounds: game\.key === "hanafuda" \? hfRounds : undefined/.test(g));
console.log("ok");
// 规则那一折从零讲起、每个役摆真牌（她 2026-12-09「还是看不懂」）
assert.ok(/function HfRules\(props\)/.test(g) && /h\(GameRulesFold, \{ t: t, part: "hanafuda", title: "花札怎么打" \}, h\(HfRules, \{ t: t \}\)\)/.test(g));
console.log("ok2");
// 能吃的发光、长按翻面看是什么牌（她 2026-12-09）
assert.ok(/function HfInfo\(props\)/.test(g) && /setTimeout\(function \(\) \{ lp\.current\.fired = true; setInfo\(true\); \}, 450\)/.test(g));
assert.ok(/if \(lp\.current\.fired\) \{ lp\.current\.fired = false;/.test(g), "长按松手不算点击");
assert.ok(/hfGlow 1\.4s ease-in-out infinite/.test(g));
console.log("ok3");
