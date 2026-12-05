// 群友 2026-12-05「语音 api 填好返回就没了」：写不进去时要说，不许静默
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
test("saveTtsApi 写完读回来核一次，没存上就弹提示", () => {
  const i = eng.indexOf("function saveTtsApi("), b = eng.slice(i, i + 700);
  assert.match(b, /localStorage\.getItem\("x_ttsApi"\) === raw/);
  assert.match(b, /语音设置没存上/);
});
