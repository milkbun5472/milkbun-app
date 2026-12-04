// 满级卡面跟初始卡面穿同一身（她 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = app.indexOf("const shotFit = alt && !freeFit"); assert(i > 0);
const line = app.slice(i, app.indexOf("\n", i));
assert(/!String\(char\.photoOutfit/.test(line), "他自己锁了衣服的照锁的");
const re = new Function("return " + line.match(/\.match\((\/[^\n]*?\/i)\)/)[1])();
assert.equal((String("pose＝回头；outfit＝黑色高领毛衣、灰呢大衣；light＝窗光").match(re) || [])[1].trim(), "黑色高领毛衣、灰呢大衣");
assert(/shotFit \? Object\.assign\(\{\}, char, \{ photoOutfit: shotFit \}\)/.test(app), "锁进 photoOutfit，图像端最认这一格");
assert(/freeFit \? Object\.assign\(\{\}, char, \{ photoOutfit: limFit \}\) : shotFit/.test(app), "生日/IF/纪念日照特意那身");
console.log("ok");
// 限时池等分镜没写衣服的：第一面那张图当最后一张参考图，只照衣服
assert(/const fitRef = alt && card\.face && !\(card\.hiddenImgs \|\| \[\]\)\.includes\(card\.face\)/.test(app), "满级那面带上第一面的图");
assert(/const refs = \[char\.refPhoto, duo && meP && meP\.refPhoto, fitRef\]/.test(app), "放在最后一张");
assert(app.includes("【衣服参考】最后一张参考图是这张卡的第一面") && app.includes("就是这一面要穿的——款式、颜色、面料、配饰都照它；脸和长相照前面的参考照，构图、姿势、光和背景都不要照这张"));
assert(/generateSelfieImage\(promptOut, refs\.length/.test(app), "发出去的是带衣服参考那句的");
console.log("ok2");
