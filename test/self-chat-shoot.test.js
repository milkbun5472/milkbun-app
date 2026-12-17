const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/const realChar = characters\.find\(c => c\.id === charId\) \|\| \(charId === SELF_CHAT_ID \? \{ id: SELF_CHAT_ID/.test(a), "给自己也能走照片生成那条（原来找不到人就不画）");
const i = a.indexOf('key: "selfchat", selfMode: true'), seg = a.slice(i, i + 4000);
assert(!/onShootMe:/.test(seg), "发送图片照旧走跟角色同一条");
assert(/onSelfDraw: async[\s\S]{0,400}pending: true/.test(seg), "画自拍先落一张拍照中");
console.log("ok");
