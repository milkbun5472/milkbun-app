const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "..", "js/theme-studio.js"), "utf8");
test("聊天里的网页卡有「预览／代码／全屏」，心声卡那种不挂", () => {
  const i = comp.indexOf("function HtmlCardBox("), j = comp.indexOf("function MomentCommentText(", i);
  assert.ok(i > 0 && j > i, "抠不出 HtmlCardBox");
  const box = comp.slice(i, j);
  assert.ok(box.includes('"view"') && box.includes('"code"') && box.includes('"full"'));
  assert.ok(box.includes("ReactDOM.createPortal") && box.includes('sandbox: "allow-scripts"') && !box.includes("allow-same-origin"));
  assert.ok(comp.includes("return h(HtmlCardBox, { html: _card })"));
  assert.ok(!/h\(HtmlCardBox, \{ html: stateTplFill/.test(comp));
  ["htmlcardbox", "htmlcardbar", "htmlcardtab", "htmlcardcode", "htmlcardfullpage", "htmlcardfullclose"].forEach(k => assert.ok(ts.includes('["' + k + '"'), k + " 没登记"));
});
