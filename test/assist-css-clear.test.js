// 她 2026-12-01：「秋秋！梦境的 css 清掉」说了五六遍，次次「改动稿格式不对」——清空的名单漏了页面 CSS
const test = require("node:test"), assert = require("node:assert/strict");
const src = require("fs").readFileSync(require("path").join(__dirname, "../js/assistant.js"), "utf8");
test("页面 CSS 也能整份清空：theme 在清空名单里，提示里也说了", () => {
  assert.match(src, /const CSS_CLEAR_OK = \{ theme: 1, chatcss: 1, offlinecss: 1, groupcss: 1 \};/);
  assert.match(src, /她要把某一页（theme，id 是页名）、全 App（theme，id 是 global）/);
});
