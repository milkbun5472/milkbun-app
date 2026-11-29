// 一起听：后台放着放着断了（群里 2026-11-29）——换歌后的预取不能靠计时器，timeupdate 兜底再备
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("换完歌直接预取下一首，不挂 setTimeout", () => {
  assert.ok(!/setTimeout\(preloadNext, 400\)/.test(app));
  assert.match(app, /preloadNext\(\);   \/\/ 不挂计时器/);
});
test("播放器 timeupdate 里没备好就补备，preloadBusyRef 防连发", () => {
  assert.match(app, /if \(!nextUpRef\.current\.url && !e\.target\.paused && \(e\.target\.currentTime \|\| 0\) > 2\) preloadNext\(\)/);
  assert.match(app, /if \(preloadBusyRef\.current\) return;/);
});
test("后台续播被拒记成被打断，回来接着放", () => {
  assert.match(app, /\.catch\(\(\) => \{ interruptedRef\.current = true; setPlayer\(p => \(\{ \.\.\.p, loading: false \}\)\); \}\)/);
});
