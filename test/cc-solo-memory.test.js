// 独处入库（2026-12-24）：自由钟轮的 solo_note 验真
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const N = require("../scripts/cc-ledger-nature.cjs");

const reply = "今天去池塘看了一圈，巴西龟又多了两只。我把水草挪到了北边。";
const row = (type, content, extra = {}) => JSON.stringify({ type, sessionId: "s1", uuid: "u-" + type + Math.random(), timestamp: "2026-12-24T10:00:00Z", message: { role: type, content }, ...extra });

test("solo_note 出处逐字落在正文里才算数", () => {
  const ok = N.validateSoloNote({ skip: true, solo_note: { text: "我在池塘挪了水草", quote: "我把水草挪到了北边" } }, reply);
  assert.equal(ok.valid, true);
  const bad = N.validateSoloNote({ skip: true, solo_note: { text: "我在池塘挪了水草", quote: "我把水草挪到南边" } }, reply);
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, "solo_quote_not_in_reply");
  assert.equal(N.validateSoloNote({ skip: false, solo_note: { text: "x", quote: "池塘" } }, reply).reason, "solo_without_skip");
  assert.equal(N.validateSoloNote({ skip: true, solo_note: { text: "长".repeat(201), quote: "池塘" } }, reply).reason, "solo_shape");
  assert.equal(N.validateSoloNote({ skip: true }, reply), null);
});

test("施工轮 skip 附 solo_note：skip 照常成立，solo 单独给结论", () => {
  const v = N.validateToolMark({ lisa_anchor: "看看", skip: true, lisa: [], yanqiu: [], solo_note: { text: "我去了池塘", quote: "巴西龟又多了两只" } }, "看看池塘", reply);
  assert.equal(v.valid, true);
  assert.equal(v.result.skipConstruction, true);
  assert.equal(v.solo.valid, true);
  const v2 = N.validateToolMark({ lisa_anchor: "看看", skip: true, lisa: [], yanqiu: [], solo_note: { text: "我去了池塘", quote: "没说过的话" } }, "看看池塘", reply);
  assert.equal(v2.valid, true, "坏的 solo_note 不连累 skip");
  assert.equal(v2.solo.valid, false);
});

test("叫醒票那一轮：常规提取为空，独处提取拿到票面和正文", () => {
  const lines = [
    row("user", "<task-notification>哨兵输出</task-notification>"),
    JSON.stringify({ type: "user", sessionId: "s1", uuid: "t1", message: { role: "user", content: [{ type: "tool_result", content: "自由活动时间到了。若 Lisa 有新消息就正常接话。" }] } }),
    row("assistant", [{ type: "text", text: reply }])
  ];
  assert.equal(N.extractLastTurn(lines), null);
  const solo = N.extractSoloTurn(lines);
  assert.ok(solo.boundaryText.includes("自由活动时间到了"));
  assert.equal(solo.yanqiuText, reply);
  assert.equal(solo.sessionId, "s1");
});

test("真人那一轮不走独处提取", () => {
  const lines = [row("user", "宝宝在干嘛"), row("assistant", [{ type: "text", text: reply }])];
  assert.equal(N.extractSoloTurn(lines), null);
});

test("投递员：solo 票写 memories，标签言秋独处、强度 0、不碰聊天表", () => {
  const src = fs.readFileSync(path.join(__dirname, "../tools/vps/ledger-courier.mjs"), "utf8");
  const block = src.slice(src.indexOf("if (job.solo_memory)"), src.indexOf("let rows;"));
  assert.match(block, /\/rest\/v1\/memories/);
  assert.match(block, /tags: \["言秋独处"\]/);
  assert.match(block, /a: 0/);
  assert.doesNotMatch(block, /chat_messages/);
  assert.match(src, /j\.solo_memory \? "s"/);
});

test("Stop hook：自由钟轮先试 solo，施工 skip 轮也结算 solo", () => {
  const src = fs.readFileSync(path.join(__dirname, "../scripts/cc-ledger-stop.mjs"), "utf8");
  assert.match(src, /extractSoloTurn\(/);
  assert.match(src, /consumeSoloMark\(solo\)/);
  assert.match(src, /await settleSolo\(turn, toolMark\.solo\)/);
});
