// 她 2026-12-21：小房间里也能转账、发红包，只是不走钱包、没额度，卡落在房里
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), rooms = R("chat-rooms.js"), comp = R("components.js");
test("房间不再把转账算主线专属", () => {
  assert.doesNotMatch(rooms.slice(rooms.indexOf("const MAIN_ONLY_FIELDS"), rooms.indexOf("];", rooms.indexOf("const MAIN_ONLY_FIELDS"))), /"transfer"/);
});
test("他发：房里落在 chatKey、标 play；不看他钱包", () => {
  assert.match(app, /postCharTransfer\(charId, Number\(parsed\.redPacket\.amount\), parsed\.redPacket\.note \|\| "", sideRoom \? \{ packet: true, play: true \} : \{ packet: true \}, sideRoom \? chatKey : undefined\)/);
  assert.match(app, /const _w = _play \? null : charWalletRef\.current\[charId\];/);
  assert.match(app, /pChat\(key \|\| charId, p => \[\.\.\.p, \{\n\s+role: "assistant",/);
});
test("收退：play 那张只改状态留回执，不动钱；你在房里发也落房里", () => {
  const i = app.indexOf("const respondTransfer = "), seg = app.slice(i, i + 1600);
  assert.match(seg, /if \(card\.play\) \{/);
  assert.doesNotMatch(seg.slice(seg.indexOf("if (card.play)"), seg.indexOf("return;", seg.indexOf("if (card.play)"))), /changeWallet|adjustCharBalance/);
  assert.match(app, /sendTransfer\(activeChar\.id, amount, note, \{ play: true, \.\.\.\(packet \? \{ packet: true \} : \{\}\) \}, window\.ChatRooms\.chatKey\(activeChar\.id, activeRoomId\)\)/);
  assert.match(comp, /\(m\.play \? " · 这间房里的" : ""\)/);
});
