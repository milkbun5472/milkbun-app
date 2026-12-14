// 秋秋整段改一条短的世界书／人设被拦（她 2026-12-09 截图：一条 388 字，只给它看了前 300 字）
const assert = require("assert"), fs = require("fs"), path = require("path");
const a = fs.readFileSync(path.join(__dirname, "..", "js", "assistant.js"), "utf8");
assert.ok(/whole = loreFit \|\| \(raw\.length <= 1000 && \(loreBudget -= raw\.length\) >= 0\)/.test(a) && /let loreBudget = 24000;/.test(a), "短的世界书整条给（总量另有上限）");
assert.ok(/人设: full \|\| per\.length <= 1000 \?/.test(a) && /外貌: full \|\| app\.length <= 1000 \?/.test(a), "短的人设、外貌整份给");
assert.ok(/shownLen\[shownKey\("lore", e\.id\)\] = body\.length;/.test(a), "给看过多少照旧记下，长的那几条整段替换还是拦");
console.log("ok");
