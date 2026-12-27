// 她 2026-12-21：给角色发图那里加「生成别的」（风景、猫猫……，不画人）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), comp = R("components.js");
test("照片面板多一格「生成别的」，走空景那条、以她的名义发；他读到的是她拍的照片不是自拍", () => {
  assert.match(comp, /\.\.\.\(onShootOther && !selfMode \? \[\["other", "生成别的"\]\] : \[\]\)/);
  assert.match(comp, /if \(specialKind === "photo" && photoSendMode === "other"\)/);
  assert.match(app, /const shootOtherOnline = \(charId, chatKey, scene\) =>/);
  assert.match(app, /photoKind: "view", content: "\[照片\] " \+ desc/);
  assert.match(app, /m\.photoKind === "view" \? "发来一张她拍的照片（画面里没有人）"/);
});
test("群聊也有「生成别的」：同一条空景路、以她的名义发进群", () => {
  assert.match(comp, /\.\.\.\(onShootOther \? \[\["other", "生成别的"\]\] : \[\]\)/);
  assert.match(comp, /if \(groupPhotoMode === "other"\)/);
  assert.match(app, /const shootOtherGroup = \(groupId, scene\) =>/);
  assert.match(app, /onShootOther: scene => shootOtherGroup\(activeGroup\.id, scene\)/);
  assert.match(app, /m\.photoKind === "view" \? "她拍的照片（画面里没有人）"/);
});
