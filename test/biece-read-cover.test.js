const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/biece.js", "utf8");
assert(/"data-wk": "biecereadcover", style: \{ width: "100%", marginTop: 22/.test(s), "阅读页封面不再框死比例");
assert(/position: "static", height: "auto", objectFit: "contain"/.test(s), "整张露出来");
console.log("ok");
