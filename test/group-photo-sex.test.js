const fs = require("fs"), assert = require("assert");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/【每个人的性别·不得改】/.test(e) && /【性别·不得改】/.test(e), "多人照两份提示都写明每个人的性别");
assert(/window\.__charGenderOf = id =>/.test(a), "按 id 回去认性别");
assert(/_cast\.length >= 3 \? _cast\.length \+ " 个人" : "两个人"/.test(e), "最简稿人数照实写");
console.log("ok");
