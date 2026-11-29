// 表情标记写进了中译那半句（群友 2026-11-29 截图：粤语原文干净，译文末尾「[表情] 奴才知错了~」，图没发出去）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const ctx = {}; vm.createContext(ctx);
vm.runInContext(eng.slice(eng.indexOf("function splitBilingual("), eng.indexOf("// 一段里好几对")), ctx);
test("译文里的表情摘出来，译文只留说的话", () => {
  const r = ctx.splitBilingual("今次真係分開兩下按，bb你再望下 | 这次真的分开两下按，bb你再看看[表情]\n奴才知错了~（滑跪）", true);
  assert.equal(r.zh, "这次真的分开两下按，bb你再看看");
  assert.equal(r.emote, "[表情] 奴才知错了~（滑跪）");
  assert.equal(r.text, "今次真係分開兩下按，bb你再望下");
});
test("单聊、群聊拆泡都把它当单独一泡", () => {
  assert.equal((app.match(/acc\.concat\(parts, bi && bi\.emote \? \[bi\.emote\] : \[\]\)/g) || []).length, 2);
});
