const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = a.indexOf('key: "selfchat", selfMode: true'), seg = a.slice(i, a.indexOf("onSelfDraw: async", i));
assert(/onShootMe: async \(scene, third\) =>/.test(seg) && /castShotBlob\(\[\{ \.\.\.meSubject\(null, nm, null\), id: "me", name: nm \}\], what, \{ kind: third \? "other" : "self" \}\)/.test(seg), "给自己里发图片的生成自拍跟画自拍同一条");
console.log("ok");
