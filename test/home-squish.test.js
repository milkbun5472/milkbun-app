const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/@keyframes wk-squish/.test(c), "有回弹那一下");
assert(/function squishProps\(key\) \{\s*if \(!squishOn\[key\] \|\| editMode\) return null;/.test(c), "只管开了的那一件、整理时不弹");
assert(/saveJSON\("x_homeSquish", n\)/.test(c) && /"data-wk": "homesquishset"/.test(c), "样式面板里能一件件开");
console.log("ok");
