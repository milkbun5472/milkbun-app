// 她 2026-12-31 群友：「不用替我操心 至于账单」后半句跑到下一泡
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const eng = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
test("停在话头上的粘回下一泡", () => {
  const i = eng.indexOf("const BUBBLE_DANGLE ="), j = eng.indexOf("function splitCardsAndLines");
  const glue = new Function(eng.slice(i, j) + "; return bubbleGlueBrokenLines;")();
  assert.deepEqual(glue(["不用替我操心 至于账单", "我早就付过了"]), ["不用替我操心 至于账单 我早就付过了"]);
  assert.deepEqual(glue(["别担心，至于钱", "我手上有"]), ["别担心，至于钱，我手上有"]);
  assert.deepEqual(glue(["这本书是关于海的", "挺好看"]), ["这本书是关于海的", "挺好看"]);
});
