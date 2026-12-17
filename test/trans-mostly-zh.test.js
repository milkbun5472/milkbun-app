const fs = require("fs"), assert = require("assert");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
assert(/if \(han >= 15 && kana \+ hangul > 0 && kana < han \* 0\.15 && hangul < han \* 0\.35\) return "";/.test(e), "一大段中文夹几个韩文日文不当外语");
const w = fs.readFileSync(__dirname + "/../js/weekly.js", "utf8");
assert(/h\("span", \{ key: k \}, \(typeof transShow === "function" \? transShow\(seg\.text\) : seg\.text\)\)/.test(w), "采访回答挂译文");
console.log("ok");
