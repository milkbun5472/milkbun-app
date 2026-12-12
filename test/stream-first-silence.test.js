// 群友 2026-11-27：同人文「流式回复中途静默超过 90 秒」——思考型模型正文开始前先想很久，那段不算断线
const assert = require("node:assert/strict"), fs = require("fs");
const eng = fs.readFileSync("js/engine.js", "utf8");
// 她 2026-12-04 起流式是全局的传输方式，首字节这一段分两种人：通话那种边收边念的有人正听着，
//   照旧 90 秒就报；缓冲着收、收完才拼气泡的那几枪没人盯着，思考型模型想的那几分钟一个字都不吐，给 3 分钟。
assert.match(eng, /const _liveDelta = !!\(opts && typeof opts\.onDelta === "function"\)/, "分不出有没有人正听着");
assert.match(eng, /_liveDelta \|\| _saidSilence \? SILENCE_MS : 300000\)/, "缓冲着收的那几枪没给够首字节时间");
assert.match(eng, /opts && opts\.timeout >= 300000 \? 300000/, "写长文那几枪照旧多等");
assert.match(eng, /const LONG_WRITE = Object\.freeze\(\{ timeout: 600000, stream: true \}\);/, "长文那几枪的总时限够格");
assert.match(eng, /grace != null \? grace : \(gotBytes > 2048 \? SILENCE_MS : FIRST_SILENCE_MS\)/);
assert.match(eng, /gotBytes \+= \(chunk\.value && chunk\.value\.length\) \|\| 0;/);
console.log("ok");
// 写长文那几枪流起来以后中途停顿给 3 分钟；邮票册同时两路写（她 2026-11-30「重写好几张卡就容易被掐」）
assert.match(eng, /typeof opts\.onDelta === "function" && !\(opts\.timeout >= 300000\) \? 90000 : 180000\)/);
// 她 2026-12-13「所有不应该只等90秒」：总时限一律不少于 5 分钟，一分钟以内的测试照它自己的
assert.match(eng, /const reqTimeout = opts\.timeout && opts\.timeout < 60000 \? opts\.timeout : Math\.max\(opts\.timeout \|\| 0, 300000\)/);
assert.match(fs.readFileSync("js/app.js", "utf8"), /await Promise\.all\(\[lane\(\), lane\(\)\]\);/);
