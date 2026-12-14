const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/setWinN\(total - Math\.max\(0, i - 20\)\); setEndN\(i \+ 80\);/.test(c), "跳得远只摆那一截");
assert(/onTop: \(\) => revealMsg\(0\), onBottom: toLatest/.test(c), "跳到最早、回到最新都接上");
console.log("ok");
