// 静音键开着打电话也得有声（她 2026-12-30「打电话语音开了自动播报也没有声音」）
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), c = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8");
const src = c.slice(c.indexOf("function callUnmute("), c.indexOf("// iOS 的默认 ambient"));
const boot = ua => { const made = []; class HTMLMediaElement { constructor(s) { this.src = s; this.paused = true; made.push(this); } setAttribute() {} removeAttribute() { this.src = ""; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
  return { made, HTMLMediaElement, f: new Function("HTMLMediaElement", "Audio", "navigator", "btoa", src + "; return callUnmute;")(HTMLMediaElement, HTMLMediaElement, { userAgent: ua, platform: "", maxTouchPoints: 5 }, s => Buffer.from(s, "latin1").toString("base64")) }; };
test("iPhone 上通话期间陪放一段无声的，挂了就停；同一通不重复起", () => {
  const b = boot("iPhone"), ctx = {}; b.f(ctx, true); b.f(ctx, true); assert.equal(b.made.length, 1); assert.equal(b.made[0].loop, true); assert.equal(b.made[0].paused, false);
  const w = Buffer.from(b.made[0].src.split(",")[1], "base64"); assert.equal(w.toString("latin1", 0, 4), "RIFF"); assert.ok(w.subarray(44).every(x => x === 128), "得是真的没声"); b.f(ctx, false); assert.equal(b.made[0].paused, true);
});
test("别的系统不做；普通播放器自己进来不再套一层", () => { const a = boot("Android"); a.f({}, true); assert.equal(a.made.length, 0); const b = boot("iPhone"); b.f(new b.HTMLMediaElement("x"), true); assert.equal(b.made.length, 1); });
