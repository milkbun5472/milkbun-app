const fs = require("fs"), assert = require("assert");
const r = fs.readFileSync(__dirname + "/../js/read.js", "utf8");
const i = r.indexOf("  const ANN_MARKS = "), j = r.indexOf("\n  }\n", r.indexOf("async function genAnnotations")) + 4;
const lib = new Function("readHead", "callAI", "h", "skinAlpha", r.slice(i, j) + "; return { genAnnotations, markPara };");
const paras = ["他说他明天一定会来，可是没有人信。", "雨下了一整夜。"];
const raw = "段1｜划线｜明天一定会来｜吐槽｜说得跟真的一样\n段2｜圈｜一整夜｜心疼｜\n段1｜问号｜根本不存在的句子｜猜剧情｜他会来吗\n段2｜旁批｜｜共鸣｜我也是这样等过";
const L = lib(() => "", async () => raw, (tag, props, ...kids) => ({ tag, props, kids }), () => "#000");
L.genAnnotations({}, { name: "沈" }, { name: "她" }, "", paras, 4, [], null, "").then(out => {
  assert.strictEqual(out.length, 4);
  assert.deepStrictEqual([out[0].mark, out[0].quote, out[0].tag], ["划线", "明天一定会来", "吐槽"]);
  assert.strictEqual(out[1].quote, "一整夜"); assert.strictEqual(out[1].i, 1);
  assert.strictEqual(out[2].mark, "旁批", "找不到原文的退回旁批"); assert.strictEqual(out[2].quote, "");
  assert.strictEqual(out[3].note, "我也是这样等过");
  const nodes = L.markPara(paras[0], [{ mark: "划线", quote: "明天一定会来" }], { tint: "#c00" });
  assert.ok(Array.isArray(nodes) && nodes.some(n => n && n.props && n.props["data-mark"] === "划线"));
  console.log("ok");
}).catch(e => { console.error(e); process.exit(1); });
