// 以后新功能都要记得带上翻译（她 2026-11-29：「我已经来来回回无数次让你把所有翻译都接上了 但是每次都会有漏」「加个测试」）
//
// 守两头：
//   ① 写字那头：角色亲口写的推演（runProbe 的 voice 系列）自动加「原文 | 中文」那条（probeBiLine），规矩按「写给她看的」判、不点名字段
//   ② 出屏那头：卡片里把一段「像是人写的字」（.text/.note/.say/.letter/.reply/.content/.caption/.message/.summary/.why/.line……）
//      直接塞进 h("div"…) 当孩子的，一律要套公共出口 transShow（外语带译文、中文原样、老数据挂「译」）。
//   新加一处没套的，这条就红：是角色／别人写给她看的字 → 套 transShow；真不是（数字、id、系统自己的标签）→ 写进下面 ALLOW 并写清为什么。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "js");
const RE = /\}\s*\}\s*,\s*((?:[a-zA-Z_$][\w$]*\.)+(?:text|note|say|letter|reply|content|caption|message|summary|why|line|ask|wager|reason|what|secret|story|body))(?:\s*\|\|\s*"[^"]*")?\s*\)/g;
// 不走 transShow 的几处（给自定义组件当参数、不是直接出屏的那几格）：文件 + 表达式
const ALLOW = new Set([
  // 例："xxx.js item.text" —— 写清为什么不是写给她看的字
]);
test("出屏：像是人写的字一律过 transShow", () => {
  const raw = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const s = fs.readFileSync(path.join(dir, f), "utf8"); let m;
    while ((m = RE.exec(s))) { const k = f + " " + m[1]; if (!ALLOW.has(k)) raw.push(k + "（第 " + s.slice(0, m.index).split("\n").length + " 行）"); }
  }
  assert.deepStrictEqual(raw, [], "这几处直接把字塞进卡片、没过翻译出口：是写给她看的就套 transShow，不是就加进 ALLOW 写清为什么");
});
test("写字：角色亲口写的推演自动带双语规矩；规矩按「写给她看的」判", () => {
  const eng = fs.readFileSync(path.join(dir, "engine.js"), "utf8");
  assert.match(eng, /function probeBiLine\(char, probe\)/);
  assert.match(eng, /\+ probeBiLine\(ctx\.char, probe\)/);
  assert.match(eng, /凡是 TA 亲手写、会摆到她眼前的文字】都算/);
});
