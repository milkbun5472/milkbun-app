const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert(/outfit: c\.photoOutfit \|\| "", closet: "", styled: true \}\)\) : null;/.test(a), "周刊多人照不塞衣柜，标造型师配");
assert(/!of && x\.styled\s*\? names\[i\] \+ "的穿着：这是杂志拍摄/.test(e), "逐人那条照造型师配写");
assert(/opts\.editorial === "magazine" \? "【这一张的衣服】人设里写的平时穿着/.test(e), "人设里的日常穿着这一张不照");
console.log("ok");
