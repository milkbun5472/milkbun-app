const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/phone-custom.js", "utf8");
assert(/"data-wk": "phonecustommore"/.test(s) && /"data-wk": "phonecustommenu"/.test(s), "右上只留一颗⋯，点开是菜单");
assert(!/right: 100, top: "calc\(env\(safe-area-inset-top\)/.test(s), "原来那排按钮撤了");
assert(/\["phonecustomrefresh", busy \? "在写…" : "刷新内容"/.test(s) && /\["phonecustomredo", "重画界面"/.test(s), "三样都在菜单里");
console.log("ok");
