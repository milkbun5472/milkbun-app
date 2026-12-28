// 她 2026-12-29：近在指尖打扮·表情，画好的格子上直接露小图
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const src = fs.readFileSync(path.resolve(__dirname, "..", "造物集作品/近在指尖.html"), "utf8");
const built = fs.readFileSync(path.resolve(__dirname, "..", "js/fingertip-app.js"), "utf8");
test("画好的表情格子带小图，源文件和打包那份一致", () => {
  assert.match(src, /const thumbOf=\(l,f\)=>/);
  assert.match(src, /th\?h\("img\.fthumb",\{src:th,alt:""\}\):null/);
  assert.ok(built.includes("fthumb"), "没重新打包 js/fingertip-app.js");
});
