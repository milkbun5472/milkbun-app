const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("战绩本能整本收起；点开一个人列每局总结，能补发给 TA", () => {
  const g = fs.readFileSync(path.join(__dirname, "..", "js/games.js"), "utf8");
  const b = g.slice(g.indexOf("function GameStatsBook("), g.indexOf("function procText("));
  assert.ok(b.includes('loadJSON("x_gameStatsFold", false)') && b.includes('"data-wk": "gamestatshead"') && b.includes("fold ? null : rows.map"));
  assert.ok(b.includes('String(x.sig || "").slice(String(x.key || "").length + 1)'));
  assert.ok(b.includes("props.sendGameReport(r.c.id, { key: x.key, zh: x.zh, text: text"));
  assert.ok(g.includes("h(GameStatsBook, { t: t, characters: props.characters || [], sendGameReport: props.sendGameReport, toast: props.toast })"));
});
