// 双语那条要把旁白、题目也算进去（她 2026-12-09 寻物截图：「这一刻」那段旁白全是日文、没写中文，只能靠机翻）
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const line = eng.slice(eng.indexOf("function probeBiLine("), eng.indexOf("if (typeof window !== \"undefined\") window.probeBiLine"));
assert.ok(/旁白和叙述、题目/.test(line) && /交出来的每一格都算/.test(line), "旁白、题目、每一格都算");
console.log("ok");
