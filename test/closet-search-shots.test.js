// 我的衣柜：搜索、三种排法、翻面看穿这身拍过的图（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const scr = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), studio = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
assert(/data-wk": "closetsearch"/.test(scr) && /\["occ", "按场合"\], \["new", "最近挂的"\], \["worn", "最常穿的"\]/.test(scr));
assert(/data-wk": "closetsetback"/.test(scr) && /h\(ChfImg, \{ k,/.test(scr), "背面图照存的那种读（img_／iv_ 都认）");
// 认是哪一身：只认出恰好一身才记
const i = app.indexOf("window.__closetTag = prompt => {"), body = app.slice(i + "window.__closetTag = ".length, app.indexOf("\n    };", i) + 6);
const myClosetRef = { current: { closet: [{ occasion: "平常", sets: [{ name: "雾蓝衬衫裙", note: "雾蓝色长款衬衫裙，腰间系带" }, { name: "燕麦针织开衫", note: "燕麦色粗针开衫配白T和直筒牛仔裤" }] }], masks: { m1: { closet: [{ occasion: "约会", sets: [{ name: "酒红丝绒", note: "" }] }] } } } };
const tag = eval("(" + body.replace(/;\s*$/, "") + ")");
assert.strictEqual(tag("她穿着雾蓝色长款衬衫裙，腰间系带，站在窗边"), "雾蓝衬衫裙");
assert.strictEqual(tag("她的衣柜：雾蓝色长款衬衫裙，腰间系带；燕麦色粗针开衫配白T和直筒牛仔裤"), "", "整柜塞进去让模型挑：不记");
assert.strictEqual(tag("她穿酒红丝绒"), "酒红丝绒", "副面具那一柜也认");
// 存图那两个口子都记账
assert(/async function idbImgPut\(k, blob\) \{ closetShotFromBlob\(k, blob\);/.test(eng));
assert(/closetShotFromUrl\(key, dataUrl\)/.test(eng));
assert(/window\.__closetTagOut\(out, arguments\[0\]\)/.test(app));
assert(/\["closetsearch", /.test(studio) && /\["closetsetback", /.test(studio));
assert(/if \(!k \|\| !tag \|\| tag\.done\) return; tag\.done = true;/.test(eng), "同一张图只记一份");
assert(/function ClosetShot\(/.test(scr) && /closetShotGone/.test(scr), "删了的图不画框、从记账里拿掉");
console.log("ok closet-search-shots");
// 删聊天记录、删相册里的图：衣柜背面那一格也拿掉
assert(/window\.closetShotGone\(r\)/.test(app), "dropImgFiles 里顺手拿掉背面记账");
console.log("ok closet-shot-drop");
// 从「我」那页进衣柜，退出回「我」那页，不回主屏（她 2026-12-07）
assert(/onOpenMyCloset: \(\) => \{ setClosetBack\("messages"\); setScreen\("mycloset"\); \}/.test(app));
console.log("ok closet-back-messages");
