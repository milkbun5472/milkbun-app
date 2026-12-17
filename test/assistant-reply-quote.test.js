const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/assistant.js", "utf8");
const i = s.indexOf("function salvageField("), j = s.indexOf("\n  function salvagePatches", i);
const f = new Function("PATCH_KEYS", "unJ", s.slice(i, j) + "; return salvageField;")(["target", "text"], x => x.replace(/\\"/g, '"'));
const raw = '{"reply":"秋秋把后台挂载的「<div class="x">」那段看了，这次保证好好看、不"漏看"。","patches":[]}';
assert.strictEqual(f(raw, "reply"), '秋秋把后台挂载的「<div class="x">」那段看了，这次保证好好看、不"漏看"。', "夹着没转义的引号也读得全");
assert(/_rl\.length > _r0\.length \+ 2/.test(s), "解析出来的短了就用读全的那份");
console.log("ok");
