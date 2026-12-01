// 她 2026-12-01「我们不是说了他能回复的地方全部都要送图吗」：她朋友圈配的真图，评论的人要真看得见
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("她朋友圈的真图随评论那两枪送去：走公共读图口 expandMessageImages", () => {
  assert.match(app, /const momUserMsg = async \(mom, content\) =>/);
  const h = app.slice(app.indexOf("const momUserMsg = async"), app.indexOf("const postUserMoment = async"));
  assert.match(h, /expandMessageImages\(\[\{ role: "user", content, _imageRefs: refs \}\]/);
  assert.match(app, /callAI\(policyApiFor\("moments", null, active\), system, await momUserMsg\(mom, "开始"\)/);
  assert.match(app, /: await momUserMsg\(mom, more \? "生成这一轮新评论 JSON"/);
  assert.ok(!/"（配了一张图片）"/.test(app), "还有一处只说配了图、图没送");
});
test("论坛：她发的帖、她开的楼里的真图，回帖那几枪都送去", () => {
  assert.match(app, /const forumHerImgs = async \(post, floor\) =>/);
  assert.equal((app.match(/post\.authorId === "me" \? await forumHerImgs\(post\) : \{\}/g) || []).length, 3);
  assert.match(app, /const _herImgs = await forumHerImgs\(post, knownFloor\);/);
});
test("刷刷：她发的那条、小号那条配的真图，熟人评论时送去", () => {
  const shua = require("fs").readFileSync(require("path").join(__dirname, "../js/shua.js"), "utf8");
  assert.match(app, /ask: async \(system, schemaHint, charId, imgRef\) =>/);
  assert.equal((shua.match(/pool\[0\]\.id, v\.img \|\| ""\)/g) || []).length, 2);
});
