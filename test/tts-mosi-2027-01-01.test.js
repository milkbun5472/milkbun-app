const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const en = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
test("OpenAI 格式语音：地址多带 /v1 也认；模思 1.5 把停顿换成它自己的 [pause Xs]", () => {
  const i = en.indexOf("const ttsOaUrl = a =>"), line = en.slice(i, en.indexOf("\n", i));
  const ttsOaUrl = eval(line.replace("const ttsOaUrl = ", "(").replace(/;\s*$/, ")"));
  for (const b of ["https://api.mosi.cn", "https://api.mosi.cn/", "https://api.mosi.cn/v1", "https://api.mosi.cn/v1/", " https://api.mosi.cn/v1/audio/speech "]) assert.equal(ttsOaUrl({ oaBase: b }), "https://api.mosi.cn/v1/audio/speech", b);
  assert.ok(en.includes('/moss-tts-1\\.5/i.test(String(a.oaModel || ""))') && en.includes('"[pause "'));
});
test("模思没有模型列表时直接摆它的两个模型", () => {
  const ui = fs.readFileSync(path.join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  assert.ok(ui.includes('const MOSI_MODELS = ["moss-tts-1.5-flash", "moss-tts-1.0-pro"];'));
});
