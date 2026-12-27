// 相机：拍好的照片可以直接发进聊天，不先给 TA 看（她 2026-12-12）
const assert = require("assert"), fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/camera.js", "utf8");
assert.ok(/const sendDirect = async pid =>/.test(s));
assert.ok(/props\.onShare\(pid, shot\.blob, ""(, shot\.art \|\| null)?\)/.test(s), "原样发，不带白边那行字");
assert.ok(/onClick: \(\) => direct \? sendDirect\(p\.id\) : showTo\(p\.id\)/.test(s), "开着直接发时点头像就发");
assert.ok(/"data-part": "senddirect"/.test(s));
console.log("ok camera-send-direct");
