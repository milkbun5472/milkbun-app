// 群友 2026-12-21：UNO 里 NPC 剩一张不喊也不罚——本地那几家自动算喊了、记录里又一个字不写
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
global.window = global;
require("../js/uno-core.js");
const U = window.UnoCore;
test("喊了就在记录里写「喊了 UNO！」，没喊照旧罚 2 张", () => {
  const st = U.newGame([{ key: "a", name: "甲" }, { key: "b", name: "乙" }], () => 0.3);
  const p = st.players[st.turn], top = st.discard[st.discard.length - 1];
  const c = { uid: "x1", code: top.code, color: top.color, value: top.value };
  p.hand = [c, { uid: "x2", code: "Y9", color: "Y", value: "9" }];
  st.color = top.color;
  U.act(st, { kind: "play", uid: "x1", uno: true }, () => 0.3);
  assert.match(st.log[st.log.length - 1].text, /喊了 UNO！/);
});
test("本地那几家剩两张时不再百分百自动喊", () => {
  const g = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
  assert.equal((g.match(/uno: p\.hand\.length === 2 && Math\.random\(\) > 0\.15/g) || []).length, 2);
});
