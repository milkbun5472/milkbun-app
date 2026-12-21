const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("选音频：iOS 不写 audio/*（被音乐 App 认领的 mp3 会变灰），选进来再认", () => {
  const c = rd("js/core.js");
  assert.ok(c.includes('const AUDIO_FILE = (typeof navigator !== "undefined" && ANDROID_FILE_ACCEPT(navigator.userAgent || "")) ? "audio/*" : "*/*";'));
  const isAudioFile = new Function(c.match(/const isAudioFile = [^\n]*/)[0] + "; return isAudioFile;")();
  assert.ok(isAudioFile({ name: "听说.mp3", type: "" }) && isAudioFile({ name: "x", type: "audio/mpeg" }) && !isAudioFile({ name: "a.json", type: "application/json" }));
  assert.ok(!rd("js/screens-ui.js").includes('accept: "audio/*"') && rd("js/app.js").includes("!isAudioFile(file)"));
});
