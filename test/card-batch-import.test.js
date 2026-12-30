// 她 2026-12-30：一键批量导入人设
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const scr = R("js/screens.js"), app = R("js/app.js");
test("一份文件一个人；一份 json 里一组卡拆开", async () => {
  const i = scr.indexOf("async function cardBatchRead"), j = scr.indexOf("function CardImportSheet");
  const files = [{ name: "a.txt", t: "姓名：阿一\n【人设】\n很安静的人" }, { name: "group.json", t: JSON.stringify([{ name: "二", description: "人设二" }, { name: "三", description: "人设三" }]) }, { name: "x.png", t: "" }];
  const read = new Function("readOfflineStyleDocument", "parseCharCard", scr.slice(i, j) + "; return cardBatchRead;")(
    async f => f.t, tx => { try { const o = JSON.parse(tx); return { name: o.name, persona: o.description }; } catch (e) { return { name: (tx.match(/姓名：(\S+)/) || [])[1], persona: tx }; } });
  const out = await read(files, "我");
  assert.deepEqual(out.map(x => x.name || x.err), ["阿一", "二", "三", "只认 .docx / .txt / .md / .json"]);
});
test("建档：id 不撞、世界书最后一次存、不一个个关页", () => {
  assert.match(app, /const id = "char_" \+ Date\.now\(\) \+ \(o\.idx != null \? "_" \+ o\.idx : ""\)/);
  assert.match(app, /if \(o\.loreSink\) o\.loreSink\.push\(\.\.\._cardLore\)/);
  assert.match(app, /onImportMany: importCharCards/);
});
