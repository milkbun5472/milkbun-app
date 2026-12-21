// 她 2026-12-21：角色生图能画「他画的东西」（简笔画、油画……画功照人设）
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const e = R("engine.js"), app = R("app.js");
test("buildCharArtPrompt：画作本身、画功照人设、不追求像真人", () => {
  const i = e.indexOf("function buildCharArtPrompt("), f = new Function(e.slice(i, e.indexOf("\n}\n", i) + 2) + "\nreturn buildCharArtPrompt;")();
  const p = f({ name: "阿屿", persona: "高中生，体育生，从来不画画" }, "简笔画：画了一只猫");
  assert.match(p, /不是照片/); assert.match(p, /普通人随手画的水平/); assert.match(p, /简笔画：画了一只猫/); assert.match(p, /体育生/);
});
test("线上线下都认 art：不改成 part、不要外貌、不喂参考照", () => {
  assert.match(e, /art（你亲手画的一张画，不是照片/);
  assert.match(app, /\["self", "other", "duo", "me", "view", "part", "none", "art"\]/);
  assert.match(app, /photoKind !== "me" && photoKind !== "art"\)/);
  assert.match(app, /if \(photoKind === "art" && typeof buildCharArtPrompt === "function"\) return await generateSelfieImage\(buildCharArtPrompt\(realChar, photoScene\), null/);
  assert.match(app, /const wantArt = arg && arg\.kind === "art"/);
  assert.match(e, /"｜art\\",\\"scene\\"/);
});
