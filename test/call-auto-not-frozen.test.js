const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
test("聊天设置存的时候，连续播报没改过就不抄成他自己的", () => {
  assert.ok(c.includes("callAuto: settings.callAuto == null && callAuto === callAutoVoice() ? undefined : callAuto,"));
});
