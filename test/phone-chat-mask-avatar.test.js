// 查手机：他微信里跟她那条真聊天，头像跟着他认识的那张面具走，不是主面具（群友 2026-12-06）
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const i = src.indexOf("const phoneWechatActual"), body = src.slice(i, src.indexOf("\n  };", i));
assert(/meProf = profileFor\(char\.id\)/.test(body), "要按角色取面具");
assert(!/\bprofile\.avatarImage/.test(body), "不许再用主面具头像");
console.log("ok phone-chat-mask-avatar");
