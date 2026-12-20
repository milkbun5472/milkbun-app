const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("小房间也用自己写的心声卡：抽盲盒、存自加的栏，都记在房间自己那份", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.ok(a.includes("((sideRoom ? roomStatesRef.current[chatKey] : statesRef.current[charId]) || {}).tplId"));
  assert.ok(a.includes("pickStateExtra(_tplTurn, roomTurnState && roomTurnState.extra) : null, tplId: _tplRoll ? _tplRoll.id : null"));
  assert.ok(a.includes("if (meta && meta.extra && typeof meta.extra === \"object\" && Object.keys(meta.extra).length) local.extra = meta.extra;"));
  assert.ok(a.includes("roomCard ? (typeof stateTplForTurn === \"function\" ? stateTplForTurn(settingsFor(scc.id), (roomStates[stateCardRoomKey] || {}).tplId)"));
});
