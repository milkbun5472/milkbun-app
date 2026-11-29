// 外语角色写给她看的字，处处带中译（她 2026-11-29「我已经来来回回无数次让你把所有翻译都接上了 但是每次都会有漏」）
//   规矩按「写给她看的」判、不再一处处点名；出屏一律走公共出口 transShow（外语带译文，老数据挂「译」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
test("双语规矩：凡是 TA 亲手写、摆到她眼前的字段都带", () => {
  assert.match(R("engine.js"), /凡是 TA 亲手写、会摆到她眼前的文字】都算/);
});
test("卡片出屏都过 transShow：礼物、红包、亲属卡、情书、文件、赌约、要手机、塔罗、约会时间、同人续写摘录", () => {
  const c = R("components.js");
  for (const re of [/transShow\(note\)/, /transShow\(d\.note\)/, /transShow\(rp\.message \|\| "恭喜发财，大吉大利"\)/, /transShow\(message \|\| "恭喜发财，大吉大利"\)/,
    /"「", transShow\(note\), "」"/, /transShow\(m\.content \|\| ""\)/, /transShow\(m\.text \|\| ""\)/, /"赌：", transShow\(m\.wager\)/, /"彩头：", transShow\(m\.wager\)/,
    /transShow\(m\.content \|\| "手机给我看看。"\)/, /transShow\(m\.ask\)/, /row\(I\.cal, transShow\(w\.text\)\)/, /transShow\(m\.content\), "…"/]) assert.match(c, re);
  assert.ok(!/function BiLine\(/.test(c), "只留公共出口一份");
});
test("时刻、问一句、限时动态回复、相机旅行／电影／平行人生都过公共出口；画进图里的带括号中文", () => {
  assert.match(R("shike-core.js"), /transShow\(sk\.title \|\| ""\)/);
  assert.match(R("ask-slip.js"), /transShow\(a\.what \|\| ""\)/);
  assert.match(R("stories.js"), /transShow\(r\.text\)/);
  const st = R("camera-story.js"), tr = R("camera-trip.js");
  for (const re of [/TX\(l\.line\)/, /TX\(x\.a\)/, /TX\(w\.card\.letter\)/, /TX\(pw\.finale\.letter\)/, /TX\(x\.caption\)/, /TX\(c\.secret\)/, /h\("span", null, TX\(v\)\)/, /flat\(l\.line\)/, /flat\(c\.letter\)/]) assert.match(st, re);
  for (const re of [/TX\(t\.text\)/, /TX\(c\.mishap\)/, /TX\(j\.summary\)/, /flat\(t\.text\)/]) assert.match(tr, re);
});
