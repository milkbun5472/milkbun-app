// 她 2026-12-30：小窝文档里的表情包能直接导进表情包（链接清单、导出的 json）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const nest = R("js/nest.js"), app = R("js/app.js");
test("认得出表情文档", () => {
  const i = nest.indexOf("const looksEmoteDoc"), j = nest.indexOf("\n", nest.indexOf("return (s0.match", i));
  const f = new Function(nest.slice(i, j) + "; return looksEmoteDoc;")();
  assert.equal(f("开心：https://a.com/1.gif\n难过：https://a.com/2.png"), true);
  assert.equal(f(JSON.stringify({ __archive: 1, kind: "emotes", packs: [] })), true);
  assert.equal(f("一段提示词\n没有链接"), false);
});
test("详情页按钮接到 app 里的导入", () => {
  assert.match(nest, /"nestemoteimport" \}, "当表情包导入"/);
  assert.match(app, /window\.__importEmoteDoc = importEmoteDoc/);
  assert.match(app, /_p\.__archive && _p\.kind === "emotes"\) return \(await importEmotePackFile\(_p\)\)/);
});
