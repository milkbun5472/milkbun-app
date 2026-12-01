const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const E = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), U = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
test("语音多一家 OpenAI 格式：/v1/audio/speech，设置页能选", () => {
  assert.match(E, /const TTS_PROVIDERS = \[[^\]]*"openai"/);
  assert.match(E, /if \(a\.provider === "openai"\) return !!a\.oaKey;/);
  assert.match(E, /"\/v1\/audio\/speech"/);
  // 先要 mp3，被打回来（4xx，不是钥匙或限流）再要一次 wav（2026-11-30：有的站只出 wav）
  assert.match(E, /response_format: fmt/);
  assert.match(E, /r = await oaReq\("mp3"\);/);
  assert.match(E, /const r2 = await oaReq\("wav"\); if \(r2\.ok\) \{ r = r2; r\._wav = true; \}/);
  assert.match(U, /\["openai", "OpenAI 格式"\]/);
  assert.match(U, /set\(\{ oaBase: /); assert.match(U, /set\(\{ oaKey: /);
});
