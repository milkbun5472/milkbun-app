// 她 2026-12-29：番外写了四万字被拦下一个字没留——捡回前面写成的、剪掉打转的尾巴
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const bc = fs.readFileSync(path.resolve(__dirname, "..", "js/biece.js"), "utf8");
const eng = fs.readFileSync(path.resolve(__dirname, "..", "js/engine.js"), "utf8");
const i = bc.indexOf("function salvageCut(e)"), j = bc.indexOf("\n  }", bc.indexOf("return { body: out", i)) + 4;
const S = v => String(v == null ? "" : v).trim(), unesc = v => String(v || "").replace(/\\r\\n|\\n/g, "\n");
const fn = new Function("S", "unesc", "window", bc.slice(i, j) + "; return salvageCut;")(S, unesc, {});
test("被拦下带着那一截走", () => { assert.match(eng, /\{ partial: _blk \}\);/); });
test("捡回正文，打转的尾巴剪掉；太短的不捡", () => {
  const good = Array.from({ length: 12 }, (_, k) => "第" + k + "段，他走到窗边看了很久，想起那天下午的雨和她的伞。").join("\n");
  const loop = "他说我在。".repeat(20);
  const r = fn({ partial: '{"title":"雨","body":"' + good.replace(/\n/g, "\\n") + "\\n" + loop });
  assert.ok(r && r.title === "雨");
  assert.ok(r.body.indexOf("第11段") >= 0);
  assert.ok((r.body.match(/他说我在/g) || []).length <= 2, "打转的没剪掉");
  assert.equal(fn({ partial: "太短了" }), null);
});
