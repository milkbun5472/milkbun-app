// 她 2026-12-01 截图：梦境页换成白底，sub／fog 那几行还是夜色底稿的浅字，白底上看不见
const test = require("node:test"), assert = require("node:assert/strict");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/core.js"), "utf8");
const a = src.indexOf("function pagePalette("), b = src.indexOf("\n}\n", a) + 3, c = src.indexOf("function paletteAlpha("), d = src.indexOf("\n}\n", c) + 3;
const make = tokens => new Function("window", src.slice(a, b) + src.slice(c, d) + "return pagePalette;")({ ThemeStudio: { tokensFor: () => tokens } });
const NIGHT = { bg: "#161a24", bg2: "rgba(232,230,240,.055)", ink: "#e8e6f0", sub: "rgba(232,230,240,.70)", fog: "rgba(232,230,240,.42)", line: "rgba(232,230,240,.14)" };
test("底换白、正文换深，没换过的淡字从正文色调出来", () => {
  const p = make({ bg: "#ffffff", ink: "#222222" })("dream", NIGHT);
  assert.equal(p.sub, "#222222b3"); assert.equal(p.fog, "#22222273"); assert.equal(p.line, "#22222224");
});
test("她单独换过的那支照她的；没换底的原样", () => {
  const p = make({ bg: "#ffffff", ink: "#222222", fog: "#888888" })("dream", NIGHT);
  assert.equal(p.fog, "#888888");
  assert.deepEqual(make({})("dream", NIGHT), NIGHT);
  assert.equal(make({ accent: "#ff0000" })("dream", { ...NIGHT, accent: "#a99ac9" }).sub, NIGHT.sub);
});
