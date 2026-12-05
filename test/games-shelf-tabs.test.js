// 她 2026-12-05：小游戏分四类（弈／牌／局／契），单字，样子照相机那排
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const g = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
global.window = {}; require("../js/games-list.js");
test("每个游戏都挂了一类", () => {
  const G = eval("(" + g.match(/const SHELF_GROUP = (\{[\s\S]*?\});/)[1] + ")");
  assert.deepStrictEqual(window.GamesList.filter(x => !G[x.key]).map(x => x.key), []);
  assert.match(g, /\["all", "全"\], \["qi", "弈"\], \["pai", "牌"\], \["ju", "局"\], \["xie", "契"\]/);
  assert.match(g, /"data-wk": "gameshelftab"/);
});
