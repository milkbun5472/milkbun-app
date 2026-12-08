// 电台：每种节目都能自己定歌几首（可以 0），0 首时提示词说不放歌（她 2026-12-07「学习台能不能选不放歌」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
const i = s.indexOf('"data-wk": "radiocount"'), j = s.indexOf('f.type === "custom" ? h("div", { "data-wk": "radiocustom" }');
assert(i > 0 && j > i && s.slice(i, j).includes('"radiosongs"'), "歌几首那格不再只给「自己写」");
assert(/这一期不放歌，没有 song 段/.test(s));
assert(/FLOW\[show\.type\]\.replace\(/.test(s));
console.log("ok radio-no-song");
