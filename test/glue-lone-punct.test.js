// 只剩标点的那一条接回上一泡（她 2026-12-09：「？？？」一泡、「！」又一泡）
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const f = new Function(eng.slice(eng.indexOf("function glueLonePunct("), eng.indexOf("function moveDanglingLeads(")) + "; return glueLonePunct;")();
assert.deepStrictEqual(f(["？？？", "！", "Lisa你上回可不是这么说的"]), ["？？？！", "Lisa你上回可不是这么说的"]);
assert.deepStrictEqual(f(["好", "!!"]), ["好!!"]);
assert.deepStrictEqual(f(["！"]), ["！"], "第一条就是标点的照旧");
assert.deepStrictEqual(f(["Je t'aime", "!"], w => w === "Je t'aime"), ["Je t'aime", "!"], "挂着译文的那泡不接");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(/words = glueLonePunct\(words,/.test(app) && /gBubbles = glueLonePunct\(gBubbles,/.test(app), "单聊、群聊都接上");
console.log("ok");
