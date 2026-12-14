const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
const f = new Function(src.match(/function forumLorePlaces[\s\S]*?\n\}/)[0] + ";return forumLorePlaces;")();
assert.deepStrictEqual(f("这个世界分为北境王国、南方的赤焰帝国和中立的自由港。主角来自雾隐村，后来住在王都。"), ["北境王国", "赤焰帝国", "自由港", "雾隐村", "王都"]);
assert.deepStrictEqual(f("现代都市背景，大家都在城里上班。"), []);
assert(/const lp = forumLorePlaces\(String\(fw\.lore \|\| ""\)\);/.test(src));
assert(/const d = charWorldsLoad\(\), w = d && d\.of && d\.of\[ch\.id\];/.test(src), "划进世界的角色不读现实");
console.log("ok");
