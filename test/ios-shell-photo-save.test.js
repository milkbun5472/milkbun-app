const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("壳声明往相册存照片的权限，分享面板才有「存储图像」", () => {
  const p = fs.readFileSync(__dirname + "/../tools/ios-shell/LisaPhone/LisaPhone/Info.plist", "utf8");
  assert.match(p, /<key>NSPhotoLibraryAddUsageDescription<\/key><string>[^<]+<\/string>/);
});
test("图片交给分享面板时只交文件，不带 title", () => {
  const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
  assert.match(s, /await navigator\.share\(\/\^image\\\/\/\.test\(file\.type \|\| ""\) \? \{ files: \[file\] \} : \{ files: \[file\], title: file\.name \}\);/);
});
