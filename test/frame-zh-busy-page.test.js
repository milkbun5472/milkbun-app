// 她 2027-01-02：近在指尖的台词没挂「译」——心跳数字一直在跳，停 220ms 再扫的那一下永远等不到
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "js/gen-frame.js"), "utf8");
test("一直在动的页面最多拖 1.2 秒也扫一次外语字", () => {
  assert.match(src, /zLater=function\(\)\{var n=Date\.now\(\);if\(!zT\)zFirst=n;clearTimeout\(zT\);zT=setTimeout\(function\(\)\{zT=0;zScan\(\)\},n-zFirst>1200\?0:220\)\}/);
});
