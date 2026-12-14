const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const m = a.match(/  const camHit = [\s\S]*?\n  const camApplyWear = [\s\S]*?return w \? [^\n]*\n/)[0];
const mk = (chars, pf) => new Function("characters", "profileFor", "camP", m + "; return camApplyWear;")(chars, pf, () => ({ name: "主号" }));
const chars = [{ id: "a", name: "沈" }];
const ap = mk(chars, () => ({ name: "小鹿" }));
// 策划写的是她在角色那儿的面具名，画面里她叫主号
let out = ap([{ id: "a", name: "沈" }, { id: "me", name: "主号" }], [{ who: "沈", outfit: "黑西装" }, { who: "小鹿", outfit: "白裙" }]);
assert.strictEqual(out[1].outfit, "白裙"); assert.strictEqual(out[0].outfit, "黑西装");
// 名字完全对不上，也拿那份不属于别人的
out = ap([{ id: "a", name: "沈" }, { id: "me", name: "主号" }], [{ who: "沈", outfit: "黑西装" }, { who: "某某", outfit: "红裙" }]);
assert.strictEqual(out[1].outfit, "红裙");
// 不会把角色那套套到她身上
out = ap([{ id: "a", name: "沈" }, { id: "me", name: "主号" }], [{ who: "沈", outfit: "黑西装" }]);
assert.notStrictEqual(out[1].outfit, "黑西装");
assert(/也一起，她也要一套，who 写/.test(a) && /也是代言人，她也要一套/.test(a) && /也走秀，她也要一套/.test(a));
console.log("ok");
