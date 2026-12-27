// 群友 2026-12-27「补充设定回来了，但是示例对话还是没有」：
//   例句默认改成跟人设走；卡里没写标题、光有 <START> 的那几段也要能在预览页上点。
//   顺带：「【角色名】」独占一行、名字在下一行的卡，名字别认成「】」。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const src = fs.readFileSync(path.join(__dirname, "..", "js", "screens.js"), "utf8");
const a = src.indexOf("const BARE_EG_KEY"), b = src.indexOf("function CardImportSheet");
const head = src.slice(src.indexOf("function cardFillNames"), a);
const { parseCharCard } = new Function(src.slice(a, b) + "\n" + head + "\nreturn { parseCharCard };")();

const TITLED = "【角色名】\n沈砚\n\n【外貌】\n身高181。\n\n【示例对话】\n<START>\nA: 你好\nB: 嗯。\n\n【补充设定】\n他怕猫。\n";
const BARE = "【角色名】\n沈砚\n\n【外貌】\n身高181。\n<START>\nA: 你好\nB: 嗯。\n\n【补充设定】\n他怕猫。\n";
const routeOf = (p, t) => (p.routes.find(r => r.title === t) || {}).as;

test("有标题的例句：默认进人设", () => {
  const p = parseCharCard(TITLED, "我");
  assert.equal(routeOf(p, "示例对话"), "persona");
  assert.ok(/你好/.test(p.persona));
  assert.equal(p.keepEg, true);
});

test("有标题的例句：点成不要就不进", () => {
  const p = parseCharCard(TITLED, "我", { "示例对话": "drop" });
  assert.ok(!/你好/.test(p.persona));
  assert.ok(/身高181/.test(p.persona) && /他怕猫/.test(p.persona), "后面几节不许跟着没");
});

test("卡里没写标题、光有 <START>：也给一行能点的", () => {
  const p = parseCharCard(BARE, "我");
  const r = p.routes.find(x => x.title === "示例对话");
  assert.ok(r, "预览页上要有「示例对话」这一行");
  assert.equal(r.noLore, true, "没标题的那几段不给「世界书」这个钮");
  assert.ok(/你好/.test(p.persona));
});

test("没标题的也能点成不要", () => {
  const p = parseCharCard(BARE, "我", { "示例对话": "drop" });
  assert.ok(!/你好/.test(p.persona));
  assert.ok(/身高181/.test(p.persona) && /他怕猫/.test(p.persona));
});

test("补充设定还是留在人设里，没被当成世界书", () => {
  const p = parseCharCard(TITLED, "我");
  assert.equal(routeOf(p, "补充设定"), "persona");
  assert.equal((p.lore || []).length, 0);
});

test("【角色名】写一行、名字写下一行：名字不是「】」", () => {
  assert.equal(parseCharCard(TITLED, "我").name, "沈砚");
  assert.equal(parseCharCard("【角色名】沈砚\n\n【外貌】\n高。", "我").name, "沈砚");
});

test("预览页上那一排钮还在", () => {
  assert.ok(src.includes("卡里这几节各放哪儿"));
  assert.ok(src.includes('r.noLore ? ["persona", "drop"]'), "没标题的那行要少一个钮");
});
