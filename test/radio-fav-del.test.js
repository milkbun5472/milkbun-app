// 我的收藏每一格能删（群友 2026-12-09「收藏好像没有删除的选项」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
assert.ok(/const seen = new Set\(\(d \|\| load\(\)\)\.hideSongs \|\| \[\]\)/.test(s), "放过的歌点掉的不再列");
assert.ok(/\(\) => flipFav\("eps", e\.id\)/.test(s) && /\(\) => flipFav\("segs", e\.id \+ "\|" \+ x\.id\)/.test(s) && /\(\) => unSong\(song\.id\)/.test(s));
assert.ok(/const d = load\(\) \|\| d0;/.test(s), "点完现读，不等外面那份");
console.log("ok");
