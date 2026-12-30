// 小窝「表情包」一格（她 2026-12-30「你加一个表情包的分类宝宝」）：
//   传的是表情包管理页「导出这一版」那份自带图的 json；别人导进去另加一版，自己那几版一张不动。
const fs = require("fs"), path = require("path"), assert = require("assert");
const nest = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");

// ① 格子柜里有这一格，而且没藏起来
assert.ok(/key: "emote", zh: "表情包", seal: "情"/.test(nest), "KINDS 里有表情包");
assert.ok(!/key: "emote"[^}]*hidden/.test(nest), "表情包那一格被藏起来了");

// ② 认文件：只认我们自己导出的那种，空的不收
assert.ok(/d && d\.kind === "emotes" && Array\.isArray\(d\.packs\)/.test(nest), "认文件时没验形状");
assert.ok(/这份表情包里一张图都没有/.test(nest), "一张图都没有的也放行");

// ③ 导进去：交给 app 那头，另加一版；不自己再报一句盖掉它的提示
assert.ok(/if \(kind === "emote"\) return props\.onAddEmotePacks\(d\)\.then\(\(\) => ""\)/.test(nest), "导入没接到 onAddEmotePacks");

// ④ 上传：能从自己那几版里挑，而且能一次挑好几版
assert.ok(/kind === "emote" \? \(props\.emotePacks \|\| \[\]\)\.map/.test(nest), "挑不了自己的表情包");
assert.ok(/const multi = kind === "lore" \|\| kind === "emote";/.test(nest), "表情包不能一次挑好几版");
assert.ok(/if \(kind === "emote"\) return await props\.packEmotes\(chosen\);/.test(nest), "打包没走 packEmotes");

// ⑤ app 那头：导出成文件和传小窝用的是同一份打包函数，别各写各的
assert.ok(/const buildEmotePacksPayload = async ids =>/.test(app), "没抽出公用的打包函数");
assert.ok(/const via = await saveTextFile\(name, JSON\.stringify\(built\.file\)/.test(app), "导出成文件没走公用那份");
assert.ok(/packEmotes: async ids => \{ const b = await buildEmotePacksPayload\(ids\);/.test(app), "小窝那头没接公用那份");
assert.ok(/onAddEmotePacks: parsed => importEmotePackFile\(parsed\)/.test(app), "导入没接回 importEmotePackFile");

// ⑥ 图读不出来就别传：传上去是一版空格子，对面还以为自己手机坏了
assert.ok(/本机一张都读不出来，传上去是空的/.test(app), "图全读不出来也让传");

// ⑦ 导入是「另加一版」，不是覆盖——这一条是这格存在的前提
assert.ok(/commitEmotePacks\(\[\.\.\.\(emotePacksRef\.current \|\| \[\]\), \.\.\.add\]\)/.test(app), "导入变成覆盖了");

console.log("nest-emote-kind-2026-12-30 ok");

// ⑧ 她 2026-12-30「要 doc 和 json txt」：除了自带图的 json，也收一份「关键词 + 链接」的 txt／md／Word 单子
assert.ok(/emote: "\.json,\.txt,\.md,\.docx,application\/json,text\/plain"/.test(nest), "表情包选不了 txt／Word");
assert.ok(/const emoteLines = text =>/.test(nest), "没有关键词＋链接的解析");
assert.ok(/\/\\\.docx\$\/i\.test\(name \|\| ""\) \? unWord\(t\) : t;[\s\S]{0,80}emoteLines/.test(nest), "Word 没先读出文字");
console.log("nest-emote-kind-2026-12-30 ⑧ ok");
