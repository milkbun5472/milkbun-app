const fs = require("fs"), assert = require("assert");
const b = fs.readFileSync(__dirname + "/../js/biece.js", "utf8");
assert(/const body = Object\.assign\([^\n]*WebkitUserSelect: "text", userSelect: "text"/.test(b), "别册正文能选字");
console.log("ok");
