// 挂了皮肤，聊天背景图和单挑的气泡照样要压得过它（群友 2026-12-23「背景显示不出来」）：限范围的那一截不许加权重
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "theme-studio.js"), "utf8");
const i = s.indexOf("const scopeCSS = "), src = s.slice(i, s.indexOf("\n  };\n", i) + 5);
const scopeCSS = new Function("unsafeReason", "fitTopBody", src + "return scopeCSS;")(() => "", (h, b) => b);
test("聊天、群聊两种范围：选择器去掉 :where 那截，跟直接写「范围 + 挂点」一样重", () => {
  for (const sc of ['html[data-lisa-char="a"]:is([data-lisa-screen="thread"])', 'html[data-lisa-screen="gthread"][data-lisa-group="g"]']) {
    const out = scopeCSS('[data-wk="chat"], [data-wk="body"]{color:red}', sc);
    assert.match(out, /:where\(body > :not\(\[data-wk="pagesheet"\]\)\)/);
    assert.equal(out.replace(/:where\((?:[^()]|\([^()]*\))*\) /g, ""), sc + ' [data-wk="chat"],' + sc + ' [data-wk="body"]{color:red}');
  }
});
