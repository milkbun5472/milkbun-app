// 备份被云端退回时，把云端回的原话也说出来（她 2026-12-10：光写「云端拒绝了这次写入」看不出是哪一种）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/cloud.js"), "utf8");

test("pushWhy：拒绝写入带上原话，我们自己拦下的不带", () => {
  const i = src.indexOf("const PUSH_WHY = {"), j = src.indexOf("const pushStatusText", i);
  assert.ok(i > 0 && j > i, "抠不出 PUSH_WHY 到 pushStatusText");
  const pushWhy = new Function(src.slice(i, j) + "\nreturn pushWhy;")();
  const s = pushWhy({ reason: "upsert", detail: "JWT expired" });
  assert.match(s, /^云端拒绝了这次写入/);
  assert.match(s, /JWT expired/);
  assert.equal(pushWhy({ reason: "upsert" }), "云端拒绝了这次写入");
  assert.doesNotMatch(pushWhy({ reason: "txt_vault", detail: "内部" }), /内部/);
  assert.equal(pushWhy(null), "");
});
