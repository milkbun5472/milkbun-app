const test = require("node:test");
const assert = require("node:assert");
const app = require("fs").readFileSync(__dirname + "/../js/app.js", "utf8");
test("phone album photo of her locks her face; both → duo", () => {
  assert.match(app, /const albumHerShot = \(char, scene, again, force\) => \{/);
  assert.match(app, /refs: both \? \[char\.refPhoto, profile\.refPhoto\] : profile && profile\.refPhoto \? \[profile\.refPhoto\] : null/);
  assert.match(app, /albumHerShot\(char, scene, again, whoK === "her"/);
  assert.match(app, /const out = await generateSelfieImage\(pFinal, pRefs, faceShot \? \{ minimalPrompt:[^\n]*\} : \{\}\);/);   // TA露脸那种带上保脸备用稿（2026-10-31）
});
test("recognises her by nickname / common pet names; tells her when she has no ref photo", () => {
  assert.match(app, /宝宝\|宝贝\|老婆\|媳妇\|女朋友/);
  assert.match(app, /但你还没传自己的参考照/);
});

test("她自己发来的自拍只画她、按她自己拍的画；「自拍」不再算合照（2026-10-31）", () => {
  assert.match(app, /const herSelf = \/她\(\?:半夜\|刚才\|今天\|昨晚\|早上\|晚上\)\?\(\?:发来\|发给我\|传来\|自拍\)/);
  assert.match(app, /const both = force \? \(force === "both" && !!char\.refPhoto\) : \(!!char\.refPhoto && !herSelf && \(\/合照\|我们\|一起\|两个人\|和她\|跟她\|我和\/\.test\(scene\) \|\| \(charNamed && herNamed\)\)\);/);
  assert.match(app, /kind: herSelf \? "selfie" : "other"/);
});

test("拍的是他、只是提到她：不画成她（群友 2026-12-07「总把他生成 u」）", () => {
  assert.match(app, /if \(!force && !\(herWord \|\| \/她\|宝宝\|宝贝\|老婆/);   // 光一个「你」不再算她（「你」要当主语或「你的」才算，见下一条）
});

test("「你的侧颜」「偷拍你」算拍她，「为了抱紧你」不算（她 2026-12-08）", () => {
  const src = app.slice(app.indexOf("const youShot = "), app.indexOf("\n", app.indexOf("const youShot = ")));
  const re = eval(src.match(/= (\/.*\/)\.test\(scene\);/)[1]);
  ["你的侧颜", "你睡着了的样子", "偷拍你", "镜头里的你"].forEach(x => assert.ok(re.test(x), x));
  ["保持最佳状态，为了抱紧你", "想你", "等你回来"].forEach(x => assert.ok(!re.test(x), x));
  assert.match(app, /if \(!force && himNamed && !herWord && !\/合照/);
});

test("相册每张写下拍的是谁，画的时候照它（她 2026-12-08「写相册的时候顺手写类型判定」）", () => {
  const phone = require("fs").readFileSync(__dirname + "/../js/phone.js", "utf8");
  assert.match(phone, /\\"who\\":\\"他或她或两个人或没有人\\"/);
  assert.match(phone, /App 画这张照片时照它决定用谁的脸/);
  assert.match(app, /const who = override \? "" : String\(photo\.who \|\| ""\)\.trim\(\);/);   // 改过描述就不信旧的 who
  assert.match(app, /const her = whoK === "him" \|\| whoK === "none" \|\| whoK === "part" \? null : albumHerShot\(char, scene, again, whoK === "her" \|\| whoK === "both" \? whoK : undefined\);/);
  assert.match(app, /const both = force \? \(force === "both" && !!char\.refPhoto\)/);
  assert.match(app, /const faceShot = !her && whoK !== "none"/);
});
