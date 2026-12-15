const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/fanfic-core.js", "utf8"), f = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");
assert(/id: "custom", label: "自己的图"/.test(c) && /wall: c\.wall \|\| ""/.test(c));
assert(/"img_ficwall_"/.test(f) && /"data-wk": "ficwallset"/.test(f) && /_paper\.custom && _wallUrl \?/.test(f));
console.log("ok");
