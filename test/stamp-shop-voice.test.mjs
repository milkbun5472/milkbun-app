import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(a, /voice: true, tag: "stampshop", prose: true, loreFromTask: true/, "邮局：旁白反八股、按这一段翻世界书");
assert.match(a, /\.slice\(-15\)\.map\(m=>"- "\+m\.content\.replace\(\/\\s\+\/g," "\)\.slice\(0,240\)\)/, "每人口气样本 15 句");
console.log("ok stamp-shop-voice");
