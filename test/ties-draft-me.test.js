// 关系网「让 TA 写一版」一头是「我」时点不动（群友 2026-12-08）：原来只在角色里找，"me" 找不到就一声不吭退出
const assert = require("assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), eng = R("engine.js"), ui = R("screens-ui.js");
const draft = app.slice(app.indexOf("onDraftRel: async (aId, bId, done) => {"), app.indexOf("onDraftRel: async (aId, bId, done) => {") + 4000);
assert.ok(/const a = aId === "me" \? meObj : characters\.find/.test(draft) && /bId === "me" \? meObj/.test(draft), "一头是我也找得到");
assert.ok(/toast\("这两头有一个找不到了/.test(draft), "真找不到也说一声，不再一声不吭");
assert.ok(/withMe: meObj \? meObj\.name : "", now,/.test(draft) && /coupleStatusLines/.test(draft) && /好感：/.test(draft), "带上现在的样子");
assert.ok(/o\.withMe/.test(eng) && /写的是【现在】这段关系走到了哪一步/.test(eng), "提示词：一头是她就写现阶段");
assert.ok(/c\.tab === "me" && c\.meChar\)\)\) \? h\("div", \{ className: "mb-5" \}/.test(ui) && /onDraftRel\(c\.tab === "me" \? "me" : c\.pair\[0\]/.test(ui), "「我」那一页也有这颗");
console.log("ok");
