const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const seg = app.slice(app.indexOf("const runOfflineShot = async"), app.indexOf("const reshootOffShot ="));
test("画面里点到名的人有参考照就拉进点名单（她 2026-11-29 群友：npc 锁脸照不锁）", () => {
  assert.match(seg, /const named = pool\.filter\(c => c && c\.id !== char\.id && c\.refPhoto && said\(c\)\);/);
  assert.match(seg, /groupId \? \(\(groups\.find/);                                  // 群里：群成员
  assert.match(seg, /characters\.filter\(o => o && o\.npc && String\(o\.ownerId\) === String\(char\.id\)\)/);   // 单人线下：他的配角
  assert.match(seg, /if \(people\.every\(c => c\.refPhoto\)\)/);                       // 有人没参考照就不改，免得错位
  assert.match(seg, /: \(soloOf \|\| char\);/);
  assert.match(seg, /!arg\.reuseSid/);                                                  // 重拍照原来那份点名单
});
test("群线下「只拍他们（我不入镜）」：点名单里没有她", () => {
  assert.match(app, /const gMe = them \? null : meOfGroup\(groupId\);/);
  assert.match(app, /onShoot: k => groupOfflineShotNow\(offlineGroup\.id, k === "scene" \? "scene" : k === "them" \? "them" : false\)/);
  const comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
  assert.match(comp, /"data-part": "them"/); assert.match(comp, /"只拍他们（我不入镜）"/);
});
test("旁观群线下拍照不带她（她 2026-11-29 群友）", () => {
  assert.match(app, /const _gMe = _gSpect \? \{\} : \(meOfGroup\(group\.id\) \|\| \{\}\);/);
  assert.match(app, /photoMe: !_gSpect && _gShooters\.length > 0/);
  assert.match(app, /const _gm = groupSpectating\(group\) \? \{\} : \(meOfGroup\(group\.id\) \|\| \{\}\);/);
  assert.match(app, /const them = mode === "them" \|\| groupSpectating\(group\)/);
  assert.match(app, /const herIn = !_spect && \(kind === "me" \|\| kind === "duo"\)/);
  assert.match(app, /if \(groupId && \(kind === "me" \|\| kind === "duo"\) && groupSpectating\(/);
});
test("旁观群里按钮的字说清只有他们", () => {
  const comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
  assert.match(comp, /shootSpectate \? "给他们拍张合照" : "拍张合影"/);
  assert.match(comp, /shootSpectate \? "拍下他们这一幕（远镜头）" : "拍这一幕（旁观视角）"/);
  assert.match(app, /shootSpectate: groupSpectating\(offlineGroup\),/);
});
