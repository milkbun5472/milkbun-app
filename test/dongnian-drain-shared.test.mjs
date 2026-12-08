import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(a, /eng\.applyDelta\(\{ connection: Math\.min\(-0\.28, th \* 0\.33 - \(Number\(st && st\.connection\) \|\| 0\)\) \}\)/, "三个出口共用一个数：退到线的三分之一");
assert(!/_settleQuiet|_drain\(true\)/.test(a), "不另开一套");
console.log("ok dongnian-drain-shared");
