// 她 2026-12-01 截图：拉黑期间他发的表情变成一行「[表情] 老公在哄宝宝」
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8"), eng = fs.readFileSync(path.join(__dirname, "../js/engine.js"), "utf8");
test("拉黑那条链也认表情：认得出发成表情，包里没有的不发", () => {
  const a = app.indexOf("  const queueUnblockSpeech = ("), body = app.slice(a, app.indexOf("\n  };", a) + 4);
  const es = eng.slice(eng.indexOf("function emoteSlotWords"), eng.indexOf("\n}\n", eng.indexOf("function emoteSlotWords")) + 3);
  const slot = eng.slice(eng.indexOf("function emoteSlotOf"), eng.indexOf("\n}\n", eng.indexOf("function emoteSlotOf")) + 3);
  const out = [];
  const em = [{ id: "e1", keyword: "老公在哄宝宝", url: "u1" }];
  const norm = s => String(s || "").replace(/[\s\[\]【】]/g, "");
  const fn = new Function("pChat", "setTimeout", "emotesForChar", "emoteNorm", "emoteMatch", "maybeAutoExtract",
    (eng.match(/const EMOTE_SLOT[^\n]*\n/) || [""])[0] + es + slot + body.replace(/^\s*const queueUnblockSpeech = /, "return "))(
    (k, u) => { out.push(...u([])); }, f => f(), () => em, norm, (list, kw) => list.find(e => norm(e.keyword) === norm(kw)) || null, () => {});
  fn("c1", ["头还晕不晕？", "[表情] 老公在哄宝宝", "[表情] 不存在的表情", "把我加回来好不好"], 0, "c1", true);
  assert.equal(out.length, 3);
  assert.equal(out[1].kind, "emote"); assert.equal(out[1].url, "u1"); assert.equal(out[1].blocked, true);
  assert.equal(out[0].content, "头还晕不晕？"); assert.equal(out[2].content, "把我加回来好不好");
});
