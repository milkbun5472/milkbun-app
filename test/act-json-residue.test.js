// 她 2026-12-21：动描末尾拖着「打字" }」——JSON 收尾漏进了动作那一格
const test = require("node:test");
const assert = require("node:assert/strict");
global.window = global;
require("../js/thought-voice-guard.js");
const f = (window.ThoughtVoiceGuard || window.TVG).normalizeAction;
test("剥掉 {\"act\":\" 开头、} 结尾、落单的引号；成对的引号不动", () => {
  assert.equal(f('我半倚在榻上，单手握着手机打字" }', "裴照川"), "我半倚在榻上，单手握着手机打字");
  assert.equal(f('{"act":"我把伞递过去"}', "x"), "我把伞递过去");
  assert.equal(f('我低声说"好"', "x"), '我低声说"好"');
});
