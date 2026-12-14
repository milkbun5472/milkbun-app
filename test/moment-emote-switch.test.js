const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/storeKey: "x_momentEmote", label: "TA 们发的配表情包", def: true/.test(c));
assert(/h\(MomentAutoImgSwitch, null\), h\(MomentEmoteSwitch, null\)/.test(c));
assert(/const _momEms = loadJSON\("x_momentEmote", true\) === false \? \[\]/.test(a));
console.log("ok");
