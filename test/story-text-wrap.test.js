// 群友 2026-12-21：限时动态卡上英文被从单词中间劈开（per/son、s/ide），长一点的句子截在「…and st」
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "stories.js"), "utf8");
const a = src.indexOf("  const W = 1080, H = 2340;"), b = src.indexOf("\n  }\n", src.indexOf("function layoutFrom(")) + 4;
const layoutFrom = new Function("window", "splitBilingual", src.slice(a, b) + "\nreturn layoutFrom;")({}, null);
const texts = d => layoutFrom(d, false).free.filter(x => x.type === "text").map(x => x.text);
test("英文按词折行，不劈开单词；整句放得下就不截", () => {
  const s = "literally only texting one person and still getting ignored lol";
  const ls = texts({ texts: [{ t: s, size: 80, x: 0.5, y: 0.3 }] });
  assert.equal(ls.join(" "), s);
  ls.forEach(l => assert.ok(!/^\S*[a-z]$/.test(l) || s.split(" ").some(w => l.endsWith(w)), l));
  assert.ok(ls.every(l => s.split(" ").includes(l.split(" ").pop())));
});
test("中文照旧一个字一个字排、40 个字封顶", () => {
  const ls = texts({ texts: [{ t: "一".repeat(60), size: 80 }] });
  assert.equal(ls.join("").length, 40);
});
