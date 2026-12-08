// 朋友圈聊天记录截图里的表情包画成图（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/\.\.\.\(m\.kind === "emote" && m\.url \? \{ emote: m\.url, keyword: m\.keyword \|\| "" \} : \{\}\)/.test(app), "截的那一行带上表情图");
assert(/x\.emote \? h\(MomentChatShotEmote, \{ src: x\.emote/.test(comp), "截图里画成图");
assert(/kUrl = useIdbImgUrl\(isKey \? src : null\)/.test(comp), "图库里的图也认，hook 不放在条件里");
assert(fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8").includes('"momchatshotemote"'), "登记进主题工作室");
console.log("ok");
