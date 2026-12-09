const test = require("node:test"); const assert = require("node:assert");
const fs = require("fs"); const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
test("长按图片：全局拦掉浏览器自己的图片菜单（capture、只拦 IMG、放行 data-copyable）", () => {
  const i = html.indexOf('document.addEventListener("contextmenu"');
  assert.ok(i > 0);
  const seg = html.slice(i, html.indexOf("}, true);", i) + 9);
  assert.match(seg, /tagName === "IMG"/);
  assert.match(seg, /data-copyable/);
  assert.match(seg, /preventDefault\(\)/);
  assert.doesNotMatch(seg, /stopPropagation/);
});
