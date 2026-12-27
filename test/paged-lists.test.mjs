import fs from "fs"; import assert from "assert";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8"), u = fs.readFileSync(new URL("../js/screens-ui.js", import.meta.url), "utf8"), st = fs.readFileSync(new URL("../js/stamps.js", import.meta.url), "utf8");
assert.match(c, /list\.slice\(0, pgN\)\.map\(momentRow\), list\.length > pgN \? h\(LoadMoreSentinel/, "朋友圈个人主页分批");
assert.match(u, /list\.slice\(0, pgN\)\.map\(\(e, i\) => \{/, "日记分批"); assert.match(u, /\}\), list\.length > pgN \? h\(window\.LoadMoreSentinel/, "日记：接下一批的那一格在列表后面");
assert.match(st, /album\.slice\(0, pgN\)\.map\(c =>/, "卡册分批"); assert.match(st, /"再摆 " \+ Math\.min\(ALBUM_PG, album\.length - pgN\)/, "卡册：点一下再摆一批");
assert.match(c, /\.slice\(0, pgN\)\.map\(s => h\("button", \{ "data-wk": "block"/, "线下往期分批");
assert.match(c, /window\.LoadMoreSentinel = LoadMoreSentinel/);
console.log("ok paged-lists");
