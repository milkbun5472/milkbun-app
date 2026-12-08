// 往期线下的照片也能重拍（群友 2026-12-05：生图站子崩了点了结束，回头想补图补不了）
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), comp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const fn = app.slice(app.indexOf("const reshootOffShot = "), app.indexOf("const reshootOffShot = ") + 900);
assert.ok(!/const sess = list\.find\(x => !x\.endTs\);/.test(fn) && /list\.find\(x => \(x\.msgs \|\| \[\]\)\.some\(y => y && y\.id === mid\)\)/.test(fn), "重拍在往期那几场里也找得到那张");
assert.ok(/onReshoot && m && m\.kind === "selfie" \? \{ photoEditable: true/.test(comp), "往期读页里照片卡给重拍、改描述");
assert.ok(/\(editable \|\| photoEditable\) && onReroll/.test(comp) && /\(editable \|\| photoEditable\) && onEdit/.test(comp), "照片卡认 photoEditable");
assert.equal((comp.match(/onReshoot: onRerollMsg && onEditMsg \?/g) || []).length, 2, "单人、群线下的往期都接上");
assert.ok(/const live = \(sessions \|\| \[\]\)\.find/.test(comp), "重拍完往期页跟着最新那份走");
assert.ok(/arg && arg\.intoStart/.test(app) && /s\.startTs === arg\.intoStart/.test(app), "补拍挂进往期那一场，不进正在进行的");
assert.equal((app.match(/onShootPast: \(sess, o\) => shootPastOff/g) || []).length, 2, "单人、群线下都接补拍");
assert.ok(/"data-wk": "offreadshoot"/.test(comp) && /onShootPast\(\{ scene: shot\.scene, kind: shot\.kind, charId: shot\.who \}\)/.test(comp), "往期读页有补拍");
console.log("ok");
