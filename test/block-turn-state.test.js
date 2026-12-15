const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
test("拉黑那两条链也要填心声/心情/动作，并写回状态卡", () => {
  assert.strictEqual((app.match(/" \+ BLOCK_STATE_SHAPE \+ "\}" \+ blockStateSpec\(charId, chatKey\)/g) || []).length, 3, "碎碎念一份 + 求解除的「看性格」「地板」两份");
  // 心声卡自己加的栏，拉黑那几轮也要（她 2026-12-15）：说明跟平时聊天同一份，写回也是同一个 pickStateExtra
  assert.match(app, /const blockStateSpec = \(charId, chatKey\) => BLOCK_STATE_SPEC \+ [\s\S]{0,300}?stateExtraSpec\(stateTplFor\(settingsFor\(charId\)\)\)/);
  assert.ok(app.includes("applyBlockTurnState(charId, chatKey, d)"));
  assert.ok(app.includes("applyBlockTurnState(charId, chatKey, r.d)"));
  const fn = app.slice(app.indexOf("const applyBlockTurnState"), app.indexOf("const queueUnblockSpeech"));
  assert.ok(fn.includes("TVG.turnPatch") && fn.includes("setMoodFor") && fn.includes("setStateFor"));
  assert.ok(fn.includes("st.extra = pickStateExtra(_tp, d.extra);"), "拉黑那几轮没把心声卡的栏写回去");
});
