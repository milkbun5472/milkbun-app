const fs = require("fs"), assert = require("assert");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const i = e.indexOf("function pullPhotoMarker("), j = e.indexOf("\n}\n", i) + 2;
const f = new Function(e.slice(i, j) + "; return pullPhotoMarker;")();
const out = f(["근데 있잖아", "[사진] | [照片]", "[사진]", "【写真】", "[照片]", "사진 찍었어"]);
const words = Array.isArray(out) ? out : out.words;
assert.deepStrictEqual(words, ["근데 있잖아", "사진 찍었어"]);
console.log("ok");
