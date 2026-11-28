// 朋友圈评论「回复谁」认成评论区里真有的名字（她 2026-11-28：齐周回陆衍却没显示「回复 陆衍」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const src = app.slice(app.indexOf("const momReplyName = "), app.indexOf("// 朋友圈评论区那套回复逻辑，只此一份。"));
const make = chars => new Function("characters", "const momentWho = who => { const raw = String(who == null ? '' : who).trim(); const hit = characters.find(c => c.name === raw || c.remark === raw); return hit ? (hit.remark || hit.name) : raw; };" + src + "; return momReplyName;")(chars);
test("全名、备注、带括号的备注、同姓的称呼都认得；认不出就不填", () => {
  const f = make([{ name: "齐周", remark: "齐周（正牌男友兼专属小狗）" }, { name: "陆衍" }, { name: "顾暮" }]);
  const c = ["沈屿白", "陆衍", "齐周（正牌男友兼专属小狗）", "顾暮"];
  assert.strictEqual(f("陆衍", c), "陆衍");
  assert.strictEqual(f("齐周", c), "齐周（正牌男友兼专属小狗）");
  assert.strictEqual(f("陆医生", c), "陆衍");
  assert.strictEqual(f("小明", c), "");
  assert.strictEqual(f("", c), "");
});
test("角色自己发的朋友圈：评论带 replyTo，落地时写成「回复 谁：」", () => {
  assert.ok((app.match(/\\"replyTo\\":\\"这条是回上面哪一条评论的人就填那人的名字/g) || []).length === 2);
  assert.match(app, /momReplyName\(c\.replyTo, arr\.slice\(0, i\)\.map\(x => x\.author\)/);
  assert.match(app, /const to = momReplyName\(r\.replyTo, inThreadNames\.concat\(batchNames\.slice\(0, i\)\)\)/);
});
