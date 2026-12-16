const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/"data-wk": "emosavesel"/.test(s) && /await saveImgsBatch\(items\)/.test(s), "挑中的表情存到相册");
assert(/setSelEmotes\(leftIds\)/.test(s), "一次存不完的留着勾，再点接着存");
assert(/"data-part": "all", onClick: \(\) => setSelEmotes/.test(s), "挑几张时能全选");
console.log("ok");
