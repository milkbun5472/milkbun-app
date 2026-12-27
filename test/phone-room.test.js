const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/phone-ui.js", "utf8");
test("查手机能换到小房间里的他：按「人@房间」分开存、用那间房的上下文（群里 2026-12-05）", () => {
  assert.match(app, /const phoneRoomChar = \(c, rid\) =>/);
  assert.match(app, /id: c\.id \+ "@" \+ rid, _realId: c\.id, _roomId: rid/);
  assert.match(app, /roomContextFor\(real, window\.ChatRooms\.chatKey\(real\.id, room\.id\), room, \{ chat: true \}\)/);
  assert.match(app, /phones: _inRoom \? \{ \.\.\.phones, \[selPhone\]: \(phones \|\| \{\}\)\[_vc\.id\] \|\| \{\} \} : phones/);
  assert.match(app, /onGenApp: _v\(genPhoneApp\)/);
  for (const f of ["onTransferAs: _no(", "onWatchStart: _no(", "onDelFriend: _v(", "onRemark: _v(", "phoneChatKey(char)"]) assert.ok(app.includes(f), f);
  assert.match(app, /setSelPhone\(char\._realId \|\| char\.id\)/);
  assert.match(ui, /"data-wk": "phoneroombtn"/); assert.match(ui, /onPhoneRoom && \(phoneRooms \|\| \[\]\)\.length > 1 \? h\("div", \{ "data-wk": "phoneroompick"/);   // 2026-12-23 换房间挪进点头像那张
});
