const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("输入框聚焦后隔几拍再量一次键盘（第三方输入法高度晚报）", () => {
  const s = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = s.slice(s.indexOf("function useBrowserKbPad("), s.indexOf("function useBrowserKbPad(") + 5000);
  assert.ok(b.includes("[150, 400, 800, 1300].forEach(ms => later.push(setTimeout(put, ms)))"));
  assert.ok(b.includes("later.forEach(clearTimeout)"));
});
