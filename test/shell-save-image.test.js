const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
test("saveFile 存图先问壳的 saveImage", () => {
  const i = eng.indexOf("async function saveFile("), seg = eng.slice(i, i + 1500);
  assert.ok(seg.includes('op: "saveImage"'));
  assert.ok(seg.indexOf('op: "saveImage"') < seg.indexOf("navigator.share"));
});
test("印象册、跑团存图也走 saveFile", () => {
  for (const f of ["impression.js", "trpg.js"]) assert.ok(fs.readFileSync(__dirname + "/../js/" + f, "utf8").includes('if (typeof saveFile === "function") { await saveFile(file); return; }'));
});
