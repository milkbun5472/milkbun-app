// 群友 2026-12-27：「韩文 | 差不多的韩文 | 中文」原样摆进语音转文字
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const e = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
const i = e.indexOf("function splitBilingual(text, hanLang)"), j = e.indexOf("// 模型把中译另起了一行", i);
const api = new Function(e.slice(i, j) + "; return { splitBilingual };")();
test("原文两遍措辞略不同：留第一遍，中文当译文", () => {
  const r = api.splitBilingual("잘 들어야 돼. 어제 엔딩 카메라 보면서 했던 거는... | 잘 들어야 돼. 어제 엔딩 때 했던 거는... | 听好哦 昨天冲着镜头结尾做的是……");
  assert.equal(r.text, "잘 들어야 돼. 어제 엔딩 카메라 보면서 했던 거는...");
  assert.equal(r.zh, "听好哦 昨天冲着镜头结尾做的是……");
});
test("一对一对接着写的照旧", () => {
  const r = api.splitBilingual("Hello | 你好 Bye | 再见");
  assert.equal(r.text, "Hello\nBye");
});
test("两句不同的外语串在一起不吞：照旧不劈", () => {
  assert.equal(api.splitBilingual("Hi there | How are you doing | 嗨 你好吗"), null);
  assert.equal(api.splitBilingual("잘 자 | 내일 봐 | 晚安 明天见"), null);
});
