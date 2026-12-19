const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("导入角色卡：开场白按「名字:」和换行拆句，导入时一行一条消息", () => {
  const src = rd("js/screens.js"); const m = src.match(/function cardSplitGreeting[\s\S]*?\n}\n/)[0];
  const f = new Function(m + "; return cardSplitGreeting;")();
  assert.strictEqual(f("Riley: hiii it's rileyRiley: from today", "Riley"), "hiii it's riley\nfrom today");
  assert.strictEqual(f("*推门*\n\n你来了", "林"), "*推门*\n你来了");
  // 卡名是全名或中文名，句子前只写 Riley：也要拆
  assert.strictEqual(f("Riley: a.Riley: b", "Riley Chen"), "a.\nb");
  assert.strictEqual(f("Riley: a.Riley: b", "莱莉"), "a.\nb");
  assert.strictEqual(f("时间: 晚上\n你来了", "林"), "时间: 晚上\n你来了");
  assert.ok(src.includes("out.greeting = cardSplitGreeting("));
  assert.ok(rd("js/app.js").includes('String(parsed.greeting).split(/\\n+/)'));
});
test("纯文本卡「• 姓名：Riley Hart。朋友叫他 Ri」认出名字是 Riley Hart", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "js/screens.js"), "utf8");
  assert.ok(src.includes('out.name = m[1].split(/[。，,;；（(、！!？?]/)[0].trim()'));
});
test("她那种写法的卡：名字 Riley Hart、开场白按 Riley: 拆", () => {
  const sc = fs.readFileSync(path.join(__dirname, "..", "js/screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
  const { parseCharCard } = new Function(sc.slice(sc.indexOf("function cardFillNames"), sc.indexOf("function CardImportSheet")) + "\nreturn { parseCharCard };")();
  const p = parseCharCard("【一句话】\nLaurel Ridge 高中冰球队队长。\n\n【基本信息】\n• 姓名：Riley Hart。朋友叫他 Ri，队友叫他 Hart。\n• 性别：男\n\n【开场白】\nRiley: hiii it's rileyRiley: from today", "Lisa");
  assert.strictEqual(p.name, "Riley Hart");
  assert.strictEqual(p.greeting, "hiii it's riley\nfrom today");
});
test("从文档 App 复制来的卡（不换行空格、零宽字符）也认出姓名", () => {
  const sc = fs.readFileSync(path.join(__dirname, "..", "js/screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
  const { parseCharCard } = new Function(sc.slice(sc.indexOf("function cardFillNames"), sc.indexOf("function CardImportSheet")) + "\nreturn { parseCharCard };")();
  for (const line of ["•\u00a0姓名：\u00a0Riley Hart。朋友叫他 Ri", "\u200b• 姓名：Riley Hart。", "●\t姓名:\u3000Riley Hart，队友叫他 Hart"]) {
    assert.strictEqual(parseCharCard("【一句话】\n冰球队队长。\n\n【基本信息】\n" + line + "\n• 性别：男", "Lisa").name, "Riley Hart", line);
  }
});
test("导入角色卡：「一句话」不在 40 字截断", () => {
  const sc = fs.readFileSync(path.join(__dirname, "..", "js/screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(__dirname, "..", "js/screens-ui.js"), "utf8");
  const { parseCharCard } = new Function(sc.slice(sc.indexOf("function cardFillNames"), sc.indexOf("function CardImportSheet")) + "\nreturn { parseCharCard };")();
  const long = "Laurel Ridge 高中冰球队队长兼年级第一，高三这年对转校生{{user}}一见钟情。{{user}} 刚来，完全不知道他是谁，他也干脆不提。";
  const p = parseCharCard("【一句话】\n" + long + "\n\n【基本信息】\n• 姓名：Riley Hart。\n", "Lisa");
  assert.ok(p.tagline.endsWith("他也干脆不提。"), p.tagline);
});
