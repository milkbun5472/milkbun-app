// 邮票番外：点一次只开一段、只扣一张券（她 2026-12-08）
const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert(/if \(!extraId && \(card0\.extras \|\| \[\]\)\.some\(x => x && x\.writing && Date\.now\(\) - Number\(x\.ts \|\| 0\) < 8000\)\) return;/.test(a));
assert(/if \(Date\.now\(\) - _exTapTs < 2000\) return; _exTapTs = Date\.now\(\);/.test(st));
console.log("ok stamp-extra-once");
// 番外插图正在画时不再开第二张
assert(/if \(x\.drawing && x\.drawingBoot === window\.__stampBoot && Date\.now\(\) - Number\(x\.drawingTs \|\| 0\) < 180000\)/.test(a));
console.log("ok stamp-extra-draw-once");
