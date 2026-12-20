// 样式面板亮出「美化 CSS 里只点名这一件」（她 2026-12-17「装饰不能单独写吗」）：装饰的 key 是随机起的，手机上看不见
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("样式面板有点名这一件的那行，写法跟格子身上的 data-appkey 对得上", () => {
  const c = rd("js/components.js");
  assert.match(c, /"data-wk": "homecsskey"/, "那一行没了");
  assert.match(c, /'\[data-appkey="' \+ styleKey \+ '"\]'/, "亮出来的写法跟格子身上的属性对不上");
  assert.match(c, /key: key, "data-appkey": key,\s*\n\s*\/\/[^\n]*\n[^\n]*\n\s*"data-wk": it\.kind === "widget"/, "格子身上不挂 data-appkey 了，复制的那句点不中");
  assert.match(rd("js/theme-studio.js"), /\["homecsskey",/, "挂点没登记");
});
