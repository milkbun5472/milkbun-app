const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("聊天/群 CSS 有一段编不过时，按小窝那几段分开挂；小窝导入先验括号", () => {
  const a = rd("js/app.js"), n = rd("js/nest.js");
  assert.ok(a.includes('const cssBySeg = (css, one) =>') && a.includes('split(/\\n(?=\\/\\* 小窝：)/)'));
  assert.ok(a.includes("return cssBySeg(css, one);") && a.includes('cssBySeg(g.customCSS || "", one)'));
  assert.ok(/TS\.scopeCSS\(css, "html"\); \} catch \(e\) \{ throw new Error\("这段 CSS 放不进去："/.test(n));
});
