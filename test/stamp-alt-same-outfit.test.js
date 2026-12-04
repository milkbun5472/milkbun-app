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
// 第一面的图不当参考图送（她 2026-12-04「不要送」）
assert(!/fitRef|【衣服参考】/.test(app), "第一面那张图不送");
console.log("ok2");
