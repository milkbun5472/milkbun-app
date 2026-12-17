const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/onDrawCover: \(momTarget && !momTarget\.isMe && typeof imgApiReady === "function" && imgApiReady\(\)\)/.test(a), "角色主页、配了图像才给");
assert(/setMomentCover\(id, uri\)/.test(a), "画好直接设成他的封面");
assert(/onDrawCover \? h\(MomCoverDraw/.test(c), "只有封面描述时出这颗");
console.log("ok");
