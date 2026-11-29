// 礼物附言、存进时刻也带中译（群友 2026-11-29：礼物附言俄语没译文、存进时刻写成了中文）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
test("双语规矩点名礼物附言和存进时刻；卡片上劈开显示；存的时候不把译文截掉", () => {
  assert.match(R("engine.js"), /gift\.note）、把这一刻存进时刻时写的标题和那一句（keepMoment 的 title、why）/);
  const c = R("components.js"); assert.match(c, /function BiLine\(/); assert.match(c, /h\(BiLine, \{ text: note \}\)/); assert.match(c, /h\(BiLine, \{ text: d\.note \}\)/);
  const sk = R("shike-core.js"); assert.match(sk, /h\(BiLine, \{ text: sk\.title/); assert.match(sk, /h\(BiLine, \{ text: mm \? mm\[2\] : ln/);
  const app = R("app.js"); assert.match(app, /parsed\.keepMoment\.title\)\.trim\(\)\.slice\(0, 90\)/); assert.match(app, /\.trim\(\)\.slice\(0, 240\);   \/\/ 外语附言/);
  assert.ok(R("theme-studio.js").includes('["bizh"'));
});
