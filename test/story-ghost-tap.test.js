// 被删掉的那条限时动态：蒙板不挡左右点按翻页（她 2026-12-08）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/stories.js", "utf8");
assert(/"data-wk": "storyghost", style: \{ pointerEvents: "none"/.test(s));
console.log("ok story-ghost-tap");
