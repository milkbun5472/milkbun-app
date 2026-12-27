// 她 2026-12-25：「补充这块应该是人设，例句也应该进人设，或者给个选择……让她确认一下到底放哪儿」。
// 自动判的只能是默认：预览页上每一节都能自己点「人设 / 世界书 / 不要」，点完整篇重解析。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const screens = fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8");
function loadParser() {
  const i = screens.indexOf("function cardFillNames");
  const j = screens.indexOf("function CardImportSheet");
  assert.ok(i > 0 && j > i, "抠不出角色卡解析那一段");
  return new Function(screens.slice(i, j) + "\nreturn { parseCharCard };")();
}
const { parseCharCard } = loadParser();

const CARD = [
  "【姓名】沈砚", "",
  "【外貌】", "身高181。桃花眼。", "",
  "【补充设定】", "Secrets:", "想把你关起来。", "",
  "【说话风格】", "用词精准，必加标点。", "",
  "【示例对话】", "Example Dialogues:", "<START>",
  "{{user}}: 你从什么时候喜欢我的", "{{char}}: 见到你的第一面。"
].join("\n");

test("【补充设定】默认归人设，不再被当成世界书", () => {
  const p = parseCharCard(CARD, "小鱼");
  assert.match(p.persona, /想把你关起来/);
  assert.equal((p.lore || []).length, 0);
});

test("【补充设定】排在中间时，不会把它后面的几节一起拖进世界书", () => {
  const p = parseCharCard(CARD, "小鱼");
  assert.match(p.persona, /用词精准/, "【说话风格】被拖走了");
});

test("每一节都报出现在落在哪、默认落在哪", () => {
  const p = parseCharCard(CARD, "小鱼");
  const by = Object.fromEntries((p.routes || []).map(r => [r.title, r]));
  assert.equal(by["外貌"].as, "persona");
  assert.equal(by["补充设定"].as, "persona");
  assert.equal(by["示例对话"].as, "persona", "她 2026-12-27 翻的口径：例句默认也进人设");
  assert.ok(by["外貌"].chars > 0, "字数要报出来");
});

test("例句默认原样留着，占位符照换", () => {
  const p = parseCharCard(CARD, "小鱼");
  assert.match(p.persona, /见到你的第一面/);
  assert.match(p.persona, /小鱼/, "{{user}} 照旧换成她的名字");
  assert.ok(p.warnings.some(w => w.includes("对话示例")), "留了例句要如实说一声");
});

test("她点「补充设定 → 世界书」，就落成只绑 TA 的词条", () => {
  const p = parseCharCard(CARD, "小鱼", { "补充设定": "lore" });
  assert.deepEqual((p.lore || []).map(x => x.title), ["补充设定"]);
  assert.doesNotMatch(p.persona, /想把你关起来/);
});

test("她点「某一节 → 不要」，那一节就不进人设", () => {
  const p = parseCharCard(CARD, "小鱼", { "外貌": "drop" });
  assert.doesNotMatch(p.persona, /身高181/);
  assert.match(p.persona, /用词精准/);
});

test("人设和世界书写在一份文件里的照旧（群友 2026-11-01）", () => {
  const card = "【姓名】裴照川\n\n【人设】\n冷面护短。\n\n【世界书】\n\n【王府】\n在城西。\n\n【母亲】\n早逝。";
  const p = parseCharCard(card, "小鱼");
  assert.equal(p.persona, "冷面护短。");
  assert.deepEqual((p.lore || []).map(x => x.title), ["王府", "母亲"]);
});

test("预览页摆得出这一排，换原文时归属要清掉", () => {
  assert.match(screens, /卡里这几节各放哪儿/, "预览页没摆这一排");
  assert.match(screens, /parseCharCard\(txt, userName, routes\)/, "预览没把她点的归属喂回解析器");
  assert.match(screens, /setEdits\(\{\}\); setRoutes\(\{\}\); setExtraLore\(\[\]\); setPicked\(\[\]\);/, "换原文时没清掉上一张卡的归属");
});
