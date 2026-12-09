// 时装周走台不像他（她 2026-12-09）：发型照参考照；走台全身照也要脸清楚、是他本人
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(/costume: S\.wear !== "own", keepHair: true,/.test(app), "走秀不换发型");
assert.ok(/kind: "runway"[^\n]*全身入镜也要让脸占得住：脸清楚、看得出就是他本人/.test(app), "走台全身照脸要认得出");
console.log("ok");
