// 她 2026-12-18：单人照也把档案里的性别写死（原来只有多人照写）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const e = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
test("buildPhotoPrompt：单人时按档案性别加一句「性别·不得改」，跟多人照同一个认法", () => {
  const i = e.indexOf("function buildPhotoPrompt("), body = e.slice(i, i + 40000);
  assert.match(body, /if \(!multi\) \{ const _g = String\(char\.gender \|\| \(char\.id && typeof window !== "undefined" && typeof window\.__charGenderOf === "function"/);
  assert.match(body, /"【性别·不得改】" \+ \(char\.name \|\| "画面里这个人"\) \+ "是" \+ _sx/);
});
