const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8");
test("往期书页能翻页：一屏一页、记住看到哪页、只在往期回看里", () => {
  const i = src.indexOf("function OfflineBookView("), b = src.slice(i, i + 12000);
  assert.ok(/const paged = !!cfg\.paged;/.test(b) && /"data-wk": "offbookpager"/.test(b) && /"data-wk": "offbookseek"/.test(b));
  assert.ok(/OFFBOOK_PAGE_KEY/.test(b) && /columnWidth: pgW/.test(b));
  assert.ok(b.indexOf("useState") < b.indexOf("if (!OB) return null;"), "钩子在提前 return 之前");
  assert.strictEqual((src.match(/h\(OfflineBookView, \{/g) || []).length, 1);
  assert.ok(/h\(OfflineBookView, \{ pageKey: /.test(src));
});
