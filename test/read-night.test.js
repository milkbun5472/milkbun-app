const fs = require("fs"), assert = require("assert");
const r = fs.readFileSync(__dirname + "/../js/read.js", "utf8");
assert(/const t = night \? Object\.assign\(\{\}, t0, READ_NIGHT\) : t0;/.test(r));
assert(/"data-wk": "readnight"/.test(r) && /saveJSON\("x_readNight", v\)/.test(r));
assert(fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8").indexOf('["readnight"') >= 0);
console.log("ok");
