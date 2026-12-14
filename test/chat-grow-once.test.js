const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/if \(!el \|\| winStart <= 0 \|\| limit \|\| growRef\.current\) return;/.test(c), "一次只补一段");
console.log("ok");
