// 单聊、群聊自己写的 CSS 不染从聊天里另开的那几页（群里 2026-12-09：话题卡标题被顶栏的粉色发光染到）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
assert.ok(/if \(\/data-lisa-screen="g\?thread"\/\.test\(scope\)\) return scope \+ ' :where\(body > :not\(\[data-wk="pagesheet"\]\)\) '/.test(s));
console.log("ok");
