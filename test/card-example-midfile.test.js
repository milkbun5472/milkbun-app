// 群友 2026-12-25：「我不清楚为什么上传文件，示例对话会没有」——真相比这更糟：
// 原来 cardStripScaffold 是 slice(0, 第一个 <START>)，示例对话排在卡中间的话，
// 它后面的【外貌】【背景】【说话风格】会跟着一起被切掉，人设只剩一个空标题。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function loadParser() {
  const screens = fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8");
  const i = screens.indexOf("function cardFillNames");
  const j = screens.indexOf("function CardImportSheet");
  assert.ok(i > 0 && j > i, "抠不出角色卡解析那一段");
  return new Function(screens.slice(i, j) + "\nreturn { parseCharCard, cardStripScaffold };")();
}
const { parseCharCard, cardStripScaffold } = loadParser();

const MID = [
  "【姓名】沈砚", "",
  "【示例对话】", "Example Dialogues:", "<START>",
  "{{user}}: 你从什么时候喜欢我的", "{{char}}: 见到你的第一面。", "",
  "【外貌】", "身高181。桃花眼。", "",
  "【背景】", "父母在他小时候经常吵架。", "",
  "【说话风格】", "用词精准，必加标点。"
].join("\n");

test("示例对话排在中间，后面几节不许跟着一起没", () => {
  const p = parseCharCard(MID, "小鱼");
  assert.match(p.persona, /身高181/, "【外貌】被切掉了");
  assert.match(p.persona, /吵架/, "【背景】被切掉了");
  assert.match(p.persona, /用词精准/, "【说话风格】被切掉了");
});

// 她 2026-12-27 翻了口径：例句默认跟人设走，点「不要」才切
test("点了「不要」，例句本身不进人设，也不留一个空的【示例对话】标题", () => {
  const p = parseCharCard(MID, "小鱼", { "示例对话": "drop" });
  assert.doesNotMatch(p.persona, /<\s*START\s*>/i);
  assert.doesNotMatch(p.persona, /见到你的第一面/);
  assert.doesNotMatch(p.persona, /示例对话|Example Dialogues/i);
  assert.ok(p.warnings.some(w => w.includes("对话示例")), "例句没导入这件事要挑明");
});

test("默认就把例句带进人设", () => {
  const p = parseCharCard(MID, "小鱼");
  assert.match(p.persona, /见到你的第一面/, "例句默认该留着");
  assert.ok(p.warnings.some(w => w.includes("对话示例")), "留了也要说一声");
});

test("例句在最后一节、点了不要时照旧只切例句", () => {
  const tail = "【外貌】\n身高181。\n\n【示例对话】\n<START>\n{{char}}: 嗯。";
  const p = parseCharCard(tail, "小鱼", { "示例对话": "drop" });
  assert.match(p.persona, /身高181/);
  assert.doesNotMatch(p.persona, /<\s*START\s*>/i);
});

test("cardStripScaffold 只挖掉例句那一段", () => {
  const out = cardStripScaffold("【A】\n甲\n\n<START>\n例句一\n例句二\n\n【B】\n乙");
  assert.match(out, /甲/);
  assert.match(out, /乙/);
  assert.doesNotMatch(out, /例句/);
});

test("英文模板卡的 One-line Summary 当一句话简介", () => {
  const p = parseCharCard("Name: 沈砚\nOne-line Summary: 温文尔雅的执念者。\n\n【外貌】\n身高181。", "小鱼");
  assert.equal(p.name, "沈砚");
  assert.match(p.tagline, /温文尔雅的执念者/);
  assert.match(p.persona, /身高181/);
});
