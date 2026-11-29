// iPhone 存图只给「共享相簿」（2026-11-01 再报）：按文件头认真实格式；文件名只用英文数字
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
test("看文件头，不信标签", () => {
  assert.match(eng, /async function _imgRealType\(blob\)/);
  assert.match(eng, /const real = await _imgRealType\(blob\);/);
});
test("文件名不带中文", () => {
  const a = eng.indexOf("function _imgFileOf("), b = eng.slice(a, a + 600);
  assert.match(b, /const fname = "photo-"/);
});
// 动图原样存（群里 2026-11-29「gif 存下来是静图」）：认得出 gif，不拿画布重画
test("gif 认得出、原样存，文件名后缀是 gif", () => {
  const eng = require("fs").readFileSync(require("path").join(__dirname, "..", "js/engine.js"), "utf8");
  assert.match(eng, /b\[0\] === 0x47 && b\[1\] === 0x49 && b\[2\] === 0x46 && b\[3\] === 0x38\) return "image\/gif"/);
  assert.match(eng, /real === "image\/png" \|\| real === "image\/gif"\) return blob\.type === real/);
  assert.match(eng, /indexOf\("gif"\) >= 0 \? "gif"/);
});
