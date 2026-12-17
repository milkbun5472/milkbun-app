const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/phone-ui.js", "utf8");
assert(/"data-deskslot": area \+ ":" \+ page \+ ":" \+ idx, className: "flex justify-center"/.test(s), "图标在格子里居中");
assert(/onContextMenu: e => e\.preventDefault\(\) \}, h\("div", \{ className: "relative"/.test(s), "删除小叉跟着图标那块");
console.log("ok");
