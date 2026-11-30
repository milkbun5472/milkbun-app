// 群友 2026-11-27：同人文「流式回复中途静默超过 90 秒」——思考型模型正文开始前先想很久，那段不算断线
const assert = require("node:assert/strict"), fs = require("fs");
const eng = fs.readFileSync("js/engine.js", "utf8");
assert.match(eng, /const FIRST_SILENCE_MS = \(opts && opts\.streamFirstSilenceMs\) \|\| \(opts && opts\.timeout >= 300000 \? 300000 : SILENCE_MS\);/, "只有写长文的多等");
assert.match(eng, /const LONG_WRITE = Object\.freeze\(\{ timeout: 600000, stream: true \}\);/, "长文那几枪的总时限够格");
assert.match(eng, /grace != null \? grace : \(gotBytes > 2048 \? SILENCE_MS : FIRST_SILENCE_MS\)/);
assert.match(eng, /gotBytes \+= \(chunk\.value && chunk\.value\.length\) \|\| 0;/);
console.log("ok");
// 写长文那几枪流起来以后中途停顿给 3 分钟；邮票册同时两路写（她 2026-11-30「重写好几张卡就容易被掐」）
assert.match(eng, /\(opts && opts\.timeout >= 300000 \? 180000 : 90000\)/);
assert.match(fs.readFileSync("js/app.js", "utf8"), /await Promise\.all\(\[lane\(\), lane\(\)\]\);/);
