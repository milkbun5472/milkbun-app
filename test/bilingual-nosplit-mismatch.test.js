const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/if \(bi && parts\.length > 1 && !bilingualSpread\(parts, bi\.zh, _commaOk\)\.every\(Boolean\)\) parts = \[parts\.join\(" "\)\];/.test(a), "单聊");
assert(/if \(bi && parts\.length > 1 && !bilingualSpread\(parts, bi\.zh, gAllowComma\)\.every\(Boolean\)\) parts = \[parts\.join\(" "\)\];/.test(a), "群聊");
console.log("ok");
