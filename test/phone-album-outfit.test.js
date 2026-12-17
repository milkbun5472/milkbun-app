const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/faceShot \? buildPhotoPrompt\(char, scene, \{ \.\.\.\(\(statesRef\.current \|\| \{\}\)\[char\.id\] \|\| \{\}\), wearing: "", wearingUpdatedAt: 0 \}/.test(a), "相册自拍不套此刻穿着");
assert(/【这张的衣服】这是他手机相册里/.test(a), "说清是以前拍的，衣服照场景");
console.log("ok");
