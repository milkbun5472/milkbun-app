const fs = require("fs"), assert = require("assert");
const b = fs.readFileSync(__dirname + "/../js/biece.js", "utf8");
assert(/cfg\.paper === "custom" && !!wallUrl/.test(b) && /"img_biecewall_"/.test(b) && /"data-wk": "biecewallset"/.test(b));
assert(/backgroundAttachment: P\.fixed \? "scroll" : "local"/.test(b), "自己的图不跟着字滚");
console.log("ok");
