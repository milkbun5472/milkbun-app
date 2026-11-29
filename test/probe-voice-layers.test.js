// TA 亲口说话的公共推演也带语气锚和整张卡；邮票几处的世界书走线下那半、拿卡面内容对关键词（她 2026-11-29）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8"), app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
test("runProbeInner：voice 那几种带语气锚、整张卡（长出来的自我已带就不重复）", () => {
  assert.match(eng, /const _voiceLayers = \(probe\.voice \|\| probe\.voiceThought \|\| probe\.voiceScene\) && !ctx\.notRoleplay/);
  assert.match(eng, /_bundle\.indexOf\(WHOLE_CARD_RULE\) < 0/);
});
test("邮票：戳卡面、番外、重写卡面都走 stampCtx（线下那半世界书＋卡面内容对关键词）", () => {
  assert.match(app, /const loreFor = \(char, scope, extra\) =>/);
  assert.match(app, /loreFor\(char, \(ctxOpts && ctxOpts\.loreScope\) \|\| "chat", ctxOpts && ctxOpts\.loreText\)/);
  assert.match(app, /ctxFor\(char, \{ loreScope: "offline", loreText: stampLoreText\(cards\) \}\)/);
  assert.ok(!/ctxFor\(char, \{ loreScope: "offline" \}\)/.test(app));
  const poke = app.slice(app.indexOf("const stampPoke = async"), app.indexOf("const stampPoke = async") + 400);
  assert.match(poke, /stampCtx\(char, \[card\]\)/);
});
